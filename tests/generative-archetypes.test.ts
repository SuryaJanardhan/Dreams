import { test } from "node:test";
import assert from "node:assert/strict";
import type { ContentPlan } from "../src/automation/domain.js";
import {
  ARCHETYPE_NAMES,
  archetypeSceneInputSchema,
  compileArchetypeScene,
} from "../src/automation/rendering/archetypes.js";
import { validateGenerativeScenes } from "../src/automation/rendering/generative.js";
import { DOT_ENGINE_BROWSER_SCRIPT } from "../src/automation/rendering/dot-engine.js";
import {
  MICRO_SCENE_MODES,
  SURFACE_BROWSER_SCRIPT,
  microSceneInputSchema,
  resolveMicroTimeline,
} from "../src/automation/rendering/surfaces.js";

test("all 6 visual archetypes compile cleanly into vertical 900x840 SVG scenes", () => {
  const beats = ARCHETYPE_NAMES.map((archetype, idx) => ({
    id: `b${idx + 1}`,
    purpose: `Demonstrate ${archetype}`,
    text: `Explaining step ${idx + 1} with ${archetype}.`,
  }));

  const content: ContentPlan = {
    title: "JWT vs Sessions",
    type: "comparison",
    narration: beats.map((b) => b.text).join(" "),
    beats,
    copies: {
      youtube: { title: "JWT vs Sessions", description: "Auth architecture." },
      instagram: { title: "JWT vs Sessions", description: "Auth architecture." },
      facebook: { title: "JWT vs Sessions", description: "Auth architecture." },
    },
    research: {
      mode: "fixture-research",
      summary: "Comparison between session IDs and JWT.",
      sources: [],
    },
    grade: 90,
  };

  const scenes = ARCHETYPE_NAMES.map((archetype, idx) => {
    const parsed = archetypeSceneInputSchema.parse({
      beatId: `b${idx + 1}`,
      archetype,
      kicker: `STEP ${idx + 1}`,
      title: `Testing ${archetype}`,
      accentWord: archetype,
      takeaway: "Full vertical SVG scene compiled cleanly",
      accent: "cyan",
    });
    const compiled = compileArchetypeScene(parsed);
    assert.match(compiled.html, /viewBox="0 0 900 840"/);
    assert.ok(compiled.animateJs.trim().length > 20, `${archetype} must animate`);
    return compiled;
  });

  const validated = validateGenerativeScenes({ scenes }, content);
  assert.equal(validated.scenes.length, 6);
});

test("generalized micro-scenes anchor monotonically to captions.words and scripts parse", () => {
  const words = [
    { text: "Most", start: 0.0, end: 0.3 },
    { text: "requests", start: 0.4, end: 0.9 },
    { text: "check", start: 1.0, end: 1.4 },
    { text: "connecttest", start: 4.1, end: 4.7 },
    { text: "then", start: 6.0, end: 6.4 },
    { text: "search", start: 8.2, end: 8.7 },
    { text: "efficiency", start: 9.0, end: 9.8 },
    { text: "and", start: 12.0, end: 12.2 },
    { text: "login", start: 13.5, end: 14.0 },
    { text: "verified", start: 17.5, end: 18.2 },
  ];
  const captions = {
    words,
    beats: [
      { id: "b1", purpose: "Hook", text: "Most requests check connecttest.", start: 0, end: 6 },
      { id: "b2", purpose: "Proof", text: "Then search efficiency and login verified.", start: 6, end: 20 },
    ],
    duration: 20,
    source: "fixture-captions" as const,
  };
  const content: ContentPlan = {
    title: "Test Generalized Micro-Scenes",
    type: "question",
    narration: captions.beats.map((b) => b.text).join(" "),
    beats: captions.beats.map(({ id, purpose, text }) => ({ id, purpose, text })),
    copies: {
      youtube: { title: "t", description: "d" },
      instagram: { title: "t", description: "d" },
      facebook: { title: "t", description: "d" },
    },
    research: { mode: "fixture-research", summary: "s", sources: [] },
    grade: 90,
  };

  const raw = MICRO_SCENE_MODES.map((mode, i) =>
    microSceneInputSchema.parse({
      beatId: i < 3 ? "b1" : "b2",
      anchorText: [
        "requests",
        "connecttest",
        "search",
        "efficiency",
        "and",
        "login",
        "verified",
        "verified",
      ][i],
      kicker: `step ${i + 1}`,
      title: `Mode ${mode}`,
      mode,
    }),
  );

  const { scenes, cueEvents } = resolveMicroTimeline(raw, content, captions);
  assert.equal(scenes.length, MICRO_SCENE_MODES.length);
  for (let i = 1; i < scenes.length; i++) {
    assert.ok(scenes[i]!.startTime > scenes[i - 1]!.startTime);
    assert.ok(scenes[i]!.endTime <= 20);
  }
  assert.ok(cueEvents.length >= 4);
  assert.doesNotThrow(() => new Function(DOT_ENGINE_BROWSER_SCRIPT));
  assert.doesNotThrow(() => new Function(SURFACE_BROWSER_SCRIPT));
});
