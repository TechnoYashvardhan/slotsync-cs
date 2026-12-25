import React from 'react';
import {
  Search,
  Sparkles,
  Plus,
  Sun,
  Moon,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import type { NavTab } from './Sidebar';
import { MagneticButton } from './ui/MagneticButton';
import { SlotSyncLogo } from './ui/SlotSyncLogo';
import { ScrollProgressRail } from './ui/MotionCraft';
import { formatFriendlyDate } from '../utils/timeUtils';

interface TopBarProps {
  activeTab: NavTab;
  targetDate: string;
  conflictCount: number;
  theme?: 'dark' | 'light';
  sidebarCollapsed?: boolean;
  onToggleTheme?: () => void;
  onOpenCommand: () => void;
  onOpenAIModal: () => void;
  onOpenBooking?: () => void;
  onLoadDemo: () => void;
}

const TAB_LABELS: Record<NavTab, string> = {
  dashboard: 'Overview',
  finder: 'Find Free Time',
  timeline: 'Day Timeline',
  weekly: 'Weekly View',
  table: 'All Classes',
  data: 'Import & Edit',
};

export function TopBar({
  activeTab,
  targetDate,
  conflictCount,
  theme = 'dark',
  sidebarCollapsed = false,
  onToggleTheme,
  onOpenCommand,
  onOpenAIModal,
  onOpenBooking,
  onLoadDemo,
}: TopBarProps) {
  return (
    <header
      className={`sticky top-0 z-30 h-16 bg-canvas/88 backdrop-blur-md border-b border-line transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        sidebarCollapsed ? 'lg:pl-[72px]' : 'lg:pl-[244px]'
      }`}
    >
      <div className="h-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-10 flex items-center justify-between gap-3">
        {/* Left */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="lg:hidden w-7 h-7 flex items-center justify-center flex-shrink-0 text-ink">
            <SlotSyncLogo size={22} />
          </div>

          <div className="flex items-baseline gap-2.5 min-w-0">
            <span className="font-display font-medium text-[17px] text-ink truncate">
              {TAB_LABELS[activeTab]}
            </span>
            <span className="hidden md:inline text-[13px] text-subtle truncate">
              {formatFriendlyDate(targetDate)}
            </span>
          </div>
        </div>

        {/* Right */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenCommand}
            className="hidden md:flex items-center gap-2.5 h-9 px-3 rounded-lg bg-surface hover:bg-elevated border border-line text-[13px] text-muted hover:text-ink transition-colors cursor-pointer min-w-[190px] lg:min-w-[220px]"
          >
            <Search size={14} className="text-subtle flex-shrink-0" />
            <span className="flex-1 text-left truncate">Search schedule...</span>
            <kbd className="font-mono text-[10px] text-subtle bg-sunken border border-line px-1.5 py-0.5 rounded-xs">
              ⌘K
            </kbd>
          </button>

          <div
            className={`hidden xl:flex items-center gap-1.5 h-9 px-3 rounded-lg border text-[13px] font-medium ${
              conflictCount === 0
                ? 'border-open/25 bg-open/[0.1] text-open'
                : 'border-crimson/30 bg-crimson/[0.1] text-crimson'
            }`}
          >
            {conflictCount === 0 ? (
              <>
                <CheckCircle2 size={14} />
                <span>No clashes</span>
              </>
            ) : (
              <>
                <AlertTriangle size={14} />
                <span>
                  {conflictCount} clash{conflictCount === 1 ? '' : 'es'}
                </span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenCommand}
            className="md:hidden h-9 w-9 flex items-center justify-center rounded-lg border border-line bg-surface text-muted hover:text-ink cursor-pointer"
            aria-label="Search schedule"
          >
            <Search size={15} />
          </button>

          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              className="lg:hidden h-9 w-9 flex items-center justify-center rounded-lg border border-line bg-surface text-muted hover:text-ink cursor-pointer"
              aria-label="Switch reading theme"
            >
              {theme === 'dark' ? <Moon size={15} /> : <Sun size={15} />}
            </button>
          )}

          <button
            type="button"
            onClick={onLoadDemo}
            className="lg:hidden h-9 w-9 flex items-center justify-center rounded-lg border border-line bg-surface text-muted hover:text-ink cursor-pointer"
            title="Reset to default timetable"
            aria-label="Reset timetable"
          >
            <RefreshCw size={14} />
          </button>

          <button
            type="button"
            onClick={onOpenAIModal}
            className="h-9 px-3 flex items-center gap-1.5 rounded-lg border border-line bg-surface hover:bg-elevated text-[13px] font-medium text-ink transition-colors cursor-pointer"
          >
            <Sparkles size={14} className="text-cobalt" />
            <span className="hidden sm:inline">Assistant</span>
          </button>

          {onOpenBooking && (
            <MagneticButton
              type="button"
              strength={0.18}
              onClick={onOpenBooking}
              className="h-9 px-3.5 rounded-lg bg-signal hover:brightness-105 text-signal-ink text-[13px] font-semibold flex items-center gap-1.5 transition-[filter] shadow-signal-glow cursor-pointer"
            >
              <Plus size={15} strokeWidth={2.3} />
              <span className="hidden sm:inline">Book slot</span>
            </MagneticButton>
          )}
        </div>
      </div>

      {/* Scroll-linked terracotta reading progress rail */}
      <ScrollProgressRail />
    </header>
  );
}
