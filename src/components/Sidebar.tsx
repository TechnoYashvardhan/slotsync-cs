import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import {
  Home,
  Search,
  CalendarRange,
  CalendarDays,
  BookOpen,
  Database,
  Sparkles,
  FileText,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Moon,
  Plus,
} from 'lucide-react';
import { SlotSyncLogo } from './ui/SlotSyncLogo';

export type NavTab = 'dashboard' | 'finder' | 'timeline' | 'weekly' | 'table' | 'data';

interface SidebarProps {
  activeTab: NavTab;
  onChangeTab: (tab: NavTab) => void;
  totalLectures: number;
  freeSlotsCount: number;
  theme?: 'dark' | 'light';
  collapsed: boolean;
  onToggleCollapse: () => void;
  onToggleTheme?: () => void;
  onOpenAIModal: () => void;
  onOpenBooking?: () => void;
  onExportPDF: () => void;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ElementType }[] = [
  { id: 'dashboard', label: 'Overview', icon: Home },
  { id: 'finder', label: 'Find Free Time', icon: Search },
  { id: 'timeline', label: 'Day Timeline', icon: CalendarRange },
  { id: 'weekly', label: 'Weekly View', icon: CalendarDays },
  { id: 'table', label: 'All Classes', icon: BookOpen },
  { id: 'data', label: 'Import & Edit', icon: Database },
];

export function Sidebar({
  activeTab,
  onChangeTab,
  totalLectures,
  freeSlotsCount,
  theme = 'dark',
  collapsed,
  onToggleCollapse,
  onToggleTheme,
  onOpenAIModal,
  onOpenBooking,
  onExportPDF,
}: SidebarProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        onToggleCollapse();
        return;
      }
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

      const idx = parseInt(e.key, 10) - 1;
      if (idx >= 0 && idx < NAV_ITEMS.length) {
        onChangeTab(NAV_ITEMS[idx].id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onChangeTab, onToggleCollapse]);

  return (
    <aside
      className={`hidden lg:flex fixed inset-y-0 left-0 z-40 flex-col justify-between bg-surface border-r border-line transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        collapsed ? 'w-[72px]' : 'w-[244px]'
      }`}
    >
      <div className="flex flex-col">
        {/* Brand */}
        <div
          className={`h-16 border-b border-line flex items-center ${
            collapsed ? 'justify-center px-0' : 'justify-between px-5'
          }`}
        >
          <button
            type="button"
            onClick={() => onChangeTab('dashboard')}
            className="flex items-center gap-2.5 group cursor-pointer"
            aria-label="SlotSync CS Home"
          >
            <div className="w-8 h-8 flex items-center justify-center flex-shrink-0 text-ink">
              <SlotSyncLogo size={26} />
            </div>
            {!collapsed && (
              <div className="text-left leading-tight">
                <div className="font-display font-semibold text-[16px] text-ink tracking-tight">
                  SlotSync
                </div>
                <div className="text-[11px] text-subtle">CS Department</div>
              </div>
            )}
          </button>

          {!collapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="p-1.5 rounded-md text-subtle hover:text-ink hover:bg-elevated transition-colors cursor-pointer"
              title="Collapse sidebar (Ctrl+B)"
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose size={15} />
            </button>
          )}
        </div>

        {/* Navigation */}
        <nav className={`space-y-1 pt-5 ${collapsed ? 'px-2.5' : 'px-3'}`} aria-label="Main navigation">
          {!collapsed && (
            <div className="px-3 pb-1.5 text-[11px] font-medium text-subtle">
              Schedule
            </div>
          )}

          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const badge =
              item.id === 'finder' && freeSlotsCount > 0
                ? freeSlotsCount
                : item.id === 'table' && totalLectures > 0
                ? totalLectures
                : null;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTab(item.id)}
                title={collapsed ? item.label : undefined}
                className={`relative w-full flex items-center rounded-lg text-[14px] transition-colors cursor-pointer group ${
                  collapsed ? 'justify-center h-10 px-0' : 'h-10 px-3 gap-3'
                } ${isActive ? 'text-ink font-semibold' : 'text-muted hover:text-ink font-medium'}`}
              >
                {isActive && (
                  <motion.div
                    layoutId="railActiveBg"
                    className="absolute inset-0 rounded-lg bg-elevated border border-line"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}

                <Icon
                  size={16}
                  strokeWidth={isActive ? 2.1 : 1.75}
                  className={`relative z-10 flex-shrink-0 ${
                    isActive ? 'text-signal' : 'text-subtle group-hover:text-ink'
                  }`}
                />

                {!collapsed && (
                  <span className="relative z-10 flex-1 text-left truncate">
                    {item.label}
                  </span>
                )}

                {!collapsed && badge !== null && (
                  <span
                    className={`relative z-10 font-mono text-[11px] tabular px-1.5 py-0.5 rounded-sm ${
                      item.id === 'finder'
                        ? 'text-open bg-open/12'
                        : 'text-subtle bg-sunken'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Actions */}
        <div className={`mt-6 pt-5 border-t border-line space-y-1 ${collapsed ? 'px-2.5' : 'px-3'}`}>
          {!collapsed && (
            <div className="px-3 pb-1.5 text-[11px] font-medium text-subtle">
              Quick actions
            </div>
          )}

          {onOpenBooking && (
            <button
              type="button"
              onClick={onOpenBooking}
              title={collapsed ? 'Book a session' : undefined}
              className={`w-full flex items-center rounded-lg text-[14px] font-medium text-muted hover:text-ink hover:bg-elevated transition-colors cursor-pointer ${
                collapsed ? 'justify-center h-9' : 'h-9 px-3 gap-3'
              }`}
            >
              <Plus size={16} className="text-signal flex-shrink-0" />
              {!collapsed && <span>Book a session</span>}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenAIModal}
            title={collapsed ? 'Schedule assistant' : undefined}
            className={`w-full flex items-center rounded-lg text-[14px] font-medium text-muted hover:text-ink hover:bg-elevated transition-colors cursor-pointer ${
              collapsed ? 'justify-center h-9' : 'h-9 px-3 gap-3'
            }`}
          >
            <Sparkles size={16} className="text-cobalt flex-shrink-0" />
            {!collapsed && <span>Assistant</span>}
          </button>

          <button
            type="button"
            onClick={onExportPDF}
            title={collapsed ? 'Print or save PDF' : undefined}
            className={`w-full flex items-center rounded-lg text-[14px] font-medium text-muted hover:text-ink hover:bg-elevated transition-colors cursor-pointer ${
              collapsed ? 'justify-center h-9' : 'h-9 px-3 gap-3'
            }`}
          >
            <FileText size={16} className="text-subtle flex-shrink-0" />
            {!collapsed && <span>Export PDF</span>}
          </button>
        </div>
      </div>

      {/* Bottom */}
      <div className={`border-t border-line py-3 space-y-2 ${collapsed ? 'px-2.5' : 'px-3'}`}>
        {onToggleTheme && (
          <button
            type="button"
            onClick={onToggleTheme}
            className={`w-full flex items-center rounded-lg text-[13px] font-medium text-muted hover:text-ink hover:bg-elevated border border-line transition-colors cursor-pointer ${
              collapsed ? 'justify-center h-9' : 'h-9 px-3 justify-between'
            }`}
            title={theme === 'dark' ? 'Switch to Reading Paper (light)' : 'Switch to Evening Slate (dark)'}
          >
            <span className="flex items-center gap-2.5">
              {theme === 'dark' ? (
                <Moon size={15} className="text-signal" />
              ) : (
                <Sun size={15} className="text-signal" />
              )}
              {!collapsed && (
                <span>{theme === 'dark' ? 'Evening Slate' : 'Reading Paper'}</span>
              )}
            </span>
          </button>
        )}

        {collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="w-full h-9 flex items-center justify-center rounded-lg text-subtle hover:text-ink hover:bg-elevated transition-colors cursor-pointer"
            title="Expand sidebar (Ctrl+B)"
            aria-label="Expand sidebar"
          >
            <PanelLeftOpen size={15} />
          </button>
        )}
      </div>
    </aside>
  );
}
