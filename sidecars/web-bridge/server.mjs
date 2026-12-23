import { execFile } from "node:child_process";
import { createHmac } from "node:crypto";
import { existsSync, readFileSync, realpathSync, statSync, watch } from "node:fs";
import { createServer } from "node:http";
import { homedir, hostname, networkInterfaces } from "node:os";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createAuthStore, tokensEqual, VALID_MODES } from "./auth.mjs";
import {
  deleteConversationById,
  fetchConversations,
  getTranscriptLogPath,
  isValidConversationId,
  listConversationArtifacts,
  readConversationArtifact,
  readFullStepContent,
  readTranscriptDetail,
  readUploadedImage,
  updateConversationAnnotations,
} from "./transcript.mjs";
import { renderAuthHtml, renderAuxPaneHtml, renderMobileHtml } from "./ui.mjs";
import {
  detectGitRootFromPaths,
  fetchUsageInfo,
  getCachedModels,
  getGitDiffSummary,
  listAvailableSkills,
  listWorkspaceRoots,
  readSafeWorkspaceFile,
  refreshModelsInBackground,
  saveUploadedImage,
  searchWorkspaceFiles,
} from "./workspace.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = realpathSync(join(__dirname, "public"));
const WRAPPER_AGENTAPI = join(homedir(), ".gemini", "antigravity", "bin", "agentapi");

function parseArgs(argv) {
  const get = (flag, def) => {
    const idx = argv.indexOf(flag);
    return idx >= 0 && argv[idx + 1] ? argv[idx + 1] : def;
  };
  return {
    host: get("--host", process.env.LAN_BRIDGE_HOST || "0.0.0.0"),
    port: Number(get("--port", process.env.LAN_BRIDGE_PORT || "18440")),
    authMode: get("--auth", process.env.LAN_BRIDGE_AUTH_MODE || ""),
    code: get("--code", process.env.LAN_BRIDGE_CODE || ""),
    token: get("--token", process.env.LAN_BRIDGE_TOKEN || ""),
  };
}

function getLanIpv4Addresses() {
  const nets = networkInterfaces();
  const ips = [];
  for (const [name, entries] of Object.entries(nets)) {
    if (!entries) continue;
    for (const item of entries) {
      if (item.family === "IPv4" && !item.internal) {
        ips.push({ iface: name, address: item.address });
      }
    }
  }
  return ips;
}

function getMdnsHost() {
  const h = hostname().trim();
  if (!h) return "";
  return h.endsWith(".local") ? h : `${h}.local`;
}

function parseCookies(header) {
  const out = {};
  for (const part of String(header || "").split(";")) {
    const eq = part.indexOf("=");
    if (eq <= 0) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

function readRawBody(req, maxBytes = 256 * 1024) {
  return new Promise((resolveDone, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error("请求体过大"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolveDone(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

async function readRequestPayload(req, maxBytes = 256 * 1024) {
  const raw = (await readRawBody(req, maxBytes)).trim();
  const ctype = String(req.headers["content-type"] || "").toLowerCase();
  if (ctype.includes("application/x-www-form-urlencoded")) {
    return Object.fromEntries(new URLSearchParams(raw));
  }
  return raw ? JSON.parse(raw) : {};
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
  });
  res.end(body);
}

function sendHtml(res, status, html) {
  res.writeHead(status, {
    "Content-Type": "text/html; charset=utf-8",
    "Content-Length": Buffer.byteLength(html),
    "Cache-Control": "no-store",
  });
  res.end(html);
}

function servePublicAsset(urlPath, res) {
  const rel = urlPath.replace(/^\/public\//, "");
  let resolved;
  try {
    resolved = realpathSync(resolve(PUBLIC_DIR, rel));
  } catch {
    sendJson(res, 404, { ok: false, error: "Asset not found" });
    return;
  }
  if (!resolved.startsWith(`${PUBLIC_DIR}/`) || !existsSync(resolved) || !statSync(resolved).isFile()) {
    sendJson(res, 404, { ok: false, error: "Asset not found" });
    return;
  }
  const ext = extname(resolved).toLowerCase();
  const mimes = {
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".woff2": "font/woff2",
    ".svg": "image/svg+xml",
  };
  const data = readFileSync(resolved);
  const cache = rel.startsWith("vendor/") ? "public, max-age=86400" : "no-store";
  res.writeHead(200, {
    "Content-Type": mimes[ext] || "application/octet-stream",
    "Content-Length": data.length,
    "Cache-Control": cache,
  });
  res.end(data);
}

function sessionCookieValue(mode, secret) {
  return createHmac("sha256", secret).update(`lan-bridge:${mode}`).digest("hex");
}

function buildCookieHeader(authStore) {
  const st = authStore.getState();
  if (st.mode === "none") return "";
  const val = sessionCookieValue(st.mode, authStore.expectedSecret());
  return `lan_bridge_session=${encodeURIComponent(val)}; Path=/; HttpOnly; SameSite=Lax`;
}

function resolveAgentApi() {
  if (existsSync(WRAPPER_AGENTAPI)) return { bin: WRAPPER_AGENTAPI, prefix: [] };
  const exe = process.env.ANTIGRAVITY_AGENTAPI_EXE || "";
  if (exe && existsSync(exe)) return { bin: exe, prefix: ["agentapi"] };
  return null;
}

function execAgentApi(args) {
  const target = resolveAgentApi();
  if (!target) return Promise.resolve({ ok: false, error: "未找到 agentapi 可执行文件" });
  return new Promise((resolveDone) => {
    execFile(target.bin, [...target.prefix, ...args], { timeout: 30_000, maxBuffer: 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        resolveDone({ ok: false, error: String(stderr || stdout || err.message || err).trim() });
        return;
      }
      resolveDone({ ok: true, stdout: String(stdout || "").trim() });
    });
  });
}

function extractCreatedId(stdout) {
  const m = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.exec(String(stdout || ""));
  return m ? m[0] : "";
}

async function createConversationFallback({ prompt, model, projectId }) {
  const lsAddr = process.env.ANTIGRAVITY_LS_ADDRESS || "";
  const csrf = process.env.ANTIGRAVITY_CSRF_TOKEN || "";
  if (!lsAddr || !csrf) return { ok: false, error: "未处于 Desktop 环境且 agentapi 不可用" };
  const body = {
    prompt: [{ text: prompt }],
    ...(model ? { model } : {}),
    ...(projectId ? { projectId } : {}),
  };
  const resp = await fetch(`http://${lsAddr}/product.v1.ConversationService/CreateConversation`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Connect-Protocol-Version": "1",
      "x-antigravity-csrf-token": csrf,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) return { ok: false, error: data?.message || `HTTP ${resp.status}` };
  return { ok: true, conversationId: data?.conversation?.id || "" };
}

function buildPromptWithImages(content, imagePaths) {
  if (!Array.isArray(imagePaths) || !imagePaths.length) return content;
  const refs = imagePaths.filter((p) => typeof p === "string" && p.trim()).map((p) => `- ${p.trim()}`);
  if (!refs.length) return content;
  return `${content}\n\n[Attached local image file(s) for inspection via read_file:\n${refs.join("\n")}]`;
}

async function main() {
  const cfg = parseArgs(process.argv.slice(2));
  const authStore = createAuthStore(__dirname, {
    modeOverride: cfg.authMode,
    codeOverride: cfg.code,
    tokenOverride: cfg.token,
  });
  const isSidecar = Boolean(process.env.ANTIGRAVITY_SIDECAR_WEB_PORT || process.env.ANTIGRAVITY_AGENTAPI_EXE);
  refreshModelsInBackground();

  const server = createServer(async (req, res) => {
    const url = new URL(req.url || "/", `http://${req.headers.host || "127.0.0.1"}`);
    const clientIp = req.socket?.remoteAddress || "unknown";
    const st = authStore.getState();

    if (req.method === "POST" && url.pathname === "/auth/login") {
      if (st.mode === "none") {
        res.writeHead(302, { Location: "/" });
        res.end();
        return;
      }
      try {
        const body = await readRequestPayload(req);
        const check = authStore.verifySecret(body.secret || body.code || body.token || "", clientIp);
        if (!check.ok) {
          sendHtml(res, check.status || 401, renderAuthHtml({ mode: st.mode, error: check.error }));
          return;
        }
        const cookie = buildCookieHeader(authStore);
        res.writeHead(302, { Location: "/", ...(cookie ? { "Set-Cookie": cookie } : {}) });
        res.end();
      } catch (err) {
        sendHtml(res, 400, renderAuthHtml({ mode: st.mode, error: err.message }));
      }
      return;
    }

    const querySecret = st.mode === "code" ? (url.searchParams.get("code") || "") : (url.searchParams.get("token") || "");
    if (st.mode !== "none" && querySecret) {
      const check = authStore.verifySecret(querySecret, clientIp);
      if (!check.ok) {
        sendHtml(res, check.status || 401, renderAuthHtml({ mode: st.mode, error: check.error }));
        return;
      }
      const cookie = buildCookieHeader(authStore);
      res.writeHead(302, { Location: url.pathname || "/", ...(cookie ? { "Set-Cookie": cookie } : {}) });
      res.end();
      return;
    }

    let authed = st.mode === "none";
    if (!authed) {
      const cookies = parseCookies(req.headers.cookie);
      const expectedCookie = sessionCookieValue(st.mode, authStore.expectedSecret());
      const headerSecret =
        String(req.headers["x-lan-token"] || "").trim() ||
        String(req.headers["x-lan-code"] || "").trim() ||
        String(req.headers.authorization || "").replace(/^Bearer\s+/i, "").trim();

      if (tokensEqual(cookies.lan_bridge_session, expectedCookie)) {
        authed = true;
      } else if (headerSecret) {
        const check = authStore.verifySecret(headerSecret, clientIp);
        if (!check.ok && check.status === 429) {
          sendJson(res, 429, { ok: false, error: check.error });
          return;
        }
        authed = check.ok;
      }
    }

    if (!authed) {
      if (url.pathname.startsWith("/api/")) {
        sendJson(res, 401, { ok: false, authMode: st.mode, error: "未授权访问，请先完成认证" });
      } else {
        sendHtml(res, 401, renderAuthHtml({ mode: st.mode }));
      }
      return;
    }

    if (req.method === "GET" && url.pathname.startsWith("/public/")) {
      servePublicAsset(url.pathname, res);
      return;
    }

    if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
      sendHtml(res, 200, renderMobileHtml());
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/events") {
      const convId = url.searchParams.get("conversationId") || "";
      res.writeHead(200, {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      });
      res.write("retry: 2000\n\n");

      const logPath = isValidConversationId(convId) ? getTranscriptLogPath(convId) : "";
      const readSig = () => {
        if (!logPath || !existsSync(logPath)) return "";
        try {
          const s = statSync(logPath);
          return `${s.size}:${s.mtimeMs}`;
        } catch {
          return "";
        }
      };
      let lastSig = readSig();

      const pushIfChanged = () => {
        const next = readSig();
        if (next && next !== lastSig) {
          lastSig = next;
          res.write(`event: update\ndata: ${JSON.stringify({ conversationId: convId, sig: next })}\n\n`);
        }
      };

      let watcher = null;
      if (logPath && existsSync(dirname(logPath))) {
        try {
          watcher = watch(dirname(logPath), () => pushIfChanged());
        } catch {
          /* fallback to interval */
        }
      }
      const timer = setInterval(pushIfChanged, 1500);
      const ping = setInterval(() => res.write(": ping\n\n"), 15000);
      req.on("close", () => {
        clearInterval(timer);
        clearInterval(ping);
        watcher?.close();
      });
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/status") {
      const cur = authStore.getState();
      sendJson(res, 200, {
        ok: true,
        isSidecar,
        agentApiAvailable: Boolean(resolveAgentApi()),
        lsConnected: Boolean(process.env.ANTIGRAVITY_LS_ADDRESS && process.env.ANTIGRAVITY_CSRF_TOKEN),
        lanIps: getLanIpv4Addresses(),
        mdnsHost: getMdnsHost(),
        port: cfg.port,
        authMode: cur.mode,
        authCode: cur.code,
        authToken: cur.token,
      });
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/models") {
      sendJson(res, 200, { ok: true, models: getCachedModels() });
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/usage") {
      const force = url.searchParams.get("force") === "1";
      const out = await fetchUsageInfo({ force });
      sendJson(res, 200, out);
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/skills") {
      const skills = await listAvailableSkills();
      sendJson(res, 200, { ok: true, skills });
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/workspace/roots") {
      sendJson(res, 200, { ok: true, roots: listWorkspaceRoots() });
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/workspace/files") {
      const root = url.searchParams.get("root") || listWorkspaceRoots()[0]?.path || "";
      const q = url.searchParams.get("q") || "";
      sendJson(res, 200, { ok: true, root, files: searchWorkspaceFiles(root, q, { limit: 35 }) });
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/workspace/file") {
      const filePath = url.searchParams.get("path") || "";
      const out = readSafeWorkspaceFile(filePath);
      sendJson(res, out.ok ? 200 : 400, out);
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/workspace/diff") {
      const root = url.searchParams.get("root") || listWorkspaceRoots()[0]?.path || "";
      const out = await getGitDiffSummary(root);
      sendJson(res, out.ok ? 200 : 400, out);
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/auth/config") {
      try {
        const body = await readRequestPayload(req);
        if (body.mode) {
          if (!VALID_MODES.has(body.mode)) {
            sendJson(res, 400, { ok: false, error: "不支持的认证模式" });
            return;
          }
          authStore.setMode(body.mode);
        }
        if (body.rotate === "code") authStore.rotateCode();
        if (body.rotate === "token") authStore.rotateToken();
        const cur = authStore.getState();
        const cookie = buildCookieHeader(authStore);
        const payload = JSON.stringify({
          ok: true,
          authMode: cur.mode,
          authCode: cur.code,
          authToken: cur.token,
        });
        res.writeHead(200, {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Length": Buffer.byteLength(payload),
          "Cache-Control": "no-store",
          ...(cookie ? { "Set-Cookie": cookie } : {}),
        });
        res.end(payload);
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err.message });
      }
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/conversations") {
      const includeArchived = url.searchParams.get("includeArchived") === "1";
      const conversations = await fetchConversations({ limit: 60, includeArchived });
      sendJson(res, 200, { ok: true, conversations });
      return;
    }

    const detailMatch = /^\/api\/conversations\/([^/]+)$/.exec(url.pathname);
    if (req.method === "GET" && detailMatch) {
      const id = decodeURIComponent(detailMatch[1]);
      if (!isValidConversationId(id)) {
        sendJson(res, 400, { ok: false, error: "无效的会话 ID" });
        return;
      }
      const limit = Number(url.searchParams.get("limit") || "50");
      const beforeStepRaw = url.searchParams.get("beforeStep");
      const beforeStep = beforeStepRaw !== null && beforeStepRaw !== "" ? Number(beforeStepRaw) : null;

      const list = await fetchConversations({ limit: 100, includeArchived: true });
      const conversation = list.find((c) => c.id === id) || { id };
      const detail = readTranscriptDetail(id, { limit, beforeStep });
      const artifacts = listConversationArtifacts(id);
      const suggestedRoot = detectGitRootFromPaths(detail.referencedPaths);
      sendJson(res, 200, {
        ok: true,
        conversation,
        messages: detail.messages,
        hasMore: detail.hasMore,
        totalMessages: detail.totalMessages,
        stats: detail.stats,
        referencedPaths: detail.referencedPaths,
        subagents: detail.subagents,
        suggestedRoot,
        artifacts,
      });
      return;
    }

    const stepMatch = /^\/api\/conversations\/([^/]+)\/step\/(\d+)$/.exec(url.pathname);
    if (req.method === "GET" && stepMatch) {
      const id = decodeURIComponent(stepMatch[1]);
      const stepIndex = Number(stepMatch[2]);
      const out = readFullStepContent(id, stepIndex);
      sendJson(res, out.ok ? 200 : 404, out);
      return;
    }

    if ((req.method === "PATCH" || req.method === "POST") && /^\/api\/conversations\/([^/]+)\/annotations$/.test(url.pathname)) {
      const id = decodeURIComponent(url.pathname.split("/")[3]);
      try {
        const body = await readRequestPayload(req);
        const out = await updateConversationAnnotations(id, body);
        sendJson(res, out.ok ? 200 : 400, out);
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err.message });
      }
      return;
    }

    if (req.method === "DELETE" && detailMatch) {
      const id = decodeURIComponent(detailMatch[1]);
      const out = await deleteConversationById(id);
      sendJson(res, out.ok ? 200 : 400, out);
      return;
    }

    const artifactMatch = /^\/api\/conversations\/([^/]+)\/artifacts\/([^/]+)$/.exec(url.pathname);
    if (req.method === "GET" && artifactMatch) {
      const id = decodeURIComponent(artifactMatch[1]);
      const name = decodeURIComponent(artifactMatch[2]);
      const file = readConversationArtifact(id, name);
      if (!file) {
        sendJson(res, 404, { ok: false, error: "产物文件不存在" });
        return;
      }
      res.writeHead(200, { "Content-Type": file.mime, "Content-Length": file.data.length, "Cache-Control": "no-store" });
      res.end(file.data);
      return;
    }

    const uploadPostMatch = /^\/api\/conversations\/([^/]+)\/uploads$/.exec(url.pathname);
    if (req.method === "POST" && uploadPostMatch) {
      const id = decodeURIComponent(uploadPostMatch[1]);
      try {
        const body = await readRequestPayload(req, 12 * 1024 * 1024);
        const out = saveUploadedImage(id, body);
        sendJson(res, out.ok ? 200 : 400, out);
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err.message });
      }
      return;
    }

    const uploadMatch = /^\/api\/conversations\/([^/]+)\/uploads\/([^/]+)$/.exec(url.pathname);
    if (req.method === "GET" && uploadMatch) {
      const id = decodeURIComponent(uploadMatch[1]);
      const name = decodeURIComponent(uploadMatch[2]);
      const file = readUploadedImage(id, name);
      if (!file) {
        sendJson(res, 404, { ok: false, error: "图片不存在" });
        return;
      }
      res.writeHead(200, { "Content-Type": file.mime, "Content-Length": file.data.length, "Cache-Control": "private, max-age=3600" });
      res.end(file.data);
      return;
    }

    const sendMatch = /^\/api\/conversations\/([^/]+)\/send$/.exec(url.pathname);
    if (req.method === "POST" && sendMatch) {
      const id = decodeURIComponent(sendMatch[1]);
      if (!isValidConversationId(id)) {
        sendJson(res, 400, { ok: false, error: "无效的会话 ID" });
        return;
      }
      try {
        const body = await readRequestPayload(req);
        const content = String(body?.content || "").trim();
        const model = String(body?.model || "").trim();
        const images = Array.isArray(body?.images) ? body.images : [];
        if (!content && !images.length) {
          sendJson(res, 400, { ok: false, error: "消息内容不能为空" });
          return;
        }
        const finalPrompt = buildPromptWithImages(content || "请查看我上传的图片", images);
        const args = ["send-message", "--as-user"];
        if (model) args.push(`--model=${model}`);
        args.push(id, finalPrompt);
        const resApi = await execAgentApi(args);
        if (!resApi.ok) {
          sendJson(res, 502, { ok: false, error: resApi.error });
          return;
        }
        sendJson(res, 200, { ok: true, conversationId: id, stdout: resApi.stdout });
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err.message });
      }
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/conversations") {
      try {
        const body = await readRequestPayload(req);
        const prompt = String(body?.prompt || "").trim();
        const model = String(body?.model || "").trim();
        const projectId = String(body?.projectId || "").trim();
        if (!prompt) {
          sendJson(res, 400, { ok: false, error: "任务内容不能为空" });
          return;
        }
        if (projectId) {
          const fb = await createConversationFallback({ prompt, model, projectId });
          if (fb.ok) {
            sendJson(res, 200, { ok: true, conversationId: fb.conversationId });
            return;
          }
        }
        const args = ["new-conversation"];
        if (model) args.push(`--model=${model}`);
        args.push(prompt);
        const resApi = await execAgentApi(args);
        if (resApi.ok) {
          sendJson(res, 200, { ok: true, conversationId: extractCreatedId(resApi.stdout) });
          return;
        }
        const fb = await createConversationFallback({ prompt, model, projectId });
        if (!fb.ok) {
          sendJson(res, 502, { ok: false, error: `${resApi.error}; ${fb.error}` });
          return;
        }
        sendJson(res, 200, { ok: true, conversationId: fb.conversationId });
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err.message });
      }
      return;
    }

    sendJson(res, 404, { ok: false, error: "Not Found" });
  });

  await new Promise((resolveDone, reject) => {
    server.once("error", reject);
    server.listen(cfg.port, cfg.host, () => resolveDone());
  });

  const cur = authStore.getState();
  const lanIps = getLanIpv4Addresses();
  const lanUrls = lanIps.map((x) => `http://${x.address}:${cfg.port}`);
  process.stderr.write(`[lan-mobile-bridge] listening on http://${cfg.host}:${cfg.port} (auth=${cur.mode})\n`);
  for (const u of lanUrls) {
    const suffix = cur.mode === "code" ? `/?code=${cur.code}` : cur.mode === "token" ? `/?token=${cur.token}` : "/";
    process.stderr.write(`[lan-mobile-bridge] mobile URL: ${u}${suffix}\n`);
  }

  const auxPort = Number(process.env.ANTIGRAVITY_SIDECAR_WEB_PORT || "");
  if (Number.isInteger(auxPort) && auxPort > 0) {
    const auxServer = createServer(async (req, res) => {
      const url = new URL(req.url || "/", "http://127.0.0.1");
      if (req.method === "POST" && url.pathname === "/aux/auth") {
        try {
          const body = await readRequestPayload(req);
          if (body.mode && VALID_MODES.has(body.mode)) authStore.setMode(body.mode);
          if (body.rotate === "code") authStore.rotateCode();
          if (body.rotate === "token") authStore.rotateToken();
          sendJson(res, 200, { ok: true, ...authStore.getState() });
        } catch (err) {
          sendJson(res, 400, { ok: false, error: err.message });
        }
        return;
      }
      sendHtml(res, 200, renderAuxPaneHtml({ state: authStore.getState(), lanUrls, mdnsHost: getMdnsHost(), port: cfg.port, isSidecar }));
    });
    auxServer.listen(auxPort, "127.0.0.1", () => {
      process.stderr.write(`[lan-mobile-bridge] aux pane on http://127.0.0.1:${auxPort}\n`);
    });
  }
}

main().catch((err) => {
  process.stderr.write(`[lan-mobile-bridge] fatal: ${err?.stack || err}\n`);
  process.exit(1);
});
