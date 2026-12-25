import "dotenv/config";
import { appendFile } from "node:fs/promises";
import { CloudflareAI } from "../ai/cloudflare.js";
import { loadConfig } from "../operations/config.js";
import { Http } from "../operations/http.js";
import { Sheets } from "../sheets/index.js";
import { createNotifier } from "../operations/email.js";
import {
  fetchGitHubTrendingRepos,
  fetchHackerNewsTrending,
  selectAndValidateTrendingTopic,
  selectTopTrendingTopics,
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
  if (process.env.TRENDING_PICKER_GATE === "true") {
    const topics = await selectTopTrendingTopics(candidates, existing, ai, 3);
    const baseReviewUrl =
      process.env.REVIEW_PAGE_URL ||
      "https://suryajanardhan.github.io/Dreams/review.html";
    const encoded = Buffer.from(JSON.stringify(topics), "utf8").toString("base64url");
    const reviewUrl = `${baseReviewUrl}#mode=topic-picker&topics=${encoded}`;
    const notifier = createNotifier(process.env, config.secrets);
    await notifier.topicPicker(topics, reviewUrl);
    console.log(
      JSON.stringify({
        pickerSent: true,
        count: topics.length,
        ideas: topics.map((t) => t.idea),
      }),
    );
    await writeOutput(null);
    return;
  }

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
