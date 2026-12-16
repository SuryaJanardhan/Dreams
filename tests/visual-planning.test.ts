import { test } from "node:test";
import assert from "node:assert/strict";
import type {
  CaptionTrack,
  ContentPlan,
  VisualPlan,
} from "../src/automation/domain.js";
import {
  assertRepairScope,
  completeVisualPlanActions,
  measureCompositionScore,
  normalizeGeneratedVisualPlan,
  parsePrimitiveSpec,
  validateVisualPlan,
  visualPlanSchema,
} from "../src/automation/visual-planning/index.js";
import {
  compileTimeline,
  evaluateTimelineAt,
} from "../src/automation/rendering/timeline.js";
import {
  compileStoryboardToVisualPlan,
  splitBeatIntoClauses,
} from "../src/automation/visual-planning/clause-compiler.js";
import {
  safeVisualBox,
  safeVisualIdentifier,
  visualContentBrief,
} from "../src/automation/visual-planning/index.js";

test("AI visual identifiers and undersized boxes normalize deterministically", () => {
  assert.equal(safeVisualIdentifier("JWT_Session Box"), "jwt-session-box");
  assert.equal(safeVisualIdentifier("1"), "item-1");
  assert.deepEqual(safeVisualBox({ x: 40.4, y: 80.6, width: 50, height: 24 }), {
    x: 40,
    y: 81,
    width: 80,
    height: 60,
  });
});

test("missing action IDs and invented motions are normalized before validation", () => {
  const raw = {
    version: 2,
    world: [
      {
        id: "client_box",
        kind: "client",
        label: "Client",
        semantic: "active",
        box: { x: 10, y: 20, width: 200, height: 40 },
      },
      {
        id: "server_box",
        kind: "server",
        label: "Server",
        semantic: "structure",
        box: { x: 400, y: 20, width: 200, height: 180 },
      },
    ],
    timeline: [
      {
        beatId: "shared",
        action: "create",
        objectIds: ["client_box", "server_box"],
        anchor:
          "Both move data through a deliberately overlong anchor phrase that exceeds the schema limit",
        motion: "slide-up",
      },
      {
        beatId: "queue",
        action: "transfer",
        objectIds: ["client_box", "server_box"],
        anchor: "queue",
        motion: "fly",
      },
      {
        beatId: "stream",
        action: "focus",
        objectIds: ["server_box"],
        anchor: "stream",
        motion: "zoom",
      },
    ],
    camera: [],
    assetIntents: [],
    proposedPrimitives: [],
  };
  const parsed = visualPlanSchema.parse(normalizeGeneratedVisualPlan(raw));
  assert.deepEqual(
    parsed.timeline.map(({ id, motion }) => ({ id, motion })),
    [
      { id: "action-1", motion: "soft-enter" },
      { id: "action-2", motion: "travel-path" },
      { id: "action-3", motion: "focus" },
    ],
  );
  assert.ok(parsed.timeline[0]!.anchor.length <= 60);
  assert.equal(parsed.world[0]!.box.height, 60);
  assert.deepEqual(parsed.timeline[0]!.objectIds, ["client-box", "server-box"]);
});

test("omitted optional visual collections become empty arrays", () => {
  const minimal = {
    version: 2,
    world: [
      {
        id: "client",
        kind: "client",
        label: "Client",
        semantic: "active",
        box: { x: 20, y: 20, width: 180, height: 120 },
      },
      {
        id: "server",
        kind: "server",
        label: "Server",
        semantic: "structure",
        box: { x: 400, y: 20, width: 180, height: 120 },
      },
    ],
    timeline: [
      {
        beatId: "shared",
        action: "create",
        objectIds: ["client", "server"],
        anchor: "Both",
        motion: "soft-enter",
      },
      {
        beatId: "queue",
        action: "mutate",
        objectIds: ["client"],
        anchor: "queue",
        motion: "state-change",
      },
      {
        beatId: "stream",
        action: "focus",
        objectIds: ["server"],
        anchor: "stream",
        motion: "focus",
      },
    ],
  };
  const parsed = visualPlanSchema.parse(minimal);
  assert.deepEqual(parsed.camera, []);
  assert.deepEqual(parsed.assetIntents, []);
  assert.deepEqual(parsed.proposedPrimitives, []);
});

test("partial generated timelines are accepted before deterministic completion", () => {
  const plan = {
    version: 2,
    world: [
      {
        id: "client",
        kind: "client",
        label: "Client",
        semantic: "active",
        box: { x: 20, y: 20, width: 180, height: 120 },
      },
      {
        id: "server",
        kind: "server",
        label: "Server",
        semantic: "structure",
        box: { x: 400, y: 20, width: 180, height: 120 },
      },
    ],
    timeline: [
      {
        id: "one",
        beatId: "shared",
        action: "create",
        objectIds: ["client", "server"],
        anchor: "Both",
        motion: "soft-enter",
      },
    ],
    camera: [],
    assetIntents: [],
    proposedPrimitives: [],
  };
  assert.equal(visualPlanSchema.parse(plan).timeline.length, 1);
});

test("repair responses that encode version as text normalize to the domain version", () => {
  const value = normalizeGeneratedVisualPlan({ version: "2" }) as {
    version: number;
  };
  assert.equal(value.version, 2);
});

test("timeline values emitted as objects become bounded display text", () => {
  const raw = {
    version: 2,
    world: [
      {
        id: "client",
        kind: "client",
        label: "Client",
        semantic: "active",
        box: { x: 20, y: 20, width: 180, height: 120 },
      },
      {
        id: "server",
        kind: "server",
        label: "Server",
        semantic: "structure",
        box: { x: 400, y: 20, width: 180, height: 120 },
      },
    ],
    timeline: [
      {
        id: "create",
        beatId: "shared",
        action: "create",
        objectIds: ["client", "server"],
        anchor: "Both",
        motion: "soft-enter",
        value: { state: "ready" },
      },
      {
        id: "queue",
        beatId: "queue",
        action: "mutate",
        objectIds: ["client"],
        anchor: "queue",
        motion: "state-change",
      },
      {
        id: "stream",
        beatId: "stream",
        action: "focus",
        objectIds: ["server"],
        anchor: "stream",
        motion: "focus",
      },
    ],
  };
  const normalized = normalizeGeneratedVisualPlan(raw) as {
    timeline: Array<{ value?: string }>;
  };
  assert.equal(normalized.timeline[0]?.value, '{"state":"ready"}');
});

test("first use of an object gets an introduction action", () => {
  const completed = completeVisualPlanActions(
    {
      ...plan,
      timeline: [
        {
          ...plan.timeline[0]!,
          objectIds: ["queue"],
        },
        {
          ...plan.timeline[1]!,
          objectIds: ["stream"],
        },
        {
          ...plan.timeline[2]!,
          objectIds: ["stream"],
        },
      ],
    },
    content,
  );
  assert.ok(completed.timeline.some((action) => action.action === "reveal"));
});

test("visual planning receives only visual-relevant content fields", () => {
  const brief = visualContentBrief(content);
  assert.deepEqual(Object.keys(brief), ["type", "title", "narration", "beats"]);
  assert.equal("research" in brief, false);
  assert.equal("copies" in brief, false);
});

const content: ContentPlan = {
  type: "comparison",
  title: "Queue vs stream",
  narration: "Both move data. A queue removes work. A stream keeps history.",
  beats: [
    { id: "shared", text: "Both move data.", purpose: "Show shared purpose" },
    { id: "queue", text: "A queue removes work.", purpose: "Show removal" },
    {
      id: "stream",
      text: "A stream keeps history.",
      purpose: "Show retention",
    },
  ],
  copies: {
    youtube: { title: "Queue vs stream", description: "Difference" },
    instagram: { title: "Queue vs stream", description: "Difference" },
    facebook: { title: "Queue vs stream", description: "Difference" },
  },
  research: { mode: "gemini-best-effort", summary: "Fixture", sources: [] },
  grade: 100,
};
const plan: VisualPlan = {
  version: 2,
  world: [
    {
      id: "queue",
      kind: "queue",
      label: "Queue",
      semantic: "active",
      box: { x: 70, y: 250, width: 300, height: 180 },
    },
    {
      id: "stream",
      kind: "database",
      label: "Stream",
      semantic: "success",
      box: { x: 530, y: 250, width: 300, height: 180 },
    },
  ],
  timeline: [
    {
      id: "create-both",
      beatId: "shared",
      action: "create",
      objectIds: ["queue", "stream"],
      anchor: "Both",
      motion: "soft-enter",
    },
    {
      id: "advance-queue",
      beatId: "queue",
      action: "queue-advance",
      objectIds: ["queue"],
      anchor: "queue",
      motion: "internal-action",
    },
    {
      id: "focus-stream",
      beatId: "stream",
      action: "focus",
      objectIds: ["stream"],
      anchor: "stream",
      motion: "focus",
    },
  ],
  camera: [
    {
      id: "frame-stream",
      beatId: "stream",
      action: "push-in",
      objectIds: ["stream"],
      anchor: "stream",
      zoom: 1.1,
    },
  ],
  assetIntents: [],
  proposedPrimitives: [],
};

test("missing beat actions are completed with opening-anchored motion", () => {
  const completed = completeVisualPlanActions(
    { ...plan, timeline: [plan.timeline[0]!] },
    content,
  );
  assert.deepEqual(
    completed.timeline.map((action) => action.beatId),
    ["shared", "queue", "stream"],
  );
  assert.equal(completed.timeline[1]?.anchor, "A queue removes work.");
  assert.equal(completed.timeline[2]?.anchor, "A stream keeps history.");
});

test("continuous stories enforce anchors, lifecycle, ordering and references", () => {
  assert.equal(validateVisualPlan(plan, content), plan);
  assert.throws(
    () =>
      validateVisualPlan(
        {
          ...plan,
          timeline: plan.timeline.map((action, index) =>
            index === 0 ? { ...action, anchor: "missing phrase" } : action,
          ),
        },
        content,
      ),
    /absent/,
  );
  assert.throws(
    () =>
      validateVisualPlan(
        {
          ...plan,
          timeline: [
            { ...plan.timeline[1]!, id: "too-early" },
            ...plan.timeline,
          ],
        },
        content,
      ),
    /before it is introduced|beat order/,
  );
});

test("continuous stories cannot finish with an empty canvas", () => {
  assert.throws(
    () =>
      validateVisualPlan(
        {
          ...plan,
          timeline: [
            ...plan.timeline,
            {
              id: "remove-both",
              beatId: "stream",
              action: "remove",
              objectIds: ["queue", "stream"],
              anchor: "stream",
              motion: "soft-exit",
            },
          ],
        },
        content,
      ),
    /diagram empty/i,
  );
});

test("visual schemas reject executable escape fields and invalid primitives", () => {
  assert.throws(
    () => visualPlanSchema.parse({ ...plan, source: "fetch('https://bad')" }),
    /unrecognized/i,
  );
  assert.throws(
    () =>
      parsePrimitiveSpec({
        id: "packet-fragment",
        label: "Packet fragment",
        shapes: [
          {
            kind: "rect",
            x: 90,
            y: 20,
            width: 30,
            height: 20,
            semantic: "active",
          },
        ],
      }),
    /view box/,
  );
});

test("targeted visual repair cannot rewrite unaffected objects or beats", () => {
  const allowed = structuredClone(plan);
  allowed.world[0] = { ...allowed.world[0]!, label: "Message queue" };
  assert.doesNotThrow(() =>
    assertRepairScope(plan, allowed, {
      beatIds: ["queue"],
      objectIds: ["queue"],
    }),
  );
  const outOfScope = structuredClone(plan);
  outOfScope.world[1] = { ...outOfScope.world[1]!, label: "Event log" };
  assert.throws(
    () =>
      assertRepairScope(plan, outOfScope, {
        beatIds: ["queue"],
        objectIds: ["queue"],
      }),
    /unaffected object stream/,
  );
  const changedAsset = structuredClone(plan);
  changedAsset.assetIntents.push({
    id: "new-image",
    query: "unapproved image",
    purpose: "Change a validated dependency",
    requiredFeatures: ["something"],
    sourcePreference: "official-first",
  });
  assert.throws(
    () =>
      assertRepairScope(plan, changedAsset, {
        beatIds: ["queue"],
        objectIds: ["queue"],
      }),
    /validated assets/,
  );
});

test("timeline evaluation preserves objects and interpolates reflow and camera motion", () => {
  const story: VisualPlan = {
    ...plan,
    timeline: [
      plan.timeline[0]!,
      {
        id: "move-queue",
        beatId: "queue",
        action: "reflow",
        objectIds: ["queue"],
        anchor: "queue",
        motion: "rearrange",
        layout: [
          {
            objectId: "queue",
            box: { x: 300, y: 520, width: 300, height: 180 },
          },
        ],
      },
      plan.timeline[2]!,
    ],
  };
  const timedWords = [
    { text: "Both", start: 0, end: 0.3 },
    { text: "move", start: 0.3, end: 0.6 },
    { text: "data.", start: 0.6, end: 1 },
    { text: "A", start: 1.2, end: 1.4 },
    { text: "queue", start: 1.4, end: 1.8 },
    { text: "removes", start: 1.8, end: 2.1 },
    { text: "work.", start: 2.1, end: 2.5 },
    { text: "A", start: 2.7, end: 2.9 },
    { text: "stream", start: 2.9, end: 3.3 },
    { text: "keeps", start: 3.3, end: 3.6 },
    { text: "history.", start: 3.6, end: 4 },
  ];
  const track: CaptionTrack = {
    words: timedWords,
    duration: 4,
    beats: [
      { ...content.beats[0]!, start: 0, end: 1 },
      { ...content.beats[1]!, start: 1.2, end: 2.5 },
      { ...content.beats[2]!, start: 2.7, end: 4 },
    ],
  };
  const compiled = compileTimeline(story, track);
  const before = evaluateTimelineAt(story, compiled, 1.39);
  const during = evaluateTimelineAt(story, compiled, 1.75);
  const after = evaluateTimelineAt(story, compiled, 2.5);
  assert.equal(
    before.objects.find((item) => item.id === "queue")?.visible,
    true,
  );
  assert.ok(
    (during.objects.find((item) => item.id === "queue")?.box.x ?? 0) > 70,
  );
  assert.equal(after.objects.find((item) => item.id === "queue")?.box.x, 300);
  let previousX = 70;
  for (let frame = 0; frame <= 66; frame++) {
    const time = 1.4 + frame / 60;
    const currentX =
      evaluateTimelineAt(story, compiled, time).objects.find(
        (item) => item.id === "queue",
      )?.box.x ?? previousX;
    assert.ok(Math.abs(currentX - previousX) < 12, "reflow must not jump");
    previousX = currentX;
  }
  const focused = evaluateTimelineAt(story, compiled, 3.8);
  assert.ok(focused.camera.scale > 1);
  assert.equal(
    focused.objects.find((item) => item.id === "stream")?.visible,
    true,
  );
});

test("measureCompositionScore calculates occupancy and penalizes sparse or overflowing layouts", () => {
  const balancedPlan: VisualPlan = {
    version: 2,
    world: [
      {
        id: "jwt-token",
        kind: "token",
        label: "JWT",
        detail: "Signed token with payload",
        semantic: "active",
        box: { x: 60, y: 160, width: 360, height: 280 },
      },
      {
        id: "api-cluster",
        kind: "server-cluster",
        label: "API Servers",
        detail: "Validates signature locally",
        semantic: "structure",
        box: { x: 480, y: 160, width: 360, height: 280 },
      },
    ],
    timeline: [],
    camera: [],
    assetIntents: [],
    proposedPrimitives: [],
  };
  const metrics = measureCompositionScore(balancedPlan);
  assert.ok(metrics.occupancyRatio > 0.15);
  assert.equal(metrics.score, 100);

  const sparsePlan: VisualPlan = {
    version: 2,
    world: [
      {
        id: "tiny-box",
        kind: "token",
        label: "Tiny",
        semantic: "active",
        box: { x: 100, y: 100, width: 90, height: 70 },
      },
    ],
    timeline: [],
    camera: [],
    assetIntents: [],
    proposedPrimitives: [],
  };
  const sparseMetrics = measureCompositionScore(sparsePlan);
  assert.ok(sparseMetrics.occupancyRatio < 0.1);
  assert.ok(sparseMetrics.score < 80);
});

test("validateVisualPlan rejects sparse canvas layouts where active objects occupy tiny footprints", () => {
  const content: ContentPlan = {
    type: "question",
    title: "Fixture",
    narration: "Here is a tiny isolated object.",
    beats: [{ id: "b1", text: "Here is a tiny isolated object.", purpose: "Demonstrate" }],
    copies: {
      youtube: { title: "Fixture", description: "Desc" },
      instagram: { title: "Fixture", description: "Desc" },
      facebook: { title: "Fixture", description: "Desc" },
    },
    research: { mode: "gemini-best-effort", summary: "Res", sources: [] },
    grade: 90,
  };
  const sparsePlan: VisualPlan = {
    version: 2,
    world: [
      {
        id: "tiny-object",
        kind: "token",
        label: "Tiny",
        semantic: "active",
        box: { x: 100, y: 100, width: 90, height: 70 },
      },
    ],
    timeline: [
      {
        id: "a1",
        beatId: "b1",
        action: "reveal",
        objectIds: ["tiny-object"],
        anchor: "Here is a tiny",
        motion: "soft-enter",
      },
    ],
    camera: [],
    assetIntents: [],
    proposedPrimitives: [],
  };
  assert.throws(
    () => validateVisualPlan(sparsePlan, content),
    /too sparse/,
  );
});

test("compileStoryboardToVisualPlan preserves a structural anchor across non-table switches", () => {
  const content: ContentPlan = {
    type: "question",
    title: "Cache Stampede Protection",
    narration: "Requests hit the API server. Singleflight deduplicates concurrent misses.",
    beats: [
      { id: "b1", purpose: "setup", text: "Requests hit the API server." },
      { id: "b2", purpose: "mechanism", text: "Singleflight deduplicates concurrent misses." },
    ],
    copies: {
      youtube: { title: "Cache Stampede Protection", description: "Desc" },
      instagram: { title: "Cache Stampede Protection", description: "Desc" },
      facebook: { title: "Cache Stampede Protection", description: "Desc" },
    },
    research: { mode: "gemini-best-effort", summary: "Res", sources: [] },
    grade: 90,
  };
  const clauses = content.beats.flatMap((beat) => splitBeatIntoClauses(beat));
  const plan = compileStoryboardToVisualPlan(
    {
      clauses: [
        {
          clauseId: clauses[0]!.id,
          mode: "continue",
          archetype: "flow-transfer",
          action: "reveal",
          nodes: [
            { id: "api-server", kind: "server-cluster", label: "API Server", semantic: "active" },
            { id: "cache-node", kind: "database", label: "Redis Cache", semantic: "structure" },
          ],
        },
        {
          clauseId: clauses[1]!.id,
          mode: "switch",
          archetype: "token-anatomy",
          action: "highlight-code",
          nodes: [
            { id: "singleflight-code", kind: "code-card", label: "Singleflight", semantic: "success" },
          ],
        },
      ],
    },
    content,
  );
  const switchClear = plan.timeline.find((a) => a.id.startsWith("sw-clear-"));
  assert.ok(switchClear, "expected sw-clear action");
  assert.deepEqual(switchClear.objectIds, ["cache-node"]);
});
