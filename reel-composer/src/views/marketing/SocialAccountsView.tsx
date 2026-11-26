import React, { useState } from 'react';
import {
  Share2,
  Video,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  RefreshCw,
  Shield,
  Key,
} from 'lucide-react';

interface SocialPlatform {
  id: 'youtube' | 'instagram' | 'facebook';
  name: string;
  category: string;
  handle: string;
  connected: boolean;
  followers: number;
  lastPostDate: string;
  permissions: string[];
  apiStatus: string;
}

export const SocialAccountsView: React.FC = () => {
  const [platforms, setPlatforms] = useState<SocialPlatform[]>([
    {
      id: 'youtube',
      name: 'YouTube Shorts',
      category: 'Short-Form Video',
      handle: '@DreamsEngineOfficial',
      connected: true,
      followers: 14850,
      lastPostDate: '2026-11-25T14:30:00Z',
      permissions: ['youtube.upload', 'youtube.readonly'],
      apiStatus: 'OAuth2 Token Active (Google Cloud API)',
    },
    {
      id: 'instagram',
      name: 'Instagram Reels',
      category: 'Mobile Video & Stories',
      handle: '@dreams.marketing.ai',
      connected: true,
      followers: 28400,
      lastPostDate: '2026-11-24T18:00:00Z',
      permissions: ['instagram_basic', 'instagram_content_publish'],
      apiStatus: 'Graph API Token Active (Meta for Developers)',
    },
    {
      id: 'facebook',
      name: 'Facebook Reels',
      category: 'Social Page Distribution',
      handle: 'Dreams Intelligence Page',
      connected: false,
      followers: 6200,
      lastPostDate: '2026-11-20T10:15:00Z',
      permissions: ['pages_manage_posts', 'publish_video'],
      apiStatus: 'Token Renewal Pending',
    },
  ]);

  const handleToggleConnect = (id: string) => {
    setPlatforms((prev) =>
      prev.map((p) => {
        if (p.id === id) {
          const newStatus = !p.connected;
          return {
            ...p,
            connected: newStatus,
            apiStatus: newStatus ? 'Connected via Active Session' : 'Disconnected by Operator',
          };
        }
        return p;
      })
    );
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-5 rounded-xl bg-gradient-to-r from-zinc-900 via-zinc-900 to-indigo-950/40 border border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-white tracking-tight">Social Accounts</h1>
            <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 font-mono">
              Distribution Channels
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1 max-w-xl">
            Manage official API credentials, publication permissions, and channel connections across YouTube, Instagram, and Facebook.
          </p>
        </div>
      </div>

      {/* Account Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {platforms.map((platform) => (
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
                    platform.connected
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                      : 'bg-zinc-800 text-zinc-400'
                  }`}
                >
                  {platform.connected ? 'Connected' : 'Offline'}
                </span>
              </div>

              <div>
                <h3 className="text-sm font-bold text-white">{platform.name}</h3>
                <div className="text-xs text-indigo-400 font-mono mt-0.5">{platform.handle}</div>
              </div>

              <div className="p-3 rounded-lg bg-zinc-950/70 border border-zinc-800/80 text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-zinc-400">Audience:</span>
                  <span className="text-white font-mono font-medium">{platform.followers.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">Last Publication:</span>
                  <span className="text-zinc-300">
                    {new Date(platform.lastPostDate).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                  </span>
                </div>
                <div className="flex justify-between text-[11px] pt-1 border-t border-zinc-800/80">
                  <span className="text-zinc-400">API Health:</span>
                  <span className="text-zinc-300 truncate max-w-[140px]">{platform.apiStatus}</span>
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-[10px] uppercase font-semibold text-zinc-400 tracking-wider">
                  OAuth Permissions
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

            <div className="pt-3 border-t border-zinc-800 flex items-center justify-between">
              <span className="text-[11px] text-zinc-400 flex items-center gap-1">
                <Shield size={12} className="text-emerald-400" />
                <span>Encrypted Keys</span>
              </span>

              <button
                onClick={() => handleToggleConnect(platform.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  platform.connected
                    ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border-zinc-700'
                    : 'bg-indigo-600 hover:bg-indigo-500 text-white border-indigo-500'
                }`}
              >
                {platform.connected ? 'Disconnect' : 'Connect Account'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
