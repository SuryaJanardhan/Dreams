import React from 'react';
import {
  Settings,
  Cpu,
  ShieldCheck,
  Server,
  Database,
  Film,
  Zap,
} from 'lucide-react';

interface SettingsViewProps {
  onSwitchToManualEditor: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ onSwitchToManualEditor }) => {
  const providers = [
    {
      tier: 'Primary Tier',
      name: 'Cloudflare Workers AI',
      model: '@cf/google/gemma-4-26b-a4b-it',
      status: 'Active (Daily Quota Monitored)',
      latency: '~1.8s',
      notes: 'Executes initial inference; automatically falls back if 10k neuron limit reached.',
    },
    {
      tier: 'Fallback Tier 1',
      name: 'Google Gemini AI',
      model: 'gemini-2.5-flash',
      status: 'Active & Verified',
      latency: '~1.2s',
      notes: 'High-speed reasoning and structured JSON output fallback.',
    },
    {
      tier: 'Fallback Tier 2',
      name: 'Groq Cloud',
      model: 'qwen/qwen3.8-27b',
      status: 'Standby Ready',
      latency: '~0.4s',
      notes: 'Ultra-low latency LPU engine for fallback resilience.',
    },
  ];

  const environmentHealth = [
    { service: 'FFmpeg Video Compositor', status: 'Operational', path: '/usr/bin/ffmpeg' },
    { service: 'Voicebox TTS & Audio Engine', status: 'Operational', path: 'src/voicebox' },
    { service: 'Node.js Marketing Server', status: 'Online', path: 'http://localhost:4000/api' },
    { service: 'Video Output Storage', status: 'Ready', path: 'output/final.mp4' },
  ];

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-5 rounded-xl bg-gradient-to-r from-zinc-900 via-zinc-900 to-indigo-950/40 border border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-white tracking-tight">System Settings</h1>
            <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 font-mono">
              Provider Routing & Infra Health
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1 max-w-xl">
            Configure multi-tier AI model cascades, verify rendering pipeline binaries, and toggle between autonomous and manual scene editing modes.
          </p>
        </div>

        <button
          onClick={onSwitchToManualEditor}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-medium border border-zinc-700 transition-colors"
        >
          <Film size={14} className="text-purple-400" />
          <span>Open Manual Scene Studio</span>
        </button>
      </div>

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
          {providers.map((p, i) => (
            <div
              key={i}
              className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2 text-xs"
            >
              <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
                <span>{p.tier}</span>
                <span className="text-emerald-400 font-semibold">{p.latency}</span>
              </div>
              <div className="font-bold text-white text-sm">{p.name}</div>
              <div className="text-[11px] font-mono text-indigo-400">{p.model}</div>
              <p className="text-[11px] text-zinc-400 leading-snug pt-1">{p.notes}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Environment Infrastructure Status */}
      <div className="p-5 rounded-xl bg-zinc-900/70 border border-zinc-800 space-y-4">
        <div className="flex items-center gap-2">
          <Server size={16} className="text-purple-400" />
          <h2 className="text-sm font-semibold text-white">Local Infrastructure & Pipeline Health</h2>
        </div>

        <div className="divide-y divide-zinc-800/60 text-xs">
          {environmentHealth.map((item, i) => (
            <div key={i} className="py-2.5 flex items-center justify-between">
              <div>
                <span className="font-medium text-white">{item.service}</span>
                <div className="text-[11px] font-mono text-zinc-400 mt-0.5">{item.path}</div>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 font-mono uppercase font-semibold">
                {item.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
