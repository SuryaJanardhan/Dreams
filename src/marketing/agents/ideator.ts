import { z } from "zod";
import type { MultiTierAIRouter } from "../ai/router.js";
import type { MarketingStore } from "../store/index.js";
import { contentFormats, platforms, type ContentIdea } from "../types.js";

const ideationSchema = z.object({
  ideas: z.array(
    z.object({
      title: z.string(),
      targetAudience: z.string(),
      mainMessage: z.string(),
      format: z.enum(contentFormats),
      hook: z.string(),
      audienceValue: z.string(),
      originalityScore: z.number().min(0).max(100),
      supportingResearch: z.string(),
      recommendedPlatform: z.enum(platforms),
    }),
  ),
});

function charTrigrams(text: string): Set<string> {
  const clean = text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const grams = new Set<string>();
  for (let i = 0; i <= clean.length - 3; i++) {
    grams.add(clean.slice(i, i + 3));
  }
  return grams;
}

export function computeConceptSimilarity(a: string, b: string): number {
  const gramsA = charTrigrams(a);
  const gramsB = charTrigrams(b);
  if (gramsA.size === 0 || gramsB.size === 0) return 0;
  let intersection = 0;
  for (const g of gramsA) {
    if (gramsB.has(g)) intersection++;
  }
  const union = gramsA.size + gramsB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export class ContentIdeator {
  constructor(
    private readonly router: MultiTierAIRouter,
    private readonly store: MarketingStore,
  ) {}

  async generateIdeas(customTopic?: string): Promise<ContentIdea[]> {
    const brand = this.store.getBrand();
    const existing = this.store.getIdeas();
    const existingIdeas = existing.map((i) => i.title);
    const recentTrends = this.store.getTrends().slice(0, 5);

    const prompt = `You are the Content Ideation Agent for "${brand.name}".
Brand description: ${brand.description}
Audience: ${brand.targetAudience}
Pillars: ${brand.contentPillars.join(", ")}
Topics to avoid: ${brand.topicsToAvoid.join(", ")}
Existing ideas to avoid repeating: ${existingIdeas.join("; ")}
Recent high-signal trends: ${JSON.stringify(recentTrends)}
${customTopic ? `Topic direction: ${customTopic}` : "Generate fresh, original technical educational reel ideas."}

Instructions:
- Reframe abstract engineering concepts into concrete system failures, tradeoffs, or performance comparisons.
- Hooks must provoke immediate curiosity in under 10 words without generic AI clickbait ("mind-blowing", "secret trick").
- Support diverse formats: ${contentFormats.join(", ")}.

Return JSON matching:
{
  "ideas": [
    {
      "title": "string",
      "targetAudience": "string",
      "mainMessage": "string",
      "format": "educational" | "storytelling" | "informational" | "opinion" | "myth-vs-fact" | "tutorial" | "mistakes-to-avoid" | "qa",
      "hook": "string",
      "audienceValue": "string",
      "originalityScore": 85,
      "supportingResearch": "string",
      "recommendedPlatform": "youtube" | "instagram" | "facebook"
    }
  ]
}`;

    const result = await this.router.generateStructured(prompt, ideationSchema);
    const generated: ContentIdea[] = [];
    let rejectedDuplicates = 0;

    for (const idea of result.ideas) {
      const candidateText = `${idea.title} ${idea.mainMessage}`;
      let maxSim = 0;
      for (const prev of existing.concat(generated)) {
        const sim = computeConceptSimilarity(candidateText, `${prev.title} ${prev.mainMessage}`);
        if (sim > maxSim) maxSim = sim;
      }

      if (maxSim > 0.48) {
        rejectedDuplicates++;
        continue;
      }

      const deterministicScore = Math.max(0, Math.min(100, Math.round((1 - maxSim) * 100)));
      const added = this.store.addIdea({
        ...idea,
        originalityScore: deterministicScore,
        status: "draft",
      });
      generated.push(added);
    }

    this.store.logActivity(
      "ideator",
      "Generated Content Ideas",
      `Added ${generated.length} non-duplicate concepts (filtered ${rejectedDuplicates} overlapping drafts).`,
      "success",
    );

    return generated;
  }
}
