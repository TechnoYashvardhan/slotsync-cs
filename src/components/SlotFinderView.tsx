import React, { useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { motion } from 'motion/react';
import {
  Calendar,
  Clock,
  Users,
  ArrowUpRight,
  User,
  MapPin,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { FreeSlot, ScheduleRow } from '../types/schedule';
import { getAvailableTeachers, getAvailableVenues } from '../utils/conflictChecker';
import {
  htmlDateToDDMMYYYY,
  ddmmYYYYToHtmlDate,
  minutesToReadable,
} from '../utils/timeUtils';
import { MagneticButton } from './ui/MagneticButton';
import { MaskedTextReveal, SpotlightCard, EASE_EXPO } from './ui/MotionCraft';

gsap.registerPlugin(useGSAP);

interface SlotFinderViewProps {
  availableDates: string[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
  availableBatches: string[];
  selectedBatches: string[];
  onToggleBatch: (batch: string) => void;
  onSelectAllBatches: () => void;
  onSelectSingleBatch?: (batch: string) => void;
  selectedDuration: number;
  onSelectDuration: (duration: number) => void;
  freeSlots: FreeSlot[];
  schedule: ScheduleRow[];
  allTeachers: string[];
  allVenues: string[];
  onBookSlot: (slot: {
    date: string;
    startMinutes: number;
    endMinutes: number;
    batch?: string;
    batches?: string[];
  }) => void;
  onNavigateToTimeline: () => void;
}

const DURATION_PRESETS = [
  { label: '30m', minutes: 30 },
  { label: '45m', minutes: 45 },
  { label: '1h', minutes: 60 },
  { label: '1.5h', minutes: 90 },
  { label: '2h', minutes: 120 },
  { label: '3h', minutes: 180 },
];

export const SlotFinderView: React.FC<SlotFinderViewProps> = ({
  availableDates,
  selectedDate,
  onSelectDate,
  availableBatches,
  selectedBatches,
  onToggleBatch,
  onSelectAllBatches,
  onSelectSingleBatch,
  selectedDuration,
  onSelectDuration,
  freeSlots,
  schedule,
  allTeachers,
  allVenues,
  onBookSlot,
  onNavigateToTimeline,
}) => {
  const hiddenDateRef = useRef<HTMLInputElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReduced) return;
      gsap.fromTo(
        '.slot-card',
        { y: 18, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.48, stagger: 0.045, ease: 'power3.out', clearProps: 'transform' }
      );
    },
    { dependencies: [selectedDate, selectedDuration, selectedBatches.join(','), freeSlots.length], scope: gridRef }
  );

  const handleSingleBatch = () => {
    const keep = selectedBatches[0] || availableBatches[0];
    if (!keep) return;
    if (onSelectSingleBatch) {
      onSelectSingleBatch(keep);
    } else {
      // Fallback: remove all except the first
      selectedBatches.slice(1).forEach((b) => onToggleBatch(b));
    }
  };

  return (
    <div ref={gridRef} className="space-y-12 pb-12">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-line pb-8">
        <div className="space-y-2.5">
          <h1 className="font-display font-medium text-3xl sm:text-4xl tracking-[-0.02em] text-ink leading-tight">
            <MaskedTextReveal text="Find free time" stagger={0.055} />
          </h1>
          <p className="text-[15px] text-muted max-w-xl leading-relaxed">
            Choose a date, how long you need, and which batches should attend. Lunch break (10:30–11:45 AM) and 5-minute walking gaps are already respected.
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="font-display font-bold text-3xl text-open tabular leading-none">
              {freeSlots.length}
            </div>
            <div className="kicker mt-1">
              Open Slot{freeSlots.length === 1 ? '' : 's'}
            </div>
          </div>
        </div>
      </header>

      {/* Parameter Console */}
      <section className="grid grid-cols-1 lg:grid-cols-12 border border-line rounded-xl bg-surface overflow-hidden divide-y lg:divide-y-0 lg:divide-x divide-line">
        {/* 1. Date */}
        <div className="lg:col-span-4 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <label className="text-[13px] font-semibold flex items-center gap-1.5 text-ink">
              <Calendar className="w-3.5 h-3.5 text-signal" />
              Date
            </label>
            <button
              type="button"
              onClick={() => hiddenDateRef.current?.showPicker?.() || hiddenDateRef.current?.click()}
              className="text-[12px] font-medium text-signal hover:underline cursor-pointer"
            >
              Open calendar
            </button>
          </div>

          <button
            type="button"
            onClick={() => hiddenDateRef.current?.showPicker?.() || hiddenDateRef.current?.click()}
            className="w-full h-12 px-4 rounded-md bg-elevated border border-line hover:border-line-strong flex items-center justify-between cursor-pointer transition-colors"
          >
            <span className="font-mono text-base font-bold text-ink tabular">{selectedDate}</span>
            <Calendar className="w-4 h-4 text-subtle" />
          </button>
          <input
            ref={hiddenDateRef}
            type="date"
            value={ddmmYYYYToHtmlDate(selectedDate)}
            onChange={(e) => {
              const converted = htmlDateToDDMMYYYY(e.target.value);
              if (converted) onSelectDate(converted);
            }}
            className="sr-only"
          />

          <div className="flex flex-wrap gap-1.5 pt-1">
            {availableDates.slice(0, 6).map((d) => {
              const active = selectedDate === d;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => onSelectDate(d)}
                  className={`px-2 py-1 rounded-xs font-mono text-[10.5px] tabular transition-colors cursor-pointer border ${
                    active
                      ? 'bg-ink text-canvas border-ink font-semibold'
                      : 'bg-sunken text-muted border-line hover:text-ink'
                  }`}
                >
                  {d.slice(0, 5)}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Duration */}
        <div className="lg:col-span-4 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <label className="text-[13px] font-semibold flex items-center gap-1.5 text-ink">
              <Clock className="w-3.5 h-3.5 text-signal" />
              How long
            </label>
            <span className="text-[12px] text-muted tabular">
              {selectedDuration} min
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {DURATION_PRESETS.map((p) => {
              const active = selectedDuration === p.minutes;
              return (
                <button
                  key={p.minutes}
                  type="button"
                  onClick={() => onSelectDuration(p.minutes)}
                  className={`relative h-11 rounded-md font-mono text-xs font-semibold transition-colors cursor-pointer border ${
                    active
                      ? 'text-signal-ink border-signal'
                      : 'bg-sunken text-muted border-line hover:text-ink hover:border-line-strong'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="durationActive"
                      className="absolute inset-0 bg-signal rounded-md"
                      transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    />
                  )}
                  <span className="relative z-10">{p.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Cohorts */}
        <div className="lg:col-span-4 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <label className="text-[13px] font-semibold flex items-center gap-1.5 text-ink">
              <Users className="w-3.5 h-3.5 text-signal" />
              Batches ({selectedBatches.length})
            </label>
            <div className="flex items-center gap-2 text-[12px] font-medium">
              <button
                type="button"
                onClick={onSelectAllBatches}
                className="text-open hover:underline cursor-pointer"
              >
                All
              </button>
              {selectedBatches.length > 1 && (
                <>
                  <span className="text-subtle">·</span>
                  <button
                    type="button"
                    onClick={handleSingleBatch}
                    className="text-muted hover:text-ink cursor-pointer"
                  >
                    Just one
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {availableBatches.map((batch) => {
              const active = selectedBatches.includes(batch);
              return (
                <button
                  key={batch}
                  type="button"
                  onClick={() => onToggleBatch(batch)}
                  className={`px-3 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer inline-flex items-center gap-2 border ${
                    active
                      ? 'bg-ink text-canvas border-ink font-semibold'
                      : 'bg-sunken text-muted border-line hover:text-ink hover:border-line-strong'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      active ? 'bg-signal' : 'bg-subtle/60'
                    }`}
                  />
                  {batch}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Joint Coordination Notice */}
      {selectedBatches.length > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 rounded-lg border border-open/25 bg-open/[0.06] text-xs">
          <div className="flex items-center gap-2.5 text-ink">
            <Sparkles className="w-4 h-4 text-open flex-shrink-0" />
            <span>
              <strong>Intersection Mode:</strong> Showing only windows where all{' '}
              <span className="font-mono font-semibold text-open">
                {selectedBatches.length} cohorts
              </span>{' '}
              are free simultaneously.
            </span>
          </div>
          <button
            type="button"
            onClick={onNavigateToTimeline}
            className="font-mono text-[11px] font-semibold text-open hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            COMPARE ON TIMELINE <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Results Grid */}
      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="kicker">
            Results · {selectedDate} · ≥ {selectedDuration}m
          </div>
          <button
            type="button"
            onClick={onNavigateToTimeline}
            className="font-mono text-[11px] text-muted hover:text-ink inline-flex items-center gap-1 transition-colors cursor-pointer"
          >
            TIMELINE VIEW <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {freeSlots.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line-strong bg-hatch-empty py-20 px-6 text-center space-y-4">
            <div className="font-display font-bold text-xl text-ink">
              No continuous {selectedDuration}m window found
            </div>
            <p className="text-xs text-muted max-w-md mx-auto">
              Every block on {selectedDate} is either occupied or separated by the mandatory lunch recess. Try a shorter duration or fewer cohorts.
            </p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onSelectDuration(30)}
                className="h-9 px-4 rounded-md bg-signal text-signal-ink text-xs font-semibold cursor-pointer hover:brightness-110"
              >
                Try 30 min
              </button>
              <button
                type="button"
                onClick={onNavigateToTimeline}
                className="h-9 px-4 rounded-md bg-surface border border-line text-ink text-xs font-medium cursor-pointer hover:bg-elevated"
              >
                Inspect Matrix
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {freeSlots.map((slot, idx) => {
              const { available: freeFaculty } = getAvailableTeachers(
                schedule,
                allTeachers,
                slot.date,
                slot.startMinutes,
                slot.endMinutes
              );
              const { available: freeRooms } = getAvailableVenues(
                schedule,
                allVenues,
                slot.date,
                slot.startMinutes,
                slot.endMinutes
              );

              return (
                <SpotlightCard
                  key={slot.id}
                  as="article"
                  delay={idx * 0.05}
                  className="slot-card group rounded-xl border border-line bg-surface p-6 shadow-panel"
                >
                  <div className="space-y-5">
                    <div className="flex items-center justify-between font-mono text-[10.5px]">
                      <span className="text-subtle">
                        SLOT {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="px-2 py-0.5 rounded-xs bg-open/12 text-open font-semibold">
                        {slot.durationFormatted}
                      </span>
                    </div>

                    <div>
                      <div className="font-mono font-bold text-2xl sm:text-[26px] tracking-tight text-ink tabular leading-tight">
                        {minutesToReadable(slot.startMinutes)}
                      </div>
                      <div className="font-mono text-xs text-subtle mt-1 flex items-center gap-2 tabular">
                        <span>→</span>
                        <span className="text-muted font-medium">
                          {minutesToReadable(slot.endMinutes)}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2 pt-4 border-t border-line text-xs font-mono">
                      <div className="flex items-center justify-between">
                        <span className="text-muted inline-flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-subtle" /> Faculty free
                        </span>
                        <span className="text-ink font-semibold tabular">
                          {freeFaculty.length}/{allTeachers.length}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted inline-flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-subtle" /> Labs open
                        </span>
                        <span className="text-ink font-semibold tabular">
                          {freeRooms.length}/{allVenues.length}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted inline-flex items-center gap-1.5">
                          <ShieldCheck className="w-3.5 h-3.5 text-open" /> Scope
                        </span>
                        <span className="text-open truncate max-w-[160px] text-right">
                          {slot.applicableBatches.length > 1
                            ? `${slot.applicableBatches.length} cohorts`
                            : slot.applicableBatches[0]}
                        </span>
                      </div>
                    </div>
                  </div>

                  <MagneticButton
                    type="button"
                    strength={0.14}
                    onClick={() =>
                      onBookSlot({
                        date: slot.date,
                        startMinutes: slot.startMinutes,
                        endMinutes: slot.endMinutes,
                        batch:
                          slot.applicableBatches.length === 1
                            ? slot.applicableBatches[0]
                            : undefined,
                        batches: slot.applicableBatches,
                      })
                    }
                    className="mt-6 w-full h-10 rounded-lg border border-line-strong bg-canvas hover:bg-signal hover:border-signal hover:text-signal-ink text-ink text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-200 cursor-pointer active:scale-[0.97]"
                  >
                    <span>Reserve Window</span>
                    <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </MagneticButton>
                </SpotlightCard>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
