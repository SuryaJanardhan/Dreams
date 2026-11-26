import { z } from "zod";

export const agentRoles = [
  "strategist",
  "trend-researcher",
  "ideator",
  "scriptwriter",
  "creative-director",
  "social-manager",
  "audience-intelligence",
  "performance-analyst",
  "growth-experimenter",
  "quality-assurance",
] as const;

export type AgentRole = (typeof agentRoles)[number];

export const contentFormats = [
  "educational",
  "storytelling",
  "informational",
  "opinion",
  "myth-vs-fact",
  "tutorial",
  "mistakes-to-avoid",
  "qa",
] as const;

export type ContentFormat = (typeof contentFormats)[number];

export const automationLevels = ["manual", "assisted", "autonomous"] as const;
export type AutomationLevel = (typeof automationLevels)[number];

export const platforms = ["youtube", "instagram", "facebook"] as const;
export type Platform = (typeof platforms)[number];

export interface BrandIdentity {
  name: string;
  tagline: string;
  description: string;
  targetAudience: string;
  toneOfVoice: string[];
  languagePreferences: string[];
  contentPillars: string[];
  topicsToAvoid: string[];
  visualIdentity: {
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    fontFamily: string;
  };
  communicationStyle: string;
  preferredContentLength: "15s" | "30s" | "60s" | "mixed";
  automationLevel: AutomationLevel;
}

export interface TrendItem {
  id: string;
  topic: string;
  sourceUrl: string;
  discoveryTimestamp: string;
  relevanceScore: number;
  evidence: string;
  lifecycle: "emerging" | "peak" | "saturating" | "declining";
  suggestedAngle: string;
  tags: string[];
}

export interface ContentIdea {
  id: string;
  title: string;
  targetAudience: string;
  mainMessage: string;
  format: ContentFormat;
  hook: string;
  audienceValue: string;
  originalityScore: number;
  supportingResearch: string;
  recommendedPlatform: Platform;
  status: "draft" | "approved" | "scripted" | "in-production" | "published" | "rejected";
  createdAt: string;
  updatedAt: string;
}

export interface MultiLengthScript {
  id: string;
  ideaId: string;
  title: string;
  hook: string;
  versions: {
    fifteenSeconds: { text: string; visualNotes: string; wordCount: number };
    thirtySeconds: { text: string; visualNotes: string; wordCount: number };
    sixtySeconds: { text: string; visualNotes: string; wordCount: number };
  };
  callToAction: string;
  authenticityScore: number;
  readingGradeLevel: string;
  createdAt: string;
}

export interface CreativeDirection {
  id: string;
  scriptId: string;
  scenes: Array<{
    sceneIndex: number;
    visualDescription: string;
    textOverlay: string;
    bRollKeyword: string;
    transitionPreset: string;
    durationSeconds: number;
  }>;
  colorPalette: string[];
  pacing: "fast" | "moderate" | "dynamic";
  soundDesignNotes: string;
}

export interface PlatformCopy {
  platform: Platform;
  title: string;
  caption: string;
  hashtags: string[];
  recommendedSchedule: string;
  characterCount: number;
}

export interface ScheduledPost {
  id: string;
  contentId: string;
  title: string;
  platform: Platform;
  scheduledTime: string;
  status: "draft" | "scheduled" | "publishing" | "published" | "failed";
  caption: string;
  videoUrl?: string;
  error?: string;
  publishedUrl?: string;
  publishedPostId?: string;
  retryCount?: number;
  lastAttemptAt?: string;
}

export interface AudienceFeedback {
  id: string;
  platform: Platform;
  author: string;
  commentText: string;
  sentiment: "positive" | "neutral" | "constructive" | "negative";
  theme: string;
  timestamp: string;
  isQuestion: boolean;
  followUpIdeaSuggested?: string;
}

export interface ContentPerformance {
  contentId: string;
  title: string;
  platform: Platform;
  publishedAt: string;
  views: number;
  impressions: number;
  likes: number;
  comments: number;
  shares: number;
  watchTimeSeconds: number;
  retentionPercent: number;
  engagementRate: number;
  costEstimateUsd: number;
  isBestPerformer?: boolean;
  isWorstPerformer?: boolean;
}

export interface GrowthExperiment {
  id: string;
  hypothesis: string;
  variableTested: "hook" | "script_length" | "visual_style" | "format" | "timing";
  status: "proposed" | "running" | "completed" | "inconclusive";
  variantA: string;
  variantB: string;
  metricTargeted: string;
  winner?: "variantA" | "variantB" | "none";
  lessonsLearned?: string;
  createdAt: string;
}

export interface QualityReport {
  contentId: string;
  decision: "APPROVED" | "NEEDS_REVISION" | "REJECTED";
  explanation: string;
  scores: {
    scriptQuality: number;
    factualAccuracy: number;
    audioQuality: number;
    videoIntegrity: number;
    brandingConsistency: number;
    authenticity: number;
  };
  flaggedIssues: string[];
  reviewedAt: string;
}

export interface AgentActivity {
  id: string;
  agentRole: AgentRole;
  action: string;
  details: string;
  timestamp: string;
  status: "success" | "warning" | "error" | "in-progress";
}

export interface MarketingOverviewMetrics {
  totalContentGenerated: number;
  totalPublishedPosts: number;
  scheduledContentCount: number;
  failedJobsCount: number;
  totalViews: number;
  totalImpressions: number;
  averageEngagementRate: number;
  totalLikes: number;
  totalComments: number;
  totalShares: number;
  audienceGrowthRatePercent: number;
  estimatedCostUsd: number;
  activeAgentsCount: number;
}
