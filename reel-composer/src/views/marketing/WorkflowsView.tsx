import React, { useEffect, useState } from 'react';
import { marketingApi, JobItem } from '../../services/marketingApi';
import {
  Workflow,
  Zap,
  RefreshCw,
  AlertCircle,
  XCircle,
  CheckCircle2,
  Clock,
} from 'lucide-react';

interface PipelineStep {
  id: string;
  number: string;
  agent: string;
  title: string;
  description: string;
}

const LIFECYCLE_STAGES: PipelineStep[] = [
  {
    id: 'step-1',
    number: '01',
    agent: 'Chief Marketing Strategist',
    title: 'Strategy & Pillar Selection',
    description: 'Formulates weekly themes and target audience segments based on historical retention.',
  },
  {
    id: 'step-2',
    number: '02',
    agent: 'Trend Research Agent',
    title: 'Live Hacker News & Dev.to Mining',
    description: 'Fetches real developer feed stories, scores relevance, and identifies non-saturated topics.',
  },
  {
    id: 'step-3',
    number: '03',
    agent: 'Content Ideation Agent',
    title: 'Original Hook & Angle Crafting',
    description: 'Transforms verified trends into high-retention concepts with deduplication checks.',
  },
  {
    id: 'step-4',
    number: '04',
    agent: 'Scriptwriting Agent',
    title: 'Multi-Length Script Production',
    description: 'Produces 15s, 30s, and 60s spoken-word scripts with editable human-in-the-loop review.',
  },
  {
    id: 'step-5',
    number: '05',
    agent: 'Creative Director Agent',
    title: 'Visual Direction & Motion Planning',
    description: 'Architects scene choreography and feeds guidance into visual storyboard planning.',
  },
  {
    id: 'step-6',
    number: '06',
    agent: 'Quality Assurance Agent',
    title: 'Editorial Compliance Gate',
    description: 'Validates hook strength, authenticity, and technical accuracy before scheduling.',
  },
  {
    id: 'step-7',
    number: '07',
    agent: 'Dreams Video Engine Bridge',
    title: '60fps Animated MP4 Rendering',
    description: 'Runs visual planning, Voicebox TTS, and Playwright + FFmpeg composition to output/final.mp4.',
  },
  {
    id: 'step-8',
    number: '08',
    agent: 'Social Media Manager Agent',
    title: 'Platform-Specific Distribution',
    description: 'Generates distinct titles, captions, and schedules gated on configured platform OAuth tokens.',
  },
  {
    id: 'step-9',
    number: '09',
    agent: 'Audience & Performance Agents',
    title: 'Algorithmic Feedback Loop',
    description: 'Audits retention drops, groups feedback themes, and seeds future experiments.',
  },
];

export const WorkflowsView: React.FC = () => {
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchJobs = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await marketingApi.getJobs();
      setJobs(res.jobs);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();
    const interval = setInterval(fetchJobs, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleCancelJob = async (jobId: string) => {
    try {
      await marketingApi.cancelJob(jobId);
      await fetchJobs();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-5 rounded-xl bg-gradient-to-r from-zinc-900 via-zinc-900 to-indigo-950/40 border border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-white tracking-tight">Automation Workflows</h1>
            <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 font-mono">
              Live Job Queue & Stage Checkpoints
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1 max-w-xl">
            Track live orchestrator cycles and video rendering jobs with checkpoint recovery, logs, and instant cancellation.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={async () => {
              try {
                const summary = await marketingApi.runPublishWorker();
                setError(
                  summary.details.length
                    ? `Publish Worker Tick: ${summary.details.join(' | ')}`
                    : 'Publish Worker Tick: no scheduled posts due right now.'
                );
              } catch (err) {
                setError(err instanceof Error ? err.message : String(err));
              }
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition-colors"
          >
            <Zap size={14} />
            <span>Run Publish Tick</span>
          </button>

          <button
            onClick={fetchJobs}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium border border-zinc-700 transition-colors"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Sync Jobs</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-950/40 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
          <AlertCircle size={15} className="text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Visual Lifecycle Pipeline Diagram */}
      <div className="p-5 rounded-xl bg-zinc-900/80 border border-zinc-800 space-y-4">
        <div className="flex items-center gap-2">
          <Workflow size={16} className="text-indigo-400" />
          <h2 className="text-sm font-semibold text-white">End-to-End Content Lifecycle</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {LIFECYCLE_STAGES.map((s) => (
            <div
              key={s.id}
              className="p-4 rounded-xl border bg-zinc-900/60 border-zinc-800/80 space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-indigo-400">{s.number}</span>
                <span className="text-[10px] text-zinc-400 font-mono">{s.agent}</span>
              </div>
              <h3 className="text-xs font-bold text-white">{s.title}</h3>
              <p className="text-[11px] text-zinc-400 leading-snug">{s.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Live Execution Jobs List */}
      <div className="p-5 rounded-xl bg-zinc-900/70 border border-zinc-800 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Tracked Execution Jobs ({jobs.length})</h2>
          <span className="text-[11px] text-zinc-400 font-mono">Auto-refreshing every 5s</span>
        </div>

        {jobs.length === 0 ? (
          <div className="p-8 text-center text-zinc-400 text-xs border border-dashed border-zinc-800 rounded-xl">
            No jobs executed yet. Launch an agent cycle or render a video from Content Studio to monitor live job telemetry.
          </div>
        ) : (
          <div className="space-y-3">
            {jobs.map((job) => (
              <div
                key={job.id}
                className="p-4 rounded-xl bg-zinc-950/70 border border-zinc-800 space-y-2.5 text-xs"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="w-8 h-8 rounded-lg bg-zinc-800 flex items-center justify-center text-indigo-400 shrink-0">
                      {job.status === 'completed' ? (
                        <CheckCircle2 size={15} className="text-emerald-400" />
                      ) : job.status === 'failed' ? (
                        <XCircle size={15} className="text-red-400" />
                      ) : job.status === 'running' ? (
                        <RefreshCw size={15} className="text-indigo-400 animate-spin" />
                      ) : (
                        <Clock size={15} className="text-zinc-400" />
                      )}
                    </span>
                    <div>
                      <div className="font-semibold text-white flex items-center gap-2">
                        <span>{job.type}</span>
                        <span className="text-[10px] font-mono text-zinc-500">{job.id.slice(0, 8)}</span>
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">
                        Agent: <span className="text-indigo-400 font-mono">{job.agentRole || 'orchestrator'}</span>
                        {' • '}Updated {new Date(job.updatedAt).toLocaleTimeString()}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10px] px-2.5 py-0.5 rounded-full font-mono uppercase font-semibold ${
                        job.status === 'completed'
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                          : job.status === 'failed'
                            ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                            : job.status === 'running'
                              ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
                              : 'bg-zinc-800 text-zinc-400'
                      }`}
                    >
                      {job.status}
                    </span>

                    {(job.status === 'running' || job.status === 'pending') && (
                      <button
                        onClick={() => handleCancelJob(job.id)}
                        className="px-2.5 py-1 rounded bg-red-950/60 hover:bg-red-900/60 text-red-300 border border-red-500/30 text-[11px] font-medium"
                      >
                        Cancel Job
                      </button>
                    )}
                  </div>
                </div>

                {job.error && (
                  <div className="p-2.5 rounded bg-red-950/40 border border-red-500/20 text-red-300 text-[11px] font-mono">
                    {job.error}
                  </div>
                )}

                {job.logs && job.logs.length > 0 && (
                  <div className="p-2.5 rounded bg-zinc-900/90 border border-zinc-800/80 text-[11px] text-zinc-400 font-mono space-y-0.5 max-h-28 overflow-y-auto">
                    {job.logs.map((line, i) => (
                      <div key={i} className="truncate">{line}</div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
