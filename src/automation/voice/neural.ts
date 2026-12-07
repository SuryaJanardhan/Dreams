import { rename } from "node:fs/promises";
import { command, assertAudio } from "../operations/media.js";

export interface NeuralVoiceOptions {
  voice?: string;
  rate?: string;
  pitch?: string;
  sampleRate?: number;
}

export async function synthesizeNeuralAudio(
  text: string,
  outputPath: string,
  signal: AbortSignal,
  options: NeuralVoiceOptions = {},
): Promise<{ duration: number; sampleRate: number }> {
  const voice = options.voice || process.env.TTS_VOICE || "en-IN-PrabhatNeural";
  const rate = options.rate || process.env.TTS_RATE || "-4%";
  const pitch = options.pitch || process.env.TTS_PITCH || "-2Hz";
  const sampleRate = options.sampleRate || 24000;
  const tempRaw = outputPath.replace(/\.[^.]+$/, "-raw.mp3");
  const pacedText = text.replace(/\.\s+/g, ".  ").trim();

  try {
    await command(
      "edge-tts",
      ["--voice", voice, `--rate=${rate}`, `--pitch=${pitch}`, "--text", pacedText, "--write-media", tempRaw],
      signal,
    );
  } catch {
    await command(
      "edge-tts",
      ["--voice", "en-IN-NeerjaExpressiveNeural", `--rate=${rate}`, `--pitch=${pitch}`, "--text", pacedText, "--write-media", tempRaw],
      signal,
    );
  }

  await command(
    "ffmpeg",
    [
      "-y",
      "-i",
      tempRaw,
      "-af",
      "silenceremove=start_periods=1:start_duration=0.01:start_threshold=-52dB",
      "-ar",
      String(sampleRate),
      outputPath,
    ],
    signal,
  );

  let audioInfo = await assertAudio(outputPath, signal);

  if (audioInfo.duration > 62) {
    const tempo = Math.min(1.4, Math.max(1.05, audioInfo.duration / 56));
    const tempAdjusted = outputPath.replace(/\.[^.]+$/, "-adjusted.wav");
    await command(
      "ffmpeg",
      [
        "-y",
        "-i",
        outputPath,
        "-filter:a",
        `atempo=${tempo.toFixed(3)}`,
        tempAdjusted,
      ],
      signal,
    );
    await rename(tempAdjusted, outputPath);
    audioInfo = await assertAudio(outputPath, signal);
  } else if (audioInfo.duration < 36) {
    const tempo = Math.max(0.75, Math.min(0.95, audioInfo.duration / 42));
    const tempAdjusted = outputPath.replace(/\.[^.]+$/, "-adjusted.wav");
    await command(
      "ffmpeg",
      [
        "-y",
        "-i",
        outputPath,
        "-filter:a",
        `atempo=${tempo.toFixed(3)}`,
        tempAdjusted,
      ],
      signal,
    );
    await rename(tempAdjusted, outputPath);
    audioInfo = await assertAudio(outputPath, signal);
  }

  return audioInfo;
}
