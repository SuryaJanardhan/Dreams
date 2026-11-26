import { z } from "zod";
import type { MultiTierAIRouter } from "../ai/router.js";
import type { MarketingStore } from "../store/index.js";
import type { Platform, PlatformCopy } from "../types.js";

const platformCopySchema = z.object({
  copies: z.array(
    z.object({
      platform: z.enum(["youtube", "instagram", "facebook"]),
      title: z.string(),
      caption: z.string(),
      hashtags: z.array(z.string()),
      recommendedSchedule: z.string(),
    }),
  ),
});

export class SocialMediaManager {
  constructor(
    private readonly router: MultiTierAIRouter,
    private readonly store: MarketingStore,
  ) {}

  async generatePlatformCopies(ideaId: string): Promise<PlatformCopy[]> {
    const brand = this.store.getBrand();
    const idea = this.store.getIdeas().find((i) => i.id === ideaId);
    if (!idea) throw new Error(`Idea not found: ${ideaId}`);

    const script = this.store.getScript(ideaId);
    const narrationText = script?.versions.sixtySeconds.text || idea.mainMessage;

    const prompt = `You are the Social Media Manager for "${brand.name}".
Content Title: "${idea.title}"
Core Narration: "${narrationText}"
Target Audience: ${idea.targetAudience}

Generate tailored publishing copy for YouTube Shorts, Instagram Reels, and Facebook Reels:
1. YouTube Shorts: Search-optimized title under 70 characters, clear informative description with 3-5 high-volume technical tags.
2. Instagram Reels: Engaging visual caption, 5-8 targeted hashtags, conversational hook.
3. Facebook Reels: Relatable engineering context, discussion-prompting question, clean layout.

Return JSON:
{
  "copies": [
    {
      "platform": "youtube",
      "title": "string",
      "caption": "string",
      "hashtags": ["#systemdesign", "#backend"],
      "recommendedSchedule": "Tuesday 18:00 UTC"
    },
    {
      "platform": "instagram",
      "title": "string",
      "caption": "string",
      "hashtags": ["#coding", "#softwareengineer"],
      "recommendedSchedule": "Thursday 19:30 UTC"
    },
    {
      "platform": "facebook",
      "title": "string",
      "caption": "string",
      "hashtags": ["#devcommunity", "#tech"],
      "recommendedSchedule": "Wednesday 14:00 UTC"
    }
  ]
}`;

    const output = await this.router.generateStructured(prompt, platformCopySchema);

    const results: PlatformCopy[] = output.copies.map((c) => ({
      ...c,
      characterCount: c.caption.length,
    }));

    this.store.logActivity(
      "social-manager",
      "Prepared Social Copies",
      `Crafted distinct captions and tag sets for YouTube, Instagram, and Facebook.`,
      "success",
    );

    return results;
  }
}
