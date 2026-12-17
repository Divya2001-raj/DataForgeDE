import React from 'react';
import { SixPillarRubricSummary } from '../../utils/rubricEvaluator';
import { CheckCircle2, XCircle } from 'lucide-react';

interface SixPillarRubricPanelProps {
  summary: SixPillarRubricSummary;
  compact?: boolean;
}

export const SixPillarRubricPanel: React.FC<SixPillarRubricPanelProps> = ({
  summary,
  compact = false,
}) => {
  const coveredItems = summary.items.filter((i) => i.covered);
  const missingItems = summary.items.filter((i) => !i.covered);

  return (
    <div className="clay-inset p-3 space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-primary">
          6-Pillar Engineering Rubric ({summary.coveredCount}/{summary.totalCount} Covered)
        </span>
        <span
          className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
            summary.coveredCount >= 5
              ? 'badge-easy'
              : summary.coveredCount >= 3
              ? 'badge-medium'
              : 'badge-hard'
          }`}
        >
          {coveredItems.length} Covered · {missingItems.length} Missing
        </span>
      </div>

      <div className={`grid grid-cols-1 ${compact ? 'sm:grid-cols-2' : 'md:grid-cols-3'} gap-2`}>
        {summary.items.map((item) => (
          <div
            key={item.pillar}
            className={`p-2 rounded-xl border ${
              item.covered
                ? 'bg-emerald-500/8 border-emerald-500/30 text-primary'
                : 'bg-rose-500/8 border-rose-500/30 text-primary'
            }`}
          >
            <div className="flex items-center justify-between gap-1.5 font-bold text-[11px]">
              <span className="flex items-center gap-1 min-w-0 truncate">
                {item.covered ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <XCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                )}
                <span className="truncate">{item.pillar}</span>
              </span>
              <span
                className={`text-[9.5px] uppercase tracking-wider shrink-0 ${
                  item.covered
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-rose-700 dark:text-rose-400'
                }`}
              >
                {item.covered ? 'Covered' : 'Missing'}
              </span>
            </div>
            <p className="mt-1 text-[10.5px] text-muted leading-snug">
              {item.covered ? item.evidence : item.missingHint}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};
