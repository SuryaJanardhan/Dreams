import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MarketingStore } from "../src/marketing/store/index.js";
import { createMarketingApp } from "../src/marketing/server.js";
import { computeConceptSimilarity } from "../src/marketing/agents/ideator.js";
import { scoreCreatorPainFit } from "../src/marketing/agents/trend-researcher.js";
import { evaluateStatSignificance } from "../src/marketing/agents/growth-experimenter.js";

test("MarketingStore initializes with valid brand seeds and aggregates overview metrics", () => {
  const tempDir = mkdtempSync(join(tmpdir(), "dreams-marketing-test-"));
  try {
    const store = new MarketingStore(tempDir);
    const brand = store.getBrand();
    assert.equal(brand.name, "Dreams Engineering");
    assert.ok(brand.contentPillars.length >= 3);

    const metrics = store.getOverviewMetrics();
    assert.ok(metrics.totalViews > 0);
    assert.ok(metrics.totalImpressions > metrics.totalViews);
    assert.ok(metrics.averageEngagementRate > 0);

    const idea = store.addIdea({
      title: "Raft Consensus Log Compaction",
      targetAudience: "Distributed systems engineers",
      mainMessage: "How Raft avoids infinite disk growth using snapshotting.",
      format: "educational",
      hook: "How do distributed databases survive endless write logs?",
      audienceValue: "Clear understanding of memory and disk bounds in consensus algorithms.",
      originalityScore: 92,
      supportingResearch: "Diego Ongaro Raft paper section 7.",
      recommendedPlatform: "youtube",
      status: "draft",
    });

    assert.equal(idea.status, "draft");
    const updated = store.updateIdeaStatus(idea.id, "approved");
    assert.equal(updated?.status, "approved");

    const activity = store.logActivity(
      "strategist",
      "Test Action",
      "Verified store event persistence",
      "success",
    );
    assert.equal(activity.agentRole, "strategist");
    assert.ok(store.getActivities().length > 0);
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
});

test("Marketing REST API serves overview, brand, and video status endpoints", async () => {
  const tempDir = mkdtempSync(join(tmpdir(), "dreams-marketing-api-test-"));
  try {
    const store = new MarketingStore(tempDir);
    const app = createMarketingApp(store);

    const server = app.listen(0);
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Invalid address");
    const port = address.port;

    try {
      // Test /api/overview
      const overviewRes = await fetch(`http://localhost:${port}/api/overview`);
      assert.equal(overviewRes.status, 200);
      const overviewData = await overviewRes.json();
      assert.ok(overviewData.metrics.totalViews >= 0);
      assert.ok(Array.isArray(overviewData.recentActivities));

      // Test /api/brand
      const brandRes = await fetch(`http://localhost:${port}/api/brand`);
      assert.equal(brandRes.status, 200);
      const brandData = await brandRes.json();
      assert.equal(brandData.name, "Dreams Engineering");

      // Test /api/brand update
      const updateRes = await fetch(`http://localhost:${port}/api/brand`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Dreams AI Studio" }),
      });
      assert.equal(updateRes.status, 200);
      const updatedData = await updateRes.json();
      assert.equal(updatedData.name, "Dreams AI Studio");

      // Test /api/ideas
      const ideasRes = await fetch(`http://localhost:${port}/api/ideas`);
      assert.equal(ideasRes.status, 200);
      const ideasData = await ideasRes.json();
      assert.ok(Array.isArray(ideasData));

      // Test /api/calendar
      const calRes = await fetch(`http://localhost:${port}/api/calendar`);
      assert.equal(calRes.status, 200);
      const calData = await calRes.json();
      assert.ok(Array.isArray(calData));

      // Test /api/video/status
      const vidRes = await fetch(`http://localhost:${port}/api/video/status`);
      assert.equal(vidRes.status, 200);
      const vidData = await vidRes.json();
      assert.equal(typeof vidData.videoExists, "boolean");

      // Test /api/social/accounts
      const socialRes = await fetch(`http://localhost:${port}/api/social/accounts`);
      assert.equal(socialRes.status, 200);
      const socialData = await socialRes.json();
      assert.equal(socialData.accounts.length, 3);

      // Test /api/settings/providers & AI telemetry aggregation
      store.recordAIUsage({
        provider: "Google Gemini",
        model: "gemini-2.5-flash",
        estimatedTokens: 1200,
        durationMs: 450,
        estimatedCostUsd: 0.0042,
        status: "success",
      });
      const settingsRes = await fetch(`http://localhost:${port}/api/settings/providers`);
      assert.equal(settingsRes.status, 200);
      const settingsData = await settingsRes.json();
      assert.equal(settingsData.providers.length, 2);
      assert.equal(settingsData.recentUsage.length, 1);

      // Test /api/jobs and cancellation
      const job = store.createJob("test-job", { foo: "bar" }, "strategist");
      const jobsRes = await fetch(`http://localhost:${port}/api/jobs`);
      assert.equal(jobsRes.status, 200);
      const jobsData = await jobsRes.json();
      assert.equal(jobsData.jobs.length, 1);

      const cancelRes = await fetch(`http://localhost:${port}/api/jobs/${job.id}/cancel`, {
        method: "POST",
      });
      assert.equal(cancelRes.status, 200);
      const cancelled = await cancelRes.json();
      assert.equal(cancelled.status, "cancelled");

      // Test HITL script editing via PATCH /api/scripts/:ideaId
      const ideaId = store.getIdeas()[0]!.id;
      store.saveScript({
        id: "script-1",
        ideaId,
        title: "Sample",
        hook: "Why?",
        versions: {
          fifteenSeconds: { text: "Short draft", visualNotes: "v1", wordCount: 2 },
          thirtySeconds: { text: "Medium draft", visualNotes: "v2", wordCount: 2 },
          sixtySeconds: { text: "Long draft", visualNotes: "v3", wordCount: 2 },
        },
        callToAction: "Follow",
        authenticityScore: 90,
        readingGradeLevel: "Grade 7",
        createdAt: new Date().toISOString(),
      });
      const patchScriptRes = await fetch(`http://localhost:${port}/api/scripts/${ideaId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          version: "thirtySeconds",
          text: "Edited human-reviewed thirty second narration script.",
        }),
      });
      assert.equal(patchScriptRes.status, 200);
      const patchedScript = await patchScriptRes.json();
      assert.equal(patchedScript.versions.thirtySeconds.wordCount, 6);
    } finally {
      server.close();
    }
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
});

test("Marketing API enforces DASHBOARD_API_TOKEN when configured", async () => {
  const tempDir = mkdtempSync(join(tmpdir(), "dreams-marketing-auth-test-"));
  const previousToken = process.env.DASHBOARD_API_TOKEN;
  process.env.DASHBOARD_API_TOKEN = "secret-operator-token";
  try {
    const store = new MarketingStore(tempDir);
    const app = createMarketingApp(store);
    const server = app.listen(0);
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Invalid address");
    const port = address.port;

    try {
      const denied = await fetch(`http://localhost:${port}/api/brand`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Unauthorized Change" }),
      });
      assert.equal(denied.status, 401);

      const allowed = await fetch(`http://localhost:${port}/api/brand`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-dashboard-token": "secret-operator-token",
        },
        body: JSON.stringify({ name: "Authorized Studio" }),
      });
      assert.equal(allowed.status, 200);
      const data = await allowed.json();
      assert.equal(data.name, "Authorized Studio");
    } finally {
      server.close();
    }
  } finally {
    if (previousToken === undefined) delete process.env.DASHBOARD_API_TOKEN;
    else process.env.DASHBOARD_API_TOKEN = previousToken;
    rmSync(tempDir, { recursive: true, force: true });
  }
});

test("Deterministic dedup, creator pain scorer, statistical experiment eval, and worker endpoints", async () => {
  assert.ok(
    computeConceptSimilarity(
      "JWT authentication vs server sessions",
      "JWT authentication vs server-side sessions",
    ) > 0.5,
  );
  assert.ok(
    computeConceptSimilarity(
      "JWT authentication",
      "Postgres MVCC vacuum freezing",
    ) < 0.25,
  );

  assert.ok(
    scoreCreatorPainFit("Why Redis Connection Pools Leak Under Latency") >
      scoreCreatorPainFit("Announcing v2.4.1 release notes"),
  );

  assert.equal(
    evaluateStatSignificance({ views: 50, conversions: 10 }, { views: 50, conversions: 20 }).winner,
    "inconclusive",
  );
  const sig = evaluateStatSignificance(
    { views: 1000, conversions: 420 },
    { views: 1000, conversions: 560 },
  );
  assert.equal(sig.winner, "variantB");
  assert.equal(sig.confidencePercent, 99);

  const tempDir = mkdtempSync(join(tmpdir(), "dreams-marketing-workers-test-"));
  try {
    const store = new MarketingStore(tempDir);
    const app = createMarketingApp(store);
    const server = app.listen(0);
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Invalid address");
    const port = address.port;

    try {
      const expId = store.getExperiments()[0]!.id;
      const evalRes = await fetch(`http://localhost:${port}/api/experiments/${expId}/evaluate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          variantA: { views: 1000, conversions: 380 },
          variantB: { views: 1000, conversions: 510 },
        }),
      });
      assert.equal(evalRes.status, 200);
      const evalBody = await evalRes.json();
      assert.equal(evalBody.statistics.winner, "variantB");
      assert.equal(evalBody.experiment.winner, "variantB");

      const pubRes = await fetch(`http://localhost:${port}/api/workers/publish-due`, {
        method: "POST",
      });
      assert.equal(pubRes.status, 200);

      const syncRes = await fetch(`http://localhost:${port}/api/workers/sync-analytics`, {
        method: "POST",
      });
      assert.equal(syncRes.status, 200);
      const syncBody = await syncRes.json();
      assert.equal(syncBody.syncedPosts, 0);
    } finally {
      server.close();
    }
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
});
