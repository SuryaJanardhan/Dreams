import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MarketingStore } from "../src/marketing/store/index.js";
import { createMarketingApp } from "../src/marketing/server.js";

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
    } finally {
      server.close();
    }
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
});
