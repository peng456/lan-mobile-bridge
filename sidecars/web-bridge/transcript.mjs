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

  if (name === "read_file") {
    const p = String(arg("Path") || "");
    return { name, label: `Read ${basename(p || "file")}`, detail: p };
  }
  if (name === "write_file") {
    const p = String(arg("Path") || "");
    return { name, label: `Created ${basename(p || "file")}`, detail: p };
  }
  if (name === "edit_file") {
    const p = String(arg("Path") || "");
    return { name, label: `Edited ${basename(p || "file")}`, detail: p };
  }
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
  if (name === "invoke_subagent") {
    return {
      name,
      label: `Subagent: ${arg("Role") || arg("TypeName") || "agent"}`,
      subagentRole: String(arg("Role") || ""),
      subagentType: String(arg("TypeName") || ""),
    };
  }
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

function cleanGenericOutput(raw, maxLen = 4500) {
  const text = String(raw || "")
    .replace(/^Created At:.*\n?/gm, "")
    .replace(/^Completed At:.*\n?/gm, "")
    .trim();
  return text.length > maxLen ? `${text.slice(0, maxLen)}\n…(truncated)` : text;
}

export function getTranscriptLogPath(conversationId, { full = false } = {}) {
  if (!isValidConversationId(conversationId)) return "";
  const file = full ? "transcript_full.jsonl" : "transcript.jsonl";
  return join(getAppDataDir(), "brain", conversationId.trim(), ".system_generated", "logs", file);
}

/** Read a specific step's full untruncated content from transcript_full.jsonl (falling back to transcript.jsonl). */
export function readFullStepContent(conversationId, stepIndex) {
  if (!isValidConversationId(conversationId)) return { ok: false, error: "无效的会话 ID" };
  const targetStep = Number(stepIndex);
  if (!Number.isInteger(targetStep) || targetStep < 0) return { ok: false, error: "无效的 stepIndex" };

  const fullPath = getTranscriptLogPath(conversationId, { full: true });
  const compactPath = getTranscriptLogPath(conversationId, { full: false });
  const pathToRead = existsSync(fullPath) ? fullPath : compactPath;
  if (!pathToRead || !existsSync(pathToRead)) return { ok: false, error: "日志不存在" };

  const raw = readFileSync(pathToRead, "utf8");
  for (const line of raw.split("\n")) {
    if (!line.trim()) continue;
    try {
      const entry = JSON.parse(line);
      if (entry?.step_index === targetStep) {
        return {
          ok: true,
          stepIndex: targetStep,
          content: cleanGenericOutput(entry.content || "", 100_000),
          exitCode: typeof entry.exit_code === "number" ? entry.exit_code : null,
        };
      }
    } catch {
      /* ignore malformed line */
    }
  }
  return { ok: false, error: "未找到对应步骤" };
}

/** Read and parse a conversation's transcript.jsonl into paginated structured turns + stats. */
export function readTranscriptDetail(conversationId, { limit = 50, beforeStep = null } = {}) {
  const logPath = getTranscriptLogPath(conversationId);
  if (!logPath || !existsSync(logPath)) {
    return {
      messages: [],
      hasMore: false,
      totalMessages: 0,
      stats: { totalEntries: 0, inputTokens: 0, outputTokens: 0, lastModel: "" },
      referencedPaths: [],
    };
  }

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
  const referencedPaths = new Set();
  const subagents = [];
  let inputTokens = 0;
  let outputTokens = 0;
  let lastModel = "";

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
      if (typeof entry.input_tokens === "number") inputTokens = entry.input_tokens;
      if (typeof entry.output_tokens === "number") outputTokens += entry.output_tokens;
      if (entry.model) lastModel = entry.model;

      const thinking = typeof entry.thinking === "string" ? entry.thinking.trim() : "";
      const content = typeof entry.content === "string" ? entry.content.trim() : "";
      const rawCalls = Array.isArray(entry.tool_calls) ? entry.tool_calls : [];

      for (const tc of rawCalls) {
        const p = unquoteArg(tc?.args?.Path);
        if (typeof p === "string" && p.startsWith("/")) referencedPaths.add(p);
      }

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
          items.push({ role: "question", stepIndex, createdAt, questions, answers, pending: !answered });
        }
      }

      const otherCalls = rawCalls.filter((tc) => tc?.name !== "ask_question");
      const genericOutputs = [];
      for (let j = i + 1; j < entries.length; j++) {
        if (entries[j]?.type === "GENERIC") {
          genericOutputs.push(entries[j]);
        } else if (entries[j]?.type === "PLANNER_RESPONSE" || entries[j]?.type === "USER_INPUT") {
          break;
        }
      }

      const toolDetails = otherCalls.map((tc, idx) => {
        const base = summarizeToolCall(tc);
        const gen = genericOutputs[idx];
        const truncated = Array.isArray(gen?.truncated_fields) && gen.truncated_fields.includes("content");
        const outText = gen ? cleanGenericOutput(gen.content) : "";
        if (base.name === "invoke_subagent" && outText) {
          const cidMatch = /"conversationId"\s*:\s*"([0-9a-f-]{36})"/i.exec(outText);
          if (cidMatch) {
            const subId = cidMatch[1];
            const subLog = getTranscriptLogPath(subId);
            let subStatus = existsSync(subLog) ? "active" : "unknown";
            let subSteps = 0;
            if (existsSync(subLog)) {
              try {
                const subLines = readFileSync(subLog, "utf8").trim().split("\n").filter(Boolean);
                subSteps = subLines.length;
                const lastLine = JSON.parse(subLines[subLines.length - 1] || "{}");
                subStatus = lastLine?.status === "DONE" ? "done" : "running";
              } catch { /* ignore */ }
            }
            subagents.push({
              id: subId,
              role: base.subagentRole || base.subagentType || "Subagent",
              type: base.subagentType || "",
              stepIndex,
              status: subStatus,
              steps: subSteps,
            });
          }
        }
        return {
          ...base,
          status: gen?.status || "PENDING",
          exitCode: typeof gen?.exit_code === "number" ? gen.exit_code : null,
          output: outText,
          genericStep: typeof gen?.step_index === "number" ? gen.step_index : null,
          hasFullOutput: truncated,
        };
      }).filter((t) => t.name);

      const toolCalls = toolDetails.map((t) => t.name);
      let pendingTools = [];
      if (otherCalls.length > 0 && i >= entries.length - otherCalls.length - 3) {
        const doneCount = genericOutputs.filter((g) => g.status === "DONE").length;
        if (doneCount < otherCalls.length) {
          pendingTools = toolDetails.slice(doneCount);
        }
      }

      if (content || thinking || toolCalls.length > 0) {
        items.push({
          role: "assistant",
          stepIndex,
          createdAt,
          model: entry.model || "",
          thinking,
          text: content,
          tools: toolCalls,
          toolDetails,
          pendingTools,
        });
      }
    }
  }

  const safeLimit = Math.max(1, Math.min(Number(limit) || 50, 500));
  const pool = beforeStep !== null && Number.isFinite(Number(beforeStep))
    ? items.filter((m) => m.stepIndex < Number(beforeStep))
    : items;
  const page = pool.slice(-safeLimit);

  return {
    messages: page,
    hasMore: pool.length > page.length,
    totalMessages: items.length,
    stats: { totalEntries: entries.length, inputTokens, outputTokens, lastModel },
    referencedPaths: Array.from(referencedPaths),
    subagents,
  };
}

export function readTranscriptMessages(conversationId, opts = {}) {
  return readTranscriptDetail(conversationId, opts).messages;
}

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
      if (st.isFile()) out.push({ name, size: st.size, mtime: st.mtime.toISOString() });
    } catch {
      /* ignore unreadable entries */
    }
  }
  return out.sort((a, b) => b.mtime.localeCompare(a.mtime));
}

function readSafeFile(baseDir, rawName) {
  const safeName = basename(String(rawName || "").trim());
  if (!safeName || safeName.startsWith(".") || safeName !== String(rawName || "").trim()) return null;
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
    ".mp3": "audio/mpeg",
    ".wav": "audio/wav",
    ".m4a": "audio/mp4",
    ".mp4": "video/mp4",
    ".webm": "video/webm",
    ".md": "text/markdown; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
  };
  return { name: safeName, mime: mimeMap[ext] || "application/octet-stream", data: readFileSync(full) };
}

export function readConversationArtifact(conversationId, rawName) {
  if (!isValidConversationId(conversationId)) return null;
  return readSafeFile(join(getAppDataDir(), "brain", conversationId.trim()), rawName);
}

export function readUploadedImage(conversationId, rawName) {
  if (!isValidConversationId(conversationId)) return null;
  return readSafeFile(join(getAppDataDir(), "brain", conversationId.trim(), ".user_uploaded"), rawName);
}

export function scanLocalBrainConversations({ limit = 60 } = {}) {
  const brainDir = join(getAppDataDir(), "brain");
  if (!existsSync(brainDir)) return [];
  const list = [];
  for (const id of readdirSync(brainDir)) {
    if (!isValidConversationId(id)) continue;
    const logPath = getTranscriptLogPath(id);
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
        pinned: false,
        starred: false,
        archived: false,
      });
    } catch {
      /* ignore broken directory */
    }
  }
  return list.sort((a, b) => b.updateTime.localeCompare(a.updateTime)).slice(0, limit);
}

async function callConversationService(method, payload) {
  const addr = process.env.ANTIGRAVITY_LS_ADDRESS || "";
  const csrf = process.env.ANTIGRAVITY_CSRF_TOKEN || "";
  if (!addr || !csrf) return { ok: false, error: "未连接桌面端 LanguageServer" };
  try {
    const resp = await fetch(`http://${addr}/product.v1.ConversationService/${method}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Connect-Protocol-Version": "1",
        "x-antigravity-csrf-token": csrf,
      },
      body: JSON.stringify(payload || {}),
      signal: AbortSignal.timeout(5000),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) return { ok: false, error: data?.message || `HTTP ${resp.status}` };
    return { ok: true, data };
  } catch (err) {
    return { ok: false, error: String(err?.message || err) };
  }
}

export async function fetchConversations({ limit = 60, includeArchived = false } = {}) {
  const localMap = new Map(scanLocalBrainConversations({ limit: 120 }).map((c) => [c.id, c]));
  const res = await callConversationService("ListConversations", { pageSize: limit, includeArchived });
  if (res.ok) {
    const items = Array.isArray(res.data?.conversations) ? res.data.conversations : [];
    return items.map((c) => {
      const id = c.id || "";
      const local = localMap.get(id);
      return {
        id,
        title: c?.annotations?.title || "",
        pinned: Boolean(c?.annotations?.pinned),
        starred: Boolean(c?.annotations?.starred),
        archived: Boolean(c?.annotations?.archived),
        summary: c?.state?.summary || local?.summary || id,
        runState: c?.state?.runState || "RUN_STATE_IDLE",
        updateTime: c?.state?.updateTime || local?.updateTime || "",
        createTime: c?.metadata?.createTime || "",
        projectId: c?.metadata?.projectId || "",
      };
    });
  }
  return Array.from(localMap.values()).slice(0, limit);
}

export async function updateConversationAnnotations(conversationId, annotations) {
  if (!isValidConversationId(conversationId)) return { ok: false, error: "无效的会话 ID" };
  return callConversationService("UpdateConversation", { conversationId, annotations });
}

export async function deleteConversationById(conversationId) {
  if (!isValidConversationId(conversationId)) return { ok: false, error: "无效的会话 ID" };
  return callConversationService("DeleteConversation", { conversationId });
}
