import { z } from "zod";
import { resolve } from "node:path";
import { existsSync, readFileSync } from "node:fs";
const serviceAccount = z.object({
  client_email: z.email(),
  private_key: z.string().min(1),
  project_id: z.string().optional(),
});
const environment = z.object({
  GOOGLE_SHEET_ID: z.string().min(1),
  GOOGLE_CREDENTIALS: z.string().min(1),
  GEMINI_API_KEY: z.string().default(""),
  GROQ_API_KEYS: z
    .string()
    .default("")
    .transform((value) =>
      value
        .split(",")
        .map((key) => key.trim())
        .filter(Boolean),
    )
    .pipe(z.array(z.string().min(10)).min(0).max(4)),
  GROQ_MODEL: z.string().default("qwen/qwen3.8-27b"),
  CLOUDFLARE_API_TOKEN: z.string().default(""),
  CLOUDFLARE_ACCOUNT_ID: z.string().default("f9b0028ca0fabb23ddc0f9d79933af3b"),
  CLOUDFLARE_MODEL: z.string().default("@cf/google/gemma-4-26b-a4b-it"),
  CLOUDFLARE_VISION_MODEL: z.string().default("@cf/google/gemma-4-26b-a4b-it"),
  CLOUDFLARE_ACCOUNTS: z
    .string()
    .default("")
    .transform((value) =>
      value
        .split(",")
        .map((pair) => pair.trim())
        .filter(Boolean)
        .map((pair) => {
          const [accountId = "", apiToken = ""] = pair.split(":");
          return { accountId: accountId.trim(), apiToken: apiToken.trim() };
        })
        .filter((item) => item.accountId && item.apiToken),
    ),
  ASSEMBLYAI_API_KEY: z.string().min(1),
  SUPABASE_URL: z.url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  SUPABASE_BUCKET: z
    .string()
    .regex(/^[\w-]+$/)
    .default("videos"),
  GOOGLE_CLIENT_ID: z.string().min(1),
  GOOGLE_CLIENT_SECRET: z.string().min(1),
  YOUTUBE_REFRESH_TOKEN: z.string().min(1),
  INSTAGRAM_ACCOUNT_ID: z.string().regex(/^\d+$/),
  INSTAGRAM_ACCESS_TOKEN: z.string().min(1),
  FACEBOOK_PAGE_ID: z.string().regex(/^\d+$/),
  FACEBOOK_ACCESS_TOKEN: z.string().min(1),
  EMAIL_USER: z.email(),
  EMAIL_APP_PASSWORD: z.string().min(1),
  NOTIFICATION_EMAIL: z.email(),
  VOICEBOX_REFERENCE_TEXT: z.string().trim().min(1),
  VOICEBOX_MODEL_SIZE: z.enum(["1.7B", "0.6B"]).default("1.7B"),
  PYTHON_EXECUTABLE: z.string().default("python"),
  TTS_VOICE: z.string().default("en-US-AndrewMultilingualNeural"),
  TTS_RATE: z.string().default("+4%"),
  TTS_PITCH: z.string().default("+0Hz"),
  SHEET_TAB: z.string().default("Sheet1"),
  GRAPH_API_VERSION: z
    .string()
    .regex(/^v\d+\.\d+$/)
    .default("v23.0"),
  GEMINI_SCRIPT_MODEL: z.string().default("gemini-2.5-flash-lite"),
  AUTOMATION_BUDGET_MINUTES: z.coerce
    .number()
    .int()
    .min(20)
    .max(340)
    .default(120),
  APPROVAL_TTL_HOURS: z.coerce.number().int().min(24).max(168).default(72),
});
export type Config = z.infer<typeof environment> & {
  credentials: z.infer<typeof serviceAccount>;
  root: string;
  secrets: string[];
};
export function loadConfig(
  env: NodeJS.ProcessEnv = process.env,
  root = process.cwd(),
): Config {
  const localFixture = env.LOCAL_FIXTURE_MODE === "true";
  const transcriptPath = resolve(root, "assets/Base-audio.txt");
  const transcript =
    env.VOICEBOX_REFERENCE_TEXT ||
    (existsSync(transcriptPath)
      ? readFileSync(transcriptPath, "utf8").trim()
      : undefined);
  const parsed = environment.safeParse({
    ...env,
    ...(localFixture
      ? {
          GOOGLE_SHEET_ID: "local-fixture",
          GOOGLE_CREDENTIALS: JSON.stringify({
            client_email: "local@example.invalid",
            private_key: "local-fixture-key",
          }),
          GROQ_API_KEYS: env.GROQ_API_KEYS || "local-fallback-key",
          INSTAGRAM_ACCOUNT_ID: "0",
          INSTAGRAM_ACCESS_TOKEN: "local-fixture",
          FACEBOOK_PAGE_ID: "0",
          FACEBOOK_ACCESS_TOKEN: "local-fixture",
          NOTIFICATION_EMAIL: env.NOTIFICATION_EMAIL || env.EMAIL_USER,
        }
      : {}),
    VOICEBOX_REFERENCE_TEXT: transcript,
  });
  if (!parsed.success)
    throw new Error(
      `Invalid configuration: ${parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")}`,
    );
  let credentials: z.infer<typeof serviceAccount>;
  try {
    const input: unknown = JSON.parse(parsed.data.GOOGLE_CREDENTIALS);
    credentials = serviceAccount.parse(input);
  } catch {
    throw new Error(
      "GOOGLE_CREDENTIALS must be raw JSON service-account credentials, not base64",
    );
  }
  const keys = [
    "GEMINI_API_KEY",
    "CLOUDFLARE_API_TOKEN",
    "ASSEMBLYAI_API_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "GOOGLE_CLIENT_SECRET",
    "YOUTUBE_REFRESH_TOKEN",
    "INSTAGRAM_ACCESS_TOKEN",
    "FACEBOOK_ACCESS_TOKEN",
    "EMAIL_APP_PASSWORD",
  ] as const;
  return {
    ...parsed.data,
    credentials,
    root: resolve(root),
    secrets: [
      ...keys.map((key) => parsed.data[key]),
      ...(parsed.data.GEMINI_API_KEY ? [parsed.data.GEMINI_API_KEY] : []),
      ...parsed.data.GROQ_API_KEYS,
      credentials.private_key,
    ],
  };
}
export function redact(
  text: string,
  secrets: readonly string[],
  limit = 4000,
): string {
  return secrets
    .reduce(
      (result, secret) =>
        secret ? result.split(secret).join("[redacted]") : result,
      text,
    )
    .slice(0, limit);
}

/** Control-plane validation does not require voice/render/publishing credentials. */
export function loadSheetsConfig(env: NodeJS.ProcessEnv = process.env) {
  const minimal = z
    .object({
      GOOGLE_SHEET_ID: z.string().min(1),
      GOOGLE_CREDENTIALS: z.string().min(1),
      SHEET_TAB: z.string().default("Sheet1"),
    })
    .safeParse(env);
  if (!minimal.success)
    throw new Error("Sheets control credentials or Sheet ID missing");
  try {
    const value: unknown = JSON.parse(minimal.data.GOOGLE_CREDENTIALS);
    return { ...minimal.data, credentials: serviceAccount.parse(value) };
  } catch {
    throw new Error(
      "Sheets control credentials must be raw service-account JSON",
    );
  }
}
