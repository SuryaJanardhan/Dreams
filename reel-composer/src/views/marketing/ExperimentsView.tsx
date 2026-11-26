import React, { useEffect, useState } from 'react';
import { marketingApi, ExperimentItem } from '../../services/marketingApi';
import {
  FlaskConical,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  TrendingUp,
  Award,
} from 'lucide-react';

export const ExperimentsView: React.FC = () => {
  const [experiments, setExperiments] = useState<ExperimentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [proposing, setProposing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchExperiments = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await marketingApi.getExperiments();
      setExperiments(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExperiments();
  }, []);

  const handleProposeExperiment = async () => {
    try {
      setProposing(true);
      setError(null);
      await marketingApi.proposeExperiment();
      await fetchExperiments();
    } catch (err) {
      setError(`Experiment proposal failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setProposing(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-5 rounded-xl bg-gradient-to-r from-zinc-900 via-zinc-900 to-indigo-950/40 border border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-white tracking-tight">Growth Experiments</h1>
            <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 font-mono">
              Empirical A/B Optimization
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1 max-w-xl">
            Formulate falsifiable hypotheses for short-form video optimization: hook variations, pacing speeds, video lengths, and caption styles.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchExperiments}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium border border-zinc-700 transition-colors"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Sync</span>
          </button>

          <button
            onClick={handleProposeExperiment}
            disabled={proposing}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md shadow-indigo-600/20 transition-all disabled:opacity-50"
          >
            <Sparkles size={14} className={proposing ? 'animate-spin' : ''} />
            <span>{proposing ? 'Hypothesizing...' : 'Propose New Experiment'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-950/40 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
          <AlertCircle size={15} className="text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Experiments Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {experiments.map((exp) => (
          <div
            key={exp.id}
            className="p-5 rounded-xl bg-zinc-900/80 border border-zinc-800 hover:border-zinc-700 transition-all flex flex-col justify-between space-y-4"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between">
                <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-zinc-800 text-purple-300 font-semibold">
                  Variable: {exp.variableTested}
                </span>

                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-mono uppercase font-semibold ${
                    exp.status === 'completed'
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                      : 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
                  }`}
                >
                  {exp.status}
                </span>
              </div>

              <div>
                <h3 className="text-xs font-bold text-white tracking-tight leading-snug">
                  Hypothesis: {exp.hypothesis}
                </h3>
                <div className="text-[11px] text-zinc-400 mt-1">
                  Target Metric: <span className="text-indigo-400 font-medium">{exp.metricTargeted}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-3 rounded-lg bg-zinc-950 border border-zinc-800/80">
                  <div className="font-semibold text-zinc-400 text-[10px] uppercase font-mono mb-1">
                    Variant A (Baseline)
                  </div>
                  <div className="text-white text-xs">{exp.variantA}</div>
                </div>

                <div className="p-3 rounded-lg bg-zinc-950 border border-zinc-800/80">
                  <div className="font-semibold text-indigo-400 text-[10px] uppercase font-mono mb-1">
                    Variant B (Challenger)
                  </div>
                  <div className="text-white text-xs">{exp.variantB}</div>
                </div>
              </div>

              {exp.winner && (
                <div className="p-3 rounded-lg bg-emerald-950/30 border border-emerald-500/20 text-xs space-y-1">
                  <div className="flex items-center gap-1.5 text-emerald-400 font-semibold">
                    <Award size={14} />
                    <span>Winner Declared: {exp.winner}</span>
                  </div>
                  {exp.lessonsLearned && (
                    <p className="text-[11px] text-zinc-300">{exp.lessonsLearned}</p>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
