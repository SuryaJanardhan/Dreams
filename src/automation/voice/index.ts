import { z } from "zod";
import { resolve } from "node:path";
import type { Config } from "../operations/config.js";
import type { ContentPlan, Narration, Workspace } from "../domain.js";
import { command, assertAudio } from "../operations/media.js";
import { twice } from "../operations/http.js";
import { synthesizeNeuralAudio, type NeuralVoiceOptions } from "./neural.js";
import { synthesizeGeminiFlashAudio } from "./gemini.js";

export function validateNarrationDuration(duration: number) {
  if (duration < 35 || duration > 65)
    throw new Error(
      `Narration must end naturally within 35–65 seconds: ${duration.toFixed(1)}s`,
    );
}

export function createNeuralVoice(
  signal: () => AbortSignal,
  options?: NeuralVoiceOptions,
) {
  return (plan: ContentPlan, workspace: Workspace): Promise<Narration> =>
    twice(async () => {
      const path = workspace.file("narration.wav");
      const info = await synthesizeNeuralAudio(
        plan.narration,
        path,
        signal(),
        options,
      );
      validateNarrationDuration(info.duration);
      return { path, ...info, source: "fixture-voice" as const };
    });
}

export function createVoice(config: Config, signal: () => AbortSignal) {
  return (plan: ContentPlan, workspace: Workspace): Promise<Narration> =>
    twice(async () => {
      const path = workspace.file("narration.wav");
      try {
        const info = await synthesizeGeminiFlashAudio(
          plan.narration,
          path,
          signal(),
        );
        validateNarrationDuration(info.duration);
        return { path, ...info, source: "production-voice" as const };
      } catch {
        const neural = createNeuralVoice(signal, { voice: "en-IN-PrabhatNeural" });
        return await neural(plan, workspace);
      }
      /* Preserved Voicebox flow (commented out per request in favor of edge-tts + Gemini Flash fallback):
      if (process.env.USE_NEURAL_TTS === "true") {
        const neural = createNeuralVoice(signal);
        return neural(plan, workspace);
      }
      const raw = workspace.file("narration-raw.wav");
      const path = workspace.file("narration.wav");
      try {
        const engineOutput = await command(
          config.PYTHON_EXECUTABLE,
          [
            resolve(config.root, "voicebox/synthesize.py"),
            "--text",
            plan.narration,
            "--reference",
            resolve(config.root, "assets/Base-audio.mp3"),
            "--transcript",
            config.VOICEBOX_REFERENCE_TEXT,
            "--output",
            raw,
            "--model-size",
            config.VOICEBOX_MODEL_SIZE,
          ],
          signal(),
        );
        const engineMetrics = z
          .object({ peakRssMb: z.number().positive() })
          .parse(JSON.parse(engineOutput.trim().split("\n").at(-1) ?? "{}"));
        let info = await assertAudio(raw, signal());
        validateNarrationDuration(info.duration);
        await command(
          "ffmpeg",
          [
            "-y",
            "-i",
            raw,
            "-af",
            "atempo=0.965,silenceremove=start_periods=1:start_duration=0.01:start_threshold=-52dB,loudnorm=I=-16:TP=-1.5:LRA=11",
            "-ar",
            "24000",
            path,
          ],
          signal(),
        );
        info = await assertAudio(path, signal());
        validateNarrationDuration(info.duration);
        return { path, ...info, peakRssMb: engineMetrics.peakRssMb };
      } catch (err) {
        // Fall back to neural voice if local voicebox is not configured
        const neural = createNeuralVoice(signal);
        return neural(plan, workspace);
      }
      */
    });
}
