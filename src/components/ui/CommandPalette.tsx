import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Search,
  LayoutDashboard,
  Calendar,
  CalendarDays,
  Layers,
  Database,
  Sparkles,
  Plus,
  FileText,
  Sun,
  Moon,
  ArrowRight,
  CornerDownLeft,
} from 'lucide-react';
import type { NavTab } from '../Sidebar';

interface CommandItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: React.ElementType;
  action: () => void;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  theme: 'dark' | 'light';
  availableDates: string[];
  onNavigate: (tab: NavTab) => void;
  onSelectDate: (date: string) => void;
  onOpenAI: () => void;
  onOpenBooking: () => void;
  onExportPDF: () => void;
  onToggleTheme: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  theme,
  availableDates,
  onNavigate,
  onSelectDate,
  onOpenAI,
  onOpenBooking,
  onExportPDF,
  onToggleTheme,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const items: CommandItem[] = useMemo(() => {
    const base: CommandItem[] = [
      { id: 'nav-dashboard', group: 'Pages', label: 'Overview', hint: '1', icon: LayoutDashboard, action: () => onNavigate('dashboard') },
      { id: 'nav-finder', group: 'Pages', label: 'Find Free Time', hint: '2', icon: Search, action: () => onNavigate('finder') },
      { id: 'nav-timeline', group: 'Pages', label: 'Day Timeline', hint: '3', icon: Calendar, action: () => onNavigate('timeline') },
      { id: 'nav-weekly', group: 'Pages', label: 'Weekly View', hint: '4', icon: CalendarDays, action: () => onNavigate('weekly') },
      { id: 'nav-table', group: 'Pages', label: 'All Classes', hint: '5', icon: Layers, action: () => onNavigate('table') },
      { id: 'nav-data', group: 'Pages', label: 'Import & Edit', hint: '6', icon: Database, action: () => onNavigate('data') },
      { id: 'act-book', group: 'Actions', label: 'Book a new session', icon: Plus, action: onOpenBooking },
      { id: 'act-ai', group: 'Actions', label: 'Open schedule assistant', icon: Sparkles, action: onOpenAI },
      { id: 'act-pdf', group: 'Actions', label: 'Export timetable as PDF', icon: FileText, action: onExportPDF },
      {
        id: 'act-theme',
        group: 'Actions',
        label: theme === 'dark' ? 'Switch to Reading Paper (light)' : 'Switch to Evening Slate (dark)',
        icon: theme === 'dark' ? Sun : Moon,
        action: onToggleTheme,
      },
    ];

    availableDates.slice(0, 8).forEach((d) => {
      base.push({
        id: `date-${d}`,
        group: 'Jump to Date',
        label: d,
        hint: 'Set active date',
        icon: Calendar,
        action: () => {
          onSelectDate(d);
          onNavigate('timeline');
        },
      });
    });

    return base;
  }, [availableDates, theme, onNavigate, onSelectDate, onOpenAI, onOpenBooking, onExportPDF, onToggleTheme]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) => i.label.toLowerCase().includes(q) || i.group.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].action();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, filtered, activeIndex, onClose]);

  const grouped = useMemo(() => {
    const map = new Map<string, { item: CommandItem; flatIdx: number }[]>();
    filtered.forEach((item, flatIdx) => {
      const list = map.get(item.group) || [];
      list.push({ item, flatIdx });
      map.set(item.group, list);
    });
    return Array.from(map.entries());
  }, [filtered]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
          className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/55 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ type: 'spring', stiffness: 460, damping: 34 }}
            className="relative w-full max-w-xl rounded-xl bg-surface border border-line-strong shadow-float overflow-hidden"
          >
            {/* Search input */}
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-line">
              <Search className="w-4 h-4 text-subtle flex-shrink-0" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to a view, date, or command..."
                className="flex-1 bg-transparent text-sm text-ink placeholder:text-subtle focus:outline-none"
              />
              <kbd className="text-[10px] font-mono text-subtle bg-elevated border border-line px-1.5 py-0.5 rounded-xs">
                ESC
              </kbd>
            </div>

            {/* Results */}
            <div className="max-h-[52vh] overflow-y-auto py-2">
              {grouped.length === 0 ? (
                <div className="py-10 text-center text-xs text-subtle font-mono">
                  No commands match “{query}”
                </div>
              ) : (
                grouped.map(([group, entries]) => (
                  <div key={group} className="mb-1">
                    <div className="px-4 py-1.5 kicker">{group}</div>
                    {entries.map(({ item, flatIdx }) => {
                      const Icon = item.icon;
                      const isActive = flatIdx === activeIndex;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onMouseEnter={() => setActiveIndex(flatIdx)}
                          onClick={() => {
                            item.action();
                            onClose();
                          }}
                          className={`w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left text-[13px] transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-signal/12 text-ink'
                              : 'text-muted hover:text-ink'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <Icon
                              className={`w-4 h-4 flex-shrink-0 ${
                                isActive ? 'text-signal' : 'text-subtle'
                              }`}
                            />
                            <span className="truncate font-medium">{item.label}</span>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            {item.hint && (
                              <span className="text-[10px] font-mono text-subtle">
                                {item.hint}
                              </span>
                            )}
                            {isActive && (
                              <ArrowRight className="w-3.5 h-3.5 text-signal" />
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>

            {/* Footer */}
            <div className="px-4 py-2.5 border-t border-line bg-sunken/60 flex items-center justify-between text-[10px] font-mono text-subtle">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1">
                  <kbd className="px-1 bg-elevated border border-line rounded-xs">↑↓</kbd> Navigate
                </span>
                <span className="flex items-center gap-1">
                  <kbd className="px-1 bg-elevated border border-line rounded-xs inline-flex items-center">
                    <CornerDownLeft className="w-2.5 h-2.5" />
                  </kbd>
                  Run
                </span>
              </div>
              <span>SlotSync Command</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
