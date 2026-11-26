import React, { useEffect, useState } from 'react';
import { marketingApi, TrendItem } from '../../services/marketingApi';
import {
  TrendingUp,
  Search,
  ExternalLink,
  Sparkles,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  Clock,
  CheckCircle2,
} from 'lucide-react';

interface TrendViewProps {
  onNavigateToStudio: () => void;
}

export const TrendView: React.FC<TrendViewProps> = ({ onNavigateToStudio }) => {
  const [trends, setTrends] = useState<TrendItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [discovering, setDiscovering] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedLifecycle, setSelectedLifecycle] = useState<string>('all');
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const fetchTrends = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await marketingApi.getTrends();
      setTrends(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrends();
  }, []);

  const handleDiscover = async () => {
    try {
      setDiscovering(true);
      setError(null);
      setStatusMessage('Scanning permitted public feeds and discovering high-velocity topics...');
      const res = await marketingApi.discoverTrends(query || undefined);
      setTrends(res.trends);
      setStatusMessage(`Found ${res.trends.length} active trends.`);
      setQuery('');
    } catch (err) {
      setError(`Trend discovery failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setDiscovering(false);
    }
  };

  const handleConvertToIdea = async (trend: TrendItem) => {
    try {
      setStatusMessage(`Synthesizing concept from trend: "${trend.topic}"...`);
      await marketingApi.generateIdeas(trend.topic);
      setStatusMessage(`Idea created for "${trend.topic}". Navigating to Content Studio.`);
      setTimeout(() => {
        onNavigateToStudio();
      }, 800);
    } catch (err) {
      setError(`Idea conversion failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const filteredTrends = trends.filter((t) => {
    if (selectedLifecycle === 'all') return true;
    return t.lifecycle === selectedLifecycle;
  });

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-5 rounded-xl bg-gradient-to-r from-zinc-900 via-zinc-900 to-indigo-950/40 border border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-white tracking-tight">Trend Intelligence</h1>
            <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 font-mono">
              Live Discourse & Feeds
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1 max-w-xl">
            Detect rising audience discourse, score relevance against brand guidelines, and transform emerging conversations into original reels before saturation.
          </p>
        </div>

        <button
          onClick={fetchTrends}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium border border-zinc-700 transition-colors"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          <span>Refresh</span>
        </button>
      </div>

      {statusMessage && (
        <div className="p-3.5 rounded-lg bg-indigo-950/40 border border-indigo-500/30 text-indigo-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles size={15} className="text-indigo-400" />
            <span>{statusMessage}</span>
          </div>
          <button onClick={() => setStatusMessage(null)} className="text-zinc-400 hover:text-white text-xs">
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-lg bg-red-950/40 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
          <AlertCircle size={15} className="text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Discovery Input Bar */}
      <div className="p-4 rounded-xl bg-zinc-900/70 border border-zinc-800 flex flex-col md:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search size={15} className="absolute left-3.5 top-2.5 text-zinc-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search trend topic (e.g. AI workflows, micro-habits, software engineering)..."
            className="w-full bg-zinc-950 border border-zinc-700 rounded-lg pl-10 pr-3.5 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <button
          onClick={handleDiscover}
          disabled={discovering}
          className="w-full md:w-auto flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md shadow-indigo-600/20 transition-all disabled:opacity-50 shrink-0"
        >
          <TrendingUp size={14} className={discovering ? 'animate-spin' : ''} />
          <span>{discovering ? 'Scanning Discourse...' : 'Discover Trends Now'}</span>
        </button>
      </div>

      {/* Lifecycle Filter Pills */}
      <div className="flex items-center gap-2 text-xs">
        <span className="text-zinc-400 text-xs font-medium mr-1">Lifecycle:</span>
        {['all', 'emerging', 'peak', 'saturating', 'declining'].map((lc) => (
          <button
            key={lc}
            onClick={() => setSelectedLifecycle(lc)}
            className={`px-3 py-1 rounded-lg text-xs capitalize transition-colors ${
              selectedLifecycle === lc
                ? 'bg-zinc-800 text-white font-semibold border border-zinc-700'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {lc}
          </button>
        ))}
      </div>

      {/* Trends Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredTrends.map((trend) => (
          <div
            key={trend.id}
            className="p-5 rounded-xl bg-zinc-900/80 border border-zinc-800 hover:border-zinc-700 transition-all flex flex-col justify-between space-y-4"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <span
                  className={`text-[10px] uppercase font-mono px-2 py-0.5 rounded-full font-semibold ${
                    trend.lifecycle === 'emerging'
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                      : trend.lifecycle === 'peak'
                      ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
                      : trend.lifecycle === 'saturating'
                      ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                      : 'bg-zinc-800 text-zinc-400'
                  }`}
                >
                  {trend.lifecycle}
                </span>

                <span className="text-xs font-mono font-bold text-indigo-400">
                  {trend.relevanceScore}/100 Relevance
                </span>
              </div>

              <div>
                <h3 className="text-sm font-bold text-white tracking-tight">{trend.topic}</h3>
                <div className="text-[11px] text-zinc-400 mt-1 flex items-center gap-2">
                  <Clock size={12} />
                  <span>Discovered {new Date(trend.discoveryTimestamp).toLocaleDateString()}</span>
                  <span>•</span>
                  <a
                    href={trend.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-indigo-400 hover:underline flex items-center gap-1"
                  >
                    <span>Source</span>
                    <ExternalLink size={10} />
                  </a>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-zinc-950/70 border border-zinc-800/80 text-xs space-y-1.5">
                <div>
                  <strong className="text-zinc-300">Audience Evidence:</strong>{' '}
                  <span className="text-zinc-400">{trend.evidence}</span>
                </div>
                <div>
                  <strong className="text-zinc-300">Suggested Angle:</strong>{' '}
                  <span className="text-indigo-300">{trend.suggestedAngle}</span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between">
              <span className="text-[10px] text-zinc-400 font-mono">
                Tags: {trend.tags.join(', ')}
              </span>

              <button
                onClick={() => handleConvertToIdea(trend)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-medium border border-zinc-700 transition-colors"
              >
                <Sparkles size={12} className="text-indigo-400" />
                <span>Convert to Idea</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
