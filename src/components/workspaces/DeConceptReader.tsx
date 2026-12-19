import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Highlighter,
  Layers,
  List,
  MessageSquareText,
  NotebookPen,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  DeConceptGuide,
  PLAYBOOK_LAYERS,
  PlaybookLayerId,
} from '../../data/deConceptGuides';
import { getShutdownSprintDay } from '../../data/shutdownSprint';
import { ALL_QUESTIONS } from '../../data/questions';
import { Question } from '../../types/platform';
import { renderCleanText } from '../CleanFormattedText';

interface DeConceptReaderProps {
  guide: DeConceptGuide;
  isCompleted: boolean;
  savedNote: string;
  savedHighlights: string[];
  savedReadPct: number;
  onSaveNote: (note: string) => void;
  onAddHighlight: (text: string) => void;
  onDeleteHighlight: (index: number) => void;
  onUpdateReadProgress: (pct: number) => void;
  onMarkReadAndStartSql: () => void;
  onOpenQuestion: (question: Question) => void;
}

const TOC_SECTIONS = [
  { id: 'sec-definition', num: '01', label: 'Plain-English Definition' },
  { id: 'sec-mechanics', num: '02', label: 'Under the Hood' },
  { id: 'sec-before-after', num: '03', label: 'Before & After Example' },
  { id: 'sec-playbook', num: '04', label: 'Cross-Discipline Playbook' },
  { id: 'sec-traps', num: '05', label: 'Production Traps' },
  { id: 'sec-qas', num: '06', label: 'Interview Q&As' },
  { id: 'sec-followups', num: '07', label: 'Follow-Up Probes' },
  { id: 'sec-cheatsheet', num: '08', label: 'Self-Check & Cheat Sheet' },
] as const;

export const DeConceptReader: React.FC<DeConceptReaderProps> = ({
  guide,
  isCompleted,
  savedNote,
  savedHighlights,
  savedReadPct,
  onSaveNote,
  onAddHighlight,
  onDeleteHighlight,
  onUpdateReadProgress,
  onMarkReadAndStartSql,
  onOpenQuestion,
}) => {
  const [activeLayer, setActiveLayer] = useState<PlaybookLayerId>('sql');
  const [activeSectionId, setActiveSectionId] = useState<string>(TOC_SECTIONS[0].id);
  const [readPct, setReadPct] = useState<number>(savedReadPct || 0);
  const [mobileTocOpen, setMobileTocOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState(savedNote);
  const [highlightDraft, setHighlightDraft] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [openQaIndices, setOpenQaIndices] = useState<Record<number, boolean>>({ 0: true, 1: true });
  const articleRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setNoteDraft(savedNote);
  }, [savedNote, guide.dayNumber]);

  useEffect(() => {
    setReadPct(savedReadPct || 0);
    setActiveLayer('sql');
    setActiveSectionId(TOC_SECTIONS[0].id);
    setOpenQaIndices({ 0: true, 1: true });
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [guide.dayNumber]);

  useEffect(() => {
    const handleScroll = () => {
      const el = articleRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const totalScrollable = Math.max(1, el.scrollHeight - window.innerHeight * 0.65);
      const progressed = Math.min(100, Math.max(0, Math.round((-rect.top / totalScrollable) * 100)));
      if (progressed > readPct) {
        setReadPct(progressed);
        if (progressed % 10 === 0 || progressed >= 95) {
          onUpdateReadProgress(progressed);
        }
      }

      let current: string = TOC_SECTIONS[0].id;
      for (const sec of TOC_SECTIONS) {
        const node = document.getElementById(sec.id);
        if (node) {
          const top = node.getBoundingClientRect().top;
          if (top <= 160) current = sec.id;
        }
      }
      setActiveSectionId(current);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [readPct, onUpdateReadProgress]);

  const sprintDay = useMemo(() => getShutdownSprintDay(guide.dayNumber), [guide.dayNumber]);
  const sql1Question = useMemo(() => {
    const slot = sprintDay.items.find((it) => it.slotType === 'sql-1');
    return slot ? ALL_QUESTIONS.find((q) => q.id === slot.questionId) || null : null;
  }, [sprintDay]);

  const selectedPlaybook = useMemo(
    () => guide.playbook.find((p) => p.layer === activeLayer) || guide.playbook[0],
    [guide.playbook, activeLayer]
  );

  const selectedLayerMeta = useMemo(
    () => PLAYBOOK_LAYERS.find((l) => l.id === activeLayer) || PLAYBOOK_LAYERS[0],
    [activeLayer]
  );

  const bridgeTarget = useMemo(() => {
    const slot = sprintDay.items.find((it) => it.slotType === selectedLayerMeta.bridgeSlot);
    if (!slot) return null;
    const q = ALL_QUESTIONS.find((item) => item.id === slot.questionId);
    return q ? { slot, question: q } : null;
  }, [sprintDay, selectedLayerMeta]);

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
  };

  const scrollToSection = (id: string) => {
    const node = document.getElementById(id);
    if (node) {
      node.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    setActiveSectionId(id);
    setMobileTocOpen(false);
  };

  const captureSelectedHighlight = () => {
    const selected = window.getSelection()?.toString().trim() || '';
    const candidate = selected || highlightDraft.trim();
    if (!candidate) return;
    onAddHighlight(candidate);
    setHighlightDraft('');
    setNotesOpen(true);
  };

  return (
    <div
      className="w-full min-h-[calc(100dvh-96px)]"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      {/* Reader Layout: Sticky Left TOC (~240px) + Main Reading Column (max-w-820px) + Collapsible Notes Drawer */}
      <div className="w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 flex flex-col lg:flex-row gap-6 lg:gap-10 items-start">
        {/* Mobile Collapsible TOC */}
        <div className="w-full lg:hidden space-y-2">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setMobileTocOpen((v) => !v)}
              className="clay-card px-3.5 py-2 flex items-center gap-2 text-xs font-bold text-primary cursor-pointer"
            >
              <List className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
              <span>Contents ({readPct}% read)</span>
              {mobileTocOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => setNotesOpen((v) => !v)}
              className="clay-card px-3.5 py-2 flex items-center gap-1.5 text-xs font-bold text-primary cursor-pointer"
            >
              <NotebookPen className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
              <span>Notes ({savedHighlights.length + (noteDraft.trim() ? 1 : 0)})</span>
            </button>
          </div>
          {mobileTocOpen && (
            <nav className="clay-card p-3 space-y-1">
              {TOC_SECTIONS.map((sec) => {
                const active = sec.id === activeSectionId;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => scrollToSection(sec.id)}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center gap-2 cursor-pointer transition-colors ${
                      active ? 'font-bold' : 'text-muted hover:text-primary'
                    }`}
                    style={
                      active
                        ? { backgroundColor: 'var(--accent-soft-bg)', color: 'var(--accent-ink)' }
                        : undefined
                    }
                  >
                    <span className="font-mono text-[10px] opacity-75">{sec.num}</span>
                    <span>{sec.label}</span>
                  </button>
                );
              })}
            </nav>
          )}
        </div>

        {/* Desktop Left Sticky Table of Contents (~240px) */}
        <aside className="hidden lg:block w-[240px] shrink-0 sticky top-28 space-y-4">
          <div className="clay-card p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <span
                className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider"
                style={{
                  backgroundColor: 'var(--accent-soft-bg)',
                  borderColor: 'var(--accent-soft-border)',
                  color: 'var(--accent-ink)',
                }}
              >
                Day {String(guide.dayNumber).padStart(2, '0')} Study
              </span>
              <span className="text-[11px] font-semibold text-muted inline-flex items-center gap-1">
                <Clock className="w-3 h-3" />
                ~{guide.estimatedReadMinutes}m
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="text-muted">Reading Progress</span>
                <span className="font-mono tabular-nums" style={{ color: 'var(--accent-ink)' }}>
                  {isCompleted ? '100%' : `${readPct}%`}
                </span>
              </div>
              <div
                className="h-1.5 w-full rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--bg-surface-muted)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${isCompleted ? 100 : readPct}%`,
                    backgroundColor: 'var(--accent-primary)',
                  }}
                />
              </div>
            </div>

            <nav className="space-y-0.5 pt-1" aria-label="Study Guide Table of Contents">
              {TOC_SECTIONS.map((sec) => {
                const active = sec.id === activeSectionId;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => scrollToSection(sec.id)}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[12px] flex items-center gap-2 transition-colors cursor-pointer ${
                      active ? 'font-bold' : 'text-muted hover:text-primary'
                    }`}
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--accent-soft-bg)',
                            color: 'var(--accent-ink)',
                          }
                        : undefined
                    }
                  >
                    <span className="font-mono text-[10px] opacity-75 shrink-0">{sec.num}</span>
                    <span className="truncate">{sec.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="pt-2 border-t flex flex-col gap-2" style={{ borderColor: 'var(--border-hairline)' }}>
              <button
                type="button"
                onClick={() => setNotesOpen((v) => !v)}
                className="w-full px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 cursor-pointer transition-colors"
                style={{
                  backgroundColor: notesOpen ? 'var(--accent-soft-bg)' : 'var(--bg-surface-muted)',
                  borderColor: notesOpen ? 'var(--accent-soft-border)' : 'var(--border-hairline)',
                  color: notesOpen ? 'var(--accent-ink)' : 'var(--text-primary)',
                }}
              >
                <span className="inline-flex items-center gap-1.5">
                  <NotebookPen className="w-3.5 h-3.5" />
                  <span>Notes &amp; Highlights</span>
                </span>
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-full bg-card">
                  {savedHighlights.length + (noteDraft.trim() ? 1 : 0)}
                </span>
              </button>
            </div>
          </div>
        </aside>

        {/* Main Reading Column (max-width: 820px, generous line-height: 1.7) */}
        <article
          ref={articleRef}
          className="flex-1 min-w-0 max-w-[820px] space-y-10 pb-20 text-[15px] leading-[1.72]"
        >
          {/* Hero Header */}
          <header
            className="clay-card p-6 sm:p-8 space-y-4"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span
                className="px-2.5 py-1 rounded-full border inline-flex items-center gap-1.5"
                style={{
                  backgroundColor: 'var(--accent-soft-bg)',
                  borderColor: 'var(--accent-soft-border)',
                  color: 'var(--accent-ink)',
                }}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Day {String(guide.dayNumber).padStart(2, '0')} · Study &amp; Deep-Dive Reader</span>
              </span>
              <span className="clay-pill px-2.5 py-1 text-muted">{guide.domainTag}</span>
              <span className="clay-pill px-2.5 py-1 text-muted inline-flex items-center gap-1">
                <Clock className="w-3 h-3" />
                ~{guide.estimatedReadMinutes} min read
              </span>
              {isCompleted && (
                <span className="px-2.5 py-1 rounded-full text-emerald-700 dark:text-emerald-400 bg-emerald-500/12 border border-emerald-500/30 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Read</span>
                </span>
              )}
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-primary leading-tight">
              {guide.title}
            </h1>
            <p className="text-[15.5px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {renderCleanText(guide.subtitle)}
            </p>
          </header>

          {/* Section 1: Plain-English Definition & Core Meaning */}
          <section id="sec-definition" className="scroll-mt-28 space-y-5">
            <div className="flex items-center gap-2.5">
              <span
                className="font-mono text-xs font-extrabold px-2 py-0.5 rounded-md"
                style={{ backgroundColor: 'var(--accent-soft-bg)', color: 'var(--accent-ink)' }}
              >
                01
              </span>
              <h2 className="font-display text-xl font-extrabold text-primary">
                Plain-English Definition &amp; Core Meaning
              </h2>
            </div>

            <div className="clay-card p-6 space-y-4">
              <p className="text-primary">{renderCleanText(guide.definition.plainEnglish)}</p>
              <div
                className="rounded-xl p-4 border-l-4 text-[14.5px]"
                style={{
                  backgroundColor: 'var(--bg-surface-muted)',
                  borderLeftColor: 'var(--accent-primary)',
                }}
              >
                <div className="text-[11px] font-extrabold uppercase tracking-wider mb-1" style={{ color: 'var(--accent-ink)' }}>
                  Mental Model Analogy
                </div>
                <p style={{ color: 'var(--text-primary)' }}>{renderCleanText(guide.definition.analogy)}</p>
              </div>
              <div className="space-y-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-muted">
                  Why This Matters in Production
                </h3>
                <ul className="space-y-2 text-[14.5px]">
                  {guide.definition.whyItMatters.map((pt, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span
                        className="mt-2 w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: 'var(--accent-primary)' }}
                      />
                      <span>{renderCleanText(pt)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {guide.definition.contrasts.map((c) => (
                <div
                  key={c.term}
                  className="clay-card p-4 space-y-2 flex flex-col justify-between"
                >
                  <div className="space-y-1.5">
                    <div className="font-display font-extrabold text-sm" style={{ color: 'var(--accent-ink)' }}>
                      {c.term}
                    </div>
                    <p className="text-[13px] leading-relaxed text-primary">
                      {renderCleanText(c.meaning)}
                    </p>
                  </div>
                  <div
                    className="pt-2.5 border-t space-y-1 text-[12px]"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <div className="text-muted">
                      <strong className="text-primary">Guarantee:</strong> {c.guarantee}
                    </div>
                    <div className="font-mono text-[11px] p-2 rounded-lg" style={{ backgroundColor: 'var(--bg-surface-muted)' }}>
                      {c.example}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Section 2: How It Works Under the Hood */}
          <section id="sec-mechanics" className="scroll-mt-28 space-y-5">
            <div className="flex items-center gap-2.5">
              <span
                className="font-mono text-xs font-extrabold px-2 py-0.5 rounded-md"
                style={{ backgroundColor: 'var(--accent-soft-bg)', color: 'var(--accent-ink)' }}
              >
                02
              </span>
              <h2 className="font-display text-xl font-extrabold text-primary">
                How It Works Under the Hood
              </h2>
            </div>

            <div className="clay-card p-6 space-y-5">
              <p>{renderCleanText(guide.underTheHood.summary)}</p>

              {/* Visual Flow Lifecycle */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {guide.underTheHood.lifecycle.map((item) => (
                  <div
                    key={item.step}
                    className="rounded-xl p-3.5 border space-y-1.5"
                    style={{
                      backgroundColor: 'var(--bg-surface-muted)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <div className="font-mono text-[10.5px] font-extrabold" style={{ color: 'var(--accent-ink)' }}>
                      STEP {item.step}
                    </div>
                    <div className="font-bold text-[13px] text-primary leading-snug">
                      {item.title}
                    </div>
                    <p className="text-[12px] leading-relaxed text-muted">
                      {renderCleanText(item.detail)}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {guide.underTheHood.semantics.map((sem) => (
                  <div
                    key={sem.name}
                    className="rounded-xl p-3.5 border space-y-1"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    <div className="font-bold text-[12.5px] text-primary">{sem.name}</div>
                    <p className="text-[12.5px] leading-relaxed text-muted">
                      {renderCleanText(sem.detail)}
                    </p>
                  </div>
                ))}
              </div>

              <div
                className="rounded-xl p-3.5 border text-[13.5px]"
                style={{
                  backgroundColor: 'var(--accent-soft-bg)',
                  borderColor: 'var(--accent-soft-border)',
                }}
              >
                <strong style={{ color: 'var(--accent-ink)' }}>Golden Rule / Tie-Breaker: </strong>
                <span className="text-primary">{renderCleanText(guide.underTheHood.tieBreakerRule)}</span>
              </div>
            </div>
          </section>

          {/* Section 3: Concrete Before / After Examples */}
          <section id="sec-before-after" className="scroll-mt-28 space-y-5">
            <div className="flex items-center gap-2.5">
              <span
                className="font-mono text-xs font-extrabold px-2 py-0.5 rounded-md"
                style={{ backgroundColor: 'var(--accent-soft-bg)', color: 'var(--accent-ink)' }}
              >
                03
              </span>
              <h2 className="font-display text-xl font-extrabold text-primary">
                Concrete Before / After Examples
              </h2>
            </div>

            <div className="clay-card p-6 space-y-5">
              <p className="text-[14.5px] font-medium text-primary">
                {renderCleanText(guide.beforeAfter.scenario)}
              </p>

              {/* Raw Input Table */}
              <div className="space-y-2">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-muted">
                  {guide.beforeAfter.rawInput.caption}
                </div>
                <div className="overflow-x-auto rounded-xl border" style={{ borderColor: 'var(--border-hairline)' }}>
                  <table className="w-full text-left text-[12px]">
                    <thead style={{ backgroundColor: 'var(--bg-surface-muted)' }}>
                      <tr>
                        {guide.beforeAfter.rawInput.columns.map((col) => (
                          <th key={col} className="px-3 py-2 font-mono font-bold text-primary whitespace-nowrap">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {guide.beforeAfter.rawInput.rows.map((r, rIdx) => (
                        <tr key={rIdx} className="border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                          {r.map((cell, cIdx) => (
                            <td key={cIdx} className="px-3 py-2 font-mono text-primary whitespace-nowrap">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Naive Broken vs Correct Comparison */}
              <div className="grid grid-cols-1 gap-4">
                <div className="rounded-xl border border-rose-500/35 bg-rose-500/5 p-4 space-y-3">
                  <div className="text-xs font-extrabold text-rose-700 dark:text-rose-400">
                    ✗ {guide.beforeAfter.naiveLabel}
                  </div>
                  <pre className="rounded-lg p-3 overflow-x-auto text-[12px] font-mono leading-relaxed bg-black/5 dark:bg-black/30 text-primary">
                    {guide.beforeAfter.naiveCode}
                  </pre>
                  <div className="text-[11px] font-bold text-muted">{guide.beforeAfter.naiveOutput.caption}</div>
                  <div className="overflow-x-auto rounded-lg border border-rose-500/25">
                    <table className="w-full text-left text-[11.5px] font-mono">
                      <thead>
                        <tr>
                          {guide.beforeAfter.naiveOutput.columns.map((col) => (
                            <th key={col} className="px-2.5 py-1.5 font-bold text-primary">{col}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {guide.beforeAfter.naiveOutput.rows.map((r, rIdx) => (
                          <tr key={rIdx} className="border-t border-rose-500/20">
                            {r.map((cell, cIdx) => (
                              <td key={cIdx} className="px-2.5 py-1.5 text-primary">{cell}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="text-[13px] text-primary">
                    <strong>Why it breaks:</strong> {renderCleanText(guide.beforeAfter.whyBroken)}
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/5 p-4 space-y-3">
                  <div className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400">
                    ✓ {guide.beforeAfter.correctLabel}
                  </div>
                  <pre className="rounded-lg p-3 overflow-x-auto text-[12px] font-mono leading-relaxed bg-black/5 dark:bg-black/30 text-primary">
                    {guide.beforeAfter.correctCode}
                  </pre>
                  <div className="text-[11px] font-bold text-muted">{guide.beforeAfter.correctOutput.caption}</div>
                  <div className="overflow-x-auto rounded-lg border border-emerald-500/25">
                    <table className="w-full text-left text-[11.5px] font-mono">
                      <thead>
                        <tr>
                          {guide.beforeAfter.correctOutput.columns.map((col) => (
                            <th key={col} className="px-2.5 py-1.5 font-bold text-primary">{col}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {guide.beforeAfter.correctOutput.rows.map((r, rIdx) => (
                          <tr key={rIdx} className="border-t border-emerald-500/20">
                            {r.map((cell, cIdx) => (
                              <td key={cIdx} className="px-2.5 py-1.5 text-primary">{cell}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="text-[13px] text-primary">
                    <strong>Why it works:</strong> {renderCleanText(guide.beforeAfter.whyCorrect)}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Section 4: Interactive 8-Layer Cross-Discipline Playbook */}
          <section id="sec-playbook" className="scroll-mt-28 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className="font-mono text-xs font-extrabold px-2 py-0.5 rounded-md"
                  style={{ backgroundColor: 'var(--accent-soft-bg)', color: 'var(--accent-ink)' }}
                >
                  04
                </span>
                <h2 className="font-display text-xl font-extrabold text-primary">
                  Cross-Discipline Playbook: Same Concept, Different Lens
                </h2>
              </div>
              <span className="text-xs text-muted inline-flex items-center gap-1">
                <Layers className="w-3.5 h-3.5" />8 layers
              </span>
            </div>

            <div className="clay-card p-5 sm:p-6 space-y-5">
              {/* Interactive Pill Switcher */}
              <div className="flex flex-wrap items-center gap-1.5">
                {PLAYBOOK_LAYERS.map((layerMeta) => {
                  const isActive = layerMeta.id === activeLayer;
                  return (
                    <button
                      key={layerMeta.id}
                      type="button"
                      onClick={() => setActiveLayer(layerMeta.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                        isActive ? 'btn-submit-primary' : 'clay-pill text-primary'
                      }`}
                    >
                      {layerMeta.label}
                    </button>
                  );
                })}
              </div>

              {selectedPlaybook && (
                <div
                  className="rounded-xl border p-5 space-y-4"
                  style={{
                    backgroundColor: 'var(--bg-surface-muted)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="text-[11px] font-extrabold uppercase tracking-wider" style={{ color: 'var(--accent-ink)' }}>
                        {selectedLayerMeta.label} Lens
                      </div>
                      <h3 className="font-display text-base font-extrabold text-primary">
                        {selectedPlaybook.pattern}
                      </h3>
                    </div>
                    {selectedPlaybook.complexityOrSla && (
                      <span className="clay-pill px-2.5 py-1 text-[11px] font-mono font-bold text-primary">
                        {selectedPlaybook.complexityOrSla}
                      </span>
                    )}
                  </div>

                  {/* Copyable Code / Spec Card */}
                  <div className="relative rounded-xl border overflow-hidden" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}>
                    <div
                      className="px-3.5 py-1.5 border-b flex items-center justify-between text-[11px]"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <span className="font-mono font-bold uppercase text-muted">
                        {selectedPlaybook.language}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(`pb-${selectedPlaybook.layer}`, selectedPlaybook.codeExample)}
                        className="clay-pill px-2 py-0.5 text-[10.5px] font-bold text-primary inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedKey === `pb-${selectedPlaybook.layer}` ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="p-4 overflow-x-auto text-[12.5px] font-mono leading-[1.6] text-primary">
                      {selectedPlaybook.codeExample}
                    </pre>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
                    <div className="rounded-xl p-3 border border-amber-500/30 bg-amber-500/8 space-y-1">
                      <div className="font-extrabold text-[11px] uppercase tracking-wider text-amber-700 dark:text-amber-400">
                        Key Trap
                      </div>
                      <p className="text-primary leading-relaxed">
                        {renderCleanText(selectedPlaybook.keyTrap)}
                      </p>
                    </div>
                    <div
                      className="rounded-xl p-3 border space-y-1"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <div className="font-extrabold text-[11px] uppercase tracking-wider" style={{ color: 'var(--accent-ink)' }}>
                        When to Pick It
                      </div>
                      <p className="text-primary leading-relaxed">
                        {renderCleanText(selectedPlaybook.whenToPick)}
                      </p>
                    </div>
                  </div>

                  {/* Bridge to Today's Practice */}
                  {bridgeTarget && (
                    <div
                      className="pt-3 border-t flex flex-wrap items-center justify-between gap-3"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <div className="min-w-0 flex-1 text-xs">
                        <span className="font-extrabold uppercase tracking-wider text-muted mr-2">
                          Bridge to Today’s Practice:
                        </span>
                        <span className="font-bold text-primary">
                          {bridgeTarget.slot.slotLabel} — {bridgeTarget.question.title}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenQuestion(bridgeTarget.question)}
                        className="btn-submit-primary px-3.5 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <span>Open Practice</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* Section 5: Common Production Traps & Edge Cases */}
          <section id="sec-traps" className="scroll-mt-28 space-y-5">
            <div className="flex items-center gap-2.5">
              <span
                className="font-mono text-xs font-extrabold px-2 py-0.5 rounded-md"
                style={{ backgroundColor: 'var(--accent-soft-bg)', color: 'var(--accent-ink)' }}
              >
                05
              </span>
              <h2 className="font-display text-xl font-extrabold text-primary">
                Common Production Traps &amp; Edge Cases
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {guide.traps.map((trap) => (
                <div key={trap.title} className="clay-card p-5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 font-display font-extrabold text-sm text-primary">
                      <AlertTriangle
                        className={`w-4 h-4 shrink-0 ${
                          trap.severity === 'Critical'
                            ? 'text-rose-500'
                            : trap.severity === 'High'
                            ? 'text-amber-500'
                            : 'text-sky-500'
                        }`}
                      />
                      <span>{trap.title}</span>
                    </div>
                    <span className="clay-pill px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider shrink-0">
                      {trap.severity}
                    </span>
                  </div>
                  <div className="space-y-1.5 text-[13px] leading-relaxed">
                    <p><strong className="text-primary">Symptom:</strong> <span className="text-muted">{trap.symptom}</span></p>
                    <p><strong className="text-primary">Root cause:</strong> <span className="text-muted">{trap.rootCause}</span></p>
                    <p>
                      <strong style={{ color: 'var(--accent-ink)' }}>Fix: </strong>
                      <span className="text-primary">{trap.fix}</span>
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Section 6: Interview Questions & Full Model Answers */}
          <section id="sec-qas" className="scroll-mt-28 space-y-5">
            <div className="flex items-center gap-2.5">
              <span
                className="font-mono text-xs font-extrabold px-2 py-0.5 rounded-md"
                style={{ backgroundColor: 'var(--accent-soft-bg)', color: 'var(--accent-ink)' }}
              >
                06
              </span>
              <h2 className="font-display text-xl font-extrabold text-primary">
                Interview Questions &amp; Full Model Answers ({guide.interviewQas.length})
              </h2>
            </div>

            <div className="space-y-3">
              {guide.interviewQas.map((qa, idx) => {
                const isOpen = Boolean(openQaIndices[idx]);
                return (
                  <div key={idx} className="clay-card overflow-hidden">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenQaIndices((prev) => ({ ...prev, [idx]: !prev[idx] }))
                      }
                      className="w-full px-5 py-4 flex items-start justify-between gap-3 text-left cursor-pointer hover:opacity-90"
                    >
                      <div className="space-y-1">
                        <div className="text-[11px] font-bold text-muted uppercase tracking-wider">
                          Q{idx + 1} · {qa.signal}
                        </div>
                        <div className="font-display font-extrabold text-[15px] text-primary leading-snug">
                          {qa.question}
                        </div>
                      </div>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-muted shrink-0 mt-1" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-muted shrink-0 mt-1" />
                      )}
                    </button>
                    {isOpen && (
                      <div
                        className="px-5 pb-5 pt-3 border-t text-[14.5px] leading-[1.72] text-primary"
                        style={{
                          borderColor: 'var(--border-hairline)',
                          backgroundColor: 'var(--bg-surface-muted)',
                        }}
                      >
                        <div className="text-[10.5px] font-extrabold uppercase tracking-wider mb-1.5" style={{ color: 'var(--accent-ink)' }}>
                          Spoken Tier-1 Model Answer
                        </div>
                        <p>{renderCleanText(qa.modelAnswer)}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Section 7: Follow-Up Probes & Trap Answers */}
          <section id="sec-followups" className="scroll-mt-28 space-y-5">
            <div className="flex items-center gap-2.5">
              <span
                className="font-mono text-xs font-extrabold px-2 py-0.5 rounded-md"
                style={{ backgroundColor: 'var(--accent-soft-bg)', color: 'var(--accent-ink)' }}
              >
                07
              </span>
              <h2 className="font-display text-xl font-extrabold text-primary">
                Follow-Up Probes &amp; Trap Answers
              </h2>
            </div>

            <div className="space-y-4">
              {guide.followUps.map((group) => (
                <div key={group.topic} className="clay-card p-5 space-y-4">
                  <div className="font-display font-extrabold text-sm flex items-center gap-2" style={{ color: 'var(--accent-ink)' }}>
                    <MessageSquareText className="w-4 h-4" />
                    <span>{group.topic}</span>
                  </div>
                  <div className="space-y-3">
                    {group.probes.map((p, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border p-4 space-y-2 text-[13.5px]"
                        style={{
                          backgroundColor: 'var(--bg-surface-muted)',
                          borderColor: 'var(--border-hairline)',
                        }}
                      >
                        <div className="font-bold text-primary">“{p.probe}”</div>
                        <div className="text-[12.5px] text-rose-700 dark:text-rose-400">
                          <strong>Trap to avoid:</strong> {p.trapToAvoid}
                        </div>
                        <p className="text-primary leading-relaxed">
                          <strong>Strong trade-off answer:</strong> {renderCleanText(p.answer)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Section 8: Quick Self-Check & Cheat Sheet */}
          <section id="sec-cheatsheet" className="scroll-mt-28 space-y-5">
            <div className="flex items-center gap-2.5">
              <span
                className="font-mono text-xs font-extrabold px-2 py-0.5 rounded-md"
                style={{ backgroundColor: 'var(--accent-soft-bg)', color: 'var(--accent-ink)' }}
              >
                08
              </span>
              <h2 className="font-display text-xl font-extrabold text-primary">
                Quick Self-Check &amp; Cheat Sheet
              </h2>
            </div>

            <div className="clay-card p-6 space-y-5">
              <div className="space-y-2.5">
                <div className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--accent-ink)' }}>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>60-Second Explain-Out-Loud Drill</span>
                </div>
                <ul className="space-y-2 text-[14px]">
                  {guide.cheatSheet.explainOutLoud.map((line, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span
                        className="font-mono text-[10.5px] font-extrabold px-1.5 py-0.5 rounded shrink-0 mt-0.5"
                        style={{
                          backgroundColor: 'var(--accent-soft-bg)',
                          color: 'var(--accent-ink)',
                        }}
                      >
                        {i + 1}
                      </span>
                      <span>{renderCleanText(line)}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="overflow-x-auto rounded-xl border" style={{ borderColor: 'var(--border-hairline)' }}>
                <table className="w-full text-left text-[13px]">
                  <thead style={{ backgroundColor: 'var(--bg-surface-muted)' }}>
                    <tr>
                      <th className="px-4 py-2.5 font-extrabold text-emerald-700 dark:text-emerald-400">
                        ✓ Do This
                      </th>
                      <th className="px-4 py-2.5 font-extrabold text-rose-700 dark:text-rose-400 border-l" style={{ borderColor: 'var(--border-hairline)' }}>
                        ✗ Avoid This
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {guide.cheatSheet.doDont.map((row, idx) => (
                      <tr key={idx} className="border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                        <td className="px-4 py-2.5 text-primary align-top">{row.doItem}</td>
                        <td className="px-4 py-2.5 text-muted align-top border-l" style={{ borderColor: 'var(--border-hairline)' }}>
                          {row.dontItem}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* Bottom Action Bar: Mark Concept Read ✓ & Start SQL #1 → */}
          <div
            className="clay-card p-5 flex flex-wrap items-center justify-between gap-4"
            style={{
              borderColor: 'var(--accent-soft-border)',
              backgroundColor: 'var(--accent-soft-bg)',
            }}
          >
            <div className="space-y-0.5">
              <div className="text-[11px] font-extrabold uppercase tracking-wider" style={{ color: 'var(--accent-ink)' }}>
                Stage 1 Complete?
              </div>
              <div className="font-display font-extrabold text-sm sm:text-base text-primary">
                {sql1Question
                  ? `Next up: SQL #1 (Easy) — ${sql1Question.title}`
                  : `Mark Day ${String(guide.dayNumber).padStart(2, '0')} Concept Read`}
              </div>
            </div>
            <button
              type="button"
              onClick={onMarkReadAndStartSql}
              className="btn-submit-primary px-5 py-2.5 rounded-xl text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Mark Concept Read &amp; Start SQL #1 →</span>
            </button>
          </div>
        </article>

        {/* Collapsible Notes & Highlights Side Drawer */}
        {notesOpen && (
          <aside
            className="fixed lg:sticky top-0 lg:top-28 right-0 z-40 w-[300px] max-w-[90vw] h-full lg:h-auto lg:max-h-[calc(100dvh-130px)] clay-card p-4 flex flex-col gap-4 overflow-y-auto shrink-0 shadow-xl lg:shadow-none"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--border-hairline)' }}>
              <div className="font-display font-extrabold text-sm text-primary inline-flex items-center gap-1.5">
                <NotebookPen className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                <span>Day {String(guide.dayNumber).padStart(2, '0')} Notes</span>
              </div>
              <button
                type="button"
                onClick={() => setNotesOpen(false)}
                aria-label="Close notes drawer"
                className="clay-pill p-1 text-muted hover:text-primary cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-muted">
                Personal Summary (Auto-saved locally)
              </label>
              <textarea
                value={noteDraft}
                onChange={(e) => {
                  setNoteDraft(e.target.value);
                  onSaveNote(e.target.value);
                }}
                rows={6}
                placeholder="Jot key takeaways, analogies, or questions to ask out loud..."
                className="w-full rounded-xl p-3 text-xs leading-relaxed border resize-y focus:outline-none"
                style={{
                  backgroundColor: 'var(--bg-surface-muted)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted inline-flex items-center gap-1">
                  <Highlighter className="w-3 h-3" />
                  <span>Highlights ({savedHighlights.length})</span>
                </span>
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={highlightDraft}
                  onChange={(e) => setHighlightDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      captureSelectedHighlight();
                    }
                  }}
                  placeholder="Select text or type highlight..."
                  className="flex-1 min-w-0 rounded-lg px-2.5 py-1.5 text-xs border focus:outline-none"
                  style={{
                    backgroundColor: 'var(--bg-surface-muted)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                />
                <button
                  type="button"
                  onClick={captureSelectedHighlight}
                  className="btn-submit-primary px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer shrink-0"
                >
                  Save
                </button>
              </div>
              {savedHighlights.length === 0 ? (
                <p className="text-[11.5px] text-muted leading-relaxed">
                  Select any sentence in the reader and click Save to pin a highlight locally.
                </p>
              ) : (
                <div className="space-y-2">
                  {savedHighlights.map((h, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg p-2.5 border text-[11.5px] leading-relaxed flex items-start justify-between gap-2"
                      style={{
                        backgroundColor: 'var(--accent-soft-bg)',
                        borderColor: 'var(--accent-soft-border)',
                      }}
                    >
                      <span className="text-primary">{h}</span>
                      <button
                        type="button"
                        onClick={() => onDeleteHighlight(idx)}
                        aria-label="Remove highlight"
                        className="text-muted hover:text-rose-500 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
