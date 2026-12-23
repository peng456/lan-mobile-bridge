import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { basename, extname, join } from "node:path";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function getAppDataDir() {
  return process.env.ANTIGRAVITY_APP_DATA_DIR || join(homedir(), ".gemini", "antigravity");
}

export function isValidConversationId(id) {
  return typeof id === "string" && UUID_RE.test(id.trim());
}

/** Extract clean user prompt text from <USER_REQUEST> wrapper when present. */
export function extractUserText(raw) {
  const text = String(raw ?? "");
  const m = /<USER_REQUEST>\s*([\s\S]*?)\s*<\/USER_REQUEST>/i.exec(text);
  if (m) return m[1].trim();
  return text.replace(/<ADDITIONAL_METADATA>[\s\S]*?<\/ADDITIONAL_METADATA>/gi, "").trim();
}

/** Extract uploaded image basenames referenced in <ADDITIONAL_METADATA>. */
export function extractUploadedImages(raw) {
  const text = String(raw ?? "");
  const out = [];
  const re = /\/\.user_uploaded\/([^\s/\\]+\.(?:png|jpe?g|webp|gif))/gi;
  let m;
  while ((m = re.exec(text)) !== null) {
    out.push(m[1]);
  }
  return out;
}

function unquoteArg(val) {
  if (typeof val !== "string") return val;
  const s = val.trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("[") && s.endsWith("]")) || (s.startsWith("{") && s.endsWith("}"))) {
    try {
      return JSON.parse(s);
    } catch {
      return s;
    }
  }
  return s;
}

function summarizeToolCall(tc) {
  const name = String(tc?.name || "").trim();
  const rawArgs = tc?.args || {};
  const arg = (k) => unquoteArg(rawArgs[k]);

  if (name === "read_file") return { name, label: `Read ${basename(String(arg("Path") || "file"))}` };
  if (name === "write_file") return { name, label: `Created ${basename(String(arg("Path") || "file"))}` };
  if (name === "edit_file") return { name, label: `Edited ${basename(String(arg("Path") || "file"))}` };
  if (name === "run_command") {
    const sum = String(arg("toolSummary") || "").trim();
    const cmd = String(arg("CommandLine") || "").trim().replace(/\s+/g, " ");
    return {
      name,
      label: sum ? `Ran: ${sum}` : `Ran ${cmd.slice(0, 56)}${cmd.length > 56 ? "…" : ""}`,
      detail: cmd,
    };
  }
  if (name === "search_web") return { name, label: `Searched web: ${String(arg("query") || "").slice(0, 56)}` };
  if (name === "search_marketplace") return { name, label: "Searched marketplace" };
  if (name === "call_mcp_tool") return { name, label: `MCP ${arg("ServerName") || ""}/${arg("ToolName") || ""}` };
  if (name === "invoke_subagent") return { name, label: `Subagent: ${arg("Role") || arg("TypeName") || "agent"}` };
  if (name === "manage_task") return { name, label: `Task ${arg("Action") || ""}` };
  if (name === "update_focus") return { name, label: `Focus: ${String(arg("focus") || "").slice(0, 50)}` };
  if (name === "update_steps") return { name, label: "Updated progress checklist" };
  if (name === "ask_question") return { name, label: "Asked user a question" };
  return { name, label: name };
}

function parseQuestionAnswers(rawContent) {
  const answers = {};
  for (const line of String(rawContent || "").split("\n")) {
    const m = /^A(\d+):\s*(.+)$/.exec(line.trim());
    if (m) answers[Number(m[1]) - 1] = m[2].trim();
  }
  return answers;
}

/** Read and parse a conversation's transcript.jsonl into structured turns. */
export function readTranscriptMessages(conversationId, { limit = 160 } = {}) {
  if (!isValidConversationId(conversationId)) return [];
  const logPath = join(
    getAppDataDir(),
    "brain",
    conversationId.trim(),
    ".system_generated",
    "logs",
    "transcript.jsonl",
  );
  if (!existsSync(logPath)) return [];

  const raw = readFileSync(logPath, "utf8");
  const entries = [];
  for (const line of raw.split("\n")) {
    if (!line.trim()) continue;
    try {
      entries.push(JSON.parse(line));
    } catch {
      /* skip malformed line */
    }
  }

  const items = [];
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const type = entry?.type;
    const source = entry?.source;
    const createdAt = entry?.created_at || "";
    const stepIndex = entry?.step_index ?? 0;

    if (type === "USER_INPUT" && source === "USER_EXPLICIT") {
      const text = extractUserText(entry.content);
      const images = extractUploadedImages(entry.content);
      if (text || images.length > 0) {
        items.push({ role: "user", stepIndex, createdAt, text, images });
      }
      continue;
    }

    if (type === "PLANNER_RESPONSE" && source === "MODEL") {
      const content = typeof entry.content === "string" ? entry.content.trim() : "";
      const rawCalls = Array.isArray(entry.tool_calls) ? entry.tool_calls : [];

      // Emit interactive question/selection cards separately from collapsed tool steps.
      const askCall = rawCalls.find((tc) => tc?.name === "ask_question");
      if (askCall) {
        const parsedQuestions = unquoteArg(askCall?.args?.questions);
        const questions = Array.isArray(parsedQuestions) ? parsedQuestions : [];
        let answers = {};
        let answered = false;
        for (let j = i + 1; j < entries.length && j <= i + 4; j++) {
          if (entries[j]?.type === "GENERIC") {
            const parsedAns = parseQuestionAnswers(entries[j]?.content);
            if (Object.keys(parsedAns).length > 0) {
              answers = parsedAns;
              answered = entries[j]?.status === "DONE";
              break;
            }
          } else if (entries[j]?.type === "PLANNER_RESPONSE" || entries[j]?.type === "USER_INPUT") {
            break;
          }
        }
        if (questions.length > 0) {
          items.push({
            role: "question",
            stepIndex,
            createdAt,
            questions,
            answers,
            pending: !answered,
          });
        }
      }

      const otherCalls = rawCalls.filter((tc) => tc?.name !== "ask_question");
      const toolDetails = otherCalls.map(summarizeToolCall).filter((t) => t.name);
      const toolCalls = toolDetails.map((t) => t.name);

      // Check if trailing tool calls are still running / awaiting review (no matching DONE GENERIC yet).
      let pendingTools = [];
      if (otherCalls.length > 0 && i >= entries.length - otherCalls.length - 2) {
        let completedGenerics = 0;
        for (let j = i + 1; j < entries.length; j++) {
          if (entries[j]?.type === "GENERIC" && entries[j]?.status === "DONE") completedGenerics++;
        }
        if (completedGenerics < otherCalls.length) {
          pendingTools = toolDetails.slice(completedGenerics);
        }
      }

      if (content || toolCalls.length > 0) {
        items.push({
          role: "assistant",
          stepIndex,
          createdAt,
          model: entry.model || "",
          text: content,
          tools: toolCalls,
          toolDetails,
          pendingTools,
        });
      }
    }
  }
  return items.slice(-limit);
}

/** List top-level artifact files in a conversation's brain directory. */
export function listConversationArtifacts(conversationId) {
  if (!isValidConversationId(conversationId)) return [];
  const dir = join(getAppDataDir(), "brain", conversationId.trim());
  if (!existsSync(dir)) return [];
  const out = [];
  for (const name of readdirSync(dir)) {
    if (name.startsWith(".")) continue;
    const full = join(dir, name);
    try {
      const st = statSync(full);
      if (st.isFile()) {
        out.push({ name, size: st.size, mtime: st.mtime.toISOString() });
      }
    } catch {
      /* ignore unreadable entries */
    }
  }
  return out.sort((a, b) => b.mtime.localeCompare(a.mtime));
}

function readSafeFile(baseDir, rawName) {
  const safeName = basename(String(rawName || "").trim());
  if (!safeName || safeName.startsWith(".") || safeName !== String(rawName || "").trim()) {
    return null;
  }
  const full = join(baseDir, safeName);
  if (!existsSync(full)) return null;
  const st = statSync(full);
  if (!st.isFile() || st.size > 8 * 1024 * 1024) return null;

  const ext = extname(safeName).toLowerCase();
  const mimeMap = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".svg": "image/svg+xml",
    ".md": "text/markdown; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
  };
  return {
    name: safeName,
    mime: mimeMap[ext] || "application/octet-stream",
    data: readFileSync(full),
  };
}

/** Read a single top-level artifact safely (no directory traversal). */
export function readConversationArtifact(conversationId, rawName) {
  if (!isValidConversationId(conversationId)) return null;
  return readSafeFile(join(getAppDataDir(), "brain", conversationId.trim()), rawName);
}

/** Read a user-uploaded image safely from .user_uploaded/. */
export function readUploadedImage(conversationId, rawName) {
  if (!isValidConversationId(conversationId)) return null;
  return readSafeFile(join(getAppDataDir(), "brain", conversationId.trim(), ".user_uploaded"), rawName);
}

/** Scan local brain/ directory as fallback metadata when ConversationService is unavailable. */
export function scanLocalBrainConversations({ limit = 40 } = {}) {
  const brainDir = join(getAppDataDir(), "brain");
  if (!existsSync(brainDir)) return [];
  const list = [];
  for (const id of readdirSync(brainDir)) {
    if (!isValidConversationId(id)) continue;
    const logPath = join(brainDir, id, ".system_generated", "logs", "transcript.jsonl");
    if (!existsSync(logPath)) continue;
    try {
      const st = statSync(logPath);
      const msgs = readTranscriptMessages(id, { limit: 6 });
      const firstUser = msgs.find((m) => m.role === "user");
      list.push({
        id,
        title: "",
        summary: firstUser?.text?.slice(0, 80) || id,
        runState: "RUN_STATE_UNKNOWN",
        updateTime: st.mtime.toISOString(),
      });
    } catch {
      /* ignore broken directory */
    }
  }
  return list.sort((a, b) => b.updateTime.localeCompare(a.updateTime)).slice(0, limit);
}

/** Call ConversationService when LS env vars are available; fall back to local brain scan. */
export async function fetchConversations({ limit = 40 } = {}) {
  const lsAddr = process.env.ANTIGRAVITY_LS_ADDRESS || "";
  const csrf = process.env.ANTIGRAVITY_CSRF_TOKEN || "";
  const localMap = new Map(scanLocalBrainConversations({ limit: 100 }).map((c) => [c.id, c]));

  if (lsAddr && csrf) {
    try {
      const resp = await fetch(`http://${lsAddr}/product.v1.ConversationService/ListConversations`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Connect-Protocol-Version": "1",
          "x-antigravity-csrf-token": csrf,
        },
        body: JSON.stringify({ pageSize: limit, includeArchived: false }),
        signal: AbortSignal.timeout(3000),
      });
      if (resp.ok) {
        const data = await resp.json();
        const items = Array.isArray(data?.conversations) ? data.conversations : [];
        return items.map((c) => {
          const id = c.id || "";
          const local = localMap.get(id);
          return {
            id,
            title: c?.annotations?.title || "",
            summary: c?.state?.summary || local?.summary || id,
            runState: c?.state?.runState || "RUN_STATE_IDLE",
            updateTime: c?.state?.updateTime || local?.updateTime || "",
            projectId: c?.metadata?.projectId || "",
          };
        });
      }
    } catch {
      /* fall back to local brain scan */
    }
  }
  return Array.from(localMap.values()).slice(0, limit);
}
