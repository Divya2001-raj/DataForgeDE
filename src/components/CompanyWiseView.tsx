import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  COMPANY_SECTIONS,
  COMPANY_WISE_PAGE_SIZE,
  CompanyRoleId,
  CompanySectionId,
  CompanyWiseFilterState,
  createDefaultCompanyWiseFilters,
  filterCompanyWiseEntries,
  getGoogleRoleSpec,
  getRoleQuestions,
  getRoleRelatedSubjectCounts,
  getRoleRelatedSubjects,
  getRoleRoundCounts,
  getRoleSectionCounts,
  GOOGLE_ROLES,
} from '../data/companyWise';
import { getCompanyRoleMcqs } from '../data/companyWiseMcqs';
import { CompanyWiseMcqPanel } from './CompanyWiseMcqPanel';
import { getQuestionProvenance, TIER1_COMPANIES } from '../data/careerTracks';
import { ALL_QUESTIONS } from '../data/questions';
import { getResolvedQuestionStatus } from '../utils/storage';
import {
  Difficulty,
  DsaPattern,
  Question,
  StudyConfidenceTag,
  StudyNote,
  TrackId,
  UserProgressState,
} from '../types/platform';
import {
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Layers,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';

interface CompanyWiseViewProps {
  selectedRoleId: CompanyRoleId;
  onSelectRole: (roleId: CompanyRoleId) => void;
  selectedRoundId: string | 'ALL';
  onSelectRound: (roundId: string | 'ALL') => void;
  selectedSectionId: CompanySectionId;
  onSelectSection: (sectionId: CompanySectionId) => void;
  selectedRoleRelatedSubjectId: string;
  onSelectRoleRelatedSubject: (subjectId: string) => void;
  filters: CompanyWiseFilterState;
  onChangeFilters: (
    updater: (prev: CompanyWiseFilterState) => CompanyWiseFilterState
  ) => void;
  onOpenQuestion: (question: Question) => void;
  onOpenConcept: (conceptName: string) => void;
  onOpenPattern: (pattern: DsaPattern) => void;
  onRecordMcqAnswer: (
    questionId: string,
    selectedIndex: number,
    correct: boolean
  ) => void;
  onResetMcqSet: (questionIds: string[]) => void;
  onSetQuestionConfidence: (
    questionId: string,
    tag: StudyConfidenceTag | null
  ) => void;
  onSavePersonalNote?: (note: StudyNote) => void;
  onScheduleRevisionReminder?: (payload: {
    questionId: string;
    title: string;
    trackId: TrackId;
    summary: string;
  }) => void;
  progress: UserProgressState;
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

export const CompanyWiseView: React.FC<CompanyWiseViewProps> = ({
  selectedRoleId,
  onSelectRole,
  selectedRoundId,
  onSelectRound,
  selectedSectionId,
  onSelectSection,
  selectedRoleRelatedSubjectId,
  onSelectRoleRelatedSubject,
  filters,
  onChangeFilters,
  onOpenQuestion,
  onOpenConcept,
  onOpenPattern,
  onRecordMcqAnswer,
  onResetMcqSet,
  onSetQuestionConfidence,
  onSavePersonalNote,
  onScheduleRevisionReminder,
  progress,
  savedScrollY = 0,
  shouldRestoreScroll = false,
  onDidRestoreScroll,
  lastOpenedQuestionId = null,
}) => {
  const [pageJumpInput, setPageJumpInput] = useState('');
  const [questionJumpInput, setQuestionJumpInput] = useState('');
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [activeCompanyId, setActiveCompanyId] = useState<string>('google');
  const [highlightedQuestionId, setHighlightedQuestionId] = useState<string | null>(
    lastOpenedQuestionId
  );

  const listTopRef = useRef<HTMLDivElement | null>(null);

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

  const solvedSet = useMemo(
    () => new Set(progress.solvedQuestionIds),
    [progress.solvedQuestionIds]
  );

  const activeRole = useMemo(
    () => getGoogleRoleSpec(selectedRoleId),
    [selectedRoleId]
  );

  const roleQuestions = useMemo(
    () => getRoleQuestions(selectedRoleId),
    [selectedRoleId]
  );

  const sectionCounts = useMemo(
    () => getRoleSectionCounts(selectedRoleId, solvedSet),
    [selectedRoleId, solvedSet]
  );

  const roundCounts = useMemo(
    () => getRoleRoundCounts(selectedRoleId, solvedSet),
    [selectedRoleId, solvedSet]
  );

  const roleMcqs = useMemo(
    () => getCompanyRoleMcqs(selectedRoleId),
    [selectedRoleId]
  );

  const roleMcqAnswered = useMemo(() => {
    const map = progress.mcqAnswers || {};
    let answered = 0;
    for (const q of roleMcqs) {
      if (map[q.id]) answered += 1;
    }
    return answered;
  }, [roleMcqs, progress.mcqAnswers]);

  const roleRelatedSubjects = useMemo(
    () => getRoleRelatedSubjects(selectedRoleId),
    [selectedRoleId]
  );

  const roleRelatedSubjectCounts = useMemo(
    () => getRoleRelatedSubjectCounts(selectedRoleId, solvedSet, selectedRoundId),
    [selectedRoleId, solvedSet, selectedRoundId]
  );

  const filteredEntries = useMemo(
    () =>
      filterCompanyWiseEntries(
        selectedRoleId,
        selectedRoundId,
        selectedSectionId,
        filters,
        progress,
        selectedRoleRelatedSubjectId
      ),
    [
      selectedRoleId,
      selectedRoundId,
      selectedSectionId,
      filters,
      progress,
      selectedRoleRelatedSubjectId,
    ]
  );

  const totalPages = Math.max(
    1,
    Math.ceil(filteredEntries.length / COMPANY_WISE_PAGE_SIZE)
  );
  const safePage = Math.min(Math.max(1, filters.page), totalPages);
  const startOffset = (safePage - 1) * COMPANY_WISE_PAGE_SIZE;
  const pagedEntries = filteredEntries.slice(
    startOffset,
    startOffset + COMPANY_WISE_PAGE_SIZE
  );
  const showingFrom = filteredEntries.length === 0 ? 0 : startOffset + 1;
  const showingTo = Math.min(
    startOffset + pagedEntries.length,
    filteredEntries.length
  );
  const pageWindow = buildPageWindow(safePage, totalPages);

  const activeRoundMeta =
    selectedRoundId !== 'ALL'
      ? activeRole.rounds.find((r) => r.id === selectedRoundId) || null
      : null;

  const activeSectionMeta =
    COMPANY_SECTIONS.find((s) => s.id === selectedSectionId) ||
    COMPANY_SECTIONS[0];

  const roleSolvedTotal = sectionCounts.all.solved;
  const roleTotal = sectionCounts.all.total;

  const moreFilterCount =
    (filters.statusFilter !== 'all' ? 1 : 0) +
    (filters.confidenceFilter !== 'ALL' ? 1 : 0);

  const setPage = (nextPage: number | ((prev: number) => number)) => {
    onChangeFilters((prev) => {
      const current = Math.min(Math.max(1, prev.page), totalPages);
      const resolved =
        typeof nextPage === 'function' ? nextPage(current) : nextPage;
      const clamped = Math.min(Math.max(1, resolved), totalPages);
      return { ...prev, page: clamped };
    });
  };

  const selectSingleDiff = (diff: 'ALL' | Difficulty) => {
    onChangeFilters((prev) => {
      if (diff === 'ALL') {
        return { ...prev, page: 1, selectedDiffs: [] };
      }
      const alreadyOnlyThis =
        prev.selectedDiffs.length === 1 && prev.selectedDiffs[0] === diff;
      return {
        ...prev,
        page: 1,
        selectedDiffs: alreadyOnlyThis ? [] : [diff],
      };
    });
  };

  const handlePageJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseInt(pageJumpInput.trim(), 10);
    if (!Number.isFinite(num)) return;
    setPage(Math.min(Math.max(1, num), totalPages));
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

    const jumpToIndex = (idx: number, targetQId: string, resetFilters: boolean) => {
      const targetPage = Math.floor(idx / COMPANY_WISE_PAGE_SIZE) + 1;
      if (resetFilters) {
        onChangeFilters(() => ({
          ...createDefaultCompanyWiseFilters(),
          page: targetPage,
        }));
      } else {
        setPage(targetPage);
      }
      setHighlightedQuestionId(targetQId);
      setQuestionJumpInput('');
      window.setTimeout(() => {
        const el = document.querySelector(`[data-companywise-qid="${targetQId}"]`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 80);
    };

    if (lcMatch) {
      const idx = filteredEntries.findIndex(
        (e) => e.question.leetcodeNumber === num
      );
      if (idx !== -1) {
        jumpToIndex(idx, filteredEntries[idx].question.id, false);
        return;
      }
      const allEntries = filterCompanyWiseEntries(
        selectedRoleId,
        selectedRoundId,
        selectedSectionId,
        createDefaultCompanyWiseFilters(),
        progress,
        selectedRoleRelatedSubjectId
      );
      const allIdx = allEntries.findIndex(
        (e) => e.question.leetcodeNumber === num
      );
      if (allIdx !== -1) {
        jumpToIndex(allIdx, allEntries[allIdx].question.id, true);
      }
      return;
    }

    const byList = filteredEntries.findIndex((e) => e.listIndex === num);
    if (byList !== -1) {
      jumpToIndex(byList, filteredEntries[byList].question.id, false);
      return;
    }
    const byFallback = filteredEntries.findIndex(
      (e) => e.question.leetcodeNumber === num || e.question.number === num
    );
    if (byFallback !== -1) {
      jumpToIndex(byFallback, filteredEntries[byFallback].question.id, false);
    }
  };

  const renderPaginationBar = (position: 'top' | 'bottom') => (
    <div
      className={`px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs tabular-nums bg-secondary/40 ${
        position === 'top' ? 'border-b border-subtle' : 'border-t border-subtle'
      }`}
    >
      <div className="flex items-center gap-2 text-muted">
        <span>
          Showing <strong className="text-primary">{showingFrom}–{showingTo}</strong> of{' '}
          <strong className="text-primary">{filteredEntries.length}</strong> real Google questions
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
                <span key={`cw-ell-${position}-${idx}`} className="px-1.5 text-muted font-mono">
                  …
                </span>
              ) : (
                <button
                  key={`cw-pg-${position}-${entry}`}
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
          <label htmlFor={`cw-page-jump-${position}`} className="sr-only">
            Jump to page
          </label>
          <input
            id={`cw-page-jump-${position}`}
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
            className="btn-tactile px-2 py-1 rounded-md border border-subtle bg-card hover:border-accent text-[11px] font-medium text-primary whitespace-nowrap shrink-0"
          >
            Go
          </button>
        </form>

        <form onSubmit={handleQuestionJumpSubmit} className="flex items-center gap-1">
          <label htmlFor={`cw-q-jump-${position}`} className="sr-only">
            Jump to question number
          </label>
          <input
            id={`cw-q-jump-${position}`}
            type="text"
            value={questionJumpInput}
            onChange={(e) => setQuestionJumpInput(e.target.value)}
            placeholder="List # or LC#"
            title="Enter sequential List # (e.g. 12) or LC # (e.g. lc185)"
            className="w-28 px-2 py-1 text-[11px] font-mono rounded-md border border-subtle bg-card text-primary focus:outline-none focus:border-accent"
          />
          <button
            type="submit"
            className="btn-tactile px-2 py-1 rounded-md border border-subtle bg-card hover:border-accent text-[11px] font-medium text-accent whitespace-nowrap shrink-0"
          >
            Find #
          </button>
        </form>
      </div>
    </div>
  );

  const selectedPeerCompany = useMemo(
    () => TIER1_COMPANIES.find((c) => c.id === activeCompanyId) || TIER1_COMPANIES[0],
    [activeCompanyId]
  );

  const peerCompanyQuestions = useMemo(() => {
    if (activeCompanyId === 'google') return [];
    const kws = selectedPeerCompany.matchKeywords;
    return ALL_QUESTIONS.filter((q) => {
      const hay = `${q.company} ${q.title} ${q.concept} ${q.tags.join(' ')}`.toLowerCase();
      return kws.some((kw) => hay.includes(kw));
    }).slice(0, 60);
  }, [activeCompanyId, selectedPeerCompany]);

  return (
    <div className="space-y-5">
      {/* 12 Tier-1 Companies Selector Strip */}
      <div className="clay-card p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-extrabold text-primary">
            <Building2 className="w-4 h-4 text-accent" />
            <span>Tier-1 Company Banks (12 Companies · Transparent Provenance)</span>
          </div>
          <span className="text-[11px] text-muted">
            Candidate-Reported · Original Practice · Architecture Exercises
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {TIER1_COMPANIES.map((c) => {
            const active = activeCompanyId === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveCompanyId(c.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                  active ? 'clay-btn-coral' : 'clay-pill text-primary'
                }`}
              >
                {c.shortName}
              </button>
            );
          })}
        </div>
      </div>

      {activeCompanyId !== 'google' ? (
        <div className="space-y-4">
          <div className="clay-card p-5 space-y-2 relative overflow-hidden">
            <div
              className="absolute inset-x-0 top-0 h-1"
              style={{ backgroundColor: selectedPeerCompany.accentBg }}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div>
                <span className="px-2.5 py-0.5 rounded-full bg-secondary border border-subtle text-[10px] font-bold text-muted">
                  {selectedPeerCompany.tierLabel} · {selectedPeerCompany.roundCount} Rounds
                </span>
                <h2 className="font-display text-xl font-extrabold text-primary mt-1">
                  {selectedPeerCompany.name} — Role &amp; Technical Bank
                </h2>
              </div>
              <span className="px-3 py-1 rounded-full bg-secondary border border-subtle text-xs font-mono font-bold text-primary tabular-nums">
                {peerCompanyQuestions.length} Mapped Questions
              </span>
            </div>
            <p className="text-xs text-primary font-medium">
              {selectedPeerCompany.interviewFormat}
            </p>
            <p className="text-xs text-muted">{selectedPeerCompany.signatureFocus}</p>
          </div>

          <div className="clay-card divide-y divide-subtle overflow-hidden">
            {peerCompanyQuestions.map((q, idx) => {
              const isSolved = solvedSet.has(q.id);
              const prov = getQuestionProvenance(q);
              const status = getResolvedQuestionStatus(progress, q.id);
              return (
                <div
                  key={q.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-secondary/35"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted tabular-nums">
                      <span className="font-mono font-bold text-accent">
                        #{String(idx + 1).padStart(3, '0')}
                      </span>
                      <span>{q.company}</span>
                      <span>·</span>
                      <span className="px-2 py-0.5 rounded-full bg-secondary border border-subtle text-[10px] font-bold text-primary">
                        {prov.label}
                      </span>
                      {status !== 'Not Started' && (
                        <span className="px-2 py-0.5 rounded-full badge-easy text-[10px] font-bold">
                          {status}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenQuestion(q)}
                      className="text-left text-sm font-bold text-primary hover:text-accent cursor-pointer"
                    >
                      {q.title}
                    </button>
                    <p className="text-[11px] text-muted">
                      {q.concept} · {q.tags.slice(0, 4).join(' · ')}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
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
                      className="clay-btn-coral px-3.5 py-1.5 text-xs font-bold cursor-pointer"
                    >
                      {isSolved ? 'Review' : 'Solve'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
      <>
      {/* Header & 2-Role Switcher */}
      <div className="clay-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted">
              <Building2 className="w-3.5 h-3.5 text-accent shrink-0" />
              <span>CompanyWise · Google</span>
            </div>
            <h1 className="text-lg sm:text-xl font-bold text-primary mt-0.5">
              Google — {activeRole.title}
            </h1>
            <p className="text-xs text-muted mt-0.5">{activeRole.tagline}</p>
          </div>

          <div className="text-right tabular-nums shrink-0">
            <div className="text-xl sm:text-2xl font-bold font-mono text-primary">
              {roleSolvedTotal}
              <span className="text-muted text-base font-normal">/{roleTotal}</span>
            </div>
            <div className="text-[11px] text-muted">
              Verified Google Questions Solved
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-subtle">
          {GOOGLE_ROLES.map((role) => {
            const isSelected = role.id === selectedRoleId;
            const roleQs = getRoleQuestions(role.id);
            const roleSolved = roleQs.filter((q) => solvedSet.has(q.id)).length;
            return (
              <button
                key={role.id}
                type="button"
                onClick={() => onSelectRole(role.id)}
                className={`text-left p-3.5 rounded-xl border transition-colors flex items-start justify-between gap-3 ${
                  isSelected
                    ? 'border-accent bg-secondary text-primary'
                    : 'border-subtle bg-canvas hover:border-accent/60 text-primary'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-primary">
                      {role.title}
                    </span>
                    <span className="text-[11px] font-mono text-muted whitespace-nowrap">
                      {role.targetLevels}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted mt-1 line-clamp-2 leading-relaxed">
                    {role.rounds.map((r) => `${r.order}. ${r.shortLabel.replace(/^R\d+\s·\s/, '')}`).join(' → ')}
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-accent tabular-nums shrink-0 whitespace-nowrap">
                  {roleSolved}/{roleQs.length}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Ordered Interview Rounds */}
      <section className="rounded-xl border border-subtle bg-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-accent" />
            <span>{activeRole.title} · Interview Rounds (In Order)</span>
          </h2>

          {selectedRoundId !== 'ALL' && (
            <button
              type="button"
              onClick={() => onSelectRound('ALL')}
              className="btn-tactile px-2.5 py-1 rounded-lg border border-subtle bg-canvas hover:border-accent text-xs font-medium text-primary whitespace-nowrap shrink-0"
            >
              Show All 5 Rounds ({roleTotal})
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {activeRole.rounds.map((round) => {
            const counts = roundCounts[round.id] || { total: 0, solved: 0 };
            const active = selectedRoundId === round.id;
            return (
              <button
                key={round.id}
                type="button"
                onClick={() => onSelectRound(active ? 'ALL' : round.id)}
                className={`text-left p-3 rounded-xl border transition-colors flex flex-col justify-between gap-2 ${
                  active
                    ? 'border-accent bg-secondary text-primary'
                    : 'border-subtle bg-canvas hover:border-accent/60 text-primary'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                    <span className={active ? 'font-semibold text-accent' : 'text-muted'}>
                      Round {String(round.order).padStart(2, '0')} · {round.duration}
                    </span>
                    <span className="font-semibold text-primary">
                      {counts.solved}/{counts.total}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-primary leading-snug">
                    {round.title}
                  </div>
                  <p className="text-[11px] text-muted leading-relaxed line-clamp-3">
                    {round.focus}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {activeRoundMeta && (
          <div className="pt-2.5 border-t border-subtle text-xs">
            <span className="font-semibold text-accent">
              Round {activeRoundMeta.order} Signals:
            </span>{' '}
            <span className="text-muted">
              {activeRoundMeta.signals.join(' · ')}
            </span>
          </div>
        )}
      </section>

      {/* Sections, Role-Related Subject Sub-Tabs & Calm Search / Filter Toolbar */}
      <div className="rounded-xl border border-subtle bg-card p-4 space-y-3 relative">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted">
            Sections
          </span>
          <span className="text-[11px] text-muted">
            {activeSectionMeta.description}
          </span>
        </div>

        <div
          role="tablist"
          aria-label="CompanyWise Role Sections"
          className="flex flex-wrap items-center gap-1.5"
        >
          {COMPANY_SECTIONS.map((sec) => {
            const cnt =
              sec.id === '100-mcqs'
                ? { solved: roleMcqAnswered, total: roleMcqs.length }
                : sectionCounts[sec.id] || { total: 0, solved: 0 };
            const active = selectedSectionId === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectSection(sec.id)}
                className={`btn-tactile px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 tabular-nums ${
                  active
                    ? 'bg-accent text-accent-contrast border-accent font-semibold'
                    : 'bg-canvas border-subtle text-primary hover:border-accent'
                }`}
              >
                <span>{sec.shortLabel}</span>
                <span
                  className={`font-mono text-[11px] ${
                    active ? 'opacity-90' : 'text-muted'
                  }`}
                >
                  {cnt.solved}/{cnt.total}
                </span>
              </button>
            );
          })}
        </div>

        {/* Dedicated Role-Related Subject Sub-Tabs */}
        {selectedSectionId === 'role-related' && (
          <div className="pt-2.5 border-t border-subtle space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                {activeRole.shortTitle} · Role Related Subjects
              </span>
              <span className="text-[11px] text-muted">
                {roleRelatedSubjects.find((s) => s.id === selectedRoleRelatedSubjectId)
                  ?.description || roleRelatedSubjects[0]?.description}
              </span>
            </div>

            <div
              role="tablist"
              aria-label="Role Related Subjects"
              className="flex flex-wrap items-center gap-1.5"
            >
              {roleRelatedSubjects.map((sub) => {
                const cnt = roleRelatedSubjectCounts[sub.id] || { total: 0, solved: 0 };
                const active = selectedRoleRelatedSubjectId === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onSelectRoleRelatedSubject(sub.id)}
                    className={`btn-tactile px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 tabular-nums ${
                      active
                        ? 'bg-accent text-accent-contrast border-accent font-semibold'
                        : 'bg-canvas border-subtle text-primary hover:border-accent'
                    }`}
                  >
                    <span>{sub.shortLabel}</span>
                    <span
                      className={`font-mono text-[11px] ${
                        active ? 'opacity-90' : 'text-muted'
                      }`}
                    >
                      {cnt.solved}/{cnt.total}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Calm Search Bar + Difficulty Pills + Collapsible More Filters Popover */}
        {selectedSectionId !== '100-mcqs' && (
          <div className="pt-2.5 border-t border-subtle flex flex-wrap items-center gap-2.5 relative">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={filters.searchQuery}
                onChange={(e) => {
                  const val = e.target.value;
                  onChangeFilters((prev) => ({
                    ...prev,
                    searchQuery: val,
                    page: 1,
                  }));
                }}
                placeholder="Search #, LC#, title, alternate names, concept, or tags..."
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-subtle bg-canvas text-primary focus:outline-none focus:border-accent"
              />
            </div>

            <div
              className="flex items-center gap-1 p-0.5 rounded-lg border border-subtle bg-canvas"
              role="group"
              aria-label="Filter by Difficulty"
            >
              {(['ALL', 'Easy', 'Medium', 'Hard'] as const).map((d) => {
                const active =
                  d === 'ALL'
                    ? filters.selectedDiffs.length === 0
                    : filters.selectedDiffs.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => selectSingleDiff(d)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? d === 'ALL'
                          ? 'bg-accent text-accent-contrast'
                          : d === 'Easy'
                          ? 'badge-easy'
                          : d === 'Medium'
                          ? 'badge-medium'
                          : 'badge-hard'
                        : 'text-muted hover:text-primary border border-transparent'
                    }`}
                  >
                    {d === 'ALL' ? 'All' : d}
                  </button>
                );
              })}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowMoreFilters((v) => !v)}
                aria-expanded={showMoreFilters}
                className={`btn-tactile px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  showMoreFilters || moreFilterCount > 0
                    ? 'border-accent text-accent bg-secondary'
                    : 'border-subtle bg-canvas text-primary hover:border-accent'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>More Filters</span>
                {moreFilterCount > 0 && (
                  <span className="font-mono text-[11px] font-semibold">
                    ({moreFilterCount})
                  </span>
                )}
              </button>

              {showMoreFilters && (
                <>
                  <div
                    aria-hidden="true"
                    onClick={() => setShowMoreFilters(false)}
                    className="fixed inset-0 z-30"
                  />
                  <div className="absolute right-0 mt-2 w-72 rounded-xl border border-subtle bg-card shadow-soft p-3.5 space-y-3.5 z-40 text-xs">
                    <div className="flex items-center justify-between pb-2 border-b border-subtle">
                      <span className="font-semibold text-primary">More Filters</span>
                      <button
                        type="button"
                        onClick={() => setShowMoreFilters(false)}
                        aria-label="Close filters"
                        className="text-muted hover:text-primary"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-[11px] font-medium text-muted">Status</div>
                      <div className="grid grid-cols-3 gap-1 p-0.5 rounded-lg border border-subtle bg-canvas">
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
                            className={`px-2 py-1 rounded-md capitalize font-medium transition-colors ${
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

                    <div className="space-y-1.5">
                      <label
                        htmlFor="cw-confidence-select"
                        className="block text-[11px] font-medium text-muted"
                      >
                        Confidence Tag
                      </label>
                      <select
                        id="cw-confidence-select"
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

                    {moreFilterCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          onChangeFilters((prev) => ({
                            ...prev,
                            statusFilter: 'all',
                            confidenceFilter: 'ALL',
                            page: 1,
                          }));
                        }}
                        className="w-full py-1.5 rounded-lg border border-subtle text-muted hover:text-primary text-[11px] font-medium"
                      >
                        Reset Extra Filters
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Dedicated 100 MCQs View OR Paginated Real Google Question List */}
      {selectedSectionId === '100-mcqs' ? (
        <CompanyWiseMcqPanel
          roleId={selectedRoleId}
          progress={progress}
          onRecordMcqAnswer={onRecordMcqAnswer}
          onResetMcqSet={onResetMcqSet}
          onSetQuestionConfidence={onSetQuestionConfidence}
          onSavePersonalNote={onSavePersonalNote}
          onScheduleRevisionReminder={onScheduleRevisionReminder}
        />
      ) : (
        <div
          ref={listTopRef}
          className="rounded-xl border border-subtle bg-card overflow-hidden"
        >
          {renderPaginationBar('top')}

          {pagedEntries.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-2">
              <p className="text-sm font-medium text-primary">
                No reported Google questions match the active filters
              </p>
              <button
                type="button"
                onClick={() => {
                  onSelectRound('ALL');
                  onSelectSection('all');
                  onSelectRoleRelatedSubject('all');
                  onChangeFilters(() => createDefaultCompanyWiseFilters());
                }}
                className="btn-tactile mt-2 px-4 py-2 text-xs font-semibold rounded-lg bg-accent text-accent-contrast hover:bg-accent-hover"
              >
                Reset Round, Section &amp; Filters
              </button>
            </div>
          ) : (
            <div className="divide-y divide-subtle">
              {pagedEntries.map((entry, idx) => {
                const q = entry.question;
                const isSolved = solvedSet.has(q.id);
                const isHighlighted = highlightedQuestionId === q.id;
                const isDsaTrack = q.trackId === 'dsa' || q.trackId === 'leetneet';

                return (
                  <motion.div
                    key={q.id}
                    data-companywise-qid={q.id}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.14, delay: Math.min(0.12, idx * 0.01) }}
                    className={`px-5 py-4 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isHighlighted ? 'bg-secondary' : 'hover:bg-secondary/45'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted tabular-nums">
                        <span className="font-mono font-semibold text-accent">
                          #{String(entry.listIndex).padStart(3, '0')}
                        </span>
                        {q.leetcodeNumber && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-primary">
                              LC #{q.leetcodeNumber}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{entry.roundShortLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{entry.sectionLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{entry.trackShortName}</span>
                        {progress.questionConfidence?.[q.id] && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-accent">
                              {progress.questionConfidence[q.id]}
                            </span>
                          </>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenQuestion(q)}
                        className="text-left text-sm font-semibold text-primary hover:text-accent transition-colors flex items-center gap-1.5 w-full"
                      >
                        {isSolved && (
                          <Check className="w-3.5 h-3.5 text-success shrink-0" />
                        )}
                        <span>{q.title}</span>
                      </button>

                      {q.alternateTitles && q.alternateTitles.length > 0 && (
                        <p className="text-[11px] text-muted leading-relaxed">
                          <span className="font-medium text-primary/75">
                            Also known as:
                          </span>{' '}
                          {q.alternateTitles.join(' · ')}
                        </p>
                      )}

                      {entry.buildsOn && (
                        <p className="text-[11px] text-muted leading-relaxed">
                          Continues from{' '}
                          <button
                            type="button"
                            onClick={() => {
                              const target = roleQuestions.find(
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

                      <div className="pt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                        {isDsaTrack && q.dsaPattern ? (
                          <button
                            type="button"
                            onClick={() => onOpenPattern(q.dsaPattern!)}
                            className="hover:text-accent transition-colors font-medium text-primary/80"
                          >
                            {q.dsaPattern}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onOpenConcept(q.concept)}
                            className="inline-flex items-center gap-1 hover:text-accent transition-colors font-medium text-primary/80"
                          >
                            <BookOpen className="w-3 h-3 text-muted" />
                            <span>{q.concept}</span>
                          </button>
                        )}
                        {q.tags.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{q.tags.join(' · ')}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span
                        className={`px-2.5 py-0.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 ${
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
                        className={`btn-tactile px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                          isSolved
                            ? 'border border-subtle bg-canvas text-primary hover:border-accent'
                            : 'bg-accent text-accent-contrast hover:bg-accent-hover'
                        }`}
                      >
                        {isSolved ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-success" />
                            <span>Review</span>
                          </>
                        ) : (
                          <span>Solve</span>
                        )}
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}

          {renderPaginationBar('bottom')}
        </div>
      )}
      </>
      )}
    </div>
  );
};

