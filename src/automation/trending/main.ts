import "dotenv/config";
import { appendFile } from "node:fs/promises";
import { CloudflareAI } from "../ai/cloudflare.js";
import { loadConfig } from "../operations/config.js";
import { Http } from "../operations/http.js";
import { Sheets } from "../sheets/index.js";
import {
  fetchGitHubTrendingRepos,
  fetchHackerNewsTrending,
  selectAndValidateTrendingTopic,
} from "./index.js";

async function writeOutput(row: number | null) {
  if (!process.env.GITHUB_OUTPUT) return;
  await appendFile(process.env.GITHUB_OUTPUT, `row=${row ?? ""}\n`);
}

export async function runTrendingSeed() {
  const config = loadConfig();
  const signal = new AbortController();
  const http = new Http(() => signal.signal);
  const sheets = new Sheets(config, http);
  await sheets.prepare();

  const intake = await sheets.intake();
  if (intake.kind === "paused" || intake.kind === "interrupted") {
    console.log(`Skipping trending seed: sheet is ${intake.kind}`);
    await writeOutput(null);
    return;
  }

  const existing = await sheets.existingIdeas();
  const [gh, hn] = await Promise.allSettled([
    fetchGitHubTrendingRepos(http),
    fetchHackerNewsTrending(http),
  ]);
  const candidates = [
    ...(gh.status === "fulfilled" ? gh.value : []),
    ...(hn.status === "fulfilled" ? hn.value : []),
  ];
  if (candidates.length === 0) {
    console.warn("Trending seed found zero live candidates; falling back to Sheet queue.");
    await writeOutput(null);
    return;
  }

  const ai = new CloudflareAI(
    {
      accountId: config.CLOUDFLARE_ACCOUNT_ID,
      apiToken: config.CLOUDFLARE_API_TOKEN,
      model: config.CLOUDFLARE_MODEL,
      visionModel: config.CLOUDFLARE_VISION_MODEL,
      accounts: config.CLOUDFLARE_ACCOUNTS,
    },
    http,
  );
  const validated = await selectAndValidateTrendingTopic(candidates, existing, ai);
  const row = await sheets.appendTaskRow(validated);
  console.log(
    JSON.stringify({
      seededRow: row,
      idea: validated.idea,
      sourceUrls: validated.sourceUrls,
      validationReason: validated.validationReason,
    }),
  );
  await writeOutput(row);
}

if (require.main === module) {
  void runTrendingSeed().catch(async (err) => {
    console.warn(`Trending seed skipped (falling back to Sheet): ${err instanceof Error ? err.message : String(err)}`);
    await writeOutput(null).catch(() => {});
  });
}
