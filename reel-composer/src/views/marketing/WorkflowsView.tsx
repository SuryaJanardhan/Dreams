import React, { useState } from 'react';
import {
  Workflow,
  CheckCircle2,
  Clock,
  AlertCircle,
  Play,
  ArrowRight,
  Cpu,
  Layers,
  Sparkles,
  Zap,
} from 'lucide-react';

interface PipelineStep {
  id: string;
  number: string;
  agent: string;
  title: string;
  description: string;
  status: 'active' | 'completed' | 'standby';
}

export const WorkflowsView: React.FC = () => {
  const steps: PipelineStep[] = [
    {
      id: 'step-1',
      number: '01',
      agent: 'Chief Marketing Strategist',
      title: 'Strategy & Pillar Selection',
      description: 'Formulates weekly marketing themes and target audience segments based on historical retention.',
      status: 'completed',
    },
    {
      id: 'step-2',
      number: '02',
      agent: 'Trend Research Agent',
      title: 'Real-Time Discourse Mining',
      description: 'Scans permitted public feeds, calculates relevance scores, and identifies emerging non-saturated topics.',
      status: 'completed',
    },
    {
      id: 'step-3',
      number: '03',
      agent: 'Content Ideation Agent',
      title: 'Original Hook & Angle Crafting',
      description: 'Transforms verified trends into high-retention concepts with originality scores exceeding 80%.',
      status: 'completed',
    },
    {
      id: 'step-4',
      number: '04',
      agent: 'Scriptwriting Agent',
      title: 'Multi-Length Script Production',
      description: 'Produces 15s, 30s, and 60s natural spoken-word scripts with conversational cadence.',
      status: 'completed',
    },
    {
      id: 'step-5',
      number: '05',
      agent: 'Creative Director Agent',
      title: 'Visual Direction & Motion Planning',
      description: 'Architects scene-by-scene motion curves, typography palettes, and camera moves without clutter.',
      status: 'completed',
    },
    {
      id: 'step-6',
      number: '06',
      agent: 'Quality Assurance Agent',
      title: 'Editorial Compliance & Anti-Cliche Gate',
      description: 'Enforces zero robotic filler, validates hook punchiness, and issues automated approval decisions.',
      status: 'active',
    },
    {
      id: 'step-7',
      number: '07',
      agent: 'Dreams Video Engine Bridge',
      title: 'Automated Rendering Pipeline',
      description: 'Dispatches visual plan and audio narration through Voicebox TTS, layout compositor, and FFmpeg renderer.',
      status: 'active',
    },
    {
      id: 'step-8',
      number: '08',
      agent: 'Social Media Manager Agent',
      title: 'Platform-Specific Distribution',
      description: 'Generates tailored descriptions, hashtag clusters, and schedules posts to peak audience windows.',
      status: 'standby',
    },
    {
      id: 'step-9',
      number: '09',
      agent: 'Audience & Performance Agents',
      title: 'Algorithmic Feedback Loop',
      description: 'Audits retention drops, mines audience comments, and feeds learnings into subsequent cycles.',
      status: 'standby',
    },
  ];

  const jobs = [
    {
      id: 'job-9842',
      name: 'Autonomous Marketing Cycle #14',
      agent: 'MarketingTeamOrchestrator',
      status: 'completed',
      duration: '4.2s',
      timestamp: '2026-11-26 19:15',
    },
    {
      id: 'job-9843',
      name: 'Dreams Reel Render (Final MP4)',
      agent: 'VideoPipelineBridge',
      status: 'completed',
      duration: '18.6s',
      timestamp: '2026-11-26 19:16',
    },
    {
      id: 'job-9844',
      name: 'Audience Discourse Mining',
      agent: 'AudienceIntelligenceAgent',
      status: 'completed',
      duration: '2.1s',
      timestamp: '2026-11-26 19:22',
    },
  ];

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-5 rounded-xl bg-gradient-to-r from-zinc-900 via-zinc-900 to-indigo-950/40 border border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-white tracking-tight">Automation Workflows</h1>
            <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 font-mono">
              Autonomous Lifecycle Pipeline
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1 max-w-xl">
            Multi-stage autonomous pipeline connecting strategy, trend mining, script generation, visual planning, automated rendering, and feedback loops.
          </p>
        </div>
      </div>

      {/* Visual Lifecycle Pipeline Diagram */}
      <div className="p-5 rounded-xl bg-zinc-900/80 border border-zinc-800 space-y-4">
        <h2 className="text-sm font-semibold text-white">Multi-Agent Lifecycle Architecture</h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {steps.map((s) => (
            <div
              key={s.id}
              className={`p-4 rounded-xl border flex flex-col justify-between space-y-2 transition-all ${
                s.status === 'active'
                  ? 'bg-zinc-900 border-indigo-500/50 shadow-md ring-1 ring-indigo-500/20'
                  : 'bg-zinc-900/60 border-zinc-800/80'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-indigo-400">{s.number}</span>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-mono uppercase ${
                      s.status === 'completed'
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : s.status === 'active'
                        ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 animate-pulse'
                        : 'bg-zinc-800 text-zinc-400'
                    }`}
                  >
                    {s.status}
                  </span>
                </div>
                <h3 className="text-xs font-bold text-white mt-1.5">{s.title}</h3>
                <div className="text-[11px] text-indigo-300 font-medium">{s.agent}</div>
                <p className="text-[11px] text-zinc-400 mt-1 leading-snug">{s.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Execution Jobs Table */}
      <div className="p-5 rounded-xl bg-zinc-900/70 border border-zinc-800 space-y-4">
        <h2 className="text-sm font-semibold text-white">Recent Automation Execution Jobs</h2>

        <div className="divide-y divide-zinc-800/60">
          {jobs.map((job) => (
            <div
              key={job.id}
              className="py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
            >
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-lg bg-zinc-800 flex items-center justify-center text-indigo-400 font-mono text-[11px]">
                  <Zap size={14} />
                </span>
                <div>
                  <div className="font-medium text-white">{job.name}</div>
                  <div className="text-[11px] text-zinc-400 flex items-center gap-2 mt-0.5">
                    <span className="font-mono text-indigo-400">{job.agent}</span>
                    <span>•</span>
                    <span>{job.timestamp}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <span className="text-[11px] font-mono text-zinc-400">Duration: {job.duration}</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 font-mono uppercase font-semibold">
                  {job.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
