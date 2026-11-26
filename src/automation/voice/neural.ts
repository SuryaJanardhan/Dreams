import { rename } from "node:fs/promises";
import { command, assertAudio } from "../operations/media.js";

export interface NeuralVoiceOptions {
  voice?: string;
  rate?: string;
  sampleRate?: number;
}

export async function synthesizeNeuralAudio(
  text: string,
  outputPath: string,
  signal: AbortSignal,
  options: NeuralVoiceOptions = {},
): Promise<{ duration: number; sampleRate: number }> {
  const voice = options.voice || process.env.TTS_VOICE || "en-IN-PrabhatNeural";
  const rate = options.rate || process.env.TTS_RATE || "+16%";
  const sampleRate = options.sampleRate || 24000;
  const tempRaw = outputPath.replace(/\.[^.]+$/, "-raw.mp3");

  await command(
    "edge-tts",
    ["--voice", voice, "--rate", rate, "--text", text, "--write-media", tempRaw],
    signal,
  );

  await command(
    "ffmpeg",
    [
      "-y",
      "-i",
      tempRaw,
      "-af",
      "silenceremove=start_periods=1:start_duration=0.02:start_threshold=-38dB,areverse,silenceremove=start_periods=1:start_duration=0.05:start_threshold=-42dB,areverse,loudnorm=I=-16:TP=-1.5:LRA=11",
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
