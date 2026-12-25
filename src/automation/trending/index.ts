import { z } from "zod";
import type { StructuredGenerator } from "../ai/index.js";
import type { Http } from "../operations/http.js";

export interface TrendingCandidate {
  source: "github" | "hackernews";
  title: string;
  summary: string;
  url: string;
  score: number;
  language?: string;
  topics?: string[];
}

export interface ValidatedTrendingTopic {
  idea: string;
  description: string;
  audience: string;
  type: "question" | "comparison" | "scenario";
  sourceUrls: string[];
  validationReason: string;
}

const TRIVIAL_PATTERNS = [
  /\bawesome[- ]/i,
  /\bcheatsheet\b/i,
  /\broadmap\b/i,
  /\btutorial\b/i,
  /\binterview[- ]?prep\b/i,
  /\bhello[- ]?world\b/i,
  /\btodo[- ]?app\b/i,
  /\bportfolio\b/i,
  /\bbasic\s+(?:python|javascript|html|css|sql)\b/i,
  /\bfree[- ]?(?:courses?|books?|certs?)\b/i,
];

const STOP_WORDS = new Set([
  "how",
  "why",
  "what",
  "when",
  "where",
  "who",
  "the",
  "and",
  "for",
  "with",
  "from",
  "into",
  "that",
  "this",
  "works",
  "using",
  "explained",
  "interview",
  "question",
]);

function normalizeTokens(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim()
      .split(/\s+/)
      .filter((t) => t.length > 2 && !STOP_WORDS.has(t)),
  );
}

export function isDuplicateIdea(candidate: string, existingIdeas: readonly string[]): boolean {
  const cLower = candidate.trim().toLowerCase();
  const cTokens = normalizeTokens(candidate);
  for (const existing of existingIdeas) {
    const eLower = existing.trim().toLowerCase();
    if (!eLower) continue;
    if (cLower === eLower || cLower.includes(eLower) || eLower.includes(cLower)) {
      return true;
    }
    const eTokens = normalizeTokens(existing);
    if (cTokens.size > 0 && eTokens.size > 0) {
      let overlap = 0;
      for (const t of cTokens) {
        if (eTokens.has(t)) overlap++;
      }
      const ratio = overlap / Math.min(cTokens.size, eTokens.size);
      if (ratio >= 0.7) return true;
    }
  }
  return false;
}

export function filterTrendingCandidates(
  candidates: readonly TrendingCandidate[],
  existingIdeas: readonly string[],
): TrendingCandidate[] {
  const seenUrls = new Set<string>();
  const filtered: TrendingCandidate[] = [];
  for (const item of candidates) {
    if (!/^https:\/\//i.test(item.url)) continue;
    if (seenUrls.has(item.url)) continue;
    const combined = `${item.title} ${item.summary}`;
    if (TRIVIAL_PATTERNS.some((re) => re.test(combined))) continue;
    if (isDuplicateIdea(item.title, existingIdeas)) continue;
    seenUrls.add(item.url);
    filtered.push(item);
  }
  return filtered.sort((a, b) => b.score - a.score);
}

const githubSearchSchema = z.object({
  items: z.array(
    z.object({
      full_name: z.string(),
      html_url: z.string(),
      description: z.string().nullable(),
      stargazers_count: z.number(),
      language: z.string().nullable().optional(),
      topics: z.array(z.string()).optional(),
    }),
  ),
});

export async function fetchGitHubTrendingRepos(
  http: Http,
  now: Date = new Date(),
): Promise<TrendingCandidate[]> {
  const since = new Date(now.getTime() - 30 * 86400000).toISOString().slice(0, 10);
  const query = encodeURIComponent(`created:>${since} stars:>300`);
  const data = await http.json(
    `https://api.github.com/search/repositories?q=${query}&sort=stars&order=desc&per_page=12`,
    githubSearchSchema,
    {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "Dreams-Trend-Watcher",
      },
    },
  );
  return data.items.map((repo) => ({
    source: "github" as const,
    title: repo.full_name,
    summary: repo.description || "High-velocity new GitHub repository",
    url: repo.html_url,
    score: repo.stargazers_count,
    ...(repo.language ? { language: repo.language } : {}),
    ...(repo.topics?.length ? { topics: repo.topics.slice(0, 6) } : {}),
  }));
}

const hnSearchSchema = z.object({
  hits: z.array(
    z.object({
      title: z.string().nullable().optional(),
      url: z.string().nullable().optional(),
      points: z.number().nullable().optional(),
      num_comments: z.number().nullable().optional(),
    }),
  ),
});

export async function fetchHackerNewsTrending(http: Http): Promise<TrendingCandidate[]> {
  const data = await http.json(
    "https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=15",
    hnSearchSchema,
  );
  const out: TrendingCandidate[] = [];
  for (const hit of data.hits) {
    if (!hit.title || !hit.url || (hit.points ?? 0) < 60) continue;
    out.push({
      source: "hackernews",
      title: hit.title,
      summary: `Hacker News front page (${hit.points ?? 0} points, ${hit.num_comments ?? 0} comments)`,
      url: hit.url,
      score: (hit.points ?? 0) * 10,
    });
  }
  return out;
}

const aiSelectionSchema = z.object({
  selectedUrl: z.string().url(),
  idea: z.string().min(8).max(110),
  description: z.string().min(20).max(260),
  audience: z.string().min(5).max(120),
  type: z.enum(["question", "comparison", "scenario"]),
  validationReason: z.string().min(15).max(240),
  isSubstantiveNewTech: z.boolean(),
});

export async function selectAndValidateTrendingTopic(
  candidates: readonly TrendingCandidate[],
  existingIdeas: readonly string[],
  generator: StructuredGenerator,
): Promise<ValidatedTrendingTopic> {
  const pool = filterTrendingCandidates(candidates, existingIdeas).slice(0, 12);
  if (pool.length === 0) {
    throw new Error("No eligible non-duplicate trending tech candidates found");
  }

  const selection = await generator.generate(
    `Pick the SINGLE best new-to-market, high-buzz engineering topic from the live trending items below for a 60-second technical architecture reel.
Rules:
1. Must be a real new GitHub repo, framework, runtime, protocol, AI infrastructure tool, or major engineering release that developers and tech influencers are actively talking about right now.
2. NEVER pick basic/intro topics (HTML/CSS, simple CRUD, todo apps, curated lists, generic career advice, or non-technical news).
3. "idea" must be a sharp hook title (e.g. "How <Repo/Tool> works under the hood" or "Why everyone is talking about <Tech>").
4. "selectedUrl" MUST be an exact URL from the candidate list below.
5. Set "isSubstantiveNewTech" to true ONLY if the selected item has genuine architectural depth.

Candidates:
${JSON.stringify(pool)}

Return JSON:
{
  "selectedUrl": "exact url from candidates",
  "idea": "concise engaging reel title",
  "description": "architectural mechanism, tradeoff, and why it is trending",
  "audience": "Backend, AI, and systems engineers",
  "type": "question" | "comparison" | "scenario",
  "validationReason": "why this is trending and technically substantive",
  "isSubstantiveNewTech": true
}`,
    aiSelectionSchema,
  );

  if (!selection.isSubstantiveNewTech) {
    throw new Error(`Rejected candidate: ${selection.validationReason}`);
  }
  const matched = pool.find((c) => c.url === selection.selectedUrl);
  if (!matched) {
    throw new Error("AI selected a URL not present in live trending candidates");
  }
  if (isDuplicateIdea(selection.idea, existingIdeas)) {
    throw new Error(`Selected trending idea duplicates an existing Sheet row: ${selection.idea}`);
  }

  return {
    idea: selection.idea.trim(),
    description: selection.description.trim(),
    audience: selection.audience.trim(),
    type: selection.type,
    sourceUrls: [matched.url],
    validationReason: selection.validationReason.trim(),
  };
}

const aiMultiSelectionSchema = z.object({
  selections: z.array(aiSelectionSchema).min(1).max(5),
});

export async function selectTopTrendingTopics(
  candidates: readonly TrendingCandidate[],
  existingIdeas: readonly string[],
  generator: StructuredGenerator,
  count = 3,
): Promise<ValidatedTrendingTopic[]> {
  const pool = filterTrendingCandidates(candidates, existingIdeas).slice(0, 15);
  if (pool.length === 0) {
    throw new Error("No eligible non-duplicate trending tech candidates found");
  }

  const { selections } = await generator.generate(
    `Pick the TOP ${count} DISTINCT new-to-market, high-buzz engineering topics from the live trending items below for a 60-second technical architecture reel.
Rules:
1. Each must be a real new GitHub repo, framework, runtime, protocol, AI infrastructure tool, or major engineering release that developers and tech influencers are actively talking about right now.
2. NEVER pick basic/intro topics (HTML/CSS, simple CRUD, todo apps, curated lists, generic career advice, or non-technical news).
3. "idea" must be a sharp hook title (e.g. "How <Repo/Tool> works under the hood" or "Why everyone is talking about <Tech>").
4. "selectedUrl" MUST be an exact, unique URL from the candidate list below.
5. Set "isSubstantiveNewTech" to true ONLY if the selected item has genuine architectural depth.

Candidates:
${JSON.stringify(pool)}

Return JSON:
{
  "selections": [
    {
      "selectedUrl": "exact url from candidates",
      "idea": "concise engaging reel title",
      "description": "architectural mechanism, tradeoff, and why it is trending",
      "audience": "Backend, AI, and systems engineers",
      "type": "question" | "comparison" | "scenario",
      "validationReason": "why this is trending and technically substantive",
      "isSubstantiveNewTech": true
    }
  ]
}`,
    aiMultiSelectionSchema,
  );

  const seenUrls = new Set<string>();
  const results: ValidatedTrendingTopic[] = [];
  for (const selection of selections) {
    if (!selection.isSubstantiveNewTech) continue;
    const matched = pool.find((c) => c.url === selection.selectedUrl);
    if (!matched || seenUrls.has(matched.url)) continue;
    if (isDuplicateIdea(selection.idea, existingIdeas)) continue;
    seenUrls.add(matched.url);
    results.push({
      idea: selection.idea.trim(),
      description: selection.description.trim(),
      audience: selection.audience.trim(),
      type: selection.type,
      sourceUrls: [matched.url],
      validationReason: selection.validationReason.trim(),
    });
    if (results.length >= count) break;
  }

  if (results.length === 0) {
    throw new Error("No substantive non-duplicate trending topics passed validation");
  }
  return results;
}
