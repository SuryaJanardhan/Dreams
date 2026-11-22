import { test } from "node:test";
import assert from "node:assert/strict";
import {
  captionPhrases,
  captionAt,
} from "../src/automation/rendering/caption-layout.js";
import { loadSheetsConfig } from "../src/automation/operations/config.js";
import {
  command,
  assertAudio,
  measureMix,
} from "../src/automation/operations/media.js";
import { createWorkspace } from "../src/automation/workspace/index.js";
import { validateNarrationDuration } from "../src/automation/voice/index.js";
import { validateDeterministicQuality } from "../src/automation/quality/index.js";
import type { ContentPlan, VisualPlan, CaptionTrack } from "../src/automation/domain.js";
test("captions follow punctuation and hold a phrase briefly across a breath", () => {
  const words = [
    { text: "Request", start: 0, end: 0.3 },
    { text: "arrives.", start: 0.4, end: 0.7 },
    { text: "Server", start: 0.9, end: 1.2 },
    { text: "responds.", start: 1.3, end: 1.6 },
  ];
  const phrases = captionPhrases(words);
  assert.equal(phrases.length, 2);
  assert.deepEqual(
    captionAt(phrases, 0.8).map((w) => w.text),
    ["Request", "arrives."],
  );
  assert.deepEqual(
    captionAt(phrases, 0.95).map((w) => w.text),
    ["Server", "responds."],
  );
  assert.deepEqual(captionAt(phrases, 2), []);
});
test("natural narration duration is accepted without forcing exactly sixty seconds", () => {
  assert.doesNotThrow(() => validateNarrationDuration(47));
  assert.doesNotThrow(() => validateNarrationDuration(65));
  assert.throws(() => validateNarrationDuration(30), /35–65/);
  assert.throws(() => validateNarrationDuration(70), /35–65/);
});
test("caption phrases never exceed five words", () => {
  const words = Array.from({ length: 11 }, (_item, index) => ({
    text: `word${index}`,
    start: index * 0.2,
    end: index * 0.2 + 0.15,
  }));
  assert.deepEqual(
    captionPhrases(words).map((phrase) => phrase.words.length),
    [5, 5, 1],
  );
});
test("control plane works without unrelated ML or publishing credentials", () => {
  const config = loadSheetsConfig({
    GOOGLE_SHEET_ID: "fixture",
    GOOGLE_CREDENTIALS: JSON.stringify({
      client_email: "test@example.com",
      private_key: "fixture",
    }),
  });
  assert.equal(config.SHEET_TAB, "Sheet1");
  assert.throws(() => loadSheetsConfig({}), /control credentials/);
});
test("audio signal validation rejects silent narration and measures a real mix", async () => {
  const workspace = await createWorkspace(
    process.cwd(),
    `audio-check-${Date.now()}`,
  );
  const signal = AbortSignal.timeout(30000);
  try {
    const silent = workspace.file("silence.wav");
    await command(
      "ffmpeg",
      [
        "-y",
        "-f",
        "lavfi",
        "-i",
        "anullsrc=r=24000:cl=mono",
        "-t",
        "1",
        silent,
      ],
      signal,
    );
    await assert.rejects(assertAudio(silent, signal), /audible energy/);
    const clipped = workspace.file("clipped.wav");
    await command(
      "ffmpeg",
      [
        "-y",
        "-f",
        "lavfi",
        "-i",
        "sine=frequency=440:sample_rate=24000",
        "-af",
        "volume=100",
        "-t",
        "1",
        clipped,
      ],
      signal,
    );
    await assert.rejects(assertAudio(clipped, signal), /clipp/i);
    const audible = workspace.file("audible.wav");
    await command(
      "ffmpeg",
      [
        "-y",
        "-f",
        "lavfi",
        "-i",
        "sine=frequency=440:sample_rate=24000",
        "-t",
        "1",
        audible,
      ],
      signal,
    );
    assert.equal((await assertAudio(audible, signal)).sampleRate, 24000);
    assert.ok(
      Number.isFinite((await measureMix(audible, signal)).integratedLufs),
    );
  } finally {
    await workspace.cleanup();
  }
});

test("deterministic quality validation enforces dimensions, duration agreement, and composition score", () => {
  const content: ContentPlan = {
    type: "comparison",
    title: "JWT vs Sessions",
    narration: "JWT travels with requests while sessions stay in a central store.",
    beats: [
      { id: "b1", text: "JWT travels with requests", purpose: "State travel" },
      { id: "b2", text: "sessions stay in a central store", purpose: "Central state" },
    ],
    copies: {
      youtube: { title: "JWT vs Sessions", description: "Desc" },
      instagram: { title: "JWT vs Sessions", description: "Desc" },
      facebook: { title: "JWT vs Sessions", description: "Desc" },
    },
    research: { mode: "gemini-best-effort", summary: "Research", sources: [] },
    grade: 90,
  };
  const plan: VisualPlan = {
    version: 2,
    world: [
      {
        id: "jwt-token",
        kind: "token",
        label: "JWT",
        semantic: "active",
        box: { x: 60, y: 160, width: 360, height: 280 },
      },
      {
        id: "session-store",
        kind: "database",
        label: "Session store",
        semantic: "success",
        box: { x: 480, y: 160, width: 360, height: 280 },
      },
    ],
    timeline: [
      {
        id: "a1",
        beatId: "b1",
        action: "reveal",
        objectIds: ["jwt-token"],
        anchor: "JWT travels",
        motion: "soft-enter",
      },
      {
        id: "a2",
        beatId: "b2",
        action: "reveal",
        objectIds: ["session-store"],
        anchor: "sessions stay",
        motion: "soft-enter",
      },
    ],
    camera: [],
    assetIntents: [],
    proposedPrimitives: [],
  };
  const captions: CaptionTrack = {
    words: [
      { text: "JWT", start: 0, end: 0.5 },
      { text: "travels", start: 0.5, end: 1.0 },
    ],
    beats: [{ ...content.beats[0]!, start: 0, end: 1.0 }],
    duration: 48.0,
  };
  const validVideo = {
    duration: 48.2,
    width: 1080,
    height: 1920,
  };

  const validResult = validateDeterministicQuality(validVideo, plan, content, captions);
  assert.equal(validResult.valid, true);
  assert.equal(validResult.errors.length, 0);
  assert.ok(validResult.occupancyRatio > 0.15);

  const invalidVideo = {
    duration: 48.2,
    width: 720,
    height: 1280,
  };
  const invalidResult = validateDeterministicQuality(invalidVideo, plan, content, captions);
  assert.equal(invalidResult.valid, false);
  assert.ok(invalidResult.errors.some((err) => err.includes("1080x1920")));

  const mismatchedCaptions: CaptionTrack = {
    ...captions,
    duration: 42.0,
  };
  const durationMismatchResult = validateDeterministicQuality(validVideo, plan, content, mismatchedCaptions);
  assert.equal(durationMismatchResult.valid, false);
  assert.ok(durationMismatchResult.errors.some((err) => err.includes("Duration discrepancy")));
});
