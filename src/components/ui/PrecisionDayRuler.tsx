import React, { useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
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
  const [scrubMin, setScrubMin] = useState<number | null>(null);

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

  useGSAP(
    () => {
      const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReduced) return;
      gsap.fromTo(
        '.ruler-bar',
        { scaleX: 0.9, opacity: 0, transformOrigin: 'left center' },
        { scaleX: 1, opacity: 1, duration: 0.42, stagger: 0.04, ease: 'power2.out' }
      );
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
    const rawMin = DEPT_START_MINUTES + ratio * TOTAL_OPERATING_MINUTES;
    setScrubMin(Math.round(rawMin / 5) * 5);
  };

  return (
    <div ref={containerRef} className="w-full rounded-xl border border-line bg-surface p-5 sm:p-6 shadow-panel space-y-4">
      {/* Header row — plain human copy, wraps cleanly on narrow screens */}
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="flex flex-wrap items-baseline gap-2.5">
          <h3 className="font-display font-medium text-lg text-ink">
            {formatFriendlyDate(targetDate)}
          </h3>
          <span className="text-[13px] text-muted">
            {dayRows.length} {dayRows.length === 1 ? 'class' : 'classes'} scheduled
          </span>
        </div>

        <div className="text-[13px] text-muted tabular">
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
        </div>
      </div>

      {/* Timeline strip */}
      <div className="overflow-x-auto no-scrollbar">
        <div
          onMouseMove={handlePointerMove}
          onMouseLeave={() => setScrubMin(null)}
          onClick={() => {
            if (scrubMin !== null && !isLunchAtScrub && onSelectSlot) {
              onSelectSlot(Math.min(DEPT_END_MINUTES - 60, scrubMin));
            }
          }}
          className="relative min-w-[640px] rounded-lg border border-line bg-sunken/70 px-4 pt-5 pb-9 cursor-crosshair select-none"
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
              <span className="text-[11px] font-medium text-recess px-2 py-0.5 rounded-sm bg-sunken/75">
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
                scrubMin !== null && scrubMin >= row.startMinutes && scrubMin < row.endMinutes;

              return (
                <div
                  key={row.id}
                  style={{
                    left: `${toPct(row.startMinutes)}%`,
                    width: `${Math.max(2, toPct(row.endMinutes) - toPct(row.startMinutes))}%`,
                    top: `${topPct}%`,
                    height: `${heightPct}%`,
                  }}
                  className={`ruler-bar absolute rounded-md border px-2.5 flex flex-col justify-center overflow-hidden transition-all duration-150 ${
                    accent.tint
                  } ${accent.border} ${
                    isHighlighted ? 'ring-1 ring-signal z-20' : 'z-10'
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
                </div>
              );
            })}

            {/* Scrubber line */}
            {scrubMin !== null && (
              <div
                style={{ left: `${toPct(scrubMin)}%` }}
                className="absolute -top-2 -bottom-2 w-px bg-signal z-30 pointer-events-none"
              >
                <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-signal" />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Live readout footer */}
      <div className="min-h-[26px] flex flex-wrap items-center gap-2 text-[13px]">
        {scrubMin === null ? (
          <span className="text-subtle">
            Classes run 8:00 AM to 5:00 PM, with lunch paused from 10:30 to 11:45 AM and a 5-minute break between rooms.
          </span>
        ) : isLunchAtScrub ? (
          <span className="text-recess font-medium">
            Department lunch break (10:30 AM – 11:45 AM) — no classes scheduled during recess.
          </span>
        ) : activeAtScrub.length === 0 ? (
          <span className="text-open font-medium">
            Everyone is free at {minutesToReadable(scrubMin)} — click anywhere here to book a session.
          </span>
        ) : (
          activeAtScrub.map((r) => (
            <span
              key={r.id}
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-elevated border border-line text-ink text-[12px]"
            >
              <span className={`w-1.5 h-1.5 rounded-full ${getSubjectAccent(r.subject).dot}`} />
              <span className="font-semibold">{r.courseSem}</span>
              <span className="text-subtle">in</span>
              <span className="text-muted">{r.venue}</span>
            </span>
          ))
        )}
      </div>
    </div>
  );
};
