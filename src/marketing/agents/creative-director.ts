import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { MultiTierAIRouter } from "../ai/router.js";
import type { MarketingStore } from "../store/index.js";
import type { CreativeDirection } from "../types.js";

const creativeDirectionSchema = z.object({
  scenes: z.array(
    z.object({
      sceneIndex: z.number(),
      visualDescription: z.string(),
      textOverlay: z.string(),
      bRollKeyword: z.string(),
      transitionPreset: z.string(),
      durationSeconds: z.number(),
    }),
  ),
  colorPalette: z.array(z.string()),
  pacing: z.enum(["fast", "moderate", "dynamic"]),
  soundDesignNotes: string(),
});

function string() {
  return z.string();
}

export class CreativeDirectorAgent {
  constructor(
    private readonly router: MultiTierAIRouter,
    private readonly store: MarketingStore,
  ) {}

  async planVisuals(scriptId: string): Promise<CreativeDirection> {
    const brand = this.store.getBrand();
    const scripts = Object.values(this.store["data"].scripts);
    const script = scripts.find((s) => s.id === scriptId) || scripts[0];
    if (!script) throw new Error(`Script not found: ${scriptId}`);

    const prompt = `You are the Creative Director Agent for "${brand.name}".
Title: "${script.title}"
60-second narration text:
"${script.versions.sixtySeconds.text}"
Brand visual identity: ${JSON.stringify(brand.visualIdentity)}

Plan an animated 9:16 vertical visual sequence:
- Divide into 4 to 6 logical beats.
- Text overlays should highlight key technical nouns/verbs in 2 to 4 words.
- Visual description should specify diagram elements (servers, databases, token packets, caches).
- Match brand palette: ${brand.visualIdentity.primaryColor}, ${brand.visualIdentity.secondaryColor}, ${brand.visualIdentity.accentColor}.

Return JSON:
{
  "scenes": [
    {
      "sceneIndex": 1,
      "visualDescription": "string",
      "textOverlay": "string",
      "bRollKeyword": "string",
      "transitionPreset": "soft-enter" | "travel-path" | "rearrange" | "state-change",
      "durationSeconds": 10
    }
  ],
  "colorPalette": ["#0f172a", "#3b82f6", "#fed034"],
  "pacing": "dynamic",
  "soundDesignNotes": "string"
}`;

    const output = await this.router.generateStructured(prompt, creativeDirectionSchema);

    const direction: CreativeDirection = {
      id: randomUUID(),
      scriptId,
      ...output,
    };

    this.store["data"].creativeDirections[scriptId] = direction;
    this.store["save"]();
    this.store.logActivity(
      "creative-director",
      "Planned Visual Scenes",
      `Designed ${direction.scenes.length} visual beats for "${script.title}".`,
      "success",
    );

    return direction;
  }
}
