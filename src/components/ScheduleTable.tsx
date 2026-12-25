import React, { useMemo, useState } from 'react';
import {
  Search,
  Trash2,
  Edit2,
  Check,
  X,
  Filter,
  Plus,
  User,
  MapPin,
  AlertCircle,
} from 'lucide-react';
import type { ScheduleRow } from '../types/schedule';
import {
  formatDuration,
  parseTimeRange,
  formatTimeRangeToCSV,
  isValidDateDDMMYYYY,
  overlapsLunchBreak,
  LUNCH_BREAK_LABEL,
} from '../utils/timeUtils';
import { getSubjectAccent } from '../utils/subjectTheme';
import { MaskedTextReveal } from './ui/MotionCraft';

interface ScheduleTableProps {
  schedule: ScheduleRow[];
  selectedDate: string;
  onDeleteRow: (id: string) => void;
  onUpdateRow?: (row: ScheduleRow) => void;
  onOpenBooking?: () => void;
}

export const ScheduleTable: React.FC<ScheduleTableProps> = ({
  schedule,
  selectedDate,
  onDeleteRow,
  onUpdateRow,
  onOpenBooking,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterByDateOnly, setFilterByDateOnly] = useState(false);
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    date: '',
    time: '',
    courseSem: '',
    subject: '',
    teacherName: '',
    venue: '',
  });

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return schedule.filter((row) => {
      if (filterByDateOnly && selectedDate && row.date !== selectedDate) return false;
      if (!q) return true;
      return (
        row.courseSem.toLowerCase().includes(q) ||
        row.subject.toLowerCase().includes(q) ||
        row.teacherName.toLowerCase().includes(q) ||
        row.venue.toLowerCase().includes(q) ||
        row.time.toLowerCase().includes(q) ||
        row.date.toLowerCase().includes(q) ||
        (row.sessionTitle || '').toLowerCase().includes(q)
      );
    });
  }, [schedule, filterByDateOnly, selectedDate, searchTerm]);

  const startEdit = (row: ScheduleRow) => {
    setEditError(null);
    setEditingRowId(row.id);
    setEditForm({
      date: row.date,
      time: row.time,
      courseSem: row.courseSem,
      subject: row.subject || '',
      teacherName: row.teacherName,
      venue: row.venue,
    });
  };

  const saveEdit = (original: ScheduleRow) => {
    setEditError(null);
    if (!isValidDateDDMMYYYY(editForm.date.trim())) {
      setEditError('Date must be a valid calendar date in DD-MM-YYYY format.');
      return;
    }
    const parsedTime = parseTimeRange(editForm.time.trim());
    if (!parsedTime) {
      setEditError('Invalid time format. Use e.g. "08:15 AM to 09:15 AM".');
      return;
    }
    if (overlapsLunchBreak(parsedTime.startMinutes, parsedTime.endMinutes)) {
      setEditError(`Cannot overlap mandatory lunch recess (${LUNCH_BREAK_LABEL}).`);
      return;
    }
    if (!editForm.courseSem.trim() || !editForm.teacherName.trim() || !editForm.venue.trim()) {
      setEditError('Cohort, faculty, and venue are required.');
      return;
    }

    onUpdateRow?.({
      ...original,
      date: editForm.date.trim(),
      time: formatTimeRangeToCSV(parsedTime.startMinutes, parsedTime.endMinutes),
      courseSem: editForm.courseSem.trim(),
      subject: editForm.subject.trim() || 'CS Lecture',
      teacherName: editForm.teacherName.trim(),
      venue: editForm.venue.trim(),
      startMinutes: parsedTime.startMinutes,
      endMinutes: parsedTime.endMinutes,
    });
    setEditingRowId(null);
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Header */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-line pb-8">
        <div className="space-y-2.5">
          <h1 className="font-display font-medium text-3xl sm:text-4xl tracking-[-0.02em] text-ink leading-tight">
            <MaskedTextReveal text="All classes" stagger={0.06} />
          </h1>
          <p className="text-[15px] text-muted">
            Showing {filtered.length} of {schedule.length} scheduled lectures
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1 sm:flex-none">
            <Search className="w-3.5 h-3.5 text-subtle absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search cohort, faculty, lab..."
              className="w-full h-10 pl-9 pr-3 rounded-md bg-surface border border-line text-xs text-ink placeholder:text-subtle focus:outline-none focus:border-signal"
            />
          </div>

          <button
            type="button"
            onClick={() => setFilterByDateOnly((p) => !p)}
            className={`h-10 px-3.5 rounded-md border text-xs font-mono font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              filterByDateOnly
                ? 'bg-ink text-canvas border-ink'
                : 'bg-surface text-muted border-line hover:text-ink'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            {filterByDateOnly ? selectedDate : 'All Dates'}
          </button>

          {onOpenBooking && (
            <button
              type="button"
              onClick={onOpenBooking}
              className="h-10 px-4 rounded-md bg-signal text-signal-ink text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:brightness-110 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              Reserve
            </button>
          )}
        </div>
      </header>

      {editError && (
        <div className="px-4 py-3 rounded-md border border-crimson/30 bg-crimson/10 text-crimson text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{editError}</span>
          <button
            type="button"
            onClick={() => setEditError(null)}
            className="ml-auto cursor-pointer opacity-70 hover:opacity-100"
            aria-label="Dismiss error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Mobile Cards */}
      <div className="md:hidden space-y-3">
        {filtered.length === 0 ? (
          <div className="py-12 text-center text-xs text-subtle font-mono border border-dashed border-line rounded-xl">
            No matching records.
          </div>
        ) : (
          filtered.map((row) => {
            const accent = getSubjectAccent(row.subject);
            return (
              <div
                key={row.id}
                className="rounded-xl border border-line bg-surface p-4 space-y-3"
              >
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className="text-muted tabular">{row.date}</span>
                  <span className="text-open font-semibold tabular">{row.time}</span>
                </div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-display font-semibold text-sm text-ink flex items-center gap-2">
                      <span className={`w-1.5 h-1.5 rounded-full ${accent.dot}`} />
                      {row.subject}
                    </div>
                    <div className="font-mono text-[11px] text-muted mt-0.5">{row.courseSem}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteRow(row.id)}
                    className="p-1.5 rounded-md text-subtle hover:text-crimson hover:bg-crimson/10 cursor-pointer"
                    aria-label="Delete class"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="pt-2 border-t border-line flex items-center justify-between text-xs text-muted">
                  <span className="inline-flex items-center gap-1">
                    <User className="w-3 h-3" /> {row.teacherName}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-ink">
                    <MapPin className="w-3 h-3 text-subtle" /> {row.venue}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Ledger Table */}
      <div className="hidden md:block rounded-xl border border-line bg-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-line bg-elevated/70">
                <th className="py-3.5 px-4 kicker">Date</th>
                <th className="py-3.5 px-4 kicker">Window</th>
                <th className="py-3.5 px-4 kicker">Cohort</th>
                <th className="py-3.5 px-4 kicker">Subject</th>
                <th className="py-3.5 px-4 kicker">Faculty</th>
                <th className="py-3.5 px-4 kicker">Venue</th>
                <th className="py-3.5 px-4 kicker text-right">Dur.</th>
                <th className="py-3.5 px-4 kicker text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-subtle font-mono">
                    No matching timetable entries.
                  </td>
                </tr>
              ) : (
                filtered.map((row) => {
                  const isEditing = editingRowId === row.id;
                  const accent = getSubjectAccent(row.subject);

                  if (isEditing) {
                    return (
                      <tr key={row.id} className="bg-signal/[0.05]">
                        <td className="py-2 px-2">
                          <input
                            value={editForm.date}
                            onChange={(e) => setEditForm({ ...editForm, date: e.target.value })}
                            className="w-28 h-8 px-2 rounded-sm bg-canvas border border-line-strong font-mono text-[11px] text-ink"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            value={editForm.time}
                            onChange={(e) => setEditForm({ ...editForm, time: e.target.value })}
                            className="w-40 h-8 px-2 rounded-sm bg-canvas border border-line-strong font-mono text-[11px] text-ink"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            value={editForm.courseSem}
                            onChange={(e) => setEditForm({ ...editForm, courseSem: e.target.value })}
                            className="w-full h-8 px-2 rounded-sm bg-canvas border border-line-strong text-xs text-ink"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            value={editForm.subject}
                            onChange={(e) => setEditForm({ ...editForm, subject: e.target.value })}
                            className="w-full h-8 px-2 rounded-sm bg-canvas border border-line-strong text-xs text-ink"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            value={editForm.teacherName}
                            onChange={(e) => setEditForm({ ...editForm, teacherName: e.target.value })}
                            className="w-full h-8 px-2 rounded-sm bg-canvas border border-line-strong text-xs text-ink"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            value={editForm.venue}
                            onChange={(e) => setEditForm({ ...editForm, venue: e.target.value })}
                            className="w-28 h-8 px-2 rounded-sm bg-canvas border border-line-strong font-mono text-[11px] text-ink"
                          />
                        </td>
                        <td className="py-2 px-4 text-right font-mono text-[10px] text-signal">
                          EDIT
                        </td>
                        <td className="py-2 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => saveEdit(row)}
                            className="p-1.5 rounded-sm bg-open text-white mr-1 cursor-pointer hover:brightness-110"
                            title="Save"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingRowId(null);
                              setEditError(null);
                            }}
                            className="p-1.5 rounded-sm bg-elevated text-muted hover:text-ink cursor-pointer"
                            title="Cancel"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr key={row.id} className="hover:bg-elevated/55 transition-colors group">
                      <td className="py-3 px-4 font-mono text-muted tabular whitespace-nowrap">
                        {row.date}
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-open tabular whitespace-nowrap">
                        {row.time}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-ink whitespace-nowrap">
                          {row.courseSem}
                        </div>
                        {row.sessionTitle && (
                          <div className="text-[11px] text-subtle truncate max-w-[180px]">
                            {row.sessionTitle}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-2 font-medium text-ink">
                          <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${accent.dot}`} />
                          <span>{row.subject}</span>
                        </span>
                      </td>
                      <td className="py-3 px-4 text-muted whitespace-nowrap">
                        {row.teacherName}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-ink whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-xs bg-sunken border border-line">
                          {row.venue}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-subtle tabular">
                        {formatDuration(row.endMinutes - row.startMinutes)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {confirmDeleteId === row.id ? (
                          <span className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteRow(row.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2 py-1 rounded-xs bg-crimson text-white font-mono text-[10px] font-semibold cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded-xs bg-elevated text-muted font-mono text-[10px] cursor-pointer"
                            >
                              No
                            </button>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            {onUpdateRow && (
                              <button
                                type="button"
                                onClick={() => startEdit(row)}
                                className="p-1.5 rounded-sm text-subtle hover:text-ink hover:bg-elevated transition-colors cursor-pointer"
                                title="Edit entry"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(row.id)}
                              className="p-1.5 rounded-sm text-subtle hover:text-crimson hover:bg-crimson/10 transition-colors cursor-pointer"
                              title="Remove entry"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
