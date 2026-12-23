import { randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const VALID_MODES = new Set(["none", "code", "token"]);

export function generateCode6() {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export function generateToken() {
  return randomBytes(24).toString("base64url");
}

export function tokensEqual(a, b) {
  const bufA = Buffer.from(String(a || ""), "utf8");
  const bufB = Buffer.from(String(b || ""), "utf8");
  if (!bufA.length || bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/** Load or initialize persistent auth.json in the sidecar directory. */
export function createAuthStore(baseDir, { modeOverride = "", codeOverride = "", tokenOverride = "" } = {}) {
  const authFile = join(baseDir, "auth.json");
  const legacyTokenFile = join(baseDir, ".lan-token");

  let legacyToken = "";
  try {
    if (existsSync(legacyTokenFile)) {
      legacyToken = readFileSync(legacyTokenFile, "utf8").trim();
    }
  } catch {
    /* ignore */
  }

  let state = {
    mode: "code",
    code: generateCode6(),
    token: legacyToken.length >= 16 ? legacyToken : generateToken(),
  };

  try {
    if (existsSync(authFile)) {
      const saved = JSON.parse(readFileSync(authFile, "utf8"));
      if (saved && typeof saved === "object") {
        if (VALID_MODES.has(saved.mode)) state.mode = saved.mode;
        if (/^\d{6}$/.test(String(saved.code || ""))) state.code = String(saved.code);
        if (typeof saved.token === "string" && saved.token.trim().length >= 16) {
          state.token = saved.token.trim();
        }
      }
    }
  } catch {
    /* use defaults */
  }

  if (VALID_MODES.has(modeOverride)) state.mode = modeOverride;
  if (/^\d{6}$/.test(codeOverride)) state.code = codeOverride;
  if (tokenOverride && tokenOverride.trim().length >= 16) state.token = tokenOverride.trim();

  const persist = () => {
    writeFileSync(authFile, JSON.stringify(state, null, 2) + "\n", { mode: 0o600 });
    writeFileSync(legacyTokenFile, `${state.token}\n`, { mode: 0o600 });
  };
  persist();

  // Simple in-memory rate limiter for 6-digit code brute-force protection.
  const failures = new Map();
  const isBlocked = (ip) => {
    const rec = failures.get(ip);
    if (!rec) return false;
    if (Date.now() > rec.until) {
      failures.delete(ip);
      return false;
    }
    return rec.count >= 5;
  };
  const recordFail = (ip) => {
    const rec = failures.get(ip) || { count: 0, until: 0 };
    rec.count += 1;
    rec.until = Date.now() + 30_000;
    failures.set(ip, rec);
  };
  const clearFail = (ip) => failures.delete(ip);

  return {
    getState: () => ({ ...state }),
    setMode: (nextMode) => {
      if (!VALID_MODES.has(nextMode)) throw new Error("认证模式必须是 none、code 或 token");
      state = { ...state, mode: nextMode };
      persist();
      return { ...state };
    },
    rotateCode: () => {
      state = { ...state, code: generateCode6() };
      persist();
      return { ...state };
    },
    rotateToken: () => {
      state = { ...state, token: generateToken() };
      persist();
      return { ...state };
    },
    expectedSecret: () => (state.mode === "code" ? state.code : state.mode === "token" ? state.token : ""),
    verifySecret: (candidate, clientIp = "unknown") => {
      if (state.mode === "none") return { ok: true };
      if (state.mode === "code") {
        if (isBlocked(clientIp)) {
          return { ok: false, status: 429, error: "验证码尝试次数过多，请 30 秒后再试" };
        }
        if (tokensEqual(String(candidate || "").trim(), state.code)) {
          clearFail(clientIp);
          return { ok: true };
        }
        recordFail(clientIp);
        return { ok: false, status: 401, error: "6 位验证码错误，请重试" };
      }
      if (tokensEqual(String(candidate || "").trim(), state.token)) {
        return { ok: true };
      }
      return { ok: false, status: 401, error: "访问令牌（Token）无效" };
    },
  };
}
