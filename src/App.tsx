import { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import type { ScheduleRow } from './types/schedule';
import { DEFAULT_MOCK_CSV } from './data/mockData';
import { parseScheduleCSV, generateSampleCSVString } from './utils/csvParser';
import {
  findFreeSlots,
  getBatchBreakdown,
  getDistinctDates,
  getDistinctBatches,
  getDistinctTeachers,
  getDistinctVenues,
  getDistinctSubjects,
  countScheduleConflicts,
} from './utils/scheduleEngine';
import { exportScheduleToCSV, exportScheduleToPDF } from './utils/exportUtils';
import { AuroraBackground } from './components/AuroraBackground';
import { Sidebar, NavTab } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { MobileBottomNav } from './components/MobileBottomNav';
import { AnimatedViewWrapper } from './components/AnimatedViewWrapper';
import { CommandPalette } from './components/ui/CommandPalette';
import { DashboardView } from './components/DashboardView';
import { SlotFinderView } from './components/SlotFinderView';
import { TimelineVisualizer } from './components/TimelineVisualizer';
import { WeeklyTimetableView } from './components/WeeklyTimetableView';
import { ScheduleTable } from './components/ScheduleTable';
import { DataManagementView } from './components/DataManagementView';
import { BookingModal } from './components/BookingModal';
import { GeminiAssistantModal } from './components/GeminiAssistantModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SlotSyncLogo } from './components/ui/SlotSyncLogo';

const STORAGE_SCHEDULE_KEY = 'slotsync_cs_schedule_data_v7';
const STORAGE_THEME_KEY = 'slotsync_theme_preference';

export function App() {
  const [schedule, setSchedule] = useState<ScheduleRow[]>([]);
  const [targetDate, setTargetDate] = useState<string>('21-09-2026');
  const [selectedBatches, setSelectedBatches] = useState<string[]>([]);
  const [requestedDuration, setRequestedDuration] = useState<number>(60);
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [isAIOpen, setIsAIOpen] = useState(false);
  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const [bookingContext, setBookingContext] = useState<{
    date: string;
    startMinutes: number;
    endMinutes: number;
    batch?: string;
    batches?: string[];
    subject?: string;
    teacherName?: string;
    venue?: string;
    sessionTitle?: string;
  } | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_THEME_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      /* ignore */
    }
    return 'dark';
  });

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(STORAGE_THEME_KEY, next);
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.add('light', 'theme-light');
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
      root.classList.remove('light', 'theme-light');
    }
  }, [theme]);

  // Global Cmd/Ctrl+K for Command Palette
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage((cur) => (cur === msg ? null : cur)), 3600);
  }, []);

  // Initial hydrate (respects intentionally emptied saved arrays too)
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_SCHEDULE_KEY);
      if (saved !== null) {
        const parsedSaved = JSON.parse(saved);
        if (Array.isArray(parsedSaved)) {
          setSchedule(parsedSaved);
          const dates = getDistinctDates(parsedSaved);
          const batches = getDistinctBatches(parsedSaved);
          if (dates.length > 0) setTargetDate(dates[0]);
          if (batches.length > 1) setSelectedBatches([batches[0], batches[1]]);
          else if (batches.length > 0) setSelectedBatches([batches[0]]);
          return;
        }
      }
    } catch (e) {
      console.warn('Could not restore schedule from localStorage:', e);
    }

    const parsed = parseScheduleCSV(DEFAULT_MOCK_CSV);
    setSchedule(parsed.rows);
    const dates = getDistinctDates(parsed.rows);
    const batches = getDistinctBatches(parsed.rows);
    if (dates.length > 0) setTargetDate(dates[0]);
    if (batches.length > 1) setSelectedBatches([batches[0], batches[1]]);
    else if (batches.length > 0) setSelectedBatches([batches[0]]);
  }, []);

  const persistSchedule = useCallback((next: ScheduleRow[]) => {
    try {
      localStorage.setItem(STORAGE_SCHEDULE_KEY, JSON.stringify(next));
    } catch (e) {
      console.warn('Could not persist schedule:', e);
    }
  }, []);

  const availableDates = useMemo(() => getDistinctDates(schedule), [schedule]);
  const availableBatches = useMemo(() => getDistinctBatches(schedule), [schedule]);
  const availableTeachers = useMemo(() => getDistinctTeachers(schedule), [schedule]);
  const availableVenues = useMemo(() => getDistinctVenues(schedule), [schedule]);
  const availableSubjects = useMemo(() => getDistinctSubjects(schedule), [schedule]);
  const conflictStats = useMemo(() => countScheduleConflicts(schedule), [schedule]);

  const commonFreeSlots = useMemo(
    () => findFreeSlots(schedule, targetDate, selectedBatches, requestedDuration),
    [schedule, targetDate, selectedBatches, requestedDuration]
  );

  const batchData = useMemo(
    () => getBatchBreakdown(schedule, targetDate, selectedBatches, requestedDuration),
    [schedule, targetDate, selectedBatches, requestedDuration]
  );

  const handleToggleBatch = useCallback(
    (batch: string) => {
      setSelectedBatches((prev) => {
        if (prev.includes(batch)) {
          if (prev.length > 1) return prev.filter((b) => b !== batch);
          showToast('At least one cohort must remain selected.');
          return prev;
        }
        return [...prev, batch];
      });
    },
    [showToast]
  );

  const handleSelectAllBatches = useCallback(() => {
    setSelectedBatches([...availableBatches]);
  }, [availableBatches]);

  const handleSelectSingleBatch = useCallback((batch: string) => {
    setSelectedBatches([batch]);
  }, []);

  const handleLoadDemo = useCallback(() => {
    const parsed = parseScheduleCSV(DEFAULT_MOCK_CSV);
    setSchedule(parsed.rows);
    persistSchedule(parsed.rows);
    const dates = getDistinctDates(parsed.rows);
    const batches = getDistinctBatches(parsed.rows);
    if (dates.length > 0) setTargetDate(dates[0]);
    if (batches.length > 1) setSelectedBatches([batches[0], batches[1]]);
    else if (batches.length > 0) setSelectedBatches([batches[0]]);
    showToast(`Restored ${parsed.rows.length} default CS timetable entries.`);
  }, [persistSchedule, showToast]);

  const handleImportSchedule = useCallback(
    (newRows: ScheduleRow[]) => {
      setSchedule(newRows);
      persistSchedule(newRows);
      const dates = getDistinctDates(newRows);
      const batches = getDistinctBatches(newRows);
      if (dates.length > 0) setTargetDate(dates[0]);
      if (batches.length > 0) setSelectedBatches([batches[0]]);
      showToast(`Synchronized ${newRows.length} schedule rows.`);
    },
    [persistSchedule, showToast]
  );

  const handleOpenBooking = useCallback(
    (slot: {
      date: string;
      startMinutes: number;
      endMinutes: number;
      batch?: string;
      batches?: string[];
      subject?: string;
      teacherName?: string;
      venue?: string;
      sessionTitle?: string;
    }) => {
      setBookingContext(slot);
      setIsBookingOpen(true);
    },
    []
  );

  const handleQuickBook = useCallback(() => {
    handleOpenBooking({
      date: targetDate || availableDates[0] || '21-09-2026',
      startMinutes: 495,
      endMinutes: Math.min(1020, 495 + requestedDuration),
      batches: selectedBatches.length > 0 ? selectedBatches : undefined,
    });
  }, [handleOpenBooking, targetDate, availableDates, requestedDuration, selectedBatches]);

  const handleConfirmBooking = useCallback(
    (newRows: ScheduleRow[]) => {
      setSchedule((prev) => {
        const updated = [...prev, ...newRows];
        persistSchedule(updated);
        return updated;
      });
      if (newRows[0]?.date) setTargetDate(newRows[0].date);
      const distinct = Array.from(new Set(newRows.map((r) => r.courseSem))).join(', ');
      showToast(`Reserved ${newRows.length} session(s) for ${distinct}.`);
    },
    [persistSchedule, showToast]
  );

  const handleDeleteRow = useCallback(
    (id: string) => {
      setSchedule((prev) => {
        const updated = prev.filter((r) => r.id !== id);
        persistSchedule(updated);
        return updated;
      });
      showToast('Entry removed from timetable.');
    },
    [persistSchedule, showToast]
  );

  const handleUpdateRow = useCallback(
    (updatedRow: ScheduleRow) => {
      setSchedule((prev) => {
        const updated = prev.map((r) => (r.id === updatedRow.id ? updatedRow : r));
        persistSchedule(updated);
        return updated;
      });
      showToast(`Updated "${updatedRow.subject}" for ${updatedRow.courseSem}.`);
    },
    [persistSchedule, showToast]
  );

  const handleAddRow = useCallback(
    (newRow: ScheduleRow) => {
      setSchedule((prev) => {
        const updated = [newRow, ...prev];
        persistSchedule(updated);
        return updated;
      });
      if (newRow.date) setTargetDate(newRow.date);
      showToast(`Added "${newRow.subject}" for ${newRow.courseSem}.`);
    },
    [persistSchedule, showToast]
  );

  const handleExportCSV = useCallback(() => {
    exportScheduleToCSV(schedule);
    showToast('Exported chronologically sorted CSV.');
  }, [schedule, showToast]);

  const handleExportPDF = useCallback(() => {
    exportScheduleToPDF(schedule, targetDate, selectedBatches, commonFreeSlots);
    showToast('Generated departmental timetable PDF.');
  }, [schedule, targetDate, selectedBatches, commonFreeSlots, showToast]);

  const handleDownloadTemplate = useCallback(() => {
    const csvContent = generateSampleCSVString();
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'SlotSync_CS_Template.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Downloaded CSV template.');
  }, [showToast]);

  return (
    <AuroraBackground theme={theme}>
      {/* Vertical Swiss Index Rail */}
      <Sidebar
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        totalLectures={schedule.length}
        freeSlotsCount={commonFreeSlots.length}
        theme={theme}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((p) => !p)}
        onToggleTheme={handleToggleTheme}
        onOpenAIModal={() => setIsAIOpen(true)}
        onOpenBooking={handleQuickBook}
        onExportPDF={handleExportPDF}
      />

      {/* Unified Command Masthead */}
      <TopBar
        activeTab={activeTab}
        targetDate={targetDate}
        conflictCount={conflictStats.total}
        theme={theme}
        sidebarCollapsed={sidebarCollapsed}
        onToggleTheme={handleToggleTheme}
        onOpenCommand={() => setIsCommandOpen(true)}
        onOpenAIModal={() => setIsAIOpen(true)}
        onOpenBooking={handleQuickBook}
        onLoadDemo={handleLoadDemo}
      />

      {/* Main Content */}
      <main
        className={`min-h-[calc(100vh-4rem)] pb-24 lg:pb-0 transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          sidebarCollapsed ? 'lg:pl-[72px]' : 'lg:pl-[244px]'
        }`}
      >
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-10 py-8 lg:py-10">
          <AnimatedViewWrapper viewKey={activeTab}>
            {activeTab === 'dashboard' && (
              <DashboardView
                schedule={schedule}
                targetDate={targetDate}
                allBatches={availableBatches}
                allTeachers={availableTeachers}
                allVenues={availableVenues}
                availableDates={availableDates}
                commonFreeSlotsCount={commonFreeSlots.length}
                onNavigate={setActiveTab}
                onOpenAIModal={() => setIsAIOpen(true)}
                onOpenBooking={(slot) =>
                  slot
                    ? handleOpenBooking(slot)
                    : handleOpenBooking({
                        date: targetDate,
                        startMinutes: 495,
                        endMinutes: 555,
                        batch: availableBatches[0],
                      })
                }
                onExportPDF={handleExportPDF}
              />
            )}

            {activeTab === 'finder' && (
              <SlotFinderView
                availableDates={availableDates}
                selectedDate={targetDate}
                onSelectDate={setTargetDate}
                availableBatches={availableBatches}
                selectedBatches={selectedBatches}
                onToggleBatch={handleToggleBatch}
                onSelectAllBatches={handleSelectAllBatches}
                onSelectSingleBatch={handleSelectSingleBatch}
                selectedDuration={requestedDuration}
                onSelectDuration={setRequestedDuration}
                freeSlots={commonFreeSlots}
                schedule={schedule}
                allTeachers={availableTeachers}
                allVenues={availableVenues}
                onBookSlot={handleOpenBooking}
                onNavigateToTimeline={() => setActiveTab('timeline')}
              />
            )}

            {activeTab === 'timeline' && (
              <TimelineVisualizer
                date={targetDate}
                availableDates={availableDates}
                onSelectDate={setTargetDate}
                batches={selectedBatches}
                allBatches={availableBatches}
                onToggleBatch={handleToggleBatch}
                batchData={batchData}
                commonFreeSlots={commonFreeSlots}
                minDurationMinutes={requestedDuration}
                schedule={schedule}
                allTeachers={availableTeachers}
                allVenues={availableVenues}
                onBookSlot={handleOpenBooking}
              />
            )}

            {activeTab === 'weekly' && (
              <WeeklyTimetableView
                schedule={schedule}
                currentDate={targetDate}
                allBatches={availableBatches}
                allVenues={availableVenues}
                onBookSlot={handleOpenBooking}
              />
            )}

            {activeTab === 'table' && (
              <ScheduleTable
                schedule={schedule}
                selectedDate={targetDate}
                onDeleteRow={handleDeleteRow}
                onUpdateRow={handleUpdateRow}
                onOpenBooking={handleQuickBook}
              />
            )}

            {activeTab === 'data' && (
              <DataManagementView
                schedule={schedule}
                totalBatches={availableBatches.length}
                totalTeachers={availableTeachers.length}
                totalVenues={availableVenues.length}
                distinctDates={availableDates}
                availableBatches={availableBatches}
                availableTeachers={availableTeachers}
                availableVenues={availableVenues}
                availableSubjects={availableSubjects}
                onLoadDemo={handleLoadDemo}
                onImportSchedule={handleImportSchedule}
                onUpdateRow={handleUpdateRow}
                onAddRow={handleAddRow}
                onDeleteRow={handleDeleteRow}
                onExportCSV={handleExportCSV}
                onExportPDF={handleExportPDF}
                onDownloadTemplate={handleDownloadTemplate}
              />
            )}
          </AnimatedViewWrapper>
        </div>

        {/* Footer */}
        <footer className="border-t border-line py-6 mt-4 no-print">
          <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-10 flex flex-col sm:flex-row items-center justify-between gap-3 text-[13px] text-subtle">
            <div className="flex items-center gap-2">
              <SlotSyncLogo size={16} className="text-ink" />
              <span className="font-display font-medium text-ink">SlotSync</span>
              <span>·</span>
              <span>Department of Computer Science</span>
              <span className="hidden sm:inline">·</span>
              <span className="hidden sm:inline">Made by Yashvardhan Tiwari</span>
            </div>
            <div className="flex items-center gap-4">
              <span>Mon–Sat, 8 AM to 5 PM</span>
              <span className="inline-flex items-center gap-1.5 text-open font-medium">
                <ShieldCheck className="w-4 h-4" />
                {conflictStats.total === 0 ? 'No clashes' : `${conflictStats.total} clashes`}
              </span>
            </div>
          </div>
        </footer>
      </main>

      {/* Mobile Bottom Nav */}
      <MobileBottomNav activeTab={activeTab} onChangeTab={setActiveTab} />

      {/* Toast */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-50 bg-ink text-canvas px-4 py-3 rounded-lg shadow-float font-medium text-xs flex items-center gap-2.5 border border-line"
          >
            <CheckCircle2 className="w-4 h-4 text-open flex-shrink-0" />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Command Palette (⌘K) */}
      <CommandPalette
        isOpen={isCommandOpen}
        onClose={() => setIsCommandOpen(false)}
        theme={theme}
        availableDates={availableDates}
        onNavigate={setActiveTab}
        onSelectDate={setTargetDate}
        onOpenAI={() => setIsAIOpen(true)}
        onOpenBooking={handleQuickBook}
        onExportPDF={handleExportPDF}
        onToggleTheme={handleToggleTheme}
      />

      {/* Reservation Modal */}
      {isBookingOpen && (
        <ErrorBoundary>
          <BookingModal
            key={`booking-${bookingContext?.date}-${bookingContext?.startMinutes}-${bookingContext?.endMinutes}-${bookingContext?.batch || ''}-${bookingContext?.teacherName || ''}-${bookingContext?.venue || ''}`}
            isOpen={isBookingOpen}
            onClose={() => {
              setIsBookingOpen(false);
              setBookingContext(null);
            }}
            initialDate={bookingContext?.date || targetDate}
            initialStartMinutes={bookingContext?.startMinutes ?? 495}
            initialEndMinutes={bookingContext?.endMinutes ?? 495 + requestedDuration}
            initialBatch={bookingContext?.batch}
            initialBatches={bookingContext?.batches}
            initialSubject={bookingContext?.subject}
            initialTeacherName={bookingContext?.teacherName}
            initialVenue={bookingContext?.venue}
            initialSessionTitle={bookingContext?.sessionTitle}
            availableBatches={availableBatches}
            availableTeachers={availableTeachers}
            availableVenues={availableVenues}
            availableSubjects={availableSubjects}
            schedule={schedule}
            onConfirmBooking={handleConfirmBooking}
          />
        </ErrorBoundary>
      )}

      {/* Gemini AI Copilot */}
      <GeminiAssistantModal
        isOpen={isAIOpen}
        onClose={() => setIsAIOpen(false)}
        targetDate={targetDate}
        selectedBatches={selectedBatches}
        allBatches={availableBatches}
        allTeachers={availableTeachers}
        allVenues={availableVenues}
        schedule={schedule}
        freeSlots={commonFreeSlots}
        onBookSlot={handleOpenBooking}
      />
    </AuroraBackground>
  );
}

export default App;
