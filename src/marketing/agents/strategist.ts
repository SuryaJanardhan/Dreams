import { z } from "zod";
import type { MultiTierAIRouter } from "../ai/router.js";
import type { MarketingStore } from "../store/index.js";

const strategyOutputSchema = z.object({
  weeklyTheme: z.string(),
  primaryObjectives: z.array(z.string()),
  targetAudienceSegments: z.array(z.string()),
  contentPillarsToFocus: z.array(z.string()),
  recommendedFormats: z.array(z.string()),
  publishingCadencePerWeek: z.number(),
  priorityTopics: z.array(z.string()),
  strategicRationale: z.string(),
});

export type StrategyOutput = z.infer<typeof strategyOutputSchema>;

export class ChiefMarketingStrategist {
  constructor(
    private readonly router: MultiTierAIRouter,
    private readonly store: MarketingStore,
  ) {}

  async developStrategy(goalOverride?: string): Promise<StrategyOutput> {
    const brand = this.store.getBrand();
    const performance = this.store.getPerformance();
    const feedback = this.store.getFeedback();
    const experiments = this.store.getExperiments().filter((e) => e.status === "completed");

    const prompt = `You are the Chief Marketing Strategist for "${brand.name}".
Brand description: ${brand.description}
Audience: ${brand.targetAudience}
Pillars: ${brand.contentPillars.join(", ")}
Communication style: ${brand.communicationStyle}
Recent top performance data: ${JSON.stringify(performance.slice(0, 3))}
Recent audience feedback themes: ${JSON.stringify(feedback.slice(0, 5))}
Proven experiments: ${JSON.stringify(experiments.slice(0, 3))}
${goalOverride ? `Specific Objective: ${goalOverride}` : "Formulate a high-impact technical content strategy for the upcoming cycle."}

Requirements:
- Plan content that engineers genuinely want to watch and discuss.
- Avoid generic motivational quotes, hype, and fluffy social media clichés.
- Prioritize concrete engineering mechanics, tradeoffs, and system design insights.

Output JSON strictly matching this schema:
{
  "weeklyTheme": "string",
  "primaryObjectives": ["string"],
  "targetAudienceSegments": ["string"],
  "contentPillarsToFocus": ["string"],
  "recommendedFormats": ["string"],
  "publishingCadencePerWeek": 3,
  "priorityTopics": ["string"],
  "strategicRationale": "string"
}`;

    const strategy = await this.router.generateStructured(prompt, strategyOutputSchema);
    this.store.logActivity(
      "strategist",
      "Formulated Content Strategy",
      `Theme: ${strategy.weeklyTheme} with ${strategy.priorityTopics.length} priority topics.`,
      "success",
    );
    return strategy;
  }
}
