import { readFile } from "node:fs/promises";
import { z } from "zod";
import type { ResearchGenerator, StructuredGenerator } from "./index.js";
import type { ResearchPacket } from "../domain.js";
import { Http } from "../operations/http.js";

export interface CloudflareConfig {
  accountId: string;
  apiToken: string;
  model: string;
  visionModel?: string | undefined;
  accounts?: Array<{ accountId: string; apiToken: string }> | undefined;
}

const cloudflareResponseSchema = z.object({
  result: z
    .object({
      response: z.string().optional(),
      choices: z
        .array(
          z.object({
            message: z.object({
              content: z
                .string()
                .nullable()
                .transform((v) => v ?? "")
                .default(""),
            }),
            finish_reason: z.string().optional(),
          }),
        )
        .optional(),
    })
    .optional(),
  success: z.boolean(),
  errors: z
    .array(
      z.object({
        message: z.string(),
        code: z.number().optional(),
      }),
    )
    .default([]),
});

export class CloudflareAI implements StructuredGenerator, ResearchGenerator {
  private readonly pool: Array<{ accountId: string; apiToken: string }>;
  private poolIndex = 0;

  constructor(
    private readonly config: CloudflareConfig,
    private readonly http: Http,
  ) {
    if (!config.apiToken) throw new Error("Cloudflare API token is required");
    if (!config.accountId) throw new Error("Cloudflare Account ID is required");
    const extra = (config.accounts ?? []).filter(
      (a) => a.accountId && a.apiToken && (a.accountId !== config.accountId || a.apiToken !== config.apiToken),
    );
    this.pool = [{ accountId: config.accountId, apiToken: config.apiToken }, ...extra];
  }

  private runUrl(model: string, accountId: string) {
    return `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`;
  }

  private rotateOnRateLimit(error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    if (this.pool.length > 1 && /\b429\b/.test(msg)) {
      this.poolIndex = (this.poolIndex + 1) % this.pool.length;
      console.warn(`[cloudflare ai] rotating to account #${this.poolIndex + 1} after 429`);
    }
  }

  private cleanJson(text: string): string {
    const trimmed = text.trim();
    const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed)?.[1];
    const candidate = (fenced ?? trimmed).trim();
    try {
      JSON.parse(candidate);
      return candidate;
    } catch {
      const start = candidate.indexOf("{");
      const end = candidate.lastIndexOf("}");
      if (start >= 0 && end > start) {
        return candidate.slice(start, end + 1);
      }
      return candidate;
    }
  }

  async generate<T>(
    prompt: string,
    schema: z.ZodType<T>,
    options: { maxCompletionTokens?: number } = {},
  ): Promise<T> {
    let lastError: unknown;
    const totalAttempts = Math.max(3, this.pool.length + 1);
    for (let attempt = 0; attempt < totalAttempts; attempt++) {
      const cred = this.pool[this.poolIndex]!;
      try {
        const response = await this.http.json(
          this.runUrl(this.config.model, cred.accountId),
          cloudflareResponseSchema,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${cred.apiToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              messages: [
                {
                  role: "system",
                  content:
                    "You are a concise JSON generator. Output the final valid JSON directly without reasoning, thinking, or counting tokens. Do not include Markdown fences or commentary.",
                },
                { role: "user", content: prompt },
              ],
              response_format: { type: "json_object" },
              max_tokens: options.maxCompletionTokens ?? 16384,
            }),
            timeout: 180000,
          },
        );

        if (!response.success) {
          throw new Error(
            `Cloudflare AI error: ${response.errors.map((e) => e.message).join("; ")}`,
          );
        }

        const choice = response.result?.choices?.[0];
        const content =
          choice?.message.content ??
          response.result?.response ??
          "";
        if (!content.trim()) {
          throw new Error(
            `Cloudflare AI returned empty content (finish_reason: ${choice?.finish_reason ?? "unknown"})`,
          );
        }
        let parsed: unknown;
        try {
          parsed = JSON.parse(this.cleanJson(content));
        } catch (jsonErr) {
          console.error("[cloudflare ai] JSON parse failure. Raw preview:", content.slice(0, 300));
          throw jsonErr;
        }
        return schema.parse(parsed);
      } catch (error) {
        lastError = error;
        this.rotateOnRateLimit(error);
        console.warn(`[cloudflare ai] attempt ${attempt + 1} failed: ${error instanceof Error ? error.message : String(error)}`);
        if (attempt < totalAttempts - 1) {
          await new Promise((resolveWait) =>
            setTimeout(resolveWait, 3000 * (attempt + 1)),
          );
          continue;
        }
      }
    }
    throw lastError;
  }

  async vision<T>(
    prompt: string,
    imagePath: string,
    mimeType: "image/jpeg" | "image/png",
    schema: z.ZodType<T>,
  ): Promise<T> {
    const imageBase64 = (await readFile(imagePath)).toString("base64");
    let lastError: unknown;
    const totalAttempts = Math.max(3, this.pool.length + 1);
    for (let attempt = 0; attempt < totalAttempts; attempt++) {
      const cred = this.pool[this.poolIndex]!;
      try {
        const response = await this.http.json(
          this.runUrl(this.config.visionModel || this.config.model, cred.accountId),
          cloudflareResponseSchema,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${cred.apiToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              messages: [
                {
                  role: "system",
                  content:
                    "Inspect the attached image and return only one valid JSON object matching the requested structure.",
                },
                {
                  role: "user",
                  content: [
                    { type: "text", text: prompt },
                    {
                      type: "image_url",
                      image_url: {
                        url: `data:${mimeType};base64,${imageBase64}`,
                      },
                    },
                  ],
                },
              ],
              response_format: { type: "json_object" },
              max_tokens: 4096,
            }),
            timeout: 180000,
          },
        );

        if (!response.success) {
          throw new Error(
            `Cloudflare AI vision error: ${response.errors.map((e) => e.message).join("; ")}`,
          );
        }

        const content =
          response.result?.choices?.[0]?.message.content ??
          response.result?.response ??
          "";
        let parsed: unknown;
        try {
          parsed = JSON.parse(this.cleanJson(content));
        } catch (jsonErr) {
          console.error("[cloudflare ai] JSON parse failure. Raw preview:", content.slice(0, 300));
          throw jsonErr;
        }
        return schema.parse(parsed);
      } catch (error) {
        lastError = error;
        this.rotateOnRateLimit(error);
        console.warn(`[cloudflare ai] attempt ${attempt + 1} failed: ${error instanceof Error ? error.message : String(error)}`);
        if (attempt < totalAttempts - 1) {
          await new Promise((resolveWait) =>
            setTimeout(resolveWait, 3000 * (attempt + 1)),
          );
          continue;
        }
      }
    }
    throw lastError;
  }

  async grounded<T>(
    prompt: string,
    schema: z.ZodType<T>,
  ): Promise<{ value: T; sources: ResearchPacket["sources"] }> {
    return { value: await this.generate(prompt, schema), sources: [] };
  }
}
