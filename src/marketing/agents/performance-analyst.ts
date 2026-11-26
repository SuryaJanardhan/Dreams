import { z } from "zod";
import type { MultiTierAIRouter } from "../ai/router.js";
import type { MarketingStore } from "../store/index.js";

const performanceAuditSchema = z.object({
  whatWorked: z.array(z.string()),
  whatFailed: z.array(z.string()),
  hypothesizedCauses: z.array(z.string()),
  repeatPatterns: z.array(z.string()),
  stopPatterns: z.array(z.string()),
  nextTestRecommendations: z.array(z.string()),
  platformComparisonInsights: z.string(),
});

export type PerformanceAuditReport = z.infer<typeof performanceAuditSchema>;

export class PerformanceAnalystAgent {
  constructor(
    private readonly router: MultiTierAIRouter,
    private readonly store: MarketingStore,
  ) {}

  async analyzePerformance(): Promise<PerformanceAuditReport> {
    const brand = this.store.getBrand();
    const metrics = this.store.getPerformance();
    const overview = this.store.getOverviewMetrics();

    const prompt = `You are the Performance Analyst Agent for "${brand.name}".
Overview Stats: ${JSON.stringify(overview)}
Published Posts Performance Data:
${JSON.stringify(metrics)}

Analyze post performance in context (not just raw view count, but retention, engagement rate, and audience growth):
- What topics or hooks drove the highest completion and retention?
- Why did low performers fall flat (weak opening hook, too abstract, missing concrete payoff)?
- Provide concrete directives: What should be repeated? What should be stopped? What should be tested next?

Return JSON:
{
  "whatWorked": ["string"],
  "whatFailed": ["string"],
  "hypothesizedCauses": ["string"],
  "repeatPatterns": ["string"],
  "stopPatterns": ["string"],
  "nextTestRecommendations": ["string"],
  "platformComparisonInsights": "string"
}`;

    const report = await this.router.generateStructured(prompt, performanceAuditSchema);

    this.store.logActivity(
      "performance-analyst",
      "Completed Performance Audit",
      `Analyzed ${metrics.length} publications. Extracted repeat patterns and growth targets.`,
      "success",
    );

    return report;
  }
}
