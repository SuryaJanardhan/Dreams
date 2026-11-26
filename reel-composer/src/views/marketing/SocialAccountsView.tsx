import React, { useEffect, useState } from 'react';
import { marketingApi, SocialAccountInfo } from '../../services/marketingApi';
import {
  Share2,
  RefreshCw,
  Shield,
  AlertCircle,
  CheckCircle2,
  KeyRound,
} from 'lucide-react';

export const SocialAccountsView: React.FC = () => {
  const [accounts, setAccounts] = useState<SocialAccountInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAccounts = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await marketingApi.getSocialAccounts();
      setAccounts(res.accounts);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAccounts();
  }, []);

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-5 rounded-xl bg-gradient-to-r from-zinc-900 via-zinc-900 to-indigo-950/40 border border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-white tracking-tight">Social Accounts</h1>
            <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 font-mono">
              Live Environment Credential Check
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1 max-w-xl">
            Inspect verified server environment credential readiness for YouTube Shorts, Instagram Reels, and Facebook Reels. Secrets remain isolated on the server.
          </p>
        </div>

        <button
          onClick={fetchAccounts}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium border border-zinc-700 transition-colors"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          <span>Recheck Environment</span>
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-950/40 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
          <AlertCircle size={15} className="text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Account Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {accounts.map((platform) => (
          <div
            key={platform.id}
            className="p-5 rounded-xl bg-zinc-900/80 border border-zinc-800 hover:border-zinc-700 transition-all flex flex-col justify-between space-y-4"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between">
                <div className="w-10 h-10 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center text-indigo-400">
                  <Share2 size={18} />
                </div>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-mono uppercase font-semibold ${
                    platform.configured
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                      : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                  }`}
                >
                  {platform.configured ? 'Credentials Present' : 'Missing Keys'}
                </span>
              </div>

              <div>
                <h3 className="text-sm font-bold text-white">{platform.name}</h3>
                <div className="text-xs text-indigo-400 font-mono mt-0.5">{platform.accountIdentifier}</div>
              </div>

              <div className="p-3 rounded-lg bg-zinc-950/70 border border-zinc-800/80 text-xs space-y-2">
                <div className="flex items-start gap-2">
                  {platform.configured ? (
                    <CheckCircle2 size={14} className="text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <KeyRound size={14} className="text-amber-400 shrink-0 mt-0.5" />
                  )}
                  <span className="text-zinc-300 text-[11px] leading-snug">{platform.apiStatus}</span>
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-[10px] uppercase font-semibold text-zinc-400 tracking-wider">
                  Required Env Variables
                </div>
                <div className="flex flex-wrap gap-1">
                  {platform.requiredEnvVars.map((envVar) => (
                    <span
                      key={envVar}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-950 border border-zinc-800 text-zinc-300 font-mono"
                    >
                      {envVar}
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-[10px] uppercase font-semibold text-zinc-400 tracking-wider">
                  API Scopes
                </div>
                <div className="flex flex-wrap gap-1">
                  {platform.permissions.map((perm) => (
                    <span
                      key={perm}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 font-mono"
                    >
                      {perm}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-zinc-800 flex items-center justify-between text-[11px] text-zinc-400">
              <span className="flex items-center gap-1">
                <Shield size={12} className="text-emerald-400" />
                <span>Server-side only</span>
              </span>
              <span className="font-mono">{platform.category}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
