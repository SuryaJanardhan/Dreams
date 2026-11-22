import { copyFile, mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { basename, extname, resolve } from "node:path";
import type { z } from "zod";
import type { ResearchPacket } from "../domain.js";
import type { ResearchGenerator, StructuredGenerator } from "./index.js";

/**
 * Local-only bridge for an external reasoning agent. It never runs in CI.
 * A failed provider call writes a prompt request and waits for a JSON response
 * produced by the supervising agent, then validates that response normally.
 */


async function callGeminiStructured(prompt: string, apiKey: string): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json" },
    }),
  });
  if (!response.ok) {
    throw new Error(`Gemini API error: ${response.status} ${response.statusText}`);
  }
  const data = await response.json();
  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) throw new Error("Gemini returned empty response");
  return rawText;
}

export class LocalFallbackGenerator implements StructuredGenerator, ResearchGenerator {
  constructor(
    private readonly primary: StructuredGenerator & ResearchGenerator,
    private readonly root: string,
    private readonly signal: () => AbortSignal,
  ) {}

  private async fallback<T>(kind: string, payload: Record<string, unknown>, schema: z.ZodType<T>): Promise<T> {
    const dir = process.env.LOCAL_OUTPUT_DIR || resolve(this.root, "output");
    const historyDir = resolve(dir, "fallback-history");
    await mkdir(dir, { recursive: true });
    await mkdir(historyDir, { recursive: true });

    let localImagePath: string | undefined;
    if (typeof payload.imagePath === "string" && existsSync(payload.imagePath)) {
      const ext = extname(payload.imagePath) || ".jpg";
      localImagePath = resolve(dir, `fallback-vision-input${ext}`);
      await copyFile(payload.imagePath, localImagePath).catch(() => {});
    }

    const requestBody = {
      kind,
      timestamp: new Date().toISOString(),
      schemaDescription: schema.description ?? "Structured JSON matching Zod schema",
      ...payload,
      ...(localImagePath ? { localCopiedImage: localImagePath } : {}),
    };

    const requestPath = resolve(dir, "ai-fallback-request.json");
    const responsePath = resolve(dir, "ai-fallback-response.json");
    await writeFile(requestPath, JSON.stringify(requestBody, null, 2), "utf8");

    for (;;) {
      this.signal().throwIfAborted();
      try {
        const raw = await readFile(responsePath, "utf8");
        const parsed = JSON.parse(raw);
        const value = schema.parse(parsed);

        const timestamp = Date.now();
        await writeFile(resolve(dir, "ai-fallback-consumed.json"), raw, "utf8");
        await writeFile(
          resolve(historyDir, `${timestamp}-${kind}-request.json`),
          JSON.stringify(requestBody, null, 2),
          "utf8",
        ).catch(() => {});
        await writeFile(
          resolve(historyDir, `${timestamp}-${kind}-response.json`),
          raw,
          "utf8",
        ).catch(() => {});

        await unlink(responsePath).catch(() => {});
        return value;
      } catch (error) {
        if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") {
          await new Promise((resolveWait) => setTimeout(resolveWait, 5000));
          continue;
        }
        if (error instanceof SyntaxError || error instanceof Error) {
          await new Promise((resolveWait) => setTimeout(resolveWait, 5000));
          continue;
        }
        throw error;
      }
    }
  }



  async generate<T>(prompt: string, schema: z.ZodType<T>, options?: { maxCompletionTokens?: number }): Promise<T> {
    try { return await this.primary.generate(prompt, schema, options); }
    catch (error) {
      const apiKey = process.env.GEMINI_API_KEY_FOR_VISUALS || process.env.GEMINI_API_KEY;
      if (apiKey) {
        try {
          const text = await callGeminiStructured(prompt, apiKey);
          const parsed = JSON.parse(text);
          return schema.parse(parsed);
        } catch (geminiError) {
          console.warn("[ai fallback] Gemini fallback failed:", geminiError);
        }
      }
      return this.fallback("generate", { prompt, error: String(error) }, schema);
    }
  }

  async vision<T>(prompt: string, imagePath: string, mimeType: "image/jpeg" | "image/png", schema: z.ZodType<T>): Promise<T> {
    try { return await this.primary.vision(prompt, imagePath, mimeType, schema); }
    catch (error) { return this.fallback("vision", { prompt, imagePath, mimeType, error: String(error) }, schema); }
  }

  async grounded<T>(prompt: string, schema: z.ZodType<T>): Promise<{ value: T; sources: ResearchPacket["sources"] }> {
    try { return await this.primary.grounded(prompt, schema); }
    catch (error) {
      const apiKey = process.env.GEMINI_API_KEY_FOR_VISUALS || process.env.GEMINI_API_KEY;
      if (apiKey) {
        try {
          const text = await callGeminiStructured(prompt, apiKey);
          const parsed = JSON.parse(text);
          return { value: schema.parse(parsed), sources: [] };
        } catch (geminiError) {
          console.warn("[ai fallback] Gemini grounded fallback failed:", geminiError);
        }
      }
      return { value: await this.fallback("grounded", { prompt, error: String(error) }, schema), sources: [] };
    }
  }
}
