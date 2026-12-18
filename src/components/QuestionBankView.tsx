import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { TRACKS } from '../data/tracks';
import { ALL_COMPANIES, ALL_CONCEPT_NAMES, QUESTIONS_BY_TRACK } from '../data/questions';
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
import {
  EIGHT_SYSTEM_DESIGN_MODULES,
  EXPLICIT_TECH_MODULE_SHORTCUTS,
  getQuestionProvenance,
} from '../data/careerTracks';
import { ALL_QUESTIONS } from '../data/questions';
import { getResolvedQuestionStatus, sanitizeAiErrorMessage } from '../utils/storage';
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
import {
  DATA_FORMAT_CATEGORIES,
  INDUSTRY_DOMAINS,
  resolveQuestionDomainAndFormat,
} from '../data/industryDomainCatalog';
import { getPlainEnglishGoal } from '../utils/questionGoal';
import {
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RefreshCw,
  Search,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';

interface QuestionBankViewProps {
  selectedTrackId: TrackId;
  onSelectTrack: (trackId: TrackId) => void;
  destinationMode?: 'core' | 'leetneet';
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
  savedScrollY?: number;
  shouldRestoreScroll?: boolean;
  onDidRestoreScroll?: () => void;
  lastOpenedQuestionId?: string | null;
}

const PRIMARY_PILLAR_META: Array<{ id: TrackId; label: string }> = [
  { id: 'sql', label: 'SQL' },
  { id: 'python', label: 'Python' },
  { id: 'pyspark', label: 'PySpark & Streaming' },
  { id: 'modeling', label: 'Data Modelling' },
  { id: 'sysdesign', label: 'System Design' },
];

const PRIMARY_PILLAR_IDS = new Set<TrackId>(PRIMARY_PILLAR_META.map((p) => p.id));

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
  destinationMode = 'core',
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
  savedScrollY = 0,
  shouldRestoreScroll = false,
  onDidRestoreScroll,
  lastOpenedQuestionId = null,
}) => {
  const [showMoreTracks, setShowMoreTracks] = useState(false);
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [behavioralSubTab, setBehavioralSubTab] = useState<'questions' | 'storybank'>('questions');
  const [carlBriefingView, setCarlBriefingView] = useState<'stories' | 'briefing'>('stories');
  const [pageJumpInput, setPageJumpInput] = useState('');
  const [questionJumpInput, setQuestionJumpInput] = useState('');
  const [highlightedQuestionId, setHighlightedQuestionId] = useState<string | null>(
    lastOpenedQuestionId
  );

  const listTopRef = useRef<HTMLDivElement | null>(null);

  // On-demand DSA problem generator state (shown inside More Filters for DSA track)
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
  const effectiveTrackId: TrackId = destinationMode === 'leetneet' ? 'leetneet' : selectedTrackId;
  const activeTrack = TRACKS.find((t) => t.id === effectiveTrackId) || TRACKS[0];
  const isDsaPatternTrack = effectiveTrackId === 'dsa' || effectiveTrackId === 'leetneet';

  const secondaryCoreTracks = useMemo(
    () =>
      TRACKS.filter(
        (t) =>
          t.sectionGroup !== 'curated' &&
          !PRIMARY_PILLAR_IDS.has(t.id) &&
          t.id !== 'leetneet'
      ),
    []
  );

  const secondaryCuratedTracks = useMemo(
    () => TRACKS.filter((t) => t.sectionGroup === 'curated' && t.id !== 'leetneet'),
    []
  );

  const isSecondaryTrackSelected = !PRIMARY_PILLAR_IDS.has(effectiveTrackId);

  const trackQuestions = useMemo(() => {
    const base = QUESTIONS_BY_TRACK[effectiveTrackId] || [];
    if (effectiveTrackId === 'dsa') {
      const generated = progress.generatedDsaQuestions || [];
      return [...generated, ...base];
    }
    return base;
  }, [effectiveTrackId, progress.generatedDsaQuestions]);

  const approachTypeOptions = useMemo(
    () =>
      Array.from(
        new Set(
          trackQuestions
            .map((q) => q.approachType)
            .filter((v): v is string => Boolean(v && v.trim()))
        )
      ).sort(),
    [trackQuestions]
  );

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
    }).filter((st) => effectiveTrackId === 'dsa' || st.total > 0);
  }, [isDsaPatternTrack, effectiveTrackId, trackQuestions, solvedSet]);

  const subClusterStats = useMemo(
    () => getSubClusterStats(trackQuestions, effectiveTrackId),
    [trackQuestions, effectiveTrackId]
  );

  const filteredItems = useMemo(
    () => filterQuestionItemsForBank(trackQuestions, effectiveTrackId, filters, progress),
    [trackQuestions, effectiveTrackId, filters, progress]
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

  const extraFiltersCount = useMemo(() => {
    let count = 0;
    if (filters.statusFilter !== 'all') count += 1;
    if (filters.confidenceFilter !== 'ALL') count += 1;
    if (filters.selectedApproachType !== 'ALL') count += 1;
    if (filters.selectedSubCluster !== 'ALL') count += 1;
    if (filters.selectedConcept !== 'ALL') count += 1;
    if (filters.selectedPattern !== 'ALL') count += 1;
    if (filters.selectedDomain && filters.selectedDomain !== 'ALL') count += 1;
    if (filters.selectedDataFormat && filters.selectedDataFormat !== 'ALL') count += 1;
    if (filters.selectedCompanies.length > 0) count += filters.selectedCompanies.length;
    return count;
  }, [filters]);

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
      const inFiltered = filteredItems.findIndex(
        (item) => item.question.leetcodeNumber === num
      );
      if (inFiltered !== -1) {
        jumpToEntry(inFiltered, filteredItems[inFiltered].question.id, false);
        return;
      }
      const allOrdered = filterQuestionItemsForBank(
        trackQuestions,
        effectiveTrackId,
        createDefaultBankFilters(),
        progress
      );
      const inAll = allOrdered.findIndex((item) => item.question.leetcodeNumber === num);
      if (inAll !== -1) {
        jumpToEntry(inAll, allOrdered[inAll].question.id, true);
      }
      return;
    }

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
      effectiveTrackId,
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
                      ? 'bg-accent text-accent-contrast font-semibold'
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
            className="btn-tactile px-2 py-1 rounded-md border border-subtle bg-card hover:border-accent text-[11px] font-medium text-primary whitespace-nowrap"
          >
            Go
          </button>
        </form>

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
            className="btn-tactile px-2 py-1 rounded-md border border-subtle bg-card hover:border-accent text-[11px] font-medium text-accent whitespace-nowrap"
          >
            Find #
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {(showMoreTracks || showMoreFilters) && (
        <div
          aria-hidden="true"
          onClick={() => {
            setShowMoreTracks(false);
            setShowMoreFilters(false);
          }}
          className="fixed inset-0 z-20"
        />
      )}

      {/* Calm Claymorphic Track Header & Pillar Switcher */}
      <div className="clay-card p-5 space-y-4">
        {destinationMode === 'core' && (
          <div className="space-y-2.5 pb-3.5 border-b border-subtle">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
              {PRIMARY_PILLAR_META.map((pillar) => {
                const active = effectiveTrackId === pillar.id;
                const qs = QUESTIONS_BY_TRACK[pillar.id] || [];
                const solved = qs.filter((q) => solvedSet.has(q.id)).length;
                return (
                  <button
                    key={pillar.id}
                    type="button"
                    onClick={() => {
                      setShowMoreTracks(false);
                      onSelectTrack(pillar.id);
                    }}
                    className={`btn-tactile px-3 py-1.5 rounded-lg text-xs transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                      active
                        ? 'bg-accent text-accent-contrast font-semibold'
                        : 'border border-subtle bg-canvas text-primary/85 hover:border-accent font-medium'
                    }`}
                  >
                    <span>{pillar.label}</span>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        active ? 'opacity-90' : 'text-muted'
                      }`}
                    >
                      {solved}/{qs.length}
                    </span>
                  </button>
                );
              })}

              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreFilters(false);
                    setShowMoreTracks((v) => !v);
                  }}
                  aria-expanded={showMoreTracks}
                  className={`btn-tactile px-3 py-1.5 rounded-lg text-xs border transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                    isSecondaryTrackSelected || showMoreTracks
                      ? 'border-accent bg-secondary text-primary font-semibold'
                      : 'border-subtle bg-canvas text-muted hover:text-primary hover:border-accent font-medium'
                  }`}
                >
                  <span>
                    {isSecondaryTrackSelected ? activeTrack.shortName : 'More Tracks'}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>

                {showMoreTracks && (
                  <div className="absolute left-0 mt-2 w-80 max-h-[68vh] overflow-y-auto rounded-xl border border-subtle bg-surface shadow-soft z-30 p-2 space-y-2.5 text-xs">
                    <div>
                      <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted">
                        Specialized DE Tracks
                      </div>
                      <div className="space-y-0.5 mt-1">
                        {secondaryCoreTracks.map((t) => {
                          const qs = QUESTIONS_BY_TRACK[t.id] || [];
                          const totalCnt =
                            t.id === 'dsa'
                              ? qs.length + (progress.generatedDsaQuestions?.length || 0)
                              : qs.length;
                          const solvedCnt =
                            t.id === 'dsa'
                              ? [...(progress.generatedDsaQuestions || []), ...qs].filter((q) =>
                                  solvedSet.has(q.id)
                                ).length
                              : qs.filter((q) => solvedSet.has(q.id)).length;
                          const active = effectiveTrackId === t.id;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => {
                                setShowMoreTracks(false);
                                onSelectTrack(t.id);
                              }}
                              className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 transition-colors ${
                                active
                                  ? 'bg-secondary text-primary font-semibold'
                                  : 'text-primary/85 hover:bg-canvas'
                              }`}
                            >
                              <span className="truncate flex items-center gap-1.5">
                                {active && <Check className="w-3.5 h-3.5 text-accent shrink-0" />}
                                <span>{t.shortName}</span>
                              </span>
                              <span className="font-mono text-[11px] text-muted tabular-nums shrink-0">
                                {solvedCnt}/{totalCnt}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-subtle">
                      <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted">
                        Curated SQL Sets
                      </div>
                      <div className="space-y-0.5 mt-1">
                        {secondaryCuratedTracks.map((t) => {
                          const qs = QUESTIONS_BY_TRACK[t.id] || [];
                          const solvedCnt = qs.filter((q) => solvedSet.has(q.id)).length;
                          const active = effectiveTrackId === t.id;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => {
                                setShowMoreTracks(false);
                                onSelectTrack(t.id);
                              }}
                              className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 transition-colors ${
                                active
                                  ? 'bg-secondary text-primary font-semibold'
                                  : 'text-primary/85 hover:bg-canvas'
                              }`}
                            >
                              <span className="truncate flex items-center gap-1.5">
                                {active && <Check className="w-3.5 h-3.5 text-accent shrink-0" />}
                                <span>{t.shortName}</span>
                              </span>
                              <span className="font-mono text-[11px] text-muted tabular-nums shrink-0">
                                {solvedCnt}/{qs.length}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <span className="text-[11px] text-muted hidden md:inline">
              Loop Alignment: {activeTrack.googleRoundMapping}
            </span>
          </div>

          {/* Explicit dbt, Apache Airflow & Apache Spark Modules */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Tool Modules:
            </span>
            {EXPLICIT_TECH_MODULE_SHORTCUTS.map((mod) => {
              const isModActive =
                effectiveTrackId === mod.trackId &&
                (mod.searchHint
                  ? filters.searchQuery.toLowerCase() === mod.searchHint.toLowerCase()
                  : !filters.searchQuery);
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => {
                    onSelectTrack(mod.trackId);
                    onChangeFilters((prev) => ({
                      ...prev,
                      searchQuery: mod.searchHint || '',
                      page: 1,
                    }));
                  }}
                  title={mod.description}
                  className={`clay-pill px-3 py-1 text-[11px] font-bold cursor-pointer ${
                    isModActive
                      ? 'bg-accent text-accent-contrast border-accent'
                      : 'text-primary hover:border-accent'
                  }`}
                >
                  {mod.shortLabel}
                </button>
              );
            })}
          </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-primary">
              {destinationMode === 'leetneet'
                ? `LeetNeet · Unified Blind 75 & NeetCode 75 (${trackQuestions.length})`
                : activeTrack.name}
            </h1>
            <p className="text-xs text-muted mt-0.5">{activeTrack.description}</p>
          </div>
          <div className="text-left sm:text-right tabular-nums shrink-0">
            <div className="text-lg sm:text-xl font-bold font-mono text-accent">
              {trackSolvedCount}/{trackQuestions.length}
            </div>
            <div className="text-[11px] text-muted">Solved</div>
          </div>
        </div>

        {effectiveTrackId === 'behavioral' && (
          <div className="pt-3 border-t border-subtle flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setBehavioralSubTab('questions')}
              className={`btn-tactile px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                behavioralSubTab === 'questions'
                  ? 'bg-accent text-accent-contrast font-semibold'
                  : 'border border-subtle bg-canvas text-muted hover:border-accent hover:text-primary'
              }`}
            >
              Behavioral Questions ({trackQuestions.length})
            </button>
            <button
              type="button"
              onClick={() => setBehavioralSubTab('storybank')}
              className={`btn-tactile px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                behavioralSubTab === 'storybank'
                  ? 'bg-accent text-accent-contrast font-semibold'
                  : 'border border-subtle bg-canvas text-muted hover:border-accent hover:text-primary'
              }`}
            >
              My CARL Story Bank ({(progress.carlStories || []).length})
            </button>
          </div>
        )}

        {!(effectiveTrackId === 'behavioral' && behavioralSubTab === 'storybank') && (
          <div className="pt-3 border-t border-subtle space-y-2.5">
            <div className="flex flex-wrap items-center gap-2 relative">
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
              <button
                type="button"
                onClick={() =>
                  onChangeFilters((prev) => ({ ...prev, selectedDiffs: [], page: 1 }))
                }
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                  filters.selectedDiffs.length === 0
                    ? 'bg-accent text-accent-contrast'
                    : 'text-muted hover:text-primary'
                }`}
              >
                All
              </button>
              {(['Easy', 'Medium', 'Hard'] as const).map((d) => {
                const active = filters.selectedDiffs.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleDiff(d)}
                    className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? d === 'Easy'
                          ? 'badge-easy'
                          : d === 'Medium'
                          ? 'badge-medium'
                          : 'badge-hard'
                        : 'text-muted hover:text-primary border border-transparent'
                    }`}
                  >
                    {d}
                  </button>
                );
              })}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowMoreTracks(false);
                  setShowMoreFilters((v) => !v);
                }}
                aria-expanded={showMoreFilters}
                className={`btn-tactile px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                  extraFiltersCount > 0 || showMoreFilters
                    ? 'border-accent text-accent bg-secondary'
                    : 'border-subtle bg-canvas text-primary/85 hover:border-accent'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>More Filters</span>
                {extraFiltersCount > 0 && (
                  <span className="font-mono text-[10px] font-semibold px-1.5 py-0.2 rounded bg-accent text-accent-contrast tabular-nums">
                    {extraFiltersCount}
                  </span>
                )}
              </button>

              {showMoreFilters && (
                <div className="absolute right-0 mt-2 w-[min(92vw,420px)] max-h-[72vh] overflow-y-auto rounded-xl border border-subtle bg-surface shadow-soft z-30 p-4 space-y-3.5 text-xs">
                  <div className="flex items-center justify-between pb-2 border-b border-subtle">
                    <span className="font-semibold text-primary">Filter Options</span>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeFilters(() => createDefaultBankFilters())
                      }
                      className="text-[11px] font-medium text-accent hover:underline"
                    >
                      Reset All
                    </button>
                  </div>

                  {/* Status */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-medium text-muted">Status</div>
                    <div className="flex items-center gap-1 p-0.5 rounded-lg border border-subtle bg-canvas w-fit">
                      {(['all', 'unsolved', 'solved'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() =>
                            onChangeFilters((prev) => ({
                              ...prev,
                              statusFilter: st,
                              page: 1,
                            }))
                          }
                          className={`px-2.5 py-1 rounded text-xs font-medium capitalize transition-colors ${
                            filters.statusFilter === st
                              ? 'bg-accent text-accent-contrast'
                              : 'text-muted hover:text-primary'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Confidence Tag */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="bank-confidence-select"
                      className="block text-[11px] font-medium text-muted"
                    >
                      Confidence Tag
                    </label>
                    <select
                      id="bank-confidence-select"
                      value={filters.confidenceFilter}
                      onChange={(e) => {
                        const val = e.target.value as 'ALL' | StudyConfidenceTag;
                        onChangeFilters((prev) => ({
                          ...prev,
                          confidenceFilter: val,
                          page: 1,
                        }));
                      }}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-subtle bg-canvas text-primary focus:outline-none focus:border-accent"
                    >
                      <option value="ALL">All Confidence Tags</option>
                      <option value="Confident">Confident</option>
                      <option value="Edge-Case Trap">Edge-Case Trap</option>
                      <option value="Needs Revisit">Needs Revisit</option>
                    </select>
                  </div>

                  {/* Sub-Topic */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="bank-subtopic-select"
                      className="block text-[11px] font-medium text-muted"
                    >
                      Sub-Topic
                    </label>
                    <select
                      id="bank-subtopic-select"
                      value={filters.selectedSubCluster}
                      onChange={(e) => {
                        const val = e.target.value;
                        onChangeFilters((prev) => ({
                          ...prev,
                          selectedSubCluster: val,
                          page: 1,
                        }));
                      }}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-subtle bg-canvas text-primary focus:outline-none focus:border-accent"
                    >
                      <option value="ALL">All Sub-Topics ({trackQuestions.length})</option>
                      {subClusterStats.map((st) => (
                        <option key={st.label} value={st.label}>
                          {st.label} ({st.count})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Concept */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="bank-concept-select"
                      className="block text-[11px] font-medium text-muted"
                    >
                      Concept
                    </label>
                    <select
                      id="bank-concept-select"
                      value={filters.selectedConcept}
                      onChange={(e) => {
                        const val = e.target.value;
                        onChangeFilters((prev) => ({
                          ...prev,
                          selectedConcept: val,
                          page: 1,
                        }));
                      }}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-subtle bg-canvas text-primary focus:outline-none focus:border-accent"
                    >
                      <option value="ALL">All Concepts</option>
                      {ALL_CONCEPT_NAMES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Approach Type */}
                  {approachTypeOptions.length > 0 && (
                    <div className="space-y-1.5">
                      <label
                        htmlFor="bank-approach-select"
                        className="block text-[11px] font-medium text-muted"
                      >
                        Approach Type
                      </label>
                      <select
                        id="bank-approach-select"
                        value={filters.selectedApproachType}
                        onChange={(e) => {
                          const val = e.target.value;
                          onChangeFilters((prev) => ({
                            ...prev,
                            selectedApproachType: val,
                            page: 1,
                          }));
                        }}
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-subtle bg-canvas text-primary focus:outline-none focus:border-accent"
                      >
                        <option value="ALL">All Approach Types</option>
                        {approachTypeOptions.map((ap) => (
                          <option key={ap} value={ap}>
                            {ap}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* DSA / LeetNeet Pattern Filter + Optional Generator */}
                  {isDsaPatternTrack && (
                    <div className="space-y-2 pt-2 border-t border-subtle">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="bank-pattern-select"
                          className="text-[11px] font-medium text-muted"
                        >
                          Algorithmic Pattern
                        </label>
                        {filters.selectedPattern !== 'ALL' && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowMoreFilters(false);
                              onOpenPattern(filters.selectedPattern as DsaPattern);
                            }}
                            className="text-[11px] font-medium text-accent hover:underline"
                          >
                            Open Pattern Guide
                          </button>
                        )}
                      </div>
                      <select
                        id="bank-pattern-select"
                        value={filters.selectedPattern}
                        onChange={(e) => {
                          const val = e.target.value as 'ALL' | DsaPattern;
                          onChangeFilters((prev) => ({
                            ...prev,
                            selectedPattern: val,
                            page: 1,
                          }));
                        }}
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-subtle bg-canvas text-primary focus:outline-none focus:border-accent"
                      >
                        <option value="ALL">
                          All Patterns ({trackSolvedCount}/{trackQuestions.length})
                        </option>
                        {dsaPatternStats.map((st) => (
                          <option key={st.pattern} value={st.pattern}>
                            {st.shortLabel} ({st.solved}/{st.total})
                          </option>
                        ))}
                      </select>

                      {effectiveTrackId === 'dsa' && (
                        <div className="pt-2 space-y-2">
                          <div className="text-[11px] font-medium text-muted">
                            Generate New DSA Drill
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <select
                              value={genPattern}
                              onChange={(e) => setGenPattern(e.target.value as 'AUTO' | DsaPattern)}
                              aria-label="Target DSA Pattern for AI Generator"
                              className="flex-1 min-w-[130px] px-2 py-1 text-xs rounded-lg border border-subtle bg-canvas text-primary focus:outline-none focus:border-accent"
                            >
                              <option value="AUTO">Auto Pattern</option>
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
                              className="btn-tactile px-2.5 py-1 rounded-lg bg-accent text-accent-contrast text-xs font-medium hover:bg-accent-hover disabled:opacity-60 flex items-center gap-1 whitespace-nowrap"
                            >
                              {generatingDsa ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Sparkles className="w-3.5 h-3.5" />
                              )}
                              <span>{generatingDsa ? 'Generating...' : 'Generate'}</span>
                            </button>
                          </div>
                          {genError && (
                            <div className="text-xs text-danger bg-danger/10 border border-danger/30 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2">
                              <span>{genError}</span>
                              <button
                                type="button"
                                disabled={generatingDsa}
                                onClick={handleGenerateDsaProblem}
                                className="text-accent font-medium flex items-center gap-1 shrink-0"
                              >
                                <RefreshCw className="w-3 h-3" />
                                Retry
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Companies */}
                  <div className="space-y-1.5 pt-2 border-t border-subtle">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-muted">Companies</span>
                      {filters.selectedCompanies.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            onChangeFilters((prev) => ({
                              ...prev,
                              selectedCompanies: [],
                              page: 1,
                            }))
                          }
                          className="text-[11px] text-accent hover:underline"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {ALL_COMPANIES.map((comp) => {
                        const active = filters.selectedCompanies.includes(comp);
                        return (
                          <button
                            key={comp}
                            type="button"
                            onClick={() => toggleCompany(comp)}
                            className={`btn-tactile px-2 py-1 rounded-md text-[11px] border transition-colors ${
                              active
                                ? 'bg-accent text-accent-contrast border-accent font-medium'
                                : 'border-subtle bg-canvas text-muted hover:border-accent hover:text-primary'
                            }`}
                          >
                            {comp}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Instant Cross-Filter Bar: 18 Industry Domains, 9 Data Formats & Shuffled Mix Toggle */}
          <div className="pt-2.5 border-t border-subtle/60 flex flex-wrap items-center gap-2 text-xs">
            <select
              aria-label="Filter by Industry Domain (18 Domains)"
              value={filters.selectedDomain || 'ALL'}
              onChange={(e) => {
                const val = e.target.value;
                onChangeFilters((prev) => ({ ...prev, selectedDomain: val, page: 1 }));
              }}
              className="clay-pill px-3 py-1.5 text-xs font-semibold text-primary focus:outline-none cursor-pointer max-w-[230px]"
            >
              <option value="ALL">All 18 Industry Domains</option>
              {INDUSTRY_DOMAINS.map((dom) => (
                <option key={dom.id} value={dom.id}>
                  {dom.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by Data Format & Workload (9 Types)"
              value={filters.selectedDataFormat || 'ALL'}
              onChange={(e) => {
                const val = e.target.value;
                onChangeFilters((prev) => ({ ...prev, selectedDataFormat: val, page: 1 }));
              }}
              className="clay-pill px-3 py-1.5 text-xs font-semibold text-primary focus:outline-none cursor-pointer max-w-[210px]"
            >
              <option value="ALL">All 9 Data Formats / Workloads</option>
              {DATA_FORMAT_CATEGORIES.map((fmt) => (
                <option key={fmt.id} value={fmt.id}>
                  {fmt.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() =>
                onChangeFilters((prev) => ({
                  ...prev,
                  sortOrder: prev.sortOrder === 'shuffled' ? 'clustered' : 'shuffled',
                  page: 1,
                }))
              }
              title="Toggle between randomized multi-difficulty mix and topic-clustered grouping"
              className={`px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                filters.sortOrder !== 'clustered'
                  ? 'clay-btn-teal'
                  : 'clay-pill text-primary hover:text-accent'
              }`}
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>{filters.sortOrder === 'clustered' ? 'Topic Clustered' : 'Shuffled Mix'}</span>
            </button>

            <div className="flex flex-wrap items-center gap-1">
              {[
                { id: 'mobility-spatial', label: 'S2/H3 Spatial' },
                { id: 'retail-ecommerce', label: 'E-Commerce' },
                { id: 'banking-fintech', label: 'FinTech' },
                { id: 'movies-media', label: 'Streaming' },
                { id: 'healthcare-genomics', label: 'Healthcare' },
              ].map((pill) => {
                const active = filters.selectedDomain === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() =>
                      onChangeFilters((prev) => ({
                        ...prev,
                        selectedDomain: active ? 'ALL' : pill.id,
                        page: 1,
                      }))
                    }
                    className={`px-2.5 py-1 text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                      active ? 'clay-btn-coral' : 'clay-pill text-muted hover:text-primary'
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>

            {((filters.selectedDomain && filters.selectedDomain !== 'ALL') ||
              (filters.selectedDataFormat && filters.selectedDataFormat !== 'ALL')) && (
              <button
                type="button"
                onClick={() =>
                  onChangeFilters((prev) => ({
                    ...prev,
                    selectedDomain: 'ALL',
                    selectedDataFormat: 'ALL',
                    page: 1,
                  }))
                }
                className="text-[11px] font-bold text-accent hover:underline cursor-pointer"
              >
                Clear Domain / Format
              </button>
            )}
          </div>
          </div>
        )}
      </div>

      {/* Main Content Area */}
      {effectiveTrackId === 'behavioral' && behavioralSubTab === 'storybank' ? (
        (() => {
          const carlCtx = findQuestContextByLevelId('q7-l5');
          const isCarlRead = carlCtx
            ? (progress.readQuestBriefingIds || []).includes(carlCtx.level.id)
            : false;
          return (
            <div className="space-y-4">
              {carlCtx && (
                <div className="rounded-xl border border-subtle bg-card px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted">
                    Quest 07 · Level 05 · CARL Consulting Story Bank
                  </span>
                  <div className="flex items-center p-0.5 rounded-lg border border-subtle bg-canvas text-xs font-medium">
                    <button
                      type="button"
                      onClick={() => setCarlBriefingView('stories')}
                      className={`px-3 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        carlBriefingView === 'stories'
                          ? 'bg-accent text-accent-contrast'
                          : 'text-muted hover:text-primary'
                      }`}
                    >
                      CARL Story Bank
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
                      <span>Study Briefing</span>
                      {isCarlRead && carlBriefingView !== 'briefing' && (
                        <Check className="w-3 h-3 text-success" />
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
        <div className="space-y-4">
          {effectiveTrackId === 'sysdesign' && (
            <div className="clay-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-extrabold text-primary">
                    8 Core Data &amp; AI System Design Blueprints
                  </h2>
                  <p className="text-xs text-muted">
                    Click any blueprint to jump directly into its interactive architecture canvas
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full badge-medium text-[11px] font-bold">
                  Architecture Exercises
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
                {EIGHT_SYSTEM_DESIGN_MODULES.map((mod) => {
                  const targetQ =
                    ALL_QUESTIONS.find((q) => q.id === mod.questionIdHint) ||
                    trackQuestions[mod.number - 1] ||
                    trackQuestions[0];
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => targetQ && onOpenQuestion(targetQ)}
                      className="clay-inset p-3.5 text-left space-y-1.5 hover:border-accent/60 transition-all cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-1 text-[10px] font-mono font-bold text-accent">
                        <span>SD-0{mod.number}</span>
                        <span>{mod.scaleTag.split('·')[0]}</span>
                      </div>
                      <div className="text-xs font-bold text-primary line-clamp-2">
                        {mod.title}
                      </div>
                      <div className="text-[10px] text-muted line-clamp-2">
                        {mod.coreStack.slice(0, 3).join(' · ')}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div ref={listTopRef} className="clay-card overflow-hidden">
          {renderPaginationBar('top')}

          {pagedItems.length === 0 ? (
            <div className="py-12 px-4 text-center">
              <p className="text-sm font-medium text-primary">
                No questions match the current filter combination
              </p>
              <button
                type="button"
                onClick={() => onChangeFilters(() => createDefaultBankFilters())}
                className="btn-tactile mt-3 px-4 py-2 text-xs font-medium rounded-lg bg-accent text-accent-contrast hover:bg-accent-hover"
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
                    <th className="px-4 py-2.5">Problem &amp; Context</th>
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
                    const { domain, dataFormat } = resolveQuestionDomainAndFormat(q);
                    const showClusterHeader =
                      filters.sortOrder === 'clustered' &&
                      (idx === 0 || pagedItems[idx - 1].subCluster !== entry.subCluster);
                    return (
                      <React.Fragment key={q.id}>
                        {showClusterHeader && (
                          <tr className="bg-secondary/55 border-b border-subtle">
                            <td colSpan={5} className="px-4 py-2 text-[11px] text-primary">
                              <span className="font-semibold text-accent">
                                {entry.subCluster}
                              </span>
                              <span className="text-muted mx-2" aria-hidden="true">
                                ·
                              </span>
                              <span className="text-muted font-mono tabular-nums">
                                {entry.subClusterTotal} questions
                              </span>
                            </td>
                          </tr>
                        )}
                        <tr
                          data-question-id={q.id}
                          className={`transition-colors ${
                            isHighlighted ? 'bg-secondary/60' : 'hover:bg-canvas/70'
                          }`}
                        >
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-accent tabular-nums align-middle">
                            #{String(entry.listIndex).padStart(3, '0')}
                          </td>
                          <td className="px-4 py-3 align-middle min-w-[260px]">
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onOpenQuestion(q)}
                                className="text-left text-sm font-semibold text-primary hover:text-accent transition-colors inline-flex items-center gap-1.5"
                              >
                                {isSolved && <CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0" />}
                                <span>{q.title}</span>
                              </button>
                              {q.variantOfId && (
                                <span className="px-2 py-0.5 rounded-md border border-subtle bg-secondary text-[10px] font-medium text-accent whitespace-nowrap">
                                  Variant · {q.approachType || 'Alternate Approach'}
                                </span>
                              )}
                              {q.progressiveChain && (
                                <span className="px-2 py-0.5 rounded-md border border-subtle bg-secondary text-[10px] font-semibold text-accent whitespace-nowrap">
                                  Progressive · Step {q.progressiveChain.stage}
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-[11.5px] text-secondary line-clamp-1 leading-snug">
                              {getPlainEnglishGoal(q)}
                            </p>
                            {q.alternateTitles && q.alternateTitles.length > 0 && (
                              <p className="mt-1 text-[11px] text-muted leading-relaxed">
                                <span className="font-medium text-primary/80">Also known as:</span>{' '}
                                {q.alternateTitles.join(' · ')}
                              </p>
                            )}
                            {entry.buildsOn && (
                              <p className="mt-0.5 text-[11px] text-muted leading-relaxed">
                                {entry.buildsOn.isAlternateApproach
                                  ? 'Alternate Approach to'
                                  : 'Continues from'}{' '}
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
                                  #{String(entry.buildsOn.listIndex).padStart(3, '0')}{' '}
                                  {entry.buildsOn.title}
                                </button>
                              </p>
                            )}
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted tabular-nums">
                              {q.leetcodeNumber && (
                                <>
                                  <span className="font-mono font-medium text-primary">
                                    LC #{q.leetcodeNumber}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                </>
                              )}
                              <span>{q.company}</span>
                              <span aria-hidden="true">·</span>
                              <span>{q.companyTier}</span>
                              {!q.variantOfId && q.approachType && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-medium text-primary/80">
                                    {q.approachType}
                                  </span>
                                </>
                              )}
                              {progress.questionConfidence?.[q.id] && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-medium text-accent">
                                    {progress.questionConfidence[q.id]}
                                  </span>
                                </>
                              )}
                              {q.id.startsWith('dsa-ai-') && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-accent font-medium">Custom Drill</span>
                                </>
                              )}
                            </div>
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              <span className="px-2 py-0.5 rounded-full bg-secondary border border-subtle text-[10px] font-bold text-primary whitespace-nowrap">
                                {domain.shortLabel}
                              </span>
                              {q.difficulty !== 'Easy' && (
                                <span className="px-2 py-0.5 rounded-full bg-canvas border border-subtle text-[10px] font-bold text-accent whitespace-nowrap">
                                  {dataFormat.shortLabel}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 align-middle whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => onOpenPattern(pattern)}
                              title={`Open ${pattern} Masterclass`}
                              className="btn-tactile inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-secondary text-accent border border-subtle hover:border-accent whitespace-nowrap"
                            >
                              {pattern}
                            </button>
                          </td>
                          <td className="px-4 py-3 align-middle whitespace-nowrap">
                            <span
                              className={`px-2.5 py-0.5 rounded-md text-xs font-medium whitespace-nowrap ${
                                q.difficulty === 'Easy'
                                  ? 'badge-easy'
                                  : q.difficulty === 'Medium'
                                  ? 'badge-medium'
                                  : 'badge-hard'
                              }`}
                            >
                              {q.difficulty}
                            </span>
                          </td>
                          <td className="px-4 py-3 align-middle text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => onOpenQuestion(q)}
                              className={`btn-tactile inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                                isSolved
                                  ? 'border border-success/40 text-success hover:bg-success/10'
                                  : 'bg-accent text-accent-contrast hover:bg-accent-hover'
                              }`}
                            >
                              {isSolved ? 'Review' : 'Solve'}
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
                const { domain, dataFormat } = resolveQuestionDomainAndFormat(q);
                const showClusterHeader =
                  filters.sortOrder === 'clustered' &&
                  (idx === 0 || pagedItems[idx - 1].subCluster !== entry.subCluster);
                return (
                  <React.Fragment key={q.id}>
                    {showClusterHeader && (
                      <div className="px-4 py-2 bg-secondary/55 text-[11px] flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-accent">{entry.subCluster}</span>
                        <span className="text-muted font-mono tabular-nums">
                          {entry.subClusterTotal} questions
                        </span>
                      </div>
                    )}
                    <motion.div
                      data-question-id={q.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.16, delay: Math.min(0.18, idx * 0.01) }}
                      className={`px-4 py-3.5 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isHighlighted ? 'bg-secondary/60' : 'hover:bg-canvas/70'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted tabular-nums">
                          <span className="font-mono font-semibold text-accent">
                            #{String(entry.listIndex).padStart(3, '0')}
                          </span>
                          {q.leetcodeNumber && (
                            <>
                              <span className="font-mono font-medium text-primary">
                                LC #{q.leetcodeNumber}
                              </span>
                              <span aria-hidden="true">·</span>
                            </>
                          )}
                          <span className="font-medium text-primary">{q.company}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[11px]">{q.companyTier}</span>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize text-[11px]">{q.workspaceType}</span>
                          {!q.variantOfId && q.approachType && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[11px] font-medium text-primary/80">
                                {q.approachType}
                              </span>
                            </>
                          )}
                          {progress.questionConfidence?.[q.id] && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[11px] font-medium text-accent">
                                {progress.questionConfidence[q.id]}
                              </span>
                            </>
                          )}
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenQuestion(q)}
                            className="text-left text-sm font-semibold text-primary hover:text-accent transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            {isSolved && <CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0" />}
                            <span>{q.title}</span>
                          </button>
                          {q.variantOfId && (
                            <span className="px-2 py-0.5 rounded-full border border-subtle bg-secondary text-[10px] font-medium text-accent whitespace-nowrap">
                              Variant · {q.approachType || 'Alternate Approach'}
                            </span>
                          )}
                          {q.progressiveChain && (
                            <span className="px-2 py-0.5 rounded-full border border-subtle bg-secondary text-[10px] font-semibold text-accent whitespace-nowrap">
                              Progressive · Step {q.progressiveChain.stage}
                            </span>
                          )}
                          {(() => {
                            const prov = getQuestionProvenance(q);
                            const st = getResolvedQuestionStatus(progress, q.id);
                            return (
                              <>
                                <span
                                  title={prov.tooltip}
                                  className="px-2 py-0.5 rounded-full bg-secondary border border-subtle text-[10px] font-bold text-muted whitespace-nowrap"
                                >
                                  {prov.label}
                                </span>
                                {st !== 'Not Started' && (
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${
                                      st === 'Mastered' || st === 'Solved'
                                        ? 'badge-easy'
                                        : st === 'Needs Revision'
                                        ? 'badge-hard'
                                        : 'badge-medium'
                                    }`}
                                  >
                                    {st}
                                  </span>
                                )}
                              </>
                            );
                          })()}
                        </div>

                        <p className="mt-1 text-[12px] text-secondary line-clamp-1 leading-snug">
                          {getPlainEnglishGoal(q)}
                        </p>

                        {q.alternateTitles && q.alternateTitles.length > 0 && (
                          <p className="mt-1 text-[11px] text-muted leading-relaxed">
                            <span className="font-medium text-primary/80">Also known as:</span>{' '}
                            {q.alternateTitles.join(' · ')}
                          </p>
                        )}

                        {entry.buildsOn && (
                          <p className="mt-0.5 text-[11px] text-muted leading-relaxed">
                            {entry.buildsOn.isAlternateApproach
                              ? 'Alternate Approach to'
                              : 'Continues from'}{' '}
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
                              #{String(entry.buildsOn.listIndex).padStart(3, '0')}{' '}
                              {entry.buildsOn.title}
                            </button>
                          </p>
                        )}

                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <span
                            title={domain.datasetFlavor}
                            className="px-2.5 py-0.5 rounded-full bg-secondary border border-subtle text-[10.5px] font-bold text-primary whitespace-nowrap"
                          >
                            {q.difficulty === 'Easy' ? domain.shortLabel : domain.label}
                          </span>
                          {q.difficulty !== 'Easy' && (
                            <span
                              title={dataFormat.formatQuirks}
                              className="px-2.5 py-0.5 rounded-full bg-canvas border border-subtle text-[10.5px] font-bold text-accent whitespace-nowrap"
                            >
                              {dataFormat.label}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenConcept(q.concept)}
                            title="Open Concept Deep-Dive Guide"
                            className="btn-tactile inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-secondary text-accent hover:border-accent border border-subtle"
                          >
                            <BookOpen className="w-3 h-3" />
                            <span>{q.concept}</span>
                          </button>
                          <span className="text-[11px] text-muted">
                            {(q.difficulty === 'Easy' ? q.tags.slice(0, 2) : q.tags).join(' · ')}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <span
                          className={`px-2.5 py-0.5 rounded-md text-xs font-medium whitespace-nowrap ${
                            q.difficulty === 'Easy'
                              ? 'badge-easy'
                              : q.difficulty === 'Medium'
                              ? 'badge-medium'
                              : 'badge-hard'
                          }`}
                        >
                          {q.difficulty}
                        </span>

                        <button
                          type="button"
                          onClick={() => onOpenQuestion(q)}
                          className={`btn-tactile px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap flex items-center gap-1.5 ${
                            isSolved
                              ? 'border border-success/40 text-success hover:bg-success/10'
                              : 'bg-accent text-accent-contrast hover:bg-accent-hover'
                          }`}
                        >
                          {isSolved ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Review</span>
                            </>
                          ) : (
                            'Solve'
                          )}
                        </button>
                      </div>
                    </motion.div>
                  </React.Fragment>
                );
              })}
            </div>
          )}

          {renderPaginationBar('bottom')}
          </div>
        </div>
      )}
    </div>
  );
};
