import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  extractUploadedImages,
  extractUserText,
  isValidConversationId,
  readFullStepContent,
  readTranscriptDetail,
} from "../sidecars/web-bridge/transcript.mjs";

const CONV_ID = "11111111-2222-3333-4444-555555555555";

test("isValidConversationId validates strict UUID format", () => {
  assert.equal(isValidConversationId(CONV_ID), true);
  assert.equal(isValidConversationId("../etc/passwd"), false);
  assert.equal(isValidConversationId("not-a-uuid"), false);
});

test("extractUserText and extractUploadedImages parse metadata cleanly", () => {
  const raw = `<USER_REQUEST>\nHello AGY\n</USER_REQUEST>\n<ADDITIONAL_METADATA>\n- /tmp/.user_uploaded/pic_1.png\n</ADDITIONAL_METADATA>`;
  assert.equal(extractUserText(raw), "Hello AGY");
  assert.deepEqual(extractUploadedImages(raw), ["pic_1.png"]);
});

test("readTranscriptDetail parses ask_question, thinking, tool outputs, and pagination", () => {
  const root = mkdtempSync(join(tmpdir(), "lan-transcript-test-"));
  const prevDir = process.env.ANTIGRAVITY_APP_DATA_DIR;
  process.env.ANTIGRAVITY_APP_DATA_DIR = root;

  try {
    const logsDir = join(root, "brain", CONV_ID, ".system_generated", "logs");
    mkdirSync(logsDir, { recursive: true });
    const lines = [
      { step_index: 0, source: "USER_EXPLICIT", type: "USER_INPUT", status: "DONE", content: "<USER_REQUEST>\nFirst question\n</USER_REQUEST>" },
      {
        step_index: 1,
        source: "MODEL",
        type: "PLANNER_RESPONSE",
        status: "DONE",
        model: "gemini-4-hydrogen-high",
        thinking: "Checking options carefully",
        input_tokens: 100,
        output_tokens: 40,
        tool_calls: [
          { name: "ask_question", args: { questions: JSON.stringify([{ question: "Pick one?", options: ["A", "B"] }]) } },
        ],
      },
      { step_index: 2, source: "MODEL", type: "GENERIC", status: "DONE", content: "A1: B" },
      {
        step_index: 3,
        source: "MODEL",
        type: "PLANNER_RESPONSE",
        status: "DONE",
        tool_calls: [{ name: "run_command", args: { CommandLine: "\"echo hi\"", toolSummary: "\"Say hi\"" } }],
      },
      { step_index: 4, source: "MODEL", type: "GENERIC", status: "DONE", exit_code: 0, content: "hi", truncated_fields: ["content"] },
      { step_index: 5, source: "MODEL", type: "PLANNER_RESPONSE", status: "DONE", thinking: "Done thinking", content: "Final answer" },
    ];
    writeFileSync(join(logsDir, "transcript.jsonl"), lines.map((x) => JSON.stringify(x)).join("\n"));
    writeFileSync(
      join(logsDir, "transcript_full.jsonl"),
      JSON.stringify({ step_index: 4, content: "full untruncated hi output", exit_code: 0 }) + "\n",
    );

    const full = readTranscriptDetail(CONV_ID, { limit: 20 });
    assert.equal(full.totalMessages, 5);
    assert.equal(full.hasMore, false);
    assert.equal(full.messages[0].role, "user");
    assert.equal(full.messages[1].role, "question");
    assert.equal(full.messages[1].pending, false);
    assert.equal(full.messages[1].answers[0], "B");
    assert.equal(full.messages[2].thinking, "Checking options carefully");
    assert.equal(full.messages[3].toolDetails[0].output, "hi");
    assert.equal(full.messages[3].toolDetails[0].hasFullOutput, true);
    assert.equal(full.messages[4].thinking, "Done thinking");

    const page1 = readTranscriptDetail(CONV_ID, { limit: 2 });
    assert.equal(page1.hasMore, true);
    assert.equal(page1.messages.length, 2);

    const page0 = readTranscriptDetail(CONV_ID, { limit: 5, beforeStep: page1.messages[0].stepIndex });
    assert.equal(page0.hasMore, false);
    assert.equal(page0.messages.length, 3);

    const stepRes = readFullStepContent(CONV_ID, 4);
    assert.equal(stepRes.ok, true);
    assert.equal(stepRes.content, "full untruncated hi output");
  } finally {
    if (prevDir === undefined) delete process.env.ANTIGRAVITY_APP_DATA_DIR;
    else process.env.ANTIGRAVITY_APP_DATA_DIR = prevDir;
    rmSync(root, { recursive: true, force: true });
  }
});
