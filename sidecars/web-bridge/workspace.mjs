import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, extname, join, resolve } from "node:path";
import { getAppDataDir, isValidConversationId } from "./transcript.mjs";

const BLOCKED_BASENAMES = new Set([
  "auth.json",
  ".lan-token",
  "config.json",
  ".env",
  "id_rsa",
  "id_ed25519",
  "antigravity-oauth-token-unified",
]);

const DEFAULT_MODELS = [
  { id: "gemini-4-neon-high", label: "Gemini Neon (High)" },
  { id: "gemini-4-neon-xhigh", label: "Gemini Neon (XHigh)" },
  { id: "gemini-4-neon-medium", label: "Gemini Neon (Medium)" },
  { id: "gemini-4-neon-low", label: "Gemini Neon (Low)" },
  { id: "gemini-4-carbon-medium", label: "Gemini Carbon (Medium)" },
  { id: "gemini-4-carbon-high", label: "Gemini Carbon (High)" },
  { id: "gemini-4-carbon-low", label: "Gemini Carbon (Low)" },
  { id: "gemini-helium-high", label: "Gemini Helium (High)" },
  { id: "gemini-helium-xhigh", label: "Gemini Helium (XHigh)" },
  { id: "gemini-helium-medium", label: "Gemini Helium (Medium)" },
  { id: "gemini-helium-low", label: "Gemini Helium (Low)" },
  { id: "gemini-4-hydrogen-high", label: "Gemini Hydrogen (High)" },
  { id: "gemini-4-hydrogen-xhigh", label: "Gemini Hydrogen (XHigh)" },
  { id: "gemini-4-hydrogen-medium", label: "Gemini Hydrogen (Medium)" },
  { id: "gemini-4-hydrogen-low", label: "Gemini Hydrogen (Low)" },
  { id: "gemini-pro-orchestrator-neon", label: "Orchestrator (Neon)" },
  { id: "gemini-pro-orchestrator", label: "Orchestrator (Carbon)" },
  { id: "claude-opus-5-5-low", label: "Claude Opus 5.5 (Low)" },
  { id: "claude-opus-5-5-medium", label: "Claude Opus 5.5 (Medium)" },
  { id: "claude-opus-5-5-high", label: "Claude Opus 5.5 (High)" },
  { id: "claude-sonnet-5-5-low", label: "Claude Sonnet 5.5 (Low)" },
  { id: "claude-sonnet-5-5-medium", label: "Claude Sonnet 5.5 (Medium)" },
  { id: "claude-sonnet-5-5-high", label: "Claude Sonnet 5.5 (High)" },
];

let cachedModels = [...DEFAULT_MODELS];
let modelRefreshStarted = false;
let cachedUsage = { items: [], updatedAt: "" };
let usagePending = false;

export function getCachedModels() {
  return cachedModels;
}

export function parseAgyUsageOutput(stdout) {
  const items = [];
  for (const line of String(stdout || "").split("\n")) {
    const clean = line.replace(/\r/g, "").trim();
    if (!clean) continue;
    const parts = clean.split("\t").map((s) => s.trim());
    if (parts.length >= 3 && /%$/.test(parts[2])) {
      items.push({
        group: parts[0],
        metric: parts[1],
        remaining: parts[2],
        resetAt: parts[3] || "",
      });
    }
  }
  return items;
}

export function fetchUsageInfo({ force = false } = {}) {
  const fresh = cachedUsage.updatedAt && (Date.now() - Date.parse(cachedUsage.updatedAt) < 10 * 60_000);
  if (!force && fresh && cachedUsage.items.length) {
    return Promise.resolve({ ok: true, ...cachedUsage });
  }
  if (usagePending) return Promise.resolve({ ok: true, ...cachedUsage, refreshing: true });
  usagePending = true;
  return new Promise((resolveDone) => {
    execFile(resolveAgyBin(), ["usage"], { timeout: 20_000, maxBuffer: 256 * 1024 }, (err, stdout) => {
      usagePending = false;
      if (err || !stdout) {
        resolveDone({ ok: false, error: "暂无法读取配额", ...cachedUsage });
        return;
      }
      const items = parseAgyUsageOutput(stdout);
      cachedUsage = { items, updatedAt: new Date().toISOString() };
      resolveDone({ ok: true, ...cachedUsage });
    });
  });
}

export function parseAgyModelsOutput(stdout) {
  const parsed = [];
  for (const line of String(stdout || "").split("\n")) {
    const clean = line.replace(/\r/g, "").trim();
    const m = /^([a-z0-9._-]+)(?:\t|\s{2,})(.+)$/i.exec(clean);
    if (m) parsed.push({ id: m[1].trim(), label: m[2].trim() });
  }
  return parsed;
}

function resolveAgyBin() {
  const candidates = [
    join(homedir(), ".local", "bin", "agy"),
    "/usr/local/bin/agy",
    "/opt/homebrew/bin/agy",
  ];
  for (const p of candidates) {
    if (existsSync(p)) return p;
  }
  return "agy";
}

export function refreshModelsInBackground() {
  if (modelRefreshStarted) return;
  modelRefreshStarted = true;
  execFile(resolveAgyBin(), ["models"], { timeout: 45_000, maxBuffer: 512 * 1024 }, (err, stdout) => {
    if (err || !stdout) return;
    const parsed = parseAgyModelsOutput(stdout);
    if (parsed.length >= 3) {
      cachedModels = parsed;
    }
  });
}

/** Discover known workspace directories from ~/.gemini/projects.json + scratch/plugins. */
export function listWorkspaceRoots() {
  const roots = [];
  const seen = new Set();
  const add = (dir, label) => {
    if (!dir) return;
    try {
      const real = realpathSync(dir);
      if (seen.has(real) || !statSync(real).isDirectory()) return;
      seen.add(real);
      roots.push({ path: real, label: label || basename(real) });
    } catch {
      /* ignore missing dir */
    }
  };

  try {
    const pfile = join(homedir(), ".gemini", "projects.json");
    if (existsSync(pfile)) {
      const raw = JSON.parse(readFileSync(pfile, "utf8"));
      for (const [p, name] of Object.entries(raw?.projects || {})) {
        if (p !== "/" && p !== "/private/tmp" && p !== homedir()) {
          add(p, String(name || basename(p)));
        }
      }
    }
  } catch {
    /* ignore */
  }

  // Also include git repos inside scratch
  const scratchDir = join(getAppDataDir(), "scratch");
  try {
    if (existsSync(scratchDir)) {
      for (const sub of readdirSync(scratchDir, { withFileTypes: true })) {
        if (sub.isDirectory() && existsSync(join(scratchDir, sub.name, ".git"))) {
          add(join(scratchDir, sub.name), sub.name);
        }
      }
    }
  } catch {
    /* ignore */
  }

  add(scratchDir, "antigravity-scratch");
  add(join(homedir(), ".gemini", "config", "plugins"), "plugins");
  add(join(getAppDataDir(), "brain"), "brain-artifacts");
  return roots;
}

/** Walk upward from referenced paths to detect the nearest matching Git repository root. */
export function detectGitRootFromPaths(paths = []) {
  for (const raw of paths) {
    let cur = String(raw || "").trim();
    if (!cur.startsWith("/")) continue;
    try {
      if (existsSync(cur) && statSync(cur).isFile()) cur = dirname(cur);
    } catch {
      cur = dirname(cur);
    }
    for (let depth = 0; depth < 8 && cur && cur !== "/"; depth++) {
      if (existsSync(join(cur, ".git")) && isWithinAllowedRoots(cur)) {
        return cur;
      }
      const parent = dirname(cur);
      if (parent === cur) break;
      cur = parent;
    }
  }
  return "";
}

function isSensitivePath(resolved) {
  const base = basename(resolved).toLowerCase();
  if (BLOCKED_BASENAMES.has(base)) return true;
  if (/^\.env(\.|$)/i.test(base)) return true;
  if (/\.(pem|key|p12|keystore)$/i.test(base)) return true;
  if (resolved.includes("/.ssh/") || resolved.includes("/.gnupg/")) return true;
  if (resolved === join(homedir(), ".gemini", "config", "config.json")) return true;
  return false;
}

function isWithinAllowedRoots(resolved) {
  const allowedPrefixes = [
    ...listWorkspaceRoots().map((r) => r.path),
    join(getAppDataDir(), "brain"),
    join(homedir(), ".gemini", "config", "plugins"),
    join(homedir(), ".gemini", "antigravity", "builtin", "skills"),
  ];
  return allowedPrefixes.some((p) => {
    try {
      const rp = realpathSync(p);
      return resolved === rp || resolved.startsWith(`${rp}/`);
    } catch {
      return false;
    }
  });
}

export function readSafeWorkspaceFile(rawPath) {
  const clean = String(rawPath || "").replace(/^file:\/\//i, "").split("#")[0].trim();
  if (!clean || !clean.startsWith("/")) return { ok: false, error: "仅支持绝对路径文件预览" };
  let resolved;
  try {
    resolved = realpathSync(resolve(clean));
  } catch {
    return { ok: false, error: "文件不存在" };
  }
  if (isSensitivePath(resolved) || !isWithinAllowedRoots(resolved)) {
    return { ok: false, error: "该路径不在允许的工作区预览范围内" };
  }
  const st = statSync(resolved);
  if (!st.isFile()) return { ok: false, error: "目标不是文件" };
  if (st.size > 512 * 1024) return { ok: false, error: "文件超过 512KB，暂不预览" };

  return {
    ok: true,
    path: resolved,
    name: basename(resolved),
    size: st.size,
    content: readFileSync(resolved, "utf8"),
  };
}

export function searchWorkspaceFiles(rootPath, query = "", { limit = 30 } = {}) {
  let resolved;
  try {
    resolved = realpathSync(resolve(String(rootPath || "")));
  } catch {
    return [];
  }
  if (!isWithinAllowedRoots(resolved)) return [];
  const q = String(query || "").trim().toLowerCase();
  const out = [];
  const skip = new Set(["node_modules", ".git", ".next", "dist", "build", ".venv", "__pycache__"]);

  const walk = (dir, depth) => {
    if (depth > 4 || out.length >= limit) return;
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const ent of entries) {
      if (out.length >= limit) break;
      if (ent.name.startsWith(".") && ent.name !== ".gitignore") continue;
      if (skip.has(ent.name)) continue;
      const full = join(dir, ent.name);
      if (ent.isDirectory()) {
        walk(full, depth + 1);
      } else if (ent.isFile() && !isSensitivePath(full)) {
        const rel = full.slice(resolved.length + 1);
        if (!q || rel.toLowerCase().includes(q)) {
          out.push({ name: ent.name, rel, path: full });
        }
      }
    }
  };
  walk(resolved, 0);
  return out;
}

export function parsePerFileDiff(diffText) {
  const sections = [];
  const raw = String(diffText || "");
  if (!raw.trim()) return sections;
  const parts = raw.split(/^diff --git /m).filter(Boolean);
  for (const part of parts) {
    const lines = part.split("\n");
    const first = lines[0] || "";
    const m = /a\/(.+?)\s+b\/(.+)$/.exec(first);
    const file = m ? m[2] : first;
    let added = 0;
    let deleted = 0;
    for (let i = 1; i < lines.length; i++) {
      const l = lines[i];
      if (l.startsWith("+") && !l.startsWith("+++")) added++;
      else if (l.startsWith("-") && !l.startsWith("---")) deleted++;
    }
    sections.push({
      file,
      added,
      deleted,
      patch: lines.slice(1).join("\n").slice(0, 20_000),
    });
  }
  return sections;
}

export function getGitDiffSummary(rootPath) {
  let resolved;
  try {
    resolved = realpathSync(resolve(String(rootPath || "")));
  } catch {
    return Promise.resolve({ ok: false, error: "工作区目录不存在" });
  }
  if (!isWithinAllowedRoots(resolved)) {
    return Promise.resolve({ ok: false, error: "目录不在允许的工作区范围内" });
  }
  return new Promise((resolveDone) => {
    execFile("git", ["status", "--porcelain"], { cwd: resolved, timeout: 4000 }, (err, statusOut) => {
      if (err) {
        resolveDone({ ok: false, error: "该目录不是 Git 仓库" });
        return;
      }
      execFile("git", ["diff", "HEAD"], { cwd: resolved, timeout: 5000, maxBuffer: 512 * 1024 }, (diffErr, diffOut) => {
        const files = String(statusOut || "")
          .split("\n")
          .filter(Boolean)
          .map((line) => ({ status: line.slice(0, 2).trim() || "M", file: line.slice(3).trim() }));
        const diffText = diffErr ? "" : String(diffOut || "");
        const trimmedDiff = diffText.length > 64_000 ? `${diffText.slice(0, 64_000)}\n...(diff truncated)` : diffText;
        resolveDone({
          ok: true,
          root: resolved,
          files,
          diffFiles: parsePerFileDiff(trimmedDiff),
          diff: trimmedDiff,
        });
      });
    });
  });
}

export async function listAvailableSkills() {
  const addr = process.env.ANTIGRAVITY_LS_ADDRESS || "";
  const csrf = process.env.ANTIGRAVITY_CSRF_TOKEN || "";
  if (addr && csrf) {
    try {
      const resp = await fetch(`http://${addr}/exa.language_server_pb.LanguageServerService/GetAllPlugins`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-codeium-csrf-token": csrf },
        body: "{}",
        signal: AbortSignal.timeout(2500),
      });
      if (resp.ok) {
        const data = await resp.json();
        const skills = [];
        for (const p of data?.plugins || []) {
          if (p.disabled) continue;
          for (const s of p.skills || []) {
            if (s?.name) skills.push({ name: s.name, description: s.description || "", plugin: p.name });
          }
        }
        return skills;
      }
    } catch {
      /* fallback below */
    }
  }
  return [];
}

export function saveUploadedImage(conversationId, { filename = "image.png", dataUrl = "" } = {}) {
  if (!isValidConversationId(conversationId)) return { ok: false, error: "无效的会话 ID" };
  const m = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/i.exec(String(dataUrl || "").trim());
  if (!m) return { ok: false, error: "仅支持 PNG/JPEG/WebP/GIF 图片" };

  const buf = Buffer.from(m[2], "base64");
  if (buf.length > 8 * 1024 * 1024) return { ok: false, error: "图片不能超过 8MB" };

  const extFromMime = { "image/png": ".png", "image/jpeg": ".jpg", "image/webp": ".webp", "image/gif": ".gif" };
  const ext = extFromMime[m[1].toLowerCase()] || extname(filename) || ".png";
  const safeName = `mobile_${Date.now()}_${randomBytes(3).toString("hex")}${ext}`;
  const dir = join(getAppDataDir(), "brain", conversationId.trim(), ".user_uploaded");
  mkdirSync(dir, { recursive: true });
  const full = join(dir, safeName);
  writeFileSync(full, buf);
  return { ok: true, name: safeName, path: full };
}
