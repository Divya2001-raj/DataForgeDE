import React, { useEffect, useMemo, useState } from 'react';
import { TRACKS } from '../data/tracks';
import {
  ALL_MCQ_QUESTIONS,
  ALL_MCQ_SETS,
  getMcqSetsForTrack,
} from '../data/mcq';
import {
  Difficulty,
  McqQuestion,
  McqSet,
  StudyNote,
  TrackId,
  UserProgressState,
} from '../types/platform';
import {
  QuestionMentorPanel,
  QuestionMentorQuickBar,
  QuestionMentorTrigger,
} from './QuestionMentorPanel';
import { QuestionMentorContext } from '../services/aiAgentsService';
import {
  addDaysToIso,
  addStudyNote,
  getTodayIso,
  loadProgress,
  saveProgress,
  upsertCustomCalendarEvent,
} from '../utils/storage';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  HelpCircle,
  Layers,
  LayoutGrid,
  ListChecks,
  RotateCcw,
  Sparkles,
  Terminal,
  XCircle,
} from 'lucide-react';

interface McqBankViewProps {
  progress: UserProgressState;
  selectedTrackId: TrackId;
  onSelectTrack: (trackId: TrackId) => void;
  onRecordMcqAnswer: (
    questionId: string,
    selectedIndex: number,
    correct: boolean
  ) => void;
  onResetMcqSet: (questionIds: string[]) => void;
  onMarkMcqBriefingRead: (setId: string, read?: boolean) => void;
  onAskCopilot: (prompt: string) => void;
  onActiveQuestionChange?: (
    question: McqQuestion | null,
    setMeta: McqSet | null
  ) => void;
  onSavePersonalNote?: (note: StudyNote) => void;
  onScheduleRevisionReminder?: (payload: {
    questionId: string;
    title: string;
    trackId: TrackId;
    summary: string;
  }) => void;
}

type StatusFilter = 'all' | 'unanswered' | 'incorrect' | 'correct';
type DifficultyFilter = 'All' | Difficulty;

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

function renderFormattedText(text: string): React.ReactNode {
  if (!text) return null;
  const normalized = text.replace(/^#{1,6}\s+/gm, '');
  const segments = normalized.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return segments.map((seg, idx) => {
    if (seg.startsWith('`') && seg.endsWith('`') && seg.length >= 2) {
      return (
        <code
          key={idx}
          className="font-mono text-[0.9em] px-1.5 py-0.5 rounded bg-elevated border border-subtle text-primary"
        >
          {seg.slice(1, -1)}
        </code>
      );
    }
    if (seg.startsWith('**') && seg.endsWith('**') && seg.length >= 4) {
      return (
        <strong key={idx} className="font-semibold text-primary">
          {seg.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{seg.replace(/`/g, '').replace(/\*\*/g, '')}</React.Fragment>;
  });
}

export const McqBankView: React.FC<McqBankViewProps> = ({
  progress,
  selectedTrackId,
  onSelectTrack,
  onRecordMcqAnswer,
  onResetMcqSet,
  onMarkMcqBriefingRead,
  onAskCopilot,
  onActiveQuestionChange,
  onSavePersonalNote,
  onScheduleRevisionReminder,
}) => {
  const mcqAnswers = progress.mcqAnswers || {};
  const readBriefingSetIds = useMemo(
    () => new Set(progress.readMcqBriefingSetIds || []),
    [progress.readMcqBriefingSetIds]
  );

  const trackSets = useMemo(
    () => getMcqSetsForTrack(selectedTrackId),
    [selectedTrackId]
  );

  const [selectedSetId, setSelectedSetId] = useState<string>(
    () => trackSets[0]?.id || ALL_MCQ_SETS[0]?.id || ''
  );
  const [activeQuestionIndex, setActiveQuestionIndex] = useState(0);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [difficultyFilter, setDifficultyFilter] =
    useState<DifficultyFilter>('All');
  const [briefingOpen, setBriefingOpen] = useState(true);
  const [heatmapOpen, setHeatmapOpen] = useState(true);
  const [hoveredHeatmapSetId, setHoveredHeatmapSetId] = useState<string | null>(
    null
  );
  const [confirmResetSetId, setConfirmResetSetId] = useState<string | null>(
    null
  );
  const [mentorOpen, setMentorOpen] = useState(false);
  const [pendingMentorTrigger, setPendingMentorTrigger] = useState<QuestionMentorTrigger | null>(
    null
  );

  // Sync active set whenever selectedTrackId changes
  useEffect(() => {
    if (trackSets.length === 0) return;
    if (!trackSets.some((s) => s.id === selectedSetId)) {
      setSelectedSetId(trackSets[0].id);
      setActiveQuestionIndex(0);
      setConfirmResetSetId(null);
    }
  }, [trackSets, selectedSetId]);

  const activeSet = useMemo(
    () =>
      trackSets.find((s) => s.id === selectedSetId) ||
      trackSets[0] ||
      ALL_MCQ_SETS[0],
    [trackSets, selectedSetId]
  );

  const activeTrackMeta = useMemo(
    () => TRACKS.find((t) => t.id === selectedTrackId) || TRACKS[0],
    [selectedTrackId]
  );

  const matchesFilters = (q: McqQuestion): boolean => {
    if (difficultyFilter !== 'All' && q.difficulty !== difficultyFilter) {
      return false;
    }
    const ans = mcqAnswers[q.id];
    if (statusFilter === 'unanswered') return !ans;
    if (statusFilter === 'correct') return Boolean(ans && ans.correct);
    if (statusFilter === 'incorrect') return Boolean(ans && !ans.correct);
    return true;
  };

  const filteredQuestions = useMemo(() => {
    if (!activeSet) return [];
    return activeSet.questions.filter(matchesFilters);
  }, [activeSet, difficultyFilter, statusFilter, mcqAnswers]);

  // Keep activeQuestionIndex aligned with filteredQuestions when filters change
  useEffect(() => {
    if (!activeSet) return;
    const currentQ = activeSet.questions[activeQuestionIndex];
    if (!currentQ || !matchesFilters(currentQ)) {
      if (filteredQuestions.length > 0) {
        const firstIdx = activeSet.questions.findIndex(
          (q) => q.id === filteredQuestions[0].id
        );
        if (firstIdx >= 0) setActiveQuestionIndex(firstIdx);
      }
    }
  }, [activeSet, statusFilter, difficultyFilter]);

  const activeQuestion: McqQuestion | null = useMemo(() => {
    if (!activeSet || filteredQuestions.length === 0) return null;
    const candidate = activeSet.questions[activeQuestionIndex];
    if (candidate && matchesFilters(candidate)) return candidate;
    return filteredQuestions[0];
  }, [activeSet, activeQuestionIndex, filteredQuestions]);

  // Notify parent of active question for Study AI Copilot context
  useEffect(() => {
    if (onActiveQuestionChange) {
      onActiveQuestionChange(activeQuestion, activeSet || null);
    }
  }, [activeQuestion, activeSet, onActiveQuestionChange]);

  useEffect(() => {
    return () => {
      if (onActiveQuestionChange) {
        onActiveQuestionChange(null, null);
      }
    };
  }, [onActiveQuestionChange]);

  // Global & Set telemetry
  const globalStats = useMemo(() => {
    let answered = 0;
    let correct = 0;
    for (const q of ALL_MCQ_QUESTIONS) {
      const rec = mcqAnswers[q.id];
      if (rec) {
        answered++;
        if (rec.correct) correct++;
      }
    }
    const accuracy = answered > 0 ? Math.round((correct / answered) * 100) : 0;
    return {
      total: ALL_MCQ_QUESTIONS.length,
      answered,
      correct,
      accuracy,
    };
  }, [mcqAnswers]);

  const activeSetStats = useMemo(() => {
    if (!activeSet) return { answered: 0, correct: 0, total: 0 };
    let answered = 0;
    let correct = 0;
    for (const q of activeSet.questions) {
      const rec = mcqAnswers[q.id];
      if (rec) {
        answered++;
        if (rec.correct) correct++;
      }
    }
    return { answered, correct, total: activeSet.questions.length };
  }, [activeSet, mcqAnswers]);

  // 50-set mastery heatmap dataset
  const heatmapSets = useMemo(() => {
    const trackMap = new Map(TRACKS.map((t) => [t.id, t]));
    return ALL_MCQ_SETS.map((set) => {
      const total = set.questions.length;
      let answered = 0;
      let correct = 0;
      for (const q of set.questions) {
        const rec = mcqAnswers[q.id];
        if (rec) {
          answered++;
          if (rec.correct) correct++;
        }
      }
      const completed = total > 0 && answered === total;
      const masteryPct = total > 0 ? Math.round((correct / total) * 100) : 0;
      const tier: 'unstarted' | 'low' | 'medium' | 'high' =
        answered === 0
          ? 'unstarted'
          : masteryPct <= 50
          ? 'low'
          : masteryPct <= 80
          ? 'medium'
          : 'high';
      const trackMeta = trackMap.get(set.trackId);
      return {
        set,
        trackMeta,
        total,
        answered,
        correct,
        completed,
        masteryPct,
        tier,
      };
    });
  }, [mcqAnswers]);

  const heatmapSummary = useMemo(() => {
    let completedSets = 0;
    let inProgressSets = 0;
    let highMasterySets = 0;
    for (const item of heatmapSets) {
      if (item.completed) completedSets++;
      else if (item.answered > 0) inProgressSets++;
      if (item.tier === 'high') highMasterySets++;
    }
    return { completedSets, inProgressSets, highMasterySets };
  }, [heatmapSets]);

  const inspectedHeatmapItem = useMemo(() => {
    const targetId = hoveredHeatmapSetId || activeSet?.id;
    return (
      heatmapSets.find((item) => item.set.id === targetId) || heatmapSets[0]
    );
  }, [heatmapSets, hoveredHeatmapSetId, activeSet?.id]);

  const handleSelectSet = (setId: string) => {
    setSelectedSetId(setId);
    setActiveQuestionIndex(0);
    setConfirmResetSetId(null);
  };

  const handleStepFiltered = (delta: number) => {
    if (!activeQuestion || filteredQuestions.length === 0 || !activeSet) return;
    const curFilteredPos = filteredQuestions.findIndex(
      (q) => q.id === activeQuestion.id
    );
    const nextFilteredPos = curFilteredPos + delta;
    if (nextFilteredPos >= 0 && nextFilteredPos < filteredQuestions.length) {
      const targetQ = filteredQuestions[nextFilteredPos];
      const rawIdx = activeSet.questions.findIndex((q) => q.id === targetQ.id);
      if (rawIdx >= 0) setActiveQuestionIndex(rawIdx);
    }
  };

  const handleJumpToNextUnansweredOrNext = () => {
    if (!activeSet || !activeQuestion) return;
    const curRawIdx = activeSet.questions.findIndex(
      (q) => q.id === activeQuestion.id
    );
    // Look forward in filteredQuestions first
    const curFilteredPos = filteredQuestions.findIndex(
      (q) => q.id === activeQuestion.id
    );
    if (
      curFilteredPos >= 0 &&
      curFilteredPos + 1 < filteredQuestions.length
    ) {
      const nextQ = filteredQuestions[curFilteredPos + 1];
      const nextIdx = activeSet.questions.findIndex((q) => q.id === nextQ.id);
      if (nextIdx >= 0) {
        setActiveQuestionIndex(nextIdx);
        return;
      }
    }
    // Otherwise advance to next set in this track if available
    const curSetIdx = trackSets.findIndex((s) => s.id === activeSet.id);
    if (curSetIdx >= 0 && curSetIdx + 1 < trackSets.length) {
      setStatusFilter('all');
      setDifficultyFilter('All');
      setSelectedSetId(trackSets[curSetIdx + 1].id);
      setActiveQuestionIndex(0);
      return;
    }
    // Otherwise wrap to Q1 if not on Q1
    if (curRawIdx > 0) {
      setActiveQuestionIndex(0);
    }
  };

  const handleAskQuestionCopilot = () => {
    if (!activeQuestion || !activeSet) return;
    const ans = mcqAnswers[activeQuestion.id];
    const letterChosen = ans ? OPTION_LETTERS[ans.selectedIndex] : 'None yet';
    const prompt = [
      `Help me master this Data Engineering MCQ from "${activeSet.title}" (${activeTrackMeta.shortName}):`,
      `Concept: ${activeQuestion.conceptTag} (${activeQuestion.difficulty})`,
      `Scenario: ${activeQuestion.scenarioPrompt}`,
      activeQuestion.codeSnippet
        ? `Code:\n\`\`\`${activeQuestion.codeLanguage || 'text'}\n${activeQuestion.codeSnippet}\n\`\`\``
        : '',
      `My selected answer: ${letterChosen}. Walk me through the production intuition, why the wrong options break at scale, and how to answer the interviewer's follow-up: "${activeQuestion.debrief.interviewerFollowUp}"`,
    ]
      .filter(Boolean)
      .join('\n\n');
    onAskCopilot(prompt);
  };

  if (!activeSet) return null;

  const isBriefingRead = readBriefingSetIds.has(activeSet.id);
  const currentFilteredPos = activeQuestion
    ? filteredQuestions.findIndex((q) => q.id === activeQuestion.id)
    : -1;
  const activeAnswer = activeQuestion ? mcqAnswers[activeQuestion.id] : undefined;

  const activeMentorContext: QuestionMentorContext | null = activeQuestion
    ? {
        questionId: activeQuestion.id,
        kind: 'mcq',
        title: `Set #${String(activeSet.setNumber).padStart(2, '0')} Q${String(
          activeQuestion.numberInSet
        ).padStart(2, '0')} · ${activeQuestion.conceptTag}`,
        trackId: activeSet.trackId,
        trackLabel: `${activeTrackMeta.shortName} · ${activeSet.title}`,
        difficulty: activeQuestion.difficulty,
        concept: activeQuestion.conceptTag,
        prompt: activeQuestion.scenarioPrompt,
        activeWorkspaceTab: 'mcq',
        userCodeOrQuery: activeQuestion.codeSnippet,
        selectedMcqOption: activeAnswer
          ? `${OPTION_LETTERS[activeAnswer.selectedIndex]}: ${
              activeQuestion.options[activeAnswer.selectedIndex]
            }`
          : undefined,
        mcqDebriefSummary: activeAnswer
          ? `${activeQuestion.debrief.whyCorrectWorks} | ${
              activeQuestion.debrief.whyOptionsFail[activeAnswer.selectedIndex] || ''
            }`
          : undefined,
        followUpQuestion: activeQuestion.debrief.interviewerFollowUp,
      }
    : null;

  const handleSaveNoteSafe = (note: StudyNote) => {
    if (onSavePersonalNote) {
      onSavePersonalNote(note);
      return;
    }
    const next = addStudyNote(loadProgress(), note);
    saveProgress(next);
  };

  const handleScheduleRevisionSafe = (payload: {
    questionId: string;
    title: string;
    trackId: TrackId;
    summary: string;
  }) => {
    if (onScheduleRevisionReminder) {
      onScheduleRevisionReminder(payload);
      return;
    }
    const tomorrow = addDaysToIso(getTodayIso(), 1);
    const next = upsertCustomCalendarEvent(loadProgress(), {
      id: `rev-${payload.questionId}-${tomorrow}`,
      title: `Revise: ${payload.title}`,
      date: tomorrow,
      category: 'reminder',
      completed: false,
      notes: payload.summary,
      linkedTrackId: payload.trackId,
      createdAt: new Date().toISOString(),
    });
    saveProgress(next);
  };

  return (
    <div className="space-y-5">
      {/* Top Control & Telemetry Strip */}
      <section className="rounded-xl border border-subtle bg-card p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted tabular-nums">
              <span className="font-semibold text-accent">
                📝 Interview-Grade MCQ Bank
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {ALL_MCQ_SETS.length} Sets × 20 Questions (
                {ALL_MCQ_QUESTIONS.length.toLocaleString()} Total)
              </span>
              <span aria-hidden="true">·</span>
              <span>{TRACKS.filter((t) => getMcqSetsForTrack(t.id).length > 0).length} Tracks</span>
            </div>
            <h1 className="font-display text-lg sm:text-xl font-bold text-primary tracking-tight">
              Production Scenario Drills &amp; Hiring Committee Debriefs
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums shrink-0">
            <div className="rounded-lg border border-subtle bg-elevated px-3.5 py-2 flex items-center gap-3">
              <div>
                <div className="text-[11px] text-muted">Answered</div>
                <div className="font-mono font-bold text-primary">
                  {globalStats.answered.toLocaleString()} /{' '}
                  {globalStats.total.toLocaleString()}
                </div>
              </div>
              <div className="h-6 w-px bg-subtle" />
              <div>
                <div className="text-[11px] text-muted">Correct</div>
                <div className="font-mono font-bold text-emerald-700 dark:text-[#10B981]">
                  {globalStats.correct.toLocaleString()}
                </div>
              </div>
              <div className="h-6 w-px bg-subtle" />
              <div>
                <div className="text-[11px] text-muted">Accuracy</div>
                <div className="font-mono font-bold text-accent">
                  {globalStats.accuracy}%
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="pt-3 border-t border-subtle flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {/* Status Segmented Control */}
            <div
              role="group"
              aria-label="Filter by answer status"
              className="flex items-center p-0.5 rounded-lg border border-subtle bg-canvas text-xs"
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'unanswered', label: 'Unanswered' },
                  { id: 'incorrect', label: 'Incorrect' },
                  { id: 'correct', label: 'Correct' },
                ] as const
              ).map((tab) => {
                const active = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-accent text-accent-contrast font-semibold'
                        : 'text-muted hover:text-primary'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Difficulty Segmented Control */}
            <div
              role="group"
              aria-label="Filter by difficulty"
              className="flex items-center p-0.5 rounded-lg border border-subtle bg-canvas text-xs"
            >
              {(['All', 'Easy', 'Medium', 'Hard'] as const).map((diff) => {
                const active = difficultyFilter === diff;
                return (
                  <button
                    key={diff}
                    type="button"
                    onClick={() => setDifficultyFilter(diff)}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-elevated border border-subtle text-primary font-semibold'
                        : 'text-muted hover:text-primary'
                    }`}
                  >
                    {diff}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Reset Set Progress */}
          <div className="flex items-center gap-2">
            {activeSetStats.answered > 0 &&
              (confirmResetSetId === activeSet.id ? (
                <div className="flex items-center gap-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      onResetMcqSet(activeSet.questions.map((q) => q.id));
                      setConfirmResetSetId(null);
                      setActiveQuestionIndex(0);
                    }}
                    className="btn-tactile px-2.5 py-1 rounded-lg bg-danger text-white font-semibold whitespace-nowrap shrink-0"
                  >
                    Confirm Reset Set
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResetSetId(null)}
                    className="btn-tactile px-2.5 py-1 rounded-lg border border-subtle bg-canvas text-muted hover:text-primary font-medium whitespace-nowrap shrink-0"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmResetSetId(activeSet.id)}
                  className="btn-tactile px-3 py-1.5 rounded-lg border border-subtle bg-canvas text-xs font-medium text-muted hover:text-primary hover:border-accent flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Set #{String(activeSet.setNumber).padStart(2, '0')}</span>
                </button>
              ))}
          </div>
        </div>
      </section>

      {/* Dynamic-Count Mastery Progress Heatmap */}
      <section className="rounded-xl border border-subtle bg-card p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums min-w-0">
            <LayoutGrid className="w-4 h-4 text-accent shrink-0" />
            <h2 className="font-display text-sm font-bold text-primary">
              {ALL_MCQ_SETS.length}-Set Mastery Heatmap
            </h2>
            <span className="text-muted" aria-hidden="true">
              ·
            </span>
            <span className="font-mono font-semibold text-primary">
              {heatmapSummary.completedSets}/{ALL_MCQ_SETS.length} completed
            </span>
            <span className="text-muted" aria-hidden="true">
              ·
            </span>
            <span className="text-muted">
              {heatmapSummary.inProgressSets} in progress
            </span>
            {heatmapSummary.highMasterySets > 0 && (
              <>
                <span className="text-muted" aria-hidden="true">
                  ·
                </span>
                <span className="font-semibold text-emerald-700 dark:text-[#10B981]">
                  {heatmapSummary.highMasterySets} deep mastery (81–100%)
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px]">
            {/* Mastery Gradient Legend */}
            <div
              className="flex flex-wrap items-center gap-2.5 text-muted tabular-nums"
              aria-label="Mastery color gradient legend"
            >
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 rounded-[3px] border border-subtle bg-canvas inline-block" />
                <span>Unstarted</span>
              </span>
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 rounded-[3px] border border-emerald-600/35 dark:border-[#10B981]/35 bg-[#10B981]/18 inline-block" />
                <span>0–50%</span>
              </span>
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 rounded-[3px] border border-emerald-600/60 dark:border-[#10B981]/60 bg-[#10B981]/48 inline-block" />
                <span>51–80%</span>
              </span>
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 rounded-[3px] border border-[#059669] bg-[#10B981] inline-block" />
                <span>81–100%</span>
              </span>
              <span className="flex items-center gap-1 text-primary/80">
                <Check className="w-3 h-3 text-emerald-700 dark:text-[#10B981]" />
                <span>20/20 done</span>
              </span>
            </div>

            <button
              type="button"
              onClick={() => setHeatmapOpen((v) => !v)}
              aria-expanded={heatmapOpen}
              className="btn-tactile px-2.5 py-1 rounded-lg border border-subtle bg-canvas text-[11px] font-medium text-muted hover:text-primary hover:border-accent flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>{heatmapOpen ? 'Hide' : 'Show'}</span>
              {heatmapOpen ? (
                <ChevronUp className="w-3 h-3" />
              ) : (
                <ChevronDown className="w-3 h-3" />
              )}
            </button>
          </div>
        </div>

        {heatmapOpen && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-5 sm:grid-cols-10 xl:grid-cols-[repeat(18,minmax(0,1fr))] gap-1.5">
              {heatmapSets.map((item) => {
                const isSelected = item.set.id === activeSet.id;
                let tileCls =
                  'bg-canvas border-subtle text-muted hover:border-accent hover:text-primary';
                if (item.tier === 'low') {
                  tileCls =
                    'bg-[#10B981]/18 border-emerald-600/35 dark:border-[#10B981]/35 text-emerald-900 dark:text-emerald-200 hover:border-accent';
                } else if (item.tier === 'medium') {
                  tileCls =
                    'bg-[#10B981]/48 border-emerald-600/65 dark:border-[#10B981]/65 text-emerald-950 dark:text-white hover:border-accent';
                } else if (item.tier === 'high') {
                  tileCls =
                    'bg-[#10B981] border-[#059669] text-[#052E16] dark:text-[#042F1E] font-bold hover:brightness-105';
                }

                return (
                  <button
                    key={item.set.id}
                    type="button"
                    onMouseEnter={() => setHoveredHeatmapSetId(item.set.id)}
                    onMouseLeave={() => setHoveredHeatmapSetId(null)}
                    onFocus={() => setHoveredHeatmapSetId(item.set.id)}
                    onBlur={() => setHoveredHeatmapSetId(null)}
                    onClick={() => {
                      onSelectTrack(item.set.trackId);
                      setSelectedSetId(item.set.id);
                      setActiveQuestionIndex(0);
                      setConfirmResetSetId(null);
                    }}
                    title={`Set #${String(item.set.setNumber).padStart(2, '0')} · ${item.trackMeta?.shortName || item.set.trackId}: ${item.set.title} — ${item.correct}/${item.total} correct (${item.masteryPct}%) · ${item.answered}/${item.total} answered`}
                    className={`rounded-lg border px-1.5 py-1.5 transition-all flex flex-col items-center justify-center gap-0.5 tabular-nums ${tileCls} ${
                      isSelected ? 'ring-2 ring-accent ring-offset-1 ring-offset-card' : ''
                    }`}
                  >
                    <div className="w-full flex items-center justify-between text-[9px] font-mono leading-none opacity-85">
                      <span>{String(item.set.setNumber).padStart(2, '0')}</span>
                      {item.completed ? (
                        <Check
                          className="w-2.5 h-2.5 shrink-0"
                          aria-label="Set completed"
                        />
                      ) : item.answered > 0 ? (
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-current opacity-65 shrink-0"
                          aria-hidden="true"
                        />
                      ) : null}
                    </div>
                    <div className="font-mono text-[10px] font-bold leading-tight">
                      {item.answered > 0
                        ? `${item.correct}/${item.total}`
                        : '0/20'}
                    </div>
                  </button>
                );
              })}
            </div>

            {inspectedHeatmapItem && (
              <div className="rounded-lg border border-subtle bg-canvas/80 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="font-mono font-bold text-accent shrink-0">
                    Set #{String(inspectedHeatmapItem.set.setNumber).padStart(2, '0')}
                  </span>
                  <span className="text-muted shrink-0">
                    {inspectedHeatmapItem.trackMeta?.emoji}{' '}
                    {inspectedHeatmapItem.trackMeta?.shortName}
                  </span>
                  <span className="text-muted" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-semibold text-primary truncate">
                    {inspectedHeatmapItem.set.title}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] shrink-0">
                  <span
                    className={
                      inspectedHeatmapItem.completed
                        ? 'font-bold text-emerald-700 dark:text-[#10B981]'
                        : 'text-muted'
                    }
                  >
                    {inspectedHeatmapItem.completed
                      ? '✓ Completed (20/20)'
                      : `${inspectedHeatmapItem.answered}/${inspectedHeatmapItem.total} answered`}
                  </span>
                  <span className="text-muted" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-bold text-primary">
                    {inspectedHeatmapItem.correct}/{inspectedHeatmapItem.total}{' '}
                    correct ({inspectedHeatmapItem.masteryPct}%)
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Main Two-Column Workspace */}
      <div className="flex flex-col lg:flex-row gap-5 items-start">
        {/* Left Sidebar: MCQ Tracks */}
        <aside className="w-full lg:w-[270px] shrink-0 rounded-xl border border-subtle bg-card p-3 space-y-1.5">
          <div className="px-2 py-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted">
            <span>{TRACKS.filter((t) => getMcqSetsForTrack(t.id).length > 0).length} Tier-1 Tracks</span>
            <span className="font-mono tabular-nums">{ALL_MCQ_SETS.length} Sets</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-1.5">
            {TRACKS.filter((t) => getMcqSetsForTrack(t.id).length > 0).map((track) => {
              const sets = getMcqSetsForTrack(track.id);
              const totalQs = sets.reduce((sum, s) => sum + s.questions.length, 0);
              let answeredQs = 0;
              let correctQs = 0;
              for (const s of sets) {
                for (const q of s.questions) {
                  const rec = mcqAnswers[q.id];
                  if (rec) {
                    answeredQs++;
                    if (rec.correct) correctQs++;
                  }
                }
              }
              const pct = totalQs > 0 ? Math.round((answeredQs / totalQs) * 100) : 0;
              const isSelected = track.id === selectedTrackId;
              const isConcepts = track.id === 'concepts';

              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => {
                    onSelectTrack(track.id);
                    setActiveQuestionIndex(0);
                    setConfirmResetSetId(null);
                  }}
                  className={`w-full text-left rounded-lg border px-3 py-2.5 transition-colors space-y-1.5 ${
                    isSelected
                      ? 'bg-accent/12 border-accent text-primary'
                      : isConcepts
                      ? 'bg-elevated/80 border-accent/40 text-primary hover:border-accent'
                      : 'bg-canvas/70 border-subtle/80 text-primary hover:border-accent/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold truncate flex items-center gap-1.5">
                      <span>{track.emoji}</span>
                      <span className="truncate">{track.shortName}</span>
                    </span>
                    <span className="font-mono text-[11px] text-muted tabular-nums shrink-0">
                      {answeredQs}/{totalQs}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[10px] text-muted tabular-nums">
                    <span className="flex items-center gap-1.5">
                      <span>{sets.length} Sets</span>
                      {isConcepts && (
                        <span className="text-accent font-semibold">
                          · Core 6 Areas
                        </span>
                      )}
                    </span>
                    <span>
                      {answeredQs > 0 ? `${correctQs} correct` : `${totalQs} Qs`}
                    </span>
                  </div>
                  <div className="h-1 w-full rounded-full bg-subtle/70 overflow-hidden">
                    <div
                      className="h-full bg-accent transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Main Panel: Track Banner + Set Tabs + Collapsible Briefing + Q1-Q20 Grid + Active Question */}
        <div className="flex-1 min-w-0 w-full space-y-4">
          {/* Dedicated Data Engineering Concepts Banner / Quick Selector */}
          {selectedTrackId === 'concepts' ? (
            <div className="rounded-xl border border-accent/40 bg-elevated/80 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs font-bold text-primary flex items-center gap-2">
                  <span>📖 Data Engineering Concepts — 6 Core Areas</span>
                  <span className="font-mono text-[11px] text-accent">
                    6 × 20 = 120 Qs
                  </span>
                </div>
                <p className="text-xs text-muted">
                  Select any of the 6 core concept sets below, review the Read Before Attempting briefing, and drill interviewer scenarios with full option debriefs.
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-subtle bg-elevated/60 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-muted">
                Viewing <strong className="text-primary">{activeTrackMeta.emoji} {activeTrackMeta.name}</strong>
              </div>
              <button
                type="button"
                onClick={() => {
                  onSelectTrack('concepts');
                  setActiveQuestionIndex(0);
                  setConfirmResetSetId(null);
                }}
                className="btn-tactile px-3 py-1 rounded-lg border border-accent/45 bg-accent/12 text-accent hover:bg-accent hover:text-accent-contrast text-xs font-semibold whitespace-nowrap shrink-0"
              >
                📖 Open Data Engineering Concepts (6 Areas · 120 Qs)
              </button>
            </div>
          )}

          {/* Set Switcher Tabs */}
          <div
            className={`grid grid-cols-1 sm:grid-cols-2 gap-2.5 ${
              trackSets.length >= 6 ? 'xl:grid-cols-3' : 'xl:grid-cols-4'
            }`}
          >
            {trackSets.map((set) => {
              const isActive = set.id === activeSet.id;
              const answered = set.questions.filter((q) => mcqAnswers[q.id]).length;
              const correct = set.questions.filter(
                (q) => mcqAnswers[q.id]?.correct
              ).length;
              const briefingDone = readBriefingSetIds.has(set.id);

              return (
                <button
                  key={set.id}
                  type="button"
                  onClick={() => handleSelectSet(set.id)}
                  className={`text-left rounded-xl border p-3.5 transition-colors flex flex-col justify-between gap-2 ${
                    isActive
                      ? 'bg-card border-accent ring-1 ring-accent/40'
                      : 'bg-card/70 border-subtle hover:border-accent/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
                    <span
                      className={`font-mono font-bold ${
                        isActive ? 'text-accent' : 'text-muted'
                      }`}
                    >
                      Set #{String(set.setNumber).padStart(2, '0')}
                    </span>
                    <span className="flex items-center gap-1 text-muted font-mono">
                      {briefingDone && (
                        <BookOpen
                          className="w-3 h-3 text-emerald-700 dark:text-[#10B981]"
                          aria-label="Study briefing read"
                        />
                      )}
                      <span>
                        {answered}/{set.questions.length}
                      </span>
                    </span>
                  </div>
                  <div className="text-xs font-bold text-primary line-clamp-2 leading-snug">
                    {set.title}
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-muted tabular-nums">
                    <span>{answered > 0 ? `${correct} correct` : 'Not started'}</span>
                    <span>
                      {Math.round((answered / set.questions.length) * 100)}%
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Collapsible "Read Before Attempting" Study Briefing Card */}
          <section className="rounded-xl border border-subtle bg-card overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setBriefingOpen((v) => !v)}
                className="flex items-start gap-2.5 text-left min-w-0 flex-1 group"
              >
                <BookOpen className="w-4 h-4 text-accent mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-primary group-hover:text-accent transition-colors">
                      📖 Read Before Attempting · Set #
                      {String(activeSet.setNumber).padStart(2, '0')} Study Briefing
                    </span>
                    {isBriefingRead && (
                      <span className="text-[11px] font-semibold text-emerald-700 dark:text-[#10B981]">
                        ✓ Briefing Read
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted mt-0.5 line-clamp-2">
                    {activeSet.focusSummary}
                  </p>
                </div>
              </button>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    onMarkMcqBriefingRead(activeSet.id, !isBriefingRead)
                  }
                  aria-pressed={isBriefingRead}
                  className={`btn-tactile px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                    isBriefingRead
                      ? 'bg-[#10B981]/15 border-emerald-600/40 dark:border-[#10B981]/50 text-emerald-700 dark:text-[#10B981]'
                      : 'bg-elevated border-subtle text-primary hover:border-accent'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{isBriefingRead ? 'Read ✓' : 'Mark Read'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBriefingOpen((v) => !v)}
                  aria-expanded={briefingOpen}
                  className="btn-tactile px-2.5 py-1.5 rounded-lg border border-subtle bg-canvas text-xs font-medium text-muted hover:text-primary hover:border-accent flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <span>{briefingOpen ? 'Hide Guide' : 'Open Guide'}</span>
                  {briefingOpen ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {briefingOpen && (
              <div className="px-4 sm:px-5 pb-5 pt-4 border-t border-subtle space-y-6 bg-canvas/40">
                {/* 01. What Is This Topic? */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-accent shrink-0" />
                    <h3 className="font-display text-sm font-bold text-primary">
                      01. What Is This Topic?
                    </h3>
                  </div>
                  <p className="text-xs text-muted italic">
                    What this section is for:{' '}
                    {activeSet.briefing.whatIsThisTopic.sectionDefinition}
                  </p>
                  <div className="rounded-xl border border-subtle bg-card p-4 text-xs sm:text-[13px] text-primary/90 leading-relaxed">
                    {renderFormattedText(
                      activeSet.briefing.whatIsThisTopic.explanation
                    )}
                  </div>
                  {activeSet.briefing.whatIsThisTopic.keyTerms.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {activeSet.briefing.whatIsThisTopic.keyTerms.map((kt) => (
                        <div
                          key={kt.term}
                          className="rounded-lg border border-subtle bg-elevated p-3 space-y-1"
                        >
                          <div className="text-xs font-bold text-accent">
                            {kt.term}
                          </div>
                          <div className="text-xs text-muted leading-relaxed">
                            {renderFormattedText(kt.definition)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 02. Worked Concrete Example */}
                <div className="space-y-3 pt-4 border-t border-subtle">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Terminal className="w-4 h-4 text-accent shrink-0" />
                      <h3 className="font-display text-sm font-bold text-primary">
                        02. Worked Concrete Example
                      </h3>
                    </div>
                    <span className="text-xs font-medium text-muted">
                      {activeSet.briefing.workedExample.title}
                    </span>
                  </div>
                  <p className="text-xs text-muted italic">
                    What this section is for:{' '}
                    {activeSet.briefing.workedExample.sectionDefinition}
                  </p>
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-stretch">
                    <div className="rounded-xl border border-subtle bg-editor p-3.5 flex flex-col gap-1.5">
                      <span className="text-[11px] font-semibold text-muted">
                        Input Data / Scenario
                      </span>
                      <pre className="text-[11px] font-mono text-primary whitespace-pre-wrap leading-relaxed overflow-x-auto">
                        {activeSet.briefing.workedExample.input}
                      </pre>
                    </div>
                    <div className="rounded-xl border border-subtle bg-elevated p-3.5 flex flex-col gap-1.5">
                      <span className="text-[11px] font-semibold text-accent">
                        Transformation / Logic
                      </span>
                      <p className="text-xs text-primary/90 whitespace-pre-line leading-relaxed">
                        {renderFormattedText(
                          activeSet.briefing.workedExample.transformation
                        )}
                      </p>
                    </div>
                    <div className="rounded-xl border border-subtle bg-editor p-3.5 flex flex-col gap-1.5">
                      <span className="text-[11px] font-semibold text-emerald-700 dark:text-[#10B981]">
                        Expected Output / Outcome
                      </span>
                      <pre className="text-[11px] font-mono text-primary whitespace-pre-wrap leading-relaxed overflow-x-auto">
                        {activeSet.briefing.workedExample.output}
                      </pre>
                    </div>
                  </div>
                </div>

                {/* 03. How To Do It */}
                <div className="space-y-3 pt-4 border-t border-subtle">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-accent shrink-0" />
                    <h3 className="font-display text-sm font-bold text-primary">
                      03. How To Do It (Step-by-Step Blueprint)
                    </h3>
                  </div>
                  <p className="text-xs text-muted italic">
                    What this section is for:{' '}
                    {activeSet.briefing.howToDoIt.sectionDefinition}
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {activeSet.briefing.howToDoIt.steps.map((step, sIdx) => (
                      <div
                        key={`${step.stepTitle}-${sIdx}`}
                        className="rounded-xl border border-subtle bg-card p-3.5 space-y-2"
                      >
                        <div className="flex items-start gap-2.5">
                          <span className="w-6 h-6 rounded-md bg-accent/15 text-accent font-mono text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                            {String(sIdx + 1).padStart(2, '0')}
                          </span>
                          <div className="min-w-0 space-y-1">
                            <div className="text-xs font-bold text-primary">
                              {step.stepTitle}
                            </div>
                            <p className="text-xs text-muted leading-relaxed">
                              {renderFormattedText(step.detail)}
                            </p>
                          </div>
                        </div>
                        {step.keyTerms && step.keyTerms.length > 0 && (
                          <div className="pt-2 border-t border-subtle/70 space-y-1">
                            {step.keyTerms.map((kt) => (
                              <div
                                key={kt.term}
                                className="text-[11px] text-muted leading-snug"
                              >
                                <span className="font-semibold text-primary">
                                  {kt.term}:
                                </span>{' '}
                                {renderFormattedText(kt.definition)}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* 04. How To Approach In Interviews */}
                <div className="space-y-3 pt-4 border-t border-subtle">
                  <div className="flex items-center gap-2">
                    <Compass className="w-4 h-4 text-accent shrink-0" />
                    <h3 className="font-display text-sm font-bold text-primary">
                      04. How To Approach Interview Questions
                    </h3>
                  </div>
                  <p className="text-xs text-muted italic">
                    What this section is for:{' '}
                    {activeSet.briefing.howToApproach.sectionDefinition}
                  </p>
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                    <div className="rounded-xl border border-subtle bg-card p-3.5 space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-primary">
                        <HelpCircle className="w-3.5 h-3.5 text-accent" />
                        <span>Clarifying Questions</span>
                      </div>
                      <ul className="space-y-1.5 text-xs text-muted">
                        {activeSet.briefing.howToApproach.clarifyingChecks.map(
                          (chk, cIdx) => (
                            <li key={cIdx} className="leading-relaxed">
                              • {renderFormattedText(chk)}
                            </li>
                          )
                        )}
                      </ul>
                    </div>

                    <div className="rounded-xl border border-subtle bg-card p-3.5 space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-primary">
                        <ListChecks className="w-3.5 h-3.5 text-emerald-700 dark:text-[#10B981]" />
                        <span>Baseline → Optimal Upgrade</span>
                      </div>
                      <p className="text-xs text-muted leading-relaxed">
                        {renderFormattedText(
                          activeSet.briefing.howToApproach.baselineToOptimal
                        )}
                      </p>
                    </div>

                    <div className="rounded-xl border border-subtle bg-card p-3.5 space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-400">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>Common Interview Traps</span>
                      </div>
                      <ul className="space-y-1.5 text-xs text-muted">
                        {activeSet.briefing.howToApproach.commonTraps.map(
                          (trap, tIdx) => (
                            <li key={tIdx} className="leading-relaxed">
                              • {renderFormattedText(trap)}
                            </li>
                          )
                        )}
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Q1-Q20 Navigator Strip */}
          <section className="rounded-xl border border-subtle bg-card p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
              <div className="flex items-center gap-2 text-primary font-semibold">
                <span>
                  Set #{String(activeSet.setNumber).padStart(2, '0')} Question
                  Navigator
                </span>
                <span className="text-muted font-normal">
                  · {activeSetStats.answered}/{activeSetStats.total} answered ·{' '}
                  {activeSetStats.correct} correct
                </span>
              </div>
              <span className="text-[11px] text-muted">
                Showing {filteredQuestions.length} of{' '}
                {activeSet.questions.length}
              </span>
            </div>

            <div className="grid grid-cols-10 sm:grid-cols-20 gap-1.5">
              {activeSet.questions.map((q, idx) => {
                const rec = mcqAnswers[q.id];
                const isSelected = activeQuestion?.id === q.id;
                const isMatch = matchesFilters(q);

                let colorCls =
                  'bg-canvas border-subtle text-muted hover:border-accent hover:text-primary';
                if (rec?.correct) {
                  colorCls = 'badge-easy';
                } else if (rec && !rec.correct) {
                  colorCls = 'badge-hard';
                }

                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      if (!isMatch) {
                        setStatusFilter('all');
                        setDifficultyFilter('All');
                      }
                      setActiveQuestionIndex(idx);
                    }}
                    title={`Q${q.numberInSet} · ${q.difficulty} · ${q.conceptTag}`}
                    className={`h-8 rounded-lg border font-mono text-xs font-semibold tabular-nums transition-all flex items-center justify-center ${colorCls} ${
                      isSelected ? 'ring-2 ring-accent border-accent' : ''
                    } ${!isMatch ? 'opacity-35' : ''}`}
                  >
                    {q.numberInSet}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Active Question Card or Empty Filter State */}
          {!activeQuestion ? (
            <section className="rounded-xl border border-dashed border-subtle bg-card p-8 text-center space-y-3">
              <div className="text-sm font-bold text-primary">
                No questions match the current filters in Set #
                {String(activeSet.setNumber).padStart(2, '0')}
              </div>
              <p className="text-xs text-muted">
                Adjust your status or difficulty filter, or reset filters to view
                all 20 scenario questions in this set.
              </p>
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('all');
                  setDifficultyFilter('All');
                  setActiveQuestionIndex(0);
                }}
                className="btn-tactile px-4 py-2 rounded-lg bg-accent text-accent-contrast hover:bg-accent-hover text-xs font-bold"
              >
                Show All 20 Questions
              </button>
            </section>
          ) : (
            <article className="rounded-xl border border-subtle bg-card p-5 sm:p-6 space-y-5">
              {/* Question Header & Prev/Next */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-subtle">
                <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                  <span className="font-mono font-bold text-accent">
                    Q{String(activeQuestion.numberInSet).padStart(2, '0')} of{' '}
                    {activeSet.questions.length}
                  </span>
                  <span className="text-muted" aria-hidden="true">
                    ·
                  </span>
                  <span
                    className={`font-semibold ${
                      activeQuestion.difficulty === 'Easy'
                        ? 'text-success'
                        : activeQuestion.difficulty === 'Medium'
                        ? 'text-warning'
                        : 'text-danger'
                    }`}
                  >
                    {activeQuestion.difficulty}
                  </span>
                  <span className="text-muted" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-medium text-primary">
                    {activeQuestion.conceptTag}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setMentorOpen((v) => !v)}
                    aria-expanded={mentorOpen}
                    className={`px-3 py-1 text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                      mentorOpen ? 'clay-btn-teal' : 'clay-btn-coral'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{mentorOpen ? 'Hide AI Mentor' : 'Ask AI Mentor'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={currentFilteredPos <= 0}
                    onClick={() => handleStepFiltered(-1)}
                    className="btn-tactile px-2.5 py-1 rounded-lg border border-subtle bg-canvas text-primary disabled:opacity-40 hover:border-accent flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Prev</span>
                  </button>
                  <span className="font-mono text-muted tabular-nums">
                    {currentFilteredPos + 1} / {filteredQuestions.length}
                  </span>
                  <button
                    type="button"
                    disabled={currentFilteredPos >= filteredQuestions.length - 1}
                    onClick={() => handleStepFiltered(1)}
                    className="btn-tactile px-2.5 py-1 rounded-lg border border-subtle bg-canvas text-primary disabled:opacity-40 hover:border-accent flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Scenario Prompt */}
              <div className="text-sm sm:text-[15px] text-primary leading-relaxed font-medium">
                {renderFormattedText(activeQuestion.scenarioPrompt)}
              </div>

              {/* Optional Code / Schema Snippet */}
              {activeQuestion.codeSnippet && (
                <div className="rounded-xl border border-subtle bg-editor overflow-hidden">
                  <div className="px-3.5 py-1.5 border-b border-subtle/80 flex items-center justify-between text-[11px] font-mono text-muted">
                    <span>
                      {(activeQuestion.codeLanguage || 'code').toUpperCase()}{' '}
                      Scenario Snippet
                    </span>
                    <span>Inspect carefully</span>
                  </div>
                  <pre className="p-4 text-xs font-mono text-primary whitespace-pre-wrap leading-relaxed overflow-x-auto">
                    <code>{activeQuestion.codeSnippet}</code>
                  </pre>
                </div>
              )}

              {/* Answer Options A / B / C / D */}
              <div className="space-y-2.5">
                {activeQuestion.options.map((optText, optIdx) => {
                  const letter = OPTION_LETTERS[optIdx];
                  const isAnswered = Boolean(activeAnswer);
                  const isCorrectOpt = optIdx === activeQuestion.correctIndex;
                  const isChosen = activeAnswer?.selectedIndex === optIdx;

                  let containerCls =
                    'border-subtle bg-canvas hover:border-accent hover:bg-elevated/60 text-primary cursor-pointer';
                  let letterBadgeCls =
                    'bg-elevated border-subtle text-primary';

                  if (isAnswered) {
                    if (isCorrectOpt) {
                      containerCls =
                        'border-success/60 bg-success/10 text-primary cursor-default';
                      letterBadgeCls =
                        'bg-success border-success text-white';
                    } else if (isChosen && !activeAnswer?.correct) {
                      containerCls =
                        'border-danger/60 bg-danger/10 text-primary cursor-default';
                      letterBadgeCls =
                        'bg-danger border-danger text-white';
                    } else {
                      containerCls =
                        'border-subtle/70 bg-canvas/50 text-muted cursor-default opacity-80';
                      letterBadgeCls =
                        'bg-elevated border-subtle text-muted';
                    }
                  }

                  return (
                    <button
                      key={letter}
                      type="button"
                      disabled={isAnswered}
                      onClick={() =>
                        onRecordMcqAnswer(
                          activeQuestion.id,
                          optIdx,
                          optIdx === activeQuestion.correctIndex
                        )
                      }
                      className={`w-full text-left rounded-xl border p-3.5 transition-colors flex items-start gap-3 ${containerCls}`}
                    >
                      <span
                        className={`w-6 h-6 rounded-md border font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 ${letterBadgeCls}`}
                      >
                        {letter}
                      </span>
                      <span className="flex-1 text-xs sm:text-sm leading-relaxed">
                        {renderFormattedText(optText)}
                      </span>
                      {isAnswered && isCorrectOpt && (
                        <span className="text-[11px] font-semibold text-success flex items-center gap-1 shrink-0 mt-0.5">
                          <Check className="w-3.5 h-3.5" />
                          <span>Correct</span>
                        </span>
                      )}
                      {isAnswered && isChosen && !isCorrectOpt && (
                        <span className="text-[11px] font-semibold text-danger flex items-center gap-1 shrink-0 mt-0.5">
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Your Choice</span>
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Post-Answer Interviewer Debrief Panel */}
              {activeAnswer && (
                <section className="rounded-xl border border-subtle bg-elevated p-4 sm:p-5 space-y-4">
                  {/* Verdict Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-subtle">
                    <div className="flex items-center gap-2">
                      {activeAnswer.correct ? (
                        <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-danger shrink-0" />
                      )}
                      <span
                        className={`text-xs sm:text-sm font-bold ${
                          activeAnswer.correct
                            ? 'text-success'
                            : 'text-danger'
                        }`}
                      >
                        {activeAnswer.correct
                          ? `Strong Signal — Option ${OPTION_LETTERS[activeQuestion.correctIndex]} is Correct`
                          : `Interviewer Correction — Correct Choice is Option ${OPTION_LETTERS[activeQuestion.correctIndex]}`}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-muted">
                      Hiring Committee Debrief
                    </span>
                  </div>

                  {/* Why Correct Works */}
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-primary">
                      Why Option {OPTION_LETTERS[activeQuestion.correctIndex]}{' '}
                      Works in Production
                    </div>
                    <p className="text-xs sm:text-[13px] text-primary/90 leading-relaxed">
                      {renderFormattedText(
                        activeQuestion.debrief.whyCorrectWorks
                      )}
                    </p>
                  </div>

                  {/* Option-by-Option Breakdown */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-primary">
                      Option-by-Option Analysis (A–D)
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                      {activeQuestion.debrief.whyOptionsFail.map(
                        (reason, oIdx) => {
                          const letter = OPTION_LETTERS[oIdx];
                          const isCorrect =
                            oIdx === activeQuestion.correctIndex;
                          const wasChosen =
                            activeAnswer.selectedIndex === oIdx;
                          return (
                            <div
                              key={letter}
                              className={`rounded-lg border px-3 py-2.5 text-xs flex items-start gap-2.5 ${
                                isCorrect
                                  ? 'badge-easy'
                                  : wasChosen
                                  ? 'badge-hard'
                                  : 'bg-card border-subtle'
                              }`}
                            >
                              <span
                                className={`font-mono font-bold shrink-0 ${
                                  isCorrect
                                    ? 'text-success'
                                    : wasChosen
                                    ? 'text-danger'
                                    : 'text-muted'
                                }`}
                              >
                                {letter}
                              </span>
                              <span className="text-primary/90 leading-relaxed">
                                {renderFormattedText(reason)}
                              </span>
                            </div>
                          );
                        }
                      )}
                    </div>
                  </div>

                  {/* Interviewer Follow-Up Probe */}
                  <div className="rounded-lg border border-accent/35 bg-card p-3.5 space-y-1">
                    <div className="text-xs font-bold text-accent">
                      Live Interviewer Follow-Up Probe
                    </div>
                    <p className="text-xs text-primary/90 leading-relaxed">
                      {renderFormattedText(
                        activeQuestion.debrief.interviewerFollowUp
                      )}
                    </p>
                  </div>

                  {/* Debrief Action Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <button
                      type="button"
                      onClick={handleAskQuestionCopilot}
                      className="btn-tactile px-3.5 py-2 rounded-lg border border-accent/40 bg-accent/12 text-accent hover:bg-accent hover:text-accent-contrast text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Ask Study AI Copilot</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleJumpToNextUnansweredOrNext}
                      className="btn-tactile px-4 py-2 rounded-lg bg-accent text-accent-contrast hover:bg-accent-hover text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <span>
                        {currentFilteredPos >= 0 &&
                        currentFilteredPos + 1 < filteredQuestions.length
                          ? 'Next Question'
                          : trackSets.findIndex((s) => s.id === activeSet.id) +
                              1 <
                            trackSets.length
                          ? 'Open Next Set'
                          : 'Back to Q01'}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </section>
              )}

              {/* Quick AI Mentor Bar & Inline Collapsible Panel */}
              <div className="pt-3 border-t border-subtle/70 space-y-3">
                <QuestionMentorQuickBar
                  compact
                  onSelectChip={(mode, prompt) => {
                    setMentorOpen(true);
                    setPendingMentorTrigger({ mode, prompt, seq: Date.now() });
                  }}
                />

                {activeMentorContext && (
                  <QuestionMentorPanel
                    isOpen={mentorOpen}
                    onClose={() => setMentorOpen(false)}
                    context={activeMentorContext}
                    pendingTrigger={pendingMentorTrigger}
                    onConsumeTrigger={() => setPendingMentorTrigger(null)}
                    onSavePersonalNote={handleSaveNoteSafe}
                    onScheduleRevisionReminder={handleScheduleRevisionSafe}
                  />
                )}
              </div>
            </article>
          )}
        </div>
      </div>
    </div>
  );
};
