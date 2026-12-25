import React, { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { motion } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  User,
  Plus,
  Printer,
  Utensils,
  LayoutGrid,
  Table as TableIcon,
  Sparkles,
} from 'lucide-react';
import type { ScheduleRow } from '../types/schedule';
import {
  getAcademicWeekDates,
  addWeeksToDDMMYYYY,
  minutesToReadable,
  DEPT_START_MINUTES,
  DEPT_END_MINUTES,
  formatFriendlyDate,
  LUNCH_BREAK_START_MINUTES,
  LUNCH_BREAK_END_MINUTES,
  LUNCH_BREAK_LABEL,
  formatDuration,
} from '../utils/timeUtils';
import { getSubjectAccent } from '../utils/subjectTheme';
import { MaskedTextReveal, SPRING_TACTILE } from './ui/MotionCraft';

gsap.registerPlugin(useGSAP);

interface WeeklyTimetableViewProps {
  schedule: ScheduleRow[];
  currentDate: string;
  allBatches: string[];
  allVenues: string[];
  onBookSlot: (slot: {
    date: string;
    startMinutes: number;
    endMinutes: number;
    batch?: string;
    batches?: string[];
    venue?: string;
  }) => void;
}

export interface TimetablePeriod {
  start: number;
  end: number;
  label: string;
  name: string;
  isLunchBreak?: boolean;
}

export const TIMETABLE_PERIODS: TimetablePeriod[] = [
  { start: 480, end: 555, label: '08:00 AM – 09:15 AM', name: 'P1' },
  { start: 555, end: 630, label: '09:15 AM – 10:30 AM', name: 'P2' },
  {
    start: LUNCH_BREAK_START_MINUTES,
    end: LUNCH_BREAK_END_MINUTES,
    label: LUNCH_BREAK_LABEL,
    name: 'Recess',
    isLunchBreak: true,
  },
  { start: 705, end: 795, label: '11:45 AM – 01:15 PM', name: 'P3' },
  { start: 795, end: 870, label: '01:15 PM – 02:30 PM', name: 'P4' },
  { start: 870, end: 945, label: '02:30 PM – 03:45 PM', name: 'P5' },
  { start: 945, end: 1020, label: '03:45 PM – 05:00 PM', name: 'P6' },
];

interface DayItem {
  type: 'class' | 'transit' | 'lunch' | 'free';
  start: number;
  end: number;
  row?: ScheduleRow;
  label?: string;
}

/**
 * Builds a clean chronological routine for a day, properly splitting open windows
 * around the locked lunch recess AND including trailing afternoon open slots.
 */
function buildDayRoutine(dayClasses: ScheduleRow[]): DayItem[] {
  if (dayClasses.length === 0) return [];
  const sorted = [...dayClasses].sort((a, b) => a.startMinutes - b.startMinutes);

  const items: DayItem[] = [];
  const pushFreeSplit = (from: number, to: number) => {
    if (to - from < 20) return;
    // Check overlap with lunch
    if (from < LUNCH_BREAK_START_MINUTES && to > LUNCH_BREAK_END_MINUTES) {
      if (LUNCH_BREAK_START_MINUTES - from >= 20) {
        items.push({ type: 'free', start: from, end: LUNCH_BREAK_START_MINUTES, label: 'Morning Open' });
      }
      items.push({ type: 'lunch', start: LUNCH_BREAK_START_MINUTES, end: LUNCH_BREAK_END_MINUTES });
      if (to - LUNCH_BREAK_END_MINUTES >= 20) {
        items.push({ type: 'free', start: LUNCH_BREAK_END_MINUTES, end: to, label: 'Post-Lunch Open' });
      }
    } else if (from < LUNCH_BREAK_END_MINUTES && to > LUNCH_BREAK_START_MINUTES) {
      if (from < LUNCH_BREAK_START_MINUTES && LUNCH_BREAK_START_MINUTES - from >= 20) {
        items.push({ type: 'free', start: from, end: LUNCH_BREAK_START_MINUTES, label: 'Pre-Lunch Open' });
      }
      items.push({ type: 'lunch', start: LUNCH_BREAK_START_MINUTES, end: LUNCH_BREAK_END_MINUTES });
      if (to > LUNCH_BREAK_END_MINUTES && to - LUNCH_BREAK_END_MINUTES >= 20) {
        items.push({ type: 'free', start: LUNCH_BREAK_END_MINUTES, end: to, label: 'Post-Lunch Open' });
      }
    } else {
      items.push({ type: 'free', start: from, end: to, label: 'Open Window' });
    }
  };

  // Track max end time so overlapping simultaneous classes (in "All" mode) never produce negative gaps
  let cursor = DEPT_START_MINUTES;
  let lunchInserted = false;

  for (const row of sorted) {
    if (!lunchInserted && row.startMinutes >= LUNCH_BREAK_END_MINUTES && cursor <= LUNCH_BREAK_START_MINUTES) {
      if (LUNCH_BREAK_START_MINUTES - cursor >= 20) {
        items.push({ type: 'free', start: cursor, end: LUNCH_BREAK_START_MINUTES, label: 'Morning Open' });
      }
      items.push({ type: 'lunch', start: LUNCH_BREAK_START_MINUTES, end: LUNCH_BREAK_END_MINUTES });
      lunchInserted = true;
      cursor = LUNCH_BREAK_END_MINUTES;
    }

    if (row.startMinutes > cursor) {
      const gap = row.startMinutes - cursor;
      if (gap <= 15) {
        items.push({ type: 'transit', start: cursor, end: row.startMinutes });
      } else {
        pushFreeSplit(cursor, row.startMinutes);
        if (cursor < LUNCH_BREAK_END_MINUTES && row.startMinutes >= LUNCH_BREAK_END_MINUTES) {
          lunchInserted = true;
        }
      }
    }

    items.push({ type: 'class', start: row.startMinutes, end: row.endMinutes, row });
    cursor = Math.max(cursor, row.endMinutes);
  }

  // Trailing gap until 05:00 PM
  if (cursor < DEPT_END_MINUTES) {
    if (!lunchInserted && cursor <= LUNCH_BREAK_START_MINUTES) {
      pushFreeSplit(cursor, DEPT_END_MINUTES);
    } else {
      if (DEPT_END_MINUTES - cursor >= 20) {
        items.push({ type: 'free', start: cursor, end: DEPT_END_MINUTES, label: 'Afternoon Open' });
      }
    }
  }

  return items;
}

export const WeeklyTimetableView: React.FC<WeeklyTimetableViewProps> = ({
  schedule,
  currentDate,
  allBatches,
  allVenues,
  onBookSlot,
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const [selectedDate, setSelectedDate] = useState(currentDate || '21-09-2026');
  const [selectedBatch, setSelectedBatch] = useState<string>(() => allBatches[0] || 'All');
  const [selectedVenue, setSelectedVenue] = useState('All');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [showGaps, setShowGaps] = useState(true);

  useEffect(() => {
    if (currentDate) setSelectedDate(currentDate);
  }, [currentDate]);

  useEffect(() => {
    if (selectedBatch !== 'All' && allBatches.length > 0 && !allBatches.includes(selectedBatch)) {
      setSelectedBatch(allBatches[0]);
    }
  }, [allBatches, selectedBatch]);

  const weekDays = useMemo(() => getAcademicWeekDates(selectedDate), [selectedDate]);
  const weekDateSet = useMemo(() => new Set(weekDays.map((d) => d.date)), [weekDays]);

  const filtered = useMemo(
    () =>
      schedule.filter((r) => {
        if (!weekDateSet.has(r.date)) return false;
        if (selectedBatch !== 'All' && r.courseSem !== selectedBatch) return false;
        if (selectedVenue !== 'All' && r.venue !== selectedVenue) return false;
        return true;
      }),
    [schedule, weekDateSet, selectedBatch, selectedVenue]
  );

  const stats = useMemo(() => {
    const mins = filtered.reduce((acc, r) => acc + Math.max(0, r.endMinutes - r.startMinutes), 0);
    return { count: filtered.length, hours: (mins / 60).toFixed(1) };
  }, [filtered]);

  const routines = useMemo(() => {
    const map = new Map<string, DayItem[]>();
    weekDays.forEach((d) => {
      map.set(
        d.date,
        buildDayRoutine(filtered.filter((r) => r.date === d.date))
      );
    });
    return map;
  }, [weekDays, filtered]);

  const cellLectures = useMemo(() => {
    const map = new Map<string, ScheduleRow[]>();
    filtered.forEach((row) => {
      TIMETABLE_PERIODS.forEach((p) => {
        if (p.isLunchBreak) return;
        if (p.start < row.endMinutes && p.end > row.startMinutes) {
          const key = `${row.date}-${p.start}`;
          const list = map.get(key) || [];
          if (!list.some((x) => x.id === row.id)) list.push(row);
          map.set(key, list);
        }
      });
    });
    return map;
  }, [filtered]);

  useGSAP(
    () => {
      const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReduced) return;
      gsap.fromTo(
        '.day-sheet',
        { y: 18, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.45, stagger: 0.05, ease: 'power3.out', clearProps: 'transform' }
      );
    },
    { dependencies: [viewMode, selectedBatch, selectedDate], scope: rootRef }
  );

  return (
    <div ref={rootRef} className="space-y-10 pb-12">
      {/* Header */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-line pb-8">
        <div className="space-y-2.5">
          <h1 className="font-display font-medium text-3xl sm:text-4xl tracking-[-0.02em] text-ink leading-tight">
            <MaskedTextReveal text="Weekly view" stagger={0.06} />
          </h1>
          <p className="text-[15px] text-muted">
            {weekDays.length > 0 &&
              `${formatFriendlyDate(weekDays[0].date)} to ${formatFriendlyDate(weekDays[weekDays.length - 1].date)} · ${stats.count} classes · ${stats.hours} hrs`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 no-print">
          {/* View Mode Toggle */}
          <div className="inline-flex items-center p-1 rounded-md bg-sunken border border-line">
            {[
              { id: 'cards' as const, label: 'Cards', icon: LayoutGrid },
              { id: 'table' as const, label: 'Matrix', icon: TableIcon },
            ].map((m) => {
              const Icon = m.icon;
              const active = viewMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setViewMode(m.id)}
                  className={`relative h-8 px-3 rounded-sm text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    active ? 'text-ink' : 'text-muted hover:text-ink'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="weeklyModePill"
                      className="absolute inset-0 bg-surface border border-line rounded-sm shadow-panel"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    />
                  )}
                  <Icon className="relative z-10 w-3.5 h-3.5" />
                  <span className="relative z-10">{m.label}</span>
                </button>
              );
            })}
          </div>

          {/* Week Stepper */}
          <div className="inline-flex items-center rounded-md bg-surface border border-line overflow-hidden">
            <button
              type="button"
              onClick={() => setSelectedDate((d) => addWeeksToDDMMYYYY(d, -1))}
              className="h-10 w-9 flex items-center justify-center text-muted hover:text-ink hover:bg-elevated cursor-pointer"
              aria-label="Previous week"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 font-mono text-[11px] text-ink tabular border-x border-line h-10 flex items-center">
              {weekDays[0]?.date.slice(0, 5)}–{weekDays[5]?.date.slice(0, 5)}
            </span>
            <button
              type="button"
              onClick={() => setSelectedDate((d) => addWeeksToDDMMYYYY(d, 1))}
              className="h-10 w-9 flex items-center justify-center text-muted hover:text-ink hover:bg-elevated cursor-pointer"
              aria-label="Next week"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="h-10 w-10 flex items-center justify-center rounded-md bg-surface border border-line text-muted hover:text-ink hover:bg-elevated cursor-pointer"
            title="Print routine"
            aria-label="Print routine"
          >
            <Printer className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div className="flex flex-wrap items-center gap-1.5">
          {allBatches.map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setSelectedBatch(b)}
              className={`h-8 px-3 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                selectedBatch === b
                  ? 'bg-ink text-canvas border-ink font-semibold'
                  : 'bg-surface text-muted border-line hover:text-ink'
              }`}
            >
              {b}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setSelectedBatch('All')}
            className={`h-8 px-3 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
              selectedBatch === 'All'
                ? 'bg-ink text-canvas border-ink font-semibold'
                : 'bg-surface text-muted border-line hover:text-ink'
            }`}
          >
            All Cohorts
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <select
            value={selectedVenue}
            onChange={(e) => setSelectedVenue(e.target.value)}
            className="h-8 px-2.5 rounded-md bg-surface border border-line text-xs text-ink font-mono focus:outline-none cursor-pointer"
          >
            <option value="All">All Venues</option>
            {allVenues.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>

          {viewMode === 'cards' && (
            <button
              type="button"
              onClick={() => setShowGaps((p) => !p)}
              className={`h-8 px-3 rounded-md border font-mono text-[10.5px] cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                showGaps
                  ? 'bg-open/10 text-open border-open/30'
                  : 'bg-surface text-muted border-line hover:text-ink'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              {showGaps ? 'Gaps ON' : 'Gaps OFF'}
            </button>
          )}
        </div>
      </div>

      {/* Mode 1: Daily Routine Sheets */}
      {viewMode === 'cards' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {weekDays.map((day) => {
            const items = routines.get(day.date) || [];
            const dayClassCount = filtered.filter((r) => r.date === day.date).length;
            return (
              <article
                key={day.date}
                className={`day-sheet rounded-xl border bg-surface flex flex-col overflow-hidden ${
                  day.isTarget ? 'border-signal/50' : 'border-line'
                }`}
              >
                <div
                  className={`px-5 py-4 border-b flex items-center justify-between ${
                    day.isTarget ? 'bg-signal/[0.06] border-signal/20' : 'border-line bg-elevated/50'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-display font-bold text-base text-ink">{day.dayName}</h3>
                      {day.isTarget && (
                        <span className="font-mono text-[9px] font-bold text-signal border border-signal/40 px-1.5 py-0.5 rounded-xs uppercase">
                          Active
                        </span>
                      )}
                    </div>
                    <div className="font-mono text-[10.5px] text-subtle mt-0.5 tabular">
                      {day.date}
                    </div>
                  </div>
                  <span className="font-mono text-[10.5px] text-muted tabular">
                    {dayClassCount === 0 ? 'OPEN DAY' : `${dayClassCount} CLS`}
                  </span>
                </div>

                <div className="p-4 space-y-2.5 flex-1">
                  {dayClassCount === 0 ? (
                    <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center gap-3 bg-hatch-empty rounded-lg border border-dashed border-line p-6">
                      <div className="font-display font-semibold text-sm text-ink">
                        Unscheduled Day
                      </div>
                      <p className="text-xs text-muted max-w-[200px]">
                        No classes scheduled for {selectedBatch === 'All' ? 'selection' : selectedBatch}.
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          onBookSlot({
                            date: day.date,
                            startMinutes: 495,
                            endMinutes: 555,
                            batch: selectedBatch !== 'All' ? selectedBatch : undefined,
                            venue: selectedVenue !== 'All' ? selectedVenue : undefined,
                          })
                        }
                        className="h-8 px-3 rounded-md bg-signal text-signal-ink text-xs font-semibold inline-flex items-center gap-1 cursor-pointer hover:brightness-110"
                      >
                        <Plus className="w-3.5 h-3.5" /> Reserve
                      </button>
                    </div>
                  ) : (
                    items.map((item, idx) => {
                      if (item.type === 'class' && item.row) {
                        const r = item.row;
                        const accent = getSubjectAccent(r.subject);
                        return (
                          <motion.div
                            key={`${r.id}-${idx}`}
                            whileHover={{ y: -2, scale: 1.01, transition: SPRING_TACTILE }}
                            className={`p-3.5 rounded-lg border transition-shadow hover:shadow-panel space-y-2 ${accent.tint} ${accent.border}`}
                          >
                            <div className="flex items-center justify-between font-mono text-[10.5px]">
                              <span className="inline-flex items-center gap-1.5 font-semibold text-ink tabular">
                                <span className={`w-1.5 h-1.5 rounded-full ${accent.dot}`} />
                                {minutesToReadable(r.startMinutes)} — {minutesToReadable(r.endMinutes)}
                              </span>
                              <span className="text-subtle tabular">
                                {formatDuration(r.endMinutes - r.startMinutes)}
                              </span>
                            </div>
                            <div>
                              <h4 className="font-display font-semibold text-[13.5px] text-ink leading-snug">
                                {r.subject}
                              </h4>
                              {selectedBatch === 'All' && (
                                <span className="inline-block font-mono text-[10px] text-muted mt-0.5">
                                  {r.courseSem}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line text-[11px] text-muted">
                              <span className="inline-flex items-center gap-1">
                                <User className="w-3 h-3 text-subtle" /> {r.teacherName}
                              </span>
                              <span className="inline-flex items-center gap-1 font-mono text-[10.5px] text-ink">
                                <MapPin className="w-3 h-3 text-subtle" /> {r.venue}
                              </span>
                            </div>
                          </motion.div>
                        );
                      }

                      if (item.type === 'lunch') {
                        return (
                          <div
                            key={`lunch-${idx}`}
                            className="px-3.5 py-2.5 rounded-md bg-hatch-recess border border-dashed border-recess/40 flex items-center justify-between font-mono text-[10.5px] text-recess font-semibold"
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <Utensils className="w-3 h-3" /> Lunch Recess
                            </span>
                            <span className="tabular">10:30 — 11:45</span>
                          </div>
                        );
                      }

                      if (item.type === 'transit' && showGaps) {
                        return (
                          <div
                            key={`tr-${idx}`}
                            className="px-3 py-1 flex items-center justify-between font-mono text-[9.5px] text-subtle border-l-2 border-line ml-2"
                          >
                            <span>Transit gap</span>
                            <span className="tabular">{item.end - item.start}m</span>
                          </div>
                        );
                      }

                      if (item.type === 'free' && showGaps) {
                        return (
                          <button
                            key={`free-${idx}`}
                            type="button"
                            onClick={() =>
                              onBookSlot({
                                date: day.date,
                                startMinutes: item.start,
                                endMinutes: Math.min(item.end, item.start + 60),
                                batch: selectedBatch !== 'All' ? selectedBatch : undefined,
                                venue: selectedVenue !== 'All' ? selectedVenue : undefined,
                              })
                            }
                            className="w-full px-3.5 py-2.5 rounded-md border border-dashed border-line hover:border-open/60 bg-transparent hover:bg-open/[0.06] flex items-center justify-between font-mono text-[10.5px] text-muted hover:text-open transition-colors cursor-pointer group"
                          >
                            <span>
                              {item.label} · {minutesToReadable(item.start)}–{minutesToReadable(item.end)}
                            </span>
                            <span className="opacity-0 group-hover:opacity-100 transition-opacity font-semibold">
                              + BOOK
                            </span>
                          </button>
                        );
                      }

                      return null;
                    })
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Mode 2: Precision Matrix Table */
        <div className="rounded-xl border border-line bg-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full table-fixed border-collapse min-w-[1040px]">
              <thead>
                <tr className="border-b border-line">
                  <th className="w-36 p-4 text-left border-r border-line bg-elevated sticky left-0 z-20">
                    <span className="kicker inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-signal" /> Period
                    </span>
                  </th>
                  {weekDays.map((day) => (
                    <th
                      key={day.date}
                      className={`p-4 text-center border-r border-line last:border-r-0 ${
                        day.isTarget ? 'bg-signal/[0.06]' : 'bg-elevated/60'
                      }`}
                    >
                      <div
                        className={`font-display font-bold text-xs uppercase tracking-wider ${
                          day.isTarget ? 'text-signal' : 'text-ink'
                        }`}
                      >
                        {day.shortDay}
                      </div>
                      <div className="font-mono text-[10px] text-subtle mt-0.5 tabular">
                        {day.date}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {TIMETABLE_PERIODS.map((block) => (
                  <tr key={block.start} className="border-b border-line last:border-b-0">
                    <td className="p-4 border-r border-line bg-surface sticky left-0 z-10 align-top">
                      <div
                        className={`font-mono text-[10px] font-bold uppercase tracking-wider ${
                          block.isLunchBreak ? 'text-recess' : 'text-signal'
                        }`}
                      >
                        {block.name}
                      </div>
                      <div className="font-mono text-[11px] text-ink tabular mt-1 leading-snug">
                        {minutesToReadable(block.start)}
                        <span className="block text-subtle">{minutesToReadable(block.end)}</span>
                      </div>
                    </td>

                    {block.isLunchBreak ? (
                      <td colSpan={6} className="p-4 bg-hatch-recess text-center">
                        <span className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-recess">
                          <Utensils className="w-3.5 h-3.5" />
                          Mandatory Department Lunch Recess · 10:30 AM – 11:45 AM
                        </span>
                      </td>
                    ) : (
                      weekDays.map((day) => {
                        const list = cellLectures.get(`${day.date}-${block.start}`) || [];
                        return (
                          <td
                            key={day.date}
                            className={`p-2.5 border-r border-line last:border-r-0 align-top ${
                              day.isTarget ? 'bg-signal/[0.025]' : ''
                            }`}
                          >
                            {list.length === 0 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  onBookSlot({
                                    date: day.date,
                                    startMinutes: block.start,
                                    endMinutes: block.end,
                                    batch: selectedBatch !== 'All' ? selectedBatch : undefined,
                                    venue: selectedVenue !== 'All' ? selectedVenue : undefined,
                                  })
                                }
                                className="w-full min-h-[86px] rounded-md border border-dashed border-line hover:border-open/50 hover:bg-open/[0.05] flex flex-col items-center justify-center gap-1 text-subtle hover:text-open transition-colors cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span className="font-mono text-[9.5px] uppercase tracking-wider">
                                  Open
                                </span>
                              </button>
                            ) : (
                              <div className="space-y-1.5">
                                {list.length > 1 && (
                                  <div className="font-mono text-[9.5px] font-semibold text-signal px-1">
                                    {list.length} concurrent
                                  </div>
                                )}
                                {list.map((lec) => {
                                  const accent = getSubjectAccent(lec.subject);
                                  return (
                                    <div
                                      key={lec.id}
                                      className={`p-2.5 rounded-md border text-[11px] space-y-1 ${accent.tint} ${accent.border}`}
                                    >
                                      <div className="flex items-center justify-between gap-1 font-mono text-[9.5px] text-muted">
                                        <span className="font-semibold text-ink truncate">
                                          {lec.courseSem}
                                        </span>
                                      </div>
                                      <div className="font-display font-semibold text-ink leading-tight text-xs">
                                        {lec.subject}
                                      </div>
                                      <div className="text-[10px] text-muted truncate">
                                        {lec.teacherName}
                                      </div>
                                      <div className="font-mono text-[9.5px] text-ink/80 truncate">
                                        {lec.venue}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </td>
                        );
                      })
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
