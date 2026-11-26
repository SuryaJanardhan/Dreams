import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { MultiTierAIRouter } from "../ai/router.js";
import type { MarketingStore } from "../store/index.js";
import type { MultiLengthScript } from "../types.js";

const scriptSchema = z.object({
  hook: z.string(),
  versions: z.object({
    fifteenSeconds: z.object({
      text: z.string(),
      visualNotes: z.string(),
    }),
    thirtySeconds: z.object({
      text: z.string(),
      visualNotes: z.string(),
    }),
    sixtySeconds: z.object({
      text: z.string(),
      visualNotes: z.string(),
    }),
  }),
  callToAction: z.string(),
  authenticityScore: z.number().min(0).max(100),
  readingGradeLevel: z.string(),
});

export class ScriptwritingAgent {
  constructor(
    private readonly router: MultiTierAIRouter,
    private readonly store: MarketingStore,
  ) {}

  async writeScript(ideaId: string): Promise<MultiLengthScript> {
    const brand = this.store.getBrand();
    const idea = this.store.getIdeas().find((i) => i.id === ideaId);
    if (!idea) throw new Error(`Idea not found: ${ideaId}`);

    const prompt = `You are a Principal Technical Scriptwriter for "${brand.name}".
Topic Title: "${idea.title}"
Format: ${idea.format}
Target Audience: ${idea.targetAudience}
Main Message: ${idea.mainMessage}
Original Hook: ${idea.hook}
Tone of Voice: ${brand.toneOfVoice.join(", ")}
Communication Style: ${brand.communicationStyle}
Topics/Styles to Avoid: ${brand.topicsToAvoid.join(", ")}

Write a high-retention script with 3 targeted durations:
1. 15-second version (approx 35 to 40 words): Immediate core insight without fluff.
2. 30-second version (approx 70 to 80 words): Hook, problem mechanism, resolution.
3. 60-second version (approx 125 to 140 words): Full continuous technical walkthrough with concrete causal state change.

Critical Writing Rules:
- Zero generic greetings ("Hey guys", "Welcome back").
- Zero clickbait clichés ("Mind-blowing secret", "You won't believe this").
- Speak like an experienced staff engineer explaining a real system on a whiteboard.
- Use natural transitions, clear causal linkages, and a pragmatic call to action.

Return JSON:
{
  "hook": "string",
  "versions": {
    "fifteenSeconds": { "text": "string", "visualNotes": "string" },
    "thirtySeconds": { "text": "string", "visualNotes": "string" },
    "sixtySeconds": { "text": "string", "visualNotes": "string" }
  },
  "callToAction": "string",
  "authenticityScore": 92,
  "readingGradeLevel": "Grade 8"
}`;

    const output = await this.router.generateStructured(prompt, scriptSchema);

    const script: MultiLengthScript = {
      id: randomUUID(),
      ideaId,
      title: idea.title,
      hook: output.hook,
      versions: {
        fifteenSeconds: {
          ...output.versions.fifteenSeconds,
          wordCount: output.versions.fifteenSeconds.text.split(/\s+/).filter(Boolean).length,
        },
        thirtySeconds: {
          ...output.versions.thirtySeconds,
          wordCount: output.versions.thirtySeconds.text.split(/\s+/).filter(Boolean).length,
        },
        sixtySeconds: {
          ...output.versions.sixtySeconds,
          wordCount: output.versions.sixtySeconds.text.split(/\s+/).filter(Boolean).length,
        },
      },
      callToAction: output.callToAction,
      authenticityScore: output.authenticityScore,
      readingGradeLevel: output.readingGradeLevel,
      createdAt: new Date().toISOString(),
    };

    this.store.saveScript(script);
    this.store.updateIdeaStatus(ideaId, "scripted");
    this.store.logActivity(
      "scriptwriter",
      "Crafted Multi-Length Script",
      `Generated 15s, 30s, and 60s script variations for "${idea.title}".`,
      "success",
    );

    return script;
  }
}
