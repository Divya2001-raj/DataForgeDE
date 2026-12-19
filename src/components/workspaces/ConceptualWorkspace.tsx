import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Question } from '../../types/platform';
import { sanitizeAiErrorMessage } from '../../utils/storage';
import { sendCopilotChat, transcribeAudioBlob } from '../../services/geminiAiService';
import { AudioRecordingHandle, startMicRecording } from '../../utils/liveAudio';
import { CelebrationBurst } from '../visuals/CelebrationAndBadges';
import { FollowUpsSection } from './FollowUpsSection';
import { SolveIOComparisonCard } from './SolveIOComparisonCard';
import { buildQuestionIOPreview } from '../../utils/expectedOutputBuilder';
import { getPlainEnglishGoal } from '../../utils/questionGoal';
import {
  renderCleanMultiline,
  renderCleanText,
  stripMarkdownSyntax,
} from '../CleanFormattedText';
import { AlertTriangle, CheckCircle2, Eye, Mic, RefreshCw, Square, Trash2 } from 'lucide-react';

interface ConceptualWorkspaceProps {
  question: Question;
  answerDraft: string;
  onChangeAnswer: (val: string) => void;
  onOpenConcept: (conceptName: string) => void;
  onAskCopilot: (prompt: string) => void;
  onRecordSubmission: (passed: boolean) => void;
  isSolved: boolean;
}

export const ConceptualWorkspace: React.FC<ConceptualWorkspaceProps> = ({
  question,
  answerDraft,
  onChangeAnswer,
  onOpenConcept,
  onAskCopilot,
  onRecordSubmission,
  isSolved,
}) => {
  const spec = question.conceptualSpec!;
  const [showOutline, setShowOutline] = useState(false);
  const [aiFeedback, setAiFeedback] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [grading, setGrading] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [isTranscribingVoice, setIsTranscribingVoice] = useState(false);
  const audioRecRef = useRef<AudioRecordingHandle | null>(null);

  useEffect(() => {
    return () => {
      if (audioRecRef.current) {
        audioRecRef.current.cancel();
        audioRecRef.current = null;
      }
    };
  }, [question.id]);

  const handleToggleVoiceAnswer = async () => {
    if (isTranscribingVoice) return;

    if (isRecordingVoice && audioRecRef.current) {
      const handle = audioRecRef.current;
      audioRecRef.current = null;
      setIsRecordingVoice(false);
      setIsTranscribingVoice(true);
      setAiError(null);
      try {
        const blob = await handle.stop();
        const res = await transcribeAudioBlob(blob, `${question.title} (${question.concept})`);
        const text = res.transcript.trim();
        if (text) {
          onChangeAnswer(answerDraft.trim() ? `${answerDraft.trim()}\n\n${text}` : text);
        } else {
          setAiError('No speech detected in the recording. Please speak clearly and retry.');
        }
      } catch (err: unknown) {
        setAiError(sanitizeAiErrorMessage(err, 'Audio transcription failed. Please try again.'));
      } finally {
        setIsTranscribingVoice(false);
      }
      return;
    }

    try {
      setAiError(null);
      const handle = await startMicRecording();
      audioRecRef.current = handle;
      setIsRecordingVoice(true);
    } catch (err: unknown) {
      setAiError(
        sanitizeAiErrorMessage(err, 'Microphone permission is required for Voice Answer Mode.')
      );
    }
  };

  const handleGradeResponse = async () => {
    setGrading(true);
    setAiFeedback(null);
    setAiError(null);
    try {
      const data = await sendCopilotChat({
        mode: 'grade',
        context: {
          view: 'Conceptual / Behavioral Workspace',
          questionTitle: question.title,
          questionPrompt: question.prompt,
          concept: question.concept,
          codeBuffer: answerDraft,
        },
        messages: [
          {
            role: 'user',
            content: `Evaluate my written answer against this Tier-1 rubric (${spec.rubricChecklist.join(
              '; '
            )}). Give a brief Verdict (Pass / Needs Depth), score out of 100, and 2 specific improvements.`,
          },
        ],
      });
      setAiFeedback(data.reply);
      const passed = answerDraft.trim().length >= 80;
      onRecordSubmission(passed);
      if (passed) {
        setShowCelebration(true);
        setTimeout(() => setShowCelebration(false), 2100);
      }
    } catch (err: unknown) {
      setAiError(sanitizeAiErrorMessage(err, 'Unable to evaluate response right now.'));
    } finally {
      setGrading(false);
    }
  };

  const plainEnglishGoal = useMemo(() => getPlainEnglishGoal(question), [question]);
  const ioPreview = useMemo(() => buildQuestionIOPreview(question), [question]);

  return (
    <div className="w-full max-w-[960px] mx-auto flex flex-col gap-4 pb-2">
      <CelebrationBurst
        visible={showCelebration}
        label="Staff-Level Answer Logged"
        sublabel="Rubric signals & STAR+L structure verified!"
      />

      {/* Top Card: Prompt, Goal, Description, Rubric Signals & Follow-Up Probes */}
      <section className="clay-card p-5 sm:p-6 space-y-4 text-xs">
        <div className="space-y-2 pb-3 border-b border-subtle">
          <div className="flex flex-wrap items-center justify-between gap-2 text-muted">
            <span className="font-mono font-semibold text-accent">
              #{String(question.number).padStart(3, '0')} · {question.company}
            </span>
            <div className="flex items-center gap-2">
              {isSolved && <span className="text-success font-semibold">Completed</span>}
              <span
                className={`px-2.5 py-0.5 rounded-full font-semibold ${
                  question.difficulty === 'Easy'
                    ? 'badge-easy'
                    : question.difficulty === 'Medium'
                    ? 'badge-medium'
                    : 'badge-hard'
                }`}
              >
                {question.difficulty}
              </span>
            </div>
          </div>

          <h2 className="font-display text-lg font-extrabold text-primary leading-snug">
            {question.title}
          </h2>

          <div className="flex flex-wrap gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => onOpenConcept(question.concept)}
              className="btn-tactile inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-secondary text-accent border border-subtle hover:border-accent cursor-pointer"
            >
              {question.concept}
            </button>
          </div>
        </div>

        <div
          className="rounded-xl border px-3.5 py-2.5 space-y-0.5"
          style={{
            backgroundColor: 'var(--accent-soft-bg)',
            borderColor: 'var(--accent-soft-border)',
          }}
        >
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-accent">
            Goal
          </div>
          <p className="text-[13px] font-medium text-primary leading-snug">
            {plainEnglishGoal}
          </p>
        </div>

        <p className="text-sm text-primary/90 leading-relaxed">
          {renderCleanText(spec.scenario)}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <div className="clay-inset p-4 space-y-2">
            <h3 className="font-bold text-primary">
              Evaluation Rubric Signals
            </h3>
            <ul className="space-y-1.5 text-primary/85 leading-relaxed">
              {spec.rubricChecklist.map((item, i) => (
                <li key={i} className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0 mt-0.5" />
                  <span>{renderCleanText(item)}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="clay-inset p-4 space-y-2">
            <h3 className="font-bold text-primary">
              Likely Follow-Up Probes
            </h3>
            <ul className="space-y-1.5 text-primary/85 leading-relaxed">
              {spec.followUpProbes.map((p, i) => (
                <li key={i}>• {renderCleanText(p)}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="pt-2 border-t border-subtle">
          <button
            type="button"
            onClick={() => setShowOutline((v) => !v)}
            className="text-accent font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            {showOutline ? 'Hide Sample Outline' : 'Show Sample Outline'}
          </button>
          {showOutline && (
            <pre className="mt-2 p-3.5 rounded-xl bg-canvas border border-subtle whitespace-pre-wrap text-xs text-primary/90 leading-relaxed">
              {spec.sampleOutline}
            </pre>
          )}
        </div>

        <FollowUpsSection followUps={question.followUps || []} onPracticeWithAi={onAskCopilot} />

        <div className="pt-2 border-t border-subtle">
          <SolveIOComparisonCard
            ioPreview={ioPreview}
            evaluationSummary={
              aiFeedback
                ? {
                    passed: answerDraft.trim().length >= 80,
                    label: answerDraft.trim().length >= 80 ? 'Rubric Submitted' : 'Needs More Detail',
                    detail: stripMarkdownSyntax(aiFeedback).slice(0, 220),
                  }
                : null
            }
          />
        </div>
      </section>

      {/* Bottom Card: Structured Technical / STAR+L Response Pad */}
      <section className="clay-card flex flex-col">
        <div className="px-5 py-3 border-b border-subtle flex flex-wrap items-center justify-between gap-2.5">
          <span className="text-xs sm:text-sm font-bold text-primary">
            Structured Technical / STAR+L Response Pad
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isTranscribingVoice || grading}
              onClick={handleToggleVoiceAnswer}
              className={`btn-tactile px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                isRecordingVoice
                  ? 'bg-danger text-white border-danger'
                  : 'border-accent/45 bg-accent/10 text-accent hover:bg-accent/20'
              }`}
            >
              {isRecordingVoice ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                  <span>Stop &amp; Transcribe</span>
                </>
              ) : isTranscribingVoice ? (
                <span>Transcribing...</span>
              ) : (
                <>
                  <Mic className="w-3.5 h-3.5 shrink-0" />
                  <span>Voice Answer</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => onChangeAnswer('')}
              className="btn-tactile px-3 py-1.5 rounded-lg border border-danger/40 text-danger text-xs font-semibold hover:bg-danger/10 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span>Clear</span>
            </button>
            <button
              type="button"
              disabled={grading || answerDraft.trim().length < 20}
              onClick={handleGradeResponse}
              className="btn-tactile btn-submit-primary px-4 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{grading ? 'Reviewing...' : 'Submit & Grade'}</span>
            </button>
          </div>
        </div>

        <div className="p-5">
          <textarea
            value={answerDraft}
            onChange={(e) => onChangeAnswer(e.target.value)}
            placeholder={
              question.trackId === 'behavioral'
                ? 'Situation:\nTask:\nAction:\nResult (metrics):\nLearnings:'
                : '1. Core Storage / Execution Mechanism:\n2. Complexity & Bottlenecks:\n3. Trade-offs & Failure Modes:'
            }
            className="w-full min-h-[260px] resize-y rounded-xl border border-subtle bg-canvas text-primary p-4 text-sm leading-relaxed focus:outline-none focus:border-accent"
          />
          <p className="mt-2 text-[11px] text-muted">
            Write at least 20 characters to enable grading (80+ characters logs a full pass against the rubric).
          </p>
        </div>

        {aiError && (
          <div className="border-t border-subtle px-5 py-4 text-xs">
            <div className="rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 px-3 py-2 flex items-center justify-between gap-2 text-red-700 dark:text-[#EF4444]">
              <div className="flex items-center gap-2 min-w-0">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{aiError}</span>
              </div>
              <button
                type="button"
                disabled={grading}
                onClick={handleGradeResponse}
                className="btn-tactile btn-submit-primary px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                Retry
              </button>
            </div>
          </div>
        )}

        {aiFeedback && (
          <div className="border-t border-subtle px-5 py-4 text-xs text-primary/90 leading-relaxed space-y-2">
            <div className="font-bold text-primary">Rubric Evaluation</div>
            {renderCleanMultiline(aiFeedback)}
          </div>
        )}
      </section>
    </div>
  );
};
