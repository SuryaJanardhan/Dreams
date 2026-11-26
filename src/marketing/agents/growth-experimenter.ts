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
