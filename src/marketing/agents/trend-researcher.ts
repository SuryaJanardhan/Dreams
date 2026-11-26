import { z } from "zod";
import type { MultiTierAIRouter } from "../ai/router.js";
import type { MarketingStore } from "../store/index.js";
import type { TrendItem } from "../types.js";

const trendDiscoverySchema = z.object({
  trends: z.array(
    z.object({
      topic: z.string(),
      sourceUrl: z.string(),
      relevanceScore: z.number().min(0).max(100),
      evidence: z.string(),
      lifecycle: z.enum(["emerging", "peak", "saturating", "declining"]),
      suggestedAngle: z.string(),
      tags: z.array(z.string()),
    }),
  ),
});

interface LiveFeedSignal {
  source: string;
  title: string;
  url: string;
  engagement: string;
  painFitScore: number;
}

export function scoreCreatorPainFit(title: string): number {
  const lower = title.toLowerCase();
  let score = 50;
  if (/\b(vs|versus|why|fail|crash|outage|bug|leak|slow|latency|scale|cache|lock|database|auth|security|queue|memory|postgres|redis|kafka|api)\b/.test(lower)) {
    score += 32;
  }
  if (/\b(how|don't|stop|mistake|broken|cost|benchmark)\b/.test(lower)) {
    score += 18;
  }
  if (/\b(release notes|changelog|announcing v\d|hiring|Show HN|Launch HN)\b/i.test(title)) {
    score -= 22;
  }
  return Math.max(0, Math.min(100, score));
}

async function fetchLiveDeveloperSignals(): Promise<{ signals: LiveFeedSignal[]; sourceNotes: string[] }> {
  const signals: LiveFeedSignal[] = [];
  const sourceNotes: string[] = [];

  // 1. Hacker News official Firebase API
  try {
    const idsRes = await fetch("https://hacker-news.firebaseio.com/v0/topstories.json", {
      signal: AbortSignal.timeout(4000),
    });
    if (idsRes.ok) {
      const ids = ((await idsRes.json()) as number[]).slice(0, 14);
      const items = await Promise.all(
        ids.map(async (id) => {
          try {
            const res = await fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`, {
              signal: AbortSignal.timeout(3000),
            });
            return res.ok ? await res.json() : null;
          } catch {
            return null;
          }
        }),
      );
      let count = 0;
      for (const item of items) {
        if (item?.title) {
          const title = String(item.title);
          signals.push({
            source: "Hacker News",
            title,
            url: item.url || `https://news.ycombinator.com/item?id=${item.id}`,
            engagement: `${item.score || 0} points, ${item.descendants || 0} comments`,
            painFitScore: scoreCreatorPainFit(title),
          });
          count++;
        }
      }
      sourceNotes.push(`Hacker News API: retrieved ${count} live stories.`);
    }
  } catch (err) {
    sourceNotes.push(`Hacker News API unavailable: ${err instanceof Error ? err.message : String(err)}`);
  }

  // 2. Dev.to official public articles API
  try {
    const devRes = await fetch("https://dev.to/api/articles?top=7&per_page=10", {
      signal: AbortSignal.timeout(4000),
    });
    if (devRes.ok) {
      const articles = (await devRes.json()) as Array<{
        title?: string;
        url?: string;
        public_reactions_count?: number;
        comments_count?: number;
      }>;
      let count = 0;
      for (const article of articles) {
        if (article.title && article.url) {
          signals.push({
            source: "Dev.to",
            title: article.title,
            url: article.url,
            engagement: `${article.public_reactions_count || 0} reactions, ${article.comments_count || 0} comments`,
            painFitScore: scoreCreatorPainFit(article.title),
          });
          count++;
        }
      }
      sourceNotes.push(`Dev.to API: retrieved ${count} live top articles.`);
    }
  } catch (err) {
    sourceNotes.push(`Dev.to API unavailable: ${err instanceof Error ? err.message : String(err)}`);
  }

  signals.sort((a, b) => b.painFitScore - a.painFitScore);
  return { signals, sourceNotes };
}

export class TrendResearcher {
  constructor(
    private readonly router: MultiTierAIRouter,
    private readonly store: MarketingStore,
  ) {}

  async discoverTrends(domainQuery?: string): Promise<TrendItem[]> {
    const brand = this.store.getBrand();
    const existingTopics = this.store.getTrends().map((t) => t.topic);
    const { signals, sourceNotes } = await fetchLiveDeveloperSignals();

    if (signals.length === 0) {
      this.store.logActivity(
        "trend-researcher",
        "Live Trend Fetch Blocked",
        `Public APIs unreachable (${sourceNotes.join("; ")}). Refusing to invent synthetic trends.`,
        "warning",
      );
      throw new Error(`Could not fetch live trend signals: ${sourceNotes.join("; ")}`);
    }

    const prompt = `You are the Trend Research Agent for "${brand.name}".
Domain: ${brand.description}
Target Audience: ${brand.targetAudience}
Brand Content Pillars: ${brand.contentPillars.join(", ")}
Existing tracked topics to avoid duplicating: ${existingTopics.join("; ")}
${domainQuery ? `Focus area filter: ${domainQuery}` : ""}

LIVE PUBLIC FEED SIGNALS COLLECTED RIGHT NOW:
${JSON.stringify(signals.slice(0, 18), null, 2)}

Instructions:
1. Select the 3 to 5 strongest technical/engineering trends ONLY from the live signals provided above (or directly related to them matching ${domainQuery || "brand pillars"}).
2. Preserve the exact sourceUrl and actual engagement numbers from the signal in the evidence field. Never invent URLs or engagement counts.
3. Estimate trend lifecycle and craft a sharp explanatory video angle tailored to "${brand.name}".

Return JSON matching:
{
  "trends": [
    {
      "topic": "string",
      "sourceUrl": "exact URL from signals above",
      "relevanceScore": 90,
      "evidence": "Cite exact points/reactions/comments from signal",
      "lifecycle": "emerging" | "peak" | "saturating" | "declining",
      "suggestedAngle": "string",
      "tags": ["string"]
    }
  ]
}`;

    const result = await this.router.generateStructured(prompt, trendDiscoverySchema);
    const addedItems: TrendItem[] = [];

    for (const item of result.trends) {
      const added = this.store.addTrend(item);
      addedItems.push(added);
    }

    this.store.logActivity(
      "trend-researcher",
      "Discovered Live Trends",
      `Verified ${addedItems.length} trends from ${signals.length} live signals (${sourceNotes.join(" ")}).`,
      "success",
    );

    return addedItems;
  }
}
