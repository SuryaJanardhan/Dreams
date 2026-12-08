import React, { useEffect, useState } from 'react';
import {
  marketingApi,
  IdeaItem,
  ScriptData,
  QAReportData,
} from '../../services/marketingApi';
import {
  FileText,
  Film,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Video,
  Sliders,
  ShieldCheck,
  Edit3,
  Save,
  X,
  ThumbsUp,
  ThumbsDown,
  Palette,
} from 'lucide-react';

interface ContentStudioProps {
  onSwitchToManualEditor: () => void;
}

export const ContentStudioView: React.FC<ContentStudioProps> = ({ onSwitchToManualEditor }) => {
  const [ideas, setIdeas] = useState<IdeaItem[]>([]);
  const [selectedIdea, setSelectedIdea] = useState<IdeaItem | null>(null);
  const [selectedScript, setSelectedScript] = useState<ScriptData | null>(null);
  const [qaReport, setQaReport] = useState<QAReportData | null>(null);
  const [activeVersion, setActiveVersion] = useState<'fifteenSeconds' | 'thirtySeconds' | 'sixtySeconds'>('thirtySeconds');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [topicInput, setTopicInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  // Script Inline Editing
  const [isEditingScript, setIsEditingScript] = useState(false);
  const [editScriptText, setEditScriptText] = useState('');

  // Video Bridge State
  const [selectedTheme, setSelectedTheme] = useState<'' | 'whiteboard-editorial' | 'terminal-dark' | 'split-comparison'>('');
  const [videoStatus, setVideoStatus] = useState<{
    videoExists: boolean;
    videoUrl: string | null;
    progress: { stage?: string; status?: string; updatedAt?: string } | null;
  } | null>(null);
  const [isGeneratingVideo, setIsGeneratingVideo] = useState(false);

  const fetchIdeas = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await marketingApi.getIdeas();
      setIdeas(res);
      if (res.length > 0 && !selectedIdea && res[0]) {
        setSelectedIdea(res[0]);
      } else if (selectedIdea) {
        const refreshed = res.find((i) => i.id === selectedIdea.id);
        if (refreshed) setSelectedIdea(refreshed);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const fetchVideoStatus = async () => {
    try {
      const res = await marketingApi.getVideoStatus();
      setVideoStatus(
        res as {
          videoExists: boolean;
          videoUrl: string | null;
          progress: { stage?: string; status?: string; updatedAt?: string } | null;
        }
      );
    } catch {}
  };

  useEffect(() => {
    fetchIdeas();
    fetchVideoStatus();
    const interval = setInterval(fetchVideoStatus, 5000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    setIsEditingScript(false);
    if (selectedIdea) {
      marketingApi
        .getScript(selectedIdea.id)
        .then((s) => setSelectedScript(s))
        .catch(() => setSelectedScript(null));
      marketingApi
        .getQAReport(selectedIdea.id)
        .then((qa) => setQaReport(qa))
        .catch(() => setQaReport(null));
    }
  }, [selectedIdea?.id]);

  const handleGenerateIdeas = async () => {
    try {
      setActionLoading(true);
      setError(null);
      const res = await marketingApi.generateIdeas(topicInput || undefined);
      setIdeas(res.ideas);
      if (res.ideas.length > 0 && res.ideas[0]) {
        setSelectedIdea(res.ideas[0]);
      }
      setTopicInput('');
    } catch (err) {
      setError(`Idea generation failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleIdeaDecision = async (idea: IdeaItem, status: 'approved' | 'rejected') => {
    try {
      setActionLoading(true);
      setError(null);
      await marketingApi.updateIdeaStatus(idea.id, status);
      setStatusNote(`Marked "${idea.title}" as ${status}.`);
      await fetchIdeas();
    } catch (err) {
      setError(`Status update failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleWriteScript = async (idea: IdeaItem) => {
    try {
      setActionLoading(true);
      setError(null);
      const script = await marketingApi.writeScript(idea.id);
      setSelectedScript(script);
      await fetchIdeas();
    } catch (err) {
      setError(`Scriptwriting failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveScriptEdit = async () => {
    if (!selectedIdea || !selectedScript) return;
    try {
      setActionLoading(true);
      setError(null);
      const updated = await marketingApi.updateScript(selectedIdea.id, activeVersion, editScriptText);
      setSelectedScript(updated);
      setIsEditingScript(false);
      setStatusNote(`Saved manual edit to ${activeVersion} script.`);
    } catch (err) {
      setError(`Script edit failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleRunQA = async (idea: IdeaItem) => {
    try {
      setActionLoading(true);
      setError(null);
      const report = await marketingApi.evaluateQA(idea.id);
      setQaReport(report);
      setStatusNote(`QA Decision: ${report.decision}`);
    } catch (err) {
      setError(`QA audit failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setActionLoading(false);
    }
  };

  const handlePlanCreative = async (scriptId: string) => {
    try {
      setActionLoading(true);
      setError(null);
      await marketingApi.triggerVisualPlanning(scriptId);
      setStatusNote('Creative visual direction generated and attached to render pipeline.');
    } catch (err) {
      setError(`Creative planning failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleTriggerVideoPipeline = async (idea: IdeaItem) => {
    try {
      setIsGeneratingVideo(true);
      setError(null);
      const res = await marketingApi.generateVideo(
        idea.id,
        selectedTheme || undefined,
      );
      setStatusNote(res.message);
      await fetchVideoStatus();
      await fetchIdeas();
    } catch (err) {
      setError(`Video pipeline bridge failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIsGeneratingVideo(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-5 rounded-xl bg-gradient-to-r from-zinc-900 via-zinc-900 to-indigo-950/40 border border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-white tracking-tight">Content Studio</h1>
            <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 font-mono">
              Ideation, Script Editing, QA & Video Bridge
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1 max-w-xl">
            Develop concepts, review and edit multi-length scripts inline, run QA audits, and dispatch kinetic 60fps video rendering.
          </p>
        </div>

        <button
          onClick={onSwitchToManualEditor}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium border border-zinc-700 transition-colors"
        >
          <Sliders size={14} className="text-purple-400" />
          <span>Open Scene Editor</span>
        </button>
      </div>

      {statusNote && (
        <div className="p-3 rounded-lg bg-indigo-950/40 border border-indigo-500/30 text-indigo-300 text-xs flex items-center justify-between">
          <span>{statusNote}</span>
          <button onClick={() => setStatusNote(null)} className="text-zinc-400 hover:text-white">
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

      {/* Idea Generator Bar */}
      <div className="p-4 rounded-xl bg-zinc-900/70 border border-zinc-800 flex flex-col md:flex-row items-center gap-3">
        <input
          type="text"
          value={topicInput}
          onChange={(e) => setTopicInput(e.target.value)}
          placeholder="Enter custom focus topic or leave blank for strategic auto-ideation..."
          className="flex-1 w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3.5 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-indigo-500"
        />
        <button
          onClick={handleGenerateIdeas}
          disabled={actionLoading}
          className="w-full md:w-auto flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md shadow-indigo-600/20 transition-all disabled:opacity-50 shrink-0"
        >
          <Sparkles size={14} className={actionLoading ? 'animate-spin' : ''} />
          <span>{actionLoading ? 'Synthesizing...' : 'Generate Content Ideas'}</span>
        </button>
      </div>

      {/* Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Ideas Roster */}
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-semibold text-white">Content Ideas ({ideas.length})</span>
            <button onClick={fetchIdeas} className="text-zinc-400 hover:text-white text-xs flex items-center gap-1">
              <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
          </div>

          <div className="space-y-2.5 max-h-[760px] overflow-y-auto pr-1">
            {ideas.map((idea) => {
              const isSelected = selectedIdea?.id === idea.id;
              return (
                <div
                  key={idea.id}
                  onClick={() => setSelectedIdea(idea)}
                  className={`p-4 rounded-xl border cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-zinc-900 border-indigo-500/50 shadow-md ring-1 ring-indigo-500/30'
                      : 'bg-zinc-900/60 border-zinc-800 hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-purple-300">
                      {idea.recommendedPlatform}
                    </span>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono uppercase ${
                      idea.status === 'published' ? 'bg-emerald-500/10 text-emerald-400' :
                      idea.status === 'approved' ? 'bg-emerald-500/10 text-emerald-300' :
                      idea.status === 'rejected' ? 'bg-red-500/10 text-red-400' :
                      idea.status === 'in-production' ? 'bg-amber-500/10 text-amber-400' :
                      idea.status === 'scripted' ? 'bg-indigo-500/10 text-indigo-400' :
                      'bg-zinc-800 text-zinc-400'
                    }`}>
                      {idea.status}
                    </span>
                  </div>

                  <h3 className="text-xs font-bold text-white mt-2 leading-snug">{idea.title}</h3>
                  <p className="text-[11px] text-zinc-400 mt-1 line-clamp-2">{idea.mainMessage}</p>

                  <div className="mt-3 pt-2.5 border-t border-zinc-800/80 flex items-center justify-between text-[10px] text-zinc-400">
                    <span>Hook: "{idea.hook.slice(0, 40)}..."</span>
                    <span className="font-mono text-emerald-400 font-semibold">{idea.originalityScore}% Original</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Active Idea, Script Editor, QA Gate & Video Preview */}
        <div className="lg:col-span-7 space-y-5">
          {selectedIdea ? (
            <div className="p-5 rounded-xl bg-zinc-900/80 border border-zinc-800 space-y-5">
              {/* HITL Controls Header */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-indigo-400 uppercase tracking-wider font-mono">
                    Active Concept Review
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => handleIdeaDecision(selectedIdea, 'approved')}
                      disabled={actionLoading}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/60 text-emerald-300 border border-emerald-500/30 text-xs font-medium"
                    >
                      <ThumbsUp size={12} />
                      <span>Approve</span>
                    </button>
                    <button
                      onClick={() => handleIdeaDecision(selectedIdea, 'rejected')}
                      disabled={actionLoading}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-950/60 hover:bg-red-900/60 text-red-300 border border-red-500/30 text-xs font-medium"
                    >
                      <ThumbsDown size={12} />
                      <span>Reject</span>
                    </button>
                    <button
                      onClick={() => handleRunQA(selectedIdea)}
                      disabled={actionLoading}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 text-xs font-medium"
                    >
                      <ShieldCheck size={12} className="text-amber-400" />
                      <span>Run QA</span>
                    </button>
                    <select
                      value={selectedTheme}
                      onChange={(e) => setSelectedTheme(e.target.value as '' | 'whiteboard-editorial' | 'terminal-dark' | 'split-comparison')}
                      title="Visual Theme Preset"
                      className="bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1.5 text-[11px] text-zinc-200 focus:outline-none focus:border-indigo-500"
                    >
                      <option value="">Theme: Auto</option>
                      <option value="whiteboard-editorial">Whiteboard</option>
                      <option value="terminal-dark">Terminal Dark</option>
                      <option value="split-comparison">Split VS</option>
                    </select>
                    <button
                      onClick={() => handleTriggerVideoPipeline(selectedIdea)}
                      disabled={isGeneratingVideo}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-medium shadow-sm transition-colors"
                    >
                      <Film size={13} />
                      <span>{isGeneratingVideo ? 'Dispatching...' : 'Render Video'}</span>
                    </button>
                  </div>
                </div>

                <h2 className="text-base font-bold text-white">{selectedIdea.title}</h2>
                <div className="p-3 rounded-lg bg-zinc-950/60 border border-zinc-800 text-xs text-zinc-300 space-y-1">
                  <div><strong className="text-white">Target Audience:</strong> {selectedIdea.targetAudience}</div>
                  <div><strong className="text-white">Opening Hook:</strong> "{selectedIdea.hook}"</div>
                  <div><strong className="text-white">Audience Value:</strong> {selectedIdea.audienceValue}</div>
                </div>
              </div>

              {/* QA Decision Report */}
              {qaReport && (
                <div className="p-4 rounded-xl bg-zinc-950/90 border border-zinc-800 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white flex items-center gap-1.5">
                      <ShieldCheck size={14} className="text-indigo-400" />
                      <span>Quality Assurance Audit</span>
                    </span>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono uppercase font-bold ${
                      qaReport.decision === 'APPROVED' ? 'bg-emerald-500/15 text-emerald-400' :
                      qaReport.decision === 'NEEDS_REVISION' ? 'bg-amber-500/15 text-amber-400' :
                      'bg-red-500/15 text-red-400'
                    }`}>
                      {qaReport.decision}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-300">{qaReport.explanation}</p>
                  <div className="grid grid-cols-3 gap-2 pt-1 text-[10px] font-mono text-zinc-400">
                    <div>Script: <span className="text-white">{qaReport.scores.scriptQuality}</span></div>
                    <div>Factual: <span className="text-white">{qaReport.scores.factualAccuracy}</span></div>
                    <div>Authenticity: <span className="text-white">{qaReport.scores.authenticity}</span></div>
                  </div>
                </div>
              )}

              {/* Script Inspector & Inline Editor */}
              {selectedScript ? (
                <div className="space-y-4 pt-4 border-t border-zinc-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <FileText size={16} className="text-indigo-400" />
                      <span className="text-xs font-semibold text-white">Multi-Length Script</span>
                      <button
                        onClick={() => handlePlanCreative(selectedScript.id)}
                        disabled={actionLoading}
                        className="flex items-center gap-1 px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[10px] font-medium border border-zinc-700"
                      >
                        <Palette size={11} className="text-purple-400" />
                        <span>Plan Visuals</span>
                      </button>
                    </div>

                    <div className="flex items-center p-0.5 rounded-lg bg-zinc-950 border border-zinc-800">
                      {(['fifteenSeconds', 'thirtySeconds', 'sixtySeconds'] as const).map((ver) => (
                        <button
                          key={ver}
                          onClick={() => {
                            setActiveVersion(ver);
                            setIsEditingScript(false);
                          }}
                          className={`px-3 py-1 rounded-md text-[11px] font-medium transition-all ${
                            activeVersion === ver
                              ? 'bg-indigo-600 text-white font-semibold'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          {ver === 'fifteenSeconds' ? '15s' : ver === 'thirtySeconds' ? '30s' : '60s'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 space-y-3">
                    <div className="flex items-center justify-between text-[11px] text-zinc-400">
                      <span>Word count: {selectedScript.versions[activeVersion].wordCount} words</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-emerald-400">
                          {selectedScript.readingGradeLevel} | Auth: {selectedScript.authenticityScore}%
                        </span>
                        {!isEditingScript ? (
                          <button
                            onClick={() => {
                              setEditScriptText(selectedScript.versions[activeVersion].text);
                              setIsEditingScript(true);
                            }}
                            className="flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700"
                          >
                            <Edit3 size={11} />
                            <span>Edit</span>
                          </button>
                        ) : (
                          <div className="flex items-center gap-1">
                            <button
                              onClick={handleSaveScriptEdit}
                              className="flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white"
                            >
                              <Save size={11} />
                              <span>Save</span>
                            </button>
                            <button
                              onClick={() => setIsEditingScript(false)}
                              className="flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-800 text-zinc-300"
                            >
                              <X size={11} />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {isEditingScript ? (
                      <textarea
                        value={editScriptText}
                        onChange={(e) => setEditScriptText(e.target.value)}
                        rows={6}
                        className="w-full bg-zinc-900 border border-indigo-500/40 rounded-lg p-3 text-xs text-white focus:outline-none"
                      />
                    ) : (
                      <div className="text-xs text-white leading-relaxed font-sans whitespace-pre-wrap">
                        {selectedScript.versions[activeVersion].text}
                      </div>
                    )}

                    <div className="pt-2 border-t border-zinc-800 text-[11px] text-zinc-400">
                      <strong className="text-zinc-300">Visual Directions:</strong>{' '}
                      {selectedScript.versions[activeVersion].visualNotes}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-8 text-center text-zinc-400 text-xs border border-dashed border-zinc-800 rounded-xl space-y-2">
                  <FileText size={24} className="mx-auto text-zinc-500" />
                  <div>No script generated yet for this concept.</div>
                  <button
                    onClick={() => handleWriteScript(selectedIdea)}
                    disabled={actionLoading}
                    className="text-xs text-indigo-400 hover:text-indigo-300 font-medium"
                  >
                    Generate 15s, 30s, and 60s script variations
                  </button>
                </div>
              )}

              {/* Video Pipeline Monitor & Live Player */}
              <div className="pt-4 border-t border-zinc-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Video size={16} className="text-purple-400" />
                    <span className="text-xs font-semibold text-white">Dreams Video Engine Bridge</span>
                  </div>
                  {videoStatus?.progress && (
                    <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-indigo-300 font-mono">
                      Stage: {videoStatus.progress.stage || videoStatus.progress.status}
                    </span>
                  )}
                </div>

                {videoStatus?.videoExists ? (
                  <div className="space-y-3">
                    <div className="aspect-[9/16] max-w-xs mx-auto rounded-xl overflow-hidden bg-black border border-zinc-700 shadow-xl relative">
                      <video
                        controls
                        src={`${videoStatus.videoUrl || '/media/final.mp4'}?v=${videoStatus.progress?.updatedAt || ''}`}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="text-center text-xs text-emerald-400 font-medium">
                      Rendered video ready (output/final.mp4).
                    </div>
                  </div>
                ) : (
                  <div className="p-6 rounded-xl bg-zinc-950/80 border border-zinc-800 text-center space-y-2">
                    <Video size={24} className="mx-auto text-zinc-500" />
                    <div className="text-xs text-zinc-300 font-medium">No rendered output video detected yet.</div>
                    <p className="text-[11px] text-zinc-400 max-w-sm mx-auto">
                      Click "Render Video" above to run 60fps animation planning, Voicebox narration, and MP4 composition for "{selectedIdea.title}".
                    </p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="p-12 text-center text-zinc-400 text-xs border border-dashed border-zinc-800 rounded-xl">
              Select a content concept from the left panel to review, edit scripts, run QA, and render videos.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
