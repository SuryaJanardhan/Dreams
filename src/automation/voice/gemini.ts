import { writeFile } from "node:fs/promises";
import { z } from "zod";
import { assertAudio, command } from "../operations/media.js";

const geminiAudioResponseSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z.object({
          parts: z.array(
            z.object({
              inlineData: z.object({
                mimeType: z.string().min(1),
                data: z.string().min(1),
              }),
            }),
          ),
        }),
      }),
    )
    .min(1),
});

function parsePcmRate(mimeType: string): number {
  const match = /rate=(\d+)/i.exec(mimeType);
  return match ? Number(match[1]) : 24000;
}

function collectGeminiAudioKeys(): string[] {
  const candidates = [
    process.env.GEMINI_API_KEY_FOR_AUDIO,
    process.env.GEMINI_API_KEY,
    process.env.GEMINI_API_KEY_FOR_VISUALS,
    process.env.GEMINI_API_KEY_FOR_T2T,
    process.env.GEMINI_API_KEY_FOR_IMAGES_1,
    process.env.GEMINI_API_KEY_FOR_IMAGES_2,
    ...(process.env.GEMINI_API_KEYS?.split(",") ?? []),
  ];
  const seen = new Set<string>();
  const keys: string[] = [];
  for (const raw of candidates) {
    const k = raw?.trim();
    if (k && !seen.has(k)) {
      seen.add(k);
      keys.push(k);
    }
  }
  return keys;
}

/** Synthesize narration via Gemini 2.5 Flash TTS, rotating across configured Gemini keys. */
export async function synthesizeGeminiFlashAudio(
  text: string,
  outputPath: string,
  signal: AbortSignal,
): Promise<{ duration: number; sampleRate: number }> {
  const apiKeys = collectGeminiAudioKeys();
  if (apiKeys.length === 0) {
    throw new Error("No Gemini API keys configured for TTS audio");
  }
  const voiceName = process.env.GEMINI_TTS_VOICE || "Orus";
  const model = process.env.GEMINI_TTS_MODEL || "gemini-2.5-flash-preview-tts";

  let inline: { mimeType: string; data: string } | undefined;
  const errors: string[] = [];
  for (let i = 0; i < apiKeys.length; i++) {
    const apiKey = apiKeys[i]!;
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `Speak as a confident, relatable Indian male tech creator in natural, conversational Indian English. Use authentic Indian English cadence, expressive emphasis on key concepts, and natural micro-pauses, never robotic or overly formal:\n\n${text.trim()}`,
                },
              ],
            },
          ],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
          },
        }),
        signal,
      });
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        errors.push(`key#${i + 1} (${res.status}): ${body.slice(0, 180)}`);
        continue;
      }
      const parsed = geminiAudioResponseSchema.parse(await res.json());
      const part = parsed.candidates[0]?.content.parts[0]?.inlineData;
      if (!part) {
        errors.push(`key#${i + 1}: Gemini Flash TTS returned no audio data`);
        continue;
      }
      inline = part;
      break;
    } catch (err) {
      errors.push(`key#${i + 1}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  if (!inline) {
    throw new Error(
      `Gemini Flash TTS failed across all ${apiKeys.length} key(s): ${errors.join(" | ")}`,
    );
  }

  const rawBuffer = Buffer.from(inline.data, "base64");
  const isPcm = /pcm|audio\/l16/i.test(inline.mimeType);
  const rawPath = outputPath.replace(
    /\.[^.]+$/,
    isPcm ? "-gemini-raw.pcm" : "-gemini-raw.bin",
  );
  await writeFile(rawPath, rawBuffer);

  const inputArgs = isPcm
    ? ["-f", "s16le", "-ar", String(parsePcmRate(inline.mimeType)), "-ac", "1", "-i", rawPath]
    : ["-i", rawPath];

  await command(
    "ffmpeg",
    [
      "-y",
      ...inputArgs,
      "-af",
      "atempo=0.99,silenceremove=start_periods=1:start_duration=0.01:start_threshold=-52dB,loudnorm=I=-16:TP=-1.5:LRA=11",
      "-ar",
      "24000",
      outputPath,
    ],
    signal,
  );

  return assertAudio(outputPath, signal);
}
