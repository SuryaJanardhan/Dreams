import { z } from "zod";

export interface ProviderConfig {
  cloudflare?: {
    apiToken: string;
    accountId: string;
    model: string;
  };
  gemini?: {
    apiKey: string;
    model: string;
  };
  groq?: {
    apiKeys: string[];
    model: string;
  };
}

export class MultiTierAIRouter {
  private readonly config: ProviderConfig;

  constructor(customConfig?: Partial<ProviderConfig>) {
    this.config = {
      cloudflare: {
        apiToken: process.env.CLOUDFLARE_API_TOKEN || "",
        accountId: process.env.CLOUDFLARE_ACCOUNT_ID || "f9b0028ca0fabb23ddc0f9d79933af3b",
        model: process.env.CLOUDFLARE_MODEL || "@cf/google/gemma-4-26b-a4b-it",
      },
      gemini: {
        apiKey: process.env.GEMINI_API_KEY_FOR_VISUALS || process.env.GEMINI_API_KEY || "",
        model: process.env.GEMINI_VISUAL_MODEL || "gemini-2.5-flash",
      },
      groq: {
        apiKeys: (process.env.GROQ_API_KEYS || "").split(",").map((k) => k.trim()).filter(Boolean),
        model: process.env.GROQ_MODEL || "qwen/qwen3.8-27b",
      },
      ...customConfig,
    };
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

  private async callCloudflare(prompt: string): Promise<string> {
    const cf = this.config.cloudflare;
    if (!cf || !cf.apiToken || !cf.accountId) {
      throw new Error("Cloudflare AI configuration incomplete");
    }
    const url = `https://api.cloudflare.com/client/v4/accounts/${cf.accountId}/ai/run/${cf.model}`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cf.apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messages: [
          {
            role: "system",
            content: "You are a senior marketing AI system. Output strict valid JSON matching the requested format. Do not include markdown codeblocks or commentary.",
          },
          { role: "user", content: prompt },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Cloudflare error ${res.status}: ${errText}`);
    }

    const data = await res.json();
    if (!data.success && data.errors?.length) {
      throw new Error(`Cloudflare rejected: ${data.errors.map((e: { message: string }) => e.message).join("; ")}`);
    }

    const text = data.result?.choices?.[0]?.message?.content || data.result?.response;
    if (!text) throw new Error("Cloudflare returned empty result");
    return text;
  }

  private async callGemini(prompt: string): Promise<string> {
    const gem = this.config.gemini;
    if (!gem || !gem.apiKey) {
      throw new Error("Gemini API key missing");
    }
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${gem.model}:generateContent?key=${gem.apiKey}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json" },
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Gemini error ${res.status}: ${errText}`);
    }

    const data = await res.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error("Gemini returned empty text");
    return text;
  }

  private async callGroq(prompt: string): Promise<string> {
    const groq = this.config.groq;
    if (!groq || !groq.apiKeys.length) {
      throw new Error("Groq API keys missing");
    }
    const key = groq.apiKeys[0];
    const url = "https://api.groq.com/openai/v1/chat/completions";
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: groq.model,
        messages: [
          { role: "system", content: "Output valid JSON only." },
          { role: "user", content: prompt },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Groq error ${res.status}: ${errText}`);
    }

    const data = await res.json();
    const text = data.choices?.[0]?.message?.content;
    if (!text) throw new Error("Groq returned empty text");
    return text;
  }

  async generateStructured<T>(prompt: string, schema: z.ZodType<T>): Promise<T> {
    const errors: string[] = [];

    // Attempt 1: Cloudflare Workers AI
    try {
      const raw = await this.callCloudflare(prompt);
      const parsed = JSON.parse(this.cleanJson(raw));
      return schema.parse(parsed);
    } catch (cfErr) {
      errors.push(`Cloudflare: ${cfErr instanceof Error ? cfErr.message : String(cfErr)}`);
    }

    // Attempt 2: Google Gemini Fallback
    try {
      const raw = await this.callGemini(prompt);
      const parsed = JSON.parse(this.cleanJson(raw));
      return schema.parse(parsed);
    } catch (gemErr) {
      errors.push(`Gemini: ${gemErr instanceof Error ? gemErr.message : String(gemErr)}`);
    }

    // Attempt 3: Groq Fallback
    try {
      const raw = await this.callGroq(prompt);
      const parsed = JSON.parse(this.cleanJson(raw));
      return schema.parse(parsed);
    } catch (groqErr) {
      errors.push(`Groq: ${groqErr instanceof Error ? groqErr.message : String(groqErr)}`);
    }

    throw new Error(`All AI providers failed: ${errors.join(" | ")}`);
  }
}
