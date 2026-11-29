import React from 'react';
import { MockRoundBriefing } from '../data/mockRoundBriefings';
import {
  AlertTriangle,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Compass,
  Layers,
  Terminal,
} from 'lucide-react';

interface MockRoundBriefingCardProps {
  briefing: MockRoundBriefing;
  isOpen: boolean;
  onToggle: () => void;
}

function renderFormattedText(text: string): React.ReactNode {
  if (!text) return null;
  const segments = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return segments.map((seg, idx) => {
    if (seg.startsWith('`') && seg.endsWith('`') && seg.length >= 2) {
      return (
        <code
          key={idx}
          className="font-mono text-[0.92em] px-1 py-0.5 rounded bg-elevated border border-subtle text-primary"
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
    return <React.Fragment key={idx}>{seg}</React.Fragment>;
  });
}

export const MockRoundBriefingCard: React.FC<MockRoundBriefingCardProps> = ({
  briefing,
  isOpen,
  onToggle,
}) => {
  return (
    <section
      aria-label="Read Before Attempting Round Briefing"
      className="rounded-xl border border-subtle bg-card overflow-hidden shrink-0"
    >
      {/* Header Bar with 1-click Collapse/Expand */}
      <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 bg-elevated/60">
        <button
          type="button"
          onClick={onToggle}
          className="flex items-start gap-2.5 text-left min-w-0 flex-1 group"
        >
          <BookOpen className="w-4 h-4 text-accent mt-0.5 shrink-0" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="font-bold text-primary group-hover:text-accent transition-colors">
                📖 Read Before Attempting — Round Briefing
              </span>
              <span className="text-muted" aria-hidden="true">
                ·
              </span>
              <span className="font-semibold text-accent">
                {briefing.roundLabel}
              </span>
              <span className="text-muted" aria-hidden="true">
                ·
              </span>
              <span className="text-muted truncate">
                {briefing.interviewerName}
              </span>
            </div>
            <p className="text-[11px] text-muted mt-0.5 truncate">
              {briefing.domainTopic}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={onToggle}
          aria-expanded={isOpen}
          className="btn-tactile px-2.5 py-1 rounded-lg border border-subtle bg-canvas text-[11px] font-semibold text-primary hover:border-accent flex items-center gap-1 whitespace-nowrap shrink-0"
        >
          <span>{isOpen ? 'Collapse Guide' : 'Expand Guide'}</span>
          {isOpen ? (
            <ChevronUp className="w-3.5 h-3.5 text-accent" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-accent" />
          )}
        </button>
      </div>

      {isOpen && (
        <div className="p-4 border-t border-subtle space-y-5 text-xs bg-canvas/50">
          {/* 1. What Is This Round Testing? */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5 font-display text-xs sm:text-sm font-bold text-primary">
              <BookOpen className="w-3.5 h-3.5 text-accent shrink-0" />
              <span>1. What Is This Round Testing?</span>
            </div>
            <p className="text-[11px] text-muted italic leading-relaxed">
              <span className="font-semibold not-italic text-primary/80">
                What this section is for:
              </span>{' '}
              {briefing.part1WhatIsTested.sectionDefinition}
            </p>
            <div className="rounded-lg border border-subtle bg-card p-3 text-xs text-primary/90 leading-relaxed">
              {renderFormattedText(briefing.part1WhatIsTested.explanation)}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {briefing.part1WhatIsTested.keyTerms.map((kt) => (
                <div
                  key={kt.term}
                  className="rounded-lg border border-subtle bg-elevated p-2.5 space-y-0.5"
                >
                  <div className="text-[11px] font-bold text-accent">
                    {kt.term}
                  </div>
                  <p className="text-[11px] text-muted leading-relaxed">
                    {renderFormattedText(kt.definition)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* 2. Worked Example (Input -> Clarification -> Output) */}
          <div className="space-y-2.5 pt-4 border-t border-subtle">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-display text-xs sm:text-sm font-bold text-primary">
                <Terminal className="w-3.5 h-3.5 text-accent shrink-0" />
                <span>2. Worked Example (Input → Clarification → Output)</span>
              </div>
              <span className="text-[11px] font-medium text-muted">
                {briefing.part2WorkedExample.title}
              </span>
            </div>
            <p className="text-[11px] text-muted italic leading-relaxed">
              <span className="font-semibold not-italic text-primary/80">
                What this section is for:
              </span>{' '}
              {briefing.part2WorkedExample.sectionDefinition}
            </p>
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-2.5 items-stretch">
              <div className="rounded-lg border border-subtle bg-editor p-3 space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                  Input Trace
                </div>
                <pre className="text-[11px] font-mono text-primary whitespace-pre-wrap leading-relaxed overflow-x-auto">
                  {briefing.part2WorkedExample.inputTrace}
                </pre>
              </div>
              <div className="rounded-lg border border-subtle bg-elevated p-3 space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-accent">
                  Clarification Rule
                </div>
                <p className="text-[11px] text-primary/90 leading-relaxed">
                  {renderFormattedText(
                    briefing.part2WorkedExample.clarificationRule
                  )}
                </p>
              </div>
              <div className="rounded-lg border border-subtle bg-editor p-3 space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-[#10B981]">
                  Resulting Output
                </div>
                <pre className="text-[11px] font-mono text-primary whitespace-pre-wrap leading-relaxed overflow-x-auto">
                  {briefing.part2WorkedExample.finalOutput}
                </pre>
              </div>
            </div>
          </div>

          {/* 3. How to Do It (Step-by-Step Execution) */}
          <div className="space-y-2.5 pt-4 border-t border-subtle">
            <div className="flex items-center gap-1.5 font-display text-xs sm:text-sm font-bold text-primary">
              <Layers className="w-3.5 h-3.5 text-accent shrink-0" />
              <span>3. How to Do It (Step-by-Step Execution)</span>
            </div>
            <p className="text-[11px] text-muted italic leading-relaxed">
              <span className="font-semibold not-italic text-primary/80">
                What this section is for:
              </span>{' '}
              {briefing.part3HowToDoIt.sectionDefinition}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {briefing.part3HowToDoIt.steps.map((step, sIdx) => (
                <div
                  key={`${step.title}-${sIdx}`}
                  className="rounded-lg border border-subtle bg-card p-3 space-y-1.5"
                >
                  <div className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded bg-accent/15 text-accent font-mono text-[11px] font-bold flex items-center justify-center shrink-0 tabular-nums">
                      {sIdx + 1}
                    </span>
                    <div className="min-w-0 space-y-1">
                      <div className="text-[11px] font-bold text-primary leading-snug">
                        {step.title}
                      </div>
                      <p className="text-[11px] text-muted leading-relaxed">
                        {renderFormattedText(step.detail)}
                      </p>
                    </div>
                  </div>
                  {step.definedTerm && (
                    <div className="pt-1.5 border-t border-subtle/70 text-[11px] text-muted leading-snug">
                      <span className="font-semibold text-primary">
                        {step.definedTerm.term}:
                      </span>{' '}
                      {renderFormattedText(step.definedTerm.definition)}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* 4. How to Approach the Question */}
          <div className="space-y-2.5 pt-4 border-t border-subtle">
            <div className="flex items-center gap-1.5 font-display text-xs sm:text-sm font-bold text-primary">
              <Compass className="w-3.5 h-3.5 text-accent shrink-0" />
              <span>4. How to Approach the Question</span>
            </div>
            <p className="text-[11px] text-muted italic leading-relaxed">
              <span className="font-semibold not-italic text-primary/80">
                What this section is for:
              </span>{' '}
              {briefing.part4HowToApproach.sectionDefinition}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div className="rounded-lg border border-subtle bg-card p-3 space-y-2">
                <div>
                  <div className="text-[11px] font-bold text-accent">
                    Using &amp; Customizing GCA Chips
                  </div>
                  <p className="text-[11px] text-muted leading-relaxed mt-0.5">
                    {renderFormattedText(
                      briefing.part4HowToApproach.chipStrategy
                    )}
                  </p>
                </div>
                <div className="pt-2 border-t border-subtle/70">
                  <div className="text-[11px] font-bold text-primary">
                    Text Mode vs. Live Voice Mode
                  </div>
                  <p className="text-[11px] text-muted leading-relaxed mt-0.5">
                    {renderFormattedText(
                      briefing.part4HowToApproach.voiceVsTextTips
                    )}
                  </p>
                </div>
              </div>

              <div className="rounded-lg border border-subtle bg-card p-3 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-700 dark:text-amber-400">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>Common Traps to Avoid</span>
                </div>
                <ul className="space-y-1 text-[11px] text-muted leading-relaxed">
                  {briefing.part4HowToApproach.commonTraps.map((trap, tIdx) => (
                    <li key={tIdx}>• {renderFormattedText(trap)}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
