import React, { useEffect, useState } from 'react';
import { marketingApi } from '../../services/marketingApi';
import {
  MessageSquareHeart,
  TrendingUp,
  HelpCircle,
  Sparkles,
  RefreshCw,
  AlertCircle,
  ThumbsUp,
  MessageCircle,
  CheckCircle2,
} from 'lucide-react';

interface FeedbackItem {
  id: string;
  author: string;
  commentText: string;
  sentiment: string;
  theme: string;
  isQuestion: boolean;
}

export const AudienceView: React.FC = () => {
  const [feedback, setFeedback] = useState<FeedbackItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisReport, setAnalysisReport] = useState<unknown>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchFeedback = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await marketingApi.getAudience();
      setFeedback(res.feedback);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFeedback();
  }, []);

  const handleAnalyzeAudience = async () => {
    try {
      setAnalyzing(true);
      setError(null);
      const report = await marketingApi.analyzeAudience();
      setAnalysisReport(report);
      await fetchFeedback();
    } catch (err) {
      setError(`Audience analysis failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setAnalyzing(false);
    }
  };

  const positiveCount = feedback.filter((f) => f.sentiment === 'positive').length;
  const questionCount = feedback.filter((f) => f.isQuestion).length;
  const totalCount = feedback.length || 1;
  const positiveRatio = Math.round((positiveCount / totalCount) * 100);

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-5 rounded-xl bg-gradient-to-r from-zinc-900 via-zinc-900 to-indigo-950/40 border border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-white tracking-tight">Audience Intelligence</h1>
            <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 font-mono">
              Comment Mining & Feedback
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1 max-w-xl">
            Analyze genuine audience comments, extract recurring questions, and detect requested topics without hallucinating synthetic feedback.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchFeedback}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium border border-zinc-700 transition-colors"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Sync</span>
          </button>

          <button
            onClick={handleAnalyzeAudience}
            disabled={analyzing}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md shadow-indigo-600/20 transition-all disabled:opacity-50"
          >
            <Sparkles size={14} className={analyzing ? 'animate-spin' : ''} />
            <span>{analyzing ? 'Analyzing Sentiments...' : 'Run Audience Audit'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-950/40 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
          <AlertCircle size={15} className="text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Sentiment & Demographics KPI Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-zinc-900/80 border border-zinc-800">
          <div className="flex items-center justify-between text-zinc-400 text-xs">
            <span>Positive Sentiment</span>
            <ThumbsUp size={15} className="text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-white mt-2">{positiveRatio}%</div>
          <div className="text-[11px] text-zinc-400 mt-1">
            {positiveCount} of {feedback.length} comments positive
          </div>
        </div>

        <div className="p-4 rounded-xl bg-zinc-900/80 border border-zinc-800">
          <div className="flex items-center justify-between text-zinc-400 text-xs">
            <span>Inquiry & Question Rate</span>
            <HelpCircle size={15} className="text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-white mt-2">{questionCount}</div>
          <div className="text-[11px] text-zinc-400 mt-1">Direct questions from followers</div>
        </div>

        <div className="p-4 rounded-xl bg-zinc-900/80 border border-zinc-800">
          <div className="flex items-center justify-between text-zinc-400 text-xs">
            <span>Primary Audience Drivers</span>
            <TrendingUp size={15} className="text-indigo-400" />
          </div>
          <div className="text-sm font-bold text-white mt-2">Architecture & Workflows</div>
          <div className="text-[11px] text-zinc-400 mt-1">Highest comment density on practical breakdowns</div>
        </div>
      </div>

      {/* Analysis Report Modal / Drawer */}
      {analysisReport !== null && (
        <div className="p-5 rounded-xl bg-zinc-900/90 border border-indigo-500/30 shadow-xl space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-indigo-300 text-xs font-semibold">
              <CheckCircle2 size={16} className="text-emerald-400" />
              <span>Audience Intelligence Report Generated</span>
            </div>
            <button
              onClick={() => setAnalysisReport(null)}
              className="text-xs text-zinc-400 hover:text-white px-2 py-1 rounded bg-zinc-800 border border-zinc-700"
            >
              Close
            </button>
          </div>
          <pre className="p-4 rounded-lg bg-zinc-950 text-xs text-zinc-300 font-mono overflow-x-auto max-h-64 border border-zinc-800">
            {JSON.stringify(analysisReport, null, 2)}
          </pre>
        </div>
      )}

      {/* Comment Feed */}
      <div className="p-5 rounded-xl bg-zinc-900/70 border border-zinc-800 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Audience Discourse Feed</h2>
          <span className="text-xs text-zinc-400">{feedback.length} Analyzed Comments</span>
        </div>

        <div className="divide-y divide-zinc-800/80">
          {feedback.map((item) => (
            <div key={item.id} className="py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-white">{item.author}</span>
                  <span className={`text-[10px] px-2 py-0.2 rounded-full font-mono uppercase ${
                    item.sentiment === 'positive'
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                      : item.sentiment === 'negative'
                      ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                      : 'bg-zinc-800 text-zinc-400'
                  }`}>
                    {item.sentiment}
                  </span>
                  {item.isQuestion && (
                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-400 font-mono">
                      Question
                    </span>
                  )}
                </div>
                <p className="text-zinc-300 text-xs font-sans">"{item.commentText}"</p>
              </div>

              <div className="text-[11px] text-zinc-400 font-mono shrink-0">
                Theme: <span className="text-indigo-400 capitalize">{item.theme.replace(/_/g, ' ')}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
