import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  FileSpreadsheet,
  Code,
  Plus,
  Trash2,
  Edit2,
  Check,
  X,
  Copy,
  Search,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import type { ScheduleRow } from '../types/schedule';
import { parseScheduleCSV } from '../utils/csvParser';
import { scheduleToCSVString } from '../utils/exportUtils';
import {
  parseTimeRange,
  formatTimeRangeToCSV,
  isValidDateDDMMYYYY,
  overlapsLunchBreak,
  DEPT_START_MINUTES,
  DEPT_END_MINUTES,
  LUNCH_BREAK_LABEL,
} from '../utils/timeUtils';

interface RealTimeDataEditorProps {
  schedule: ScheduleRow[];
  onUpdateRow: (row: ScheduleRow) => void;
  onAddRow: (row: ScheduleRow) => void;
  onDeleteRow: (id: string) => void;
  onBatchUpdate: (rows: ScheduleRow[]) => void;
  availableBatches: string[];
  availableTeachers: string[];
  availableVenues: string[];
  availableSubjects: string[];
  distinctDates: string[];
}

export const RealTimeDataEditor: React.FC<RealTimeDataEditorProps> = ({
  schedule,
  onUpdateRow,
  onAddRow,
  onDeleteRow,
  onBatchUpdate,
  availableBatches,
  availableTeachers,
  availableVenues,
  availableSubjects,
  distinctDates,
}) => {
  const [editorMode, setEditorMode] = useState<'grid' | 'raw'>('grid');
  const [searchTerm, setSearchTerm] = useState('');
  const [batchFilter, setBatchFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');
  const [feedback, setFeedback] = useState<{ type: 'error' | 'ok'; text: string } | null>(null);

  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    date: '',
    time: '',
    courseSem: '',
    subject: '',
    teacherName: '',
    venue: '',
  });

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newRow, setNewRow] = useState({
    date: distinctDates[0] || '21-09-2026',
    time: '08:15 AM to 09:15 AM',
    courseSem: availableBatches[0] || 'BCA 1st Sem',
    subject: availableSubjects[0] || 'Computer Hardware & Components',
    teacherName: availableTeachers[0] || '',
    venue: availableVenues[0] || 'BCA LAB',
  });

  const [rawCSV, setRawCSV] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (editorMode === 'raw') {
      setRawCSV(scheduleToCSVString(schedule));
      setFeedback(null);
    }
  }, [editorMode, schedule]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return schedule.filter((row) => {
      if (batchFilter !== 'all' && row.courseSem !== batchFilter) return false;
      if (dateFilter !== 'all' && row.date !== dateFilter) return false;
      if (!q) return true;
      return (
        row.teacherName.toLowerCase().includes(q) ||
        row.venue.toLowerCase().includes(q) ||
        row.subject.toLowerCase().includes(q) ||
        row.courseSem.toLowerCase().includes(q) ||
        row.date.includes(q) ||
        row.time.toLowerCase().includes(q)
      );
    });
  }, [schedule, batchFilter, dateFilter, searchTerm]);

  const validateFields = (f: typeof editForm): { ok: true; start: number; end: number } | { ok: false; msg: string } => {
    if (!f.date.trim() || !f.time.trim() || !f.courseSem.trim() || !f.teacherName.trim() || !f.venue.trim()) {
      return { ok: false, msg: 'Date, time, cohort, faculty, and venue are required.' };
    }
    if (!isValidDateDDMMYYYY(f.date.trim())) {
      return { ok: false, msg: `Invalid calendar date "${f.date}". Use DD-MM-YYYY.` };
    }
    const parsed = parseTimeRange(f.time.trim());
    if (!parsed) {
      return { ok: false, msg: `Invalid time range "${f.time}". Use e.g. "08:15 AM to 09:15 AM".` };
    }
    if (parsed.startMinutes < DEPT_START_MINUTES || parsed.endMinutes > DEPT_END_MINUTES) {
      return { ok: false, msg: 'Time must be within operating hours (08:00 AM – 05:00 PM).' };
    }
    if (overlapsLunchBreak(parsed.startMinutes, parsed.endMinutes)) {
      return { ok: false, msg: `Overlaps mandatory lunch recess (${LUNCH_BREAK_LABEL}).` };
    }
    return { ok: true, start: parsed.startMinutes, end: parsed.endMinutes };
  };

  const handleSaveEdit = (original: ScheduleRow) => {
    const check = validateFields(editForm);
    if (!check.ok) {
      setFeedback({ type: 'error', text: check.msg });
      return;
    }
    onUpdateRow({
      ...original,
      date: editForm.date.trim(),
      time: formatTimeRangeToCSV(check.start, check.end),
      courseSem: editForm.courseSem.trim(),
      subject: editForm.subject.trim() || 'Core Lecture',
      teacherName: editForm.teacherName.trim(),
      venue: editForm.venue.trim(),
      startMinutes: check.start,
      endMinutes: check.end,
    });
    setEditingRowId(null);
    setFeedback({ type: 'ok', text: 'Row updated and persisted.' });
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateFields(newRow);
    if (!check.ok) {
      setFeedback({ type: 'error', text: check.msg });
      return;
    }
    onAddRow({
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      date: newRow.date.trim(),
      time: formatTimeRangeToCSV(check.start, check.end),
      courseSem: newRow.courseSem.trim(),
      subject: newRow.subject.trim() || 'Core Lecture',
      teacherName: newRow.teacherName.trim(),
      venue: newRow.venue.trim(),
      startMinutes: check.start,
      endMinutes: check.end,
    });
    setIsAddOpen(false);
    setFeedback({ type: 'ok', text: 'New class added to active schedule.' });
  };

  const handleApplyRaw = () => {
    setFeedback(null);
    if (!rawCSV.trim()) {
      setFeedback({ type: 'error', text: 'CSV buffer cannot be empty.' });
      return;
    }
    const result = parseScheduleCSV(rawCSV);
    if (result.errors.length > 0) {
      setFeedback({
        type: 'error',
        text: `Row ${result.errors[0].rowNumber || 'Header'}: ${result.errors[0].message}`,
      });
      return;
    }
    if (result.rows.length === 0) {
      setFeedback({ type: 'error', text: 'No valid rows parsed.' });
      return;
    }
    onBatchUpdate(result.rows);
    setFeedback({ type: 'ok', text: `Synchronized ${result.rows.length} rows into live state.` });
  };

  return (
    <section className="rounded-xl border border-line bg-surface p-5 sm:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-line pb-4">
        <div>
          <span className="kicker text-open inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-open animate-pulse" />
            Live Sync Editor
          </span>
          <h3 className="font-display font-semibold text-lg text-ink mt-1">
            Inline Grid & Raw CSV Console
          </h3>
        </div>

        <div className="inline-flex p-1 rounded-md bg-sunken border border-line self-start sm:self-auto">
          {[
            { id: 'grid' as const, label: 'Grid', icon: FileSpreadsheet },
            { id: 'raw' as const, label: 'Raw CSV', icon: Code },
          ].map((m) => {
            const Icon = m.icon;
            const active = editorMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setEditorMode(m.id)}
                className={`relative h-8 px-3 rounded-sm text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  active ? 'text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="editorModePill"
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
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`px-4 py-2.5 rounded-md border text-xs flex items-center gap-2 font-mono ${
            feedback.type === 'error'
              ? 'border-crimson/30 bg-crimson/10 text-crimson'
              : 'border-open/30 bg-open/10 text-open'
          }`}
        >
          {feedback.type === 'error' ? (
            <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
          )}
          <span className="flex-1">{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Autocomplete datalists shared by add/edit */}
      <datalist id="ss-batches">
        {availableBatches.map((b) => <option key={b} value={b} />)}
      </datalist>
      <datalist id="ss-subjects">
        {availableSubjects.map((s) => <option key={s} value={s} />)}
      </datalist>
      <datalist id="ss-teachers">
        {availableTeachers.map((t) => <option key={t} value={t} />)}
      </datalist>
      <datalist id="ss-venues">
        {availableVenues.map((v) => <option key={v} value={v} />)}
      </datalist>

      {editorMode === 'grid' ? (
        <div className="space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 min-w-[180px] max-w-xs">
                <Search className="w-3.5 h-3.5 text-subtle absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Filter rows..."
                  className="w-full h-9 pl-8 pr-3 rounded-md bg-sunken border border-line text-xs text-ink placeholder:text-subtle focus:outline-none focus:border-signal"
                />
              </div>

              <select
                value={batchFilter}
                onChange={(e) => setBatchFilter(e.target.value)}
                className="h-9 px-2.5 rounded-md bg-sunken border border-line text-xs text-ink cursor-pointer"
              >
                <option value="all">All Cohorts</option>
                {availableBatches.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>

              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="h-9 px-2.5 rounded-md bg-sunken border border-line text-xs font-mono text-ink cursor-pointer"
              >
                <option value="all">All Dates</option>
                {distinctDates.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>

              <span className="font-mono text-[10.5px] text-subtle pl-1 tabular">
                {filteredRows.length}/{schedule.length}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setIsAddOpen((p) => !p)}
              className="h-9 px-3.5 rounded-md bg-signal text-signal-ink text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:brightness-110 transition self-start lg:self-auto"
            >
              <Plus className="w-3.5 h-3.5" />
              {isAddOpen ? 'Close Form' : 'Add Entry'}
            </button>
          </div>

          {isAddOpen && (
            <form
              onSubmit={handleCreate}
              className="p-4 rounded-lg bg-elevated border border-signal/30 space-y-3"
            >
              <div className="kicker text-signal">New Timetable Row</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
                <input
                  value={newRow.date}
                  onChange={(e) => setNewRow({ ...newRow, date: e.target.value })}
                  placeholder="DD-MM-YYYY"
                  className="h-9 px-2.5 rounded-sm bg-canvas border border-line font-mono text-xs text-ink"
                />
                <input
                  value={newRow.time}
                  onChange={(e) => setNewRow({ ...newRow, time: e.target.value })}
                  placeholder="08:15 AM to 09:15 AM"
                  className="h-9 px-2.5 rounded-sm bg-canvas border border-line font-mono text-xs text-ink"
                />
                <input
                  value={newRow.courseSem}
                  onChange={(e) => setNewRow({ ...newRow, courseSem: e.target.value })}
                  list="ss-batches"
                  placeholder="Cohort"
                  className="h-9 px-2.5 rounded-sm bg-canvas border border-line text-xs text-ink"
                />
                <input
                  value={newRow.subject}
                  onChange={(e) => setNewRow({ ...newRow, subject: e.target.value })}
                  list="ss-subjects"
                  placeholder="Subject"
                  className="h-9 px-2.5 rounded-sm bg-canvas border border-line text-xs text-ink"
                />
                <input
                  value={newRow.teacherName}
                  onChange={(e) => setNewRow({ ...newRow, teacherName: e.target.value })}
                  list="ss-teachers"
                  placeholder="Faculty"
                  className="h-9 px-2.5 rounded-sm bg-canvas border border-line text-xs text-ink"
                />
                <input
                  value={newRow.venue}
                  onChange={(e) => setNewRow({ ...newRow, venue: e.target.value })}
                  list="ss-venues"
                  placeholder="Venue"
                  className="h-9 px-2.5 rounded-sm bg-canvas border border-line font-mono text-xs text-ink"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="h-8 px-3 text-xs text-muted hover:text-ink cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-8 px-4 rounded-sm bg-open text-white text-xs font-semibold cursor-pointer hover:brightness-110"
                >
                  Save Row
                </button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-line bg-elevated/70">
                  <th className="py-2.5 px-3 kicker w-10">#</th>
                  <th className="py-2.5 px-3 kicker">Date</th>
                  <th className="py-2.5 px-3 kicker">Time</th>
                  <th className="py-2.5 px-3 kicker">Cohort</th>
                  <th className="py-2.5 px-3 kicker">Subject</th>
                  <th className="py-2.5 px-3 kicker">Faculty</th>
                  <th className="py-2.5 px-3 kicker">Venue</th>
                  <th className="py-2.5 px-3 kicker text-right">Ops</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredRows.map((row, idx) => {
                  const isEditing = editingRowId === row.id;
                  if (isEditing) {
                    return (
                      <tr key={row.id} className="bg-signal/[0.05]">
                        <td className="py-2 px-3 font-mono text-subtle">{idx + 1}</td>
                        <td className="py-2 px-1.5">
                          <input
                            value={editForm.date}
                            onChange={(e) => setEditForm({ ...editForm, date: e.target.value })}
                            className="w-24 h-7 px-2 rounded-xs bg-canvas border border-line-strong font-mono text-[11px] text-ink"
                          />
                        </td>
                        <td className="py-2 px-1.5">
                          <input
                            value={editForm.time}
                            onChange={(e) => setEditForm({ ...editForm, time: e.target.value })}
                            className="w-36 h-7 px-2 rounded-xs bg-canvas border border-line-strong font-mono text-[11px] text-ink"
                          />
                        </td>
                        <td className="py-2 px-1.5">
                          <input
                            value={editForm.courseSem}
                            onChange={(e) => setEditForm({ ...editForm, courseSem: e.target.value })}
                            list="ss-batches"
                            className="w-full h-7 px-2 rounded-xs bg-canvas border border-line-strong text-xs text-ink"
                          />
                        </td>
                        <td className="py-2 px-1.5">
                          <input
                            value={editForm.subject}
                            onChange={(e) => setEditForm({ ...editForm, subject: e.target.value })}
                            list="ss-subjects"
                            className="w-full h-7 px-2 rounded-xs bg-canvas border border-line-strong text-xs text-ink"
                          />
                        </td>
                        <td className="py-2 px-1.5">
                          <input
                            value={editForm.teacherName}
                            onChange={(e) => setEditForm({ ...editForm, teacherName: e.target.value })}
                            list="ss-teachers"
                            className="w-full h-7 px-2 rounded-xs bg-canvas border border-line-strong text-xs text-ink"
                          />
                        </td>
                        <td className="py-2 px-1.5">
                          <input
                            value={editForm.venue}
                            onChange={(e) => setEditForm({ ...editForm, venue: e.target.value })}
                            list="ss-venues"
                            className="w-24 h-7 px-2 rounded-xs bg-canvas border border-line-strong font-mono text-[11px] text-ink"
                          />
                        </td>
                        <td className="py-2 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(row)}
                            className="p-1 rounded-xs bg-open text-white mr-1 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingRowId(null)}
                            className="p-1 rounded-xs bg-elevated text-muted cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr key={row.id} className="hover:bg-elevated/50 transition-colors">
                      <td className="py-2.5 px-3 font-mono text-[11px] text-subtle">{idx + 1}</td>
                      <td className="py-2.5 px-3 font-mono text-muted tabular whitespace-nowrap">{row.date}</td>
                      <td className="py-2.5 px-3 font-mono text-open tabular whitespace-nowrap">{row.time}</td>
                      <td className="py-2.5 px-3 text-ink font-medium whitespace-nowrap">{row.courseSem}</td>
                      <td className="py-2.5 px-3 text-ink">{row.subject}</td>
                      <td className="py-2.5 px-3 text-muted whitespace-nowrap">{row.teacherName}</td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-ink whitespace-nowrap">{row.venue}</td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRowId(row.id);
                            setEditForm({
                              date: row.date,
                              time: row.time,
                              courseSem: row.courseSem,
                              subject: row.subject || '',
                              teacherName: row.teacherName,
                              venue: row.venue,
                            });
                          }}
                          className="p-1.5 rounded-xs text-subtle hover:text-ink hover:bg-elevated cursor-pointer"
                          title="Edit"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onAddRow({
                              ...row,
                              id: `clone-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                            })
                          }
                          className="p-1.5 rounded-xs text-subtle hover:text-open hover:bg-open/10 cursor-pointer"
                          title="Duplicate"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRow(row.id)}
                          className="p-1.5 rounded-xs text-subtle hover:text-crimson hover:bg-crimson/10 cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <span className="font-mono text-[11px]">
              Schema: Date,Time,CourseSem,Subject,Teacher Name,Venue
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(rawCSV);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
                className="h-8 px-2.5 rounded-sm bg-elevated border border-line text-[11px] font-mono text-ink inline-flex items-center gap-1 cursor-pointer"
              >
                {copied ? <Check className="w-3 h-3 text-open" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={() => setRawCSV(scheduleToCSVString(schedule))}
                className="h-8 px-2.5 rounded-sm bg-elevated border border-line text-[11px] font-mono text-ink inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" /> Revert
              </button>
            </div>
          </div>

          <textarea
            value={rawCSV}
            onChange={(e) => setRawCSV(e.target.value)}
            rows={15}
            spellCheck={false}
            className="w-full rounded-lg bg-sunken border border-line p-4 font-mono text-xs text-open/90 leading-relaxed focus:outline-none focus:border-signal"
          />

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleApplyRaw}
              className="h-10 px-5 rounded-md bg-signal text-signal-ink text-xs font-semibold inline-flex items-center gap-2 cursor-pointer hover:brightness-110 transition"
            >
              <Check className="w-3.5 h-3.5" />
              Validate & Sync CSV
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
