import React from 'react';
import {
  LayoutDashboard,
  Users,
  Clapperboard,
  TrendingUp,
  Calendar,
  Share2,
  MessageSquareHeart,
  BarChart3,
  Sparkles,
  Workflow,
  FlaskConical,
  Settings,
  Film,
  Zap,
} from 'lucide-react';

export type DashboardSection =
  | 'overview'
  | 'team'
  | 'studio'
  | 'trends'
  | 'calendar'
  | 'social'
  | 'audience'
  | 'analytics'
  | 'brand'
  | 'workflows'
  | 'experiments'
  | 'settings';

interface SidebarProps {
  activeSection: DashboardSection;
  onSelectSection: (section: DashboardSection) => void;
  onSwitchToManualEditor: () => void;
  activeAgentsCount?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  onSwitchToManualEditor,
  activeAgentsCount = 10,
}) => {
  const navItems: Array<{ id: DashboardSection; label: string; icon: React.ComponentType<{ size?: number; className?: string }> }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'team', label: 'AI Marketing Team', icon: Users },
    { id: 'studio', label: 'Content Studio', icon: Clapperboard },
    { id: 'trends', label: 'Trend Intelligence', icon: TrendingUp },
    { id: 'calendar', label: 'Content Calendar', icon: Calendar },
    { id: 'social', label: 'Social Accounts', icon: Share2 },
    { id: 'audience', label: 'Audience Intelligence', icon: MessageSquareHeart },
    { id: 'analytics', label: 'Analytics & Insights', icon: BarChart3 },
    { id: 'brand', label: 'Brand Identity', icon: Sparkles },
    { id: 'workflows', label: 'Automation Workflows', icon: Workflow },
    { id: 'experiments', label: 'Experiments', icon: FlaskConical },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <aside className="w-64 bg-zinc-950 border-r border-zinc-800 flex flex-col shrink-0 h-full select-none">
      {/* Brand Header */}
      <div className="h-16 border-b border-zinc-800 flex items-center justify-between px-5 bg-zinc-950/80 backdrop-blur-sm">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center font-bold text-white text-base shadow-sm">
            D
          </div>
          <div>
            <div className="font-semibold text-sm tracking-tight text-white leading-tight">Dreams OS</div>
            <div className="text-[10px] text-zinc-400 uppercase tracking-widest font-mono">Marketing Hub</div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
          <span>{activeAgentsCount} Live</span>
        </div>
      </div>

      {/* Navigation List */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
          Command Centre
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectSection(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-all text-left ${
                isActive
                  ? 'bg-indigo-600/15 text-indigo-300 border border-indigo-500/30 font-semibold shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60'
              }`}
            >
              <Icon size={16} className={isActive ? 'text-indigo-400' : 'text-zinc-400'} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Scene Studio Switcher Footer */}
      <div className="p-3 border-t border-zinc-800 bg-zinc-900/30 space-y-2">
        <div className="p-2.5 rounded-lg bg-zinc-900/80 border border-zinc-800 text-xs text-zinc-300">
          <div className="flex items-center gap-1.5 font-medium text-white mb-1">
            <Zap size={14} className="text-amber-400" />
            <span>Creative Bridge</span>
          </div>
          <p className="text-[11px] text-zinc-400 leading-snug">
            Manual Scene Editor preserves fine-tuned visual layout and SRT editing.
          </p>
        </div>

        <button
          onClick={onSwitchToManualEditor}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-medium transition-colors border border-zinc-700/60 shadow-sm"
        >
          <Film size={14} className="text-purple-400" />
          <span>Open Scene Studio</span>
        </button>
      </div>
    </aside>
  );
};
