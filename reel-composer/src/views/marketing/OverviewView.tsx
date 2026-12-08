import React, { useEffect, useState } from 'react';
import {
  marketingApi,
  OverviewData,
} from '../../services/marketingApi';
import {
  Eye,
  TrendingUp,
  Share2,
  Calendar,
  AlertTriangle,
  DollarSign,
  Activity,
  Play,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  RefreshCw,
  Sparkles,
} from 'lucide-react';

import type { DashboardSection } from '@/src/components/marketing/Sidebar.tsx';

interface OverviewViewProps {
  onNavigate: (section: DashboardSection) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({ onNavigate }) => {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isCycling, setIsCycling] = useState(false);
  const [cycleStatus, setCycleStatus] = useState<string | null>(null);

  const fetchOverview = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await marketingApi.getOverview();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  const handleRunQuickCycle = async () => {
    try {
      setIsCycling(true);
      setCycleStatus('Executing multi-agent marketing cycle: research, ideation, scriptwriting, QA...');
      await marketingApi.runFullCycle();
      setCycleStatus('Marketing cycle complete. Strategy and calendar updated.');
      await fetchOverview();
    } catch (err) {
      setCycleStatus(`Cycle interrupted: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIsCycling(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 text-zinc-400 gap-3">
        <RefreshCw size={20} className="animate-spin text-indigo-400" />
        <span className="text-sm">Loading marketing metrics and agent status...</span>
      </div>
    );
  }

  const m = data?.metrics;

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {/* Top Banner & Quick Action */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-5 rounded-xl bg-gradient-to-r from-zinc-900 via-zinc-900 to-indigo-950/40 border border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-white tracking-tight">Marketing Command Centre</h1>
            <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-800 border border-zinc-700 text-zinc-400 font-mono">
              Live Feed + Sample Aggregations
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1 max-w-xl">
            Autonomous marketing operating system managing content strategy, trend mining, multi-length scriptwriting, QA, and video generation.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchOverview}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium border border-zinc-700 transition-colors"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Sync</span>
          </button>

          <button
            onClick={handleRunQuickCycle}
            disabled={isCycling}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md shadow-indigo-600/20 transition-all disabled:opacity-50"
          >
            <Sparkles size={14} className={isCycling ? 'animate-spin' : ''} />
            <span>{isCycling ? 'Agents Running...' : 'Launch Agent Cycle'}</span>
          </button>
        </div>
      </div>

      {cycleStatus && (
        <div className="p-3.5 rounded-lg bg-indigo-950/40 border border-indigo-500/30 text-indigo-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity size={15} className="text-indigo-400 animate-pulse" />
            <span>{cycleStatus}</span>
          </div>
          <button onClick={() => setCycleStatus(null)} className="text-zinc-400 hover:text-white text-xs">
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-lg bg-red-950/40 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
          <AlertTriangle size={15} className="text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-xl bg-zinc-900/80 border border-zinc-800">
          <div className="flex items-center justify-between text-zinc-400 text-xs">
            <span>Total Views</span>
            <Eye size={15} className="text-indigo-400" />
          </div>
          <div className="text-2xl font-bold text-white mt-2">
            {m ? m.totalViews.toLocaleString() : '0'}
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-emerald-400 mt-1 font-medium">
            <ArrowUpRight size={13} />
            <span>+{m?.audienceGrowthRatePercent || 8.4}% this month</span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-zinc-900/80 border border-zinc-800">
          <div className="flex items-center justify-between text-zinc-400 text-xs">
            <span>Engagement Rate</span>
            <TrendingUp size={15} className="text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-white mt-2">
            {m ? `${m.averageEngagementRate}%` : '0%'}
          </div>
          <div className="text-[11px] text-zinc-400 mt-1">
            {m ? `${m.totalLikes.toLocaleString()} likes, ${m.totalShares.toLocaleString()} shares` : 'Metrics synced'}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-zinc-900/80 border border-zinc-800">
          <div className="flex items-center justify-between text-zinc-400 text-xs">
            <span>Content Pipeline</span>
            <Calendar size={15} className="text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-white mt-2">
            {m ? m.totalContentGenerated : 0}
          </div>
          <div className="flex items-center gap-2 text-[11px] text-zinc-400 mt-1">
            <span className="text-emerald-400">{m?.totalPublishedPosts || 0} published</span>
            <span>•</span>
            <span className="text-indigo-400">{m?.scheduledContentCount || 0} scheduled</span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-zinc-900/80 border border-zinc-800">
          <div className="flex items-center justify-between text-zinc-400 text-xs">
            <span>Operating Cost</span>
            <DollarSign size={15} className="text-purple-400" />
          </div>
          <div className="text-2xl font-bold text-white mt-2">
            ${m ? m.estimatedCostUsd.toFixed(2) : '0.00'}
          </div>
          <div className="text-[11px] text-zinc-400 mt-1">
            {m?.activeAgentsCount || 10} agents active
          </div>
        </div>
      </div>

      {/* Middle Row: Content Performance & Schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Top Content (2 cols) */}
        <div className="lg:col-span-2 p-5 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">Top Performing Content</h2>
              <p className="text-[11px] text-zinc-400">Audited reels with verified retention and engagement</p>
            </div>
            <button
              onClick={() => onNavigate('analytics')}
              className="text-xs text-indigo-400 hover:text-indigo-300 font-medium flex items-center gap-1"
            >
              <span>View Audit</span>
              <ArrowUpRight size={13} />
            </button>
          </div>

          <div className="space-y-2.5">
            {data?.topPerforming.map((item, idx) => (
              <div
                key={item.contentId || idx}
                className="flex items-center justify-between p-3 rounded-lg bg-zinc-900/90 border border-zinc-800/80 text-xs hover:border-zinc-700 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-md bg-zinc-800 text-zinc-400 font-mono text-[11px] flex items-center justify-center font-bold">
                    #{idx + 1}
                  </span>
                  <div>
                    <div className="font-medium text-white truncate max-w-sm md:max-w-md">{item.title}</div>
                    <div className="text-[11px] text-zinc-400 flex items-center gap-2 mt-0.5">
                      <span className="uppercase text-[10px] px-1.5 py-0.2 rounded bg-zinc-800 text-indigo-300 font-mono">
                        {item.platform}
                      </span>
                      <span>{item.views.toLocaleString()} views</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-right shrink-0">
                  <div>
                    <div className="font-semibold text-emerald-400">{item.engagementRate}%</div>
                    <div className="text-[10px] text-zinc-400">Engage</div>
                  </div>
                  <div>
                    <div className="font-semibold text-indigo-400">{item.retentionPercent}%</div>
                    <div className="text-[10px] text-zinc-400">Retention</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Upcoming Schedule (1 col) */}
        <div className="p-5 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">Upcoming Queue</h2>
              <p className="text-[11px] text-zinc-400">Next scheduled posts</p>
            </div>
            <button
              onClick={() => onNavigate('calendar')}
              className="text-xs text-indigo-400 hover:text-indigo-300 font-medium flex items-center gap-1"
            >
              <span>Calendar</span>
              <ArrowUpRight size={13} />
            </button>
          </div>

          <div className="space-y-2.5">
            {data?.scheduleUpcoming.length === 0 ? (
              <div className="p-6 text-center text-zinc-400 text-xs border border-dashed border-zinc-800 rounded-lg">
                No upcoming content scheduled. Launch an agent cycle to queue new reels.
              </div>
            ) : (
              data?.scheduleUpcoming.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-lg bg-zinc-900/90 border border-zinc-800/80 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-purple-300 font-medium">
                      {item.platform}
                    </span>
                    <span className="text-[10px] text-zinc-400 flex items-center gap-1">
                      <Clock size={11} />
                      {new Date(item.scheduledTime).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                    </span>
                  </div>
                  <div className="font-medium text-white truncate">{item.title}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Bottom Row: Live Agent Activity Feed */}
      <div className="p-5 rounded-xl bg-zinc-900/60 border border-zinc-800 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Agent Operations Activity</h2>
            <p className="text-[11px] text-zinc-400">Live operational log of multi-agent decisions</p>
          </div>
          <button
            onClick={() => onNavigate('team')}
            className="text-xs text-indigo-400 hover:text-indigo-300 font-medium flex items-center gap-1"
          >
            <span>Inspect Team</span>
            <ArrowUpRight size={13} />
          </button>
        </div>

        <div className="divide-y divide-zinc-800/80 max-h-72 overflow-y-auto">
          {data?.recentActivities.map((act) => (
            <div key={act.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
              <div className="flex items-start gap-2.5">
                <span className="mt-1 w-2 h-2 rounded-full bg-indigo-400 shrink-0"></span>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-white capitalize">{act.agentRole.replace(/_/g, ' ')}</span>
                    <span className="text-zinc-400">•</span>
                    <span className="text-zinc-300">{act.action}</span>
                  </div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">{act.details}</div>
                </div>
              </div>

              <div className="text-[10px] text-zinc-400 font-mono shrink-0">
                {new Date(act.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
