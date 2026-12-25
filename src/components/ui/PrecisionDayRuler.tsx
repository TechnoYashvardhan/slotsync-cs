import React, { useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { AnimatePresence, motion, useMotionValue, useSpring } from 'motion/react';
import type { ScheduleRow } from '../../types/schedule';
import {
  DEPT_START_MINUTES,
  DEPT_END_MINUTES,
  TOTAL_OPERATING_MINUTES,
  LUNCH_BREAK_START_MINUTES,
  LUNCH_BREAK_END_MINUTES,
  minutesToReadable,
  formatFriendlyDate,
} from '../../utils/timeUtils';
import { getSubjectAccent } from '../../utils/subjectTheme';
import { EASE_EXPO, SPRING_TACTILE } from './MotionCraft';

gsap.registerPlugin(useGSAP);

interface PrecisionDayRulerProps {
  schedule: ScheduleRow[];
  targetDate: string;
  allVenuesCount: number;
  onSelectSlot?: (minutes: number) => void;
}

const HOUR_MARKS = [480, 540, 600, 660, 720, 780, 840, 900, 960, 1020];

function shortHourLabel(minutes: number): string {
  const h = Math.floor(minutes / 60);
  if (h === 12) return '12 PM';
  return h > 12 ? `${h - 12} PM` : `${h} AM`;
}

export const PrecisionDayRuler: React.FC<PrecisionDayRulerProps> = ({
  schedule,
  targetDate,
  allVenuesCount,
  onSelectSlot,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const sweepRef = useRef<HTMLDivElement>(null);
  const [scrubMin, setScrubMin] = useState<number | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  // Liquid spring-damped needle tracking
  const rawPct = useMotionValue(0);
  const smoothPct = useSpring(rawPct, { stiffness: 360, damping: 32, mass: 0.5 });
  const needleLeft = useMotionValue('0%');
  smoothPct.on('change', (v) => needleLeft.set(`${v}%`));

  const dayRows = useMemo(
    () =>
      schedule
        .filter((r) => r.date === targetDate)
        .sort((a, b) => a.startMinutes - b.startMinutes),
    [schedule, targetDate]
  );

  const lanedRows = useMemo(() => {
    const laneEnds: number[] = [];
    const placed = dayRows.map((row) => {
      let lane = laneEnds.findIndex((end) => end <= row.startMinutes);
      if (lane === -1) {
        lane = laneEnds.length;
        laneEnds.push(row.endMinutes);
      } else {
        laneEnds[lane] = row.endMinutes;
      }
      return { row, lane };
    });
    return { placed, laneCount: Math.max(1, laneEnds.length) };
  }, [dayRows]);

  const activeAtScrub = useMemo(() => {
    if (scrubMin === null) return [];
    return dayRows.filter((r) => scrubMin >= r.startMinutes && scrubMin < r.endMinutes);
  }, [dayRows, scrubMin]);

  const isLunchAtScrub =
    scrubMin !== null &&
    scrubMin >= LUNCH_BREAK_START_MINUTES &&
    scrubMin < LUNCH_BREAK_END_MINUTES;

  // Choreographed sweeping scan on mount — glides 8 AM → 5 PM and wakes each block
  useGSAP(
    () => {
      const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReduced) return;

      const tl = gsap.timeline({ delay: 0.35 });
      tl.fromTo(
        '.ruler-bar',
        { scaleX: 0.85, y: 10, opacity: 0, transformOrigin: 'left center' },
        {
          scaleX: 1,
          y: 0,
          opacity: 1,
          duration: 0.55,
          stagger: { each: 0.055, from: 'start' },
          ease: 'expo.out',
        }
      );

      if (sweepRef.current) {
        tl.fromTo(
          sweepRef.current,
          { left: '0%', opacity: 0 },
          {
            left: '100%',
            opacity: 1,
            duration: 1.35,
            ease: 'power3.inOut',
          },
          '<'
        ).to(sweepRef.current, { opacity: 0, duration: 0.35, ease: 'power2.out' });
      }
    },
    { dependencies: [targetDate, dayRows.length], scope: containerRef }
  );

  const toPct = (m: number) =>
    ((Math.max(DEPT_START_MINUTES, Math.min(DEPT_END_MINUTES, m)) - DEPT_START_MINUTES) /
      TOTAL_OPERATING_MINUTES) *
    100;

  const handlePointerMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    rawPct.set(ratio * 100);
    const rawMin = DEPT_START_MINUTES + ratio * TOTAL_OPERATING_MINUTES;
    setScrubMin(Math.round(rawMin / 5) * 5);
  };

  return (
    <motion.div
      ref={containerRef}
      initial={{ opacity: 0, y: 20, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.65, delay: 0.25, ease: EASE_EXPO }}
      className="w-full rounded-xl border border-line bg-surface p-5 sm:p-6 shadow-panel space-y-4"
    >
      {/* Header row */}
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="flex flex-wrap items-baseline gap-2.5">
          <h3 className="font-display font-medium text-lg text-ink">
            {formatFriendlyDate(targetDate)}
          </h3>
          <span className="text-[13px] text-muted">
            {dayRows.length} {dayRows.length === 1 ? 'class' : 'classes'} scheduled
          </span>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={scrubMin !== null ? 'active' : 'idle'}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            className="text-[13px] text-muted tabular"
          >
            {scrubMin !== null ? (
              <span className="inline-flex items-center gap-2">
                <strong className="font-mono text-signal font-medium">
                  {minutesToReadable(scrubMin)}
                </strong>
                <span>
                  {isLunchAtScrub
                    ? 'Lunch break'
                    : activeAtScrub.length > 0
                    ? `${activeAtScrub.length} of ${Math.max(1, allVenuesCount)} labs busy`
                    : 'All labs are open'}
                </span>
              </span>
            ) : (
              <span>Move across the day to check any time</span>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Interactive Timeline Strip */}
      <div className="overflow-x-auto no-scrollbar">
        <div
          onMouseMove={handlePointerMove}
          onMouseLeave={() => {
            setScrubMin(null);
            setHoveredId(null);
          }}
          onClick={() => {
            if (scrubMin !== null && !isLunchAtScrub && onSelectSlot) {
              onSelectSlot(Math.min(DEPT_END_MINUTES - 60, scrubMin));
            }
          }}
          className="relative min-w-[640px] rounded-lg border border-line bg-sunken/70 px-4 pt-9 pb-9 cursor-crosshair select-none overflow-hidden"
        >
          <div className="relative h-28 sm:h-32">
            {/* Hour guide lines */}
            {HOUR_MARKS.map((m, i) => (
              <div
                key={m}
                style={{ left: `${toPct(m)}%` }}
                className="absolute top-0 bottom-0 -translate-x-px pointer-events-none"
              >
                <div className="w-px h-full bg-ink/[0.07]" />
                <span
                  className={`absolute -bottom-6 font-mono text-[10.5px] text-subtle tabular whitespace-nowrap ${
                    i === 0
                      ? 'left-0'
                      : i === HOUR_MARKS.length - 1
                      ? 'right-0'
                      : 'left-0 -translate-x-1/2'
                  }`}
                >
                  {shortHourLabel(m)}
                </span>
              </div>
            ))}

            {/* Lunch Break band */}
            <div
              style={{
                left: `${toPct(LUNCH_BREAK_START_MINUTES)}%`,
                width: `${toPct(LUNCH_BREAK_END_MINUTES) - toPct(LUNCH_BREAK_START_MINUTES)}%`,
              }}
              className="absolute top-0 bottom-0 bg-hatch-recess border-x border-dashed border-recess/40 flex items-center justify-center pointer-events-none rounded-sm"
            >
              <span className="text-[11px] font-medium text-recess px-2 py-0.5 rounded-sm bg-sunken/80">
                Lunch break
              </span>
            </div>

            {/* Class blocks */}
            {lanedRows.placed.map(({ row, lane }) => {
              const accent = getSubjectAccent(row.subject);
              const laneHeight = 100 / Math.min(3, lanedRows.laneCount);
              const topPct = (lane % 3) * laneHeight + 5;
              const heightPct = Math.max(24, laneHeight - 10);
              const isHighlighted =
                hoveredId === row.id ||
                (scrubMin !== null && scrubMin >= row.startMinutes && scrubMin < row.endMinutes);

              return (
                <motion.div
                  key={row.id}
                  onMouseEnter={() => setHoveredId(row.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  whileHover={{ scale: 1.03, y: -2, transition: SPRING_TACTILE }}
                  style={{
                    left: `${toPct(row.startMinutes)}%`,
                    width: `${Math.max(2, toPct(row.endMinutes) - toPct(row.startMinutes))}%`,
                    top: `${topPct}%`,
                    height: `${heightPct}%`,
                  }}
                  className={`ruler-bar absolute rounded-md border px-2.5 flex flex-col justify-center overflow-hidden transition-shadow duration-200 ${
                    accent.tint
                  } ${accent.border} ${
                    isHighlighted ? 'ring-1 ring-signal z-20 shadow-panel' : 'z-10'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${accent.dot}`} />
                    <span className="text-[12px] font-semibold text-ink truncate leading-tight">
                      {row.courseSem}
                    </span>
                  </div>
                  <span className="text-[11px] text-muted truncate leading-tight mt-0.5">
                    {row.subject}
                  </span>
                </motion.div>
              );
            })}

            {/* One-time choreographed mount sweep beam */}
            <div
              ref={sweepRef}
              aria-hidden="true"
              className="pointer-events-none absolute -top-3 -bottom-3 w-[2px] opacity-0 z-30"
              style={{
                background:
                  'linear-gradient(to bottom, transparent, rgb(var(--c-signal)) 20%, rgb(var(--c-signal)) 80%, transparent)',
                boxShadow: '0 0 18px 2px rgb(var(--c-signal) / 0.45)',
              }}
            />

            {/* Liquid spring-damped hover needle + floating time pill */}
            <AnimatePresence>
              {scrubMin !== null && (
                <motion.div
                  initial={{ opacity: 0, scaleY: 0.7 }}
                  animate={{ opacity: 1, scaleY: 1 }}
                  exit={{ opacity: 0, scaleY: 0.8 }}
                  transition={{ duration: 0.16 }}
                  style={{ left: needleLeft }}
                  className="absolute -top-2 -bottom-2 w-px bg-signal z-30 pointer-events-none"
                >
                  <div className="absolute -top-7 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-sm bg-signal text-signal-ink font-mono text-[10px] font-semibold whitespace-nowrap shadow-signal-glow tabular">
                    {minutesToReadable(scrubMin)}
                  </div>
                  <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-signal" />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Live readout footer */}
      <div className="min-h-[28px] flex flex-wrap items-center gap-2 text-[13px]">
        <AnimatePresence mode="wait">
          {scrubMin === null ? (
            <motion.span
              key="hint"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-subtle"
            >
              Classes run 8:00 AM to 5:00 PM, with lunch paused from 10:30 to 11:45 AM and a 5-minute break between rooms.
            </motion.span>
          ) : isLunchAtScrub ? (
            <motion.span
              key="lunch"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="text-recess font-medium"
            >
              Department lunch break (10:30 AM – 11:45 AM) — no classes scheduled during recess.
            </motion.span>
          ) : activeAtScrub.length === 0 ? (
            <motion.span
              key="open"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="text-open font-medium"
            >
              Everyone is free at {minutesToReadable(scrubMin)} — click anywhere here to book a session.
            </motion.span>
          ) : (
            <motion.div
              key={`busy-${activeAtScrub.map((r) => r.id).join('-')}`}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              className="flex flex-wrap items-center gap-2"
            >
              {activeAtScrub.map((r) => (
                <span
                  key={r.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-elevated border border-line text-ink text-[12px]"
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${getSubjectAccent(r.subject).dot}`} />
                  <span className="font-semibold">{r.courseSem}</span>
                  <span className="text-subtle">in</span>
                  <span className="text-muted">{r.venue}</span>
                </span>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
};
