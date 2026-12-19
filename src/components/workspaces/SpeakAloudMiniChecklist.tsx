import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Mic, Pause, Play, RotateCcw } from 'lucide-react';
import {
  ShutdownSprintItemSpec,
  ShutdownSprintSpeakAloudCheck,
} from '../../types/platform';

interface SpeakAloudMiniChecklistProps {
  questionId: string;
  checkState?: ShutdownSprintSpeakAloudCheck;
  matchedSprintItem?: ShutdownSprintItemSpec | null;
  onToggleCheck: (field: keyof ShutdownSprintSpeakAloudCheck) => void;
  compactCollapsible?: boolean;
}

const THREE_MIN_SECONDS = 180;

const CHECK_STEPS: Array<{
  field: keyof ShutdownSprintSpeakAloudCheck;
  label: string;
  hint: string;
}> = [
  {
    field: 'clarify',
    label: 'Clarify',
    hint: 'Restate grain, NULLs, duplicates, and output tie-breakers',
  },
  {
    field: 'approach',
    label: 'Approach',
    hint: 'State baseline -> optimal pattern & time/space trade-off',
  },
  {
    field: 'scale10Tb',
    label: 'Scale at 10 TB',
    hint: 'Partition pruning, skew/salting, late watermarks & backfills',
  },
];

export const SpeakAloudMiniChecklist: React.FC<SpeakAloudMiniChecklistProps> = ({
  questionId,
  checkState,
  matchedSprintItem,
  onToggleCheck,
  compactCollapsible = false,
}) => {
  const [secondsLeft, setSecondsLeft] = useState<number>(THREE_MIN_SECONDS);
  const [running, setRunning] = useState<boolean>(false);
  const [expanded, setExpanded] = useState<boolean>(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setRunning(false);
    setSecondsLeft(THREE_MIN_SECONDS);
    setExpanded(false);
  }, [questionId]);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  useEffect(() => {
    if (!compactCollapsible || !expanded) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setExpanded(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [compactCollapsible, expanded]);

  const current: ShutdownSprintSpeakAloudCheck = checkState || {
    clarify: false,
    approach: false,
    scale10Tb: false,
  };

  const completedCount =
    Number(current.clarify) + Number(current.approach) + Number(current.scale10Tb);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(1, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  if (compactCollapsible) {
    return (
      <div
        ref={containerRef}
        aria-label="3-Minute Speak-Aloud Checklist"
        className="relative shrink-0"
      >
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className={`px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all ${
            expanded || running
              ? 'clay-pill-active text-primary'
              : 'clay-pill text-primary hover:text-accent'
          }`}
        >
          <Mic className="w-3.5 h-3.5 text-accent shrink-0" />
          <span>Speak-Aloud</span>
          <span className="font-mono text-[10.5px] font-bold text-muted tabular-nums">
            {completedCount}/3
          </span>
          <span
            className={`font-mono text-[10.5px] font-bold px-1.5 py-0.5 rounded-md border tabular-nums ${
              secondsLeft === 0
                ? 'badge-easy'
                : running
                ? 'bg-accent/15 border-accent/40 text-accent'
                : 'bg-elevated border-subtle text-primary'
            }`}
          >
            {mins}:{secs}
          </span>
          <ChevronDown
            className={`w-3.5 h-3.5 text-muted shrink-0 transition-transform ${
              expanded ? 'rotate-180' : ''
            }`}
          />
        </button>

        {expanded && (
          <div className="absolute right-0 top-[calc(100%+8px)] z-40 w-[330px] max-w-[90vw] clay-card p-3.5 shadow-xl space-y-3 text-[11px]">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-subtle">
              <div className="min-w-0">
                <div className="font-extrabold text-primary inline-flex items-center gap-1.5">
                  <Mic className="w-3.5 h-3.5 text-accent shrink-0" />
                  <span>3-Minute Speak-Aloud</span>
                </div>
                {matchedSprintItem && (
                  <div className="text-[10px] font-bold text-accent mt-0.5 truncate">
                    Sprint Day {matchedSprintItem.dayNumber} · {matchedSprintItem.slotLabel}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <span
                  className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded-lg border tabular-nums whitespace-nowrap ${
                    secondsLeft === 0
                      ? 'badge-easy'
                      : running
                      ? 'bg-accent/10 border-accent/40 text-accent'
                      : 'bg-elevated border-subtle text-primary'
                  }`}
                >
                  {mins}:{secs}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (secondsLeft === 0) setSecondsLeft(THREE_MIN_SECONDS);
                    setRunning((r) => !r);
                  }}
                  aria-label={running ? 'Pause 3-minute timer' : 'Start 3-minute timer'}
                  className="clay-pill p-1.5 text-primary hover:text-accent cursor-pointer shrink-0"
                >
                  {running ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRunning(false);
                    setSecondsLeft(THREE_MIN_SECONDS);
                  }}
                  aria-label="Reset 3-minute timer"
                  className="clay-pill p-1.5 text-muted hover:text-primary cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              {CHECK_STEPS.map((step) => {
                const checked = current[step.field];
                return (
                  <button
                    key={step.field}
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => onToggleCheck(step.field)}
                    className={`w-full text-left px-2.5 py-2 rounded-xl border transition-colors flex items-start gap-2 cursor-pointer ${
                      checked
                        ? 'bg-accent/12 border-accent/45 text-primary'
                        : 'bg-elevated border-subtle text-primary hover:border-accent/40'
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 mt-0.5 ${
                        checked
                          ? 'border-transparent'
                          : 'bg-card border-subtle'
                      }`}
                      style={
                        checked
                          ? {
                              backgroundColor: 'var(--accent-primary)',
                              color: 'var(--accent-text-on-primary)',
                            }
                          : undefined
                      }
                    >
                      {checked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block font-bold leading-tight">{step.label}</span>
                      <span className="block text-[10.5px] text-muted leading-snug mt-0.5">
                        {step.hint}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      aria-label="3-Minute Speak-Aloud Checklist"
      className="clay-card px-3.5 py-2 flex flex-wrap items-center justify-between gap-2.5 text-[11px]"
    >
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <span className="inline-flex items-center gap-1.5 font-extrabold text-primary whitespace-nowrap">
          <Mic className="w-3.5 h-3.5 text-accent shrink-0" />
          <span>3-Minute Speak-Aloud</span>
        </span>

        {matchedSprintItem && (
          <span className="px-2 py-0.5 rounded-full bg-elevated border border-subtle text-[10px] font-bold text-accent whitespace-nowrap">
            Sprint Day {matchedSprintItem.dayNumber} · {matchedSprintItem.slotLabel}
          </span>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          {CHECK_STEPS.map((step) => {
            const checked = current[step.field];
            return (
              <button
                key={step.field}
                type="button"
                role="checkbox"
                aria-checked={checked}
                title={step.hint}
                onClick={() => onToggleCheck(step.field)}
                className={`px-2.5 py-1 rounded-xl border font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  checked
                    ? 'bg-accent/15 border-accent/45 text-primary'
                    : 'bg-elevated border-subtle text-muted hover:text-primary'
                }`}
              >
                <span
                  className={`w-3.5 h-3.5 rounded flex items-center justify-center border ${
                    checked
                      ? 'bg-accent border-accent text-accent-contrast'
                      : 'bg-card border-subtle'
                  }`}
                >
                  {checked && <Check className="w-2.5 h-2.5 stroke-[2.5]" />}
                </span>
                <span>{step.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <span className="font-mono text-[10.5px] font-bold text-muted tabular-nums whitespace-nowrap px-1">
          {completedCount}/3
        </span>

        <span
          className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded-lg border tabular-nums whitespace-nowrap ${
            secondsLeft === 0
              ? 'badge-easy'
              : running
              ? 'bg-accent/10 border-accent/40 text-accent'
              : 'bg-elevated border-subtle text-primary'
          }`}
        >
          {mins}:{secs}
        </span>

        <button
          type="button"
          onClick={() => {
            if (secondsLeft === 0) setSecondsLeft(THREE_MIN_SECONDS);
            setRunning((r) => !r);
          }}
          aria-label={running ? 'Pause 3-minute timer' : 'Start 3-minute timer'}
          className="clay-pill p-1 text-primary hover:text-accent cursor-pointer shrink-0"
        >
          {running ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
        </button>

        <button
          type="button"
          onClick={() => {
            setRunning(false);
            setSecondsLeft(THREE_MIN_SECONDS);
          }}
          aria-label="Reset 3-minute timer"
          className="clay-pill p-1 text-muted hover:text-primary cursor-pointer shrink-0"
        >
          <RotateCcw className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
};
