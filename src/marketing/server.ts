import "dotenv/config";
import express from "express";
import cors from "cors";
import { resolve } from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { MarketingStore } from "./store/index.js";
import { MultiTierAIRouter } from "./ai/router.js";
import { MarketingTeamOrchestrator } from "./agents/orchestrator.js";
import { evaluateStatSignificance } from "./agents/growth-experimenter.js";
import { VideoPipelineBridge } from "./bridge.js";
import { processDueScheduledPosts } from "./workers/publish-worker.js";
import { syncPublishedMetrics } from "./workers/analytics-sync.js";

function isRealEnvValue(value: string | undefined): boolean {
  if (!value) return false;
  const normalized = value.trim();
  if (!normalized) return false;
  return !/^(your_|fixture|placeholder|changeme|example)/i.test(normalized);
}

function getSocialConnections() {
  const youtubeConfigured =
    isRealEnvValue(process.env.GOOGLE_CLIENT_ID) &&
    isRealEnvValue(process.env.GOOGLE_CLIENT_SECRET) &&
    isRealEnvValue(process.env.YOUTUBE_REFRESH_TOKEN);

  const instagramConfigured =
    isRealEnvValue(process.env.INSTAGRAM_ACCOUNT_ID) &&
    isRealEnvValue(process.env.INSTAGRAM_ACCESS_TOKEN);

  const facebookConfigured =
    isRealEnvValue(process.env.FACEBOOK_PAGE_ID) &&
    isRealEnvValue(process.env.FACEBOOK_ACCESS_TOKEN);

  return [
    {
      id: "youtube" as const,
      name: "YouTube Shorts",
      category: "Short-Form Video",
      configured: youtubeConfigured,
      accountIdentifier: isRealEnvValue(process.env.GOOGLE_CLIENT_ID)
        ? `OAuth Client ${process.env.GOOGLE_CLIENT_ID?.slice(0, 10)}...`
        : "Not configured in .env",
      permissions: ["youtube.upload", "youtube.readonly"],
      requiredEnvVars: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "YOUTUBE_REFRESH_TOKEN"],
      apiStatus: youtubeConfigured
        ? "Credentials present in environment (ready for OAuth token exchange)"
        : "Missing GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, or YOUTUBE_REFRESH_TOKEN",
    },
    {
      id: "instagram" as const,
      name: "Instagram Reels",
      category: "Mobile Video & Reels",
      configured: instagramConfigured,
      accountIdentifier: isRealEnvValue(process.env.INSTAGRAM_ACCOUNT_ID)
        ? `Account ID ${process.env.INSTAGRAM_ACCOUNT_ID}`
        : "Not configured in .env",
      permissions: ["instagram_basic", "instagram_content_publish"],
      requiredEnvVars: ["INSTAGRAM_ACCOUNT_ID", "INSTAGRAM_ACCESS_TOKEN"],
      apiStatus: instagramConfigured
        ? "Credentials present in environment (Graph API ready)"
        : "Missing INSTAGRAM_ACCOUNT_ID or INSTAGRAM_ACCESS_TOKEN",
    },
    {
      id: "facebook" as const,
      name: "Facebook Reels",
      category: "Social Page Distribution",
      configured: facebookConfigured,
      accountIdentifier: isRealEnvValue(process.env.FACEBOOK_PAGE_ID)
        ? `Page ID ${process.env.FACEBOOK_PAGE_ID}`
        : "Not configured in .env",
      permissions: ["pages_manage_posts", "publish_video"],
      requiredEnvVars: ["FACEBOOK_PAGE_ID", "FACEBOOK_ACCESS_TOKEN"],
      apiStatus: facebookConfigured
        ? "Credentials present in environment (Graph Page API ready)"
        : "Missing FACEBOOK_PAGE_ID or FACEBOOK_ACCESS_TOKEN",
    },
  ];
}

export function createMarketingApp(store = new MarketingStore(), router = new MultiTierAIRouter()) {
  const app = express();
  app.use(cors());
  app.use(express.json());

  // Optional token guard for write operations when DASHBOARD_API_TOKEN is set in environment
  app.use((req, res, next) => {
    const token = process.env.DASHBOARD_API_TOKEN?.trim();
    if (!token || req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") {
      return next();
    }
    const authHeader = req.headers.authorization?.replace(/^Bearer\s+/i, "").trim();
    const headerToken = (req.headers["x-dashboard-token"] as string | undefined)?.trim();
    if (authHeader === token || headerToken === token) {
      return next();
    }
    return res.status(401).json({ error: "Unauthorized: valid DASHBOARD_API_TOKEN required for mutations" });
  });

  const orchestrator = new MarketingTeamOrchestrator(store, router);
  const bridge = new VideoPipelineBridge(process.cwd(), store);

  // Static media serving for rendered videos, previews, and assets
  app.use("/media", express.static(resolve(process.cwd(), "output")));

  // 1. Overview Metrics
  app.get("/api/overview", (_req, res) => {
    const metrics = store.getOverviewMetrics();
    const recentActivities = store.getActivities(15);
    const topPerforming = store.getPerformance().slice(0, 4);
    const scheduleUpcoming = store.getSchedule().slice(0, 5);

    res.json({
      metrics,
      recentActivities,
      topPerforming,
      scheduleUpcoming,
    });
  });

  // 2. Brand Identity
  app.get("/api/brand", (_req, res) => {
    res.json(store.getBrand());
  });

  app.put("/api/brand", (req, res) => {
    const updated = store.updateBrand(req.body);
    res.json(updated);
  });

  // 3. Trend Intelligence
  app.get("/api/trends", (_req, res) => {
    res.json(store.getTrends());
  });

  app.post("/api/trends/discover", async (req, res) => {
    try {
      const results = await orchestrator.trendResearcher.discoverTrends(req.body?.query);
      res.json({ trends: results });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // 4. Content Studio & Ideas
  app.get("/api/ideas", (_req, res) => {
    res.json(store.getIdeas());
  });

  app.post("/api/ideas/generate", async (req, res) => {
    try {
      const ideas = await orchestrator.ideator.generateIdeas(req.body?.topic);
      res.json({ ideas });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.patch("/api/ideas/:id", (req, res) => {
    const updated = store.updateIdeaStatus(req.params.id, req.body.status);
    if (!updated) return res.status(404).json({ error: "Idea not found" });
    store.logActivity("quality-assurance", `Idea Status Updated`, `Set "${updated.title}" to ${req.body.status}.`, "success");
    res.json(updated);
  });

  // 5. Scripts
  app.get("/api/scripts/:ideaId", (req, res) => {
    const script = store.getScript(req.params.ideaId);
    if (!script) return res.status(404).json({ error: "Script not found for idea" });
    res.json(script);
  });

  app.post("/api/scripts/:ideaId/write", async (req, res) => {
    try {
      const script = await orchestrator.scriptwriter.writeScript(req.params.ideaId);
      res.json(script);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.patch("/api/scripts/:ideaId", (req, res) => {
    const { version, text } = req.body || {};
    if (!version || typeof text !== "string") {
      return res.status(400).json({ error: "version and text are required" });
    }
    const updated = store.updateScriptVersion(req.params.ideaId, version, text);
    if (!updated) return res.status(404).json({ error: "Script not found for idea" });
    store.logActivity("scriptwriter", "Manual Script Edit", `Operator edited ${version} script for "${updated.title}".`, "success");
    res.json(updated);
  });

  // 6. Visual Planning / Creative Direction
  app.post("/api/visuals/:scriptId/plan", async (req, res) => {
    try {
      const visuals = await orchestrator.creativeDirector.planVisuals(req.params.scriptId);
      res.json(visuals);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // 7. Content Calendar
  app.get("/api/calendar", (_req, res) => {
    res.json(store.getSchedule());
  });

  app.post("/api/calendar", (req, res) => {
    const { platform, allowUnconfiguredDraft } = req.body || {};
    const connections = getSocialConnections();
    const targetConn = connections.find((c) => c.id === platform);
    if (targetConn && !targetConn.configured && !allowUnconfiguredDraft) {
      // Allow saving as 'draft' with warning or reject direct scheduled state without credentials
      const post = store.addScheduledPost({
        ...req.body,
        status: "draft",
      });
      return res.status(201).json({
        ...post,
        warning: `${targetConn.name} credentials are not configured; saved as draft until OAuth credentials are added.`,
      });
    }
    const post = store.addScheduledPost(req.body);
    res.status(201).json(post);
  });

  app.patch("/api/calendar/:id", (req, res) => {
    const updated = store.updateScheduledPost(req.params.id, req.body);
    if (!updated) return res.status(404).json({ error: "Post not found" });
    res.json(updated);
  });

  // 8. Audience Intelligence
  app.get("/api/audience", (_req, res) => {
    res.json({ feedback: store.getFeedback() });
  });

  app.post("/api/audience/analyze", async (_req, res) => {
    try {
      const report = await orchestrator.audienceAgent.analyzeAudience();
      res.json(report);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // 9. Analytics & Insights
  app.get("/api/analytics", (_req, res) => {
    res.json({ performance: store.getPerformance() });
  });

  app.post("/api/analytics/audit", async (_req, res) => {
    try {
      const audit = await orchestrator.performanceAnalyst.analyzePerformance();
      res.json(audit);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // 10. Growth Experiments
  app.get("/api/experiments", (_req, res) => {
    res.json(store.getExperiments());
  });

  app.post("/api/experiments/propose", async (_req, res) => {
    try {
      const experiment = await orchestrator.growthExperimenter.proposeExperiment();
      res.json(experiment);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // 11. Quality Assurance
  app.get("/api/qa/:contentId", (req, res) => {
    const report = store.getQAReport(req.params.contentId);
    if (!report) return res.status(404).json({ error: "QA report not found" });
    res.json(report);
  });

  app.post("/api/qa/:contentId/evaluate", async (req, res) => {
    try {
      const report = await orchestrator.qaAgent.evaluateContent(req.params.contentId);
      store.saveQAReport(report);
      res.json(report);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // 12. End-to-End Multi-Agent Lifecycle Trigger
  app.post("/api/orchestrator/cycle", async (req, res) => {
    try {
      const cycle = await orchestrator.runFullCycle(req.body?.topic);
      res.json(cycle);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // 12b. Individual Agent Trigger
  app.post("/api/agents/:role/trigger", async (req, res) => {
    const { role } = req.params;
    const body = req.body || {};
    try {
      let result: unknown;
      switch (role.toLowerCase()) {
        case "strategist":
        case "chief_marketing_strategist":
          result = await orchestrator.strategist.developStrategy(body.topic);
          break;
        case "trend_researcher":
        case "trend-researcher":
        case "trends":
          result = await orchestrator.trendResearcher.discoverTrends(body.query);
          break;
        case "ideator":
        case "content_ideator":
          result = await orchestrator.ideator.generateIdeas(body.topic);
          break;
        case "scriptwriter":
        case "scriptwriting": {
          const targetId = body.ideaId || store.getIdeas()[0]?.id;
          if (!targetId) throw new Error("No idea available to script. Generate an idea first.");
          result = await orchestrator.scriptwriter.writeScript(targetId);
          break;
        }
        case "creative_director":
        case "creative-director": {
          const scripts = store.getScripts();
          const targetScriptId = body.scriptId || scripts[0]?.id;
          if (!targetScriptId) throw new Error("No script available for visual direction. Generate a script first.");
          result = await orchestrator.creativeDirector.planVisuals(targetScriptId);
          break;
        }
        case "social_manager":
        case "social-manager": {
          const targetIdeaId = body.ideaId || store.getIdeas()[0]?.id;
          if (!targetIdeaId) throw new Error("No content idea available for social formatting.");
          result = await orchestrator.socialManager.generatePlatformCopies(targetIdeaId);
          break;
        }
        case "audience":
        case "audience_intelligence":
        case "audience-intelligence":
          result = await orchestrator.audienceAgent.analyzeAudience();
          break;
        case "performance":
        case "performance_analyst":
        case "performance-analyst":
          result = await orchestrator.performanceAnalyst.analyzePerformance();
          break;
        case "growth":
        case "growth_experimenter":
        case "growth-experimenter":
          result = await orchestrator.growthExperimenter.proposeExperiment();
          break;
        case "qa":
        case "quality_assurance":
        case "quality-assurance": {
          const contentId = body.contentId || store.getIdeas()[0]?.id || "default";
          const report = await orchestrator.qaAgent.evaluateContent(contentId);
          store.saveQAReport(report);
          result = report;
          break;
        }
        default:
          return res.status(400).json({ error: `Unknown agent role: ${role}` });
      }
      res.json({ success: true, agentRole: role, result });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // 13. Video Pipeline Bridge
  app.post("/api/video/generate", async (req, res) => {
    try {
      const { ideaId, theme } = req.body;
      const idea = store.getIdeas().find((i) => i.id === ideaId);
      if (!idea) return res.status(404).json({ error: "Idea not found" });

      const script = store.getScript(ideaId);
      const creativeDirection = script ? store.getCreativeDirection(script.id) : undefined;
      const result = await bridge.triggerVideoGeneration(idea, script, creativeDirection, theme);
      store.updateIdeaStatus(ideaId, "in-production");
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get("/api/video/status", (_req, res) => {
    const finalVideoPath = resolve(process.cwd(), "output", "final.mp4");
    const progressPath = resolve(process.cwd(), "output", "progress.json");
    let progress = null;
    if (existsSync(progressPath)) {
      try {
        progress = JSON.parse(readFileSync(progressPath, "utf-8"));
      } catch {}
    }

    res.json({
      videoExists: existsSync(finalVideoPath),
      videoUrl: existsSync(finalVideoPath) ? "/media/final.mp4" : null,
      progress,
    });
  });

  // 14. Jobs & Lifecycle Tracking
  app.get("/api/jobs", (_req, res) => {
    res.json({ jobs: store.getJobs() });
  });

  app.post("/api/jobs/:id/cancel", (req, res) => {
    const job = store.cancelJob(req.params.id);
    if (!job) return res.status(404).json({ error: "Job not found" });
    res.json(job);
  });

  // 15. Real Social Credentials & Provider Diagnostics
  app.get("/api/social/accounts", (_req, res) => {
    res.json({ accounts: getSocialConnections() });
  });

  app.get("/api/settings/providers", (_req, res) => {
    res.json({
      providers: router.getProviderStatus(),
      recentUsage: store.getAIUsage(25),
      authEnabled: Boolean(process.env.DASHBOARD_API_TOKEN?.trim()),
      binaries: {
        outputVideoReady: existsSync(resolve(process.cwd(), "output", "final.mp4")),
        storePath: "data/marketing-db.json",
      },
    });
  });

  // 16. Statistical Experiment Winner Evaluation & Workers
  app.post("/api/experiments/:id/evaluate", (req, res) => {
    const { variantA, variantB } = req.body || {};
    if (!variantA || !variantB) {
      return res.status(400).json({ error: "variantA {views, conversions} and variantB {views, conversions} are required" });
    }
    const stats = evaluateStatSignificance(variantA, variantB);
    const updated = store.updateExperiment(req.params.id, {
      status: stats.winner === "inconclusive" ? "inconclusive" : "completed",
      winner: stats.winner === "inconclusive" ? "none" : stats.winner,
      lessonsLearned: `Confidence: ${stats.confidencePercent}%, Relative Lift: ${stats.liftPercent}%`,
    });
    if (!updated) return res.status(404).json({ error: "Experiment not found" });
    res.json({ experiment: updated, statistics: stats });
  });

  app.post("/api/workers/publish-due", async (_req, res) => {
    try {
      const summary = await processDueScheduledPosts(store);
      res.json(summary);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post("/api/workers/sync-analytics", async (_req, res) => {
    try {
      const result = await syncPublishedMetrics(store);
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  return app;
}

export function startServer(port = Number(process.env.PORT) || 4000) {
  const store = new MarketingStore();
  const app = createMarketingApp(store);
  const workerTimer = setInterval(() => {
    void processDueScheduledPosts(store).catch(() => {});
  }, 60_000);
  workerTimer.unref();
  return app.listen(port, () => {
    console.log(`[Marketing Server] Control Plane listening on http://localhost:${port}`);
  });
}

if (process.argv[1]?.endsWith("server.ts") || process.argv[1]?.endsWith("server.js")) {
  startServer();
}
