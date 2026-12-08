import React, { useEffect, useState } from 'react';
import { marketingApi, ScheduledItem, IdeaItem, SocialAccountInfo } from '../../services/marketingApi';
import {
  Calendar as CalendarIcon,
  Plus,
  Clock,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';

export const CalendarView: React.FC = () => {
  const [schedule, setSchedule] = useState<ScheduledItem[]>([]);
  const [ideas, setIdeas] = useState<IdeaItem[]>([]);
  const [accounts, setAccounts] = useState<SocialAccountInfo[]>([]);
  const [viewMode, setViewMode] = useState<'week' | 'month' | 'list'>('week');
  const [platformFilter, setPlatformFilter] = useState<'all' | 'youtube' | 'instagram' | 'facebook'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [warningNote, setWarningNote] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  const [selectedIdeaId, setSelectedIdeaId] = useState('');
  const [title, setTitle] = useState('');
  const [platform, setPlatform] = useState<'youtube' | 'instagram' | 'facebook'>('youtube');
  const [scheduledTime, setScheduledTime] = useState(
    new Date(Date.now() + 86400000).toISOString().slice(0, 16)
  );
  const [caption, setCaption] = useState('');

  const fetchAll = async () => {
    try {
      setLoading(true);
      setError(null);
      const [schedRes, ideasRes, accRes] = await Promise.all([
        marketingApi.getCalendar(),
        marketingApi.getIdeas(),
        marketingApi.getSocialAccounts(),
      ]);
      setSchedule(schedRes);
      setIdeas(ideasRes);
      setAccounts(accRes.accounts);
      if (ideasRes.length > 0 && !selectedIdeaId && ideasRes[0]) {
        setSelectedIdeaId(ideasRes[0].id);
        setTitle(ideasRes[0].title);
        setCaption(ideasRes[0].mainMessage);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const handleIdeaSelect = (id: string) => {
    setSelectedIdeaId(id);
    const idea = ideas.find((i) => i.id === id);
    if (idea) {
      setTitle(idea.title);
      setCaption(idea.mainMessage);
    }
  };

  const handleAddPost = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setError(null);
      const created = (await marketingApi.addScheduledPost({
        contentId: selectedIdeaId || 'manual-custom',
        title,
        platform,
        scheduledTime: new Date(scheduledTime).toISOString(),
        status: 'scheduled',
        caption,
      })) as { warning?: string };
      if (created.warning) setWarningNote(created.warning);
      setShowAddModal(false);
      await fetchAll();
    } catch (err) {
      setError(`Failed to schedule post: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const filteredSchedule = schedule.filter((item) =>
    platformFilter === 'all' ? true : item.platform === platformFilter
  );

  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return d;
  });

  const monthDays = Array.from({ length: 28 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return d;
  });

  const targetAccountConfigured = accounts.find((a) => a.id === platform)?.configured;

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-5 rounded-xl bg-gradient-to-r from-zinc-900 via-zinc-900 to-indigo-950/40 border border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-white tracking-tight">Content Calendar</h1>
            <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 font-mono">
              Week / Month / List Distribution
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1 max-w-xl">
            Manage Shorts and Reels distribution across YouTube, Instagram, and Facebook with credential-gated scheduling.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchAll}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-medium border border-zinc-700 transition-colors"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Sync</span>
          </button>

          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md shadow-indigo-600/20 transition-all"
          >
            <Plus size={15} />
            <span>Schedule Post</span>
          </button>
        </div>
      </div>

      {warningNote && (
        <div className="p-3.5 rounded-lg bg-amber-950/40 border border-amber-500/30 text-amber-300 text-xs flex items-center justify-between">
          <span>{warningNote}</span>
          <button onClick={() => setWarningNote(null)} className="text-zinc-300 hover:text-white">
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

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center p-0.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs">
          {(['week', 'month', 'list'] as const).map((mode) => (
            <button
              key={mode}
              onClick={() => setViewMode(mode)}
              className={`px-3 py-1.5 rounded-md capitalize font-medium transition-colors ${
                viewMode === mode ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          {(['all', 'youtube', 'instagram', 'facebook'] as const).map((pf) => (
            <button
              key={pf}
              onClick={() => setPlatformFilter(pf)}
              className={`px-3 py-1.5 rounded-lg capitalize font-medium border transition-colors ${
                platformFilter === pf
                  ? 'bg-zinc-800 text-white border-zinc-700'
                  : 'text-zinc-400 border-transparent hover:text-zinc-200'
              }`}
            >
              {pf}
            </button>
          ))}
        </div>
      </div>

      {/* Add Schedule Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-lg bg-zinc-900 border border-zinc-800 rounded-xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">Add Scheduled Content</h2>
              <button onClick={() => setShowAddModal(false)} className="text-xs text-zinc-400 hover:text-white">
                Cancel
              </button>
            </div>

            {!targetAccountConfigured && (
              <div className="p-2.5 rounded-lg bg-amber-950/40 border border-amber-500/30 text-amber-300 text-[11px]">
                Selected platform ({platform}) does not have live API credentials configured. It will be saved as a draft.
              </div>
            )}

            <form onSubmit={handleAddPost} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-zinc-400 font-medium mb-1">Select Concept</label>
                <select
                  value={selectedIdeaId}
                  onChange={(e) => handleIdeaSelect(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                >
                  {ideas.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.title} ({i.recommendedPlatform})
                    </option>
                  ))}
                  <option value="custom">Custom Concept</option>
                </select>
              </div>

              <div>
                <label className="block text-zinc-400 font-medium mb-1">Post Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-400 font-medium mb-1">Platform</label>
                  <select
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value as 'youtube' | 'instagram' | 'facebook')}
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="youtube">YouTube Shorts</option>
                    <option value="instagram">Instagram Reels</option>
                    <option value="facebook">Facebook Reels</option>
                  </select>
                </div>

                <div>
                  <label className="block text-zinc-400 font-medium mb-1">Date & Time</label>
                  <input
                    type="datetime-local"
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    required
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-zinc-400 font-medium mb-1">Caption</label>
                <textarea
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  rows={3}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-3 py-2 rounded-lg bg-zinc-800 text-zinc-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium"
                >
                  Save to Schedule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Calendar Views */}
      {viewMode === 'week' && (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {weekDays.map((day, idx) => {
            const dayKey = day.toISOString().slice(0, 10);
            const items = filteredSchedule.filter((s) => s.scheduledTime.slice(0, 10) === dayKey);
            return (
              <div key={idx} className="p-3 rounded-xl bg-zinc-900/70 border border-zinc-800 min-h-[180px] space-y-2">
                <div className="flex items-center justify-between border-b border-zinc-800 pb-1.5">
                  <span className="text-[11px] font-semibold text-white">
                    {day.toLocaleDateString([], { weekday: 'short', day: 'numeric' })}
                  </span>
                  <span className="text-[10px] font-mono text-zinc-500">{items.length}</span>
                </div>
                <div className="space-y-1.5">
                  {items.map((item) => (
                    <div key={item.id} className="p-2 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px] space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="uppercase font-mono text-[9px] text-indigo-400">{item.platform}</span>
                        <span className="text-[9px] font-mono text-zinc-500">{item.status}</span>
                      </div>
                      <div className="font-medium text-white line-clamp-2">{item.title}</div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {viewMode === 'month' && (
        <div className="grid grid-cols-2 md:grid-cols-7 gap-2.5">
          {monthDays.map((day, idx) => {
            const dayKey = day.toISOString().slice(0, 10);
            const items = filteredSchedule.filter((s) => s.scheduledTime.slice(0, 10) === dayKey);
            return (
              <div key={idx} className="p-2.5 rounded-lg bg-zinc-900/70 border border-zinc-800 min-h-[110px] space-y-1.5">
                <div className="text-[10px] font-mono text-zinc-400">
                  {day.toLocaleDateString([], { month: 'short', day: 'numeric' })}
                </div>
                {items.map((item) => (
                  <div key={item.id} className="p-1.5 rounded bg-indigo-950/50 border border-indigo-500/30 text-[10px] text-white truncate">
                    [{item.platform}] {item.title}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}

      {viewMode === 'list' && (
        <div className="space-y-3">
          {filteredSchedule.length === 0 ? (
            <div className="p-12 text-center text-zinc-400 text-xs border border-dashed border-zinc-800 rounded-xl space-y-2">
              <CalendarIcon size={24} className="mx-auto text-zinc-500" />
              <div>No matching scheduled publications.</div>
            </div>
          ) : (
            filteredSchedule.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-xl bg-zinc-900/80 border border-zinc-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center text-indigo-400 shrink-0">
                    <CalendarIcon size={18} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-zinc-800 text-purple-300 font-semibold">
                        {item.platform}
                      </span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono uppercase ${
                        item.status === 'published' ? 'bg-emerald-500/10 text-emerald-400' :
                        item.status === 'draft' ? 'bg-amber-500/10 text-amber-400' :
                        'bg-zinc-800 text-zinc-400'
                      }`}>
                        {item.status}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-white mt-1">{item.title}</h3>
                    <p className="text-xs text-zinc-400 line-clamp-1 mt-0.5">{item.caption}</p>
                  </div>
                </div>
                <div className="text-xs text-zinc-400 flex items-center gap-1.5">
                  <Clock size={13} />
                  <span>{new Date(item.scheduledTime).toLocaleString()}</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
