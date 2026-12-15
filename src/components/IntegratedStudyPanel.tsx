import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Code2,
  Database,
  Eye,
  EyeOff,
  Flag,
  Layers,
  ListChecks,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Terminal,
  Volume2,
} from 'lucide-react';
import { DATASETS } from '../data/datasets';
import { ALL_QUESTIONS } from '../data/questions';
import {
  QuestionStudySession,
  StudySpeechSectionId,
} from '../data/problemStudySessions';
import { resolveFourPartLearnCard } from '../data/studyGuideGlossary';
import { Question, StudyConfidenceTag } from '../types/platform';
import { extractDatasetPreviewFromSql } from '../utils/datasetPreviewExtractor';
import {
  buildFivePartQuestionAnatomy,
  resolveQuestionDomainAndFormat,
  stripRawMarkdown,
} from '../data/industryDomainCatalog';
import { resolveQuestionProjectArc } from '../data/projectArcs';
import { pickNaturalEnglishVoice } from '../utils/speechVoice';

function renderCleanLearnText(raw: string): React.ReactNode {
  if (!raw) return null;
  const normalized = raw.replace(/^#{1,6}\s+/gm, '');
  const parts = normalized.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 mx-0.5 rounded-md bg-secondary/75 border border-subtle/80 font-mono text-[11px] font-semibold text-primary"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
      return (
        <strong key={idx} className="font-bold text-primary">
          {part.slice(2, -2)}
        </strong>
      );
    }
    // Strip any stray unmatched backticks or markdown bold markers so none ever leak literally
    const cleanText = part.replace(/`/g, '').replace(/\*\*/g, '');
    return <React.Fragment key={idx}>{cleanText}</React.Fragment>;
  });
}

function cleanLearnHeading(raw: string): string {
  return stripRawMarkdown(raw);
}

interface IntegratedStudyPanelProps {
  question: Question;
  session: QuestionStudySession;
  isRead: boolean;
  onToggleRead: (read: boolean) => void;
  confidence?: StudyConfidenceTag;
  onSetConfidence: (tag: StudyConfidenceTag | null) => void;
  onJumpToMode: (mode: 'question' | 'workspace') => void;
  onSelectSiblingQuestion?: (q: Question) => void;
}

type VoicePlaybackMode = 'idle' | 'playing' | 'paused';
const VOICE_SPEEDS = [0.9, 1.0, 1.15] as const;

const CONFIDENCE_OPTIONS: Array<{ tag: StudyConfidenceTag; label: string }> = [
  { tag: 'Confident', label: 'Confident' },
  { tag: 'Edge-Case Trap', label: 'Edge-Case Trap' },
  { tag: 'Needs Revisit', label: 'Needs Revisit' },
];

export const IntegratedStudyPanel: React.FC<IntegratedStudyPanelProps> = ({
  question,
  session,
  isRead,
  onToggleRead,
  confidence,
  onSetConfidence,
  onJumpToMode,
  onSelectSiblingQuestion,
}) => {
  const { guide } = session;
  const { domain: industryDomain, dataFormat } = useMemo(
    () => resolveQuestionDomainAndFormat(question),
    [question]
  );
  const fivePartAnatomy = useMemo(
    () => buildFivePartQuestionAnatomy(question),
    [question]
  );
  const arcContext = useMemo(
    () => resolveQuestionProjectArc(question),
    [question]
  );
  const siblingApproaches = useMemo(() => {
    const baseId = question.variantOfId || question.id;
    return ALL_QUESTIONS.filter(
      (q) => q.id !== question.id && (q.id === baseId || q.variantOfId === baseId)
    );
  }, [question.id, question.variantOfId]);
  const dataset =
    question.customDataset ||
    (question.datasetId ? DATASETS[question.datasetId] : undefined);
  const extractedTables = useMemo(() => {
    if (dataset) return extractDatasetPreviewFromSql(dataset);
    if (question.modelingSpec?.starterTables?.length) {
      const sampleVal = (colName: string, dataType: string, rowIdx: number): string => {
        const lowerN = colName.toLowerCase();
        const upperT = dataType.toUpperCase();
        if (lowerN === 'is_current') return rowIdx === 0 ? '0' : '1';
        if (lowerN === 'effective_from') return rowIdx === 0 ? '2025-01-01' : '2026-03-15';
        if (lowerN === 'effective_to') return rowIdx === 0 ? '2026-03-14' : '9999-12-31';
        if (lowerN.endsWith('_sk') || lowerN === 'id') return String(1001 + rowIdx);
        if (lowerN.endsWith('_id') || lowerN.endsWith('_nk')) return `ENT-${101 + rowIdx}`;
        if (upperT.includes('BOOL')) return rowIdx === 0 ? 'true' : 'false';
        if (upperT.includes('TIMESTAMP')) return `2026-0${rowIdx + 2}-15 09:30:00`;
        if (upperT.includes('DATE')) return `2026-0${rowIdx + 2}-15`;
        if (upperT.includes('DECIMAL') || upperT.includes('NUMERIC') || upperT.includes('FLOAT')) {
          return (149.5 + rowIdx * 230.25).toFixed(2);
        }
        if (upperT.includes('INT')) return String((rowIdx + 1) * 12);
        if (lowerN.includes('status') || lowerN.includes('tier')) {
          return rowIdx === 0 ? 'STANDARD' : 'ENTERPRISE';
        }
        return `${colName}_${rowIdx + 1}`;
      };

      return question.modelingSpec.starterTables.map((st) => ({
        tableName: `${st.name} (${st.tableType})`,
        columns: st.columns.map((c) => ({
          name: c.name,
          type: `${c.dataType}${c.keyType ? ` · ${c.keyType}` : ''}`,
          notes: st.grain || `${st.tableType} attribute`,
        })),
        sampleRows: [0, 1].map((rIdx) =>
          st.columns.map((c) => sampleVal(c.name, c.dataType, rIdx))
        ),
      }));
    }
    const exTables: Array<{
      tableName: string;
      columns: Array<{ name: string; type: string; notes: string }>;
      sampleRows: Array<Array<string | number | null>>;
    }> = [];
    const firstEx = question.examples?.[0];
    if (firstEx?.inputTable) {
      exTables.push({
        tableName: `${firstEx.inputTable.tableName} (Sample Input)`,
        columns: firstEx.inputTable.columns.map((c, idx) => ({
          name: c,
          type: typeof firstEx.inputTable!.rows[0]?.[idx] === 'number' ? 'NUMERIC' : 'TEXT',
          notes: idx === 0 ? 'Key / Identifier' : 'Input Attribute',
        })),
        sampleRows: firstEx.inputTable.rows,
      });
    }
    if (firstEx?.outputTable) {
      exTables.push({
        tableName: `${firstEx.outputTable.tableName} (Expected Output)`,
        columns: firstEx.outputTable.columns.map((c, idx) => ({
          name: c,
          type: typeof firstEx.outputTable!.rows[0]?.[idx] === 'number' ? 'NUMERIC' : 'TEXT',
          notes: idx === 0 ? 'Key / Group' : 'Output Metric',
        })),
        sampleRows: firstEx.outputTable.rows,
      });
    }
    return exTables;
  }, [dataset, question]);

  // Interactive states
  const [defMcqAnswers, setDefMcqAnswers] = useState<Record<string, number>>({});
  const traceCount = guide.workedExample.traceSteps.length;
  const [revealedSteps, setRevealedSteps] = useState<number>(1);
  const [showCleanOutput, setShowCleanOutput] = useState<boolean>(false);
  const [recapFocusMode, setRecapFocusMode] = useState<boolean>(false);

  // Browser SpeechSynthesis Voice Assist (zero WebSockets)
  const speechSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined';

  const [voiceSpeed, setVoiceSpeed] = useState<number>(1.0);
  const [playbackMode, setPlaybackMode] = useState<VoicePlaybackMode>('idle');
  const [activeSectionId, setActiveSectionId] = useState<StudySpeechSectionId | null>(null);
  const [playingFullQueue, setPlayingFullQueue] = useState<boolean>(false);
  const voiceRunIdRef = useRef<number>(0);

  const stopVoice = useCallback(() => {
    voiceRunIdRef.current += 1;
    if (speechSupported) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore synthesis cancel errors
      }
    }
    setPlaybackMode('idle');
    setActiveSectionId(null);
    setPlayingFullQueue(false);
  }, [speechSupported]);

  useEffect(() => {
    setDefMcqAnswers({});
    setRevealedSteps(1);
    setShowCleanOutput(false);
    setRecapFocusMode(false);
    stopVoice();
    return () => {
      stopVoice();
    };
  }, [session.questionId, stopVoice]);

  useEffect(() => {
    if (!speechSupported) return;
    try {
      window.speechSynthesis.getVoices();
    } catch {
      // Ignore
    }
  }, [speechSupported]);

  const speakQueue = useCallback(
    (
      sectionsToSpeak: QuestionStudySession['speechSections'],
      startIdx: number,
      rate: number,
      isFullRun: boolean
    ) => {
      if (!speechSupported || startIdx >= sectionsToSpeak.length) {
        setPlaybackMode('idle');
        setActiveSectionId(null);
        setPlayingFullQueue(false);
        return;
      }

      const runId = voiceRunIdRef.current;
      const currentSection = sectionsToSpeak[startIdx];
      const utterance = new window.SpeechSynthesisUtterance(currentSection.speechText);
      const naturalVoice = pickNaturalEnglishVoice('female');
      if (naturalVoice) {
        utterance.voice = naturalVoice;
        utterance.lang = naturalVoice.lang || 'en-US';
      } else {
        utterance.lang = 'en-US';
      }
      utterance.rate = rate;
      utterance.pitch = 1.01;

      setActiveSectionId(currentSection.id);
      setPlaybackMode('playing');
      setPlayingFullQueue(isFullRun);

      utterance.onend = () => {
        if (voiceRunIdRef.current !== runId) return;
        if (startIdx + 1 < sectionsToSpeak.length) {
          speakQueue(sectionsToSpeak, startIdx + 1, rate, isFullRun);
        } else {
          setPlaybackMode('idle');
          setActiveSectionId(null);
          setPlayingFullQueue(false);
        }
      };

      utterance.onerror = () => {
        if (voiceRunIdRef.current !== runId) return;
        setPlaybackMode('idle');
        setActiveSectionId(null);
        setPlayingFullQueue(false);
      };

      window.speechSynthesis.speak(utterance);
    },
    [speechSupported]
  );

  const handleListenFull = useCallback(() => {
    if (!speechSupported) return;
    stopVoice();
    const runId = voiceRunIdRef.current;
    window.setTimeout(() => {
      if (voiceRunIdRef.current !== runId) return;
      speakQueue(session.speechSections, 0, voiceSpeed, true);
    }, 40);
  }, [speechSupported, stopVoice, speakQueue, session.speechSections, voiceSpeed]);

  const handleListenSection = useCallback(
    (sectionId: StudySpeechSectionId) => {
      if (!speechSupported) return;
      if (activeSectionId === sectionId && playbackMode !== 'idle') {
        stopVoice();
        return;
      }
      const target = session.speechSections.find((s) => s.id === sectionId);
      if (!target) return;
      stopVoice();
      const runId = voiceRunIdRef.current;
      window.setTimeout(() => {
        if (voiceRunIdRef.current !== runId) return;
        speakQueue([target], 0, voiceSpeed, false);
      }, 40);
    },
    [speechSupported, activeSectionId, playbackMode, stopVoice, session.speechSections, speakQueue, voiceSpeed]
  );

  const handlePauseResume = useCallback(() => {
    if (!speechSupported || playbackMode === 'idle') return;
    try {
      if (playbackMode === 'playing') {
        window.speechSynthesis.pause();
        setPlaybackMode('paused');
      } else {
        window.speechSynthesis.resume();
        setPlaybackMode('playing');
      }
    } catch {
      stopVoice();
    }
  }, [speechSupported, playbackMode, stopVoice]);

  const handleSpeedChange = useCallback(
    (nextSpeed: number) => {
      setVoiceSpeed(nextSpeed);
      if (playbackMode !== 'idle' && activeSectionId) {
        const idx = session.speechSections.findIndex((s) => s.id === activeSectionId);
        if (idx !== -1) {
          const wasFull = playingFullQueue;
          stopVoice();
          const runId = voiceRunIdRef.current;
          window.setTimeout(() => {
            if (voiceRunIdRef.current !== runId) return;
            const list = wasFull
              ? session.speechSections.slice(idx)
              : [session.speechSections[idx]];
            speakQueue(list, 0, nextSpeed, wasFull);
          }, 40);
        }
      }
    },
    [playbackMode, activeSectionId, playingFullQueue, session.speechSections, stopVoice, speakQueue]
  );

  const renderSectionListenBtn = (sectionId: StudySpeechSectionId, sectionLabel: string) => {
    const isThisActive = activeSectionId === sectionId && playbackMode !== 'idle';
    return (
      <button
        type="button"
        disabled={!speechSupported}
        onClick={() => handleListenSection(sectionId)}
        title={!speechSupported ? 'Browser speech synthesis unavailable' : `Listen to ${sectionLabel}`}
        className={`btn-tactile px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors disabled:opacity-45 ${
          isThisActive
            ? 'bg-accent text-accent-contrast border-accent'
            : 'bg-canvas border-subtle text-primary hover:border-accent'
        }`}
      >
        {isThisActive ? (
          <>
            <Square className="w-3 h-3 fill-current shrink-0" />
            <span>{playbackMode === 'paused' ? 'Paused' : 'Stop Audio'}</span>
          </>
        ) : (
          <>
            <Volume2 className="w-3.5 h-3.5 text-accent shrink-0" />
            <span>Listen</span>
          </>
        )}
      </button>
    );
  };

  return (
    <section
      aria-label={`Integrated Study Flow for ${question.title}`}
      className="clay-card text-primary overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 sm:px-6 py-4 bg-secondary border-b border-subtle flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted tabular-nums">
            <span className="font-bold text-accent">Learn · 5-Part Study Flow</span>
            <span aria-hidden="true">·</span>
            <span className="px-2 py-0.5 rounded-full bg-card border border-subtle font-bold text-primary">
              {industryDomain.label}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-canvas border border-subtle font-bold text-accent">
              {dataFormat.label}
            </span>
            <span aria-hidden="true">·</span>
            <span>{question.concept}</span>
            <span aria-hidden="true">·</span>
            <span>{question.difficulty}</span>
          </div>
          <h2 className="font-display text-base sm:text-lg font-extrabold text-primary">
            {question.title}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setRecapFocusMode((v) => !v)}
            aria-pressed={recapFocusMode}
            className={`px-3.5 py-1.5 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              recapFocusMode ? 'clay-btn-teal' : 'clay-pill text-primary'
            }`}
          >
            <span>{recapFocusMode ? 'Full Study Flow' : '60s Recap'}</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleRead(!isRead)}
            aria-pressed={isRead}
            className={`px-3.5 py-1.5 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              isRead ? 'badge-easy rounded-full' : 'clay-pill text-primary'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{isRead ? 'Session Read' : 'Mark Read'}</span>
          </button>

          <button
            type="button"
            onClick={() => onJumpToMode('question')}
            className="clay-btn-coral px-3.5 py-1.5 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Back to Solve</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </button>
        </div>
      </div>

      <div className="p-4 sm:p-6 space-y-7 text-xs sm:text-[13px]">
        {/* Voice Assist + Confidence Controls */}
        <div className="rounded-xl border border-subtle bg-canvas p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 pr-1 text-xs font-semibold text-primary whitespace-nowrap">
              <Volume2 className="w-4 h-4 text-accent shrink-0" />
              <span>Voice Assist</span>
            </div>

            {speechSupported ? (
              <>
                <button
                  type="button"
                  onClick={handleListenFull}
                  className={`btn-tactile px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    playbackMode !== 'idle' && playingFullQueue
                      ? 'bg-accent text-accent-contrast'
                      : 'bg-card border border-subtle text-primary hover:border-accent'
                  }`}
                >
                  <Play className="w-3.5 h-3.5 shrink-0" />
                  <span>Listen Full Study Session</span>
                </button>

                {playbackMode !== 'idle' && (
                  <>
                    <button
                      type="button"
                      onClick={handlePauseResume}
                      className="btn-tactile px-2.5 py-1.5 rounded-lg border border-subtle bg-card hover:border-accent text-xs font-semibold text-primary flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      {playbackMode === 'playing' ? (
                        <>
                          <Pause className="w-3.5 h-3.5 text-accent" />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 text-accent" />
                          <span>Resume</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={stopVoice}
                      className="btn-tactile px-2.5 py-1.5 rounded-lg border border-danger/40 text-danger hover:bg-danger/10 text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      <span>Stop</span>
                    </button>
                  </>
                )}

                <div
                  className="flex items-center gap-1 p-0.5 rounded-lg border border-subtle bg-card"
                  role="group"
                  aria-label="Voice Speed"
                >
                  {VOICE_SPEEDS.map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => handleSpeedChange(spd)}
                      className={`px-2 py-1 rounded text-[11px] font-mono font-semibold tabular-nums transition-colors ${
                        voiceSpeed === spd
                          ? 'bg-accent text-accent-contrast'
                          : 'text-muted hover:text-primary'
                      }`}
                    >
                      {spd === 1 ? '1.0x' : `${spd}x`}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <span className="text-[11px] text-muted">
                Browser speech synthesis unavailable in this environment.
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-muted flex items-center gap-1 mr-1">
              <Flag className="w-3 h-3 text-accent shrink-0" />
              Confidence:
            </span>
            {CONFIDENCE_OPTIONS.map((opt) => {
              const selected = confidence === opt.tag;
              const activeTone =
                opt.tag === 'Confident'
                  ? 'badge-easy'
                  : opt.tag === 'Edge-Case Trap'
                  ? 'badge-medium'
                  : 'badge-hard';
              return (
                <button
                  key={opt.tag}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onSetConfidence(opt.tag)}
                  className={`btn-tactile px-2.5 py-1 rounded-lg border text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    selected
                      ? activeTone
                      : 'bg-card border-subtle text-muted hover:text-primary hover:border-accent'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* LAYER 0: Complete 5-Part Question Study Anatomy */}
        {!recapFocusMode && (
          <div className="space-y-4">
            {/* Part 1: Domain, Data Format/Workload & Topic Header */}
            <div className="clay-inset rounded-2xl p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-accent">
                  Part 1 · Industry Domain, Data Format &amp; Workload Header
                </div>
                <span className="text-[11px] font-mono text-muted">
                  {fivePartAnatomy.domainFormatHeader.datasetSummary}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl border border-subtle bg-card p-3 space-y-1">
                  <div className="text-[10.5px] font-bold uppercase text-accent">Industry Domain</div>
                  <div className="font-bold text-primary">{fivePartAnatomy.domainFormatHeader.domainLabel}</div>
                  <p className="text-muted leading-relaxed">
                    {renderCleanLearnText(fivePartAnatomy.domainFormatHeader.domainFlavor)}
                  </p>
                </div>
                <div className="rounded-xl border border-subtle bg-card p-3 space-y-1">
                  <div className="text-[10.5px] font-bold uppercase text-accent">Data Format &amp; Workload</div>
                  <div className="font-bold text-primary">{fivePartAnatomy.domainFormatHeader.dataFormatLabel}</div>
                  <p className="text-muted leading-relaxed">
                    {renderCleanLearnText(fivePartAnatomy.domainFormatHeader.formatQuirks)}
                  </p>
                </div>
                <div className="rounded-xl border border-subtle bg-card p-3 space-y-1">
                  <div className="text-[10.5px] font-bold uppercase text-accent">Primary Topic</div>
                  <div className="font-bold text-primary">{fivePartAnatomy.domainFormatHeader.topicLabel}</div>
                  <p className="text-muted leading-relaxed">
                    {renderCleanLearnText(fivePartAnatomy.conceptAndSyntaxGuide.dialectNote)}
                  </p>
                </div>
              </div>
            </div>

            {/* Part 2: Word-by-Word Prompt Breakdown + Part 3: Concept & Syntax Guide */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
              <div className="lg:col-span-6 clay-inset rounded-2xl p-4 space-y-2.5">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-accent">
                  Part 2 · Word-by-Word / Clause Breakdown
                </div>
                <div className="space-y-2">
                  {fivePartAnatomy.wordByWordBreakdown.map((item, idx) => (
                    <div key={idx} className="rounded-xl border border-subtle bg-card p-3 space-y-1 text-xs">
                      <div className="font-bold text-primary">{renderCleanLearnText(item.phrase)}</div>
                      <p className="text-muted leading-relaxed">{renderCleanLearnText(item.meaning)}</p>
                      <p className="text-accent font-semibold text-[11px]">
                        Requirement: {renderCleanLearnText(item.requirement)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-6 clay-inset rounded-2xl p-4 space-y-3 flex flex-col">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-accent">
                  Part 3 · Topic Concept &amp; Syntax Blueprint
                </div>
                <p className="text-xs text-primary leading-relaxed">
                  {renderCleanLearnText(fivePartAnatomy.conceptAndSyntaxGuide.definition)}
                </p>
                <div className="text-[11px] font-semibold text-muted">
                  Profile: {renderCleanLearnText(fivePartAnatomy.conceptAndSyntaxGuide.keyTypes)}
                </div>
                <div className="rounded-xl border border-subtle bg-editor p-3 font-mono text-[11px] font-semibold text-primary overflow-x-auto leading-relaxed">
                  {stripRawMarkdown(fivePartAnatomy.conceptAndSyntaxGuide.syntaxPattern)}
                </div>
              </div>
            </div>

            {/* Part 4: Data Modelling Blueprint & Part 5: Engineer Approach */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
              <div className="lg:col-span-6 clay-inset rounded-2xl p-4 space-y-2.5">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-accent">
                  Part 4 · Data Modelling Blueprint &amp; Edge Traps
                </div>
                <div className="rounded-xl border border-subtle bg-card p-3 space-y-1 text-xs">
                  <div className="text-[10.5px] font-bold uppercase text-muted">Target Grain</div>
                  <div className="font-semibold text-primary">
                    {renderCleanLearnText(fivePartAnatomy.dataModellingBlueprint.grain)}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {fivePartAnatomy.dataModellingBlueprint.entities.map((ent, idx) => (
                    <div key={idx} className="rounded-xl border border-subtle bg-card p-2.5 text-xs space-y-0.5">
                      <div className="text-[10px] font-bold uppercase text-accent">{ent.role}</div>
                      <div className="font-mono font-bold text-primary">{ent.name}</div>
                      <div className="text-[11px] text-muted font-mono">{ent.keys}</div>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-muted leading-relaxed">
                  <strong className="text-primary">Relationships:</strong>{' '}
                  {renderCleanLearnText(fivePartAnatomy.dataModellingBlueprint.relationships)}
                </p>
              </div>

              <div className="lg:col-span-6 clay-inset rounded-2xl p-4 space-y-2.5">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-accent">
                  Part 5 · Senior Engineer Approach (Clarify -&gt; Edge Cases -&gt; Plan)
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="font-bold text-primary">Ambiguities to Clarify First:</div>
                  <ul className="space-y-1 text-muted">
                    {fivePartAnatomy.engineerApproach.ambiguitiesToClarify.map((amb, i) => (
                      <li key={i}>• {renderCleanLearnText(amb)}</li>
                    ))}
                  </ul>
                </div>
                <div className="space-y-1.5 text-xs pt-1 border-t border-subtle/60">
                  <div className="font-bold text-primary">Execution Sequence:</div>
                  <ol className="space-y-1 text-primary/90">
                    {fivePartAnatomy.engineerApproach.stepByStepPlan.map((stp, i) => (
                      <li key={i}>
                        <span className="font-mono font-bold text-accent mr-1.5">{i + 1}.</span>
                        {renderCleanLearnText(stp)}
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </div>

            {/* Connected Project Arc Bridge: How This Connects Next */}
            <div className="clay-inset rounded-2xl p-4 border border-accent/25 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-accent">
                  <span>How This Connects Next · {arcContext.arc.title}</span>
                  <span className="px-2 py-0.5 rounded-full bg-card border border-subtle text-[10px] font-mono text-primary normal-case">
                    {stripRawMarkdown(fivePartAnatomy.howThisConnectsNext.currentStepLabel)} →{' '}
                    {stripRawMarkdown(fivePartAnatomy.howThisConnectsNext.nextStepLabel)}
                  </span>
                </div>
                <p className="text-xs text-primary/90 leading-relaxed">
                  {stripRawMarkdown(arcContext.bridgeExplanation)}
                </p>
              </div>
              {arcContext.nextStep && onSelectSiblingQuestion && (
                <button
                  type="button"
                  onClick={() => onSelectSiblingQuestion(arcContext.nextStep!.question)}
                  className="clay-btn-teal px-3.5 py-2 text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>
                    Step {arcContext.nextStep.stepNumber}: {arcContext.nextStep.shortTag}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* LAYER 1: Terms & Plain-English Definitions + Mini MCQs */}
        {!recapFocusMode && (
        <>
        <div
          className={`space-y-4 rounded-xl ${
            activeSectionId === 'terms' && playbackMode !== 'idle'
              ? 'p-3 border border-accent bg-elevated/60'
              : ''
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-accent shrink-0" />
              <h3 className="font-display text-sm sm:text-[15px] font-bold text-primary">
                Layer 1 · Terms &amp; Concepts Explained From Scratch + Quick Definition MCQs
              </h3>
            </div>
            {renderSectionListenBtn('terms', 'Layer 1 Terms')}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-stretch">
            {guide.glossaryTerms.map((item, idx) => {
              const card = resolveFourPartLearnCard(item);
              return (
                <article
                  key={`${item.term}-${idx}`}
                  className="clay-inset rounded-2xl p-4 space-y-3 flex flex-col"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-subtle/70">
                    <h4 className="font-display text-[13px] font-extrabold text-accent leading-snug">
                      {cleanLearnHeading(item.term)}
                    </h4>
                    <span className="text-[10px] font-semibold text-muted shrink-0">
                      {item.category}
                    </span>
                  </div>

                  <div className="space-y-2.5 text-xs leading-relaxed flex-1">
                    <div className="space-y-0.5">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-accent">
                        Meaning
                      </div>
                      <p className="text-primary leading-relaxed">
                        {renderCleanLearnText(card.meaning)}
                      </p>
                    </div>

                    <div className="space-y-1">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-primary/80">
                        Syntax
                      </div>
                      <div className="rounded-xl border border-subtle bg-editor px-3 py-2 font-mono text-[11px] font-semibold text-primary leading-relaxed overflow-x-auto">
                        {stripRawMarkdown(card.syntax)}
                      </div>
                    </div>

                    <div className="space-y-0.5">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-accent">
                        How It Works Here
                      </div>
                      <p className="text-primary/90 leading-relaxed">
                        {renderCleanLearnText(card.howItWorksHere)}
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-subtle/60 flex items-start gap-2 text-[11px] leading-relaxed">
                    <span className="font-extrabold uppercase tracking-wider text-danger shrink-0 mt-0.5 text-[10px]">
                      Watch Out:
                    </span>
                    <span className="text-muted">
                      {renderCleanLearnText(card.watchOut)}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>

          {session.definitionMcqs.length > 0 && (
            <div className="rounded-xl border border-subtle bg-canvas p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ListChecks className="w-4 h-4 text-accent shrink-0" />
                  <span className="text-xs sm:text-[13px] font-bold text-primary">
                    Quick Definition MCQs (Check Your Understanding)
                  </span>
                </div>
                <span className="text-[11px] font-mono text-muted tabular-nums">
                  {
                    session.definitionMcqs.filter(
                      (m) => defMcqAnswers[m.id] === m.correctIndex
                    ).length
                  }
                  /{session.definitionMcqs.length} correct
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-stretch">
                {session.definitionMcqs.map((mcq, mIdx) => {
                  const chosen = defMcqAnswers[mcq.id];
                  const answered = chosen !== undefined;
                  const isCorrect = answered && chosen === mcq.correctIndex;
                  return (
                    <div
                      key={mcq.id}
                      className="rounded-xl border border-subtle bg-card p-3.5 space-y-2.5 flex flex-col"
                    >
                      <div className="text-[11px] font-bold text-accent">
                        Q{mIdx + 1} · {cleanLearnHeading(mcq.term)}
                      </div>
                      <p className="text-xs font-semibold text-primary leading-snug">
                        {renderCleanLearnText(mcq.question)}
                      </p>
                      <div className="space-y-1.5 flex-1">
                        {mcq.options.map((opt, optIdx) => {
                          const isChosenOpt = chosen === optIdx;
                          const isRightOpt = optIdx === mcq.correctIndex;
                          let optStyle =
                            'border-subtle bg-canvas text-primary/90 hover:border-accent';
                          if (answered) {
                            if (isRightOpt) optStyle = 'badge-easy font-semibold';
                            else if (isChosenOpt) optStyle = 'badge-hard font-semibold';
                            else optStyle = 'border-subtle/60 bg-canvas/50 text-muted';
                          }
                          return (
                            <button
                              key={optIdx}
                              type="button"
                              onClick={() =>
                                setDefMcqAnswers((prev) => ({
                                  ...prev,
                                  [mcq.id]: optIdx,
                                }))
                              }
                              className={`w-full text-left px-2.5 py-1.5 rounded-lg border text-[11px] leading-snug transition-colors flex items-start gap-2 ${optStyle}`}
                            >
                              <span className="font-mono font-bold shrink-0">
                                {String.fromCharCode(65 + optIdx)}.
                              </span>
                              <span>{renderCleanLearnText(opt)}</span>
                            </button>
                          );
                        })}
                      </div>
                      {answered && (
                        <div
                          className={`pt-2 border-t border-subtle/70 text-[11px] leading-relaxed ${
                            isCorrect ? 'text-success' : 'text-danger'
                          }`}
                        >
                          <strong>{isCorrect ? '✓ Correct:' : '✕ Not quite:'}</strong>{' '}
                          {isCorrect
                            ? renderCleanLearnText(mcq.explanation)
                            : renderCleanLearnText(
                                `${mcq.wrongExplanations[chosen]} ${mcq.explanation}`
                              )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* LAYER 2: Schema & Sample Data Walkthrough */}
        <div
          className={`pt-5 border-t border-subtle space-y-4 rounded-xl ${
            activeSectionId === 'overview' && playbackMode !== 'idle'
              ? 'p-3 border border-accent bg-elevated/60'
              : ''
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-accent shrink-0" />
              <h3 className="font-display text-sm sm:text-[15px] font-bold text-primary">
                Layer 2 · Schema, Sample Data &amp; Interview Phrasings Walkthrough
              </h3>
            </div>
            {renderSectionListenBtn('overview', 'Layer 2 Goal & Schema')}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-stretch">
            <div className="rounded-xl border border-subtle bg-canvas p-4 space-y-1.5">
              <div className="text-[11px] font-semibold text-accent">Plain-English Goal</div>
              <p className="text-primary/90 leading-relaxed">
                {renderCleanLearnText(session.whatItAsks.plainEnglishGoal)}
              </p>
            </div>
            <div className="rounded-xl border border-subtle bg-canvas p-4 space-y-1.5">
              <div className="text-[11px] font-semibold text-primary">Inputs &amp; Context</div>
              <p className="text-muted leading-relaxed">
                {renderCleanLearnText(session.whatItAsks.inputsAndSchema)}
              </p>
            </div>
            <div className="rounded-xl border border-subtle bg-elevated p-4 space-y-1.5">
              <div className="text-[11px] font-semibold text-accent">Expected Output</div>
              <p className="text-primary leading-relaxed font-medium">
                {renderCleanLearnText(session.whatItAsks.expectedOutput)}
              </p>
            </div>
          </div>

          {extractedTables.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {extractedTables.map((tbl) => (
                <div
                  key={tbl.tableName}
                  className="rounded-xl border border-subtle bg-canvas overflow-hidden"
                >
                  <div className="px-3 py-2 bg-card border-b border-subtle font-mono text-xs font-bold text-accent flex items-center justify-between">
                    <span>Table: {tbl.tableName}</span>
                    <span className="text-[10px] font-normal text-muted tabular-nums">
                      {tbl.columns.length} cols · {tbl.sampleRows.length} rows
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left font-mono text-[11px]">
                      <thead>
                        <tr className="border-b border-subtle text-muted bg-secondary/40">
                          <th className="px-2.5 py-1">Column</th>
                          <th className="px-2.5 py-1">Type</th>
                          <th className="px-2.5 py-1">Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-subtle/70">
                        {tbl.columns.map((c) => (
                          <tr key={c.name}>
                            <td className="px-2.5 py-1 text-primary font-semibold">{c.name}</td>
                            <td className="px-2.5 py-1 text-muted">{c.type}</td>
                            <td className="px-2.5 py-1 text-muted font-sans text-[10px]">
                              {c.notes}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {tbl.sampleRows.length > 0 && (
                    <div className="border-t border-subtle bg-card/40 overflow-x-auto">
                      <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted border-b border-subtle/60">
                        Sample Rows
                      </div>
                      <table className="w-full text-left font-mono text-[11px]">
                        <thead>
                          <tr className="border-b border-subtle text-muted">
                            {tbl.columns.map((c) => (
                              <th key={c.name} className="px-2 py-1 whitespace-nowrap">
                                {c.name}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-subtle/60">
                          {tbl.sampleRows.slice(0, 5).map((r, rIdx) => (
                            <tr key={rIdx}>
                              {r.map((val, cIdx) => (
                                <td key={cIdx} className="px-2 py-1 whitespace-nowrap text-primary/90">
                                  {val === null ? 'NULL' : String(val)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {session.alsoKnownAs && session.alsoKnownAs.length > 0 && (
            <div className="rounded-xl border border-subtle bg-canvas p-3.5 text-xs">
              <strong className="text-accent">Alternate Titles: </strong>
              <span className="text-primary/90">{session.alsoKnownAs.join(' · ')}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
            {session.alternativePhrasings.map((phr, idx) => (
              <div key={idx} className="rounded-lg border border-subtle bg-canvas p-3">
                <span className="font-mono text-[10px] font-bold text-accent block mb-0.5">
                  Interviewer Phrasing {idx + 1}
                </span>
                <p className="text-primary/90 leading-relaxed">{renderCleanLearnText(phr)}</p>
              </div>
            ))}
          </div>
        </div>

        {/* LAYER 3: Step-by-Step Solution + Code/Query & Interactive Trace */}
        <div
          className={`pt-5 border-t border-subtle space-y-4 rounded-xl ${
            activeSectionId === 'trace' && playbackMode !== 'idle'
              ? 'p-3 border border-accent bg-elevated/60'
              : ''
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Code2 className="w-4 h-4 text-accent shrink-0" />
              <h3 className="font-display text-sm sm:text-[15px] font-bold text-primary">
                Layer 3 · Step-by-Step Solution + Reference Code &amp; Trace
              </h3>
            </div>
            {renderSectionListenBtn('trace', 'Layer 3 Solution & Trace')}
          </div>

          {(question.approachType || siblingApproaches.length > 0) && (
            <div className="rounded-xl border border-subtle bg-canvas p-3 space-y-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold text-primary">
                  Approach Strategy:
                </span>
                {question.approachType && (
                  <span className="px-2 py-0.5 rounded-md border border-subtle bg-secondary text-[11px] font-medium text-accent">
                    {question.approachType}
                  </span>
                )}
                {question.variantOfId && (
                  <span className="text-[11px] text-muted">
                    Alternate implementation variant of the same core problem
                  </span>
                )}
              </div>
              {siblingApproaches.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-subtle">
                  <span className="text-[11px] text-muted mr-1">
                    Compare other approach{siblingApproaches.length > 1 ? 'es' : ''}:
                  </span>
                  {siblingApproaches.map((sib) => (
                    <button
                      key={sib.id}
                      type="button"
                      onClick={() => onSelectSiblingQuestion?.(sib)}
                      className="btn-tactile px-2.5 py-1 rounded-md border border-subtle bg-card hover:border-accent text-[11px] font-medium text-primary inline-flex items-center gap-1.5"
                    >
                      <span className="text-accent">
                        {sib.approachType || (sib.variantOfId ? 'Variant' : 'Base Approach')}
                      </span>
                      <span className="text-muted">·</span>
                      <span className="truncate max-w-[240px]">{sib.title}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-6 space-y-2">
              {guide.stepByStep.steps.map((st, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-subtle bg-canvas p-3 flex items-start gap-2.5"
                >
                  <span className="w-5 h-5 rounded-md bg-secondary border border-subtle font-mono text-[11px] font-bold text-accent flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-bold text-primary">{cleanLearnHeading(st.title)}</div>
                    <p className="text-xs text-muted leading-relaxed">{renderCleanLearnText(st.detail)}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="lg:col-span-6 rounded-xl border border-subtle bg-editor p-3.5 flex flex-col gap-2">
              <div className="text-[11px] font-semibold text-accent">
                {guide.stepByStep.patternTitle}
              </div>
              <pre className="text-[11px] font-mono text-primary whitespace-pre-wrap leading-relaxed overflow-x-auto flex-1">
                {guide.stepByStep.patternCode}
              </pre>
            </div>
          </div>

          <div className="rounded-xl border border-subtle bg-canvas p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-accent shrink-0" />
                <span className="text-xs sm:text-[13px] font-bold text-primary">
                  {guide.workedExample.title}
                </span>
                <span className="text-[11px] font-mono text-muted tabular-nums">
                  ({revealedSteps}/{traceCount} steps)
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={revealedSteps >= traceCount}
                  onClick={() => setRevealedSteps((n) => Math.min(traceCount, n + 1))}
                  className="btn-tactile px-2.5 py-1 rounded-lg bg-accent text-accent-contrast text-[11px] font-bold disabled:opacity-45 whitespace-nowrap"
                >
                  Reveal Next Step
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRevealedSteps(traceCount);
                    setShowCleanOutput(true);
                  }}
                  className="btn-tactile px-2.5 py-1 rounded-lg border border-subtle bg-card text-[11px] font-semibold text-primary hover:border-accent whitespace-nowrap"
                >
                  Show All
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRevealedSteps(1);
                    setShowCleanOutput(false);
                  }}
                  className="btn-tactile px-2 py-1 rounded-lg border border-subtle bg-card text-[11px] font-semibold text-muted hover:text-primary flex items-center gap-1 whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
              <div className="lg:col-span-6 rounded-xl border border-subtle bg-elevated p-3.5 space-y-2">
                <div className="text-[11px] font-semibold text-accent">Interactive Step Trace</div>
                <ol className="space-y-2 text-xs text-primary/90 leading-relaxed">
                  {guide.workedExample.traceSteps.map((step, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="font-mono text-[11px] font-bold text-accent shrink-0 tabular-nums">
                        {i + 1}.
                      </span>
                      {i < revealedSteps ? (
                        <span>{renderCleanLearnText(step)}</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setRevealedSteps(i + 1)}
                          className="text-[11px] font-semibold text-muted hover:text-accent underline text-left"
                        >
                          Click to reveal step {i + 1}
                        </button>
                      )}
                    </li>
                  ))}
                </ol>
              </div>

              <div className="lg:col-span-6 rounded-xl border border-subtle bg-card p-3.5 space-y-2 flex flex-col">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-success">
                    {guide.workedExample.outputLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowCleanOutput((v) => !v)}
                    className="text-[11px] font-semibold text-accent hover:underline flex items-center gap-1"
                  >
                    {showCleanOutput ? (
                      <>
                        <EyeOff className="w-3 h-3" />
                        <span>Hide Output</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3 h-3" />
                        <span>Reveal Output</span>
                      </>
                    )}
                  </button>
                </div>
                {showCleanOutput ? (
                  guide.workedExample.outputTable ? (
                    <div className="overflow-x-auto rounded-lg border border-subtle bg-canvas">
                      <table className="w-full text-left font-mono text-[11px]">
                        <thead>
                          <tr className="border-b border-subtle bg-secondary">
                            {guide.workedExample.outputTable.columns.map((c) => (
                              <th key={c} className="px-2 py-1 text-primary whitespace-nowrap">
                                {c}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-subtle">
                          {guide.workedExample.outputTable.rows.map((r, ri) => (
                            <tr key={ri}>
                              {r.map((cell, ci) => (
                                <td key={ci} className="px-2 py-1 text-primary/90 whitespace-nowrap">
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <pre className="text-[11px] font-mono text-primary whitespace-pre-wrap leading-relaxed bg-editor p-2.5 rounded-lg border border-subtle">
                      {guide.workedExample.outputText}
                    </pre>
                  )
                ) : (
                  <div className="flex-1 rounded-lg border border-dashed border-subtle bg-canvas/60 p-3 flex items-center justify-center text-[11px] text-muted">
                    Step through the trace first, then reveal expected output.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* LAYER 4: Edge Cases & Bug Trap */}
        <div
          className={`pt-5 border-t border-subtle space-y-4 rounded-xl ${
            activeSectionId === 'traps' && playbackMode !== 'idle'
              ? 'p-3 border border-accent bg-elevated/60'
              : ''
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-danger shrink-0" />
              <h3 className="font-display text-sm sm:text-[15px] font-bold text-primary">
                Layer 4 · Edge Cases &amp; Bug Trap Comparison
              </h3>
            </div>
            {renderSectionListenBtn('traps', 'Layer 4 Edge Cases & Bugs')}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-stretch">
            <div className="rounded-xl border border-danger/35 bg-editor p-3.5 space-y-2 flex flex-col">
              <div className="text-[11px] font-bold text-danger">
                Buggy Trap: {session.spotTheBug.trapTitle}
              </div>
              <pre className="text-[11px] font-mono text-primary whitespace-pre-wrap leading-relaxed overflow-x-auto flex-1">
                {session.spotTheBug.buggySnippet}
              </pre>
              <p className="text-[11px] text-muted pt-1.5 border-t border-subtle leading-relaxed">
                <strong className="text-danger">Why it fails:</strong>{' '}
                {renderCleanLearnText(session.spotTheBug.whyItFails)}
              </p>
            </div>

            <div className="rounded-xl border border-success/35 bg-editor p-3.5 space-y-2 flex flex-col">
              <div className="text-[11px] font-bold text-success">Clean Production Fix</div>
              <pre className="text-[11px] font-mono text-primary whitespace-pre-wrap leading-relaxed overflow-x-auto flex-1">
                {session.spotTheBug.fixedSnippet}
              </pre>
              <p className="text-[11px] text-muted pt-1.5 border-t border-subtle leading-relaxed">
                <strong className="text-success">Rule:</strong> {renderCleanLearnText(session.spotTheBug.cleanFix)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {guide.edgeCases.map((ec, idx) => (
              <div key={idx} className="rounded-xl border border-subtle bg-canvas p-3.5 space-y-1">
                <div className="text-xs font-bold text-danger">{cleanLearnHeading(ec.caseTitle)}</div>
                <p className="text-xs text-muted leading-relaxed">{renderCleanLearnText(ec.whyItBreaks)}</p>
                <p className="text-xs text-success leading-relaxed">
                  <strong>Exact Rule:</strong> {renderCleanLearnText(ec.exactRule)}
                </p>
              </div>
            ))}
          </div>
        </div>
        </>
        )}

        {/* LAYER 5: Architecture & Interview Follow-Up */}
        <div
          className={`pt-5 border-t border-subtle space-y-4 rounded-xl ${
            activeSectionId === 'recap' && playbackMode !== 'idle'
              ? 'p-3 border border-accent bg-elevated/60'
              : ''
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-accent shrink-0" />
              <h3 className="font-display text-sm sm:text-[15px] font-bold text-primary">
                Layer 5 · Architecture, Scale Recap &amp; Interviewer Follow-Up
              </h3>
            </div>
            {renderSectionListenBtn('recap', 'Layer 5 Recap & Follow-Up')}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
            <div className="lg:col-span-6 rounded-xl border border-subtle bg-canvas p-4 space-y-2">
              <div className="text-[11px] font-bold text-accent">60-Second Architecture Recap</div>
              <ul className="space-y-1.5 text-xs text-primary/90 leading-relaxed">
                {session.recap60s.keyBullets.map((b, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="font-mono text-[11px] font-bold text-accent shrink-0">
                      {i + 1}.
                    </span>
                    <span>{renderCleanLearnText(b)}</span>
                  </li>
                ))}
              </ul>
              <p className="pt-2 border-t border-subtle/70 text-[11px] text-muted">
                <strong className="text-primary">Core Invariant:</strong>{' '}
                {renderCleanLearnText(session.recap60s.coreInvariant)}
              </p>
            </div>

            <div className="lg:col-span-6 rounded-xl border border-subtle bg-elevated p-4 space-y-2">
              <div className="text-[11px] font-bold text-accent flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>Staff Interviewer Scale &amp; Trade-Off Twist</span>
              </div>
              <p className="text-xs font-semibold text-primary leading-relaxed">
                {renderCleanLearnText(session.followUpTwist.question)}
              </p>
              <p className="text-xs text-primary/90 leading-relaxed">
                <strong className="text-primary">Staff Answer:</strong>{' '}
                {renderCleanLearnText(session.followUpTwist.staffAnswer)}
              </p>
              <p className="text-[11px] text-muted leading-relaxed">
                <strong className="text-primary">Trade-off:</strong>{' '}
                {renderCleanLearnText(session.followUpTwist.tradeOffs)}
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-subtle flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-muted">
              Ready to write or test your solution? Switch directly back without losing state.
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onJumpToMode('question')}
                className="btn-tactile px-3.5 py-1.5 rounded-lg bg-accent text-accent-contrast hover:bg-accent-hover text-xs font-semibold whitespace-nowrap shrink-0"
              >
                Back to Solve
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
