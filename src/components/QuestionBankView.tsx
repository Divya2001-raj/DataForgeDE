import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { TRACKS } from '../data/tracks';
import { ALL_COMPANIES, ALL_CONCEPT_NAMES, ALL_QUESTIONS, QUESTIONS_BY_TRACK } from '../data/questions';
import {
  CANONICAL_DSA_PATTERNS,
  CarlStory,
  Difficulty,
  DsaPattern,
  Question,
  QuestionBankFilterState,
  StudyConfidenceTag,
  TrackId,
  UserProgressState,
} from '../types/platform';
import { DSA_PATTERN_GUIDES } from '../data/dsaPatterns';
import { sanitizeAiErrorMessage } from '../utils/storage';
import { generateDsaProblem } from '../services/geminiAiService';
import {
  createDefaultBankFilters,
  filterQuestionItemsForBank,
  QUESTION_BANK_PAGE_SIZE,
} from '../utils/questionBankFilter';
import { getSubClusterStats } from '../utils/questionSubClusters';
import { CarlStoryBank } from './CarlStoryBank';
import { findQuestContextByLevelId } from '../data/questBriefings';
import { QuestStudyBriefingView } from './QuestStudyBriefingView';
import { getTrackStudyGuide } from '../data/trackStudyGuides';
import { StudyGuidePanel } from './StudyGuidePanel';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Loader2,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';

interface QuestionBankViewProps {
  selectedTrackId: TrackId;
  onSelectTrack: (trackId: TrackId) => void;
  filters: QuestionBankFilterState;
  onChangeFilters: (updater: (prev: QuestionBankFilterState) => QuestionBankFilterState) => void;
  onOpenQuestion: (question: Question) => void;
  onOpenConcept: (conceptName: string) => void;
  onOpenPattern: (pattern: DsaPattern) => void;
  progress: UserProgressState;
  onSaveCarlStory: (story: CarlStory) => void;
  onDeleteCarlStory: (storyId: string) => void;
  onAddGeneratedDsaQuestion: (question: Question) => void;
  behavioralStoryBankTrigger?: number;
  onMarkBriefingRead?: (levelId: string, read: boolean) => void;
  onMarkTrackGuideRead?: (trackId: TrackId, read?: boolean) => void;
  savedScrollY?: number;
  shouldRestoreScroll?: boolean;
  onDidRestoreScroll?: () => void;
  lastOpenedQuestionId?: string | null;
}

function buildPageWindow(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: Array<number | 'ellipsis'> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push('ellipsis');
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < total - 1) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

export const QuestionBankView: React.FC<QuestionBankViewProps> = ({
  selectedTrackId,
  onSelectTrack,
  filters,
  onChangeFilters,
  onOpenQuestion,
  onOpenConcept,
  onOpenPattern,
  progress,
  onSaveCarlStory,
  onDeleteCarlStory,
  onAddGeneratedDsaQuestion,
  behavioralStoryBankTrigger = 0,
  onMarkBriefingRead,
  onMarkTrackGuideRead,
  savedScrollY = 0,
  shouldRestoreScroll = false,
  onDidRestoreScroll,
  lastOpenedQuestionId = null,
}) => {
  const [showCompanyFilters, setShowCompanyFilters] = useState(false);
  const [showPatternFilters, setShowPatternFilters] = useState(false);
  const [behavioralSubTab, setBehavioralSubTab] = useState<'questions' | 'storybank'>('questions');
  const [carlBriefingView, setCarlBriefingView] = useState<'stories' | 'briefing'>('stories');
  const [trackGuideOpenMap, setTrackGuideOpenMap] = useState<Record<string, boolean>>({});
  const [pageJumpInput, setPageJumpInput] = useState('');
  const [questionJumpInput, setQuestionJumpInput] = useState('');
  const [highlightedQuestionId, setHighlightedQuestionId] = useState<string | null>(
    lastOpenedQuestionId
  );

  const trackGuideSectionRef = useRef<HTMLDivElement | null>(null);
  const listTopRef = useRef<HTMLDivElement | null>(null);

  // On-demand gemini-2.5-flash DSA generator state
  const [genPattern, setGenPattern] = useState<'AUTO' | DsaPattern>('AUTO');
  const [genDifficulty, setGenDifficulty] = useState<Difficulty>('Medium');
  const [generatingDsa, setGeneratingDsa] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  useEffect(() => {
    if (behavioralStoryBankTrigger > 0) {
      setBehavioralSubTab('storybank');
      setCarlBriefingView('stories');
    }
  }, [behavioralStoryBankTrigger]);

  // Restore exact scroll position when returning via Back button
  useEffect(() => {
    if (shouldRestoreScroll) {
      let timerId: number | undefined;
      const raf = window.requestAnimationFrame(() => {
        window.scrollTo({ top: savedScrollY, behavior: 'auto' });
        timerId = window.setTimeout(() => {
          window.scrollTo({ top: savedScrollY, behavior: 'auto' });
          onDidRestoreScroll?.();
        }, 40);
      });
      return () => {
        window.cancelAnimationFrame(raf);
        if (timerId !== undefined) window.clearTimeout(timerId);
      };
    }
    return undefined;
  }, [shouldRestoreScroll, savedScrollY, onDidRestoreScroll]);

  useEffect(() => {
    if (lastOpenedQuestionId) {
      setHighlightedQuestionId(lastOpenedQuestionId);
    }
  }, [lastOpenedQuestionId]);

  const solvedSet = useMemo(() => new Set(progress.solvedQuestionIds), [progress.solvedQuestionIds]);
  const activeTrack = TRACKS.find((t) => t.id === selectedTrackId) || TRACKS[0];
  const isDsaPatternTrack = selectedTrackId === 'dsa' || selectedTrackId === 'leetneet';

  const coreTracks = useMemo(() => TRACKS.filter((t) => t.sectionGroup !== 'curated'), []);
  const curatedTracks = useMemo(() => TRACKS.filter((t) => t.sectionGroup === 'curated'), []);

  const trackQuestions = useMemo(() => {
    const base = QUESTIONS_BY_TRACK[selectedTrackId] || [];
    if (selectedTrackId === 'dsa') {
      const generated = progress.generatedDsaQuestions || [];
      return [...generated, ...base];
    }
    return base;
  }, [selectedTrackId, progress.generatedDsaQuestions]);

  const dsaPatternStats = useMemo(() => {
    if (!isDsaPatternTrack) return [];
    return CANONICAL_DSA_PATTERNS.map((pattern) => {
      const matching = trackQuestions.filter((q) => q.dsaPattern === pattern);
      const solved = matching.filter((q) => solvedSet.has(q.id)).length;
      return {
        pattern,
        shortLabel: DSA_PATTERN_GUIDES[pattern]?.shortLabel || pattern,
        total: matching.length,
        solved,
      };
    }).filter((st) => selectedTrackId === 'dsa' || st.total > 0);
  }, [isDsaPatternTrack, selectedTrackId, trackQuestions, solvedSet]);

  const subClusterStats = useMemo(
    () => getSubClusterStats(trackQuestions, selectedTrackId),
    [trackQuestions, selectedTrackId]
  );

  const filteredItems = useMemo(
    () => filterQuestionItemsForBank(trackQuestions, selectedTrackId, filters, progress),
    [trackQuestions, selectedTrackId, filters, progress]
  );

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / QUESTION_BANK_PAGE_SIZE));
  const safePage = Math.min(Math.max(1, filters.page), totalPages);
  const startOffset = (safePage - 1) * QUESTION_BANK_PAGE_SIZE;
  const pagedItems = filteredItems.slice(
    startOffset,
    startOffset + QUESTION_BANK_PAGE_SIZE
  );
  const showingFrom = filteredItems.length === 0 ? 0 : startOffset + 1;
  const showingTo = Math.min(startOffset + pagedItems.length, filteredItems.length);

  const setPage = (nextPage: number | ((prev: number) => number)) => {
    onChangeFilters((prev) => {
      const current = Math.min(Math.max(1, prev.page), totalPages);
      const resolved = typeof nextPage === 'function' ? nextPage(current) : nextPage;
      const clamped = Math.min(Math.max(1, resolved), totalPages);
      return { ...prev, page: clamped };
    });
  };

  const handleGenerateDsaProblem = async () => {
    if (generatingDsa) return;
    setGeneratingDsa(true);
    setGenError(null);
    try {
      const data = await generateDsaProblem({
        targetPattern: genPattern,
        difficulty: genDifficulty,
      });
      if (data.question) {
        onAddGeneratedDsaQuestion(data.question);
        onChangeFilters((prev) => ({
          ...prev,
          selectedPattern: data.question.dsaPattern || 'ALL',
          page: 1,
        }));
      }
    } catch (err: unknown) {
      setGenError(sanitizeAiErrorMessage(err, 'Unable to generate DSA problem.'));
    } finally {
      setGeneratingDsa(false);
    }
  };

  const toggleDiff = (d: Difficulty) => {
    onChangeFilters((prev) => ({
      ...prev,
      page: 1,
      selectedDiffs: prev.selectedDiffs.includes(d)
        ? prev.selectedDiffs.filter((x) => x !== d)
        : [...prev.selectedDiffs, d],
    }));
  };

  const toggleCompany = (c: string) => {
    onChangeFilters((prev) => ({
      ...prev,
      page: 1,
      selectedCompanies: prev.selectedCompanies.includes(c)
        ? prev.selectedCompanies.filter((x) => x !== c)
        : [...prev.selectedCompanies, c],
    }));
  };

  const handlePageJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseInt(pageJumpInput.trim(), 10);
    if (!Number.isFinite(num)) return;
    const clamped = Math.min(Math.max(1, num), totalPages);
    setPage(clamped);
    setPageJumpInput('');
    listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const handleQuestionJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = questionJumpInput.trim();
    if (!trimmed) return;

    const lcMatch = trimmed.match(/^lc[\s#-]*(\d+)$/i);
    const numMatch = trimmed.match(/^#?(\d+)$/);
    const num = lcMatch
      ? parseInt(lcMatch[1], 10)
      : numMatch
      ? parseInt(numMatch[1], 10)
      : NaN;
    if (!Number.isFinite(num)) return;

    const jumpToEntry = (idx: number, targetQId: string, resetFilters: boolean) => {
      const targetPage = Math.floor(idx / QUESTION_BANK_PAGE_SIZE) + 1;
      if (resetFilters) {
        onChangeFilters(() => ({
          ...createDefaultBankFilters(),
          page: targetPage,
        }));
      } else {
        setPage(targetPage);
      }
      setHighlightedQuestionId(targetQId);
      setQuestionJumpInput('');
      window.setTimeout(() => {
        const el = document.querySelector(`[data-question-id="${targetQId}"]`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 80);
    };

    if (lcMatch) {
      // Explicit LeetCode problem number lookup
      const inFiltered = filteredItems.findIndex(
        (item) => item.question.leetcodeNumber === num
      );
      if (inFiltered !== -1) {
        jumpToEntry(inFiltered, filteredItems[inFiltered].question.id, false);
        return;
      }
      const allOrdered = filterQuestionItemsForBank(
        trackQuestions,
        selectedTrackId,
        createDefaultBankFilters(),
        progress
      );
      const inAll = allOrdered.findIndex((item) => item.question.leetcodeNumber === num);
      if (inAll !== -1) {
        jumpToEntry(inAll, allOrdered[inAll].question.id, true);
      }
      return;
    }

    // Plain numeric input: jump by sequential 1-based listIndex first, fallback to LC#/number
    const byListIdx = filteredItems.findIndex((item) => item.listIndex === num);
    if (byListIdx !== -1) {
      jumpToEntry(byListIdx, filteredItems[byListIdx].question.id, false);
      return;
    }
    const byFallbackInFiltered = filteredItems.findIndex(
      (item) => item.question.leetcodeNumber === num || item.question.number === num
    );
    if (byFallbackInFiltered !== -1) {
      jumpToEntry(byFallbackInFiltered, filteredItems[byFallbackInFiltered].question.id, false);
      return;
    }

    const allOrdered = filterQuestionItemsForBank(
      trackQuestions,
      selectedTrackId,
      createDefaultBankFilters(),
      progress
    );
    const inAll = allOrdered.findIndex(
      (item) =>
        item.listIndex === num ||
        item.question.leetcodeNumber === num ||
        item.question.number === num
    );
    if (inAll !== -1) {
      jumpToEntry(inAll, allOrdered[inAll].question.id, true);
    }
  };

  const handleOpenTrackGuide = () => {
    setTrackGuideOpenMap((prev) => ({ ...prev, [selectedTrackId]: true }));
    window.setTimeout(() => {
      trackGuideSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  const trackSolvedCount = trackQuestions.filter((q) => solvedSet.has(q.id)).length;
  const pageWindow = buildPageWindow(safePage, totalPages);

  const renderPaginationBar = (position: 'top' | 'bottom') => (
    <div
      className={`px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs tabular-nums bg-canvas/50 ${
        position === 'top' ? 'border-b border-subtle' : 'border-t border-subtle'
      }`}
    >
      <div className="flex items-center gap-2 text-muted">
        <span>
          Showing <strong className="text-primary">{showingFrom}–{showingTo}</strong> of{' '}
          <strong className="text-primary">{filteredItems.length}</strong> matching
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Page <strong className="text-accent">{safePage}</strong> / {totalPages}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {/* Previous / Numbered Pages / Next */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="btn-tactile px-2.5 py-1 rounded-lg border border-subtle bg-card disabled:opacity-40 flex items-center gap-1 hover:border-accent text-primary font-medium whitespace-nowrap shrink-0"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Previous</span>
          </button>

          <div className="hidden sm:flex items-center gap-1">
            {pageWindow.map((entry, idx) =>
              entry === 'ellipsis' ? (
                <span key={`ell-${position}-${idx}`} className="px-1.5 text-muted font-mono">
                  …
                </span>
              ) : (
                <button
                  key={`pg-${position}-${entry}`}
                  type="button"
                  onClick={() => setPage(entry)}
                  aria-current={entry === safePage ? 'page' : undefined}
                  className={`min-w-7 h-7 px-1.5 rounded-md font-mono text-xs transition-colors ${
                    entry === safePage
                      ? 'bg-accent text-accent-contrast font-bold'
                      : 'border border-subtle bg-card text-muted hover:text-primary hover:border-accent'
                  }`}
                >
                  {entry}
                </button>
              )
            )}
          </div>

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="btn-tactile px-2.5 py-1 rounded-lg border border-subtle bg-card disabled:opacity-40 flex items-center gap-1 hover:border-accent text-primary font-medium whitespace-nowrap shrink-0"
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Direct Page Jump */}
        <form onSubmit={handlePageJumpSubmit} className="flex items-center gap-1">
          <label htmlFor={`page-jump-${position}`} className="sr-only">
            Jump to page
          </label>
          <input
            id={`page-jump-${position}`}
            type="number"
            min={1}
            max={totalPages}
            value={pageJumpInput}
            onChange={(e) => setPageJumpInput(e.target.value)}
            placeholder={`Pg 1–${totalPages}`}
            className="w-20 px-2 py-1 text-[11px] font-mono rounded-md border border-subtle bg-card text-primary focus:outline-none focus:border-accent"
          />
          <button
            type="submit"
            className="btn-tactile px-2 py-1 rounded-md border border-subtle bg-card hover:border-accent text-[11px] font-semibold text-primary whitespace-nowrap"
          >
            Go
          </button>
        </form>

        {/* Direct Question # Jump */}
        <form onSubmit={handleQuestionJumpSubmit} className="flex items-center gap-1">
          <label htmlFor={`q-jump-${position}`} className="sr-only">
            Jump to question number
          </label>
          <input
            id={`q-jump-${position}`}
            type="text"
            value={questionJumpInput}
            onChange={(e) => setQuestionJumpInput(e.target.value)}
            placeholder="List # or LC#"
            title="Enter sequential List # (e.g. 12) or LC # (e.g. lc176)"
            className="w-28 px-2 py-1 text-[11px] font-mono rounded-md border border-subtle bg-card text-primary focus:outline-none focus:border-accent"
          />
          <button
            type="submit"
            className="btn-tactile px-2 py-1 rounded-md border border-accent/40 bg-accent/10 hover:bg-accent/20 text-[11px] font-semibold text-accent whitespace-nowrap"
          >
            Find #
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left Rail: Dedicated Curated Sets + 15 Tier-1 DE Tracks */}
      <aside className="lg:col-span-3 rounded-xl border border-subtle bg-card p-3 space-y-2.5">
        <div className="px-2.5 pt-1 flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-accent">
            🎯 Dedicated SQL &amp; DSA Sets ({curatedTracks.length})
          </span>
        </div>
        <div className="space-y-0.5 pb-2 border-b border-subtle">
          {curatedTracks.map((t) => {
            const qs = QUESTIONS_BY_TRACK[t.id];
            const solved = qs.filter((q) => solvedSet.has(q.id)).length;
            const active = t.id === selectedTrackId;
            return (
              <button
                key={t.id}
                onClick={() => onSelectTrack(t.id)}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-all flex items-center justify-between gap-2 ${
                  active
                    ? 'bg-accent/15 text-primary border border-accent/50 font-semibold shadow-sm'
                    : 'text-primary/85 hover:bg-subtle/40 border border-transparent'
                }`}
              >
                <span className="truncate">
                  {t.emoji} {t.shortName}
                </span>
                <span className="font-mono text-[11px] text-accent tabular-nums shrink-0">
                  {solved}/{qs.length}
                </span>
              </button>
            );
          })}
        </div>

        <div className="px-2.5 pt-1 flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
            📚 {coreTracks.length} Tier-1 DE Tracks ({ALL_QUESTIONS.length.toLocaleString()} Total)
          </span>
        </div>
        <div className="space-y-0.5 max-h-[calc(100vh-340px)] overflow-y-auto pr-1">
          {coreTracks.map((t) => {
            const qs = QUESTIONS_BY_TRACK[t.id];
            const solved = qs.filter((q) => solvedSet.has(q.id)).length;
            const active = t.id === selectedTrackId;
            return (
              <button
                key={t.id}
                onClick={() => onSelectTrack(t.id)}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-all flex items-center justify-between gap-2 ${
                  active
                    ? 'bg-accent/15 text-primary border border-accent/50 font-semibold shadow-sm'
                    : 'text-muted hover:bg-subtle/40 border border-transparent'
                }`}
              >
                <span className="truncate">
                  {t.emoji} {t.order}. {t.shortName}
                </span>
                <span className="font-mono text-[11px] text-accent tabular-nums shrink-0">
                  {t.id === 'dsa'
                    ? `${trackQuestions.filter((q) => solvedSet.has(q.id)).length}/${
                        QUESTIONS_BY_TRACK.dsa.length + (progress.generatedDsaQuestions?.length || 0)
                      }`
                    : `${solved}/${qs.length}`}
                </span>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Main Column */}
      <div className="lg:col-span-9 space-y-3.5">
        {/* Compact Track Header + Full-Dataset Search/Filter Bar */}
        <div className="rounded-xl border border-subtle bg-card p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-medium text-accent">
                {activeTrack.sectionGroup === 'curated'
                  ? `Curated Interview Set · 🎯 Loop Alignment: ${activeTrack.googleRoundMapping}`
                  : `Track ${activeTrack.order} of ${coreTracks.length} · 🎯 Google Loop: ${activeTrack.googleRoundMapping}`}
              </div>
              <h1 className="text-lg sm:text-xl font-bold text-primary mt-0.5">
                {activeTrack.emoji} {activeTrack.name}
              </h1>
              <p className="text-xs text-muted mt-0.5">{activeTrack.description}</p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={handleOpenTrackGuide}
                className="btn-tactile px-3 py-1.5 rounded-lg border border-subtle bg-canvas hover:border-accent text-xs font-semibold text-primary flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <BookOpen className="w-3.5 h-3.5 text-accent" />
                <span>📖 Track Study Guide</span>
              </button>
              <div className="text-right tabular-nums">
                <div className="text-xl sm:text-2xl font-bold font-mono text-accent">
                  {trackSolvedCount}/{trackQuestions.length}
                </div>
                <div className="text-[11px] text-muted">Solved in Track</div>
              </div>
            </div>
          </div>

          {selectedTrackId === 'behavioral' && (
            <div className="mt-3 pt-3 border-t border-subtle flex flex-wrap items-center gap-2">
              <button
                onClick={() => setBehavioralSubTab('questions')}
                className={`btn-tactile px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  behavioralSubTab === 'questions'
                    ? 'bg-accent text-accent-contrast'
                    : 'border border-subtle bg-canvas text-muted hover:border-accent hover:text-primary'
                }`}
              >
                📚 Behavioral Questions ({trackQuestions.length})
              </button>
              <button
                onClick={() => setBehavioralSubTab('storybank')}
                className={`btn-tactile px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  behavioralSubTab === 'storybank'
                    ? 'bg-accent text-accent-contrast'
                    : 'border border-subtle bg-canvas text-muted hover:border-accent hover:text-primary'
                }`}
              >
                🧭 My CARL Story Bank ({(progress.carlStories || []).length})
              </button>
            </div>
          )}

          {!(selectedTrackId === 'behavioral' && behavioralSubTab === 'storybank') && (
            <div className="mt-3 pt-3 border-t border-subtle space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={filters.searchQuery}
                    onChange={(e) => {
                      const val = e.target.value;
                      onChangeFilters((prev) => ({ ...prev, searchQuery: val, page: 1 }));
                    }}
                    placeholder="Search # / LC#, title, alternate names, tags, companies..."
                    className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-subtle bg-canvas text-primary focus:outline-none focus:border-accent"
                  />
                </div>

                <div className="flex items-center gap-1 p-0.5 rounded-lg border border-subtle bg-canvas">
                  {(['Easy', 'Medium', 'Hard'] as const).map((d) => {
                    const active = filters.selectedDiffs.includes(d);
                    return (
                      <button
                        key={d}
                        onClick={() => toggleDiff(d)}
                        className={`px-2 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                          active
                            ? d === 'Easy'
                              ? 'badge-easy'
                              : d === 'Medium'
                              ? 'badge-medium'
                              : 'badge-hard'
                            : 'text-muted hover:text-primary border border-transparent'
                        }`}
                      >
                        {d === 'Easy' ? '🟢' : d === 'Medium' ? '🟡' : '🔴'} {d}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1 p-0.5 rounded-lg border border-subtle bg-canvas">
                  {(['all', 'unsolved', 'solved'] as const).map((st) => (
                    <button
                      key={st}
                      onClick={() =>
                        onChangeFilters((prev) => ({ ...prev, statusFilter: st, page: 1 }))
                      }
                      className={`px-2 py-1 rounded text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                        filters.statusFilter === st
                          ? 'bg-accent text-accent-contrast'
                          : 'text-muted hover:text-primary'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>

                <select
                  value={filters.selectedSubCluster}
                  onChange={(e) => {
                    const val = e.target.value;
                    onChangeFilters((prev) => ({ ...prev, selectedSubCluster: val, page: 1 }));
                  }}
                  aria-label="Filter or Jump by Sub-Topic"
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-subtle bg-canvas text-primary focus:outline-none focus:border-accent max-w-[220px]"
                >
                  <option value="ALL">All Sub-Topics ({trackQuestions.length})</option>
                  {subClusterStats.map((st) => (
                    <option key={st.label} value={st.label}>
                      {st.label} ({st.count})
                    </option>
                  ))}
                </select>

                <select
                  value={filters.selectedConcept}
                  onChange={(e) => {
                    const val = e.target.value;
                    onChangeFilters((prev) => ({ ...prev, selectedConcept: val, page: 1 }));
                  }}
                  aria-label="Filter by Concept"
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-subtle bg-canvas text-primary focus:outline-none focus:border-accent max-w-[180px]"
                >
                  <option value="ALL">🧩 All Concepts</option>
                  {ALL_CONCEPT_NAMES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>

                <select
                  value={filters.confidenceFilter}
                  onChange={(e) => {
                    const val = e.target.value as 'ALL' | StudyConfidenceTag;
                    onChangeFilters((prev) => ({ ...prev, confidenceFilter: val, page: 1 }));
                  }}
                  aria-label="Filter by Study Confidence"
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-subtle bg-canvas text-primary focus:outline-none focus:border-accent max-w-[160px]"
                >
                  <option value="ALL">All Confidence Tags</option>
                  <option value="Confident">Confident</option>
                  <option value="Edge-Case Trap">Edge-Case Trap</option>
                  <option value="Needs Revisit">Needs Revisit</option>
                </select>

                {isDsaPatternTrack && (
                  <button
                    type="button"
                    onClick={() => setShowPatternFilters((v) => !v)}
                    className={`btn-tactile px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors flex items-center gap-1 whitespace-nowrap ${
                      filters.selectedPattern !== 'ALL' || showPatternFilters
                        ? 'border-accent text-accent bg-accent/10'
                        : 'border-subtle bg-canvas text-muted hover:text-primary'
                    }`}
                  >
                    <span>
                      🧩 {filters.selectedPattern === 'ALL' ? 'Patterns' : filters.selectedPattern}
                    </span>
                    {showPatternFilters ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}

                <button
                  onClick={() => setShowCompanyFilters((v) => !v)}
                  className={`btn-tactile px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                    filters.selectedCompanies.length > 0 || showCompanyFilters
                      ? 'border-accent text-accent bg-accent/10'
                      : 'border-subtle bg-canvas text-muted hover:text-primary'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  Companies{' '}
                  {filters.selectedCompanies.length > 0
                    ? `(${filters.selectedCompanies.length})`
                    : ''}
                </button>
              </div>

              {/* Compact Collapsible DSA Pattern Strip (keeps question rows high up on the page) */}
              {isDsaPatternTrack && showPatternFilters && (
                <div className="pt-2 border-t border-subtle/70 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-primary">
                      🧩{' '}
                      {selectedTrackId === 'leetneet'
                        ? 'LeetNeet Pattern Filter'
                        : 'DSA Pattern Filter'}
                    </span>

                    {selectedTrackId === 'dsa' && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <select
                          value={genPattern}
                          onChange={(e) => setGenPattern(e.target.value as 'AUTO' | DsaPattern)}
                          aria-label="Target DSA Pattern for AI Generator"
                          className="px-2 py-1 text-xs rounded-lg border border-subtle bg-canvas text-primary focus:outline-none focus:border-accent max-w-[170px]"
                        >
                          <option value="AUTO">✨ Auto Pattern</option>
                          {CANONICAL_DSA_PATTERNS.map((pat) => (
                            <option key={pat} value={pat}>
                              {pat}
                            </option>
                          ))}
                        </select>
                        <select
                          value={genDifficulty}
                          onChange={(e) => setGenDifficulty(e.target.value as Difficulty)}
                          aria-label="Difficulty for AI Generator"
                          className="px-2 py-1 text-xs rounded-lg border border-subtle bg-canvas text-primary focus:outline-none focus:border-accent"
                        >
                          <option value="Easy">Easy</option>
                          <option value="Medium">Medium</option>
                          <option value="Hard">Hard</option>
                        </select>
                        <button
                          type="button"
                          disabled={generatingDsa}
                          onClick={handleGenerateDsaProblem}
                          className="btn-tactile px-2.5 py-1 rounded-lg bg-accent text-accent-contrast text-xs font-bold hover:bg-accent-hover disabled:opacity-60 flex items-center gap-1 whitespace-nowrap"
                        >
                          {generatingDsa ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="w-3.5 h-3.5" />
                          )}
                          {generatingDsa ? 'Generating...' : 'Generate DSA'}
                        </button>
                      </div>
                    )}
                  </div>

                  {genError && (
                    <div className="text-xs text-[#EF4444] bg-[#EF4444]/10 border border-[#EF4444]/30 rounded-lg px-3 py-2 flex items-center justify-between gap-2">
                      <span>{genError}</span>
                      <button
                        type="button"
                        disabled={generatingDsa}
                        onClick={handleGenerateDsaProblem}
                        className="btn-tactile px-2.5 py-1 rounded-md bg-accent text-accent-contrast text-[11px] font-bold hover:bg-accent-hover flex items-center gap-1 shrink-0"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Retry
                      </button>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onChangeFilters((prev) => ({ ...prev, selectedPattern: 'ALL', page: 1 }))
                      }
                      className={`btn-tactile px-2.5 py-1 rounded-md border text-[11px] font-semibold transition-colors ${
                        filters.selectedPattern === 'ALL'
                          ? 'bg-accent text-accent-contrast border-accent'
                          : 'bg-canvas border-subtle text-primary hover:border-accent'
                      }`}
                    >
                      All ({trackSolvedCount}/{trackQuestions.length})
                    </button>
                    {dsaPatternStats.map((st) => {
                      const active = filters.selectedPattern === st.pattern;
                      return (
                        <button
                          key={st.pattern}
                          type="button"
                          onClick={() =>
                            onChangeFilters((prev) => ({
                              ...prev,
                              selectedPattern: st.pattern,
                              page: 1,
                            }))
                          }
                          className={`btn-tactile px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors ${
                            active
                              ? 'bg-accent text-accent-contrast border-accent font-bold'
                              : 'bg-canvas border-subtle text-primary hover:border-accent'
                          }`}
                        >
                          {st.shortLabel} ({st.solved}/{st.total})
                        </button>
                      );
                    })}
                  </div>

                  {filters.selectedPattern !== 'ALL' && (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-muted">
                        Filtered by Pattern:{' '}
                        <strong className="text-accent">🧩 {filters.selectedPattern}</strong>
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenPattern(filters.selectedPattern as DsaPattern)}
                          className="btn-tactile px-2.5 py-1 rounded-lg bg-accent/15 text-accent border border-accent/40 font-semibold hover:bg-accent/25 flex items-center gap-1"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          Open {filters.selectedPattern} Masterclass
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onChangeFilters((prev) => ({
                              ...prev,
                              selectedPattern: 'ALL',
                              page: 1,
                            }))
                          }
                          className="text-muted hover:text-primary"
                        >
                          Clear Pattern
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {showCompanyFilters && (
                <div className="flex flex-wrap gap-1.5 pt-1 border-t border-subtle/70">
                  {ALL_COMPANIES.map((comp) => {
                    const active = filters.selectedCompanies.includes(comp);
                    return (
                      <button
                        key={comp}
                        onClick={() => toggleCompany(comp)}
                        className={`btn-tactile px-2.5 py-1 rounded-md text-xs border transition-colors ${
                          active
                            ? 'bg-accent text-accent-contrast border-accent font-semibold'
                            : 'border-subtle bg-canvas text-muted hover:border-accent hover:text-primary'
                        }`}
                      >
                        {comp}
                      </button>
                    );
                  })}
                  {filters.selectedCompanies.length > 0 && (
                    <button
                      onClick={() =>
                        onChangeFilters((prev) => ({ ...prev, selectedCompanies: [], page: 1 }))
                      }
                      className="px-2.5 py-1 text-xs text-[#EF4444] hover:underline"
                    >
                      Clear companies
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {selectedTrackId === 'behavioral' && behavioralSubTab === 'storybank' ? (
          (() => {
            const carlCtx = findQuestContextByLevelId('q7-l5');
            const isCarlRead = carlCtx
              ? (progress.readQuestBriefingIds || []).includes(carlCtx.level.id)
              : false;
            return (
              <div className="space-y-4">
                {carlCtx && (
                  <div className="rounded-xl border border-subtle bg-card px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-muted">
                      Quest 07 · Level 05 · CARL Consulting Story Bank
                    </span>
                    <div className="flex items-center p-0.5 rounded-lg border border-subtle bg-canvas text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => setCarlBriefingView('stories')}
                        className={`px-3 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 ${
                          carlBriefingView === 'stories'
                            ? 'bg-accent text-accent-contrast'
                            : 'text-muted hover:text-primary'
                        }`}
                      >
                        📝 CARL Story Bank
                      </button>
                      <button
                        type="button"
                        onClick={() => setCarlBriefingView('briefing')}
                        className={`px-3 py-1 rounded-md transition-colors flex items-center gap-1 whitespace-nowrap shrink-0 ${
                          carlBriefingView === 'briefing'
                            ? 'bg-accent text-accent-contrast'
                            : 'text-muted hover:text-primary'
                        }`}
                      >
                        <span>📖 Study Briefing</span>
                        {isCarlRead && carlBriefingView !== 'briefing' && (
                          <span className="text-[10px] text-[#10B981]">✓</span>
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {carlCtx && carlBriefingView === 'briefing' && (
                  <QuestStudyBriefingView
                    quest={carlCtx.quest}
                    level={carlCtx.level}
                    mode="workspace-tab"
                    isRead={isCarlRead}
                    onToggleRead={(read) => onMarkBriefingRead?.(carlCtx.level.id, read)}
                    onReturnToChallenge={() => setCarlBriefingView('stories')}
                  />
                )}

                <div className={carlBriefingView === 'briefing' ? 'hidden' : ''}>
                  <CarlStoryBank
                    stories={progress.carlStories || []}
                    onSaveStory={onSaveCarlStory}
                    onDeleteStory={onDeleteCarlStory}
                  />
                </div>
              </div>
            );
          })()
        ) : (
          <div ref={listTopRef} className="rounded-xl border border-subtle bg-card overflow-hidden">
            {/* Top Pagination & Direct Page / Question # Jump */}
            {renderPaginationBar('top')}

            {pagedItems.length === 0 ? (
              <div className="py-12 px-4 text-center">
                <p className="text-sm font-medium text-primary">
                  No questions match the current filter combination
                </p>
                <button
                  onClick={() => onChangeFilters(() => createDefaultBankFilters())}
                  className="btn-tactile mt-3 px-4 py-2 text-xs font-semibold rounded-lg bg-accent text-accent-contrast hover:bg-accent-hover"
                >
                  Reset All Filters
                </button>
              </div>
            ) : isDsaPatternTrack ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-subtle text-[11px] font-semibold text-muted bg-canvas/60">
                      <th className="px-4 py-2.5 w-16">#</th>
                      <th className="px-4 py-2.5">Problem &amp; Company</th>
                      <th className="px-4 py-2.5">Pattern</th>
                      <th className="px-4 py-2.5">Difficulty</th>
                      <th className="px-4 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-subtle">
                    {pagedItems.map((entry, idx) => {
                      const q = entry.question;
                      const isSolved = solvedSet.has(q.id);
                      const isHighlighted = highlightedQuestionId === q.id;
                      const pattern = q.dsaPattern || 'Arrays & Hashing';
                      const showClusterHeader =
                        idx === 0 || pagedItems[idx - 1].subCluster !== entry.subCluster;
                      return (
                        <React.Fragment key={q.id}>
                          {showClusterHeader && (
                            <tr className="bg-secondary/65 border-b border-subtle">
                              <td colSpan={5} className="px-4 py-2 text-[11px] text-primary">
                                <span className="font-semibold text-accent">
                                  Topic Cluster: {entry.subCluster}
                                </span>
                                <span className="text-muted mx-2" aria-hidden="true">
                                  ·
                                </span>
                                <span className="text-muted font-mono tabular-nums">
                                  {entry.subClusterTotal} questions · Easy → Medium → Hard
                                </span>
                              </td>
                            </tr>
                          )}
                          <tr
                            data-question-id={q.id}
                            className={`transition-colors ${
                              isHighlighted ? 'bg-accent/10' : 'hover:bg-canvas/70'
                            }`}
                          >
                            <td className="px-4 py-3 font-mono text-xs font-semibold text-accent tabular-nums align-middle">
                              #{String(entry.listIndex).padStart(3, '0')}
                            </td>
                            <td className="px-4 py-3 align-middle min-w-[260px]">
                              <button
                                onClick={() => onOpenQuestion(q)}
                                className="text-left text-sm font-semibold text-primary hover:text-accent transition-colors block"
                              >
                                {isSolved && <span className="mr-1.5">✅</span>}
                                {q.title}
                              </button>
                              {q.alternateTitles && q.alternateTitles.length > 0 && (
                                <p className="mt-1 text-[11px] text-muted leading-relaxed">
                                  <span className="font-semibold text-primary/80">Also known as:</span>{' '}
                                  {q.alternateTitles.join(' · ')}
                                </p>
                              )}
                              {entry.buildsOn && (
                                <p className="mt-0.5 text-[11px] text-muted leading-relaxed">
                                  Continues from{' '}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const target = trackQuestions.find(
                                        (x) => x.id === entry.buildsOn!.id
                                      );
                                      if (target) onOpenQuestion(target);
                                    }}
                                    className="font-medium text-accent hover:underline"
                                  >
                                    #{String(entry.buildsOn.listIndex).padStart(3, '0')} {entry.buildsOn.title}
                                  </button>
                                </p>
                              )}
                              <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted tabular-nums">
                                {q.leetcodeNumber && (
                                  <>
                                    <span className="font-mono font-semibold text-primary">
                                      LC #{q.leetcodeNumber}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                  </>
                                )}
                                <span>🏢 {q.company}</span>
                                <span aria-hidden="true">·</span>
                                <span>{q.companyTier}</span>
                                {progress.questionConfidence?.[q.id] && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-semibold text-accent">
                                      {progress.questionConfidence[q.id]}
                                    </span>
                                  </>
                                )}
                                {q.id.startsWith('dsa-ai-') && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-accent font-semibold">AI Generated</span>
                                  </>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3 align-middle whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => onOpenPattern(pattern)}
                                title={`Open ${pattern} Masterclass`}
                                className="btn-tactile inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-accent/15 text-accent border border-accent/45 hover:bg-accent/25 whitespace-nowrap"
                              >
                                🧩 {pattern}
                              </button>
                            </td>
                            <td className="px-4 py-3 align-middle whitespace-nowrap">
                              <span
                                className={`px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${
                                  q.difficulty === 'Easy'
                                    ? 'badge-easy'
                                    : q.difficulty === 'Medium'
                                    ? 'badge-medium'
                                    : 'badge-hard'
                                }`}
                              >
                                {q.difficulty === 'Easy'
                                  ? '🟢'
                                  : q.difficulty === 'Medium'
                                  ? '🟡'
                                  : '🔴'}{' '}
                                {q.difficulty}
                              </span>
                            </td>
                            <td className="px-4 py-3 align-middle text-right whitespace-nowrap">
                              <button
                                onClick={() => onOpenQuestion(q)}
                                className={`btn-tactile inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                                  isSolved
                                    ? 'border border-success/40 text-success hover:bg-success/10'
                                    : 'bg-accent text-accent-contrast hover:bg-accent-hover'
                                }`}
                              >
                                {isSolved ? (
                                  <>
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    Review
                                  </>
                                ) : (
                                  '🚀 Solve'
                                )}
                              </button>
                            </td>
                          </tr>
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="divide-y divide-subtle">
                {pagedItems.map((entry, idx) => {
                  const q = entry.question;
                  const isSolved = solvedSet.has(q.id);
                  const isHighlighted = highlightedQuestionId === q.id;
                  const showClusterHeader =
                    idx === 0 || pagedItems[idx - 1].subCluster !== entry.subCluster;
                  return (
                    <React.Fragment key={q.id}>
                      {showClusterHeader && (
                        <div className="px-4 py-2 bg-secondary/65 text-[11px] flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-accent">
                            Topic Cluster: {entry.subCluster}
                          </span>
                          <span className="text-muted font-mono tabular-nums">
                            {entry.subClusterTotal} questions · Progressive Easy → Medium → Hard
                          </span>
                        </div>
                      )}
                      <motion.div
                        data-question-id={q.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.16, delay: Math.min(0.18, idx * 0.01) }}
                        className={`px-4 py-3.5 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          isHighlighted ? 'bg-accent/10' : 'hover:bg-canvas/70'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-muted tabular-nums">
                            <span className="font-mono font-semibold text-accent">
                              #{String(entry.listIndex).padStart(3, '0')}
                            </span>
                            {q.leetcodeNumber && (
                              <>
                                <span className="font-mono font-semibold text-primary">
                                  LC #{q.leetcodeNumber}
                                </span>
                                <span aria-hidden="true">·</span>
                              </>
                            )}
                            <span className="font-medium text-primary">🏢 {q.company}</span>
                            <span aria-hidden="true">·</span>
                            <span className="text-[11px]">{q.companyTier}</span>
                            <span aria-hidden="true">·</span>
                            <span className="capitalize text-[11px]">{q.workspaceType}</span>
                            {progress.questionConfidence?.[q.id] && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[11px] font-semibold text-accent">
                                  {progress.questionConfidence[q.id]}
                                </span>
                              </>
                            )}
                          </div>

                          <button
                            onClick={() => onOpenQuestion(q)}
                            className="mt-1.5 text-left text-sm font-semibold text-primary hover:text-accent transition-colors block w-full"
                          >
                            {isSolved && <span className="mr-1.5">✅</span>}
                            {q.title}
                          </button>

                          {entry.buildsOn && (
                            <p className="mt-0.5 text-[11px] text-muted leading-relaxed">
                              Continues from{' '}
                              <button
                                type="button"
                                onClick={() => {
                                  const target = trackQuestions.find(
                                    (x) => x.id === entry.buildsOn!.id
                                  );
                                  if (target) onOpenQuestion(target);
                                }}
                                className="font-medium text-accent hover:underline"
                              >
                                #{String(entry.buildsOn.listIndex).padStart(3, '0')} {entry.buildsOn.title}
                              </button>
                            </p>
                          )}

                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <button
                              onClick={() => onOpenConcept(q.concept)}
                              title="Open Concept Deep-Dive Guide"
                              className="btn-tactile inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-accent/15 text-accent hover:bg-accent/25 border border-accent/35"
                            >
                              <BookOpen className="w-3 h-3" />
                              🧩 {q.concept}
                            </button>
                            <span className="text-[11px] text-muted">{q.tags.join(' · ')}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${
                              q.difficulty === 'Easy'
                                ? 'badge-easy'
                                : q.difficulty === 'Medium'
                                ? 'badge-medium'
                                : 'badge-hard'
                            }`}
                          >
                            {q.difficulty === 'Easy'
                              ? '🟢'
                              : q.difficulty === 'Medium'
                              ? '🟡'
                              : '🔴'}{' '}
                            {q.difficulty}
                          </span>

                          <button
                            onClick={() => onOpenQuestion(q)}
                            className={`btn-tactile px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 ${
                              isSolved
                                ? 'border border-success/40 text-success hover:bg-success/10'
                                : 'bg-accent text-accent-contrast hover:bg-accent-hover'
                            }`}
                          >
                            {isSolved ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Review
                              </>
                            ) : (
                              '🚀 Solve'
                            )}
                          </button>
                        </div>
                      </motion.div>
                    </React.Fragment>
                  );
                })}
              </div>
            )}

            {/* Bottom Pagination & Direct Page / Question # Jump */}
            {renderPaginationBar('bottom')}
          </div>
        )}

        {/* Track-Level Study Guide Placed Below Question List (Collapsed by Default) */}
        <div ref={trackGuideSectionRef}>
          <StudyGuidePanel
            guide={getTrackStudyGuide(selectedTrackId)}
            variant="track"
            isRead={(progress.readTrackGuideIds || []).includes(selectedTrackId)}
            onToggleRead={(read) => onMarkTrackGuideRead?.(selectedTrackId, read)}
            isOpenOverride={trackGuideOpenMap[selectedTrackId] ?? false}
            onToggleOpen={(nextOpen) =>
              setTrackGuideOpenMap((prev) => ({ ...prev, [selectedTrackId]: nextOpen }))
            }
          />
        </div>
      </div>
    </div>
  );
};
