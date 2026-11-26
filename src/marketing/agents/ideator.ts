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

export class ContentIdeator {
  constructor(
    private readonly router: MultiTierAIRouter,
    private readonly store: MarketingStore,
  ) {}

  async generateIdeas(customTopic?: string): Promise<ContentIdea[]> {
    const brand = this.store.getBrand();
    const existingIdeas = this.store.getIdeas().map((i) => i.title);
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
- Provide high-leverage mental models, real system comparisons, or failure postmortems.
- Hooks must be natural, intellectually curious, and free from cheesy hype ("mind-blowing", "secret trick").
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

    for (const idea of result.ideas) {
      const added = this.store.addIdea({
        ...idea,
        status: "draft",
      });
      generated.push(added);
    }

    this.store.logActivity(
      "ideator",
      "Generated Content Ideas",
      `Conceived ${generated.length} original ideas with originality grading.`,
      "success",
    );

    return generated;
  }
}
