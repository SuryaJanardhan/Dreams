import React, { useEffect, useState } from 'react';
import { marketingApi } from '../../services/marketingApi';
import {
  Cpu,
  Server,
  Film,
  RefreshCw,
  AlertCircle,
  KeyRound,
  Activity,
} from 'lucide-react';

interface SettingsViewProps {
  onSwitchToManualEditor: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ onSwitchToManualEditor }) => {
  const [settingsData, setSettingsData] = useState<{
    providers: Array<{ tier: string; name: string; model: string; configured: boolean; notes: string }>;
    recentUsage: Array<{
      id: string;
      provider: string;
      model: string;
      estimatedTokens: number;
      durationMs: number;
      estimatedCostUsd: number;
      status: string;
      error?: string;
      timestamp: string;
    }>;
    authEnabled: boolean;
    binaries: { outputVideoReady: boolean; storePath: string };
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dashboardToken, setDashboardToken] = useState(() =>
    typeof window !== 'undefined' ? localStorage.getItem('dashboard_api_token') || '' : ''
  );
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await marketingApi.getProviderSettings();
      setSettingsData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleSaveToken = () => {
    if (dashboardToken.trim()) {
      localStorage.setItem('dashboard_api_token', dashboardToken.trim());
      setSavedMsg('Session token stored locally.');
    } else {
      localStorage.removeItem('dashboard_api_token');
      setSavedMsg('Session token cleared.');
    }
    setTimeout(() => setSavedMsg(null), 2500);
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-5 rounded-xl bg-gradient-to-r from-zinc-900 via-zinc-900 to-indigo-950/40 border border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-white tracking-tight">System Settings</h1>
            <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 font-mono">
              Live Provider Routing & Cost Telemetry
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1 max-w-xl">
            Inspect active AI provider cascade health, real LLM token/cost telemetry, security guardrails, and manual scene editor access.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchSettings}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium border border-zinc-700 transition-colors"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Sync</span>
          </button>

          <button
            onClick={onSwitchToManualEditor}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-medium border border-zinc-700 transition-colors"
          >
            <Film size={14} className="text-purple-400" />
            <span>Open Manual Scene Studio</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-950/40 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
          <AlertCircle size={15} className="text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Multi-Tier Provider Cascade */}
      <div className="p-5 rounded-xl bg-zinc-900/80 border border-zinc-800 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Cpu size={16} className="text-indigo-400" />
            <h2 className="text-sm font-semibold text-white">Multi-Tier AI Provider Cascade</h2>
          </div>
          <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-mono">
            Auto-Failover Enabled
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {(settingsData?.providers || []).map((p, i) => (
            <div key={i} className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2 text-xs">
              <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
                <span>{p.tier}</span>
                <span className={p.configured ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'}>
                  {p.configured ? 'Configured' : 'Missing Key'}
                </span>
              </div>
              <div className="font-bold text-white text-sm">{p.name}</div>
              <div className="text-[11px] font-mono text-indigo-400">{p.model}</div>
              <p className="text-[11px] text-zinc-400 leading-snug pt-1">{p.notes}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Dashboard Security Guard */}
      <div className="p-5 rounded-xl bg-zinc-900/70 border border-zinc-800 space-y-3 text-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound size={16} className="text-amber-400" />
            <h2 className="text-sm font-semibold text-white">Dashboard Write Authorization</h2>
          </div>
          <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono uppercase ${
            settingsData?.authEnabled
              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
              : 'bg-zinc-800 text-zinc-400'
          }`}>
            {settingsData?.authEnabled ? 'Token Guard Enforced' : 'Local Open Mode'}
          </span>
        </div>
        <p className="text-[11px] text-zinc-400">
          When <code className="text-zinc-300">DASHBOARD_API_TOKEN</code> is configured in server <code className="text-zinc-300">.env</code>, provide the operator token below to authorize mutating actions.
        </p>
        <div className="flex items-center gap-2">
          <input
            type="password"
            value={dashboardToken}
            onChange={(e) => setDashboardToken(e.target.value)}
            placeholder="Optional operator DASHBOARD_API_TOKEN..."
            className="flex-1 bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
          />
          <button
            onClick={handleSaveToken}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium"
          >
            Save Token
          </button>
        </div>
        {savedMsg && <div className="text-emerald-400 text-[11px]">{savedMsg}</div>}
      </div>

      {/* Recent AI Telemetry Calls */}
      <div className="p-5 rounded-xl bg-zinc-900/70 border border-zinc-800 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity size={16} className="text-purple-400" />
            <h2 className="text-sm font-semibold text-white">Recent AI Call Telemetry</h2>
          </div>
          <span className="text-[11px] font-mono text-zinc-400">
            Store: {settingsData?.binaries.storePath || 'data/marketing-db.json'}
          </span>
        </div>

        {(settingsData?.recentUsage || []).length === 0 ? (
          <div className="p-6 text-center text-zinc-400 text-xs border border-dashed border-zinc-800 rounded-lg">
            No LLM usage recorded yet. Trigger an agent or cycle to inspect real token, latency, and cost telemetry.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-zinc-300">
              <thead className="text-[10px] uppercase font-mono bg-zinc-950 text-zinc-400 border-b border-zinc-800">
                <tr>
                  <th className="py-2 px-3">Provider & Model</th>
                  <th className="py-2 px-3">Est. Tokens</th>
                  <th className="py-2 px-3">Latency</th>
                  <th className="py-2 px-3">Est. Cost</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60">
                {(settingsData?.recentUsage || []).map((u) => (
                  <tr key={u.id}>
                    <td className="py-2 px-3">
                      <div className="font-medium text-white">{u.provider}</div>
                      <div className="text-[10px] font-mono text-zinc-400">{u.model}</div>
                    </td>
                    <td className="py-2 px-3 font-mono">{u.estimatedTokens.toLocaleString()}</td>
                    <td className="py-2 px-3 font-mono">{u.durationMs} ms</td>
                    <td className="py-2 px-3 font-mono">${u.estimatedCostUsd.toFixed(5)}</td>
                    <td className="py-2 px-3">
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono uppercase ${
                        u.status === 'success'
                          ? 'bg-emerald-500/10 text-emerald-400'
                          : 'bg-red-500/10 text-red-400'
                      }`}>
                        {u.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
