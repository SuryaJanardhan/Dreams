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
  const rate = options.rate || process.env.TTS_RATE || "+0%";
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
      "loudnorm=I=-16:TP=-1.5:LRA=11",
      "-ar",
      String(sampleRate),
      outputPath,
    ],
    signal,
  );

  return assertAudio(outputPath, signal);
}
