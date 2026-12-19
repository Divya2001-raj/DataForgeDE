import React, { useMemo } from 'react';
import { Question } from '../../types/platform';
import { getProgressiveChainSteps } from '../../data/progressiveChains';
import { renderCleanText } from '../CleanFormattedText';
import { ArrowRight, CheckCircle2, Layers } from 'lucide-react';

interface ProgressiveChainBarProps {
  question: Question;
  allQuestions: Question[];
  solvedIds: Set<string>;
  disabled?: boolean;
  embedded?: boolean;
  onSelectQuestion: (q: Question) => void;
}

export const ProgressiveChainBar: React.FC<ProgressiveChainBarProps> = ({
  question,
  allQuestions,
  solvedIds,
  disabled = false,
  embedded = false,
  onSelectQuestion,
}) => {
  const chain = question.progressiveChain;

  const steps = useMemo(() => {
    if (!chain) return [];
    return getProgressiveChainSteps(chain.chainId, allQuestions);
  }, [chain, allQuestions]);

  if (!chain || steps.length === 0) return null;

  const activeStep = steps.find((s) => s.question.id === question.id);
  const nextStep = chain.nextQuestionId
    ? steps.find((s) => s.question.id === chain.nextQuestionId)
    : undefined;
  const isCurrentSolved = solvedIds.has(question.id);

  if (embedded) {
    return (
      <div
        aria-label="Progressive Difficulty Chain"
        className="flex items-center gap-1.5 flex-nowrap min-w-0 flex-1 text-[11px]"
      >
        <span
          className="inline-flex items-center gap-1.5 font-extrabold text-accent whitespace-nowrap shrink-0"
          title={
            activeStep
              ? `${activeStep.stage === 0 ? 'Warm-Up Focus' : 'Added Complexity'}: ${activeStep.addedConstraint}`
              : chain.chainTitle
          }
        >
          <Layers className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate max-w-[190px]">{chain.chainTitle}</span>
        </span>
        <span className="text-muted shrink-0" aria-hidden="true">
          ·
        </span>
        <div className="flex items-center gap-1 flex-nowrap min-w-0">
          {steps.map((step, idx) => {
            const isCurrent = step.question.id === question.id;
            const isStepSolved = solvedIds.has(step.question.id);
            const shortStage = `Step ${step.stage} · ${step.question.difficulty}`;
            return (
              <React.Fragment key={step.question.id}>
                {idx > 0 && (
                  <span className="text-muted font-bold px-0.5 shrink-0" aria-hidden="true">
                    →
                  </span>
                )}
                <button
                  type="button"
                  disabled={disabled || isCurrent}
                  onClick={() => onSelectQuestion(step.question)}
                  title={`${step.question.title} — ${step.addedConstraint}`}
                  className={`px-2.5 py-0.5 rounded-full font-bold inline-flex items-center gap-1 transition-all whitespace-nowrap shrink-0 ${
                    isCurrent
                      ? 'clay-btn-coral cursor-default'
                      : 'clay-pill text-primary hover:text-accent cursor-pointer disabled:opacity-50'
                  }`}
                >
                  <span>{shortStage}</span>
                  {isStepSolved && !isCurrent && (
                    <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  )}
                </button>
              </React.Fragment>
            );
          })}
        </div>

        {nextStep && !disabled && (
          <button
            type="button"
            onClick={() => onSelectQuestion(nextStep.question)}
            className={`ml-auto px-2.5 py-0.5 text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
              isCurrentSolved ? 'clay-btn-coral' : 'clay-btn-teal'
            }`}
          >
            <span>Next: Step {nextStep.stage}</span>
            <ArrowRight className="w-3 h-3 shrink-0" />
          </button>
        )}
      </div>
    );
  }

  return (
    <section
      aria-label="Progressive Difficulty Chain"
      className="clay-card px-3.5 py-2.5 space-y-2 text-[11px]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <span className="inline-flex items-center gap-1.5 font-extrabold text-accent whitespace-nowrap">
            <Layers className="w-3.5 h-3.5 shrink-0" />
            <span>{chain.chainTitle}</span>
          </span>
          <span className="text-muted hidden sm:inline" aria-hidden="true">
            ·
          </span>
          <div className="flex flex-wrap items-center gap-1">
            {steps.map((step, idx) => {
              const isCurrent = step.question.id === question.id;
              const isStepSolved = solvedIds.has(step.question.id);
              const shortStage = `Step ${step.stage} · ${step.question.difficulty}`;
              return (
                <React.Fragment key={step.question.id}>
                  {idx > 0 && (
                    <span className="text-muted font-bold px-0.5" aria-hidden="true">
                      →
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={disabled || isCurrent}
                    onClick={() => onSelectQuestion(step.question)}
                    title={step.question.title}
                    className={`px-2.5 py-1 rounded-full font-bold inline-flex items-center gap-1 transition-all whitespace-nowrap shrink-0 ${
                      isCurrent
                        ? 'clay-btn-coral cursor-default'
                        : 'clay-pill text-primary hover:text-accent cursor-pointer disabled:opacity-50'
                    }`}
                  >
                    <span>{shortStage}</span>
                    {isStepSolved && !isCurrent && (
                      <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </button>
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {nextStep && !disabled && (
          <button
            type="button"
            onClick={() => onSelectQuestion(nextStep.question)}
            className={`px-3 py-1 text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
              isCurrentSolved ? 'clay-btn-coral' : 'clay-btn-teal'
            }`}
          >
            <span>
              Next Layer: Step {nextStep.stage}
            </span>
            <ArrowRight className="w-3 h-3 shrink-0" />
          </button>
        )}
      </div>

      {activeStep && (
        <div
          className="px-2.5 py-1.5 rounded-lg border text-[11px] text-secondary flex flex-wrap items-center gap-1.5"
          style={{
            backgroundColor: 'var(--accent-soft-bg)',
            borderColor: 'var(--accent-soft-border)',
          }}
        >
          <span className="font-bold text-primary whitespace-nowrap">
            {activeStep.stage === 0 ? 'Warm-Up Focus:' : 'Added Complexity:'}
          </span>
          <span className="text-primary/90">
            {renderCleanText(activeStep.addedConstraint)}
          </span>
        </div>
      )}
    </section>
  );
};
