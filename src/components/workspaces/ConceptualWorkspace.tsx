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
    <div className="h-full min-h-0 flex flex-col">
      <div className="workspace-split-grid">
      <CelebrationBurst
        visible={showCelebration}
        label="Staff-Level Answer Logged"
        sublabel="Rubric signals & STAR+L structure verified!"
      />
      {/* Left Pane: Prompt, Rubric, Probes */}
      <div className="clay-card workspace-pane text-xs">
        <div className="px-5 py-3.5 border-b border-subtle space-y-1.5 shrink-0">
          <div className="flex items-center justify-between text-muted">
            <span className="font-mono font-semibold text-accent">
              #{String(question.number).padStart(3, '0')} · {question.company}
            </span>
            <div className="flex items-center gap-2">
              {isSolved && <span className="text-success font-medium">Completed</span>}
              <span
                className={`px-2 py-0.5 rounded-md font-medium ${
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

          <h2 className="text-base font-bold text-primary leading-snug">
            {question.title}
          </h2>
        </div>

        <div className="workspace-pane-body px-5 py-4 space-y-4">

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => onOpenConcept(question.concept)}
            className="btn-tactile inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-secondary text-accent border border-subtle hover:border-accent"
          >
            {question.concept}
          </button>
        </div>

        <div
          className="rounded-xl border px-3 py-2 space-y-0.5"
          style={{
            backgroundColor: 'var(--accent-soft-bg)',
            borderColor: 'var(--accent-soft-border)',
          }}
        >
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-accent">
            Goal
          </div>
          <p className="text-[12.5px] font-medium text-primary leading-snug">
            {plainEnglishGoal}
          </p>
        </div>

        <p className="text-sm text-primary/85 leading-relaxed">
          {renderCleanText(spec.scenario)}
        </p>

        <div>
          <h3 className="font-semibold text-primary mb-1.5">
            Evaluation Rubric Signals
          </h3>
          <ul className="space-y-1.5 text-primary/85">
            {spec.rubricChecklist.map((item, i) => (
              <li key={i} className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0 mt-0.5" />
                <span>{renderCleanText(item)}</span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="font-semibold text-primary mb-1.5">
            Likely Follow-Up Probes
          </h3>
          <ul className="space-y-1.5 text-primary/85">
            {spec.followUpProbes.map((p, i) => (
              <li key={i}>• {renderCleanText(p)}</li>
            ))}
          </ul>
        </div>

        <div className="pt-2 border-t border-subtle">
          <button
            onClick={() => setShowOutline((v) => !v)}
            className="text-accent font-semibold hover:underline flex items-center gap-1"
          >
            <Eye className="w-3.5 h-3.5" />
            {showOutline ? 'Hide Sample Outline' : 'Show Sample Outline'}
          </button>
          {showOutline && (
            <pre className="mt-2 p-3 rounded-lg bg-canvas border border-subtle whitespace-pre-wrap text-xs text-primary/85">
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
        </div>
      </div>

      {/* Right Pane: Structured Response Pad + AI Grading */}
      <div className="clay-card workspace-pane">
        <div className="px-4 py-2.5 border-b border-subtle flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span className="text-xs font-semibold text-primary">
            Structured Technical / STAR+L Response Pad
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isTranscribingVoice || grading}
              onClick={handleToggleVoiceAnswer}
              className={`btn-tactile px-2.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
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
              className="btn-tactile px-2.5 py-1.5 rounded-lg border border-danger/40 text-danger text-xs font-semibold hover:bg-danger/10 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span>Clear</span>
            </button>
            <button
              type="button"
              disabled={grading || answerDraft.trim().length < 20}
              onClick={handleGradeResponse}
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-text-on-primary)',
              }}
              className="btn-tactile px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{grading ? 'Reviewing...' : 'Submit & Grade'}</span>
            </button>
          </div>
        </div>

        <div className="p-4 flex-1 min-h-0 flex flex-col">
          <textarea
            value={answerDraft}
            onChange={(e) => onChangeAnswer(e.target.value)}
            placeholder={
              question.trackId === 'behavioral'
                ? 'Situation:\nTask:\nAction:\nResult (metrics):\nLearnings:'
                : '1. Core Storage / Execution Mechanism:\n2. Complexity & Bottlenecks:\n3. Trade-offs & Failure Modes:'
            }
            className="flex-1 w-full min-h-[240px] resize-none rounded-lg border border-subtle bg-canvas text-primary p-3.5 text-sm leading-relaxed focus:outline-none focus:border-accent"
          />
        </div>

        {aiError && (
          <div className="border-t border-subtle p-4 text-xs shrink-0">
            <div className="rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 px-3 py-2 flex items-center justify-between gap-2 text-red-700 dark:text-[#EF4444]">
              <div className="flex items-center gap-2 min-w-0">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{aiError}</span>
              </div>
              <button
                type="button"
                disabled={grading}
                onClick={handleGradeResponse}
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-text-on-primary)',
                }}
                className="btn-tactile px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                Retry
              </button>
            </div>
          </div>
        )}

        {aiFeedback && (
          <div className="border-t border-subtle p-4 text-xs text-primary/90 max-h-48 overflow-y-auto shrink-0">
            {renderCleanMultiline(aiFeedback)}
          </div>
        )}
      </div>
    </div>
  </div>
  );
};
