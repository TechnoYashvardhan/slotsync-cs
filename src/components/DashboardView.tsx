import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Search,
  CalendarRange,
  CalendarDays,
  BookOpen,
  Database,
  Sparkles,
  ArrowRight,
  Plus,
  ChevronDown,
  Clock,
  Utensils,
  ShieldCheck,
  Keyboard,
  FileSpreadsheet,
  Users,
} from 'lucide-react';
import type { ScheduleRow } from '../types/schedule';
import type { NavTab } from './Sidebar';
import { countScheduleConflicts } from '../utils/scheduleEngine';
import { PrecisionDayRuler } from './ui/PrecisionDayRuler';
import { CountUpNumber } from './ui/CountUpNumber';
import { MagneticButton } from './ui/MagneticButton';
import {
  DrawnRule,
  EASE_EXPO,
  MaskedTextReveal,
  ScrollParallax,
  SPRING_TACTILE,
  SpotlightCard,
} from './ui/MotionCraft';

interface DashboardViewProps {
  schedule: ScheduleRow[];
  targetDate: string;
  allBatches: string[];
  allTeachers: string[];
  allVenues: string[];
  availableDates: string[];
  commonFreeSlotsCount: number;
  onNavigate: (tab: NavTab) => void;
  onOpenAIModal: () => void;
  onOpenBooking: (slot?: { date: string; startMinutes: number; endMinutes: number; batch?: string }) => void;
  onExportPDF: () => void;
}

const FEATURES: {
  id: NavTab | 'ai';
  title: string;
  description: string;
  action: string;
  icon: React.ElementType;
}[] = [
  {
    id: 'finder',
    title: 'Find Free Time',
    description:
      'Pick one batch or several together and immediately see open hours that fit your duration—already accounting for lunch and walking gaps.',
    action: 'Search open slots',
    icon: Search,
  },
  {
    id: 'timeline',
    title: 'Day Timeline',
    description:
      'See every batch, faculty member, and lab across the day side by side. Try hypothetical slots before committing them.',
    action: 'Open timeline',
    icon: CalendarRange,
  },
  {
    id: 'weekly',
    title: 'Weekly View',
    description:
      'Read Monday through Saturday as calm daily sheets or switch to the classic period matrix when you want to print it.',
    action: 'Browse the week',
    icon: CalendarDays,
  },
  {
    id: 'table',
    title: 'All Classes',
    description:
      'Search every lecture by teacher, lab, subject, or semester. Edit times directly in the table with built-in clash checks.',
    action: 'Open directory',
    icon: BookOpen,
  },
  {
    id: 'data',
    title: 'Import & Edit',
    description:
      'Drop in a CSV timetable, tweak rows in place, edit raw text directly, or export clean PDF reports whenever the term changes.',
    action: 'Manage data',
    icon: Database,
  },
  {
    id: 'ai',
    title: 'Schedule Assistant',
    description:
      'Ask plain questions like “when is BCA Lab free?” or draft a quick student circular without digging through spreadsheets.',
    action: 'Ask assistant',
    icon: Sparkles,
  },
];

const HABITS = [
  {
    icon: Clock,
    title: 'Five minutes between classes',
    text: 'Room changes take time, so consecutive lectures keep a built-in 5-minute buffer.',
  },
  {
    icon: Utensils,
    title: 'Protected lunch break',
    text: 'From 10:30 to 11:45 AM is reserved every day so nothing gets booked over lunch.',
  },
  {
    icon: ShieldCheck,
    title: 'Automatic clash checks',
    text: 'Teachers, labs, and student batches are checked together before any new class is saved.',
  },
  {
    icon: Users,
    title: 'Combined batch sessions',
    text: 'Select multiple semesters at once to find a common hour for seminars or workshops.',
  },
  {
    icon: Keyboard,
    title: 'Quick keyboard navigation',
    text: 'Hit ⌘K to search anything, 1–6 to switch pages, or Ctrl+B to tuck the sidebar away.',
  },
  {
    icon: FileSpreadsheet,
    title: 'Saved right in your browser',
    text: 'Changes persist automatically on this device, and you can export CSV or PDF copies anytime.',
  },
];

const FAQS = [
  {
    q: 'How are free time slots calculated?',
    a: 'All scheduled lectures for the batches you select are padded with a 5-minute buffer, merged with the 10:30–11:45 AM lunch break, and subtracted from the 8:00 AM–5:00 PM day.',
  },
  {
    q: 'Does the clash count update automatically?',
    a: 'Yes. Both the Overview summary and the top bar scan every date in your schedule live for overlapping teachers, rooms, batches, or lunch-break bookings.',
  },
  {
    q: 'Can I make changes without re-uploading a CSV?',
    a: 'Yes—head to Import & Edit to update individual rows, add a class, duplicate an existing period, or paste raw CSV text directly.',
  },
  {
    q: 'How do repeating weekly bookings handle future clashes?',
    a: 'When you repeat a session across 2, 4, 8, or 12 weeks, every future date is checked before saving and any conflict is listed week by week.',
  },
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  schedule,
  targetDate,
  allBatches,
  allTeachers,
  allVenues,
  availableDates,
  commonFreeSlotsCount,
  onNavigate,
  onOpenAIModal,
  onOpenBooking,
  onExportPDF,
}) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const metrics = useMemo(() => {
    const totalMinutes = schedule.reduce(
      (acc, r) => acc + Math.max(0, r.endMinutes - r.startMinutes),
      0
    );
    const conflictStats = countScheduleConflicts(schedule);
    return {
      totalClasses: schedule.length,
      totalHours: Math.round(totalMinutes / 60),
      conflictCount: conflictStats.total,
    };
  }, [schedule]);

  return (
    <div className="space-y-16 lg:space-y-22 pb-16">
      {/* ─── Hero ─── */}
      <section className="pt-3 lg:pt-8 space-y-10">
        <div className="max-w-3xl space-y-5">
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: EASE_EXPO }}
            className="text-[14px] text-muted font-medium"
          >
            Department of Computer Science · Monday to Saturday, 8 AM – 5 PM
          </motion.p>

          <h1 className="font-display font-medium text-[clamp(2.1rem,4.7vw,3.95rem)] leading-[1.08] tracking-[-0.025em] text-ink">
            <MaskedTextReveal
              text="Plan a calmer week for every batch, teacher, and lab."
              delay={0.06}
              stagger={0.048}
            />
          </h1>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.36, ease: EASE_EXPO }}
            className="text-[17px] text-muted leading-[1.6] max-w-2xl"
          >
            Spot empty hours between lectures, catch room clashes before they disrupt a class, and keep the whole department timetable easy to read.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.46, ease: EASE_EXPO }}
            className="flex flex-wrap items-center gap-3 pt-2"
          >
            <MagneticButton
              type="button"
              onClick={() => onNavigate('finder')}
              className="h-11 px-5 rounded-lg bg-signal hover:brightness-105 text-signal-ink text-[14px] font-semibold inline-flex items-center gap-2 shadow-signal-glow transition-[filter] cursor-pointer active:scale-[0.97]"
            >
              <Search className="w-4 h-4" />
              <span>Find free time</span>
            </MagneticButton>

            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              transition={SPRING_TACTILE}
              onClick={() => onNavigate('weekly')}
              className="h-11 px-5 rounded-lg bg-surface hover:bg-elevated border border-line-strong text-ink text-[14px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <CalendarDays className="w-4 h-4 text-muted" />
              <span>View weekly routine</span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ x: 2 }}
              whileTap={{ scale: 0.97 }}
              transition={SPRING_TACTILE}
              onClick={() =>
                onOpenBooking({
                  date: targetDate,
                  startMinutes: 495,
                  endMinutes: 555,
                  batch: allBatches[0],
                })
              }
              className="h-11 px-3 text-[14px] font-medium text-muted hover:text-ink inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 text-signal" />
              <span>Book a session</span>
            </motion.button>
          </motion.div>
        </div>

        {/* Calm Summary Strip with self-drawing borders */}
        <div className="space-y-5">
          <DrawnRule delay={0.35} />
          <div className="flex flex-wrap items-center gap-x-8 gap-y-4 py-1">
            {[
              { value: metrics.totalClasses, label: 'lectures scheduled' },
              { value: allBatches.length, label: 'student batches' },
              { value: allTeachers.length, label: 'faculty members' },
              { value: allVenues.length, label: 'labs available' },
              { value: metrics.totalHours, suffix: ' hrs', label: 'teaching load' },
              {
                value: metrics.conflictCount,
                label: metrics.conflictCount === 0 ? 'clashes found' : 'clashes to review',
                tone: metrics.conflictCount === 0 ? 'text-open' : 'text-crimson',
              },
            ].map((stat, i) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.42 + i * 0.05, ease: EASE_EXPO }}
                className="flex items-baseline gap-2"
              >
                <span
                  className={`font-display font-semibold text-2xl sm:text-[28px] leading-none tabular ${
                    stat.tone || 'text-ink'
                  }`}
                >
                  <CountUpNumber value={stat.value} suffix={stat.suffix || ''} />
                </span>
                <span className="text-[14px] text-muted">{stat.label}</span>
              </motion.div>
            ))}
          </div>
          <DrawnRule delay={0.5} />
        </div>

        {/* Interactive day overview with gentle scroll parallax */}
        <ScrollParallax offset={14} className="space-y-3">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.55 }}
            className="flex flex-wrap items-baseline justify-between gap-2 text-[13px] text-muted"
          >
            <span>
              Currently showing <strong className="text-ink font-medium">{availableDates.length} dates</strong> ·{' '}
              <strong className="text-open font-medium">{commonFreeSlotsCount} open</strong>{' '}
              {commonFreeSlotsCount === 1 ? 'window' : 'windows'} on the selected day
            </span>
          </motion.div>

          <PrecisionDayRuler
            schedule={schedule}
            targetDate={targetDate}
            allVenuesCount={allVenues.length}
            onSelectSlot={(startMin) =>
              onOpenBooking({
                date: targetDate,
                startMinutes: startMin,
                endMinutes: Math.min(1020, startMin + 60),
                batch: allBatches[0],
              })
            }
          />
        </ScrollParallax>
      </section>

      {/* ─── Workspace Spotlight Cards ─── */}
      <section className="space-y-7">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.6, ease: EASE_EXPO }}
          className="flex flex-col sm:flex-row sm:items-end justify-between gap-3"
        >
          <div className="space-y-1.5">
            <h2 className="font-display font-medium text-2xl sm:text-[32px] text-ink leading-tight">
              Around the department
            </h2>
            <p className="text-[15px] text-muted">
              Jump straight to the view you need for today’s work.
            </p>
          </div>
          <motion.button
            type="button"
            whileHover={{ x: 3 }}
            transition={SPRING_TACTILE}
            onClick={onExportPDF}
            className="text-[14px] font-medium text-signal hover:underline inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
          >
            Save timetable as PDF
            <ArrowRight className="w-4 h-4" />
          </motion.button>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map((item, idx) => {
            const Icon = item.icon;
            return (
              <SpotlightCard
                key={item.id}
                as="button"
                type="button"
                delay={idx * 0.055}
                onClick={() => (item.id === 'ai' ? onOpenAIModal() : onNavigate(item.id))}
                className="group text-left p-6 rounded-xl border border-line bg-surface shadow-panel cursor-pointer"
              >
                <div className="space-y-4">
                  <div className="w-10 h-10 rounded-lg bg-sunken border border-line flex items-center justify-center text-muted group-hover:text-signal group-hover:border-signal/35 transition-colors duration-300">
                    <Icon
                      className="w-[18px] h-[18px] transition-transform duration-300 group-hover:scale-110"
                      strokeWidth={1.75}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-display font-medium text-[20px] text-ink">
                      {item.title}
                    </h3>
                    <p className="text-[14.5px] text-muted leading-[1.6]">
                      {item.description}
                    </p>
                  </div>
                </div>

                <span className="pt-6 text-[13.5px] font-semibold text-ink group-hover:text-signal inline-flex items-center gap-1.5 transition-colors">
                  {item.action}
                  <ArrowRight className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-1" />
                </span>
              </SpotlightCard>
            );
          })}
        </div>
      </section>

      {/* ─── Everyday Rules & Questions ─── */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 pt-2">
        <div className="lg:col-span-6 space-y-5">
          <motion.h2
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.55, ease: EASE_EXPO }}
            className="font-display font-medium text-2xl text-ink"
          >
            Built around real schedules
          </motion.h2>
          <div className="divide-y divide-line border-t border-b border-line">
            {HABITS.map((h, idx) => {
              const Icon = h.icon;
              return (
                <motion.div
                  key={h.title}
                  initial={{ opacity: 0, x: -12 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, amount: 0.4 }}
                  transition={{ duration: 0.45, delay: idx * 0.05, ease: EASE_EXPO }}
                  className="py-4 flex items-start gap-3.5 group"
                >
                  <Icon
                    className="w-[18px] h-[18px] text-signal mt-0.5 flex-shrink-0 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3"
                    strokeWidth={1.75}
                  />
                  <div className="space-y-0.5">
                    <h4 className="text-[15px] font-semibold text-ink">{h.title}</h4>
                    <p className="text-[14px] text-muted leading-[1.55]">{h.text}</p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-6 space-y-5">
          <motion.h2
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.55, ease: EASE_EXPO }}
            className="font-display font-medium text-2xl text-ink"
          >
            Common questions
          </motion.h2>
          <div className="divide-y divide-line border-t border-b border-line">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <motion.div
                  key={item.q}
                  initial={{ opacity: 0, x: 12 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, amount: 0.4 }}
                  transition={{ duration: 0.45, delay: idx * 0.05, ease: EASE_EXPO }}
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full py-4 flex items-center justify-between gap-4 text-left cursor-pointer group"
                    aria-expanded={isOpen}
                  >
                    <span className="text-[15px] font-semibold text-ink group-hover:text-signal transition-colors">
                      {item.q}
                    </span>
                    <motion.span
                      animate={{ rotate: isOpen ? 180 : 0 }}
                      transition={SPRING_TACTILE}
                      className="flex-shrink-0"
                    >
                      <ChevronDown
                        className={`w-4 h-4 transition-colors ${
                          isOpen ? 'text-signal' : 'text-subtle'
                        }`}
                      />
                    </motion.span>
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.28, ease: EASE_EXPO }}
                        className="overflow-hidden"
                      >
                        <p className="pb-4 text-[14px] text-muted leading-[1.6] pr-6">
                          {item.a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
