import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Sparkles,
  X,
  Send,
  Key,
  Copy,
  Check,
  Calendar,
  Clock,
  RefreshCw,
  ExternalLink,
  ArrowUpRight,
} from 'lucide-react';
import type { FreeSlot, ScheduleRow } from '../types/schedule';
import {
  askGeminiScheduler,
  getGeminiApiKey,
  saveGeminiApiKey,
  ActionableSlotBooking,
} from '../services/geminiService';
import { minutesToReadable } from '../utils/timeUtils';
import { MarkdownView } from './MarkdownView';

interface Message {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  actionableBooking?: ActionableSlotBooking | null;
}

interface GeminiAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetDate: string;
  selectedBatches: string[];
  allBatches: string[];
  allTeachers: string[];
  allVenues: string[];
  schedule: ScheduleRow[];
  freeSlots: FreeSlot[];
  onBookSlot: (slot: {
    date: string;
    startMinutes: number;
    endMinutes: number;
    batch?: string;
    subject?: string;
    teacherName?: string;
    venue?: string;
    sessionTitle?: string;
  }) => void;
}

export const GeminiAssistantModal: React.FC<GeminiAssistantModalProps> = ({
  isOpen,
  onClose,
  targetDate,
  selectedBatches,
  allBatches,
  allTeachers,
  allVenues,
  schedule,
  freeSlots,
  onBookSlot,
}) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [keyInput, setKeyInput] = useState('');
  const [keySaved, setKeySaved] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const presets = useMemo(() => {
    const b1 = allBatches[0] || 'BCA 1st Sem';
    const b2 = allBatches[1] || b1;
    const v1 = allVenues[0] || 'BCA LAB';
    const t1 = allTeachers[0] || 'Faculty';
    return [
      { label: 'Joint free slot', query: `Find the best conflict-free common slot for ${b1} and ${b2} on ${targetDate}.` },
      { label: `${v1} availability`, query: `When is ${v1} completely free on ${targetDate}?` },
      { label: 'Draft circular', query: `Draft an official student circular for an extra seminar by ${t1} in ${v1}.` },
      { label: 'Audit schedule', query: 'Audit today’s timetable for room bottlenecks, faculty load, and prime gaps.' },
    ];
  }, [allBatches, allVenues, allTeachers, targetDate]);

  useEffect(() => {
    if (!isOpen) return;
    setKeyInput(getGeminiApiKey());
    setKeySaved(false);
    setMessages([
      {
        id: 'welcome',
        sender: 'assistant',
        text: `**SlotSync Copilot ready.**\n\nIndexed **${schedule.length} lectures** across **${allBatches.length} cohorts**, **${allTeachers.length} faculty**, and **${allVenues.length} venues**. Active date: **${targetDate}**.\n\nAsk for free windows, conflict checks, circulars, or lab audits.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  }, [isOpen, targetDate, schedule.length, allBatches.length, allTeachers.length, allVenues.length]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  if (!isOpen) return null;

  const send = async (textOverride?: string) => {
    const query = (textOverride ?? input).trim();
    if (!query || loading) return;

    const userMsg: Message = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    // Include concise recent history so follow-up questions keep context
    const recentHistory = messages
      .slice(-4)
      .map((m) => `${m.sender === 'user' ? 'User' : 'Assistant'}: ${m.text}`)
      .join('\n');
    const promptWithContext =
      messages.length > 1 ? `Recent context:\n${recentHistory}\n\nLatest request: ${query}` : query;

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await askGeminiScheduler(promptWithContext, {
        targetDate,
        selectedBatches,
        freeSlots,
        schedule,
        allTeachers,
        allVenues,
        allBatches,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text: res.text,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          actionableBooking: res.actionableBooking,
        },
      ]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          sender: 'assistant',
          text: `**Connection error:** ${err.message || 'Check your API key or network.'}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Gemini AI Copilot"
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4"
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
        className="relative w-full sm:max-w-2xl h-[100dvh] sm:h-[85vh] sm:max-h-[760px] bg-surface border-0 sm:border border-line-strong sm:rounded-xl shadow-float flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-line bg-elevated/60 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-md bg-cobalt/15 border border-cobalt/30 text-cobalt flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="font-display font-bold text-sm text-ink flex items-center gap-2">
                Gemini Copilot
                <span className="font-mono text-[9.5px] text-open border border-open/30 bg-open/10 px-1.5 py-0.5 rounded-xs">
                  LIVE
                </span>
              </div>
              <div className="font-mono text-[10px] text-subtle">
                {targetDate} · {schedule.length} lectures indexed
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowKey((p) => !p)}
              className={`h-8 px-2.5 rounded-md border font-mono text-[10.5px] inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                showKey
                  ? 'border-signal text-signal bg-signal/10'
                  : 'border-line text-muted hover:text-ink'
              }`}
            >
              <Key className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">API Key</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-md text-subtle hover:text-ink hover:bg-canvas cursor-pointer"
              aria-label="Close copilot"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Key Config Drawer */}
        <AnimatePresence>
          {showKey && (
            <motion.form
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              onSubmit={(e) => {
                e.preventDefault();
                saveGeminiApiKey(keyInput);
                setKeySaved(true);
                setShowKey(false);
              }}
              className="border-b border-line bg-sunken overflow-hidden flex-shrink-0"
            >
              <div className="p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-[10.5px] text-ink font-semibold uppercase tracking-wider">
                    Gemini API Key (Stored Locally)
                  </span>
                  <a
                    href="https://aistudio.google.com/app/apikey"
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-[10.5px] text-cobalt hover:underline inline-flex items-center gap-1"
                  >
                    AI Studio <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <div className="flex gap-2">
                  <input
                    type="password"
                    value={keyInput}
                    onChange={(e) => setKeyInput(e.target.value)}
                    placeholder="Paste key (AIzaSy... or AQ...)"
                    className="flex-1 h-9 px-3 rounded-md bg-canvas border border-line font-mono text-xs text-ink focus:outline-none focus:border-signal"
                  />
                  <button
                    type="submit"
                    className="h-9 px-4 rounded-md bg-signal text-signal-ink text-xs font-semibold cursor-pointer hover:brightness-110"
                  >
                    Save
                  </button>
                </div>
                <div className="font-mono text-[10px] text-subtle">
                  Sent via x-goog-api-key header · Auto-discovers enabled models for your key.
                </div>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        {keySaved && (
          <div className="px-5 py-1.5 bg-open/10 border-b border-open/20 font-mono text-[10.5px] text-open">
            API key saved to local browser storage.
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-canvas/50">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[88%] rounded-lg p-4 text-xs space-y-2 ${
                  m.sender === 'user'
                    ? 'bg-ink text-canvas font-medium'
                    : 'bg-surface border border-line text-ink'
                }`}
              >
                <div
                  className={`flex items-center justify-between gap-4 font-mono text-[9.5px] uppercase tracking-wider pb-1.5 border-b ${
                    m.sender === 'user' ? 'border-canvas/15 text-canvas/70' : 'border-line text-subtle'
                  }`}
                >
                  <span>{m.sender === 'user' ? 'You' : 'Copilot'}</span>
                  <div className="flex items-center gap-2">
                    <span>{m.timestamp}</span>
                    {m.sender === 'assistant' && (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(m.text);
                          setCopiedId(m.id);
                          setTimeout(() => setCopiedId(null), 1600);
                        }}
                        className="hover:text-ink cursor-pointer"
                        aria-label="Copy response"
                      >
                        {copiedId === m.id ? (
                          <Check className="w-3 h-3 text-open" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {m.sender === 'assistant' ? (
                  <MarkdownView content={m.text} />
                ) : (
                  <div className="whitespace-pre-wrap leading-relaxed">{m.text}</div>
                )}

                {m.actionableBooking && (
                  <div className="mt-3 p-3.5 rounded-md border border-open/30 bg-open/[0.08] space-y-2.5">
                    <div className="font-mono text-[10px] font-bold text-open uppercase tracking-wider">
                      Suggested Reservation
                    </div>
                    <div className="flex flex-wrap gap-3 font-mono text-[11px] text-ink">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-subtle" />
                        {m.actionableBooking.date}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-open" />
                        {minutesToReadable(m.actionableBooking.startMinutes)} –{' '}
                        {minutesToReadable(m.actionableBooking.endMinutes)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const b = m.actionableBooking!;
                        onClose();
                        onBookSlot({
                          date: b.date || targetDate,
                          startMinutes: b.startMinutes || 480,
                          endMinutes: b.endMinutes || 540,
                          batch: b.batch,
                          subject: b.subject,
                          teacherName: b.teacherName,
                          venue: b.venue,
                          sessionTitle: b.sessionTitle,
                        });
                      }}
                      className="w-full h-8 rounded-sm bg-open text-white text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer hover:brightness-110"
                    >
                      Open in Reservation Desk <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 font-mono text-[11px] text-muted px-2">
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-signal" />
              Analyzing schedule constraints...
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Preset Chips */}
        <div className="px-4 py-2.5 border-t border-line bg-elevated/40 flex gap-2 overflow-x-auto no-scrollbar flex-shrink-0">
          {presets.map((p) => (
            <button
              key={p.label}
              type="button"
              disabled={loading}
              onClick={() => send(p.query)}
              className="h-7 px-3 rounded-sm border border-line bg-surface hover:border-signal text-[11px] font-mono text-muted hover:text-ink whitespace-nowrap cursor-pointer transition-colors disabled:opacity-50"
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
          className="p-3.5 border-t border-line bg-surface flex items-center gap-2 flex-shrink-0"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={loading}
            placeholder="Ask about free slots, labs, conflicts, or circulars..."
            className="flex-1 h-10 px-3.5 rounded-md bg-sunken border border-line text-xs text-ink placeholder:text-subtle focus:outline-none focus:border-signal disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            className={`h-10 px-4 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
              !input.trim() || loading
                ? 'bg-elevated text-subtle border border-line cursor-not-allowed'
                : 'bg-signal text-signal-ink hover:brightness-110'
            }`}
          >
            Send <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </motion.div>
    </div>
  );
};
