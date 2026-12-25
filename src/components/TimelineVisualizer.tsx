import React, { useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Calendar,
  Layers,
  User,
  MapPin,
  Plus,
  Sparkles,
  Flame,
  SlidersHorizontal,
  AlertTriangle,
  ShieldCheck,
  ArrowRight,
  Utensils,
} from 'lucide-react';
import type { FreeSlot, ScheduleRow } from '../types/schedule';
import {
  DEPT_START_MINUTES,
  DEPT_END_MINUTES,
  TOTAL_OPERATING_MINUTES,
  LUNCH_BREAK_START_MINUTES,
  LUNCH_BREAK_END_MINUTES,
  LUNCH_BREAK_LABEL,
  formatDuration,
  minutesToReadable,
  parseSingleTimeToMinutes,
} from '../utils/timeUtils';
import { getResourceFreeSlots } from '../utils/scheduleEngine';
import { checkBookingConflicts } from '../utils/conflictChecker';
import { getSubjectAccent } from '../utils/subjectTheme';
import { EASE_EXPO, MaskedTextReveal, SPRING_TACTILE } from './ui/MotionCraft';

gsap.registerPlugin(useGSAP);

interface TimelineVisualizerProps {
  date: string;
  availableDates: string[];
  onSelectDate: (date: string) => void;
  batches: string[];
  allBatches: string[];
  onToggleBatch: (batch: string) => void;
  batchData: Record<string, { occupied: ScheduleRow[]; freeSlots: FreeSlot[] }>;
  commonFreeSlots: FreeSlot[];
  minDurationMinutes: number;
  schedule?: ScheduleRow[];
  allTeachers?: string[];
  allVenues?: string[];
  onBookSlot: (slot: {
    date: string;
    startMinutes: number;
    endMinutes: number;
    batch?: string;
    batches?: string[];
    teacherName?: string;
    venue?: string;
  }) => void;
}

const HOURS = [480, 540, 600, 660, 720, 780, 840, 900, 960, 1020];

const DIMENSIONS = [
  { id: 'batches', label: 'Cohorts', icon: Layers },
  { id: 'faculty', label: 'Faculty', icon: User },
  { id: 'venues', label: 'Labs & Rooms', icon: MapPin },
] as const;

export const TimelineVisualizer: React.FC<TimelineVisualizerProps> = ({
  date,
  availableDates,
  onSelectDate,
  batches,
  allBatches,
  onToggleBatch,
  batchData,
  commonFreeSlots,
  minDurationMinutes,
  schedule = [],
  allTeachers = [],
  allVenues = [],
  onBookSlot,
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const [dimension, setDimension] = useState<'batches' | 'faculty' | 'venues'>('batches');
  const [hoveredRow, setHoveredRow] = useState<ScheduleRow | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);

  // Radar
  const [showRadar, setShowRadar] = useState(false);
  const [radarMin, setRadarMin] = useState(560); // 09:20 AM

  // What-If Simulator
  const [simStart, setSimStart] = useState('09:20 AM');
  const [simEnd, setSimEnd] = useState('10:20 AM');
  const [simBatch, setSimBatch] = useState(allBatches[0] || '');
  const [simTeacher, setSimTeacher] = useState(allTeachers[0] || '');
  const [simVenue, setSimVenue] = useState(allVenues[0] || '');

  const daySchedule = useMemo(
    () => schedule.filter((r) => r.date === date),
    [schedule, date]
  );

  // Unified, bug-free resource free slots (properly splits lunch & applies 5m transit buffer)
  const facultyData = useMemo(() => {
    const map: Record<string, { occupied: ScheduleRow[]; freeSlots: FreeSlot[] }> = {};
    allTeachers.forEach((t) => {
      map[t] = getResourceFreeSlots(
        schedule,
        date,
        (r) => r.teacherName.trim().toLowerCase() === t.trim().toLowerCase(),
        `t-${t}`,
        30
      );
    });
    return map;
  }, [schedule, date, allTeachers]);

  const venueData = useMemo(() => {
    const map: Record<string, { occupied: ScheduleRow[]; freeSlots: FreeSlot[] }> = {};
    allVenues.forEach((v) => {
      map[v] = getResourceFreeSlots(
        schedule,
        date,
        (r) => r.venue.trim().toLowerCase() === v.trim().toLowerCase(),
        `v-${v}`,
        30
      );
    });
    return map;
  }, [schedule, date, allVenues]);

  // Rush-Hour Heatmap
  const heatmap = useMemo(() => {
    const intervals = [
      { start: 480, end: 555, label: '08:00–09:15' },
      { start: 555, end: 630, label: '09:15–10:30' },
      { start: 630, end: 705, label: '10:30–11:45', isLunch: true },
      { start: 705, end: 795, label: '11:45–13:15' },
      { start: 795, end: 870, label: '13:15–14:30' },
      { start: 870, end: 945, label: '14:30–15:45' },
      { start: 945, end: 1020, label: '15:45–17:00' },
    ];
    const maxRooms = Math.max(1, allVenues.length);
    return intervals.map((int) => {
      if (int.isLunch) {
        return { ...int, count: 0, pct: 0, state: 'recess' as const };
      }
      const count = daySchedule.filter(
        (r) => int.start < r.endMinutes && int.end > r.startMinutes
      ).length;
      const pct = Math.min(100, Math.round((count / maxRooms) * 100));
      const state = pct >= 70 ? 'peak' : pct >= 35 ? 'moderate' : 'low';
      return { ...int, count, pct, state };
    });
  }, [daySchedule, allVenues.length]);

  // Radar Status
  const radarStatus = useMemo(() => {
    const isLunch =
      radarMin >= LUNCH_BREAK_START_MINUTES && radarMin < LUNCH_BREAK_END_MINUTES;
    const isBusy = (r: ScheduleRow) => radarMin >= r.startMinutes && radarMin < r.endMinutes;

    const freeTeachers = allTeachers.filter(
      (t) => !daySchedule.some((r) => r.teacherName === t && isBusy(r))
    );
    const busyTeachers = allTeachers
      .map((t) => ({
        teacher: t,
        row: daySchedule.find((r) => r.teacherName === t && isBusy(r)),
      }))
      .filter((x): x is { teacher: string; row: ScheduleRow } => Boolean(x.row));

    const freeVenues = allVenues.filter(
      (v) => !daySchedule.some((r) => r.venue === v && isBusy(r))
    );
    const busyVenues = allVenues
      .map((v) => ({
        venue: v,
        row: daySchedule.find((r) => r.venue === v && isBusy(r)),
      }))
      .filter((x): x is { venue: string; row: ScheduleRow } => Boolean(x.row));

    const freeBatches = allBatches.filter(
      (b) => !daySchedule.some((r) => r.courseSem === b && isBusy(r))
    );
    const busyBatches = allBatches
      .map((b) => ({
        batch: b,
        row: daySchedule.find((r) => r.courseSem === b && isBusy(r)),
      }))
      .filter((x): x is { batch: string; row: ScheduleRow } => Boolean(x.row));

    return { isLunch, freeTeachers, busyTeachers, freeVenues, busyVenues, freeBatches, busyBatches };
  }, [radarMin, daySchedule, allTeachers, allVenues, allBatches]);

  // What-If Simulator powered by unified checkBookingConflicts()
  const simResult = useMemo(() => {
    const sMin = parseSingleTimeToMinutes(simStart);
    const eMin = parseSingleTimeToMinutes(simEnd);
    if (sMin === null || eMin === null || eMin <= sMin) {
      return { valid: false as const, error: 'Enter a valid range (e.g. 09:20 AM – 10:20 AM).' };
    }
    const res = checkBookingConflicts(schedule, {
      date,
      startMinutes: sMin,
      endMinutes: eMin,
      teacherName: simTeacher,
      venue: simVenue,
      courseSems: simBatch ? [simBatch] : [],
    });

    const suggestions: { label: string; apply: () => void }[] = [];
    if (res.hasConflict) {
      const altVenue = allVenues.find((v) => {
        if (v === simVenue) return false;
        return !checkBookingConflicts(schedule, {
          date,
          startMinutes: sMin,
          endMinutes: eMin,
          teacherName: simTeacher,
          venue: v,
          courseSems: simBatch ? [simBatch] : [],
        }).conflicts.some((c) => c.type === 'venue');
      });
      if (altVenue) {
        suggestions.push({ label: `Switch venue → ${altVenue}`, apply: () => setSimVenue(altVenue) });
      }
      if (sMin < LUNCH_BREAK_END_MINUTES) {
        suggestions.push({
          label: 'Shift → 11:45 AM – 12:45 PM',
          apply: () => {
            setSimStart('11:45 AM');
            setSimEnd('12:45 PM');
          },
        });
      }
    }

    return {
      valid: true as const,
      startMinutes: sMin,
      endMinutes: eMin,
      conflicts: res.conflicts,
      hasConflict: res.hasConflict,
      suggestions,
    };
  }, [schedule, date, simStart, simEnd, simBatch, simTeacher, simVenue, allVenues]);

  useGSAP(
    () => {
      const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReduced) return;
      gsap.fromTo(
        '.gantt-track',
        { opacity: 0, x: -12 },
        { opacity: 1, x: 0, duration: 0.42, stagger: 0.04, ease: 'power3.out', clearProps: 'transform' }
      );
    },
    { dependencies: [dimension, date, batches.join(',')], scope: rootRef }
  );

  const toPct = (m: number) =>
    ((Math.max(DEPT_START_MINUTES, Math.min(DEPT_END_MINUTES, m)) - DEPT_START_MINUTES) /
      TOTAL_OPERATING_MINUTES) *
    100;

  const toWidth = (s: number, e: number) => Math.max(1.8, toPct(e) - toPct(s));

  const renderTracks = () => {
    if (dimension === 'batches') {
      return batches.map((batch) => {
        const data = batchData[batch] || { occupied: [], freeSlots: [] };
        return {
          key: batch,
          label: batch,
          meta: `${data.occupied.length} busy · ${data.freeSlots.length} open`,
          occupied: data.occupied,
          freeSlots: data.freeSlots,
          bookMeta: (slot: FreeSlot) => ({
            date,
            startMinutes: slot.startMinutes,
            endMinutes: Math.min(slot.endMinutes, slot.startMinutes + Math.max(30, minDurationMinutes)),
            batch,
            batches: [batch],
          }),
          subLabel: (row: ScheduleRow) => `${row.teacherName} · ${row.venue}`,
          checkMin: true,
        };
      });
    }
    if (dimension === 'faculty') {
      return allTeachers.map((teacher) => {
        const data = facultyData[teacher] || { occupied: [], freeSlots: [] };
        return {
          key: teacher,
          label: teacher,
          meta: `${data.occupied.length} lectures · ${data.freeSlots.length} gaps`,
          occupied: data.occupied,
          freeSlots: data.freeSlots,
          bookMeta: (slot: FreeSlot) => ({
            date,
            startMinutes: slot.startMinutes,
            endMinutes: Math.min(slot.endMinutes, slot.startMinutes + 60),
            teacherName: teacher,
          }),
          subLabel: (row: ScheduleRow) => `${row.courseSem} · ${row.venue}`,
          checkMin: false,
        };
      });
    }
    return allVenues.map((venue) => {
      const data = venueData[venue] || { occupied: [], freeSlots: [] };
      return {
        key: venue,
        label: venue,
        meta: `${data.occupied.length} lectures · ${data.freeSlots.length} open`,
        occupied: data.occupied,
        freeSlots: data.freeSlots,
        bookMeta: (slot: FreeSlot) => ({
          date,
          startMinutes: slot.startMinutes,
          endMinutes: Math.min(slot.endMinutes, slot.startMinutes + 60),
          venue,
        }),
        subLabel: (row: ScheduleRow) => `${row.courseSem} · ${row.teacherName}`,
        checkMin: false,
      };
    });
  };

  const tracks = renderTracks();

  return (
    <div ref={rootRef} className="space-y-10 pb-12">
      {/* Header */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-line pb-8">
        <div className="space-y-2.5">
          <h1 className="font-display font-medium text-3xl sm:text-4xl tracking-[-0.02em] text-ink leading-tight">
            <MaskedTextReveal text="Day timeline" stagger={0.06} />
          </h1>
          <p className="text-[15px] text-muted max-w-xl leading-relaxed">
            See batches, faculty, and computer labs side by side from 8:00 AM to 5:00 PM, and test a session for clashes before booking.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="h-10 px-3 rounded-md bg-surface border border-line inline-flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-signal" />
            <select
              value={date}
              onChange={(e) => onSelectDate(e.target.value)}
              className="bg-transparent font-mono text-xs font-semibold text-ink focus:outline-none cursor-pointer"
            >
              {availableDates.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => setShowRadar((prev) => !prev)}
            className={`h-10 px-3.5 rounded-md border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              showRadar
                ? 'bg-cobalt/15 text-cobalt border-cobalt/35'
                : 'bg-surface text-muted border-line hover:text-ink'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Free Radar</span>
          </button>
        </div>
      </header>

      {/* Dimension Controls + Legend */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="inline-flex items-center p-1 rounded-md bg-sunken border border-line self-start">
          {DIMENSIONS.map((d) => {
            const Icon = d.icon;
            const active = dimension === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => setDimension(d.id)}
                className={`relative h-8 px-3.5 rounded-sm text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  active ? 'text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="matrixDimPill"
                    className="absolute inset-0 bg-surface border border-line rounded-sm shadow-panel"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                  />
                )}
                <Icon className={`relative z-10 w-3.5 h-3.5 ${active ? 'text-signal' : ''}`} />
                <span className="relative z-10">{d.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-4 font-mono text-[10.5px] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-cobalt/40 border border-cobalt" /> Occupied
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-open/20 border border-open" /> Open Window
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-hatch-recess border border-recess/50" /> Lunch Recess
          </span>
        </div>
      </div>

      {/* Cohort Filter Chips (Batches mode) */}
      {dimension === 'batches' && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="kicker mr-1">Tracks:</span>
          {allBatches.map((b) => {
            const active = batches.includes(b);
            return (
              <button
                key={b}
                type="button"
                onClick={() => onToggleBatch(b)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                  active
                    ? 'bg-ink text-canvas border-ink font-semibold'
                    : 'bg-surface text-muted border-line hover:text-ink'
                }`}
              >
                {b}
              </button>
            );
          })}
        </div>
      )}

      {/* Free Right Now Radar */}
      <AnimatePresence>
        {showRadar && (
          <motion.section
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="rounded-xl border border-cobalt/30 bg-surface p-5 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line pb-4">
                <div>
                  <div className="kicker text-cobalt">Live Department Radar</div>
                  <h3 className="font-display font-semibold text-base text-ink mt-0.5">
                    Availability at {minutesToReadable(radarMin)}
                    {radarStatus.isLunch && (
                      <span className="ml-2 font-mono text-xs text-recess font-medium">
                        (Lunch Recess)
                      </span>
                    )}
                  </h3>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: '08:15', min: 495 },
                    { label: '09:20', min: 560 },
                    { label: '10:30', min: 630 },
                    { label: '11:45', min: 705 },
                    { label: '12:50', min: 770 },
                    { label: '14:30', min: 870 },
                  ].map((s) => (
                    <button
                      key={s.min}
                      type="button"
                      onClick={() => setRadarMin(s.min)}
                      className={`px-2.5 py-1 rounded-xs font-mono text-[11px] border cursor-pointer transition-colors ${
                        radarMin === s.min
                          ? 'bg-cobalt text-white border-cobalt font-semibold'
                          : 'bg-sunken text-muted border-line hover:text-ink'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
                {[
                  {
                    title: 'Faculty',
                    free: radarStatus.freeTeachers,
                    busy: radarStatus.busyTeachers.map((b) => ({ name: b.teacher, detail: b.row.venue })),
                  },
                  {
                    title: 'Venues',
                    free: radarStatus.freeVenues,
                    busy: radarStatus.busyVenues.map((b) => ({ name: b.venue, detail: b.row.courseSem })),
                  },
                  {
                    title: 'Cohorts',
                    free: radarStatus.freeBatches,
                    busy: radarStatus.busyBatches.map((b) => ({ name: b.batch, detail: b.row.subject })),
                  },
                ].map((col) => (
                  <div key={col.title} className="space-y-2">
                    <div className="flex items-center justify-between border-b border-line pb-1.5 font-mono text-[10.5px]">
                      <span className="text-ink font-semibold uppercase tracking-wider">{col.title}</span>
                      <span className="text-open">{col.free.length} open</span>
                    </div>
                    <div className="space-y-1.5">
                      {col.free.map((name) => (
                        <div key={name} className="flex items-center justify-between text-muted">
                          <span className="text-ink truncate">{name}</span>
                          <span className="font-mono text-[10px] text-open">FREE</span>
                        </div>
                      ))}
                      {col.busy.map((b) => (
                        <div key={b.name} className="flex items-center justify-between text-subtle gap-2">
                          <span className="truncate">{b.name}</span>
                          <span className="font-mono text-[10px] text-crimson truncate max-w-[130px]">
                            {b.detail}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Peak Load Strip */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="kicker inline-flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-recess" />
            Room Utilization Heatmap · {date}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-px bg-line border border-line rounded-lg overflow-hidden">
          {heatmap.map((h, i) => (
            <motion.div
              key={h.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: i * 0.04, ease: EASE_EXPO }}
              className={`relative p-3 flex flex-col justify-between gap-2 overflow-hidden ${
                h.state === 'recess'
                  ? 'bg-hatch-recess'
                  : h.state === 'peak'
                  ? 'bg-crimson/[0.12]'
                  : h.state === 'moderate'
                  ? 'bg-cobalt/[0.08]'
                  : 'bg-surface'
              }`}
            >
              <span className="font-mono text-[10px] text-muted tabular relative z-10">{h.label}</span>
              <div className="flex items-baseline justify-between relative z-10">
                <span
                  className={`font-mono text-sm font-bold tabular ${
                    h.state === 'recess'
                      ? 'text-recess text-[10px] uppercase tracking-wider'
                      : h.state === 'peak'
                      ? 'text-crimson'
                      : h.state === 'moderate'
                      ? 'text-cobalt'
                      : 'text-open'
                  }`}
                >
                  {h.state === 'recess' ? 'RECESS' : `${h.pct}%`}
                </span>
                {h.state !== 'recess' && (
                  <span className="font-mono text-[10px] text-subtle tabular">
                    {h.count} cls
                  </span>
                )}
              </div>
              {h.state !== 'recess' && (
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: h.pct / 100 }}
                  transition={{ duration: 0.75, delay: 0.15 + i * 0.05, ease: EASE_EXPO }}
                  style={{ transformOrigin: '0% 50%' }}
                  className={`h-[2px] rounded-full mt-1 ${
                    h.state === 'peak'
                      ? 'bg-crimson'
                      : h.state === 'moderate'
                      ? 'bg-cobalt'
                      : 'bg-open/70'
                  }`}
                />
              )}
            </motion.div>
          ))}
        </div>
      </section>

      {/* Gantt Board */}
      <section className="rounded-xl border border-line bg-surface p-5 sm:p-6 overflow-x-auto">
        <div className="min-w-[920px] relative">
          {/* Ruler Header */}
          <div className="grid grid-cols-12 border-b border-line pb-3 mb-4">
            <div className="col-span-2 kicker flex items-center">
              {dimension === 'batches' ? 'Cohort' : dimension === 'faculty' ? 'Faculty' : 'Venue'}
            </div>
            <div className="col-span-10 relative h-5">
              {HOURS.map((m, i) => (
                <div
                  key={m}
                  style={{ left: `${toPct(m)}%` }}
                  className={`absolute top-0 font-mono text-[10px] text-subtle tabular whitespace-nowrap ${
                    i === 0 ? '' : i === HOURS.length - 1 ? '-translate-x-full' : '-translate-x-1/2'
                  }`}
                >
                  {minutesToReadable(m).replace(':00 ', '')}
                </div>
              ))}
            </div>
          </div>

          {/* Joint Common Track */}
          {dimension === 'batches' && batches.length > 1 && (
            <div className="grid grid-cols-12 items-center pb-4 mb-4 border-b border-line">
              <div className="col-span-2 pr-3">
                <div className="font-mono text-[10.5px] font-bold text-open flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3" />
                  JOINT OPEN
                </div>
                <div className="font-mono text-[10px] text-subtle mt-0.5">
                  All {batches.length} free
                </div>
              </div>
              <div className="col-span-10 relative h-14 rounded-md bg-sunken border border-line overflow-hidden">
                <div
                  style={{
                    left: `${toPct(LUNCH_BREAK_START_MINUTES)}%`,
                    width: `${toWidth(LUNCH_BREAK_START_MINUTES, LUNCH_BREAK_END_MINUTES)}%`,
                  }}
                  className="absolute inset-y-0 bg-hatch-recess border-x border-dashed border-recess/40 flex items-center justify-center pointer-events-none z-10"
                >
                  <Utensils className="w-3 h-3 text-recess/80" />
                </div>

                {commonFreeSlots.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-[11px] font-mono text-subtle">
                    No joint slot ≥ {minDurationMinutes}m
                  </div>
                ) : (
                  commonFreeSlots.map((slot) => (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() =>
                        onBookSlot({
                          date,
                          startMinutes: slot.startMinutes,
                          endMinutes: Math.min(
                            slot.endMinutes,
                            slot.startMinutes + Math.max(30, minDurationMinutes)
                          ),
                          batches,
                        })
                      }
                      style={{
                        left: `${toPct(slot.startMinutes)}%`,
                        width: `${toWidth(slot.startMinutes, slot.endMinutes)}%`,
                      }}
                      className="absolute inset-y-1.5 rounded-sm bg-open/20 hover:bg-open/30 border border-open/50 text-ink flex flex-col items-center justify-center px-1 cursor-pointer transition-colors hover:z-20"
                      title={`Reserve joint window ${slot.formattedRange}`}
                    >
                      <span className="font-mono text-[10px] font-bold text-open truncate">
                        {slot.durationFormatted}
                      </span>
                      <span className="font-mono text-[9px] text-muted truncate">
                        {slot.startTime}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Tracks */}
          <div className="space-y-3">
            {tracks.map((track) => (
              <div
                key={track.key}
                className="gantt-track grid grid-cols-12 items-center"
              >
                <div className="col-span-2 pr-4">
                  <div className="text-[13px] font-semibold text-ink truncate">
                    {track.label}
                  </div>
                  <div className="font-mono text-[10px] text-subtle mt-0.5 truncate">
                    {track.meta}
                  </div>
                </div>

                <div className="col-span-10 relative h-16 rounded-md bg-sunken/80 border border-line overflow-hidden">
                  {/* Subtle vertical hour gridlines */}
                  {HOURS.slice(1, -1).map((m) => (
                    <div
                      key={m}
                      style={{ left: `${toPct(m)}%` }}
                      className="absolute inset-y-0 w-px bg-ink/[0.045] pointer-events-none"
                    />
                  ))}

                  {/* Lunch Recess */}
                  <div
                    style={{
                      left: `${toPct(LUNCH_BREAK_START_MINUTES)}%`,
                      width: `${toWidth(LUNCH_BREAK_START_MINUTES, LUNCH_BREAK_END_MINUTES)}%`,
                    }}
                    className="absolute inset-y-0 bg-hatch-recess border-x border-dashed border-recess/40 flex items-center justify-center pointer-events-none z-10"
                  >
                    <span className="font-mono text-[9px] font-semibold uppercase tracking-widest text-recess/90">
                      Recess
                    </span>
                  </div>

                  {/* Open Gaps */}
                  {track.freeSlots.map((slot) => {
                    const meets = !track.checkMin || slot.durationMinutes >= minDurationMinutes;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        disabled={!meets}
                        onClick={() => onBookSlot(track.bookMeta(slot))}
                        style={{
                          left: `${toPct(slot.startMinutes)}%`,
                          width: `${toWidth(slot.startMinutes, slot.endMinutes)}%`,
                        }}
                        title={
                          meets
                            ? `Reserve ${slot.formattedRange}`
                            : `Too short (${slot.durationFormatted} < ${minDurationMinutes}m)`
                        }
                        className={`absolute inset-y-1.5 rounded-sm border border-dashed flex flex-col items-center justify-center px-1.5 transition-colors overflow-hidden ${
                          meets
                            ? 'bg-open/[0.08] border-open/35 hover:bg-open/[0.18] hover:border-open/70 text-open cursor-pointer group'
                            : 'bg-transparent border-line text-subtle/60 opacity-60 cursor-not-allowed'
                        }`}
                      >
                        <span className="font-mono text-[10px] font-semibold truncate flex items-center gap-0.5">
                          {meets && <Plus className="w-2.5 h-2.5 opacity-0 group-hover:opacity-100 transition-opacity" />}
                          {slot.durationFormatted}
                        </span>
                        <span className="font-mono text-[8.5px] opacity-75 truncate">
                          {slot.startTime}
                        </span>
                      </button>
                    );
                  })}

                  {/* Occupied Classes */}
                  {track.occupied.map((row) => {
                    const accent = getSubjectAccent(row.subject);
                    return (
                      <div
                        key={row.id}
                        onMouseEnter={(e) => {
                          setHoveredRow(row);
                          const rect = e.currentTarget.getBoundingClientRect();
                          setTooltipPos({ x: rect.left + rect.width / 2, y: rect.top });
                        }}
                        onMouseLeave={() => setHoveredRow(null)}
                        style={{
                          left: `${toPct(row.startMinutes)}%`,
                          width: `${toWidth(row.startMinutes, row.endMinutes)}%`,
                        }}
                        className={`absolute inset-y-1.5 rounded-sm border px-2 flex flex-col justify-center overflow-hidden cursor-pointer hover:z-20 transition-transform hover:scale-[1.015] ${accent.tint} ${accent.border}`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${accent.dot}`} />
                          <span className="text-[11px] font-semibold text-ink truncate leading-tight">
                            {row.subject}
                          </span>
                        </div>
                        <span className="font-mono text-[9.5px] text-muted truncate mt-0.5">
                          {track.subLabel(row)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Unified What-If Conflict Simulator */}
      <section className="rounded-xl border border-line bg-surface p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <div className="flex items-center gap-3">
            <SlidersHorizontal className="w-4 h-4 text-signal" />
            <div>
              <div className="kicker">What-If Simulator</div>
              <h3 className="font-display font-semibold text-base text-ink mt-0.5">
                3-Way Conflict Pre-Flight Check
              </h3>
            </div>
          </div>
          <span className="font-mono text-[10px] text-subtle">
            Uses canonical conflict engine · 5m buffer · Lunch lock ({LUNCH_BREAK_LABEL})
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="kicker block mb-1.5">Start Time</label>
            <input
              type="text"
              value={simStart}
              onChange={(e) => setSimStart(e.target.value)}
              className="w-full h-10 px-3 rounded-md bg-sunken border border-line text-xs font-mono text-ink focus:outline-none focus:border-signal"
            />
          </div>
          <div>
            <label className="kicker block mb-1.5">End Time</label>
            <input
              type="text"
              value={simEnd}
              onChange={(e) => setSimEnd(e.target.value)}
              className="w-full h-10 px-3 rounded-md bg-sunken border border-line text-xs font-mono text-ink focus:outline-none focus:border-signal"
            />
          </div>
          <div>
            <label className="kicker block mb-1.5">Cohort</label>
            <select
              value={simBatch}
              onChange={(e) => setSimBatch(e.target.value)}
              className="w-full h-10 px-3 rounded-md bg-sunken border border-line text-xs text-ink focus:outline-none focus:border-signal cursor-pointer"
            >
              {allBatches.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="kicker block mb-1.5">Faculty</label>
            <select
              value={simTeacher}
              onChange={(e) => setSimTeacher(e.target.value)}
              className="w-full h-10 px-3 rounded-md bg-sunken border border-line text-xs text-ink focus:outline-none focus:border-signal cursor-pointer"
            >
              {allTeachers.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="kicker block mb-1.5">Venue</label>
            <select
              value={simVenue}
              onChange={(e) => setSimVenue(e.target.value)}
              className="w-full h-10 px-3 rounded-md bg-sunken border border-line text-xs text-ink focus:outline-none focus:border-signal cursor-pointer"
            >
              {allVenues.map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </div>
        </div>

        {!simResult.valid ? (
          <div className="p-3.5 rounded-md border border-recess/30 bg-recess/10 text-xs text-recess font-mono">
            {simResult.error}
          </div>
        ) : !simResult.hasConflict ? (
          <div className="p-4 rounded-md border border-open/30 bg-open/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-open mt-0.5 flex-shrink-0" />
              <div className="text-xs">
                <div className="font-semibold text-ink">
                  All clear — zero clashes detected
                </div>
                <div className="font-mono text-[11px] text-muted mt-0.5">
                  {simStart} – {simEnd} · {simBatch} · {simTeacher} · {simVenue}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onBookSlot({
                  date,
                  startMinutes: simResult.startMinutes,
                  endMinutes: simResult.endMinutes,
                  batch: simBatch,
                  batches: [simBatch],
                  teacherName: simTeacher,
                  venue: simVenue,
                })
              }
              className="h-9 px-4 rounded-md bg-open text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:brightness-110 transition whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Instant Reserve
            </button>
          </div>
        ) : (
          <div className="p-4 rounded-md border border-crimson/30 bg-crimson/[0.07] space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-crimson">
              <AlertTriangle className="w-4 h-4" />
              {simResult.conflicts.length} Conflict{simResult.conflicts.length === 1 ? '' : 's'} Detected
            </div>
            <ul className="space-y-1 text-xs text-muted pl-6 list-disc">
              {simResult.conflicts.map((c, i) => (
                <li key={i}>{c.description}</li>
              ))}
            </ul>
            {simResult.suggestions.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-crimson/20">
                <span className="kicker text-recess">Quick Fix:</span>
                {simResult.suggestions.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={s.apply}
                    className="h-8 px-3 rounded-md bg-surface border border-line hover:border-signal text-xs font-mono text-ink inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    {s.label}
                    <ArrowRight className="w-3 h-3 text-signal" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Hover Tooltip with Spring Physics */}
      <AnimatePresence>
        {hoveredRow && tooltipPos && (
          <motion.div
            key={hoveredRow.id}
            initial={{ opacity: 0, scale: 0.92, y: hoveredRow && tooltipPos.y < 190 ? -6 : 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={SPRING_TACTILE}
            style={{
              position: 'fixed',
              left: `${tooltipPos.x}px`,
              top: tooltipPos.y < 190 ? `${tooltipPos.y + 42}px` : `${tooltipPos.y - 10}px`,
              transform: tooltipPos.y < 190 ? 'translate(-50%, 0%)' : 'translate(-50%, -100%)',
            }}
            className="z-50 w-64 rounded-lg bg-surface border border-line-strong shadow-float p-3.5 text-xs space-y-1.5 pointer-events-none"
          >
            <div className="flex items-center justify-between border-b border-line pb-1.5 font-mono text-[10px]">
              <span className="text-signal font-semibold uppercase">Scheduled</span>
              <span className="text-subtle">{hoveredRow.date}</span>
            </div>
            <div className="font-display font-semibold text-sm text-ink leading-snug">
              {hoveredRow.subject}
            </div>
            <div className="font-mono text-[11px] text-muted space-y-0.5">
              <div>{hoveredRow.courseSem} · {hoveredRow.venue}</div>
              <div>{hoveredRow.teacherName}</div>
              <div className="text-open pt-1">
                {hoveredRow.time} ({formatDuration(hoveredRow.endMinutes - hoveredRow.startMinutes)})
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
