import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Layers,
  ListChecks,
  Terminal,
} from 'lucide-react';
import {
  resolveFiveDimensions,
  SelfContainedStudyGuide,
} from '../data/studyGuideGlossary';
import { stripRawMarkdown } from '../data/industryDomainCatalog';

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

interface StudyGuidePanelProps {
  guide: SelfContainedStudyGuide;
  variant: 'track' | 'problem';
  isRead: boolean;
  onToggleRead: (read: boolean) => void;
  defaultOpen?: boolean;
  isOpenOverride?: boolean;
  onToggleOpen?: (nextOpen: boolean) => void;
}

export const StudyGuidePanel: React.FC<StudyGuidePanelProps> = ({
  guide,
  variant,
  isRead,
  onToggleRead,
  defaultOpen = true,
  isOpenOverride,
  onToggleOpen,
}) => {
  const [internalOpen, setInternalOpen] = useState<boolean>(defaultOpen);
  const isOpen = isOpenOverride !== undefined ? isOpenOverride : internalOpen;

  useEffect(() => {
    if (isOpenOverride === undefined) {
      setInternalOpen(defaultOpen);
    }
  }, [guide.id, defaultOpen, isOpenOverride]);

  const setOpen = (next: boolean) => {
    if (onToggleOpen) {
      onToggleOpen(next);
    } else {
      setInternalOpen(next);
    }
  };

  const headingLabel =
    variant === 'problem'
      ? '📖 Read Before Attempting · Problem Study Guide'
      : '📖 Read Before Attempting · Study Guide';

  return (
    <section
      aria-label={headingLabel}
      className="rounded-2xl border border-subtle bg-card text-primary overflow-hidden shadow-xs transition-colors"
    >
      {/* Collapsible Top Bar */}
      <div className="px-4 sm:px-5 py-3.5 bg-secondary border-b border-subtle/80 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setOpen(!isOpen)}
          aria-expanded={isOpen}
          className="flex-1 min-w-[240px] text-left flex items-start gap-3 group"
        >
          <span className="w-8 h-8 rounded-xl bg-card border border-subtle flex items-center justify-center shrink-0 text-accent group-hover:border-accent transition-colors mt-0.5">
            <BookOpen className="w-4 h-4" />
          </span>
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted tabular-nums">
              <span className="font-semibold text-accent">{guide.badgeLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{guide.glossaryTerms.length} Terms Defined</span>
              <span aria-hidden="true">·</span>
              <span>{guide.edgeCases.length} Edge-Case Rules</span>
            </div>
            <h2 className="font-display text-sm sm:text-base font-bold text-primary leading-snug">
              {headingLabel}
              <span className="font-normal text-muted"> — {guide.title.replace(/^Study Guide for This Problem — /, '')}</span>
            </h2>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onToggleRead(!isRead)}
            aria-pressed={isRead}
            className={`btn-tactile px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              isRead
                ? 'badge-easy'
                : 'bg-card border-subtle text-primary hover:border-accent'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{isRead ? 'Guide Read ✓' : 'Mark Guide Read'}</span>
          </button>

          <button
            type="button"
            onClick={() => setOpen(!isOpen)}
            aria-expanded={isOpen}
            className="btn-tactile px-3 py-1.5 rounded-lg border border-subtle bg-card hover:border-accent text-xs font-semibold text-primary flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            {isOpen ? (
              <>
                <span>Collapse</span>
                <ChevronUp className="w-3.5 h-3.5 text-muted" />
              </>
            ) : (
              <>
                <span>Read Guide</span>
                <ChevronDown className="w-3.5 h-3.5 text-accent" />
              </>
            )}
          </button>
        </div>
      </div>

      {/* Expanded Self-Contained 5-Part Content */}
      {isOpen && (
        <div className="p-4 sm:p-6 space-y-6 text-xs sm:text-[13px]">
          {/* Section 1: Big-Picture Concept & Why It Matters */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-accent shrink-0" />
              <h3 className="font-display text-sm sm:text-[15px] font-bold text-primary">
                1. Big-Picture Concept &amp; Why It Matters
              </h3>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-stretch">
              <div className="rounded-xl border border-subtle bg-canvas p-4 space-y-1.5">
                <div className="text-[11px] font-semibold text-accent">
                  Plain-English Overview
                </div>
                <p className="text-primary/90 leading-relaxed">{renderCleanStudyText(guide.bigPicture.summary)}</p>
              </div>

              <div className="rounded-xl border border-subtle bg-canvas p-4 space-y-1.5">
                <div className="text-[11px] font-semibold text-primary">
                  Where It Matters in Real Pipelines
                </div>
                <p className="text-muted leading-relaxed">{renderCleanStudyText(guide.bigPicture.whyItMatters)}</p>
              </div>

              <div className="rounded-xl border border-subtle bg-elevated p-4 space-y-1.5">
                <div className="text-[11px] font-semibold text-accent">
                  Core Mental Model
                </div>
                <p className="text-primary leading-relaxed font-medium">
                  {renderCleanStudyText(guide.bigPicture.coreMentalModel)}
                </p>
              </div>
            </div>
          </div>

          {/* Section 2: Every Term, Clause, Function & Metric Explained */}
          <div className="pt-4 border-t border-subtle space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-accent shrink-0" />
                <h3 className="font-display text-sm sm:text-[15px] font-bold text-primary">
                  2. Every Term, Clause, Function &amp; Metric Explained
                </h3>
              </div>
              <span className="text-[11px] text-muted">
                Self-contained plain-English definitions—zero outside lookups needed
              </span>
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
          </div>

          {/* Section 3: Step-by-Step How to Solve It (Mental Checklist + Code/Query Pattern) */}
          <div className="pt-4 border-t border-subtle space-y-3">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-accent shrink-0" />
              <h3 className="font-display text-sm sm:text-[15px] font-bold text-primary">
                3. Step-by-Step How to Solve It (Checklist &amp; Pattern)
              </h3>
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
          </div>

          {/* Section 4: Worked Mini-Example (Row-by-Row / Step-by-Step Trace) */}
          <div className="pt-4 border-t border-subtle space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-accent shrink-0" />
                <h3 className="font-display text-sm sm:text-[15px] font-bold text-primary">
                  4. Worked Mini-Example — {guide.workedExample.title}
                </h3>
              </div>
            </div>
            <p className="text-xs text-muted">{renderCleanStudyText(guide.workedExample.scenario)}</p>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
              {/* Input Card */}
              <div className="lg:col-span-4 rounded-xl border border-subtle bg-canvas p-3.5 space-y-2">
                <div className="text-[11px] font-semibold text-muted">
                  {guide.workedExample.inputLabel}
                </div>
                {guide.workedExample.inputTable ? (
                  <div className="overflow-x-auto rounded-lg border border-subtle bg-card">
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

              {/* Trace Steps Card */}
              <div className="lg:col-span-4 rounded-xl border border-subtle bg-elevated p-3.5 space-y-2">
                <div className="text-[11px] font-semibold text-accent">
                  Step-by-Step Trace
                </div>
                <ol className="space-y-1.5 text-xs text-primary/90 leading-relaxed">
                  {guide.workedExample.traceSteps.map((step, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="font-mono text-[11px] font-bold text-accent shrink-0 tabular-nums">
                        {i + 1}.
                      </span>
                      <span>{renderCleanStudyText(step)}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Output Card */}
              <div className="lg:col-span-4 rounded-xl border border-subtle bg-canvas p-3.5 space-y-2">
                <div className="text-[11px] font-semibold text-success">
                  {guide.workedExample.outputLabel}
                </div>
                {guide.workedExample.outputTable ? (
                  <div className="overflow-x-auto rounded-lg border border-subtle bg-card">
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
                )}
              </div>
            </div>

            <div className="rounded-xl border border-subtle bg-secondary px-3.5 py-2.5 text-xs text-primary">
              <strong className="text-accent">Key Takeaway:</strong> {renderCleanStudyText(guide.workedExample.takeaway)}
            </div>
          </div>

          {/* Section 5: Edge Cases & Traps Checklist */}
          <div className="pt-4 border-t border-subtle space-y-3">
            <div className="flex items-center gap-2">
              <ListChecks className="w-4 h-4 text-accent shrink-0" />
              <h3 className="font-display text-sm sm:text-[15px] font-bold text-primary">
                5. Edge Cases &amp; Traps Checklist
              </h3>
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

          {/* Bottom Quick Footer */}
          <div className="pt-3 border-t border-subtle flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-muted">
              {isRead
                ? '✓ Marked as read in your local progress tracker.'
                : 'Finished reading? Mark this guide read to track your study coverage.'}
            </span>
            <div className="flex items-center gap-2">
              {!isRead && (
                <button
                  type="button"
                  onClick={() => {
                    onToggleRead(true);
                    setOpen(false);
                  }}
                  className="btn-tactile px-3.5 py-1.5 rounded-lg bg-accent text-accent-contrast text-xs font-bold hover:bg-accent-hover flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Mark Guide Read &amp; Collapse</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="btn-tactile px-3 py-1.5 rounded-lg border border-subtle bg-canvas text-xs font-semibold text-primary hover:border-accent flex items-center gap-1"
              >
                <span>Collapse Guide</span>
                <ChevronUp className="w-3.5 h-3.5 text-muted" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
