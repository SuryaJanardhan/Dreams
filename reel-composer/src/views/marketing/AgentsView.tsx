import React, { useState } from 'react';
import { marketingApi } from '../../services/marketingApi';
import {
  Users,
  Compass,
  TrendingUp,
  Lightbulb,
  FileText,
  Palette,
  Share2,
  MessageSquare,
  BarChart2,
  FlaskConical,
  ShieldCheck,
  Play,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Activity,
  Layers,
  Database,
  Cpu,
} from 'lucide-react';

interface AgentSpec {
  id: string;
  name: string;
  role: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  objective: string;
  responsibilities: string[];
  tools: string[];
  permissions: string[];
  memory: string;
  successCriteria: string;
}

export const AGENT_REGISTRY: AgentSpec[] = [
  {
    id: 'strategist',
    name: 'Chief Marketing Strategist',
    role: 'Overall Strategic Direction',
    icon: Compass,
    objective: 'Synthesize audience insights, market trends, and historical performance into cohesive weekly/monthly marketing roadmaps.',
    responsibilities: [
      'Define weekly themes and high-impact content pillars',
      'Select optimal social distribution channels',
      'Allocate focus between educational, storytelling, and opinion reels',
      'Balance brand positioning against rapid social trend opportunities'
    ],
    tools: ['Performance Audit Reader', 'Audience Memory Extractor', 'Content Pillar Planner'],
    permissions: ['Read analytics', 'Write weekly roadmap', 'Approve pillar shifts'],
    memory: 'Brand core values, audience segments, multi-week performance trajectories.',
    successCriteria: 'High retention across priority pillars, healthy pipeline distribution.'
  },
  {
    id: 'trend_researcher',
    name: 'Trend Research Agent',
    role: 'Real-Time Social Discovery',
    icon: TrendingUp,
    objective: 'Monitor social discourse and public feeds to identify high-velocity topics before they saturate.',
    responsibilities: [
      'Scan permitted public RSS feeds and topic queries',
      'Evaluate topic relevance against brand guardrails',
      'Tag trend lifecycles (emerging, peak, saturating, declining)',
      'Formulate unique editorial angles that prevent generic content'
    ],
    tools: ['Web Discovery Scraper', 'Trend Lifecycle Estimator', 'Topic Scoring Engine'],
    permissions: ['Read public trends', 'Store trend items in brand repository'],
    memory: 'Past trending topics, recurring seasonal cycles, declining buzzwords.',
    successCriteria: 'Zero hallucinated trends, evidence-backed relevance scores.'
  },
  {
    id: 'ideator',
    name: 'Content Ideation Agent',
    role: 'Hook & Concept Generation',
    icon: Lightbulb,
    objective: 'Transform trend intelligence into original, high-retention video concepts that avoid repetitive AI clichés.',
    responsibilities: [
      'Craft sharp, curiosity-inducing opening hooks',
      'Articulate clear audience value within the first 3 seconds',
      'Assign content formats (breakdown, contrast, storytelling)',
      'Calculate originality scores to filter duplicate concepts'
    ],
    tools: ['Concept Originality Evaluator', 'Idea Deduplication Cache', 'Hook Generator'],
    permissions: ['Write content ideas to production queue'],
    memory: 'Catalog of past 500 generated concepts to eliminate duplicate ideas.',
    successCriteria: 'Originality score above 80%, distinct angle with zero repetitive hooks.'
  },
  {
    id: 'scriptwriter',
    name: 'Scriptwriting Agent',
    role: 'Multi-Length Script Production',
    icon: FileText,
    objective: 'Write natural, human-sounding scripts tailored for short-form engagement without robotic preambles or filler.',
    responsibilities: [
      'Produce 15-second, 30-second, and 60-second script variations',
      'Maintain conversational spoken-word pacing (2.3 words/sec)',
      'Eliminate robotic filler ("In today’s fast-paced world...")',
      'Score readability grade levels and authenticity'
    ],
    tools: ['Syllable & Cadence Counter', 'Anti-Cliche Scanner', 'Readability Indexer'],
    permissions: ['Write multi-length scripts to content store'],
    memory: 'Spoken cadence guidelines, approved conversational idioms.',
    successCriteria: 'Authenticity score > 85%, grade level 7-8 for broad short-form comprehension.'
  },
  {
    id: 'creative_director',
    name: 'Creative Director Agent',
    role: 'Visual Pacing & Motion Architecture',
    icon: Palette,
    objective: 'Architect dynamic scene compositions, typography, camera cues, and animation timings that elevate short-form video quality.',
    responsibilities: [
      'Design scene-by-scene motion directions and B-roll cues',
      'Coordinate typography styling, accent highlights, and palettes',
      'Specify camera moves (pan, zoom, orbit) mapped to narration beats',
      'Ensure zero visual clutter and prevent overlapping elements'
    ],
    tools: ['Visual Scene Compiler', 'Layout Boundary Validator', 'Motion Curve Planner'],
    permissions: ['Write visual layout directions to rendering pipeline'],
    memory: 'Brand visual identity, color schemes, font guidelines, scene pacing heuristics.',
    successCriteria: 'Sub-second motion synchronization with narration, zero visual collisions.'
  },
  {
    id: 'social_manager',
    name: 'Social Media Manager Agent',
    role: 'Platform-Specific Distribution',
    icon: Share2,
    objective: 'Format, adapt, and schedule content uniquely for YouTube Shorts, Instagram Reels, and Facebook Reels.',
    responsibilities: [
      'Generate platform-native titles, captions, and descriptions',
      'Construct hashtag clusters tailored per platform algorithm',
      'Calculate optimal publication time windows based on audience peak hours',
      'Ensure compliance with aspect ratios and platform caption limits'
    ],
    tools: ['Hashtag Relevance Clusterer', 'Platform Formatter', 'Calendar Scheduler'],
    permissions: ['Schedule publishing jobs', 'Format metadata'],
    memory: 'Historical posting window engagement, platform caption length constraints.',
    successCriteria: 'Unique non-duplicated copy per platform, 100% compliant metadata.'
  },
  {
    id: 'audience',
    name: 'Audience Intelligence Agent',
    role: 'Feedback Mining & Community Voice',
    icon: MessageSquare,
    objective: 'Mine audience comments and community questions to extract genuine audience sentiment and content requests.',
    responsibilities: [
      'Categorize comments by sentiment and thematic intent',
      'Identify recurring objections, confusion points, and questions',
      'Compile high-demand topics directly from user queries',
      'Feed content gaps back to the Chief Strategist and Ideator'
    ],
    tools: ['Sentiment Classifier', 'Theme Clusterer', 'Question Extraction Engine'],
    permissions: ['Read comment streams', 'Write audience feedback reports'],
    memory: 'Audience vocabulary, recurring FAQ clusters, user pain points.',
    successCriteria: '100% verified comment grounding with zero synthetic feedback.'
  },
  {
    id: 'performance',
    name: 'Performance Analyst Agent',
    role: 'Algorithmic Diagnostics & Retention Auditing',
    icon: BarChart2,
    objective: 'Conduct rigorous root-cause post-mortems on reel retention, identifying why specific content succeeded or underperformed.',
    responsibilities: [
      'Analyze 3-second hook drop-off vs 50% midpoint retention',
      'Correlate topic category and pacing against engagement rate',
      'Isolate creative variables responsible for viral lift or decay',
      'Formulate actionable corrective guidance for subsequent cycles'
    ],
    tools: ['Retention Curve Analyzer', 'Anomaly Detector', 'Variance Attribution Model'],
    permissions: ['Read analytics metrics', 'Emit performance audits'],
    memory: 'Historical retention curves, baseline benchmarks by format.',
    successCriteria: 'Concrete causality identified for top 10% and bottom 10% reels.'
  },
  {
    id: 'growth',
    name: 'Growth Experimenter Agent',
    role: 'Continuous A/B Hypothesis Testing',
    icon: FlaskConical,
    objective: 'Design and execute structured growth experiments on hooks, length, voice cadence, and visual pacing.',
    responsibilities: [
      'Formulate falsifiable hypotheses for short-form video optimization',
      'Configure Variant A vs Variant B testing parameters',
      'Monitor statistical confidence before declaring winners',
      'Synthesize empirical growth playbooks into brand memory'
    ],
    tools: ['Hypothesis Engine', 'Significance Calculator', 'Experiment Registry'],
    permissions: ['Provision test variants', 'Record experiment conclusions'],
    memory: 'History of validated and rejected growth hypotheses.',
    successCriteria: 'Statistically confident findings with actionable tactical takeaways.'
  },
  {
    id: 'qa',
    name: 'Quality Assurance Agent',
    role: 'Editorial Guardrails & Brand Compliance',
    icon: ShieldCheck,
    objective: 'Conduct pre-publish validation on all generated scripts, visuals, and copy to prevent low-quality or off-brand outputs.',
    responsibilities: [
      'Enforce strict zero-cliché guidelines in narrations',
      'Verify adherence to brand tone, color palette, and topics to avoid',
      'Evaluate hook punchiness and factual clarity',
      'Issue definitive publish decisions (APPROVED, NEEDS_REVISION, REJECTED)'
    ],
    tools: ['Brand Rule Evaluator', 'Policy & Safety Screener', 'Hook Strength Scorer'],
    permissions: ['Gate publishing queue', 'Request automatic agent revision'],
    memory: 'Brand blacklists, editorial style guide, regulatory rules.',
    successCriteria: 'Zero policy violations, verified hook strength above 80/100.'
  }
];

export const AgentsView: React.FC = () => {
  const [runningAgent, setRunningAgent] = useState<string | null>(null);
  const [activeOutput, setActiveOutput] = useState<{ agent: string; result: unknown } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isFullCycleRunning, setIsFullCycleRunning] = useState(false);

  const handleTriggerAgent = async (agent: AgentSpec) => {
    try {
      setRunningAgent(agent.id);
      setError(null);
      const res = (await marketingApi.triggerAgent(agent.id)) as { result?: unknown };
      setActiveOutput({ agent: agent.name, result: res.result });
    } catch (err) {
      setError(`Agent ${agent.name} failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setRunningAgent(null);
    }
  };

  const handleRunFullCycle = async () => {
    try {
      setIsFullCycleRunning(true);
      setError(null);
      const res = await marketingApi.runFullCycle();
      setActiveOutput({ agent: 'Full Marketing Team Orchestration', result: res });
    } catch (err) {
      setError(`Autonomous cycle failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIsFullCycleRunning(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-5 rounded-xl bg-gradient-to-r from-zinc-900 via-zinc-900 to-purple-950/40 border border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-white tracking-tight">AI Marketing Team</h1>
            <span className="text-[10px] px-2 py-0.5 rounded bg-purple-500/10 border border-purple-500/20 text-purple-300 font-mono">
              10 Specialized Roles
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1 max-w-xl">
            Autonomous multi-agent system where each agent owns discrete objectives, strict permissions, distinct tools, and persistent memory.
          </p>
        </div>

        <button
          onClick={handleRunFullCycle}
          disabled={isFullCycleRunning || !!runningAgent}
          className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md shadow-indigo-600/20 transition-all disabled:opacity-50"
        >
          <Sparkles size={15} className={isFullCycleRunning ? 'animate-spin' : ''} />
          <span>{isFullCycleRunning ? 'Full Team Coordinating...' : 'Run Full Autonomous Cycle'}</span>
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-950/40 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
          <AlertCircle size={15} className="text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Live Agent Output Modal / Drawer */}
      {activeOutput && (
        <div className="p-5 rounded-xl bg-zinc-900/90 border border-indigo-500/30 shadow-xl space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-indigo-300 text-xs font-semibold">
              <CheckCircle2 size={16} className="text-emerald-400" />
              <span>{activeOutput.agent} completed execution</span>
            </div>
            <button
              onClick={() => setActiveOutput(null)}
              className="text-xs text-zinc-400 hover:text-white px-2 py-1 rounded bg-zinc-800 border border-zinc-700"
            >
              Close
            </button>
          </div>
          <pre className="p-4 rounded-lg bg-zinc-950 text-xs text-zinc-300 font-mono overflow-x-auto max-h-72 border border-zinc-800">
            {JSON.stringify(activeOutput.result, null, 2)}
          </pre>
        </div>
      )}

      {/* Agents Roster Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {AGENT_REGISTRY.map((agent) => {
          const Icon = agent.icon;
          const isRunning = runningAgent === agent.id;
          return (
            <div
              key={agent.id}
              className="p-5 rounded-xl bg-zinc-900/70 border border-zinc-800 hover:border-zinc-700 transition-all space-y-4 flex flex-col justify-between"
            >
              <div className="space-y-3">
                {/* Agent Card Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center text-indigo-400 shrink-0">
                      <Icon size={20} />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white tracking-tight">{agent.name}</h3>
                      <div className="text-[11px] text-indigo-400 font-medium">{agent.role}</div>
                    </div>
                  </div>

                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-mono">
                    Ready
                  </span>
                </div>

                {/* Objective */}
                <p className="text-xs text-zinc-300 leading-relaxed">{agent.objective}</p>

                {/* Responsibilities list */}
                <div className="space-y-1">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                    Core Responsibilities
                  </div>
                  <ul className="space-y-1 text-[11px] text-zinc-400">
                    {agent.responsibilities.map((resp, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="text-indigo-400 mt-0.5">•</span>
                        <span>{resp}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Tools & Memory */}
                <div className="pt-2 border-t border-zinc-800/80 grid grid-cols-2 gap-2 text-[10px]">
                  <div>
                    <span className="text-zinc-400 font-medium flex items-center gap-1 mb-1">
                      <Cpu size={12} className="text-purple-400" />
                      Tools & Permissions
                    </span>
                    <div className="text-zinc-400">{agent.tools.join(', ')}</div>
                  </div>
                  <div>
                    <span className="text-zinc-400 font-medium flex items-center gap-1 mb-1">
                      <Database size={12} className="text-amber-400" />
                      Persistent Memory
                    </span>
                    <div className="text-zinc-400">{agent.memory}</div>
                  </div>
                </div>
              </div>

              {/* Action Trigger */}
              <div className="pt-3 border-t border-zinc-800 flex items-center justify-between gap-3">
                <span className="text-[10px] text-zinc-400 truncate max-w-xs font-mono">
                  Target: {agent.successCriteria}
                </span>

                <button
                  onClick={() => handleTriggerAgent(agent)}
                  disabled={isRunning || !!runningAgent || isFullCycleRunning}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-medium border border-zinc-700 transition-colors shrink-0 disabled:opacity-50"
                >
                  <Play size={12} className={isRunning ? 'animate-spin text-indigo-400' : 'text-indigo-400'} />
                  <span>{isRunning ? 'Running...' : 'Trigger Agent'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
