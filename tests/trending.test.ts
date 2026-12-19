import { test } from "node:test";
import assert from "node:assert/strict";
import type { StructuredGenerator } from "../src/automation/ai/index.js";
import {
  filterTrendingCandidates,
  isDuplicateIdea,
  selectAndValidateTrendingTopic,
  type TrendingCandidate,
} from "../src/automation/trending/index.js";

test("filterTrendingCandidates drops trivial, beginner, and duplicate topics", () => {
  const candidates: TrendingCandidate[] = [
    {
      source: "github",
      title: "awesome-ai-agents",
      summary: "Curated list of AI resources",
      url: "https://github.com/example/awesome-ai-agents",
      score: 9000,
    },
    {
      source: "github",
      title: "Redis Cache Stampede Guide",
      summary: "Tutorial for beginners",
      url: "https://github.com/example/cache-guide",
      score: 5000,
    },
    {
      source: "github",
      title: "vercel/workflow-engine",
      summary: "Durable resumable execution runtime for TypeScript",
      url: "https://github.com/vercel/workflow-engine",
      score: 4200,
    },
  ];

  const filtered = filterTrendingCandidates(candidates, ["Cache stampede and request coalescing"]);
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0]?.title, "vercel/workflow-engine");
});

test("isDuplicateIdea catches overlapping topic wording", () => {
  assert.equal(
    isDuplicateIdea("How Kafka partition ordering works", ["Kafka partition ordering interview question"]),
    true,
  );
  assert.equal(
    isDuplicateIdea("How DuckLake stores lakehouse metadata in SQL", ["Kafka partition ordering interview question"]),
    false,
  );
});

test("selectAndValidateTrendingTopic enforces grounded URL and substantive flag", async () => {
  const candidates: TrendingCandidate[] = [
    {
      source: "github",
      title: "duckdb/ducklake",
      summary: "Open lakehouse format storing catalog metadata in transactional SQL",
      url: "https://github.com/duckdb/ducklake",
      score: 6400,
    },
  ];
  const mockAi: StructuredGenerator = {
    generate: async () =>
      ({
        selectedUrl: "https://github.com/duckdb/ducklake",
        idea: "How DuckLake replaces complex Iceberg catalogs with SQL",
        description: "Explains transactional metadata tables, snapshot isolation, and zero-broker lakehouse commits.",
        audience: "Data and backend engineers",
        type: "comparison",
        validationReason: "Newly released DuckDB lakehouse format trending across GitHub and HN.",
        isSubstantiveNewTech: true,
      }) as never,
    vision: async () => {
      throw new Error("unused");
    },
  };

  const result = await selectAndValidateTrendingTopic(candidates, [], mockAi);
  assert.equal(result.sourceUrls[0], "https://github.com/duckdb/ducklake");
  assert.equal(result.type, "comparison");
});
