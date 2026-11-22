import { z } from "zod";
import { readFile } from "node:fs/promises";
import { contentTypes, platforms } from "../domain.js";
import type { Task, ContentPlan, ResearchPacket } from "../domain.js";
import { Http, twice } from "../operations/http.js";
import type { StructuredGenerator } from "../ai/index.js";
const responseSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z.object({
          parts: z.array(z.object({ text: z.string().optional() })),
        }),
      }),
    )
    .min(1),
});
const groundedResponseSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z.object({
          parts: z.array(z.object({ text: z.string().optional() })),
        }),
        groundingMetadata: z
          .object({
            groundingChunks: z
              .array(
                z.object({
                  web: z
                    .object({ uri: z.url(), title: z.string().optional() })
                    .optional(),
                }),
              )
              .optional(),
          })
          .optional(),
      }),
    )
    .min(1),
});
export function parseGroundedJson(text: string): unknown {
  const trimmed = text.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed)?.[1];
  const candidate = (fenced ?? trimmed).trim();
  try {
    return JSON.parse(candidate);
  } catch {
    const objectStart = candidate.indexOf("{");
    const objectEnd = candidate.lastIndexOf("}");
    const arrayStart = candidate.indexOf("[");
    const arrayEnd = candidate.lastIndexOf("]");
    const start =
      objectStart < 0
        ? arrayStart
        : arrayStart < 0
          ? objectStart
          : Math.min(objectStart, arrayStart);
    const end = Math.max(objectEnd, arrayEnd);
    if (start < 0 || end <= start)
      throw new Error("Grounded Gemini response contains no JSON value");
    return JSON.parse(candidate.slice(start, end + 1));
  }
}
export class Gemini {
  constructor(private readonly http: Http) { }
  async generate<T>(
    model: string,
    key: string,
    prompt: string,
    schema: z.ZodType<T>,
  ): Promise<T> {
    const response = await this.http.json(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      responseSchema,
      {
        method: "POST",
        headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json" },
        }),
        timeout: 180000,
      },
    );
    const text =
      response.candidates[0]?.content.parts
        .map((part) => part.text ?? "")
        .join("") ?? "";
    const value: unknown = JSON.parse(text);
    return schema.parse(value);
  }
  async grounded<T>(
    model: string,
    key: string,
    prompt: string,
    schema: z.ZodType<T>,
  ): Promise<{ value: T; sources: ResearchPacket["sources"] }> {
    const response = await this.http.json(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      groundedResponseSchema,
      {
        method: "POST",
        headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `${prompt}\nReturn only the requested valid JSON object. Do not use Markdown fences or explanatory text.`,
                },
              ],
            },
          ],
          tools: [{ google_search: {} }],
        }),
        timeout: 180000,
      },
    );
    const candidate = response.candidates[0];
    const text =
      candidate?.content.parts.map((part) => part.text ?? "").join("") ?? "";
    const input = parseGroundedJson(text);
    const seen = new Set<string>();
    const sources = (candidate?.groundingMetadata?.groundingChunks ?? [])
      .flatMap((chunk) => (chunk.web ? [chunk.web] : []))
      .filter((source) => {
        if (seen.has(source.uri)) return false;
        seen.add(source.uri);
        return true;
      })
      .map((source) => ({
        url: source.uri,
        title: source.title?.trim() || new URL(source.uri).hostname,
      }));
    return { value: schema.parse(input), sources };
  }
  async vision<T>(
    model: string,
    key: string,
    prompt: string,
    imagePath: string,
    mimeType: "image/jpeg" | "image/png",
    schema: z.ZodType<T>,
  ): Promise<T> {
    const response = await this.http.json(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      responseSchema,
      {
        method: "POST",
        headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                { text: prompt },
                {
                  inline_data: {
                    mime_type: mimeType,
                    data: (await readFile(imagePath)).toString("base64"),
                  },
                },
              ],
            },
          ],
          generationConfig: { responseMimeType: "application/json" },
        }),
        timeout: 180000,
      },
    );
    const text =
      response.candidates[0]?.content.parts
        .map((part) => part.text ?? "")
        .join("") ?? "";
    const input: unknown = JSON.parse(text);
    return schema.parse(input);
  }
}
export function safeIdentifier(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
const identifierSchema = z
  .string()
  .transform(safeIdentifier)
  .pipe(
    z
      .string()
      .min(1)
      .regex(/^[a-zA-Z0-9-]+$/),
  );
export function normalizeGeneratedPlan(value: unknown): unknown {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  const plan = structuredClone(value) as Record<string, unknown>;
  if (typeof plan.type === "string") {
    const t = plan.type.toLowerCase();
    if (t.includes("comparison")) plan.type = "comparison";
    else if (t.includes("interview")) plan.type = "interview";
    else if (t.includes("scenario")) plan.type = "scenario";
    else plan.type = "question";
  }
  if (typeof plan.narration === "string") {
    plan.narration = plan.narration
      .replace(/\*+/g, "")
      .replace(/\[[^\]]+\]/g, "")
      .replace(/(?:^|\n)\s*(?:hook|gap|value|loop)\s*:\s*/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
  }
  if (!plan.copies || typeof plan.copies !== "object" || Array.isArray(plan.copies))
    plan.copies = {};
  if (plan.copies && typeof plan.copies === "object" && !Array.isArray(plan.copies)) {
    const copies = plan.copies as Record<string, unknown>;
    const seed = Object.values(copies).find(
      (copy) => copy && typeof copy === "object" && !Array.isArray(copy),
    ) as Record<string, unknown> | undefined;
    for (const platform of platforms) {
      const current = copies[platform];
      if (current && typeof current === "object" && !Array.isArray(current)) continue;
      copies[platform] = {
        title:
          typeof seed?.title === "string"
            ? seed.title.slice(0, 100)
            : typeof plan.title === "string"
              ? plan.title.slice(0, 100)
              : "Technical explainer",
        description:
          typeof current === "string"
            ? current.slice(0, 2000)
            : typeof seed?.description === "string"
              ? seed.description.slice(0, 2000)
              : typeof plan.narration === "string"
                ? plan.narration.slice(0, 2000)
                : "A concise technical explainer.",
      };
    }
  }
  if (Array.isArray(plan.beats)) {
    plan.beats = plan.beats.map((beat, index) => {
      if (typeof beat === "string") {
        return {
          id: `beat-${index + 1}`,
          text: beat,
          purpose: `Causal step ${index + 1}`,
        };
      }
      if (beat && typeof beat === "object" && !Array.isArray(beat)) {
        const b = beat as Record<string, unknown>;
        return {
          id:
            typeof b.id === "string" && b.id.trim()
              ? safeIdentifier(b.id)
              : `beat-${index + 1}`,
          text:
            typeof b.text === "string" && b.text.trim()
              ? b.text
                  .replace(/\*+/g, "")
                  .replace(/\[[^\]]+\]/g, "")
                  .replace(/(?:^|\n)\s*(?:hook|gap|value|loop)\s*:\s*/gi, " ")
                  .replace(/\s+/g, " ")
                  .trim()
              : typeof b.purpose === "string" && b.purpose.trim()
                ? b.purpose.trim()
                : `Step ${index + 1}`,
          purpose:
            typeof b.purpose === "string" && b.purpose.trim()
              ? (b.purpose.trim().length >= 5
                ? b.purpose.trim()
                : `Show ${b.purpose.trim()}`)
              : `Causal step ${index + 1}`,
        };
      }
      return beat;
    });

    if (
      typeof plan.narration === "string" &&
      plan.narration.trim() &&
      normalize(
        (plan.beats as Array<{ text?: string }>)
          .map((b) => b?.text ?? "")
          .join(" "),
      ) !== normalize(plan.narration)
    ) {
      const sentences =
        plan.narration.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) || [
          plan.narration,
        ];
      const existingBeats = plan.beats as Array<Record<string, unknown>>;
      const count = Math.min(
        8,
        Math.max(3, Math.min(sentences.length, existingBeats.length)),
      );
      const perBeat = Math.ceil(sentences.length / count);
      plan.beats = Array.from({ length: count }, (_, i) => {
        const slice = sentences
          .slice(i * perBeat, (i + 1) * perBeat)
          .join("")
          .trim();
        const existing = existingBeats[i];
        const purpose =
          existing &&
            typeof existing.purpose === "string" &&
            existing.purpose.length >= 5
            ? existing.purpose
            : `Advance step ${i + 1}`;
        return {
          id: `beat-${i + 1}`,
          text: slice || sentences[sentences.length - 1]?.trim() || "Step",
          purpose,
        };
      }).filter((b) => b.text.length > 0);
    }
  }
  if (!Array.isArray(plan.beats) || plan.beats.length <= 8) return plan;
  const beats = plan.beats as unknown[];
  const retained = beats.slice(0, 7);
  const overflow = beats.slice(7);
  if (
    overflow.some(
      (beat) => !beat || typeof beat !== "object" || Array.isArray(beat),
    )
  )
    return plan;
  const first = overflow[0] as Record<string, unknown>;
  const texts = overflow.map((beat) => (beat as Record<string, unknown>).text);
  const purposes = overflow.map(
    (beat) => (beat as Record<string, unknown>).purpose,
  );
  if (
    texts.some((text) => typeof text !== "string") ||
    purposes.some((purpose) => typeof purpose !== "string")
  )
    return plan;
  retained.push({
    ...first,
    id: "beat-8",
    text: texts.join(" "),
    purpose: (purposes as string[]).join("; ").slice(0, 240),
  });
  return { ...plan, beats: retained };
}
const rawPlanSchema = z.object({
  type: z.enum(contentTypes),
  title: z.string().min(1).max(100),
  narration: z.string().min(1),
  copies: z.object(
    Object.fromEntries(
      platforms.map((platform) => [
        platform,
        z.object({
          title: z.string().min(1).max(100),
          description: z.string().min(1).max(2000),
        }),
      ]),
    ) as Record<
      (typeof platforms)[number],
      z.ZodObject<{
        title: z.ZodString;
        description: z.ZodString;
      }>
    >,
  ),
  beats: z
    .array(
      z.object({
        id: identifierSchema,
        text: z.string().min(1),
        purpose: z.string().min(5).max(240),
      }),
    )
    .min(3)
    .max(8),
});
const planSchema = z.preprocess(normalizeGeneratedPlan, rawPlanSchema);
const explanationQualitySchema = z.object({
  clarity: z.number().int().min(0).max(100),
  accuracy: z.number().int().min(0).max(100),
  exampleUsefulness: z.number().int().min(0).max(100),
  authenticity: z.number().int().min(0).max(100),
  issues: z
    .array(
      z
        .string()
        .trim()
        .min(1)
        .transform((issue) => issue.slice(0, 240)),
    )
    .max(5),
});
type ExplanationQuality = z.infer<typeof explanationQualitySchema>;

export function requireExplanationQuality(quality: ExplanationQuality): number {
  const checks: [string, number][] = [
    ["clarity", quality.clarity],
    ["accuracy", quality.accuracy],
    ["example usefulness", quality.exampleUsefulness],
    ["authenticity", quality.authenticity],
  ];
  const failed = checks.filter(([, score]) => score < 80);
  if (failed.length)
    throw new Error(
      `Content quality failed: ${failed.map(([name, score]) => `${name} ${score}/100`).join(", ")}${quality.issues.length ? ` — ${quality.issues.join("; ")}` : ""}`,
    );
  return Math.round(
    checks.reduce((total, [, score]) => total + score, 0) / checks.length,
  );
}
export function normalize(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
export function gradeContent(
  plan: Omit<ContentPlan, "grade" | "research">,
  task: Task,
): number {
  const words = plan.narration.split(/\s+/).filter(Boolean).length;
  if (words < 80 || words > 180)
    throw new Error(
      `Narration word count ${words} cannot reasonably fit the selected sixty-second target`,
    );
  const estimatedSpokenDuration = words / 2.5;
  if (estimatedSpokenDuration < 32 || estimatedSpokenDuration > 72)
    throw new Error(
      `Estimated spoken duration ${estimatedSpokenDuration.toFixed(1)}s derived from word count must stay within 32 to 72 seconds`,
    );
  let score = 100;
  if (words < 105 || words > 155) score -= 20;
  if (
    /^(hey guys|welcome|today we will)/i.test(plan.narration.trim()) ||
    /follow for more|let me know/i.test(plan.narration)
  )
    throw new Error("Generic introduction or engagement bait is prohibited");
  if (
    /\*|\[[^\]]+\]|(?:^|\n)\s*(?:hook|gap|value|loop)\s*:/i.test(plan.narration)
  )
    throw new Error("Stage directions or prompt labels are prohibited");
  if (
    /(unbelievable|mind-blowing|guaranteed 100%|secret hack)/i.test(
      plan.narration,
    )
  )
    throw new Error("Unsupported sensationalized claims are prohibited");
  if (new Set(plan.beats.map((beat) => beat.id)).size !== plan.beats.length)
    throw new Error("Duplicate explanation beat IDs");
  if (
    normalize(plan.beats.map((beat) => beat.text).join(" ")) !==
    normalize(plan.narration)
  )
    throw new Error(
      "Explanation beats must partition the exact narration in order",
    );
  if (task.narration && plan.narration.trim() !== task.narration.trim())
    throw new Error("Supplied narration must not be rewritten");
  if (task.type && plan.type !== task.type)
    throw new Error(
      `Content type must preserve the Sheet override ${task.type}`,
    );
  if (score < 80)
    throw new Error(`Content quality grade ${score}/100 is below 80`);
  return score;
}
export function createContent(groq: StructuredGenerator) {
  return (task: Task, research: ResearchPacket) =>
    twice(async (_attempt, error) => {
      const plan = await groq.generate(
        `Prepare an English technical educational reel about ${JSON.stringify(task.idea)}. Context: ${JSON.stringify(task.description)}. Audience: ${JSON.stringify(task.audience || "people learning practical software engineering")}. Research: ${JSON.stringify(research)}.
${task.narration ? `Use exactly this supplied narration without rewriting it: ${JSON.stringify(task.narration)}` : "Write a single continuous spoken narration of 110 to 135 words (strictly under 140 words). Let the explanation end naturally; do not pad or rush it to hit an exact duration."}
${task.type ? `The Sheet explicitly sets type=${task.type}; preserve it.` : `Classify type as one of ${contentTypes.join(", ")}.`} Follow the matching structure: question = problem, naive understanding, failure, correct model; comparison = shared purpose, essential difference, concrete example, practical choice; interview = exact prompt, reasoning, scalable answer, tradeoff; scenario = initial state, triggering event, consequence, resolution.
Keep simple natural Indian English and explain like a knowledgeable friend. Spell acronyms out on first use. Open with the exact confusion or problem. Carry one concrete example through the explanation. Shape the explanation so each beat creates a visible change in the same technical world: establish the initial state, show the causal action, reveal the consequence, and land on the useful mental model. Avoid beats that merely repeat or rename the same idea. No greeting, dramatic social hook, outro, engagement bait, stage direction, markdown, heading, fake personal experience, or unsupported factual claim.
Output JSON {type,title,narration,beats:[{id,text,purpose}],copies:{youtube:{title,description},instagram:{title,description},facebook:{title,description}}}. Beat IDs must use only letters, numbers and hyphens, for example beat-1. Use 3–8 beats whose text partitions EXACTLY the narration in order. Each purpose names the causal state change a viewer should see, using a concrete verb such as enter, split, wait, reject, persist, expire or recover. Write distinct platform descriptions but preserve the same factual meaning. ${error ? `Previous validation failed; fix it: ${error}` : ""}`,
        planSchema,
      );
      const structuralGrade = gradeContent(plan, task);
      const quality = await groq.generate(
        `Audit this short technical explanation without rewriting it. Topic: ${JSON.stringify(task.idea)}. Trusted context and evidence: ${JSON.stringify(research)}. Plan: ${JSON.stringify(plan)}.
Return JSON {clarity,accuracy,exampleUsefulness,authenticity,issues}. Score each dimension 0–100. Accuracy means definitions and causal claims agree with established technical meaning and the trusted context. Example usefulness means the example visibly demonstrates the mechanism rather than decorating it. Authenticity means direct, specific, conversational language without hype, generic filler, fake personal experience or engagement bait. Clarity includes a comprehensible opening, logical progression and memorable payoff. List concrete issues only. Be strict; formatting validity alone is not quality.`,
        explanationQualitySchema,
      );
      const explanationGrade = requireExplanationQuality(quality);
      return {
        ...plan,
        research,
        grade: Math.min(structuralGrade, explanationGrade),
      };
    });
}
