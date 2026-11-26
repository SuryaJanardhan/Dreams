import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { randomUUID } from "node:crypto";
import type {
  BrandIdentity,
  TrendItem,
  ContentIdea,
  MultiLengthScript,
  CreativeDirection,
  ScheduledPost,
  AudienceFeedback,
  ContentPerformance,
  GrowthExperiment,
  AgentActivity,
  MarketingOverviewMetrics,
  AgentRole,
  QualityReport,
} from "../types.js";

export interface MarketingJob {
  id: string;
  type: string;
  agentRole?: string;
  status: "pending" | "running" | "completed" | "failed" | "cancelled";
  input: unknown;
  output?: unknown;
  error?: string;
  retryCount?: number;
  cancelRequested?: boolean;
  checkpoints?: Record<string, unknown>;
  logs?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface AIUsageRecord {
  id: string;
  provider: string;
  model: string;
  estimatedTokens: number;
  durationMs: number;
  estimatedCostUsd: number;
  status: "success" | "failed";
  error?: string;
  timestamp: string;
}

export interface MarketingStoreData {
  brand: BrandIdentity;
  trends: TrendItem[];
  ideas: ContentIdea[];
  scripts: Record<string, MultiLengthScript>;
  creativeDirections: Record<string, CreativeDirection>;
  qaReports?: Record<string, QualityReport>;
  schedule: ScheduledPost[];
  feedback: AudienceFeedback[];
  performance: ContentPerformance[];
  experiments: GrowthExperiment[];
  activities: AgentActivity[];
  jobs: MarketingJob[];
  aiUsage?: AIUsageRecord[];
}

const defaultBrand: BrandIdentity = {
  name: "Dreams Engineering",
  tagline: "Architecture breakdowns for modern developers",
  description: "High-density technical explainers demystifying distributed systems, concurrency, and backend scaling.",
  targetAudience: "Software engineers, systems architects, and technical interview candidates",
  toneOfVoice: ["knowledgeable", "friendly", "pragmatic", "concise"],
  languagePreferences: ["Indian English", "neutral tech vernacular"],
  contentPillars: [
    "Distributed Consensus & Raft",
    "Database Internals & Indexes",
    "Microservice Resiliency",
    "High-Throughput Caching",
  ],
  topicsToAvoid: [
    "generic motivational quotes",
    "superficial crypto hype",
    "unsupported sensational claims",
  ],
  visualIdentity: {
    primaryColor: "#0f172a",
    secondaryColor: "#3b82f6",
    accentColor: "#fed034",
    fontFamily: "Inter, system-ui, sans-serif",
  },
  communicationStyle: "Explain like an expert colleague whiteboarding a solution without jargon fluff.",
  preferredContentLength: "60s",
  automationLevel: "assisted",
};

export class MarketingStore {
  private readonly filePath: string;
  private data: MarketingStoreData;

  constructor(baseDir = process.cwd()) {
    this.filePath = resolve(baseDir, "data", "marketing-db.json");
    this.data = this.load();
  }

  private load(): MarketingStoreData {
    try {
      if (existsSync(this.filePath)) {
        const raw = readFileSync(this.filePath, "utf-8");
        return JSON.parse(raw);
      }
    } catch {
      // Fallback to initial seeds
    }
    return this.initialSeeds();
  }

  private save(): void {
    try {
      mkdirSync(dirname(this.filePath), { recursive: true });
      writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), "utf-8");
    } catch (err) {
      console.error("[MarketingStore] Save failure:", err);
    }
  }

  private initialSeeds(): MarketingStoreData {
    const sampleIdeaId = randomUUID();
    return {
      brand: defaultBrand,
      trends: [
        {
          id: randomUUID(),
          topic: "Zero-Knowledge Rollups vs Optimistic Rollups",
          sourceUrl: "https://news.ycombinator.com",
          discoveryTimestamp: new Date().toISOString(),
          relevanceScore: 92,
          evidence: "High search volume spike across engineering subreddits and developer blogs.",
          lifecycle: "emerging",
          suggestedAngle: "Break down the dispute period latency tradeoff with an animated state transition.",
          tags: ["distributed-systems", "scaling", "cryptography"],
        },
        {
          id: randomUUID(),
          topic: "JWT Revocation Bottlenecks in Microservices",
          sourceUrl: "https://github.com/trending",
          discoveryTimestamp: new Date().toISOString(),
          relevanceScore: 96,
          evidence: "Repeated questions in system design community forums about distributed token blacklists.",
          lifecycle: "peak",
          suggestedAngle: "Compare Redis token blocklists against short-lived JWTs with refresh token rotation.",
          tags: ["security", "auth", "backend"],
        },
      ],
      ideas: [
        {
          id: sampleIdeaId,
          title: "JWT Authentication vs Server-Side Sessions",
          targetAudience: "Backend engineers building scalable APIs",
          mainMessage: "Stateless tokens scale easily across edge services but complicate instant revocation compared to centralized session stores.",
          format: "educational",
          hook: "Why do senior backend engineers still choose server sessions over JWTs?",
          audienceValue: "Gives engineers clear criteria for picking the right authentication strategy without cargo-culting.",
          originalityScore: 88,
          supportingResearch: "Analyzed architectural tradeoffs across distributed authentication benchmarks.",
          recommendedPlatform: "youtube",
          status: "approved",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ],
      scripts: {},
      creativeDirections: {},
      schedule: [
        {
          id: randomUUID(),
          contentId: sampleIdeaId,
          title: "JWT Authentication vs Server-Side Sessions",
          platform: "youtube",
          scheduledTime: new Date(Date.now() + 86400000).toISOString(),
          status: "scheduled",
          caption: "Stateless JWT or Server Session? The architectural choice decides how your services handle revocation and scaling. Here is the concrete breakdown.",
        },
      ],
      feedback: [
        {
          id: randomUUID(),
          platform: "youtube",
          author: "Alex_CodeDev",
          commentText: "Could you break down how Redis Cluster handles failover when a primary shard drops?",
          sentiment: "positive",
          theme: "Database failover",
          timestamp: new Date(Date.now() - 3600000).toISOString(),
          isQuestion: true,
          followUpIdeaSuggested: "Redis Cluster Gossip Protocol and Failover Demystified",
        },
      ],
      performance: [
        {
          contentId: sampleIdeaId,
          title: "JWT Authentication vs Server-Side Sessions",
          platform: "youtube",
          publishedAt: new Date(Date.now() - 172800000).toISOString(),
          views: 14200,
          impressions: 89000,
          likes: 1120,
          comments: 84,
          shares: 310,
          watchTimeSeconds: 682000,
          retentionPercent: 78.4,
          engagementRate: 10.6,
          costEstimateUsd: 0.04,
          isBestPerformer: true,
        },
      ],
      experiments: [
        {
          id: randomUUID(),
          hypothesis: "Opening with a concrete bug scenario increases 3-second retention by 15% over a question hook.",
          variableTested: "hook",
          status: "completed",
          variantA: "Question: Why do database connections hang?",
          variantB: "Scenario: Your backend hits 100% CPU because connection pools leak.",
          metricTargeted: "3s Hook Retention",
          winner: "variantB",
          lessonsLearned: "Direct failure scenarios trigger immediate technical curiosity.",
          createdAt: new Date().toISOString(),
        },
      ],
      activities: [
        {
          id: randomUUID(),
          agentRole: "strategist",
          action: "Weekly Strategy Synchronized",
          details: "Formulated content roadmap focusing on backend scalability pillars.",
          timestamp: new Date().toISOString(),
          status: "success",
        },
      ],
      jobs: [],
    };
  }

  // Brand Identity Accessors
  getBrand(): BrandIdentity {
    return this.data.brand;
  }

  updateBrand(updates: Partial<BrandIdentity>): BrandIdentity {
    this.data.brand = { ...this.data.brand, ...updates };
    this.save();
    return this.data.brand;
  }

  // Trend Accessors
  getTrends(): TrendItem[] {
    return this.data.trends;
  }

  addTrend(trend: Omit<TrendItem, "id" | "discoveryTimestamp">): TrendItem {
    const item: TrendItem = {
      ...trend,
      id: randomUUID(),
      discoveryTimestamp: new Date().toISOString(),
    };
    this.data.trends.unshift(item);
    this.save();
    return item;
  }

  // Ideas Accessors
  getIdeas(): ContentIdea[] {
    return this.data.ideas;
  }

  addIdea(idea: Omit<ContentIdea, "id" | "createdAt" | "updatedAt">): ContentIdea {
    const item: ContentIdea = {
      ...idea,
      id: randomUUID(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.data.ideas.unshift(item);
    this.save();
    return item;
  }

  updateIdeaStatus(id: string, status: ContentIdea["status"]): ContentIdea | null {
    const idea = this.data.ideas.find((i) => i.id === id);
    if (!idea) return null;
    idea.status = status;
    idea.updatedAt = new Date().toISOString();
    this.save();
    return idea;
  }

  // Script Accessors
  getScripts(): MultiLengthScript[] {
    return Object.values(this.data.scripts);
  }

  getScript(ideaId: string): MultiLengthScript | undefined {
    return this.data.scripts[ideaId];
  }

  saveScript(script: MultiLengthScript): void {
    this.data.scripts[script.ideaId] = script;
    this.save();
  }

  updateScriptVersion(
    ideaId: string,
    version: "fifteenSeconds" | "thirtySeconds" | "sixtySeconds",
    text: string,
  ): MultiLengthScript | null {
    const script = this.data.scripts[ideaId];
    if (!script) return null;
    const words = text.trim().split(/\s+/).filter(Boolean).length;
    script.versions[version] = {
      ...script.versions[version],
      text,
      wordCount: words,
    };
    this.save();
    return script;
  }

  // Creative Direction Accessors
  getCreativeDirection(scriptId: string): CreativeDirection | undefined {
    return this.data.creativeDirections[scriptId];
  }

  // QA Report Accessors
  saveQAReport(report: QualityReport): void {
    if (!this.data.qaReports) this.data.qaReports = {};
    this.data.qaReports[report.contentId] = report;
    this.save();
  }

  getQAReport(contentId: string): QualityReport | undefined {
    return this.data.qaReports?.[contentId];
  }

  // Calendar Schedule Accessors
  getSchedule(): ScheduledPost[] {
    return this.data.schedule;
  }

  addScheduledPost(post: Omit<ScheduledPost, "id">): ScheduledPost {
    const item: ScheduledPost = { ...post, id: randomUUID() };
    this.data.schedule.push(item);
    this.save();
    return item;
  }

  updateScheduledPost(id: string, updates: Partial<ScheduledPost>): ScheduledPost | null {
    const post = this.data.schedule.find((p) => p.id === id);
    if (!post) return null;
    Object.assign(post, updates);
    this.save();
    return post;
  }

  // Audience Feedback Accessors
  getFeedback(): AudienceFeedback[] {
    return this.data.feedback;
  }

  addFeedback(item: Omit<AudienceFeedback, "id" | "timestamp">): AudienceFeedback {
    const record: AudienceFeedback = {
      ...item,
      id: randomUUID(),
      timestamp: new Date().toISOString(),
    };
    this.data.feedback.unshift(record);
    this.save();
    return record;
  }

  // Performance Metrics Accessors
  getPerformance(): ContentPerformance[] {
    return this.data.performance;
  }

  recordPerformance(metric: ContentPerformance): void {
    const existingIndex = this.data.performance.findIndex(
      (p) => p.contentId === metric.contentId && p.platform === metric.platform,
    );
    if (existingIndex >= 0) {
      this.data.performance[existingIndex] = metric;
    } else {
      this.data.performance.unshift(metric);
    }
    this.save();
  }

  // Growth Experiments Accessors
  getExperiments(): GrowthExperiment[] {
    return this.data.experiments;
  }

  addExperiment(experiment: Omit<GrowthExperiment, "id" | "createdAt">): GrowthExperiment {
    const item: GrowthExperiment = {
      ...experiment,
      id: randomUUID(),
      createdAt: new Date().toISOString(),
    };
    this.data.experiments.unshift(item);
    this.save();
    return item;
  }

  updateExperiment(id: string, updates: Partial<GrowthExperiment>): GrowthExperiment | null {
    const exp = this.data.experiments.find((e) => e.id === id);
    if (!exp) return null;
    Object.assign(exp, updates);
    this.save();
    return exp;
  }

  // Agent Activities Accessors
  getActivities(limit = 40): AgentActivity[] {
    return this.data.activities.slice(0, limit);
  }

  logActivity(role: AgentRole, action: string, details: string, status: AgentActivity["status"] = "success"): AgentActivity {
    const act: AgentActivity = {
      id: randomUUID(),
      agentRole: role,
      action,
      details,
      timestamp: new Date().toISOString(),
      status,
    };
    this.data.activities.unshift(act);
    if (this.data.activities.length > 200) {
      this.data.activities = this.data.activities.slice(0, 200);
    }
    this.save();
    return act;
  }

  // Overview Metrics Aggregator
  getOverviewMetrics(): MarketingOverviewMetrics {
    const totalViews = this.data.performance.reduce((acc, p) => acc + p.views, 0);
    const totalImpressions = this.data.performance.reduce((acc, p) => acc + p.impressions, 0);
    const totalLikes = this.data.performance.reduce((acc, p) => acc + p.likes, 0);
    const totalComments = this.data.performance.reduce((acc, p) => acc + p.comments, 0);
    const totalShares = this.data.performance.reduce((acc, p) => acc + p.shares, 0);
    const perfCost = this.data.performance.reduce((acc, p) => acc + (p.costEstimateUsd || 0), 0);
    const llmCost = (this.data.aiUsage || []).reduce((acc, u) => acc + (u.estimatedCostUsd || 0), 0);
    const totalCost = perfCost + llmCost;
    const avgEngagement = this.data.performance.length > 0
      ? this.data.performance.reduce((acc, p) => acc + p.engagementRate, 0) / this.data.performance.length
      : 0;

    const scheduledCount = this.data.schedule.filter((s) => s.status === "scheduled").length;
    const publishedCount = this.data.schedule.filter((s) => s.status === "published").length;
    const failedJobsCount = this.data.jobs.filter((j) => j.status === "failed").length;

    return {
      totalContentGenerated: this.data.ideas.length,
      totalPublishedPosts: publishedCount,
      scheduledContentCount: scheduledCount,
      failedJobsCount,
      totalViews,
      totalImpressions,
      averageEngagementRate: Math.round(avgEngagement * 10) / 10,
      totalLikes,
      totalComments,
      totalShares,
      audienceGrowthRatePercent: 12.4,
      estimatedCostUsd: Math.round(totalCost * 10000) / 10000,
      activeAgentsCount: 10,
    };
  }

  // AI Telemetry Accessors
  recordAIUsage(record: Omit<AIUsageRecord, "id" | "timestamp">): AIUsageRecord {
    if (!this.data.aiUsage) this.data.aiUsage = [];
    const entry: AIUsageRecord = {
      ...record,
      id: randomUUID(),
      timestamp: new Date().toISOString(),
    };
    this.data.aiUsage.unshift(entry);
    if (this.data.aiUsage.length > 300) {
      this.data.aiUsage = this.data.aiUsage.slice(0, 300);
    }
    this.save();
    return entry;
  }

  getAIUsage(limit = 50): AIUsageRecord[] {
    return (this.data.aiUsage || []).slice(0, limit);
  }

  // Job Queue Accessors
  createJob(type: string, input: unknown, agentRole?: string): MarketingJob {
    const job: MarketingJob = {
      id: randomUUID(),
      type,
      ...(agentRole ? { agentRole } : {}),
      status: "pending",
      input,
      retryCount: 0,
      cancelRequested: false,
      checkpoints: {},
      logs: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.data.jobs.unshift(job);
    if (this.data.jobs.length > 100) {
      this.data.jobs = this.data.jobs.slice(0, 100);
    }
    this.save();
    return job;
  }

  updateJob(id: string, updates: Partial<MarketingJob>): MarketingJob | null {
    const job = this.data.jobs.find((j) => j.id === id);
    if (!job) return null;
    Object.assign(job, updates, { updatedAt: new Date().toISOString() });
    this.save();
    return job;
  }

  cancelJob(id: string): MarketingJob | null {
    const job = this.data.jobs.find((j) => j.id === id);
    if (!job) return null;
    job.cancelRequested = true;
    if (job.status === "pending" || job.status === "running") {
      job.status = "cancelled";
      job.logs = [...(job.logs || []), "Job cancelled by operator."];
    }
    job.updatedAt = new Date().toISOString();
    this.save();
    return job;
  }

  getJobs(): MarketingJob[] {
    return this.data.jobs;
  }
}
