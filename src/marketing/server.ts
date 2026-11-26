import express from "express";
import cors from "cors";
import { resolve } from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { MarketingStore } from "./store/index.js";
import { MultiTierAIRouter } from "./ai/router.js";
import { MarketingTeamOrchestrator } from "./agents/orchestrator.js";
import { VideoPipelineBridge } from "./bridge.js";

export function createMarketingApp(store = new MarketingStore(), router = new MultiTierAIRouter()) {
  const app = express();
  app.use(cors());
  app.use(express.json());

  const orchestrator = new MarketingTeamOrchestrator(store, router);
  const bridge = new VideoPipelineBridge();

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
  app.post("/api/qa/:contentId/evaluate", async (req, res) => {
    try {
      const report = await orchestrator.qaAgent.evaluateContent(req.params.contentId);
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
          result = await orchestrator.qaAgent.evaluateContent(contentId);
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
      const { ideaId } = req.body;
      const idea = store.getIdeas().find((i) => i.id === ideaId);
      if (!idea) return res.status(404).json({ error: "Idea not found" });

      const script = store.getScript(ideaId);
      const result = await bridge.triggerVideoGeneration(idea, script);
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

  return app;
}

export function startServer(port = Number(process.env.PORT) || 4000) {
  const app = createMarketingApp();
  return app.listen(port, () => {
    console.log(`[Marketing Server] Control Plane listening on http://localhost:${port}`);
  });
}

if (process.argv[1]?.endsWith("server.ts") || process.argv[1]?.endsWith("server.js")) {
  startServer();
}
