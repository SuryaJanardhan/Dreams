import React, { useEffect, useState } from 'react';
import { marketingApi } from '../../services/marketingApi';
import {
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  RefreshCw,
  BarChart3,
} from 'lucide-react';

interface AuditReport {
  whatWorked: string[];
  whatFailed: string[];
  hypothesizedCauses: string[];
  repeatPatterns: string[];
  stopPatterns: string[];
  nextTestRecommendations: string[];
  platformComparisonInsights: string;
}

interface PerformanceItem {
  contentId?: string;
  title?: string;
  platform?: string;
  views?: number;
  retentionPercent?: number;
  engagementRate?: number;
  likes?: number;
  shares?: number;
}

export const AnalyticsView: React.FC = () => {
  const [data, setData] = useState<PerformanceItem[]>([]);
  const [auditReport, setAuditReport] = useState<AuditReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [auditing, setAuditing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await marketingApi.getAnalytics();
      setData((res.performance || []) as PerformanceItem[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const handleRunAudit = async () => {
    try {
      setAuditing(true);
      setError(null);
      const res = await marketingApi.auditPerformance();
      setAuditReport(res as AuditReport);
      await fetchAnalytics();
    } catch (err) {
      setError(`Performance audit failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setAuditing(false);
    }
  };

  const maxViews = Math.max(1, ...data.map((d) => Number(d.views || 0)));

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-5 rounded-xl bg-gradient-to-r from-zinc-900 via-zinc-900 to-indigo-950/40 border border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-white tracking-tight">Analytics & Insights</h1>
            <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 font-mono">
              Retention & Post-Mortem Diagnostics
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1 max-w-xl">
            Algorithmic post-mortems distinguishing verified metrics from AI hypotheses on why top reels succeeded or stalled.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={async () => {
              try {
                setAuditing(true);
                const sync = await marketingApi.syncAnalytics();
                if (sync.skippedReason) {
                  setError(`Sync status: ${sync.skippedReason}`);
                } else {
                  setError(`Synced ${sync.syncedPosts} post(s) and ${sync.fetchedComments} comment(s).`);
                }
                await fetchAnalytics();
              } catch (err) {
                setError(err instanceof Error ? err.message : String(err));
              } finally {
                setAuditing(false);
              }
            }}
            disabled={auditing}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium border border-zinc-700 transition-colors"
          >
            <RefreshCw size={14} className={auditing ? 'animate-spin' : ''} />
            <span>Sync Live Metrics</span>
          </button>

          <button
            onClick={fetchAnalytics}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium border border-zinc-700 transition-colors"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Sync</span>
          </button>

          <button
            onClick={handleRunAudit}
            disabled={auditing}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md shadow-indigo-600/20 transition-all disabled:opacity-50"
          >
            <Sparkles size={14} className={auditing ? 'animate-spin' : ''} />
            <span>{auditing ? 'Diagnosing Metrics...' : 'Run Performance Audit'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-950/40 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
          <AlertTriangle size={15} className="text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Visual Comparison Chart */}
      {data.length > 0 && (
        <div className="p-5 rounded-xl bg-zinc-900/70 border border-zinc-800 space-y-4">
          <div className="flex items-center gap-2">
            <BarChart3 size={16} className="text-indigo-400" />
            <h2 className="text-sm font-semibold text-white">Views vs Retention Comparison</h2>
          </div>
          <div className="space-y-3">
            {data.map((item, idx) => {
              const viewsPct = Math.round(((item.views || 0) / maxViews) * 100);
              const retentionPct = Math.min(100, Math.round(item.retentionPercent || 0));
              return (
                <div key={item.contentId || idx} className="space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-white font-medium truncate max-w-md">
                      {item.title} ({item.platform})
                    </span>
                    <span className="font-mono text-zinc-400">
                      {(item.views || 0).toLocaleString()} views | {retentionPct}% retention
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="h-2 rounded-full bg-zinc-950 overflow-hidden">
                      <div
                        className="h-full bg-indigo-500 rounded-full transition-all"
                        style={{ width: `${viewsPct}%` }}
                      />
                    </div>
                    <div className="h-2 rounded-full bg-zinc-950 overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 rounded-full transition-all"
                        style={{ width: `${retentionPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Audit Report Drawer / Result */}
      {auditReport && (
        <div className="p-5 rounded-xl bg-zinc-900/90 border border-indigo-500/30 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-indigo-300 text-xs font-semibold">
              <CheckCircle2 size={16} className="text-emerald-400" />
              <span>Algorithmic Performance Audit Report</span>
            </div>
            <button
              onClick={() => setAuditReport(null)}
              className="text-xs text-zinc-400 hover:text-white px-2 py-1 rounded bg-zinc-800 border border-zinc-700"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-lg bg-zinc-950 border border-zinc-800 space-y-2">
              <div className="font-semibold text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 size={14} />
                <span>What Succeeded (Measured Drivers)</span>
              </div>
              <ul className="space-y-1 text-zinc-300 list-disc pl-4">
                {(auditReport.whatWorked || []).map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-lg bg-zinc-950 border border-zinc-800 space-y-2">
              <div className="font-semibold text-amber-400 flex items-center gap-1.5">
                <AlertTriangle size={14} />
                <span>What Stalled (Observed Risks)</span>
              </div>
              <ul className="space-y-1 text-zinc-300 list-disc pl-4">
                {(auditReport.whatFailed || []).map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-lg bg-zinc-950 border border-zinc-800 space-y-2">
              <div className="font-semibold text-indigo-400">Patterns to Repeat</div>
              <ul className="space-y-1 text-zinc-300 list-disc pl-4">
                {(auditReport.repeatPatterns || []).map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-lg bg-zinc-950 border border-zinc-800 space-y-2">
              <div className="font-semibold text-purple-400">Recommended Next Tests (AI Hypotheses)</div>
              <ul className="space-y-1 text-zinc-300 list-disc pl-4">
                {(auditReport.nextTestRecommendations || []).map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Content Metrics Table */}
      <div className="p-5 rounded-xl bg-zinc-900/70 border border-zinc-800 space-y-4">
        <h2 className="text-sm font-semibold text-white">Audited Video Retention Benchmarks</h2>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-zinc-300">
            <thead className="text-[10px] uppercase font-mono bg-zinc-950 text-zinc-400 border-b border-zinc-800">
              <tr>
                <th className="py-2.5 px-3">Title & Platform</th>
                <th className="py-2.5 px-3">Views</th>
                <th className="py-2.5 px-3">Avg Retention</th>
                <th className="py-2.5 px-3">Engagement Rate</th>
                <th className="py-2.5 px-3">Likes</th>
                <th className="py-2.5 px-3">Shares</th>
                <th className="py-2.5 px-3">Diagnostic Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60 font-sans">
              {data.map((item, i) => (
                <tr key={item.contentId || i} className="hover:bg-zinc-800/30 transition-colors">
                  <td className="py-3 px-3">
                    <div className="font-medium text-white">{item.title}</div>
                    <div className="text-[10px] font-mono text-zinc-400 uppercase mt-0.5">
                      {item.platform}
                    </div>
                  </td>
                  <td className="py-3 px-3 font-mono font-medium">{item.views?.toLocaleString()}</td>
                  <td className="py-3 px-3 font-mono text-indigo-400 font-semibold">{item.retentionPercent}%</td>
                  <td className="py-3 px-3 font-mono text-emerald-400 font-semibold">{item.engagementRate}%</td>
                  <td className="py-3 px-3 font-mono">{item.likes?.toLocaleString()}</td>
                  <td className="py-3 px-3 font-mono">{item.shares?.toLocaleString()}</td>
                  <td className="py-3 px-3">
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono uppercase ${
                      (item.retentionPercent ?? 0) > 65
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                        : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                    }`}>
                      {(item.retentionPercent ?? 0) > 65 ? 'High Performer' : 'Needs Hook Revision'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
