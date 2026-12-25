import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import confetti from 'canvas-confetti';
import {
  X,
  Calendar,
  Clock,
  User,
  MapPin,
  AlertTriangle,
  ShieldCheck,
  Repeat,
  BookOpen,
  AlertCircle,
} from 'lucide-react';
import type { ScheduleRow } from '../types/schedule';
import {
  minutesToReadable,
  formatTimeRangeToCSV,
  formatDuration,
  formatFriendlyDate,
  DEPT_START_MINUTES,
  DEPT_END_MINUTES,
  addWeeksToDDMMYYYY,
  getDayOfWeek,
  overlapsLunchBreak,
  LUNCH_BREAK_LABEL,
  htmlDateToDDMMYYYY,
  ddmmYYYYToHtmlDate,
} from '../utils/timeUtils';
import {
  checkBookingConflicts,
  getAvailableTeachers,
  getAvailableVenues,
} from '../utils/conflictChecker';

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialDate: string;
  initialStartMinutes: number;
  initialEndMinutes: number;
  initialBatch?: string;
  initialBatches?: string[];
  initialSubject?: string;
  initialTeacherName?: string;
  initialVenue?: string;
  initialSessionTitle?: string;
  availableBatches: string[];
  availableTeachers: string[];
  availableVenues: string[];
  availableSubjects?: string[];
  schedule: ScheduleRow[];
  onConfirmBooking: (newRows: ScheduleRow[]) => void;
}

const SESSION_TYPES = [
  'Guest Lecture',
  'Extra Class',
  'Lab Exam',
  'Seminar / Workshop',
  'Placement Drive',
  'Faculty Meeting',
] as const;

export const BookingModal: React.FC<BookingModalProps> = ({
  isOpen,
  onClose,
  initialDate,
  initialStartMinutes,
  initialEndMinutes,
  initialBatch,
  initialBatches,
  initialSubject,
  initialTeacherName,
  initialVenue,
  initialSessionTitle,
  availableBatches,
  availableTeachers,
  availableVenues,
  availableSubjects = [],
  schedule,
  onConfirmBooking,
}) => {
  const [date, setDate] = useState(initialDate);
  const [startMinutes, setStartMinutes] = useState(initialStartMinutes || 480);
  const [endMinutes, setEndMinutes] = useState(initialEndMinutes || 540);
  const [sessionTitle, setSessionTitle] = useState(initialSessionTitle || '');
  const [subject, setSubject] = useState(
    initialSubject || (availableSubjects[0] ?? '')
  );
  const [sessionType, setSessionType] = useState<(typeof SESSION_TYPES)[number]>(
    'Guest Lecture'
  );
  const [selectedBatches, setSelectedBatches] = useState<string[]>(
    initialBatches && initialBatches.length > 0
      ? initialBatches
      : initialBatch
      ? [initialBatch]
      : availableBatches.slice(0, 1)
  );

  const [isCustomTeacher, setIsCustomTeacher] = useState(() =>
    Boolean(initialTeacherName && !availableTeachers.includes(initialTeacherName))
  );
  const [teacherName, setTeacherName] = useState(() => {
    if (initialTeacherName && availableTeachers.includes(initialTeacherName)) {
      return initialTeacherName;
    }
    const free = getAvailableTeachers(
      schedule,
      availableTeachers,
      initialDate,
      initialStartMinutes,
      initialEndMinutes
    ).available;
    return free[0] || availableTeachers[0] || '';
  });
  const [customTeacher, setCustomTeacher] = useState(
    initialTeacherName && !availableTeachers.includes(initialTeacherName)
      ? initialTeacherName
      : ''
  );

  const [isCustomVenue, setIsCustomVenue] = useState(() =>
    Boolean(initialVenue && !availableVenues.includes(initialVenue))
  );
  const [venue, setVenue] = useState(() => {
    if (initialVenue && availableVenues.includes(initialVenue)) return initialVenue;
    const free = getAvailableVenues(
      schedule,
      availableVenues,
      initialDate,
      initialStartMinutes,
      initialEndMinutes
    ).available;
    return free[0] || availableVenues[0] || '';
  });
  const [customVenue, setCustomVenue] = useState(
    initialVenue && !availableVenues.includes(initialVenue) ? initialVenue : ''
  );

  const [recurrenceType, setRecurrenceType] = useState<'once' | 'weekly'>('once');
  const [repeatWeeks, setRepeatWeeks] = useState(4);
  const [forceBook, setForceBook] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const effectiveTeacher = isCustomTeacher ? customTeacher.trim() : teacherName;
  const effectiveVenue = isCustomVenue ? customVenue.trim() : venue;

  const recurringDates = useMemo(() => {
    if (recurrenceType !== 'weekly') return [date];
    return Array.from({ length: repeatWeeks }, (_, i) => addWeeksToDDMMYYYY(date, i));
  }, [date, recurrenceType, repeatWeeks]);

  const conflictResult = useMemo(
    () =>
      checkBookingConflicts(schedule, {
        date,
        startMinutes,
        endMinutes,
        teacherName: effectiveTeacher,
        venue: effectiveVenue,
        courseSems: selectedBatches,
      }),
    [schedule, date, startMinutes, endMinutes, effectiveTeacher, effectiveVenue, selectedBatches]
  );

  const multiWeekConflicts = useMemo(() => {
    if (recurrenceType !== 'weekly') return [];
    const list: { date: string; weekNum: number; descriptions: string[] }[] = [];
    recurringDates.slice(1).forEach((recDate, idx) => {
      const res = checkBookingConflicts(schedule, {
        date: recDate,
        startMinutes,
        endMinutes,
        teacherName: effectiveTeacher,
        venue: effectiveVenue,
        courseSems: selectedBatches,
      });
      if (res.hasConflict) {
        list.push({
          date: recDate,
          weekNum: idx + 2,
          descriptions: res.conflicts.map((c) => c.description),
        });
      }
    });
    return list;
  }, [recurringDates, recurrenceType, schedule, startMinutes, endMinutes, effectiveTeacher, effectiveVenue, selectedBatches]);

  const { available: freeTeachers, busy: busyTeachers } = useMemo(
    () => getAvailableTeachers(schedule, availableTeachers, date, startMinutes, endMinutes),
    [schedule, availableTeachers, date, startMinutes, endMinutes]
  );

  const { available: freeVenues, busy: busyVenues } = useMemo(
    () => getAvailableVenues(schedule, availableVenues, date, startMinutes, endMinutes),
    [schedule, availableVenues, date, startMinutes, endMinutes]
  );

  const timeStepOptions = useMemo(() => {
    const list: { minutes: number; label: string }[] = [];
    const seen = new Set<number>();
    for (let m = DEPT_START_MINUTES; m <= DEPT_END_MINUTES; m += 5) {
      list.push({ minutes: m, label: minutesToReadable(m) });
      seen.add(m);
    }
    if (!seen.has(startMinutes)) list.push({ minutes: startMinutes, label: minutesToReadable(startMinutes) });
    if (!seen.has(endMinutes)) list.push({ minutes: endMinutes, label: minutesToReadable(endMinutes) });
    return list.sort((a, b) => a.minutes - b.minutes);
  }, [startMinutes, endMinutes]);

  if (!isOpen) return null;

  const isLunch = overlapsLunchBreak(startMinutes, endMinutes);
  const hasAnyConflict = conflictResult.hasConflict || multiWeekConflicts.length > 0;
  const isBlocked = (hasAnyConflict && !forceBook) || isLunch;

  const toggleBatch = (b: string) => {
    if (selectedBatches.includes(b)) {
      if (selectedBatches.length > 1) {
        setSelectedBatches(selectedBatches.filter((x) => x !== b));
      }
    } else {
      setSelectedBatches([...selectedBatches, b]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!subject.trim()) {
      setFormError('Subject name is required.');
      return;
    }
    if (isCustomTeacher && !customTeacher.trim()) {
      setFormError('Enter a name for the guest speaker / faculty.');
      return;
    }
    if (isCustomVenue && !customVenue.trim()) {
      setFormError('Enter a custom venue or lab location.');
      return;
    }
    if (isLunch) {
      setFormError(`Overlaps mandatory lunch recess (${LUNCH_BREAK_LABEL}). Adjust start/end time.`);
      return;
    }
    if (hasAnyConflict && !forceBook) {
      setFormError('Conflicts detected. Resolve them or enable admin override below.');
      return;
    }

    const formattedTime = formatTimeRangeToCSV(startMinutes, endMinutes);
    const finalTitle = sessionTitle.trim() || `${subject.trim()} (${sessionType})`;
    const newRows: ScheduleRow[] = [];

    recurringDates.forEach((d, wIdx) => {
      selectedBatches.forEach((batch, bIdx) => {
        newRows.push({
          id: `booking-${Date.now()}-${wIdx}-${bIdx}`,
          date: d,
          time: formattedTime,
          courseSem: batch,
          subject: subject.trim(),
          teacherName: effectiveTeacher || 'TBD',
          venue: effectiveVenue || 'TBD',
          startMinutes,
          endMinutes,
          sessionType,
          sessionTitle: recurrenceType === 'weekly' ? `${finalTitle} (Wk ${wIdx + 1})` : finalTitle,
        });
      });
    });

    onConfirmBooking(newRows);
    confetti({
      particleCount: 70,
      spread: 65,
      origin: { y: 0.6 },
      colors: ['#FF5429', '#34D399', '#60A5FA', '#F4F3EF'],
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Reserve session"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto"
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        onClick={onClose}
        className="fixed inset-0 bg-black/60 backdrop-blur-sm"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 440, damping: 32 }}
        className="relative w-full max-w-2xl rounded-xl bg-surface border border-line-strong shadow-float overflow-hidden my-6"
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-line flex items-center justify-between bg-elevated/60">
          <div>
            <h2 className="font-display font-medium text-xl text-ink">
              Book a session
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Teacher, lab, and batch clashes are checked automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-md text-subtle hover:text-ink hover:bg-canvas transition-colors cursor-pointer"
            aria-label="Close booking dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Selected Slot Readout */}
          <div className="px-4 py-3 rounded-lg bg-sunken border border-line flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <div className="flex items-center gap-2 text-ink font-semibold tabular">
              <Clock className="w-3.5 h-3.5 text-open" />
              <span>
                {minutesToReadable(startMinutes)} → {minutesToReadable(endMinutes)}
              </span>
              <span className="text-open">({formatDuration(endMinutes - startMinutes)})</span>
            </div>
            <span className="text-subtle">{formatFriendlyDate(date)} · 5m buffer active</span>
          </div>

          {formError && (
            <div className="px-4 py-2.5 rounded-md border border-crimson/30 bg-crimson/10 text-crimson text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {formError}
            </div>
          )}

          {/* Row 1: Subject / Topic / Type */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="kicker flex items-center gap-1">
                <BookOpen className="w-3 h-3 text-signal" /> Subject *
              </label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                list="booking-subjects"
                placeholder="e.g. Operating Systems"
                className="w-full h-10 px-3 rounded-md bg-sunken border border-line text-xs text-ink focus:outline-none focus:border-signal"
              />
              <datalist id="booking-subjects">
                {availableSubjects.map((s) => <option key={s} value={s} />)}
              </datalist>
            </div>

            <div className="space-y-1.5">
              <label className="kicker">Topic (Optional)</label>
              <input
                type="text"
                value={sessionTitle}
                onChange={(e) => setSessionTitle(e.target.value)}
                placeholder="e.g. Lab Assessment"
                className="w-full h-10 px-3 rounded-md bg-sunken border border-line text-xs text-ink focus:outline-none focus:border-signal"
              />
            </div>

            <div className="space-y-1.5">
              <label className="kicker">Category</label>
              <select
                value={sessionType}
                onChange={(e) => setSessionType(e.target.value as (typeof SESSION_TYPES)[number])}
                className="w-full h-10 px-3 rounded-md bg-sunken border border-line text-xs text-ink focus:outline-none focus:border-signal cursor-pointer"
              >
                {SESSION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>

          {/* Row 2: Date & Time */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-4 rounded-lg bg-elevated/60 border border-line">
            <div className="space-y-1.5">
              <label className="kicker flex items-center gap-1">
                <Calendar className="w-3 h-3 text-signal" /> Date
              </label>
              <input
                type="date"
                value={ddmmYYYYToHtmlDate(date)}
                onChange={(e) => {
                  const next = htmlDateToDDMMYYYY(e.target.value);
                  if (next) setDate(next);
                }}
                className="w-full h-9 px-2.5 rounded-md bg-canvas border border-line font-mono text-xs text-ink focus:outline-none focus:border-signal cursor-pointer"
              />
            </div>

            <div className="space-y-1.5">
              <label className="kicker">Start</label>
              <select
                value={startMinutes}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setStartMinutes(val);
                  if (val >= endMinutes) setEndMinutes(Math.min(DEPT_END_MINUTES, val + 60));
                }}
                className="w-full h-9 px-2.5 rounded-md bg-canvas border border-line font-mono text-xs text-ink focus:outline-none focus:border-signal cursor-pointer"
              >
                {timeStepOptions
                  .filter((t) => t.minutes < DEPT_END_MINUTES)
                  .map((t) => (
                    <option key={t.minutes} value={t.minutes}>{t.label}</option>
                  ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="kicker">End</label>
              <select
                value={endMinutes}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setEndMinutes(val);
                  if (val <= startMinutes) setStartMinutes(Math.max(DEPT_START_MINUTES, val - 60));
                }}
                className="w-full h-9 px-2.5 rounded-md bg-canvas border border-line font-mono text-xs text-ink focus:outline-none focus:border-signal cursor-pointer"
              >
                {timeStepOptions
                  .filter((t) => t.minutes > startMinutes)
                  .map((t) => (
                    <option key={t.minutes} value={t.minutes}>{t.label}</option>
                  ))}
              </select>
            </div>
          </div>

          {isLunch && (
            <div className="p-3.5 rounded-md bg-hatch-recess border border-recess/40 text-xs text-recess flex items-start gap-2.5 font-medium">
              <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>
                Overlaps mandatory Department Lunch Recess ({LUNCH_BREAK_LABEL}). Adjust start or end time outside recess.
              </span>
            </div>
          )}

          {/* Row 3: Recurrence */}
          <div className="p-4 rounded-lg bg-sunken/70 border border-line space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="kicker flex items-center gap-1.5 text-ink">
                <Repeat className="w-3.5 h-3.5 text-signal" /> Recurrence
              </span>
              <div className="inline-flex p-0.5 rounded-md bg-canvas border border-line">
                {(['once', 'weekly'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setRecurrenceType(mode)}
                    className={`h-7 px-3 rounded-sm text-xs font-medium cursor-pointer transition-colors ${
                      recurrenceType === mode
                        ? 'bg-ink text-canvas font-semibold'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    {mode === 'once' ? 'One-Time' : 'Weekly'}
                  </button>
                ))}
              </div>
            </div>

            {recurrenceType === 'weekly' && (
              <div className="pt-2 border-t border-line flex flex-wrap items-center justify-between gap-3 text-xs">
                <span className="text-muted font-mono">
                  Every {getDayOfWeek(date)} · {repeatWeeks * selectedBatches.length} total sessions
                </span>
                <div className="flex gap-1.5">
                  {[2, 4, 8, 12].map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setRepeatWeeks(w)}
                      className={`h-7 px-2.5 rounded-sm font-mono text-[11px] border cursor-pointer ${
                        repeatWeeks === w
                          ? 'bg-signal text-signal-ink border-signal font-semibold'
                          : 'bg-surface text-muted border-line hover:text-ink'
                      }`}
                    >
                      {w}w
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Row 4: Cohorts */}
          <div className="space-y-2">
            <label className="kicker">Cohorts</label>
            <div className="flex flex-wrap gap-1.5">
              {availableBatches.map((b) => {
                const active = selectedBatches.includes(b);
                return (
                  <button
                    key={b}
                    type="button"
                    onClick={() => toggleBatch(b)}
                    className={`h-8 px-3 rounded-md text-xs font-medium border cursor-pointer transition-colors ${
                      active
                        ? 'bg-ink text-canvas border-ink font-semibold'
                        : 'bg-sunken text-muted border-line hover:text-ink'
                    }`}
                  >
                    {b}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 5: Faculty & Venue */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="kicker flex items-center gap-1">
                  <User className="w-3 h-3 text-signal" /> Faculty
                </label>
                <button
                  type="button"
                  onClick={() => setIsCustomTeacher((p) => !p)}
                  className="font-mono text-[10px] text-signal hover:underline cursor-pointer"
                >
                  {isCustomTeacher ? 'Select Listed' : '+ Guest Speaker'}
                </button>
              </div>

              {isCustomTeacher ? (
                <input
                  value={customTeacher}
                  onChange={(e) => setCustomTeacher(e.target.value)}
                  placeholder="Guest speaker name"
                  className="w-full h-10 px-3 rounded-md bg-sunken border border-line text-xs text-ink focus:outline-none focus:border-signal"
                />
              ) : (
                <select
                  value={teacherName}
                  onChange={(e) => setTeacherName(e.target.value)}
                  className="w-full h-10 px-3 rounded-md bg-sunken border border-line text-xs text-ink focus:outline-none focus:border-signal cursor-pointer"
                >
                  <optgroup label={`Available (${freeTeachers.length})`}>
                    {freeTeachers.map((t) => (
                      <option key={t} value={t}>✓ {t}</option>
                    ))}
                  </optgroup>
                  {busyTeachers.length > 0 && (
                    <optgroup label="Occupied (Conflict)">
                      {busyTeachers.map(({ teacher, reason }) => (
                        <option key={teacher} value={teacher}>
                          ⚠ {teacher} — {reason}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="kicker flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-signal" /> Venue
                </label>
                <button
                  type="button"
                  onClick={() => setIsCustomVenue((p) => !p)}
                  className="font-mono text-[10px] text-signal hover:underline cursor-pointer"
                >
                  {isCustomVenue ? 'Select Listed' : '+ Custom'}
                </button>
              </div>

              {isCustomVenue ? (
                <input
                  value={customVenue}
                  onChange={(e) => setCustomVenue(e.target.value)}
                  placeholder="Room or auditorium"
                  className="w-full h-10 px-3 rounded-md bg-sunken border border-line text-xs text-ink focus:outline-none focus:border-signal"
                />
              ) : (
                <select
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                  className="w-full h-10 px-3 rounded-md bg-sunken border border-line text-xs text-ink focus:outline-none focus:border-signal cursor-pointer"
                >
                  <optgroup label={`Open (${freeVenues.length})`}>
                    {freeVenues.map((v) => (
                      <option key={v} value={v}>✓ {v}</option>
                    ))}
                  </optgroup>
                  {busyVenues.length > 0 && (
                    <optgroup label="Occupied (Conflict)">
                      {busyVenues.map(({ venue: v, reason }) => (
                        <option key={v} value={v}>
                          ⚠ {v} — {reason}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              )}
            </div>
          </div>

          {/* Conflict / Verified Status */}
          {conflictResult.hasConflict && !isLunch && (
            <div className="p-4 rounded-md border border-crimson/30 bg-crimson/[0.07] space-y-2 text-xs">
              <div className="font-semibold text-crimson flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" />
                {conflictResult.conflicts.length} conflict(s) on {date}
              </div>
              <ul className="list-disc pl-5 text-muted space-y-1">
                {conflictResult.conflicts.map((c, i) => <li key={i}>{c.description}</li>)}
              </ul>
              <label className="inline-flex items-center gap-2 pt-2 text-[11px] font-medium text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={forceBook}
                  onChange={(e) => setForceBook(e.target.checked)}
                  className="accent-signal"
                />
                Admin override (book despite conflict)
              </label>
            </div>
          )}

          {multiWeekConflicts.length > 0 && (
            <div className="p-4 rounded-md border border-recess/30 bg-recess/[0.08] space-y-2 text-xs">
              <div className="font-semibold text-recess flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" />
                Future week clashes ({multiWeekConflicts.length} week(s))
              </div>
              <div className="space-y-1.5 max-h-28 overflow-y-auto text-[11px] text-muted">
                {multiWeekConflicts.map((c) => (
                  <div key={c.date}>
                    <strong className="text-ink">Wk {c.weekNum} ({c.date}):</strong>{' '}
                    {c.descriptions.join('; ')}
                  </div>
                ))}
              </div>
              <label className="inline-flex items-center gap-2 pt-1 text-[11px] font-medium text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={forceBook}
                  onChange={(e) => setForceBook(e.target.checked)}
                  className="accent-signal"
                />
                Admin override for future weeks
              </label>
            </div>
          )}

          {!hasAnyConflict && !isLunch && (
            <div className="p-3.5 rounded-md border border-open/30 bg-open/[0.07] text-xs text-open flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 flex-shrink-0" />
              <span>
                Verified — cohort, faculty, and venue clear
                {recurrenceType === 'weekly' ? ` across all ${repeatWeeks} weeks.` : '.'}
              </span>
            </div>
          )}

          {/* Footer */}
          <div className="pt-4 border-t border-line flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-md bg-elevated border border-line text-xs font-medium text-muted hover:text-ink cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isBlocked}
              className={`h-10 px-5 rounded-md text-xs font-semibold transition cursor-pointer ${
                isBlocked
                  ? 'bg-elevated text-subtle border border-line cursor-not-allowed'
                  : 'bg-signal text-signal-ink hover:brightness-110 shadow-signal-glow'
              }`}
            >
              Confirm Reservation
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};
