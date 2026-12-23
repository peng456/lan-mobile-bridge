import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createAuthStore, tokensEqual } from "../sidecars/web-bridge/auth.mjs";

test("tokensEqual compares safely in constant length check", () => {
  assert.equal(tokensEqual("abc123", "abc123"), true);
  assert.equal(tokensEqual("abc123", "abc124"), false);
  assert.equal(tokensEqual("abc", "abcd"), false);
  assert.equal(tokensEqual("", ""), false);
});

test("createAuthStore defaults to code mode and persists auth.json", () => {
  const dir = mkdtempSync(join(tmpdir(), "lan-auth-test-"));
  try {
    const store = createAuthStore(dir);
    const st = store.getState();
    assert.equal(st.mode, "code");
    assert.match(st.code, /^\d{6}$/);
    assert.ok(st.token.length >= 16);

    const saved = JSON.parse(readFileSync(join(dir, "auth.json"), "utf8"));
    assert.equal(saved.mode, "code");
    assert.equal(saved.code, st.code);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("code mode enforces 6-digit verification and 5-attempt rate limit", () => {
  const dir = mkdtempSync(join(tmpdir(), "lan-auth-limit-"));
  try {
    const store = createAuthStore(dir, { modeOverride: "code", codeOverride: "246810" });
    assert.equal(store.verifySecret("246810", "10.0.0.2").ok, true);

    for (let i = 0; i < 5; i++) {
      const fail = store.verifySecret("000000", "10.0.0.9");
      assert.equal(fail.ok, false);
      assert.equal(fail.status, 401);
    }
    const blocked = store.verifySecret("246810", "10.0.0.9");
    assert.equal(blocked.ok, false);
    assert.equal(blocked.status, 429);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("mode switching and rotation update persisted credentials", () => {
  const dir = mkdtempSync(join(tmpdir(), "lan-auth-rot-"));
  try {
    const store = createAuthStore(dir, { modeOverride: "none", tokenOverride: "initial-secret-token-123" });
    assert.equal(store.verifySecret("", "1.1.1.1").ok, true);

    store.setMode("token");
    assert.equal(store.verifySecret("wrong", "1.1.1.1").ok, false);
    assert.equal(store.verifySecret("initial-secret-token-123", "1.1.1.1").ok, true);

    const oldToken = store.getState().token;
    store.rotateToken();
    assert.notEqual(store.getState().token, oldToken);
    assert.equal(store.verifySecret(oldToken, "1.1.1.1").ok, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
