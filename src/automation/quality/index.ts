import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import sharp from "sharp";
import { z } from "zod";
import type {
  CaptionTrack,
  ContentPlan,
  RenderedVideo,
  VisualPlan,
  Workspace,
} from "../domain.js";
import type { StructuredGenerator } from "../ai/index.js";
import type { Config } from "../operations/config.js";
import { command } from "../operations/media.js";
import { measureCompositionScore } from "../visual-planning/index.js";

const reviewSchema = z.object({
  technicalMeaning: z.number().int().min(0).max(100),
  sequenceClarity: z.number().int().min(0).max(100),
  visualRelevance: z.number().int().min(0).max(100),
  cleanliness: z.number().int().min(0).max(100),
  consistency: z.number().int().min(0).max(100),
  continuity: z.number().int().min(0).max(100),
  illustrationQuality: z.number().int().min(0).max(100),
  motionCoherence: z.number().int().min(0).max(100),
  captionReadability: z.number().int().min(0).max(100),
  issues: z
    .array(
      z.object({
        beatId: z.string().transform((s) => s.slice(0, 60)),
        objectId: z.string().transform((s) => s.slice(0, 60)).optional(),
        defect: z.string().min(3).transform((s) => s.slice(0, 240)),
      }),
    )
    .max(8),
});
export type VisualQualityIssue = z.infer<typeof reviewSchema>["issues"][number];

export class VisualQualityError extends Error {
  constructor(
    readonly issues: VisualQualityIssue[],
    readonly scores: number[],
  ) {
    super(
      `Visual quality failed: scores ${scores.join(", ")}; ${issues
        .map(
          (issue) =>
            `${issue.beatId}${issue.objectId ? `/${issue.objectId}` : ""}: ${issue.defect}`,
        )
        .join("; ")}`,
    );
  }
}

export function requireVisualQuality(review: z.infer<typeof reviewSchema>) {
  const coreScores = [
    review.technicalMeaning,
    review.sequenceClarity,
    review.visualRelevance,
    review.cleanliness,
    review.captionReadability,
  ];
  const scores = [
    ...coreScores,
    review.consistency,
    review.continuity,
    review.illustrationQuality,
    review.motionCoherence,
  ];
  const average = Math.round(
    scores.reduce((sum, score) => sum + score, 0) / scores.length,
  );
  const hasBlockingDefect =
    coreScores.some((score) => score < 80) ||
    scores.some((score) => score < 65) ||
    average < 80 ||
    (review.issues.length > 0 && average < 85);
  if (hasBlockingDefect) {
    throw new VisualQualityError(review.issues, scores);
  }
  return average;
}

export interface QualityValidationResult {
  valid: boolean;
  occupancyRatio: number;
  durationDiscrepancy: number;
  errors: string[];
}

export function validateDeterministicQuality(
  video: Pick<RenderedVideo, "duration" | "width" | "height">,
  plan: VisualPlan,
  content: ContentPlan,
  captions?: CaptionTrack,
): QualityValidationResult {
  const errors: string[] = [];

  if (video.width !== 1080 || video.height !== 1920) {
    errors.push(
      `Video dimensions must be 1080x1920 (got ${video.width}x${video.height})`,
    );
  }

  let durationDiscrepancy = 0;
  if (captions && captions.duration > 0) {
    durationDiscrepancy = Math.abs(video.duration - captions.duration);
    if (durationDiscrepancy > 1.5) {
      errors.push(
        `Duration discrepancy: video (${video.duration.toFixed(2)}s) differs from captions (${captions.duration.toFixed(2)}s) by ${durationDiscrepancy.toFixed(2)}s`,
      );
    }
  }

  const composition = measureCompositionScore(plan);
  if (composition.score < 50) {
    errors.push(
      `Visual plan composition score is too low (${composition.score}/100)`,
    );
  }

  if (plan.world.length === 0) {
    errors.push("Visual plan contains no world objects");
  }

  const actionBeats = new Set(plan.timeline.map((action) => action.beatId));
  for (const beat of content.beats) {
    if (!actionBeats.has(beat.id)) {
      errors.push(
        `Content beat ${beat.id} has no corresponding timeline action`,
      );
    }
  }

  return {
    valid: errors.length === 0,
    occupancyRatio: composition.occupancyRatio,
    durationDiscrepancy,
    errors,
  };
}

export async function judgeContactSheet(
  groq: StructuredGenerator,
  content: ContentPlan,
  plan: VisualPlan,
  contactSheetPath: string,
) {
  const review = await groq.vision(
    `Critique these eight ordered samples as a senior motion-design reviewer. Judge the sequence as one authored animated explanation, not as eight standalone posters. Narration and beats: ${JSON.stringify(content)}. VisualStory: ${JSON.stringify(plan)}. Return JSON with integer scores 0-100 for each metric: {"technicalMeaning": 0-100, "sequenceClarity": 0-100, "visualRelevance": 0-100, "cleanliness": 0-100, "consistency": 0-100, "continuity": 0-100, "illustrationQuality": 0-100, "motionCoherence": 0-100, "captionReadability": 0-100, "issues": [{"beatId": "...", "objectId": "...", "defect": "concise defect under 200 chars"}]}.
Check whether the viewer can follow what changed and why; whether the eye has one clear focal point at a time; whether persistent objects keep their identity and spatial logic; whether entrances, transfers, internal actions and reflows feel motivated, paced and settled; and whether the composition feels balanced, polished and comfortably readable on a phone. Penalize boxy dashboard layouts, clutter, repeated static arrangements, unexplained jumps, arbitrary motion, caption collisions and weak visual hierarchy. Do not demand decoration or motion where a quiet hold communicates better. Preserve the restrained palette and technical accuracy. Be strict, but report only specific defects that a VisualStory edit can fix.`,
    contactSheetPath,
    "image/jpeg",
    reviewSchema,
  );
  return requireVisualQuality(review);
}

export function createVisualQuality(
  groq: StructuredGenerator,
  signal: () => AbortSignal,
) {
  return async (
    content: ContentPlan,
    plan: VisualPlan,
    video: RenderedVideo,
    workspace: Workspace,
    captions?: CaptionTrack,
  ) => {
    const deterministic = validateDeterministicQuality(
      video,
      plan,
      content,
      captions,
    );
    if (!deterministic.valid) {
      throw new VisualQualityError(
        deterministic.errors.map((error) => ({
          beatId: content.beats[0]?.id ?? "initial",
          defect: error,
        })),
        [50, 50, 50, 50, 50, 50, 50, 50, 50],
      );
    }
    const frames = resolve(workspace.path, "quality-frames");
    await mkdir(frames, { recursive: true });
    const interval = Math.max(1, video.duration / 8);
    await command(
      "ffmpeg",
      [
        "-y",
        "-i",
        video.path,
        "-vf",
        `fps=1/${interval},scale=360:640`,
        "-frames:v",
        "8",
        resolve(frames, "%02d.jpg"),
      ],
      signal(),
    );
    const inputs = await Promise.all(
      Array.from({ length: 8 }, (_item, index) =>
        sharp(resolve(frames, `${String(index + 1).padStart(2, "0")}.jpg`))
          .jpeg()
          .toBuffer(),
      ),
    );
    const contactSheet = workspace.file("quality-contact-sheet.jpg");
    await sharp({
      create: { width: 1440, height: 1280, channels: 3, background: "white" },
    })
      .composite(
        inputs.map((input, index) => ({
          input,
          left: (index % 4) * 360,
          top: Math.floor(index / 4) * 640,
        })),
      )
      .jpeg({ quality: 88 })
      .toFile(contactSheet);
    return judgeContactSheet(groq, content, plan, contactSheet);
  };
}
