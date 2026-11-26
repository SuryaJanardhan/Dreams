import { z } from "zod";
import type { MultiTierAIRouter } from "../ai/router.js";
import type { MarketingStore } from "../store/index.js";

const audienceReportSchema = z.object({
  sentimentBreakdown: z.object({
    positivePercent: z.number(),
    neutralPercent: z.number(),
    constructivePercent: z.number(),
    negativePercent: z.number(),
  }),
  recurringQuestions: z.array(z.string()),
  topAudiencePainPoints: z.array(z.string()),
  communityRequestedTopics: z.array(z.string()),
  recommendedActionItems: z.array(z.string()),
  summaryNote: z.string(),
});

export type AudienceIntelligenceReport = z.infer<typeof audienceReportSchema>;

export class AudienceIntelligenceAgent {
  constructor(
    private readonly router: MultiTierAIRouter,
    private readonly store: MarketingStore,
  ) {}

  async analyzeAudience(): Promise<AudienceIntelligenceReport> {
    const brand = this.store.getBrand();
    const feedback = this.store.getFeedback();

    const prompt = `You are the Audience Intelligence Agent for "${brand.name}".
Brand context: ${brand.description}
Collected user comments and feedback:
${JSON.stringify(feedback)}

Instructions:
- Group comments into real sentiment themes.
- Identify the exact questions engineers are asking.
- Highlight specific follow-up explainer topics requested by viewers.
- Provide actionable recommendations for the content team.

Return JSON:
{
  "sentimentBreakdown": {
    "positivePercent": 75,
    "neutralPercent": 15,
    "constructivePercent": 8,
    "negativePercent": 2
  },
  "recurringQuestions": ["string"],
  "topAudiencePainPoints": ["string"],
  "communityRequestedTopics": ["string"],
  "recommendedActionItems": ["string"],
  "summaryNote": "string"
}`;

    const report = await this.router.generateStructured(prompt, audienceReportSchema);

    this.store.logActivity(
      "audience-intelligence",
      "Analyzed Audience Sentiment",
      `Synthesized ${feedback.length} comments into ${report.communityRequestedTopics.length} recommended topics.`,
      "success",
    );

    return report;
  }
}
