import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Flag,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Square,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import { CompanyRoleId, getGoogleRoleSpec } from '../data/companyWise';
import {
  CompanyWiseMcqQuestion,
  getCompanyRoleMcqs,
  getCompanyRoleMcqSubjects,
} from '../data/companyWiseMcqs';
import { Difficulty, StudyConfidenceTag, StudyNote, TrackId, UserProgressState } from '../types/platform';
import { pickNaturalEnglishVoice } from '../utils/speechVoice';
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

interface CompanyWiseMcqPanelProps {
  roleId: CompanyRoleId;
  progress: UserProgressState;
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
}

type McqStatusFilter = 'all' | 'unanswered' | 'incorrect' | 'correct';
type VoiceMode = 'idle' | 'playing' | 'paused';
type VoiceSection = 'question' | 'debrief';

const PAGE_SIZE = 20;
const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;
const VOICE_SPEEDS = [0.9, 1.0, 1.15] as const;

const CONFIDENCE_OPTIONS: Array<{ tag: StudyConfidenceTag; label: string }> = [
  { tag: 'Confident', label: 'Confident' },
  { tag: 'Edge-Case Trap', label: 'Edge-Case Trap' },
  { tag: 'Needs Revisit', label: 'Needs Revisit' },
];

function stripMarkdownForSpeech(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, ' code snippet. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/->/g, ' to ')
    .replace(/\s+/g, ' ')
    .trim();
}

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

export const CompanyWiseMcqPanel: React.FC<CompanyWiseMcqPanelProps> = ({
  roleId,
  progress,
  onRecordMcqAnswer,
  onResetMcqSet,
  onSetQuestionConfidence,
  onSavePersonalNote,
  onScheduleRevisionReminder,
}) => {
  const roleMeta = useMemo(() => getGoogleRoleSpec(roleId), [roleId]);
  const subjects = useMemo(() => getCompanyRoleMcqSubjects(roleId), [roleId]);
  const roleMcqs = useMemo(() => getCompanyRoleMcqs(roleId), [roleId]);

  const mcqAnswers = progress.mcqAnswers || {};
  const questionConfidence = progress.questionConfidence || {};

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [difficultyFilter, setDifficultyFilter] = useState<'ALL' | Difficulty>('ALL');
  const [statusFilter, setStatusFilter] = useState<McqStatusFilter>('all');
  const [confidenceFilter, setConfidenceFilter] = useState<'ALL' | StudyConfidenceTag>('ALL');
  const [page, setPage] = useState<number>(1);
  const [pageJumpInput, setPageJumpInput] = useState<string>('');
  const [questionJumpInput, setQuestionJumpInput] = useState<string>('');
  const [activeMcqId, setActiveMcqId] = useState<string>(() => roleMcqs[0]?.id || '');
  const [confirmReset, setConfirmReset] = useState<boolean>(false);
  const [showMoreFilters, setShowMoreFilters] = useState<boolean>(false);
  const [mentorOpen, setMentorOpen] = useState<boolean>(false);
  const [pendingMentorTrigger, setPendingMentorTrigger] = useState<QuestionMentorTrigger | null>(
    null
  );

  const activeCardRef = useRef<HTMLDivElement | null>(null);
  const directoryTopRef = useRef<HTMLDivElement | null>(null);

  // Voice Assist state (browser speechSynthesis, zero WebSockets)
  const speechSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined';
  const [voiceSpeed, setVoiceSpeed] = useState<number>(1.0);
  const [voiceMode, setVoiceMode] = useState<VoiceMode>('idle');
  const [activeVoiceSection, setActiveVoiceSection] = useState<VoiceSection | null>(null);
  const [voiceFullQueue, setVoiceFullQueue] = useState<boolean>(false);
  const voiceRunIdRef = useRef<number>(0);

  const stopVoice = useCallback(() => {
    voiceRunIdRef.current += 1;
    if (speechSupported) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser cancel errors
      }
    }
    setVoiceMode('idle');
    setActiveVoiceSection(null);
    setVoiceFullQueue(false);
  }, [speechSupported]);

  useEffect(() => {
    if (!speechSupported) return;
    try {
      window.speechSynthesis.getVoices();
    } catch {
      // Ignore preload errors
    }
  }, [speechSupported]);

  // Reset filters and active question cleanly when switching role
  useEffect(() => {
    stopVoice();
    setSelectedSubjectId('ALL');
    setSearchQuery('');
    setDifficultyFilter('ALL');
    setStatusFilter('all');
    setConfidenceFilter('ALL');
    setPage(1);
    setConfirmReset(false);
    setActiveMcqId(roleMcqs[0]?.id || '');
  }, [roleId, roleMcqs, stopVoice]);

  // Stop voice on unmount or active question change
  useEffect(() => {
    stopVoice();
    return () => {
      stopVoice();
    };
  }, [activeMcqId, stopVoice]);

  const roleStats = useMemo(() => {
    let answered = 0;
    let correct = 0;
    for (const q of roleMcqs) {
      const rec = mcqAnswers[q.id];
      if (rec) {
        answered += 1;
        if (rec.correct) correct += 1;
      }
    }
    const accuracy = answered > 0 ? Math.round((correct / answered) * 100) : 0;
    return { total: roleMcqs.length, answered, correct, accuracy };
  }, [roleMcqs, mcqAnswers]);

  const subjectCounts = useMemo(() => {
    const map: Record<string, { total: number; answered: number; correct: number }> = {
      ALL: { total: roleMcqs.length, answered: 0, correct: 0 },
    };
    for (const sub of subjects) {
      map[sub.id] = { total: 0, answered: 0, correct: 0 };
    }
    for (const q of roleMcqs) {
      const rec = mcqAnswers[q.id];
      if (rec) {
        map.ALL.answered += 1;
        if (rec.correct) map.ALL.correct += 1;
      }
      if (!map[q.subjectId]) {
        map[q.subjectId] = { total: 0, answered: 0, correct: 0 };
      }
      map[q.subjectId].total += 1;
      if (rec) {
        map[q.subjectId].answered += 1;
        if (rec.correct) map[q.subjectId].correct += 1;
      }
    }
    return map;
  }, [roleMcqs, subjects, mcqAnswers]);

  const filteredMcqs = useMemo(() => {
    const qLower = searchQuery.trim().toLowerCase();
    return roleMcqs.filter((q) => {
      if (selectedSubjectId !== 'ALL' && q.subjectId !== selectedSubjectId) return false;
      if (difficultyFilter !== 'ALL' && q.difficulty !== difficultyFilter) return false;

      const rec = mcqAnswers[q.id];
      if (statusFilter === 'unanswered' && rec) return false;
      if (statusFilter === 'correct' && !(rec && rec.correct)) return false;
      if (statusFilter === 'incorrect' && !(rec && !rec.correct)) return false;

      if (confidenceFilter !== 'ALL' && questionConfidence[q.id] !== confidenceFilter) {
        return false;
      }

      if (qLower) {
        const hay = `${q.number} #${q.number} q${q.number} ${q.conceptTag} ${q.subjectLabel} ${q.scenarioPrompt} ${q.options.join(
          ' '
        )}`.toLowerCase();
        if (!hay.includes(qLower)) return false;
      }
      return true;
    });
  }, [
    roleMcqs,
    selectedSubjectId,
    difficultyFilter,
    statusFilter,
    confidenceFilter,
    searchQuery,
    mcqAnswers,
    questionConfidence,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredMcqs.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startOffset = (safePage - 1) * PAGE_SIZE;
  const pagedMcqs = filteredMcqs.slice(startOffset, startOffset + PAGE_SIZE);
  const showingFrom = filteredMcqs.length === 0 ? 0 : startOffset + 1;
  const showingTo = Math.min(startOffset + pagedMcqs.length, filteredMcqs.length);
  const pageWindow = buildPageWindow(safePage, totalPages);

  // Keep active question valid inside filteredMcqs
  const activeMcq: CompanyWiseMcqQuestion | null = useMemo(() => {
    if (filteredMcqs.length === 0) return null;
    const found = filteredMcqs.find((q) => q.id === activeMcqId);
    return found || filteredMcqs[0];
  }, [filteredMcqs, activeMcqId]);

  const activeFilteredIdx = activeMcq
    ? filteredMcqs.findIndex((q) => q.id === activeMcq.id)
    : -1;
  const activeAnswer = activeMcq ? mcqAnswers[activeMcq.id] : undefined;
  const activeConfidence = activeMcq ? questionConfidence[activeMcq.id] : undefined;

  const activeMentorContext: QuestionMentorContext | null = useMemo(() => {
    if (!activeMcq) return null;
    const selectedText = activeAnswer
      ? `${OPTION_LETTERS[activeAnswer.selectedIndex]}: ${activeMcq.options[activeAnswer.selectedIndex]}`
      : undefined;
    return {
      questionId: activeMcq.id,
      kind: 'mcq',
      title: `Q#${String(activeMcq.number).padStart(3, '0')} · ${activeMcq.conceptTag}`,
      trackId: (roleId === 'cloud-engineer-data-ai' ? 'genai' : 'concepts') as TrackId,
      trackLabel: `Google ${roleMeta.title} (${activeMcq.subjectLabel})`,
      difficulty: activeMcq.difficulty,
      concept: activeMcq.conceptTag,
      prompt: activeMcq.scenarioPrompt,
      activeWorkspaceTab: 'mcq',
      userCodeOrQuery: activeMcq.codeSnippet,
      selectedMcqOption: selectedText,
      mcqDebriefSummary: activeAnswer
        ? `${activeMcq.debrief.whyCorrectWorks} | ${activeMcq.debrief.whyOptionsFail[activeAnswer.selectedIndex] || ''}`
        : undefined,
      followUpQuestion: activeMcq.debrief.interviewerFollowUp,
    };
  }, [activeMcq, activeAnswer, roleId, roleMeta.title]);

  const handleSaveNoteSafe = useCallback(
    (note: StudyNote) => {
      if (onSavePersonalNote) {
        onSavePersonalNote(note);
        return;
      }
      const next = addStudyNote(loadProgress(), note);
      saveProgress(next);
    },
    [onSavePersonalNote]
  );

  const handleScheduleRevisionSafe = useCallback(
    (payload: { questionId: string; title: string; trackId: TrackId; summary: string }) => {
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
    },
    [onScheduleRevisionReminder]
  );

  const buildSpeechSegments = useCallback(
    (q: CompanyWiseMcqQuestion): Array<{ id: VoiceSection; text: string }> => {
      const questionText = [
        `Question ${q.number} of ${roleMcqs.length}, ${q.difficulty}, on ${q.conceptTag}.`,
        stripMarkdownForSpeech(q.scenarioPrompt),
        ...q.options.map(
          (opt, idx) => `Option ${OPTION_LETTERS[idx]}: ${stripMarkdownForSpeech(opt)}`
        ),
      ].join(' ');

      const correctLetter = OPTION_LETTERS[q.correctIndex];
      const debriefText = [
        `Answer debrief: Option ${correctLetter} is correct.`,
        stripMarkdownForSpeech(q.debrief.whyCorrectWorks),
        ...q.debrief.whyOptionsFail.map(
          (reason, idx) =>
            `Option ${OPTION_LETTERS[idx]} breakdown: ${stripMarkdownForSpeech(reason)}`
        ),
        `Interviewer follow-up: ${stripMarkdownForSpeech(q.debrief.interviewerFollowUp)}`,
      ].join(' ');

      return [
        { id: 'question', text: questionText },
        { id: 'debrief', text: debriefText },
      ];
    },
    [roleMcqs.length]
  );

  const speakQueue = useCallback(
    (
      segments: Array<{ id: VoiceSection; text: string }>,
      idx: number,
      rate: number,
      isFull: boolean
    ) => {
      if (!speechSupported || idx >= segments.length) {
        setVoiceMode('idle');
        setActiveVoiceSection(null);
        setVoiceFullQueue(false);
        return;
      }

      const runId = voiceRunIdRef.current;
      const seg = segments[idx];
      const utterance = new window.SpeechSynthesisUtterance(seg.text);
      const voice = pickNaturalEnglishVoice('female');
      if (voice) {
        utterance.voice = voice;
        utterance.lang = voice.lang || 'en-US';
      } else {
        utterance.lang = 'en-US';
      }
      utterance.rate = rate;
      utterance.pitch = 1.01;

      setActiveVoiceSection(seg.id);
      setVoiceMode('playing');
      setVoiceFullQueue(isFull);

      utterance.onend = () => {
        if (voiceRunIdRef.current !== runId) return;
        if (idx + 1 < segments.length) {
          speakQueue(segments, idx + 1, rate, isFull);
        } else {
          setVoiceMode('idle');
          setActiveVoiceSection(null);
          setVoiceFullQueue(false);
        }
      };

      utterance.onerror = () => {
        if (voiceRunIdRef.current !== runId) return;
        setVoiceMode('idle');
        setActiveVoiceSection(null);
        setVoiceFullQueue(false);
      };

      window.speechSynthesis.speak(utterance);
    },
    [speechSupported]
  );

  const handlePlayVoice = useCallback(
    (mode: 'full' | VoiceSection) => {
      if (!speechSupported || !activeMcq) return;
      if (
        voiceMode !== 'idle' &&
        ((mode === 'full' && voiceFullQueue) ||
          (mode !== 'full' && !voiceFullQueue && activeVoiceSection === mode))
      ) {
        stopVoice();
        return;
      }
      const allSegs = buildSpeechSegments(activeMcq);
      const list = mode === 'full' ? allSegs : allSegs.filter((s) => s.id === mode);
      stopVoice();
      const runId = voiceRunIdRef.current;
      window.setTimeout(() => {
        if (voiceRunIdRef.current !== runId) return;
        speakQueue(list, 0, voiceSpeed, mode === 'full');
      }, 40);
    },
    [
      speechSupported,
      activeMcq,
      voiceMode,
      voiceFullQueue,
      activeVoiceSection,
      stopVoice,
      buildSpeechSegments,
      speakQueue,
      voiceSpeed,
    ]
  );

  const handlePauseResumeVoice = useCallback(() => {
    if (!speechSupported || voiceMode === 'idle') return;
    try {
      if (voiceMode === 'playing') {
        window.speechSynthesis.pause();
        setVoiceMode('paused');
      } else {
        window.speechSynthesis.resume();
        setVoiceMode('playing');
      }
    } catch {
      stopVoice();
    }
  }, [speechSupported, voiceMode, stopVoice]);

  const handleVoiceSpeedChange = useCallback(
    (nextSpeed: number) => {
      setVoiceSpeed(nextSpeed);
      if (voiceMode !== 'idle' && activeVoiceSection && activeMcq) {
        const allSegs = buildSpeechSegments(activeMcq);
        const startIdx = allSegs.findIndex((s) => s.id === activeVoiceSection);
        const wasFull = voiceFullQueue;
        if (startIdx !== -1) {
          stopVoice();
          const runId = voiceRunIdRef.current;
          window.setTimeout(() => {
            if (voiceRunIdRef.current !== runId) return;
            const list = wasFull ? allSegs.slice(startIdx) : [allSegs[startIdx]];
            speakQueue(list, 0, nextSpeed, wasFull);
          }, 40);
        }
      }
    },
    [
      voiceMode,
      activeVoiceSection,
      activeMcq,
      voiceFullQueue,
      buildSpeechSegments,
      stopVoice,
      speakQueue,
    ]
  );

  const selectQuestionAndSyncPage = (q: CompanyWiseMcqQuestion, scrollToCard = false) => {
    setActiveMcqId(q.id);
    const idx = filteredMcqs.findIndex((x) => x.id === q.id);
    if (idx !== -1) {
      setPage(Math.floor(idx / PAGE_SIZE) + 1);
    }
    if (scrollToCard) {
      window.setTimeout(() => {
        activeCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 40);
    }
  };

  const handleStepQuestion = (delta: number) => {
    if (activeFilteredIdx === -1) return;
    const nextIdx = activeFilteredIdx + delta;
    if (nextIdx >= 0 && nextIdx < filteredMcqs.length) {
      selectQuestionAndSyncPage(filteredMcqs[nextIdx], false);
    }
  };

  const handleJumpNextUnanswered = () => {
    if (filteredMcqs.length === 0) return;
    for (let i = activeFilteredIdx + 1; i < filteredMcqs.length; i++) {
      if (!mcqAnswers[filteredMcqs[i].id]) {
        selectQuestionAndSyncPage(filteredMcqs[i], false);
        return;
      }
    }
    for (let i = 0; i < activeFilteredIdx; i++) {
      if (!mcqAnswers[filteredMcqs[i].id]) {
        selectQuestionAndSyncPage(filteredMcqs[i], false);
        return;
      }
    }
    if (activeFilteredIdx + 1 < filteredMcqs.length) {
      selectQuestionAndSyncPage(filteredMcqs[activeFilteredIdx + 1], false);
    }
  };

  const handlePageJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseInt(pageJumpInput.trim(), 10);
    if (!Number.isFinite(num)) return;
    setPage(Math.min(Math.max(1, num), totalPages));
    setPageJumpInput('');
    directoryTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const handleQuestionJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = questionJumpInput.trim().replace(/^[q#]+/i, '');
    const num = parseInt(trimmed, 10);
    if (!Number.isFinite(num) || num < 1 || num > roleMcqs.length) return;

    const targetInFiltered = filteredMcqs.findIndex((q) => q.number === num);
    if (targetInFiltered !== -1) {
      const target = filteredMcqs[targetInFiltered];
      setActiveMcqId(target.id);
      setPage(Math.floor(targetInFiltered / PAGE_SIZE) + 1);
      setQuestionJumpInput('');
      activeCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      return;
    }

    const rawTarget = roleMcqs.find((q) => q.number === num);
    if (rawTarget) {
      setSelectedSubjectId('ALL');
      setDifficultyFilter('ALL');
      setStatusFilter('all');
      setConfidenceFilter('ALL');
      setSearchQuery('');
      const rawIdx = roleMcqs.findIndex((q) => q.id === rawTarget.id);
      setPage(Math.floor(rawIdx / PAGE_SIZE) + 1);
      setActiveMcqId(rawTarget.id);
      setQuestionJumpInput('');
      activeCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const handleResetFilters = () => {
    stopVoice();
    setSelectedSubjectId('ALL');
    setDifficultyFilter('ALL');
    setStatusFilter('all');
    setConfidenceFilter('ALL');
    setSearchQuery('');
    setPage(1);
  };

  const renderPaginationBar = (position: 'top' | 'bottom') => (
    <div
      className={`px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs tabular-nums bg-canvas/50 ${
        position === 'top' ? 'border-b border-subtle' : 'border-t border-subtle'
      }`}
    >
      <div className="flex items-center gap-2 text-muted">
        <span>
          Showing <strong className="text-primary">{showingFrom}–{showingTo}</strong> of{' '}
          <strong className="text-primary">{filteredMcqs.length}</strong> role MCQs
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
                <span key={`cw-mcq-ell-${position}-${idx}`} className="px-1.5 text-muted font-mono">
                  …
                </span>
              ) : (
                <button
                  key={`cw-mcq-pg-${position}-${entry}`}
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

        <form onSubmit={handlePageJumpSubmit} className="flex items-center gap-1">
          <label htmlFor={`cw-mcq-pg-jump-${position}`} className="sr-only">
            Jump to MCQ page
          </label>
          <input
            id={`cw-mcq-pg-jump-${position}`}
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
            className="btn-tactile px-2 py-1 rounded-md border border-subtle bg-card hover:border-accent text-[11px] font-semibold text-primary whitespace-nowrap shrink-0"
          >
            Go
          </button>
        </form>

        <form onSubmit={handleQuestionJumpSubmit} className="flex items-center gap-1">
          <label htmlFor={`cw-mcq-q-jump-${position}`} className="sr-only">
            Jump to MCQ number 1 to {roleMcqs.length}
          </label>
          <input
            id={`cw-mcq-q-jump-${position}`}
            type="text"
            value={questionJumpInput}
            onChange={(e) => setQuestionJumpInput(e.target.value)}
            placeholder={`Q# 1–${roleMcqs.length}`}
            className="w-24 px-2 py-1 text-[11px] font-mono rounded-md border border-subtle bg-card text-primary focus:outline-none focus:border-accent"
          />
          <button
            type="submit"
            className="btn-tactile px-2 py-1 rounded-md border border-accent/40 bg-accent/10 hover:bg-accent/20 text-[11px] font-semibold text-accent whitespace-nowrap shrink-0"
          >
            Find Q#
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* 100 MCQs Role Header + Subject Tabs + Filters */}
      <section className="rounded-xl border border-subtle bg-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted tabular-nums">
              <span className="font-semibold text-accent">
                Google {roleMeta.title} · Role-Aligned MCQ Practice Bank
              </span>
              <span aria-hidden="true">·</span>
              <span>{subjects.length} Subjects × 20 Questions ({roleMcqs.length} Total)</span>
              <span aria-hidden="true">·</span>
              <span>Instant Explanations &amp; Voice Assist</span>
            </div>
            <h2 className="font-display text-base sm:text-lg font-bold text-primary">
              {roleMeta.title} — 100 Role-Aligned Practice MCQs
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="rounded-lg border border-subtle bg-elevated px-3.5 py-2 flex items-center gap-3 text-xs tabular-nums">
              <div>
                <div className="text-[11px] text-muted">Answered</div>
                <div className="font-mono font-bold text-primary">
                  {roleStats.answered} / {roleStats.total}
                </div>
              </div>
              <div className="h-6 w-px bg-subtle" />
              <div>
                <div className="text-[11px] text-muted">Correct</div>
                <div className="font-mono font-bold text-emerald-700 dark:text-[#10B981]">
                  {roleStats.correct}
                </div>
              </div>
              <div className="h-6 w-px bg-subtle" />
              <div>
                <div className="text-[11px] text-muted">Accuracy</div>
                <div className="font-mono font-bold text-accent">
                  {roleStats.accuracy}%
                </div>
              </div>
            </div>

            {roleStats.answered > 0 && (
              confirmReset ? (
                <div className="flex items-center gap-1.5 rounded-lg border border-subtle bg-canvas px-2.5 py-1.5 text-xs">
                  <span className="text-muted whitespace-nowrap">Reset {roleStats.total}?</span>
                  <button
                    type="button"
                    onClick={() => {
                      stopVoice();
                      onResetMcqSet(roleMcqs.map((q) => q.id));
                      setConfirmReset(false);
                    }}
                    className="btn-tactile px-2 py-0.5 rounded bg-accent text-accent-contrast font-semibold whitespace-nowrap"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="btn-tactile px-2 py-0.5 rounded border border-subtle bg-card text-primary whitespace-nowrap"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="btn-tactile px-2.5 py-2 rounded-lg border border-subtle bg-canvas hover:border-accent text-xs font-semibold text-primary flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-muted" />
                  <span>Reset 100</span>
                </button>
              )
            )}
          </div>
        </div>

        {/* Subject Filter Tabs */}
        <div className="pt-2.5 border-t border-subtle space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Subjects ({subjects.length})
            </span>
            <span className="text-[11px] text-muted">
              {selectedSubjectId === 'ALL'
                ? 'Covering all 5 core interview subjects for this Google role.'
                : subjects.find((s) => s.id === selectedSubjectId)?.description}
            </span>
          </div>

          <div
            role="tablist"
            aria-label="100 MCQ Subjects"
            className="flex flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedSubjectId === 'ALL'}
              onClick={() => {
                stopVoice();
                setSelectedSubjectId('ALL');
                setPage(1);
              }}
              className={`btn-tactile px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 tabular-nums transition-colors ${
                selectedSubjectId === 'ALL'
                  ? 'bg-accent text-accent-contrast border-accent'
                  : 'bg-canvas border-subtle text-primary hover:border-accent'
              }`}
            >
              <span>All Subjects</span>
              <span className={`font-mono text-[11px] ${selectedSubjectId === 'ALL' ? 'opacity-90' : 'text-accent'}`}>
                {subjectCounts.ALL.answered}/{subjectCounts.ALL.total}
              </span>
            </button>

            {subjects.map((sub) => {
              const cnt = subjectCounts[sub.id] || { total: 0, answered: 0, correct: 0 };
              const active = selectedSubjectId === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    stopVoice();
                    setSelectedSubjectId(sub.id);
                    setPage(1);
                  }}
                  className={`btn-tactile px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 tabular-nums transition-colors ${
                    active
                      ? 'bg-accent text-accent-contrast border-accent'
                      : 'bg-canvas border-subtle text-primary hover:border-accent'
                  }`}
                >
                  <span>{sub.shortLabel}</span>
                  <span className={`font-mono text-[11px] ${active ? 'opacity-90' : 'text-accent'}`}>
                    {cnt.answered}/{cnt.total}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Search + Difficulty Pills + Collapsible More Filters */}
        <div className="pt-2.5 border-t border-subtle flex flex-wrap items-center gap-2.5 relative">
          <div className="relative flex-1 min-w-[210px]">
            <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search Q#, concept, scenario, or keyword..."
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-subtle bg-canvas text-primary focus:outline-none focus:border-accent"
            />
          </div>

          <div className="flex items-center gap-1 p-0.5 rounded-lg border border-subtle bg-canvas">
            {(['ALL', 'Easy', 'Medium', 'Hard'] as const).map((d) => {
              const active = difficultyFilter === d;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setDifficultyFilter(d);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? d === 'Easy'
                        ? 'badge-easy'
                        : d === 'Medium'
                        ? 'badge-medium'
                        : d === 'Hard'
                        ? 'badge-hard'
                        : 'bg-accent text-accent-contrast'
                      : 'text-muted hover:text-primary'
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
                showMoreFilters || statusFilter !== 'all' || confidenceFilter !== 'ALL'
                  ? 'border-accent text-accent bg-secondary'
                  : 'border-subtle bg-canvas text-primary hover:border-accent'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>More Filters</span>
              {(statusFilter !== 'all' || confidenceFilter !== 'ALL') && (
                <span className="font-mono text-[11px] font-semibold">
                  ({(statusFilter !== 'all' ? 1 : 0) + (confidenceFilter !== 'ALL' ? 1 : 0)})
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
                    <span className="font-semibold text-primary">More MCQ Filters</span>
                    <button
                      type="button"
                      onClick={() => setShowMoreFilters(false)}
                      aria-label="Close MCQ filters"
                      className="text-muted hover:text-primary"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[11px] font-medium text-muted">Status</div>
                    <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg border border-subtle bg-canvas">
                      {(['all', 'unanswered', 'incorrect', 'correct'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => {
                            setStatusFilter(st);
                            setPage(1);
                          }}
                          className={`px-2 py-1 rounded-md capitalize font-medium transition-colors ${
                            statusFilter === st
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
                      htmlFor="cw-mcq-conf-select"
                      className="block text-[11px] font-medium text-muted"
                    >
                      Confidence Tag
                    </label>
                    <select
                      id="cw-mcq-conf-select"
                      value={confidenceFilter}
                      onChange={(e) => {
                        setConfidenceFilter(e.target.value as 'ALL' | StudyConfidenceTag);
                        setPage(1);
                      }}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-subtle bg-canvas text-primary focus:outline-none focus:border-accent"
                    >
                      <option value="ALL">All Confidence Tags</option>
                      <option value="Confident">Confident</option>
                      <option value="Edge-Case Trap">Edge-Case Trap</option>
                      <option value="Needs Revisit">Needs Revisit</option>
                    </select>
                  </div>

                  {(statusFilter !== 'all' || confidenceFilter !== 'ALL') && (
                    <button
                      type="button"
                      onClick={() => {
                        setStatusFilter('all');
                        setConfidenceFilter('ALL');
                        setPage(1);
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
      </section>

      {/* Active Focused MCQ Card (Instant Interactive Runner + Voice Assist) */}
      {!activeMcq ? (
        <div className="rounded-xl border border-subtle bg-card p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-primary">
            No MCQs match the active subject, status, difficulty, or confidence filters.
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="btn-tactile px-4 py-2 rounded-lg bg-accent text-accent-contrast text-xs font-semibold hover:bg-accent-hover"
          >
            Reset MCQ Filters
          </button>
        </div>
      ) : (
        <section
          ref={activeCardRef}
          aria-label={`Active MCQ ${activeMcq.number}`}
          className="rounded-xl border border-subtle bg-card overflow-hidden"
        >
          {/* Card Top Bar: Question # + Concept + Voice Assist Controls */}
          <div className="px-4 sm:px-5 py-3 bg-secondary border-b border-subtle flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums min-w-0">
              <span className="font-mono font-bold text-accent">
                Q#{String(activeMcq.number).padStart(3, '0')} / {roleMcqs.length}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-primary">{activeMcq.subjectLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-accent">{activeMcq.conceptTag}</span>
              <span
                className={`px-2 py-0.5 rounded-md text-[11px] font-medium whitespace-nowrap ${
                  activeMcq.difficulty === 'Easy'
                    ? 'badge-easy'
                    : activeMcq.difficulty === 'Medium'
                    ? 'badge-medium'
                    : 'badge-hard'
                }`}
              >
                {activeMcq.difficulty}
              </span>
            </div>

            {/* Voice Assist Toolbar + Ask AI Mentor Pill */}
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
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
                disabled={!speechSupported}
                onClick={() => handlePlayVoice('full')}
                className={`btn-tactile px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-45 ${
                  voiceMode !== 'idle' && voiceFullQueue
                    ? 'bg-accent text-accent-contrast border-accent'
                    : 'bg-card border-subtle text-primary hover:border-accent'
                }`}
              >
                {voiceMode !== 'idle' && voiceFullQueue ? (
                  <>
                    <Square className="w-3 h-3 fill-current" />
                    <span>Stop Full</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-accent" />
                    <span>Read Full</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={!speechSupported}
                onClick={() => handlePlayVoice('question')}
                className={`btn-tactile px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 disabled:opacity-45 ${
                  voiceMode !== 'idle' && !voiceFullQueue && activeVoiceSection === 'question'
                    ? 'bg-accent text-accent-contrast border-accent'
                    : 'bg-card border-subtle text-primary hover:border-accent'
                }`}
              >
                <span>Question</span>
              </button>

              <button
                type="button"
                disabled={!speechSupported}
                onClick={() => handlePlayVoice('debrief')}
                className={`btn-tactile px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 disabled:opacity-45 ${
                  voiceMode !== 'idle' && !voiceFullQueue && activeVoiceSection === 'debrief'
                    ? 'bg-accent text-accent-contrast border-accent'
                    : 'bg-card border-subtle text-primary hover:border-accent'
                }`}
              >
                <span>Explanation</span>
              </button>

              {voiceMode !== 'idle' && (
                <>
                  <button
                    type="button"
                    onClick={handlePauseResumeVoice}
                    className="btn-tactile px-2 py-1 rounded-lg border border-subtle bg-card hover:border-accent text-[11px] font-semibold text-primary flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    {voiceMode === 'playing' ? (
                      <>
                        <Pause className="w-3 h-3" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3" />
                        <span>Resume</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={stopVoice}
                    aria-label="Stop Voice Assist"
                    className="btn-tactile px-2 py-1 rounded-lg border border-subtle bg-card hover:border-accent text-[11px] font-semibold text-primary flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    <span>Stop</span>
                  </button>
                </>
              )}

              <div className="flex items-center gap-0.5 rounded-lg border border-subtle bg-canvas p-0.5">
                {VOICE_SPEEDS.map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => handleVoiceSpeedChange(spd)}
                    className={`px-1.5 py-0.5 rounded text-[11px] font-mono tabular-nums transition-colors ${
                      voiceSpeed === spd
                        ? 'bg-accent text-accent-contrast font-bold'
                        : 'text-muted hover:text-primary'
                    }`}
                  >
                    {spd === 1 ? '1.0x' : `${spd}x`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="p-4 sm:p-5 space-y-4">
            {/* Prompt & Optional Code Snippet */}
            <div
              className={`rounded-xl border p-4 space-y-3 transition-colors ${
                activeVoiceSection === 'question' && voiceMode !== 'idle'
                  ? 'border-accent bg-accent/5'
                  : 'border-subtle bg-canvas/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px] text-muted">
                <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
                  <HelpCircle className="w-3.5 h-3.5 text-accent" />
                  <span>Interview Scenario</span>
                </span>
                {activeVoiceSection === 'question' && voiceMode !== 'idle' && (
                  <span className="font-semibold text-accent">Reading Question Aloud</span>
                )}
              </div>

              <p className="text-sm sm:text-[15px] text-primary leading-relaxed font-medium">
                {renderFormattedText(activeMcq.scenarioPrompt)}
              </p>

              {activeMcq.codeSnippet && (
                <pre className="p-3 rounded-lg border border-subtle bg-elevated text-xs font-mono text-primary overflow-x-auto leading-relaxed">
                  <code>{activeMcq.codeSnippet}</code>
                </pre>
              )}
            </div>

            {/* 4 Interactive Answer Choices */}
            <div className="grid grid-cols-1 gap-2">
              {activeMcq.options.map((optText, optIdx) => {
                const isSelected = activeAnswer?.selectedIndex === optIdx;
                const isCorrectOpt = activeMcq.correctIndex === optIdx;
                const revealed = Boolean(activeAnswer);

                let cardStyle =
                  'border-subtle bg-canvas hover:border-accent text-primary';
                if (revealed) {
                  if (isCorrectOpt) {
                    cardStyle =
                      'border-emerald-500/70 bg-emerald-500/10 text-primary';
                  } else if (isSelected && !isCorrectOpt) {
                    cardStyle =
                      'border-rose-500/70 bg-rose-500/10 text-primary';
                  } else {
                    cardStyle = 'border-subtle bg-canvas/50 text-muted';
                  }
                }

                return (
                  <button
                    key={optIdx}
                    type="button"
                    onClick={() =>
                      onRecordMcqAnswer(
                        activeMcq.id,
                        optIdx,
                        optIdx === activeMcq.correctIndex
                      )
                    }
                    className={`w-full text-left px-3.5 py-3 rounded-xl border transition-colors flex items-start gap-3 ${cardStyle}`}
                  >
                    <span
                      className={`w-6 h-6 rounded-md border flex items-center justify-center font-mono text-xs font-bold shrink-0 mt-0.5 ${
                        revealed && isCorrectOpt
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : revealed && isSelected && !isCorrectOpt
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'bg-card border-subtle text-primary'
                      }`}
                    >
                      {OPTION_LETTERS[optIdx]}
                    </span>
                    <span className="text-xs sm:text-sm leading-relaxed flex-1">
                      {renderFormattedText(optText)}
                    </span>
                    {revealed && isCorrectOpt && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-[#10B981] shrink-0 mt-0.5" />
                    )}
                    {revealed && isSelected && !isCorrectOpt && (
                      <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Instant Debrief (Shown immediately once answered) */}
            {activeAnswer && (
              <div
                className={`rounded-xl border p-4 space-y-3 transition-colors ${
                  activeVoiceSection === 'debrief' && voiceMode !== 'idle'
                    ? 'border-accent bg-accent/5'
                    : 'border-subtle bg-secondary/45'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold">
                    {activeAnswer.correct ? (
                      <span className="text-emerald-700 dark:text-[#10B981] flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          Correct — Option {OPTION_LETTERS[activeMcq.correctIndex]}
                        </span>
                      </span>
                    ) : (
                      <span className="text-rose-700 dark:text-rose-400 flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4" />
                        <span>
                          Incorrect (You chose {OPTION_LETTERS[activeAnswer.selectedIndex]}; Correct is{' '}
                          {OPTION_LETTERS[activeMcq.correctIndex]})
                        </span>
                      </span>
                    )}
                  </div>

                  {activeVoiceSection === 'debrief' && voiceMode !== 'idle' && (
                    <span className="text-[11px] font-semibold text-accent">
                      Reading Explanation Aloud
                    </span>
                  )}
                </div>

                <div className="text-xs sm:text-[13px] text-primary leading-relaxed">
                  <span className="font-bold text-accent">Why Correct Answer Works: </span>
                  {renderFormattedText(activeMcq.debrief.whyCorrectWorks)}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {activeMcq.debrief.whyOptionsFail.map((reason, idx) => {
                    const isRight = idx === activeMcq.correctIndex;
                    return (
                      <div
                        key={idx}
                        className={`p-2.5 rounded-lg border text-xs leading-relaxed ${
                          isRight
                            ? 'border-emerald-500/40 bg-emerald-500/5 text-primary'
                            : 'border-subtle bg-card text-muted'
                        }`}
                      >
                        <span className="font-mono font-bold text-primary mr-1.5">
                          {OPTION_LETTERS[idx]}:
                        </span>
                        {renderFormattedText(reason)}
                      </div>
                    );
                  })}
                </div>

                <div className="p-2.5 rounded-lg border border-subtle bg-card text-xs text-primary leading-relaxed flex items-start gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-accent">Interviewer Follow-Up: </span>
                    {renderFormattedText(activeMcq.debrief.interviewerFollowUp)}
                  </div>
                </div>
              </div>
            )}

            {/* Quick AI Mentor Bar & Inline Collapsible Panel */}
            <div className="pt-2 border-t border-subtle/70 space-y-3">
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

            {/* Confidence Tags + Navigation Footer */}
            <div className="pt-2 border-t border-subtle flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-muted flex items-center gap-1 mr-1">
                  <Flag className="w-3 h-3 text-accent" />
                  <span>Confidence:</span>
                </span>
                {CONFIDENCE_OPTIONS.map((opt) => {
                  const selected = activeConfidence === opt.tag;
                  return (
                    <button
                      key={opt.tag}
                      type="button"
                      onClick={() =>
                        onSetQuestionConfidence(activeMcq.id, selected ? null : opt.tag)
                      }
                      aria-pressed={selected}
                      className={`btn-tactile px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1 ${
                        selected
                          ? 'bg-accent text-accent-contrast border-accent'
                          : 'bg-canvas border-subtle text-primary hover:border-accent'
                      }`}
                    >
                      {selected && <Check className="w-3 h-3" />}
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                <button
                  type="button"
                  disabled={activeFilteredIdx <= 0}
                  onClick={() => handleStepQuestion(-1)}
                  className="btn-tactile px-2.5 py-1.5 rounded-lg border border-subtle bg-canvas hover:border-accent disabled:opacity-40 font-semibold text-primary flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Prev MCQ</span>
                </button>
                <span className="font-mono text-muted">
                  {activeFilteredIdx + 1} / {filteredMcqs.length}
                </span>
                <button
                  type="button"
                  disabled={activeFilteredIdx >= filteredMcqs.length - 1}
                  onClick={() => handleStepQuestion(1)}
                  className="btn-tactile px-2.5 py-1.5 rounded-lg border border-subtle bg-canvas hover:border-accent disabled:opacity-40 font-semibold text-primary flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <span>Next MCQ</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleJumpNextUnanswered}
                  className="btn-tactile px-3 py-1.5 rounded-lg bg-accent text-accent-contrast hover:bg-accent-hover font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>Next Unanswered</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Paginated 100-MCQ Directory with Top & Bottom Controls */}
      <div
        ref={directoryTopRef}
        className="rounded-xl border border-subtle bg-card overflow-hidden"
      >
        {renderPaginationBar('top')}

        {pagedMcqs.length === 0 ? (
          <div className="py-10 px-4 text-center text-xs text-muted">
            No MCQs on this page match your filters.
          </div>
        ) : (
          <div className="divide-y divide-subtle">
            {pagedMcqs.map((q) => {
              const ans = mcqAnswers[q.id];
              const isActive = activeMcq?.id === q.id;
              const conf = questionConfidence[q.id];
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => selectQuestionAndSyncPage(q, true)}
                  className={`w-full text-left px-4 py-3 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                    isActive ? 'bg-accent/10' : 'hover:bg-canvas/70'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted tabular-nums">
                      <span className="font-mono font-bold text-accent">
                        Q#{String(q.number).padStart(3, '0')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-primary">{q.subjectLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{q.conceptTag}</span>
                      {conf && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-accent">{conf}</span>
                        </>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm font-medium text-primary line-clamp-2">
                      {stripMarkdownForSpeech(q.scenarioPrompt)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[11px] font-medium whitespace-nowrap ${
                        q.difficulty === 'Easy'
                          ? 'badge-easy'
                          : q.difficulty === 'Medium'
                          ? 'badge-medium'
                          : 'badge-hard'
                      }`}
                    >
                      {q.difficulty}
                    </span>

                    {ans ? (
                      ans.correct ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-[#10B981] text-[11px] font-semibold whitespace-nowrap">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Correct</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-400 text-[11px] font-semibold whitespace-nowrap">
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Wrong ({OPTION_LETTERS[ans.selectedIndex]})</span>
                        </span>
                      )
                    ) : (
                      <span className="px-2.5 py-1 rounded-lg border border-subtle bg-canvas text-[11px] font-semibold text-primary whitespace-nowrap">
                        {isActive ? 'Active' : 'Practice'}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {renderPaginationBar('bottom')}
      </div>
    </div>
  );
};
