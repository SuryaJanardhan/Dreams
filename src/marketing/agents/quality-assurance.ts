import { z } from "zod";
import type { MultiTierAIRouter } from "../ai/router.js";
import type { MarketingStore } from "../store/index.js";
import type { QualityReport } from "../types.js";

const qaEvaluationSchema = z.object({
  decision: z.enum(["APPROVED", "NEEDS_REVISION", "REJECTED"]),
  explanation: z.string(),
  scores: z.object({
    scriptQuality: z.number().min(0).max(100),
    factualAccuracy: z.number().min(0).max(100),
    audioQuality: z.number().min(0).max(100),
    videoIntegrity: z.number().min(0).max(100),
    brandingConsistency: z.number().min(0).max(100),
    authenticity: z.number().min(0).max(100),
  }),
  flaggedIssues: z.array(z.string()),
});

export class QualityAssuranceAgent {
  constructor(
    private readonly router: MultiTierAIRouter,
    private readonly store: MarketingStore,
  ) {}

  async evaluateContent(contentId: string): Promise<QualityReport> {
    const brand = this.store.getBrand();
    const idea = this.store.getIdeas().find((i) => i.id === contentId);
    const script = this.store.getScript(contentId);

    const prompt = `You are the Lead Quality Assurance Agent for "${brand.name}".
Brand standards:
- Audience: ${brand.targetAudience}
- Tone: ${brand.toneOfVoice.join(", ")}
- Topics/Style to avoid: ${brand.topicsToAvoid.join(", ")}
- Rules: Zero clickbait, zero superficial crypto/hype talk, clear factual explanation.

Content Idea:
${JSON.stringify(idea || {})}

Script Under Review:
${JSON.stringify(script || {})}

Audit the content thoroughly:
1. Script quality and structure.
2. Factual technical accuracy (does it convey correct system design semantics?).
3. Branding consistency and natural conversational flow.
4. Authenticity: Flag any artificial clichés, forced engagement bait, or robotic expressions.

Decision Criteria:
- APPROVED: High technical quality, natural flow, zero policy/branding violations.
- NEEDS_REVISION: Minor phrasing issues, needs tighter hook or clearer payoff.
- REJECTED: Inaccurate claims, generic spam aesthetic, or prohibited engagement bait.

Return JSON:
{
  "decision": "APPROVED" | "NEEDS_REVISION" | "REJECTED",
  "explanation": "string",
  "scores": {
    "scriptQuality": 90,
    "factualAccuracy": 95,
    "audioQuality": 88,
    "videoIntegrity": 90,
    "brandingConsistency": 92,
    "authenticity": 94
  },
  "flaggedIssues": ["string"]
}`;

    const output = await this.router.generateStructured(prompt, qaEvaluationSchema);

    const report: QualityReport = {
      contentId,
      ...output,
      reviewedAt: new Date().toISOString(),
    };

    this.store.logActivity(
      "quality-assurance",
      `QA Decision: ${report.decision}`,
      `${report.explanation.slice(0, 100)}... Score: ${Math.round(
        Object.values(report.scores).reduce((a, b) => a + b, 0) / 6,
      )}/100`,
      report.decision === "APPROVED" ? "success" : report.decision === "NEEDS_REVISION" ? "warning" : "error",
    );

    return report;
  }
}
