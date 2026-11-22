import { z } from "zod";
import type { ResearchPacket, Task } from "../domain.js";
import { twice } from "../operations/http.js";
import type { ResearchGenerator } from "../ai/index.js";

const researchSchema = z.object({
  summary: z.preprocess((val) => {
    if (typeof val === "object" && val !== null) {
      return Object.values(val).map(String).join(" ");
    }
    return val;
  }, z.string().min(40).max(5000)),
});

function uniqueSources(
  sources: ResearchPacket["sources"],
): ResearchPacket["sources"] {
  const seen = new Set<string>();
  return sources.filter((source) => {
    const url = new URL(source.url).href;
    if (seen.has(url)) return false;
    seen.add(url);
    return true;
  });
}

export function createResearch(groq: ResearchGenerator) {
  return (task: Task): Promise<ResearchPacket> =>
    twice(async (attempt) => {
      try {
        const grounded = await groq.grounded(
          `Research the engineering topic ${JSON.stringify(task.idea)} for a short explanation. Context: ${JSON.stringify(task.description)}. User-provided source URLs: ${JSON.stringify(task.sourceUrls)}. Prefer official product documentation, specifications, standards, and primary technical sources. Separate stable fundamentals from version-sensitive claims. Return JSON {summary}. Keep the summary factual and useful for a script writer; do not write the reel script.`,
          researchSchema,
        );
        const provided = task.sourceUrls.map((url) => ({
          url,
          title: new URL(url).hostname,
        }));
        const sources = uniqueSources([...provided, ...grounded.sources]);
        return {
          mode: sources.length ? "primary-evidence" : "provider-best-effort",
          summary: grounded.value.summary,
          sources,
        };
      } catch (error) {
        if (attempt === 0) throw error;
        const fallback = await groq.generate(
          `Give the best technically accurate background for ${JSON.stringify(task.idea)} using stable engineering knowledge. Context: ${JSON.stringify(task.description)}. Return JSON {summary}. Clearly avoid invented versions, measurements, quotations, or source claims.`,
          researchSchema,
        );
        return {
          mode: "provider-best-effort",
          summary: fallback.summary,
          sources: task.sourceUrls.map((url) => ({
            url,
            title: new URL(url).hostname,
          })),
        };
      }
    });
}
