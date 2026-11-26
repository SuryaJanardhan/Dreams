import React, { useEffect, useState } from 'react';
import { marketingApi, ScheduledItem, IdeaItem } from '../../services/marketingApi';
import {
  Calendar as CalendarIcon,
  Plus,
  Clock,
  Share2,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Send,
} from 'lucide-react';

export const CalendarView: React.FC = () => {
  const [schedule, setSchedule] = useState<ScheduledItem[]>([]);
  const [ideas, setIdeas] = useState<IdeaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Form State
  const [selectedIdeaId, setSelectedIdeaId] = useState('');
  const [title, setTitle] = useState('');
  const [platform, setPlatform] = useState<'youtube' | 'instagram' | 'facebook'>('youtube');
  const [scheduledTime, setScheduledTime] = useState(
    new Date(Date.now() + 86400000).toISOString().slice(0, 16)
  );
  const [caption, setCaption] = useState('');

  const fetchScheduleAndIdeas = async () => {
    try {
      setLoading(true);
      setError(null);
      const [schedRes, ideasRes] = await Promise.all([
        marketingApi.getCalendar(),
        marketingApi.getIdeas(),
      ]);
      setSchedule(schedRes);
      setIdeas(ideasRes);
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
    fetchScheduleAndIdeas();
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
      await marketingApi.addScheduledPost({
        contentId: selectedIdeaId || 'manual-custom',
        title,
        platform,
        scheduledTime: new Date(scheduledTime).toISOString(),
        status: 'scheduled',
        caption,
      });
      setShowAddModal(false);
      await fetchScheduleAndIdeas();
    } catch (err) {
      setError(`Failed to schedule post: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-5 rounded-xl bg-gradient-to-r from-zinc-900 via-zinc-900 to-indigo-950/40 border border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-white tracking-tight">Content Calendar</h1>
            <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 font-mono">
              Shorts & Reels Queue
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1 max-w-xl">
            Automated publishing schedules across YouTube Shorts, Instagram Reels, and Facebook Reels with peak-time distribution windows.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchScheduleAndIdeas}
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

      {error && (
        <div className="p-3.5 rounded-lg bg-red-950/40 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
          <AlertCircle size={15} className="text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Add Schedule Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-lg bg-zinc-900 border border-zinc-800 rounded-xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">Add Scheduled Content</h2>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-xs text-zinc-400 hover:text-white"
              >
                Cancel
              </button>
            </div>

            <form onSubmit={handleAddPost} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-zinc-400 font-medium mb-1">Select Approved Concept</label>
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
                    onChange={(e) => setPlatform(e.target.value as any)}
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
                <label className="block text-zinc-400 font-medium mb-1">Caption / Description</label>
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

      {/* Schedule Timeline List */}
      <div className="space-y-3">
        {schedule.length === 0 ? (
          <div className="p-12 text-center text-zinc-400 text-xs border border-dashed border-zinc-800 rounded-xl space-y-2">
            <CalendarIcon size={24} className="mx-auto text-zinc-500" />
            <div>No scheduled publications yet.</div>
            <button
              onClick={() => setShowAddModal(true)}
              className="text-xs text-indigo-400 hover:underline"
            >
              Add a post to the calendar
            </button>
          </div>
        ) : (
          schedule.map((item) => (
            <div
              key={item.id}
              className="p-4 rounded-xl bg-zinc-900/80 border border-zinc-800 hover:border-zinc-700 transition-colors flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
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
                      item.status === 'published' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                      item.status === 'publishing' ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20' :
                      item.status === 'failed' ? 'bg-red-500/10 text-red-400 border border-red-500/20' :
                      'bg-zinc-800 text-zinc-400'
                    }`}>
                      {item.status}
                    </span>
                  </div>

                  <h3 className="text-sm font-bold text-white mt-1">{item.title}</h3>
                  <p className="text-xs text-zinc-400 line-clamp-1 mt-0.5">{item.caption}</p>
                </div>
              </div>

              <div className="flex items-center gap-4 shrink-0 text-xs">
                <div className="text-right">
                  <div className="text-white font-medium flex items-center gap-1.5">
                    <Clock size={13} className="text-zinc-400" />
                    <span>{new Date(item.scheduledTime).toLocaleDateString([], { month: 'short', day: 'numeric' })}</span>
                  </div>
                  <div className="text-[11px] text-zinc-400 font-mono">
                    {new Date(item.scheduledTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
