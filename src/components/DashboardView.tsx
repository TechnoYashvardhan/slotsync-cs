import React, { useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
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

gsap.registerPlugin(useGSAP, ScrollTrigger);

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
  const rootRef = useRef<HTMLDivElement>(null);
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

  useGSAP(
    () => {
      const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReduced) return;

      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      tl.fromTo(
        '.hero-stagger',
        { y: 18, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.6, stagger: 0.07 }
      );

      gsap.utils.toArray<HTMLElement>('.scroll-reveal').forEach((el) => {
        gsap.fromTo(
          el,
          { y: 20, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.55,
            ease: 'power2.out',
            scrollTrigger: { trigger: el, start: 'top 90%', once: true },
          }
        );
      });
    },
    { scope: rootRef }
  );

  return (
    <div ref={rootRef} className="space-y-14 lg:space-y-20 pb-14">
      {/* ─── Hero ─── */}
      <section className="pt-3 lg:pt-8 space-y-10">
        <div className="max-w-3xl space-y-5">
          <p className="hero-stagger text-[14px] text-muted font-medium">
            Department of Computer Science · Monday to Saturday, 8 AM – 5 PM
          </p>

          <h1 className="hero-stagger font-display font-medium text-[clamp(2.1rem,4.6vw,3.9rem)] leading-[1.08] tracking-[-0.025em] text-ink">
            Plan a calmer week for every batch, teacher, and lab.
          </h1>

          <p className="hero-stagger text-[17px] text-muted leading-[1.6] max-w-2xl">
            Spot empty hours between lectures, catch room clashes before they disrupt a class, and keep the whole department timetable easy to read.
          </p>

          <div className="hero-stagger flex flex-wrap items-center gap-3 pt-2">
            <MagneticButton
              type="button"
              onClick={() => onNavigate('finder')}
              className="h-11 px-5 rounded-lg bg-signal hover:brightness-105 text-signal-ink text-[14px] font-semibold inline-flex items-center gap-2 shadow-signal-glow transition-[filter] cursor-pointer"
            >
              <Search className="w-4 h-4" />
              <span>Find free time</span>
            </MagneticButton>

            <button
              type="button"
              onClick={() => onNavigate('weekly')}
              className="h-11 px-5 rounded-lg bg-surface hover:bg-elevated border border-line-strong text-ink text-[14px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <CalendarDays className="w-4 h-4 text-muted" />
              <span>View weekly routine</span>
            </button>

            <button
              type="button"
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
            </button>
          </div>
        </div>

        {/* Calm, unnumbered summary sentence strip */}
        <div className="hero-stagger flex flex-wrap items-center gap-x-8 gap-y-4 py-5 border-y border-line">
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
          ].map((stat) => (
            <div key={stat.label} className="flex items-baseline gap-2">
              <span
                className={`font-display font-semibold text-2xl sm:text-[28px] leading-none tabular ${
                  stat.tone || 'text-ink'
                }`}
              >
                <CountUpNumber value={stat.value} suffix={stat.suffix || ''} />
              </span>
              <span className="text-[14px] text-muted">{stat.label}</span>
            </div>
          ))}
        </div>

        {/* Interactive day overview */}
        <div className="hero-stagger space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-[13px] text-muted">
            <span>
              Currently showing <strong className="text-ink font-medium">{availableDates.length} dates</strong> ·{' '}
              <strong className="text-open font-medium">{commonFreeSlotsCount} open</strong>{' '}
              {commonFreeSlotsCount === 1 ? 'window' : 'windows'} on the selected day
            </span>
          </div>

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
        </div>
      </section>

      {/* ─── Workspace cards ─── */}
      <section className="scroll-reveal space-y-7">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1.5">
            <h2 className="font-display font-medium text-2xl sm:text-[30px] text-ink leading-tight">
              Around the department
            </h2>
            <p className="text-[15px] text-muted">
              Jump straight to the view you need for today’s work.
            </p>
          </div>
          <button
            type="button"
            onClick={onExportPDF}
            className="text-[14px] font-medium text-signal hover:underline inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
          >
            Save timetable as PDF
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => (item.id === 'ai' ? onOpenAIModal() : onNavigate(item.id))}
                className="group text-left p-6 rounded-xl border border-line bg-surface hover:bg-elevated hover:border-line-strong shadow-panel transition-all duration-200 flex flex-col justify-between gap-6 cursor-pointer"
              >
                <div className="space-y-3.5">
                  <div className="w-9 h-9 rounded-lg bg-sunken border border-line flex items-center justify-center text-muted group-hover:text-signal transition-colors">
                    <Icon className="w-[18px] h-[18px]" strokeWidth={1.75} />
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

                <span className="text-[13.5px] font-semibold text-ink group-hover:text-signal inline-flex items-center gap-1.5 transition-colors">
                  {item.action}
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ─── Everyday Rules & Questions ─── */}
      <section className="scroll-reveal grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 pt-2">
        <div className="lg:col-span-6 space-y-5">
          <h2 className="font-display font-medium text-2xl text-ink">
            Built around real schedules
          </h2>
          <div className="divide-y divide-line border-t border-b border-line">
            {HABITS.map((h) => {
              const Icon = h.icon;
              return (
                <div key={h.title} className="py-4 flex items-start gap-3.5">
                  <Icon className="w-[18px] h-[18px] text-signal mt-0.5 flex-shrink-0" strokeWidth={1.75} />
                  <div className="space-y-0.5">
                    <h4 className="text-[15px] font-semibold text-ink">{h.title}</h4>
                    <p className="text-[14px] text-muted leading-[1.55]">{h.text}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-6 space-y-5">
          <h2 className="font-display font-medium text-2xl text-ink">
            Common questions
          </h2>
          <div className="divide-y divide-line border-t border-b border-line">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full py-4 flex items-center justify-between gap-4 text-left cursor-pointer group"
                    aria-expanded={isOpen}
                  >
                    <span className="text-[15px] font-semibold text-ink group-hover:text-signal transition-colors">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-subtle flex-shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-signal' : ''
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="pb-4 text-[14px] text-muted leading-[1.6] pr-6">
                          {item.a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
