import React, { useEffect, useState } from 'react';
import {
  marketingApi,
  IdeaItem,
  ScriptData,
} from '../../services/marketingApi';
import {
  Lightbulb,
  FileText,
  Play,
  Film,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Clock,
  ArrowRight,
  RefreshCw,
  Video,
  Layers,
  ChevronRight,
  Sliders,
} from 'lucide-react';

interface ContentStudioProps {
  onSwitchToManualEditor: () => void;
}

export const ContentStudioView: React.FC<ContentStudioProps> = ({ onSwitchToManualEditor }) => {
  const [ideas, setIdeas] = useState<IdeaItem[]>([]);
  const [selectedIdea, setSelectedIdea] = useState<IdeaItem | null>(null);
  const [selectedScript, setSelectedScript] = useState<ScriptData | null>(null);
  const [activeVersion, setActiveVersion] = useState<'fifteenSeconds' | 'thirtySeconds' | 'sixtySeconds'>('thirtySeconds');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [topicInput, setTopicInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Video Bridge State
  const [videoStatus, setVideoStatus] = useState<{
    videoExists: boolean;
    videoUrl: string | null;
    progress: any;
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
      setVideoStatus(res);
    } catch {}
  };

  useEffect(() => {
    fetchIdeas();
    fetchVideoStatus();
    const interval = setInterval(fetchVideoStatus, 5000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (selectedIdea) {
      marketingApi
        .getScript(selectedIdea.id)
        .then((s) => setSelectedScript(s))
        .catch(() => setSelectedScript(null));
    }
  }, [selectedIdea]);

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

  const handleTriggerVideoPipeline = async (idea: IdeaItem) => {
    try {
      setIsGeneratingVideo(true);
      setError(null);
      await marketingApi.generateVideo(idea.id);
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
              Ideation, Scriptwriting & Video Bridge
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1 max-w-xl">
            Develop original content concepts, inspect multi-length conversational scripts, and trigger automated video rendering directly.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={onSwitchToManualEditor}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium border border-zinc-700 transition-colors"
          >
            <Sliders size={14} className="text-purple-400" />
            <span>Open Scene Editor</span>
          </button>
        </div>
      </div>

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

      {/* Two Column Workspace: Ideas Roster (Left) & Script / Video Studio (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Ideas List (5 cols) */}
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-semibold text-white">Content Ideas ({ideas.length})</span>
            <button onClick={fetchIdeas} className="text-zinc-400 hover:text-white text-xs flex items-center gap-1">
              <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
          </div>

          <div className="space-y-2.5 max-h-[720px] overflow-y-auto pr-1">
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

        {/* Right Column: Script Inspector & Video Generation Bridge (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          {selectedIdea ? (
            <div className="p-5 rounded-xl bg-zinc-900/80 border border-zinc-800 space-y-5">
              {/* Selected Idea Details */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-indigo-400 uppercase tracking-wider font-mono">
                    Active Idea Focus
                  </span>
                  <div className="flex items-center gap-2">
                    {!selectedScript && (
                      <button
                        onClick={() => handleWriteScript(selectedIdea)}
                        disabled={actionLoading}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition-colors"
                      >
                        <FileText size={13} />
                        <span>Write Multi-Length Script</span>
                      </button>
                    )}

                    <button
                      onClick={() => handleTriggerVideoPipeline(selectedIdea)}
                      disabled={isGeneratingVideo}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-medium shadow-sm transition-colors"
                    >
                      <Film size={13} />
                      <span>{isGeneratingVideo ? 'Dispatching...' : 'Render Video with Dreams'}</span>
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

              {/* Script Inspector */}
              {selectedScript ? (
                <div className="space-y-4 pt-4 border-t border-zinc-800">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <FileText size={16} className="text-indigo-400" />
                      <span className="text-xs font-semibold text-white">Multi-Length Script</span>
                    </div>

                    {/* Version Switcher Tabs */}
                    <div className="flex items-center p-0.5 rounded-lg bg-zinc-950 border border-zinc-800">
                      {(['fifteenSeconds', 'thirtySeconds', 'sixtySeconds'] as const).map((ver) => (
                        <button
                          key={ver}
                          onClick={() => setActiveVersion(ver)}
                          className={`px-3 py-1 rounded-md text-[11px] font-medium transition-all ${
                            activeVersion === ver
                              ? 'bg-indigo-600 text-white font-semibold'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          {ver === 'fifteenSeconds' ? '15s Reel' : ver === 'thirtySeconds' ? '30s Short' : '60s Video'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Active Script Content */}
                  <div className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 space-y-3">
                    <div className="flex items-center justify-between text-[11px] text-zinc-400">
                      <span>Word count: {selectedScript.versions[activeVersion].wordCount} words</span>
                      <span className="font-mono text-emerald-400">
                        Readability: {selectedScript.readingGradeLevel} | Auth: {selectedScript.authenticityScore}%
                      </span>
                    </div>

                    <div className="text-xs text-white leading-relaxed font-sans whitespace-pre-wrap">
                      {selectedScript.versions[activeVersion].text}
                    </div>

                    <div className="pt-2 border-t border-zinc-800 text-[11px] text-zinc-400">
                      <strong className="text-zinc-300">Visual Directions:</strong>{' '}
                      {selectedScript.versions[activeVersion].visualNotes}
                    </div>

                    <div className="pt-2 border-t border-zinc-800 text-[11px] text-zinc-400">
                      <strong className="text-zinc-300">Call To Action:</strong> {selectedScript.callToAction}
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
                    Click to generate 15s, 30s, and 60s script variations
                  </button>
                </div>
              )}

              {/* Video Generation Pipeline Status & Live Player */}
              <div className="pt-4 border-t border-zinc-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Video size={16} className="text-purple-400" />
                    <span className="text-xs font-semibold text-white">Dreams Video Engine Bridge</span>
                  </div>
                  <span className="text-[10px] text-zinc-400 font-mono">
                    Target: output/final.mp4
                  </span>
                </div>

                {videoStatus?.videoExists ? (
                  <div className="space-y-3">
                    <div className="aspect-[9/16] max-w-xs mx-auto rounded-xl overflow-hidden bg-black border border-zinc-700 shadow-xl relative">
                      <video
                        controls
                        src={videoStatus.videoUrl || '/media/final.mp4'}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="text-center text-xs text-emerald-400 font-medium">
                      Rendered video ready for preview and distribution.
                    </div>
                  </div>
                ) : (
                  <div className="p-6 rounded-xl bg-zinc-950/80 border border-zinc-800 text-center space-y-2">
                    <Video size={24} className="mx-auto text-zinc-500" />
                    <div className="text-xs text-zinc-300 font-medium">No rendered output video detected yet.</div>
                    <p className="text-[11px] text-zinc-400 max-w-sm mx-auto">
                      Click "Render Video with Dreams" above to trigger automated visual planning, Voicebox audio generation, and final MP4 composition.
                    </p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="p-12 text-center text-zinc-400 text-xs border border-dashed border-zinc-800 rounded-xl">
              Select a content concept from the left panel to inspect script variations and video rendering.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
