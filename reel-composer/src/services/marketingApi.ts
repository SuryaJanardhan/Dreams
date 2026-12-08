export interface OverviewData {
  metrics: {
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
  };
  recentActivities: Array<{
    id: string;
    agentRole: string;
    action: string;
    details: string;
    timestamp: string;
    status: 'success' | 'warning' | 'error' | 'in-progress';
  }>;
  topPerforming: Array<{
    contentId: string;
    title: string;
    platform: string;
    views: number;
    engagementRate: number;
    retentionPercent: number;
  }>;
  scheduleUpcoming: Array<{
    id: string;
    title: string;
    platform: string;
    scheduledTime: string;
    status: string;
  }>;
}

export interface BrandData {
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
  preferredContentLength: '15s' | '30s' | '60s' | 'mixed';
  automationLevel: 'manual' | 'assisted' | 'autonomous';
}

export interface IdeaItem {
  id: string;
  title: string;
  targetAudience: string;
  mainMessage: string;
  format: string;
  hook: string;
  audienceValue: string;
  originalityScore: number;
  supportingResearch: string;
  recommendedPlatform: string;
  status: 'draft' | 'approved' | 'scripted' | 'in-production' | 'published' | 'rejected';
  createdAt: string;
}

export interface ScriptData {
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
}

export interface TrendItem {
  id: string;
  topic: string;
  sourceUrl: string;
  discoveryTimestamp: string;
  relevanceScore: number;
  evidence: string;
  lifecycle: 'emerging' | 'peak' | 'saturating' | 'declining';
  suggestedAngle: string;
  tags: string[];
}

export interface ScheduledItem {
  id: string;
  contentId: string;
  title: string;
  platform: 'youtube' | 'instagram' | 'facebook';
  scheduledTime: string;
  status: 'draft' | 'scheduled' | 'publishing' | 'published' | 'failed';
  caption: string;
}

export interface ExperimentItem {
  id: string;
  hypothesis: string;
  variableTested: string;
  status: string;
  variantA: string;
  variantB: string;
  metricTargeted: string;
  winner?: string;
  lessonsLearned?: string;
}

export interface JobItem {
  id: string;
  type: string;
  agentRole?: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  input: unknown;
  output?: unknown;
  error?: string;
  logs?: string[];
  checkpoints?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface SocialAccountInfo {
  id: 'youtube' | 'instagram' | 'facebook';
  name: string;
  category: string;
  configured: boolean;
  accountIdentifier: string;
  permissions: string[];
  requiredEnvVars: string[];
  apiStatus: string;
}

export interface QAReportData {
  contentId: string;
  decision: 'APPROVED' | 'NEEDS_REVISION' | 'REJECTED';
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

const API_BASE = '/api';

function mutationHeaders(json = true): Record<string, string> {
  const headers: Record<string, string> = {};
  if (json) headers['Content-Type'] = 'application/json';
  const token = typeof window !== 'undefined' ? localStorage.getItem('dashboard_api_token') : null;
  if (token?.trim()) headers['x-dashboard-token'] = token.trim();
  return headers;
}

export const marketingApi = {
  async getOverview(): Promise<OverviewData> {
    const res = await fetch(`${API_BASE}/overview`);
    if (!res.ok) throw new Error(`Overview fetch failed: ${res.statusText}`);
    return res.json();
  },

  async getBrand(): Promise<BrandData> {
    const res = await fetch(`${API_BASE}/brand`);
    if (!res.ok) throw new Error(`Brand fetch failed: ${res.statusText}`);
    return res.json();
  },

  async updateBrand(data: Partial<BrandData>): Promise<BrandData> {
    const res = await fetch(`${API_BASE}/brand`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(`Brand update failed: ${res.statusText}`);
    return res.json();
  },

  async getTrends(): Promise<TrendItem[]> {
    const res = await fetch(`${API_BASE}/trends`);
    if (!res.ok) throw new Error(`Trends fetch failed: ${res.statusText}`);
    return res.json();
  },

  async discoverTrends(query?: string): Promise<{ trends: TrendItem[] }> {
    const res = await fetch(`${API_BASE}/trends/discover`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query }),
    });
    if (!res.ok) throw new Error(`Discover trends failed: ${res.statusText}`);
    return res.json();
  },

  async getIdeas(): Promise<IdeaItem[]> {
    const res = await fetch(`${API_BASE}/ideas`);
    if (!res.ok) throw new Error(`Ideas fetch failed: ${res.statusText}`);
    return res.json();
  },

  async generateIdeas(topic?: string): Promise<{ ideas: IdeaItem[] }> {
    const res = await fetch(`${API_BASE}/ideas/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic }),
    });
    if (!res.ok) throw new Error(`Generate ideas failed: ${res.statusText}`);
    return res.json();
  },

  async updateIdeaStatus(id: string, status: string): Promise<IdeaItem> {
    const res = await fetch(`${API_BASE}/ideas/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) throw new Error(`Update idea status failed: ${res.statusText}`);
    return res.json();
  },

  async getScript(ideaId: string): Promise<ScriptData> {
    const res = await fetch(`${API_BASE}/scripts/${ideaId}`);
    if (!res.ok) throw new Error(`Get script failed: ${res.statusText}`);
    return res.json();
  },

  async writeScript(ideaId: string): Promise<ScriptData> {
    const res = await fetch(`${API_BASE}/scripts/${ideaId}/write`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    if (!res.ok) throw new Error(`Write script failed: ${res.statusText}`);
    return res.json();
  },

  async getCalendar(): Promise<ScheduledItem[]> {
    const res = await fetch(`${API_BASE}/calendar`);
    if (!res.ok) throw new Error(`Calendar fetch failed: ${res.statusText}`);
    return res.json();
  },

  async addScheduledPost(post: Partial<ScheduledItem>): Promise<ScheduledItem> {
    const res = await fetch(`${API_BASE}/calendar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(post),
    });
    if (!res.ok) throw new Error(`Add schedule failed: ${res.statusText}`);
    return res.json();
  },

  async getAudience(): Promise<{ feedback: Array<{ id: string; author: string; commentText: string; sentiment: string; theme: string; isQuestion: boolean }> }> {
    const res = await fetch(`${API_BASE}/audience`);
    if (!res.ok) throw new Error(`Audience fetch failed: ${res.statusText}`);
    return res.json();
  },

  async analyzeAudience(): Promise<unknown> {
    const res = await fetch(`${API_BASE}/audience/analyze`, { method: 'POST' });
    if (!res.ok) throw new Error(`Analyze audience failed: ${res.statusText}`);
    return res.json();
  },

  async getAnalytics(): Promise<{ performance: Array<unknown> }> {
    const res = await fetch(`${API_BASE}/analytics`);
    if (!res.ok) throw new Error(`Analytics fetch failed: ${res.statusText}`);
    return res.json();
  },

  async auditPerformance(): Promise<unknown> {
    const res = await fetch(`${API_BASE}/analytics/audit`, { method: 'POST' });
    if (!res.ok) throw new Error(`Audit performance failed: ${res.statusText}`);
    return res.json();
  },

  async getExperiments(): Promise<ExperimentItem[]> {
    const res = await fetch(`${API_BASE}/experiments`);
    if (!res.ok) throw new Error(`Experiments fetch failed: ${res.statusText}`);
    return res.json();
  },

  async proposeExperiment(): Promise<ExperimentItem> {
    const res = await fetch(`${API_BASE}/experiments/propose`, { method: 'POST' });
    if (!res.ok) throw new Error(`Propose experiment failed: ${res.statusText}`);
    return res.json();
  },

  async runFullCycle(topic?: string): Promise<unknown> {
    const res = await fetch(`${API_BASE}/orchestrator/cycle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic }),
    });
    if (!res.ok) throw new Error(`Full cycle failed: ${res.statusText}`);
    return res.json();
  },

  async triggerAgent(role: string, payload?: Record<string, unknown>): Promise<unknown> {
    const res = await fetch(`${API_BASE}/agents/${role}/trigger`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload || {}),
    });
    if (!res.ok) throw new Error(`Agent ${role} trigger failed: ${res.statusText}`);
    return res.json();
  },

  async triggerVisualPlanning(scriptId: string): Promise<unknown> {
    const res = await fetch(`${API_BASE}/visuals/${scriptId}/plan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    if (!res.ok) throw new Error(`Visual planning failed: ${res.statusText}`);
    return res.json();
  },

  async generateVideo(
    ideaId: string,
    theme?: 'whiteboard-editorial' | 'terminal-dark' | 'split-comparison',
  ): Promise<{ jobId: string; status: string; message: string }> {
    const res = await fetch(`${API_BASE}/video/generate`, {
      method: 'POST',
      headers: mutationHeaders(),
      body: JSON.stringify({ ideaId, ...(theme ? { theme } : {}) }),
    });
    if (!res.ok) throw new Error(`Generate video failed: ${res.statusText}`);
    return res.json();
  },

  async runPublishWorker(): Promise<{ checked: number; published: number; blocked: number; failed: number; details: string[] }> {
    const res = await fetch(`${API_BASE}/workers/publish-due`, {
      method: 'POST',
      headers: mutationHeaders(false),
    });
    if (!res.ok) throw new Error(`Publish worker failed: ${res.statusText}`);
    return res.json();
  },

  async syncAnalytics(): Promise<{ syncedPosts: number; fetchedComments: number; skippedReason?: string }> {
    const res = await fetch(`${API_BASE}/workers/sync-analytics`, {
      method: 'POST',
      headers: mutationHeaders(false),
    });
    if (!res.ok) throw new Error(`Analytics sync failed: ${res.statusText}`);
    return res.json();
  },

  async getVideoStatus(): Promise<{ videoExists: boolean; videoUrl: string | null; progress: unknown }> {
    const res = await fetch(`${API_BASE}/video/status`);
    if (!res.ok) throw new Error(`Video status failed: ${res.statusText}`);
    return res.json();
  },

  async updateScript(
    ideaId: string,
    version: 'fifteenSeconds' | 'thirtySeconds' | 'sixtySeconds',
    text: string,
  ): Promise<ScriptData> {
    const res = await fetch(`${API_BASE}/scripts/${ideaId}`, {
      method: 'PATCH',
      headers: mutationHeaders(),
      body: JSON.stringify({ version, text }),
    });
    if (!res.ok) throw new Error(`Update script failed: ${res.statusText}`);
    return res.json();
  },

  async getQAReport(contentId: string): Promise<QAReportData | null> {
    const res = await fetch(`${API_BASE}/qa/${contentId}`);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`QA fetch failed: ${res.statusText}`);
    return res.json();
  },

  async evaluateQA(contentId: string): Promise<QAReportData> {
    const res = await fetch(`${API_BASE}/qa/${contentId}/evaluate`, {
      method: 'POST',
      headers: mutationHeaders(false),
    });
    if (!res.ok) throw new Error(`QA evaluation failed: ${res.statusText}`);
    return res.json();
  },

  async getJobs(): Promise<{ jobs: JobItem[] }> {
    const res = await fetch(`${API_BASE}/jobs`);
    if (!res.ok) throw new Error(`Jobs fetch failed: ${res.statusText}`);
    return res.json();
  },

  async cancelJob(jobId: string): Promise<JobItem> {
    const res = await fetch(`${API_BASE}/jobs/${jobId}/cancel`, {
      method: 'POST',
      headers: mutationHeaders(false),
    });
    if (!res.ok) throw new Error(`Cancel job failed: ${res.statusText}`);
    return res.json();
  },

  async getSocialAccounts(): Promise<{ accounts: SocialAccountInfo[] }> {
    const res = await fetch(`${API_BASE}/social/accounts`);
    if (!res.ok) throw new Error(`Social accounts fetch failed: ${res.statusText}`);
    return res.json();
  },

  async getProviderSettings(): Promise<{
    providers: Array<{ tier: string; name: string; model: string; configured: boolean; notes: string }>;
    recentUsage: Array<{
      id: string;
      provider: string;
      model: string;
      estimatedTokens: number;
      durationMs: number;
      estimatedCostUsd: number;
      status: string;
      error?: string;
      timestamp: string;
    }>;
    authEnabled: boolean;
    binaries: { outputVideoReady: boolean; storePath: string };
  }> {
    const res = await fetch(`${API_BASE}/settings/providers`);
    if (!res.ok) throw new Error(`Provider settings fetch failed: ${res.statusText}`);
    return res.json();
  },
};
