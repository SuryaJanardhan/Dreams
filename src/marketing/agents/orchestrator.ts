import { MultiTierAIRouter } from "../ai/router.js";
import { MarketingStore } from "../store/index.js";
import { ChiefMarketingStrategist } from "./strategist.js";
import { TrendResearcher } from "./trend-researcher.js";
import { ContentIdeator } from "./ideator.js";
import { ScriptwritingAgent } from "./scriptwriter.js";
import { CreativeDirectorAgent } from "./creative-director.js";
import { SocialMediaManager } from "./social-manager.js";
import { AudienceIntelligenceAgent } from "./audience-intelligence.js";
import { PerformanceAnalystAgent } from "./performance-analyst.js";
import { GrowthExperimentAgent } from "./growth-experimenter.js";
import { QualityAssuranceAgent } from "./quality-assurance.js";
import type { ContentIdea, MultiLengthScript, PlatformCopy, QualityReport } from "../types.js";

export class MarketingTeamOrchestrator {
  readonly store: MarketingStore;
  readonly router: MultiTierAIRouter;
  readonly strategist: ChiefMarketingStrategist;
  readonly trendResearcher: TrendResearcher;
  readonly ideator: ContentIdeator;
  readonly scriptwriter: ScriptwritingAgent;
  readonly creativeDirector: CreativeDirectorAgent;
  readonly socialManager: SocialMediaManager;
  readonly audienceAgent: AudienceIntelligenceAgent;
  readonly performanceAnalyst: PerformanceAnalystAgent;
  readonly growthExperimenter: GrowthExperimentAgent;
  readonly qaAgent: QualityAssuranceAgent;

  constructor(store?: MarketingStore, router?: MultiTierAIRouter) {
    this.store = store || new MarketingStore();
    this.router = router || new MultiTierAIRouter();
    this.router.setUsageListener((entry) => {
      this.store.recordAIUsage(entry);
    });

    this.strategist = new ChiefMarketingStrategist(this.router, this.store);
    this.trendResearcher = new TrendResearcher(this.router, this.store);
    this.ideator = new ContentIdeator(this.router, this.store);
    this.scriptwriter = new ScriptwritingAgent(this.router, this.store);
    this.creativeDirector = new CreativeDirectorAgent(this.router, this.store);
    this.socialManager = new SocialMediaManager(this.router, this.store);
    this.audienceAgent = new AudienceIntelligenceAgent(this.router, this.store);
    this.performanceAnalyst = new PerformanceAnalystAgent(this.router, this.store);
    this.growthExperimenter = new GrowthExperimentAgent(this.router, this.store);
    this.qaAgent = new QualityAssuranceAgent(this.router, this.store);
  }

  private assertNotCancelled(jobId: string) {
    const job = this.store.getJobs().find((j) => j.id === jobId);
    if (job?.cancelRequested) {
      throw new Error(`Cycle aborted by operator (job ${jobId})`);
    }
  }

  async runFullCycle(topicQuery?: string): Promise<{
    jobId: string;
    strategy: unknown;
    ideas: ContentIdea[];
    primaryScript: MultiLengthScript;
    visualDirection: unknown;
    socialCopies: PlatformCopy[];
    qaReport: QualityReport;
  }> {
    const job = this.store.createJob(
      "autonomous-marketing-cycle",
      { topicQuery: topicQuery || "Automated Strategy" },
      "strategist",
    );
    const logs: string[] = [];
    const pushLog = (msg: string) => {
      logs.push(msg);
      this.store.updateJob(job.id, { status: "running", logs: [...logs] });
    };

    try {
      pushLog("Step 1/7: Developing marketing strategy");
      this.store.logActivity(
        "strategist",
        "Initiated Full Marketing Cycle",
        `Target topic: ${topicQuery || "Automated Strategy"} (Job ${job.id.slice(0, 8)})`,
      );

      const strategy = await this.strategist.developStrategy(topicQuery);
      this.store.updateJob(job.id, { checkpoints: { ...(job.checkpoints || {}), strategy: true } });
      this.assertNotCancelled(job.id);

      pushLog("Step 2/7: Discovering live developer trends");
      try {
        await this.trendResearcher.discoverTrends(strategy.weeklyTheme);
      } catch (trendErr) {
        pushLog(`Trend discovery warning (continuing with brand context): ${trendErr instanceof Error ? trendErr.message : String(trendErr)}`);
      }
      this.store.updateJob(job.id, { checkpoints: { ...(job.checkpoints || {}), trendResearch: true } });
      this.assertNotCancelled(job.id);

      pushLog("Step 3/7: Generating original content ideas");
      const ideas = await this.ideator.generateIdeas(strategy.priorityTopics[0] || topicQuery);
      const selectedIdea = ideas[0] || (await this.ideator.generateIdeas())[0]!;
      this.store.updateJob(job.id, { checkpoints: { ...(job.checkpoints || {}), ideaId: selectedIdea.id } });
      this.assertNotCancelled(job.id);

      pushLog("Step 4/7: Writing multi-length conversational scripts");
      const primaryScript = await this.scriptwriter.writeScript(selectedIdea.id);
      this.store.updateJob(job.id, { checkpoints: { ...(job.checkpoints || {}), scriptId: primaryScript.id } });
      this.assertNotCancelled(job.id);

      pushLog("Step 5/7: Planning creative visual direction");
      const visualDirection = await this.creativeDirector.planVisuals(primaryScript.id);
      this.store.updateJob(job.id, { checkpoints: { ...(job.checkpoints || {}), visualDirection: true } });
      this.assertNotCancelled(job.id);

      pushLog("Step 6/7: Preparing platform-specific social copy");
      const socialCopies = await this.socialManager.generatePlatformCopies(selectedIdea.id);
      this.store.updateJob(job.id, { checkpoints: { ...(job.checkpoints || {}), socialCopies: true } });
      this.assertNotCancelled(job.id);

      pushLog("Step 7/7: Running Quality Assurance audit");
      const qaReport = await this.qaAgent.evaluateContent(selectedIdea.id);
      this.store.saveQAReport(qaReport);

      const brand = this.store.getBrand();
      if (qaReport.decision === "APPROVED" || brand.automationLevel === "autonomous") {
        this.store.addScheduledPost({
          contentId: selectedIdea.id,
          title: selectedIdea.title,
          platform: selectedIdea.recommendedPlatform,
          scheduledTime: new Date(Date.now() + 48 * 3600000).toISOString(),
          status: "scheduled",
          caption: socialCopies.find((c) => c.platform === selectedIdea.recommendedPlatform)?.caption || selectedIdea.mainMessage,
        });
        pushLog(`QA ${qaReport.decision}; queued on ${selectedIdea.recommendedPlatform} calendar.`);
      } else {
        pushLog(`QA ${qaReport.decision}; held in Content Studio for human review.`);
      }

      this.store.updateJob(job.id, {
        status: "completed",
        output: { ideaId: selectedIdea.id, qaDecision: qaReport.decision },
        logs: [...logs],
      });

      return {
        jobId: job.id,
        strategy,
        ideas,
        primaryScript,
        visualDirection,
        socialCopies,
        qaReport,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.store.updateJob(job.id, {
        status: message.includes("aborted") ? "cancelled" : "failed",
        error: message,
        logs: [...logs, `Error: ${message}`],
      });
      throw err;
    }
  }
}
