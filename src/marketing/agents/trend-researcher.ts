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

export class TrendResearcher {
  constructor(
    private readonly router: MultiTierAIRouter,
    private readonly store: MarketingStore,
  ) {}

  async discoverTrends(domainQuery?: string): Promise<TrendItem[]> {
    const brand = this.store.getBrand();
    const existingTopics = this.store.getTrends().map((t) => t.topic);

    const prompt = `You are the Trend Research Agent for "${brand.name}".
Domain: ${brand.description}
Audience: ${brand.targetAudience}
Existing tracked topics: ${existingTopics.join("; ")}
${domainQuery ? `Focus area: ${domainQuery}` : "Discover current high-signal trends and recurring questions in modern software engineering."}

Instructions:
1. Focus on real technical discussions (e.g., distributed consensus, database locks, cache stampedes, token security, modern microservices).
2. Never invent fake trends or synthetic URLs. Use authentic technical community references (e.g., Hacker News, GitHub Trends, engineering postmortems).
3. Provide concrete evidence of audience interest and a unique technical angle.

Return JSON matching:
{
  "trends": [
    {
      "topic": "string",
      "sourceUrl": "https://...",
      "relevanceScore": 90,
      "evidence": "string",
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
      "Discovered Technical Trends",
      `Identified ${addedItems.length} new high-relevance trend opportunities.`,
      "success",
    );

    return addedItems;
  }
}
