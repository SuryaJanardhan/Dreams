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

  async runFullCycle(topicQuery?: string): Promise<{
    strategy: unknown;
    ideas: ContentIdea[];
    primaryScript: MultiLengthScript;
    visualDirection: unknown;
    socialCopies: PlatformCopy[];
    qaReport: QualityReport;
  }> {
    this.store.logActivity("strategist", "Initiated Full Marketing Cycle", `Target topic: ${topicQuery || "Automated Strategy"}`);

    // Step 1: Strategy Formulation
    const strategy = await this.strategist.developStrategy(topicQuery);

    // Step 2: Trend Research
    await this.trendResearcher.discoverTrends(strategy.weeklyTheme);

    // Step 3: Content Ideation
    const ideas = await this.ideator.generateIdeas(strategy.priorityTopics[0]);
    const selectedIdea = ideas[0] || (await this.ideator.generateIdeas())[0]!;

    // Step 4: Scriptwriting
    const primaryScript = await this.scriptwriter.writeScript(selectedIdea.id);

    // Step 5: Creative Direction & Visual Planning
    const visualDirection = await this.creativeDirector.planVisuals(primaryScript.id);

    // Step 6: Platform-Specific Copy
    const socialCopies = await this.socialManager.generatePlatformCopies(selectedIdea.id);

    // Step 7: Quality Assurance Review
    const qaReport = await this.qaAgent.evaluateContent(selectedIdea.id);

    // Step 8: Auto-Schedule if Approved or in Autonomous mode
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
    }

    return {
      strategy,
      ideas,
      primaryScript,
      visualDirection,
      socialCopies,
      qaReport,
    };
  }
}
