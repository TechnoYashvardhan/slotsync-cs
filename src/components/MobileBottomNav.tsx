import React from 'react';
import { motion } from 'motion/react';
import {
  Home,
  Search,
  CalendarRange,
  CalendarDays,
  BookOpen,
  Database,
} from 'lucide-react';
import type { NavTab } from './Sidebar';

interface MobileBottomNavProps {
  activeTab: NavTab;
  onChangeTab: (tab: NavTab) => void;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ElementType }[] = [
  { id: 'dashboard', label: 'Home', icon: Home },
  { id: 'finder', label: 'Free', icon: Search },
  { id: 'timeline', label: 'Day', icon: CalendarRange },
  { id: 'weekly', label: 'Week', icon: CalendarDays },
  { id: 'table', label: 'List', icon: BookOpen },
  { id: 'data', label: 'Data', icon: Database },
];

export function MobileBottomNav({ activeTab, onChangeTab }: MobileBottomNavProps) {
  return (
    <nav
      aria-label="Mobile navigation"
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-surface/95 backdrop-blur-xl border-t border-line px-1 pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex items-center justify-around py-1.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeTab(item.id)}
              className={`relative flex-1 min-w-0 flex flex-col items-center gap-0.5 px-1 py-1.5 rounded-lg transition-colors cursor-pointer ${
                isActive ? 'text-signal' : 'text-subtle'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="mobileTopRule"
                  className="absolute -top-1.5 left-3 right-3 h-[2px] bg-signal rounded-full"
                  transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                />
              )}
              <Icon size={18} strokeWidth={isActive ? 2.1 : 1.7} />
              <span className="text-[11px] font-medium truncate">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
