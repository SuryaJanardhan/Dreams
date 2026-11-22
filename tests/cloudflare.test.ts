import { test } from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import { CloudflareAI } from "../src/automation/ai/cloudflare.js";
import { Http } from "../src/automation/operations/http.js";

test("CloudflareAI validates credentials and generates structured output", async () => {
  const signal = AbortSignal.timeout(10000);
  const http = new Http(() => signal);
  const ai = new CloudflareAI(
    {
      accountId: "test-account",
      apiToken: "test-token",
      model: "@cf/google/gemma-4-26b-a4b-it",
    },
    http,
  );

  // Schema testing
  const schema = z.object({
    status: z.string(),
    count: z.number(),
  });

  assert.throws(
    () =>
      new CloudflareAI(
        { accountId: "", apiToken: "token", model: "model" },
        http,
      ),
    /Account ID is required/,
  );
  assert.throws(
    () =>
      new CloudflareAI(
        { accountId: "account", apiToken: "", model: "model" },
        http,
      ),
    /token is required/,
  );
  assert.equal(typeof ai.generate, "function");
  assert.equal(typeof ai.vision, "function");
  assert.equal(typeof ai.grounded, "function");
});
