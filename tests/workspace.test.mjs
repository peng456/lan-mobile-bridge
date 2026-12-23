import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { parseAgyModelsOutput, parseAgyUsageOutput, parsePerFileDiff, readSafeWorkspaceFile, saveUploadedImage } from "../sidecars/web-bridge/workspace.mjs";

test("parseAgyUsageOutput parses tab-separated usage metrics", () => {
  const sample = "Gemini Models\tWeekly Limit Remaining\t56%\t2026-12-28T12:01:41Z\nClaude and GPT models\tFive Hour Limit Remaining\t100%\t\n";
  assert.deepEqual(parseAgyUsageOutput(sample), [
    { group: "Gemini Models", metric: "Weekly Limit Remaining", remaining: "56%", resetAt: "2026-12-28T12:01:41Z" },
    { group: "Claude and GPT models", metric: "Five Hour Limit Remaining", remaining: "100%", resetAt: "" },
  ]);
});

test("parsePerFileDiff splits unified diff into per-file sections with counts", () => {
  const diff = "diff --git a/foo.js b/foo.js\n--- a/foo.js\n+++ b/foo.js\n@@ -1 +1,2 @@\n-old\n+new\n+more\n";
  const parsed = parsePerFileDiff(diff);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].file, "foo.js");
  assert.equal(parsed[0].added, 2);
  assert.equal(parsed[0].deleted, 1);
});

test("parseAgyModelsOutput parses both tab-separated and space-separated model lines", () => {
  const sample = "Fetching available models...\ngemini-4-neon-high\tGemini Neon (High)\nclaude-sonnet-5-5-high  Claude Sonnet 5.5 (High)\n";
  assert.deepEqual(parseAgyModelsOutput(sample), [
    { id: "gemini-4-neon-high", label: "Gemini Neon (High)" },
    { id: "claude-sonnet-5-5-high", label: "Claude Sonnet 5.5 (High)" },
  ]);
});

const CONV_ID = "11111111-2222-3333-4444-555555555555";

test("readSafeWorkspaceFile blocks sensitive files and non-allowed paths", () => {
  const root = mkdtempSync(join(tmpdir(), "lan-ws-test-"));
  const prevDir = process.env.ANTIGRAVITY_APP_DATA_DIR;
  process.env.ANTIGRAVITY_APP_DATA_DIR = root;

  try {
    const brainDir = join(root, "brain", CONV_ID);
    mkdirSync(brainDir, { recursive: true });
    writeFileSync(join(brainDir, "notes.md"), "# Hello\n");
    writeFileSync(join(brainDir, ".env.local"), "SECRET=123\n");

    const okRes = readSafeWorkspaceFile(join(brainDir, "notes.md"));
    assert.equal(okRes.ok, true);
    assert.equal(okRes.name, "notes.md");

    const envRes = readSafeWorkspaceFile(join(brainDir, ".env.local"));
    assert.equal(envRes.ok, false);

    const etcRes = readSafeWorkspaceFile("/etc/passwd");
    assert.equal(etcRes.ok, false);
  } finally {
    if (prevDir === undefined) delete process.env.ANTIGRAVITY_APP_DATA_DIR;
    else process.env.ANTIGRAVITY_APP_DATA_DIR = prevDir;
    rmSync(root, { recursive: true, force: true });
  }
});

test("saveUploadedImage validates dataUrl and saves safely", () => {
  const root = mkdtempSync(join(tmpdir(), "lan-upload-test-"));
  const prevDir = process.env.ANTIGRAVITY_APP_DATA_DIR;
  process.env.ANTIGRAVITY_APP_DATA_DIR = root;

  try {
    const bad = saveUploadedImage(CONV_ID, { dataUrl: "not-an-image" });
    assert.equal(bad.ok, false);

    const png1x1 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
    const good = saveUploadedImage(CONV_ID, { filename: "shot.png", dataUrl: png1x1 });
    assert.equal(good.ok, true);
    assert.match(good.name, /^mobile_\d+_[0-9a-f]+\.png$/);
  } finally {
    if (prevDir === undefined) delete process.env.ANTIGRAVITY_APP_DATA_DIR;
    else process.env.ANTIGRAVITY_APP_DATA_DIR = prevDir;
    rmSync(root, { recursive: true, force: true });
  }
});
