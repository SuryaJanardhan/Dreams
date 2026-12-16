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

/** Synthesize narration via Gemini 2.5 Flash TTS as fallback when edge-tts fails. */
export async function synthesizeGeminiFlashAudio(
  text: string,
  outputPath: string,
  signal: AbortSignal,
): Promise<{ duration: number; sampleRate: number }> {
  const apiKey =
    process.env.GEMINI_API_KEY_FOR_AUDIO ||
    process.env.GEMINI_API_KEY ||
    process.env.GEMINI_API_KEY_FOR_VISUALS;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY_FOR_AUDIO or GEMINI_API_KEY is not set");
  }
  const voiceName = process.env.GEMINI_TTS_VOICE || "Orus";
  const model = process.env.GEMINI_TTS_MODEL || "gemini-2.5-flash-preview-tts";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(url, {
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

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(
      `Gemini Flash TTS failed (${response.status}): ${body.slice(0, 300)}`,
    );
  }

  const parsed = geminiAudioResponseSchema.parse(await response.json());
  const inline = parsed.candidates[0]?.content.parts[0]?.inlineData;
  if (!inline) throw new Error("Gemini Flash TTS returned no audio data");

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
      "silenceremove=start_periods=1:start_duration=0.01:start_threshold=-52dB,loudnorm=I=-16:TP=-1.5:LRA=11",
      "-ar",
      "24000",
      outputPath,
    ],
    signal,
  );

  return assertAudio(outputPath, signal);
}
