import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  EyeOff,
  Flag,
  HelpCircle,
  Layers,
  ListChecks,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Terminal,
  Volume2,
  Zap,
} from 'lucide-react';
import {
  QuestionStudySession,
  StudySpeechSectionId,
} from '../data/problemStudySessions';
import { resolveFiveDimensions } from '../data/studyGuideGlossary';
import { stripRawMarkdown } from '../data/industryDomainCatalog';
import { StudyConfidenceTag } from '../types/platform';
import { pickNaturalEnglishVoice } from '../utils/speechVoice';

function renderCleanStudyText(raw: string): React.ReactNode {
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
    return (
      <React.Fragment key={idx}>
        {part.replace(/`/g, '').replace(/\*\*/g, '')}
      </React.Fragment>
    );
  });
}

interface StudySessionPanelProps {
  session: QuestionStudySession;
  isRead: boolean;
  onToggleRead: (read: boolean) => void;
  confidence?: StudyConfidenceTag;
  onSetConfidence: (tag: StudyConfidenceTag | null) => void;
  defaultOpen?: boolean;
}

type VoicePlaybackMode = 'idle' | 'playing' | 'paused';
const VOICE_SPEEDS = [0.9, 1.0, 1.15] as const;

const CONFIDENCE_OPTIONS: Array<{ tag: StudyConfidenceTag; label: string }> = [
  { tag: 'Confident', label: 'Confident' },
  { tag: 'Edge-Case Trap', label: 'Edge-Case Trap' },
  { tag: 'Needs Revisit', label: 'Needs Revisit' },
];

export const StudySessionPanel: React.FC<StudySessionPanelProps> = ({
  session,
  isRead,
  onToggleRead,
  confidence,
  onSetConfidence,
  defaultOpen = true,
}) => {
  const { guide } = session;
  const [isOpen, setIsOpen] = useState<boolean>(defaultOpen);
  const [recapOnlyMode, setRecapOnlyMode] = useState<boolean>(false);

  // Interactive Worked Trace Stepper
  const traceCount = guide.workedExample.traceSteps.length;
  const [revealedSteps, setRevealedSteps] = useState<number>(1);
  const [showCleanOutput, setShowCleanOutput] = useState<boolean>(false);
  const [defMcqAnswers, setDefMcqAnswers] = useState<Record<string, number>>({});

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
        // Ignore browser synthesis cancel edge errors
      }
    }
    setPlaybackMode('idle');
    setActiveSectionId(null);
    setPlayingFullQueue(false);
  }, [speechSupported]);

  // Reset stepper, MCQs + cancel voice cleanly whenever question changes or unmounts
  useEffect(() => {
    setRevealedSteps(1);
    setShowCleanOutput(false);
    setRecapOnlyMode(false);
    setDefMcqAnswers({});
    stopVoice();
    return () => {
      stopVoice();
    };
  }, [session.questionId, stopVoice]);

  // Ensure voices are preloaded for pickNaturalEnglishVoice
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
    // Queue asynchronously right after cancel so Chrome synthesis engine flushes reliably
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
        title={
          !speechSupported
            ? 'Browser speech synthesis unavailable'
            : isThisActive
            ? `Stop reading ${sectionLabel}`
            : `Listen to ${sectionLabel}`
        }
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
      aria-label={`Study Session for ${session.title}`}
      className="rounded-2xl border border-subtle bg-card text-primary overflow-hidden shadow-xs transition-colors"
    >
      {/* Top Header Bar */}
      <div className="px-4 sm:px-5 py-3.5 bg-secondary border-b border-subtle/80 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setIsOpen((v) => !v)}
          aria-expanded={isOpen}
          className="flex-1 min-w-[240px] text-left flex items-start gap-3 group"
        >
          <span className="w-8 h-8 rounded-xl bg-card border border-subtle flex items-center justify-center shrink-0 text-accent group-hover:border-accent transition-colors mt-0.5">
            <BookOpen className="w-4 h-4" />
          </span>
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted tabular-nums">
              <span className="font-semibold text-accent">{session.badgeLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{guide.glossaryTerms.length} Terms Explained</span>
              <span aria-hidden="true">·</span>
              <span>{traceCount} Trace Steps</span>
              {confidence && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-primary">Tag: {confidence}</span>
                </>
              )}
            </div>
            <h2 className="font-display text-sm sm:text-base font-bold text-primary leading-snug">
              📖 Study Session
              <span className="font-normal text-muted"> — {session.title}</span>
            </h2>
          </div>
        </button>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* 60s Recap Mode Toggle */}
          <button
            type="button"
            onClick={() => {
              if (!isOpen) setIsOpen(true);
              setRecapOnlyMode((v) => !v);
            }}
            aria-pressed={recapOnlyMode}
            className={`btn-tactile px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              recapOnlyMode
                ? 'bg-accent text-accent-contrast border-accent'
                : 'bg-card border-subtle text-primary hover:border-accent'
            }`}
          >
            <Zap className="w-3.5 h-3.5 shrink-0" />
            <span>{recapOnlyMode ? 'Full Study View' : '60s Recap'}</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleRead(!isRead)}
            aria-pressed={isRead}
            className={`btn-tactile px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              isRead
                ? 'badge-easy'
                : 'bg-card border-subtle text-primary hover:border-accent'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{isRead ? 'Session Read ✓' : 'Mark Read'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsOpen((v) => !v)}
            aria-expanded={isOpen}
            className="btn-tactile px-2.5 py-1.5 rounded-lg border border-subtle bg-card hover:border-accent text-xs font-semibold text-primary flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            {isOpen ? (
              <>
                <span>Collapse</span>
                <ChevronUp className="w-3.5 h-3.5 text-muted" />
              </>
            ) : (
              <>
                <span>Open Session</span>
                <ChevronDown className="w-3.5 h-3.5 text-accent" />
              </>
            )}
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="p-4 sm:p-6 space-y-6 text-xs sm:text-[13px]">
          {/* Built-In Voice Assist Bar + Self-Confidence Tagging */}
          <div className="rounded-xl border border-subtle bg-canvas p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Voice Assist Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 pr-1 text-xs font-bold text-primary whitespace-nowrap">
                <Volume2 className="w-4 h-4 text-accent shrink-0" />
                <span>🔊 Voice Assist</span>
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
                    aria-label="Voice Assist Playback Speed"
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

                  {activeSectionId && playbackMode !== 'idle' && (
                    <span className="text-[11px] font-medium text-accent">
                      {playbackMode === 'paused' ? 'Paused on:' : 'Reading:'}{' '}
                      {session.speechSections.find((s) => s.id === activeSectionId)?.label}
                    </span>
                  )}
                </>
              ) : (
                <span className="text-[11px] text-muted">
                  Browser speech synthesis unavailable in this environment.
                </span>
              )}
            </div>

            {/* Self-Assessment Confidence Tagging */}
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

          {recapOnlyMode ? (
            /* ================= COMPACT 60-SECOND RECAP MODE ================= */
            <div className="space-y-4">
              <div className="rounded-xl border border-subtle bg-elevated p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Zap className="w-4 h-4 text-accent shrink-0" />
                    <h3 className="font-display text-sm sm:text-[15px] font-bold text-primary">
                      60-Second Pre-Attempt Recap
                    </h3>
                  </div>
                  {renderSectionListenBtn('recap', '60s Recap & Follow-Up')}
                </div>

                <p className="text-xs sm:text-[13px] text-primary leading-relaxed font-medium">
                  {renderCleanStudyText(session.recap60s.oneLiner)}
                </p>

                {session.alsoKnownAs && session.alsoKnownAs.length > 0 && (
                  <p className="text-[11px] text-muted leading-relaxed">
                    <strong className="text-accent">All Titles &amp; Aliases:</strong>{' '}
                    {session.alsoKnownAs.map((t) => stripRawMarkdown(t)).join(' · ')}
                  </p>
                )}

                <ul className="space-y-1.5 text-xs text-primary/90">
                  {session.recap60s.keyBullets.map((b, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="font-mono text-[11px] font-bold text-accent shrink-0">
                        {i + 1}.
                      </span>
                      <span>{renderCleanStudyText(b)}</span>
                    </li>
                  ))}
                </ul>

                <div className="pt-2 border-t border-subtle/80 text-xs text-primary">
                  <strong className="text-accent">Core Invariant:</strong>{' '}
                  {renderCleanStudyText(session.recap60s.coreInvariant)}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-xl border border-subtle bg-canvas p-4 space-y-1.5">
                  <div className="text-xs font-bold text-danger flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>#1 Trap: {stripRawMarkdown(session.spotTheBug.trapTitle)}</span>
                  </div>
                  <p className="text-xs text-muted leading-relaxed">
                    {renderCleanStudyText(session.spotTheBug.whyItFails)}
                  </p>
                  <p className="text-xs text-success leading-relaxed">
                    <strong>Clean Fix:</strong> {renderCleanStudyText(session.spotTheBug.cleanFix)}
                  </p>
                </div>

                <div className="rounded-xl border border-subtle bg-canvas p-4 space-y-1.5">
                  <div className="text-xs font-bold text-accent flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>Likely Interviewer Follow-Up Twist</span>
                  </div>
                  <p className="text-xs font-semibold text-primary leading-relaxed">
                    {renderCleanStudyText(session.followUpTwist.question)}
                  </p>
                  <p className="text-xs text-muted leading-relaxed">
                    <strong className="text-primary">Staff Answer:</strong>{' '}
                    {renderCleanStudyText(session.followUpTwist.staffAnswer)}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            /* ================= FULL UNIVERSAL STUDY SESSION (TERMS-FIRST) ================= */
            <div className="space-y-6">
              {/* Section 1: Terms & Concepts Explained First (What, Why, What Is Used, How, Where) */}
              <div
                className={`space-y-3 rounded-xl transition-colors ${
                  activeSectionId === 'terms' && playbackMode !== 'idle'
                    ? 'p-3 border border-accent bg-elevated/60'
                    : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-accent shrink-0" />
                    <h3 className="font-display text-sm sm:text-[15px] font-bold text-primary">
                      1. Terms &amp; Concepts Explained From Scratch (Plain English + Everyday Analogy)
                    </h3>
                  </div>
                  {renderSectionListenBtn('terms', 'Terms & Concepts')}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-stretch">
                  {guide.glossaryTerms.map((item, idx) => {
                    const d = resolveFiveDimensions(item);
                    return (
                      <div
                        key={`${item.term}-${idx}`}
                        className="rounded-xl border border-subtle bg-canvas p-3.5 space-y-2 flex flex-col"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-1.5 border-b border-subtle/70">
                          <span className="font-mono text-xs font-bold text-accent">
                            {stripRawMarkdown(item.term)}
                          </span>
                          <span className="text-[10px] font-medium text-muted">
                            {stripRawMarkdown(item.category)}
                          </span>
                        </div>

                        <dl className="space-y-1.5 text-[11px] sm:text-xs leading-relaxed flex-1">
                          <div className="pb-1 border-b border-subtle/50">
                            <dt className="inline font-bold text-accent">
                              From Scratch (Plain English + Analogy):{' '}
                            </dt>
                            <dd className="inline text-primary">{renderCleanStudyText(d.fromScratch)}</dd>
                          </div>
                          <div>
                            <dt className="inline font-bold text-primary">What Is It? </dt>
                            <dd className="inline text-primary/90">{renderCleanStudyText(d.whatItIs)}</dd>
                          </div>
                          <div>
                            <dt className="inline font-bold text-accent">Why Is It Used? </dt>
                            <dd className="inline text-primary/90">{renderCleanStudyText(d.whyUsed)}</dd>
                          </div>
                          <div>
                            <dt className="inline font-bold text-primary">What Is Used? </dt>
                            <dd className="inline text-muted">{renderCleanStudyText(d.whatIsUsed)}</dd>
                          </div>
                          <div>
                            <dt className="inline font-bold text-primary">How Is It Used? </dt>
                            <dd className="inline text-primary/90">{renderCleanStudyText(d.howUsed)}</dd>
                          </div>
                          <div>
                            <dt className="inline font-bold text-primary">Where Is It Used? </dt>
                            <dd className="inline text-muted">{renderCleanStudyText(d.whereUsed)}</dd>
                          </div>
                        </dl>

                        <div className="pt-1.5 border-t border-subtle/60 text-[11px] text-muted leading-relaxed">
                          <strong className="text-danger">Watch-Out / Common Mistake:</strong>{' '}
                          {renderCleanStudyText(d.tradeOff)}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Quick Definition MCQs (Check Your Understanding) */}
                {session.definitionMcqs.length > 0 && (
                  <div className="rounded-xl border border-subtle bg-canvas p-4 space-y-3 mt-2">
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
                              Q{mIdx + 1} · {mcq.term}
                            </div>
                            <p className="text-xs font-semibold text-primary leading-snug">
                              {mcq.question}
                            </p>
                            <div className="space-y-1.5 flex-1">
                              {mcq.options.map((opt, optIdx) => {
                                const isChosenOpt = chosen === optIdx;
                                const isRightOpt = optIdx === mcq.correctIndex;
                                let optStyle =
                                  'border-subtle bg-canvas text-primary/90 hover:border-accent';
                                if (answered) {
                                  if (isRightOpt) {
                                    optStyle = 'badge-easy font-semibold';
                                  } else if (isChosenOpt) {
                                    optStyle = 'badge-hard font-semibold';
                                  } else {
                                    optStyle = 'border-subtle/60 bg-canvas/50 text-muted';
                                  }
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
                                    <span>{opt}</span>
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
                                  ? mcq.explanation
                                  : `${mcq.wrongExplanations[chosen]} ${mcq.explanation}`}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Section 2: What This Exact Question Is Asking */}
              <div
                className={`pt-4 border-t border-subtle space-y-3 rounded-xl transition-colors ${
                  activeSectionId === 'overview' && playbackMode !== 'idle'
                    ? 'p-3 border border-accent bg-elevated/60'
                    : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Compass className="w-4 h-4 text-accent shrink-0" />
                    <h3 className="font-display text-sm sm:text-[15px] font-bold text-primary">
                      2. What This Exact Question Is Asking
                    </h3>
                  </div>
                  {renderSectionListenBtn('overview', 'What This Question Is Asking')}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-stretch">
                  <div className="rounded-xl border border-subtle bg-canvas p-4 space-y-1.5">
                    <div className="text-[11px] font-semibold text-accent">
                      Plain-English Goal
                    </div>
                    <p className="text-primary/90 leading-relaxed">
                      {renderCleanStudyText(session.whatItAsks.plainEnglishGoal)}
                    </p>
                  </div>

                  <div className="rounded-xl border border-subtle bg-canvas p-4 space-y-1.5">
                    <div className="text-[11px] font-semibold text-primary">
                      Inputs, Schema &amp; Scale Context
                    </div>
                    <p className="text-muted leading-relaxed">
                      {renderCleanStudyText(session.whatItAsks.inputsAndSchema)}
                    </p>
                  </div>

                  <div className="rounded-xl border border-subtle bg-elevated p-4 space-y-1.5">
                    <div className="text-[11px] font-semibold text-accent">
                      Expected Output &amp; Core Mental Model
                    </div>
                    <p className="text-primary leading-relaxed font-medium">
                      {renderCleanStudyText(session.whatItAsks.expectedOutput)}
                    </p>
                    <p className="text-[11px] text-muted pt-1 border-t border-subtle/60 leading-relaxed">
                      {renderCleanStudyText(guide.bigPicture.coreMentalModel)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Section 3: All Alternate Titles & Interview Phrasings */}
              <div
                className={`pt-4 border-t border-subtle space-y-3 rounded-xl transition-colors ${
                  activeSectionId === 'phrasings' && playbackMode !== 'idle'
                    ? 'p-3 border border-accent bg-elevated/60'
                    : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <HelpCircle className="w-4 h-4 text-accent shrink-0" />
                    <h3 className="font-display text-sm sm:text-[15px] font-bold text-primary">
                      3. All Alternate Titles &amp; Interview Phrasings
                    </h3>
                  </div>
                  {renderSectionListenBtn('phrasings', 'Alternate Titles & Phrasings')}
                </div>

                {session.alsoKnownAs && session.alsoKnownAs.length > 0 && (
                  <div className="rounded-xl border border-subtle bg-canvas p-3.5 space-y-1.5">
                    <div className="text-[11px] font-bold text-accent">
                      Also Known As ({session.alsoKnownAs.length} Alternate Titles / Aliases)
                    </div>
                    <p className="text-xs text-primary/90 leading-relaxed font-medium">
                      {session.alsoKnownAs.map((t) => stripRawMarkdown(t)).join(' · ')}
                    </p>
                  </div>
                )}

                <div className="rounded-xl border border-subtle bg-canvas p-3.5 space-y-2">
                  <div className="text-[11px] font-bold text-primary">
                    How Interviewers Reword This Exact Question
                  </div>
                  <ul className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs text-primary/90">
                    {session.alternativePhrasings.map((phr, idx) => (
                      <li
                        key={idx}
                        className="rounded-lg border border-subtle bg-card px-3 py-2 leading-relaxed"
                      >
                        <span className="font-mono text-[10px] font-bold text-accent block mb-0.5">
                          Variation {idx + 1}
                        </span>
                        {renderCleanStudyText(phr)}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Section 4: Step-by-Step Solution Plan & Interactive Worked Trace */}
              <div
                className={`pt-4 border-t border-subtle space-y-4 rounded-xl transition-colors ${
                  activeSectionId === 'trace' && playbackMode !== 'idle'
                    ? 'p-3 border border-accent bg-elevated/60'
                    : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-accent shrink-0" />
                    <h3 className="font-display text-sm sm:text-[15px] font-bold text-primary">
                      4. Step-by-Step Solution Plan &amp; Interactive Worked Trace
                    </h3>
                  </div>
                  {renderSectionListenBtn('trace', 'Solution Plan & Worked Trace')}
                </div>

                <p className="text-xs text-muted">{renderCleanStudyText(guide.stepByStep.intro)}</p>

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
                          <div className="text-xs font-bold text-primary">{stripRawMarkdown(st.title)}</div>
                          <p className="text-xs text-muted leading-relaxed">{renderCleanStudyText(st.detail)}</p>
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

                {/* Interactive Row-by-Row Worked Trace */}
                <div className="rounded-xl border border-subtle bg-canvas p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Terminal className="w-4 h-4 text-accent shrink-0" />
                      <span className="text-xs sm:text-[13px] font-bold text-primary">
                        {guide.workedExample.title}
                      </span>
                      <span className="text-[11px] font-mono text-muted tabular-nums">
                        ({revealedSteps}/{traceCount} steps revealed)
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={revealedSteps >= traceCount}
                        onClick={() => setRevealedSteps((n) => Math.min(traceCount, n + 1))}
                        className="btn-tactile px-2.5 py-1 rounded-lg bg-accent text-accent-contrast text-[11px] font-bold hover:bg-accent-hover disabled:opacity-45 whitespace-nowrap"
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

                  <p className="text-xs text-muted">{renderCleanStudyText(guide.workedExample.scenario)}</p>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
                    {/* Input */}
                    <div className="lg:col-span-4 rounded-xl border border-subtle bg-card p-3.5 space-y-2">
                      <div className="text-[11px] font-semibold text-muted">
                        {guide.workedExample.inputLabel}
                      </div>
                      {guide.workedExample.inputTable ? (
                        <div className="overflow-x-auto rounded-lg border border-subtle bg-canvas">
                          <table className="w-full text-left font-mono text-[11px]">
                            <thead>
                              <tr className="border-b border-subtle bg-secondary">
                                {guide.workedExample.inputTable.columns.map((col) => (
                                  <th key={col} className="px-2 py-1 text-primary font-semibold whitespace-nowrap">
                                    {col}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-subtle">
                              {guide.workedExample.inputTable.rows.map((r, ri) => (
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
                          {guide.workedExample.inputText}
                        </pre>
                      )}
                    </div>

                    {/* Interactive Revealed Steps */}
                    <div className="lg:col-span-4 rounded-xl border border-subtle bg-elevated p-3.5 space-y-2">
                      <div className="text-[11px] font-semibold text-accent">
                        Interactive Step Trace
                      </div>
                      <ol className="space-y-2 text-xs text-primary/90 leading-relaxed">
                        {guide.workedExample.traceSteps.map((step, i) => {
                          const unlocked = i < revealedSteps;
                          return (
                            <li key={i} className="flex items-start gap-2">
                              <span className="font-mono text-[11px] font-bold text-accent shrink-0 tabular-nums">
                                {i + 1}.
                              </span>
                              {unlocked ? (
                                <span>{renderCleanStudyText(step)}</span>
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
                          );
                        })}
                      </ol>
                    </div>

                    {/* Output Card with Reveal Toggle */}
                    <div className="lg:col-span-4 rounded-xl border border-subtle bg-card p-3.5 space-y-2 flex flex-col">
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
                              <span>Check Output</span>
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
                                  {guide.workedExample.outputTable.columns.map((col) => (
                                    <th key={col} className="px-2 py-1 text-primary font-semibold whitespace-nowrap">
                                      {col}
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
                        <div className="flex-1 rounded-lg border border-dashed border-subtle bg-canvas/60 p-3 flex flex-col items-center justify-center text-center gap-1.5 text-[11px] text-muted">
                          <span>Predict the output from the trace steps first.</span>
                          <button
                            type="button"
                            onClick={() => setShowCleanOutput(true)}
                            className="font-semibold text-accent hover:underline"
                          >
                            Reveal Expected Output
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="rounded-lg border border-subtle bg-secondary px-3 py-2 text-xs text-primary">
                    <strong className="text-accent">Takeaway:</strong> {renderCleanStudyText(guide.workedExample.takeaway)}
                  </div>
                </div>
              </div>

              {/* Section 5: Edge Cases, Spot the Bug / Trap, 60s Recap & Follow-Up Twist */}
              <div className="pt-4 border-t border-subtle space-y-5">
                <div className="flex items-center gap-2">
                  <ListChecks className="w-4 h-4 text-accent shrink-0" />
                  <h3 className="font-display text-sm sm:text-[15px] font-bold text-primary">
                    5. Edge Cases, Spot the Bug / Trap, 60s Recap &amp; Follow-Up Twist
                  </h3>
                </div>

                {/* 5A: Spot the Bug & Edge Cases */}
                <div
                  className={`space-y-4 rounded-xl transition-colors ${
                    activeSectionId === 'traps' && playbackMode !== 'idle'
                      ? 'p-3 border border-accent bg-elevated/60'
                      : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-danger flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>Spot the Bug &amp; Critical Edge-Case Traps</span>
                    </div>
                    {renderSectionListenBtn('traps', 'Edge Cases & Spot the Bug')}
                  </div>

                  {/* Buggy vs Clean Fix Comparison */}
                  <div className="rounded-xl border border-subtle bg-canvas p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-danger flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>Spot the Bug: {stripRawMarkdown(session.spotTheBug.trapTitle)}</span>
                      </span>
                      <span className="text-[10px] font-mono uppercase text-muted">
                        {session.spotTheBug.codeLanguage}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-stretch">
                      <div className="rounded-xl border border-danger/35 bg-editor p-3 space-y-2 flex flex-col">
                        <div className="text-[11px] font-bold text-danger">
                          Buggy / Naive Pattern
                        </div>
                        <pre className="text-[11px] font-mono text-primary whitespace-pre-wrap leading-relaxed overflow-x-auto flex-1">
                          {session.spotTheBug.buggySnippet}
                        </pre>
                        <p className="text-[11px] text-muted pt-1.5 border-t border-subtle leading-relaxed">
                          <strong className="text-danger">Why it fails:</strong>{' '}
                          {renderCleanStudyText(session.spotTheBug.whyItFails)}
                        </p>
                      </div>

                      <div className="rounded-xl border border-success/35 bg-editor p-3 space-y-2 flex flex-col">
                        <div className="text-[11px] font-bold text-success">
                          Clean Production Fix
                        </div>
                        <pre className="text-[11px] font-mono text-primary whitespace-pre-wrap leading-relaxed overflow-x-auto flex-1">
                          {session.spotTheBug.fixedSnippet}
                        </pre>
                        <p className="text-[11px] text-muted pt-1.5 border-t border-subtle leading-relaxed">
                          <strong className="text-success">Fix rule:</strong>{' '}
                          {renderCleanStudyText(session.spotTheBug.cleanFix)}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {guide.edgeCases.map((ec, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-subtle bg-canvas p-3.5 space-y-1.5"
                      >
                        <div className="flex items-start gap-2 text-xs font-bold text-danger">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          <span>TRAP: {stripRawMarkdown(ec.caseTitle)}</span>
                        </div>
                        <p className="text-xs text-muted leading-relaxed">
                          <strong className="text-primary">Why it breaks:</strong> {renderCleanStudyText(ec.whyItBreaks)}
                        </p>
                        <p className="text-xs text-success leading-relaxed">
                          <strong>✓ Exact Rule:</strong> {renderCleanStudyText(ec.exactRule)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 5B: 60s Recap & Interviewer Follow-Up Twist */}
                <div
                  className={`pt-3 border-t border-subtle/80 space-y-3 rounded-xl transition-colors ${
                    activeSectionId === 'recap' && playbackMode !== 'idle'
                      ? 'p-3 border border-accent bg-elevated/60'
                      : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-accent">
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span>60-Second Recap &amp; Interviewer Follow-Up Twist</span>
                    </div>
                    {renderSectionListenBtn('recap', '60s Recap & Follow-Up')}
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
                    <div className="lg:col-span-6 rounded-xl border border-subtle bg-canvas p-4 space-y-2">
                      <div className="text-[11px] font-bold text-accent">
                        60-Second Summary
                      </div>
                      <ul className="space-y-1.5 text-xs text-primary/90 leading-relaxed">
                        {session.recap60s.keyBullets.map((b, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="font-mono text-[11px] font-bold text-accent shrink-0">
                              {i + 1}.
                            </span>
                            <span>{renderCleanStudyText(b)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="lg:col-span-6 rounded-xl border border-subtle bg-elevated p-4 space-y-2">
                      <div className="text-[11px] font-bold text-accent">
                        Interviewer Scale / Trade-Off Twist
                      </div>
                      <p className="text-xs font-semibold text-primary leading-relaxed">
                        {renderCleanStudyText(session.followUpTwist.question)}
                      </p>
                      <p className="text-xs text-primary/90 leading-relaxed">
                        <strong className="text-primary">Staff Answer:</strong>{' '}
                        {renderCleanStudyText(session.followUpTwist.staffAnswer)}
                      </p>
                      <p className="text-[11px] text-muted leading-relaxed">
                        <strong className="text-primary">Trade-off:</strong>{' '}
                        {renderCleanStudyText(session.followUpTwist.tradeOffs)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Bottom Footer */}
          <div className="pt-3 border-t border-subtle flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-muted">
              {isRead
                ? '✓ Study Session marked complete in your local tracker.'
                : 'Finished reviewing? Mark this Study Session complete or tag your confidence above.'}
            </span>
            <div className="flex items-center gap-2">
              {!isRead && (
                <button
                  type="button"
                  onClick={() => {
                    onToggleRead(true);
                    setIsOpen(false);
                  }}
                  className="btn-tactile px-3.5 py-1.5 rounded-lg bg-accent text-accent-contrast text-xs font-bold hover:bg-accent-hover flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Mark Session Read &amp; Collapse</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="btn-tactile px-3 py-1.5 rounded-lg border border-subtle bg-canvas text-xs font-semibold text-primary hover:border-accent flex items-center gap-1"
              >
                <span>Collapse</span>
                <ChevronUp className="w-3.5 h-3.5 text-muted" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
