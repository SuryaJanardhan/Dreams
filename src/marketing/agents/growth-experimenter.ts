import { z } from "zod";
import type { MultiTierAIRouter } from "../ai/router.js";
import type { MarketingStore } from "../store/index.js";
import type { GrowthExperiment } from "../types.js";

const experimentProposalSchema = z.object({
  hypothesis: z.string(),
  variableTested: z.enum(["hook", "script_length", "visual_style", "format", "timing"]),
  variantA: z.string(),
  variantB: z.string(),
  metricTargeted: z.string(),
  rationale: z.string(),
});

export interface ExperimentVariantMetrics {
  views: number;
  conversions: number; // e.g., retained viewers past 3s or engaged actions
}

export function evaluateStatSignificance(
  a: ExperimentVariantMetrics,
  b: ExperimentVariantMetrics,
): { winner: "variantA" | "variantB" | "inconclusive"; confidencePercent: number; liftPercent: number } {
  if (a.views < 200 || b.views < 200) {
    return { winner: "inconclusive", confidencePercent: 0, liftPercent: 0 };
  }
  const pA = a.conversions / a.views;
  const pB = b.conversions / b.views;
  const pPool = (a.conversions + b.conversions) / (a.views + b.views);
  const se = Math.sqrt(pPool * (1 - pPool) * (1 / a.views + 1 / b.views));
  if (se === 0) return { winner: "inconclusive", confidencePercent: 0, liftPercent: 0 };

  const zScore = Math.abs(pB - pA) / se;
  // Two-tailed z confidence bands: 1.645 -> 90%, 1.96 -> 95%, 2.576 -> 99%
  const confidencePercent =
    zScore >= 2.576 ? 99 : zScore >= 1.96 ? 95 : zScore >= 1.645 ? 90 : Math.min(89, Math.round((zScore / 1.96) * 95));
  const liftPercent = pA > 0 ? Math.round(((pB - pA) / pA) * 1000) / 10 : 0;

  if (zScore < 1.645) {
    return { winner: "inconclusive", confidencePercent, liftPercent };
  }
  return {
    winner: pB > pA ? "variantB" : "variantA",
    confidencePercent,
    liftPercent,
  };
}

export class GrowthExperimentAgent {
  constructor(
    private readonly router: MultiTierAIRouter,
    private readonly store: MarketingStore,
  ) {}

  async proposeExperiment(): Promise<GrowthExperiment> {
    const brand = this.store.getBrand();
    const existing = this.store.getExperiments();
    const performance = this.store.getPerformance();

    const prompt = `You are the Growth Experiment Agent for "${brand.name}".
Brand: ${brand.description}
Historical Experiments: ${JSON.stringify(existing)}
Current Performance Baseline: ${JSON.stringify(performance.slice(0, 3))}

Propose a single-variable controlled experiment to test in upcoming content:
- Test one variable only (hook, script length, visual style, format, or timing).
- Clearly define Variant A (control) and Variant B (treatment).
- Specify the single measurable metric targeted (e.g., 3-second retention, share rate, comments per 1k views).

Return JSON:
{
  "hypothesis": "string",
  "variableTested": "hook" | "script_length" | "visual_style" | "format" | "timing",
  "variantA": "string",
  "variantB": "string",
  "metricTargeted": "string",
  "rationale": "string"
}`;

    const output = await this.router.generateStructured(prompt, experimentProposalSchema);

    const experiment = this.store.addExperiment({
      hypothesis: output.hypothesis,
      variableTested: output.variableTested,
      status: "proposed",
      variantA: output.variantA,
      variantB: output.variantB,
      metricTargeted: output.metricTargeted,
    });

    this.store.logActivity(
      "growth-experimenter",
      "Proposed Growth Experiment",
      `Targeted ${experiment.metricTargeted} via ${experiment.variableTested} split test.`,
      "success",
    );

    return experiment;
  }
}
