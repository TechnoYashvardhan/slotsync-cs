import React, { useMemo, useRef, useState } from 'react';
import {
  UploadCloud,
  FileSpreadsheet,
  Download,
  FileText,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import type { ScheduleRow } from '../types/schedule';
import { parseScheduleCSV, CSVParseResult } from '../utils/csvParser';
import { DEFAULT_MOCK_CSV } from '../data/mockData';
import { RealTimeDataEditor } from './RealTimeDataEditor';
import { CountUpNumber } from './ui/CountUpNumber';
import { MaskedTextReveal } from './ui/MotionCraft';

interface DataManagementViewProps {
  schedule: ScheduleRow[];
  totalBatches: number;
  totalTeachers: number;
  totalVenues: number;
  distinctDates: string[];
  availableBatches?: string[];
  availableTeachers?: string[];
  availableVenues?: string[];
  availableSubjects?: string[];
  onLoadDemo: () => void;
  onImportSchedule: (rows: ScheduleRow[]) => void;
  onUpdateRow?: (row: ScheduleRow) => void;
  onAddRow?: (row: ScheduleRow) => void;
  onDeleteRow?: (id: string) => void;
  onExportCSV: () => void;
  onExportPDF: () => void;
  onDownloadTemplate: () => void;
}

export const DataManagementView: React.FC<DataManagementViewProps> = ({
  schedule,
  totalBatches,
  totalTeachers,
  totalVenues,
  distinctDates,
  availableBatches = [],
  availableTeachers = [],
  availableVenues = [],
  availableSubjects = [],
  onLoadDemo,
  onImportSchedule,
  onUpdateRow,
  onAddRow,
  onDeleteRow,
  onExportCSV,
  onExportPDF,
  onDownloadTemplate,
}) => {
  const [dragActive, setDragActive] = useState(false);
  const [parseResult, setParseResult] = useState<CSVParseResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const defaultRowCount = useMemo(() => {
    return DEFAULT_MOCK_CSV.trim().split(/\r?\n/).length - 1;
  }, []);

  const processFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      setParseResult(parseScheduleCSV(text));
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-10 pb-12">
      {/* Header */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-line pb-8">
        <div className="space-y-2.5">
          <h1 className="font-display font-medium text-3xl sm:text-4xl tracking-[-0.02em] text-ink leading-tight">
            <MaskedTextReveal text="Import & edit" stagger={0.06} />
          </h1>
          <p className="text-[15px] text-muted max-w-xl leading-relaxed">
            Update rows directly, upload a new CSV schedule, or export clean printable PDFs for the notice board.
          </p>
        </div>

        <button
          type="button"
          onClick={onLoadDemo}
          className="h-10 px-4 rounded-md bg-surface hover:bg-elevated border border-line text-xs font-medium text-ink inline-flex items-center gap-2 cursor-pointer self-start lg:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5 text-signal" />
          Reset Default ({defaultRowCount} rows)
        </button>
      </header>

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border-y border-line divide-y lg:divide-y-0 lg:divide-x divide-line">
        {[
          { label: 'Active Lectures', value: schedule.length },
          { label: 'Cohorts', value: totalBatches },
          { label: 'Faculty / Venues', value: totalTeachers + totalVenues, note: `${totalTeachers}T · ${totalVenues}V` },
          { label: 'Dates Indexed', value: distinctDates.length },
        ].map((s) => (
          <div key={s.label} className="py-5 px-4 flex flex-col gap-1.5">
            <div className="font-display font-semibold text-3xl text-ink tabular leading-none">
              <CountUpNumber value={s.value} />
            </div>
            <div className="text-[13.5px] text-muted">
              {s.label}
              {s.note && <span className="text-[12px] text-subtle ml-2">{s.note}</span>}
            </div>
          </div>
        ))}
      </div>

      {/* Live Editor */}
      <RealTimeDataEditor
        schedule={schedule}
        onUpdateRow={onUpdateRow || (() => {})}
        onAddRow={onAddRow || (() => {})}
        onDeleteRow={onDeleteRow || (() => {})}
        onBatchUpdate={onImportSchedule}
        availableBatches={availableBatches}
        availableTeachers={availableTeachers}
        availableVenues={availableVenues}
        availableSubjects={availableSubjects}
        distinctDates={distinctDates}
      />

      {/* Upload Dropzone */}
      <section className="rounded-xl border border-line bg-surface p-6 space-y-5">
        <div>
          <span className="kicker">CSV Ingestion</span>
          <h3 className="font-display font-semibold text-lg text-ink mt-1">
            Import External Schedule File
          </h3>
        </div>

        <button
          type="button"
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            if (e.dataTransfer.files?.[0]) processFile(e.dataTransfer.files[0]);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`w-full rounded-lg border-2 border-dashed py-12 px-6 text-center transition-colors cursor-pointer bg-hatch-empty ${
            dragActive
              ? 'border-signal bg-signal/[0.06]'
              : 'border-line-strong hover:border-signal/50'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => {
              if (e.target.files?.[0]) processFile(e.target.files[0]);
            }}
            className="hidden"
          />
          <UploadCloud className="w-7 h-7 text-subtle mx-auto mb-3" />
          <div className="text-sm font-medium text-ink">
            Drop a CSV file here, or click to browse
          </div>
          <div className="font-mono text-[11px] text-subtle mt-1">
            Date, Time, CourseSem, Subject (optional), Teacher Name, Venue
          </div>
        </button>

        {parseResult && (
          <div className="space-y-3">
            {parseResult.errors.length > 0 && (
              <div className="p-4 rounded-md border border-crimson/30 bg-crimson/10 text-crimson text-xs space-y-2">
                <div className="font-semibold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  {parseResult.errors.length} formatting issue(s) found
                </div>
                <ul className="list-disc pl-5 space-y-1 max-h-36 overflow-y-auto font-mono text-[11px]">
                  {parseResult.errors.map((err, i) => (
                    <li key={i}>
                      {err.rowNumber > 0 ? `Row ${err.rowNumber}: ` : ''}
                      {err.field} — {err.message}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {parseResult.rows.length > 0 && (
              <div className="p-4 rounded-md border border-open/30 bg-open/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className="text-xs text-open font-mono font-medium inline-flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  Parsed {parseResult.rows.length} valid row(s)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onImportSchedule(parseResult.rows);
                    setParseResult(null);
                  }}
                  className="h-9 px-4 rounded-md bg-open text-white text-xs font-semibold cursor-pointer hover:brightness-110"
                >
                  Apply to Schedule
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Export Grid */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-px bg-line border border-line rounded-xl overflow-hidden">
        {[
          {
            title: 'Export Dataset (CSV)',
            desc: 'Chronologically sorted CSV with formula-injection protection.',
            cta: 'Download CSV',
            icon: FileSpreadsheet,
            onClick: onExportCSV,
          },
          {
            title: 'Department PDF Report',
            desc: 'Landscape printable timetable with verified conflict stamp and free slots.',
            cta: 'Generate PDF',
            icon: FileText,
            onClick: onExportPDF,
          },
          {
            title: 'CSV Starter Template',
            desc: 'Sample 6-column CSV matching the parser schema.',
            cta: 'Download Template',
            icon: Download,
            onClick: onDownloadTemplate,
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              className="bg-surface p-6 flex flex-col justify-between gap-6"
            >
              <div className="space-y-3">
                <Icon className="w-5 h-5 text-signal" />
                <h4 className="font-display font-semibold text-base text-ink">
                  {card.title}
                </h4>
                <p className="text-xs text-muted leading-relaxed">{card.desc}</p>
              </div>
              <button
                type="button"
                onClick={card.onClick}
                className="h-9 px-4 rounded-md border border-line-strong bg-canvas hover:bg-ink hover:text-canvas text-ink text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                {card.cta}
              </button>
            </div>
          );
        })}
      </section>
    </div>
  );
};
