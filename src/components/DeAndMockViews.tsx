import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Play,
  Search,
  Square,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import {
  DE_KNOWLEDGE_CATEGORIES,
  DE_KNOWLEDGE_ITEMS,
  PROBLEMS_BY_ID,
  PROBLEMS_BY_TRACK,
} from '../data/index';
import { MOCK_DEFINITIONS } from '../data/mocks';
import { DeKnowledgeItem, MockDefinition, MockScoreRecord, ProblemStatus } from '../data/types';
import { ProblemTable } from './ProblemTable';
import { DifficultyText } from './shared';

export function DataEngineeringView({
  statuses,
  bookmarks,
  knowledgeReviewed,
  streakBadge,
  onOpenProblem,
  onToggleBookmark,
  onToggleKnowledgeReviewed,
}: {
  statuses: Record<string, ProblemStatus>;
  bookmarks: string[];
  knowledgeReviewed: string[];
  streakBadge?: React.ReactNode;
  onOpenProblem: (id: string) => void;
  onToggleBookmark: (id: string) => void;
  onToggleKnowledgeReviewed: (id: string) => void;
}) {
  const [tab, setTab] = useState<'knowledge' | 'scenarios'>('knowledge');
  const [catFilter, setCatFilter] = useState<'All' | DeKnowledgeItem['category']>('All');
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(DE_KNOWLEDGE_ITEMS[0]?.id ?? null);
  const deProblems = PROBLEMS_BY_TRACK['Data Engineering'];

  const reviewedSet = useMemo(() => new Set(knowledgeReviewed), [knowledgeReviewed]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return DE_KNOWLEDGE_ITEMS.filter((item) => {
      if (catFilter !== 'All' && item.category !== catFilter) return false;
      if (
        q &&
        !`${item.category} ${item.question} ${item.answer} ${item.trap} ${item.followUpTrap ?? ''} ${(item.keyAnswerPoints ?? []).join(' ')}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [catFilter, search]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">Data Engineering Hub</h1>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {deProblems.length} production, Snowflake, Git, and DevOps scenarios plus {DE_KNOWLEDGE_ITEMS.length} interview cards across Snowflake, dbt, Airflow, Databricks, AWS, Azure, GCP, Kafka, and CDC.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {streakBadge}
          <div className="flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-1 shrink-0">
          <button
            type="button"
            onClick={() => setTab('knowledge')}
            className={`rounded px-3 py-1 text-xs font-medium cursor-pointer ${
              tab === 'knowledge'
                ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            100 Platform Cards ({reviewedSet.size}/100)
          </button>
          <button
            type="button"
            onClick={() => setTab('scenarios')}
            className={`rounded px-3 py-1 text-xs font-medium cursor-pointer ${
              tab === 'scenarios'
                ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {deProblems.length} Scenarios &amp; Labs
          </button>
          </div>
        </div>
      </div>

      {tab === 'scenarios' ? (
        <ProblemTable
          problems={deProblems}
          statuses={statuses}
          bookmarks={bookmarks}
          fixedTrack="Data Engineering"
          showSourceTag
          onOpenProblem={onOpenProblem}
          onToggleBookmark={onToggleBookmark}
        />
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search Snowflake, dbt, Airflow, Kafka, CDC..."
                className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {(['All', ...DE_KNOWLEDGE_CATEGORIES] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCatFilter(c)}
                  className={`rounded border px-2 py-1 text-[11px] font-medium cursor-pointer ${
                    catFilter === c
                      ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            {filteredItems.map((item) => {
              const isOpen = openId === item.id;
              const isReviewed = reviewedSet.has(item.id);
              return (
                <div
                  key={item.id}
                  className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)]"
                >
                  <button
                    type="button"
                    onClick={() => setOpenId(isOpen ? null : item.id)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {isOpen ? (
                        <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                      ) : (
                        <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                      )}
                      <span className="font-mono text-[11px] text-[var(--text-muted)] shrink-0">{item.id}</span>
                      <span className="text-xs text-[var(--accent)] shrink-0">{item.category}</span>
                      <span className="truncate text-xs font-medium text-[var(--text-primary)]">{item.question}</span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <DifficultyText difficulty={item.difficulty} />
                      {isReviewed && <CheckCircle2 className="h-3.5 w-3.5 text-[var(--status-pass)]" />}
                    </div>
                  </button>
                  {isOpen && (
                    <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 text-xs space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <p className="flex-1 text-xs font-medium leading-5 text-[var(--text-primary)]">
                          {item.question}
                        </p>
                        <span className="shrink-0 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-0.5 text-[10px] font-medium tracking-wide text-[var(--text-muted)]">
                          Scenario-Style Practice
                        </span>
                      </div>
                      <div className="space-y-1">
                        <div className="font-semibold text-[var(--text-primary)]">Key Answer Points</div>
                        {item.keyAnswerPoints && item.keyAnswerPoints.length > 0 ? (
                          <ul className="list-disc space-y-1 pl-4 text-[var(--text-secondary)] leading-5">
                            {item.keyAnswerPoints.map((pt, i) => (
                              <li key={i}>{pt}</li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-[var(--text-secondary)] leading-5">{item.answer}</p>
                        )}
                      </div>
                      <div>
                        <span className="font-semibold text-[var(--diff-medium)]">Follow-up Trap: </span>
                        <span className="text-[var(--text-secondary)] leading-5">
                          {item.followUpTrap ?? item.trap}
                        </span>
                      </div>
                      {item.snippet && (
                        <pre className="overflow-x-auto rounded border border-[var(--border-subtle)] bg-[var(--bg-editor)] p-2 font-mono text-[11px] text-[var(--text-primary)]">
                          {item.snippet}
                        </pre>
                      )}
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => onToggleKnowledgeReviewed(item.id)}
                          className={`rounded border px-3 py-1 text-xs font-medium cursor-pointer ${
                            isReviewed
                              ? 'border-[var(--status-pass)] text-[var(--status-pass)]'
                              : 'border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--accent)]'
                          }`}
                        >
                          {isReviewed ? 'Reviewed' : 'Mark Reviewed'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function MockInterviewsView({
  mockScores,
  onSaveMockScore,
  onOpenProblem,
}: {
  mockScores: MockScoreRecord[];
  onSaveMockScore: (rec: Omit<MockScoreRecord, 'id' | 'completedAt'>) => void;
  onOpenProblem: (id: string) => void;
}) {
  const [activeMock, setActiveMock] = useState<MockDefinition | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [scoresByRubric, setScoresByRubric] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!activeMock) return;
    const t = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
      setElapsedSec((e) => e + 1);
    }, 1000);
    return () => window.clearInterval(t);
  }, [activeMock]);

  function startMock(mock: MockDefinition) {
    setActiveMock(mock);
    setSecondsLeft(mock.durationMinutes * 60);
    setElapsedSec(0);
    const initial: Record<string, number> = {};
    for (const r of mock.rubricWeights) initial[r.label] = Math.round(r.max * 0.7);
    setScoresByRubric(initial);
  }

  function finishMock() {
    if (!activeMock) return;
    const total = activeMock.rubricWeights.reduce((acc, r) => acc + (scoresByRubric[r.label] ?? 0), 0);
    const max = activeMock.rubricWeights.reduce((acc, r) => acc + r.max, 0);
    onSaveMockScore({
      mockId: activeMock.id,
      mockTitle: activeMock.title,
      score: Math.round((total / max) * 100),
      maxScore: 100,
      breakdown: { ...scoresByRubric },
      durationSec: elapsedSec,
    });
    setActiveMock(null);
  }

  const fmt = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-semibold text-[var(--text-primary)]">Mock Interviews</h1>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Timed 90-minute Full DE interview plus focused subject mocks with live countdown and /100 rubric scoring saved locally.
        </p>
      </div>

      {activeMock ? (
        <div className="rounded-md border border-[var(--accent)] bg-[var(--bg-panel)] p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs text-[var(--accent)]">Live Mock Session</div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">{activeMock.title}</h2>
            </div>
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 font-mono text-sm font-semibold text-[var(--text-primary)] tabular-nums">
                <Clock className="h-4 w-4 text-[var(--accent)]" />
                {fmt(secondsLeft)}
              </div>
              <button
                type="button"
                onClick={() => setActiveMock(null)}
                className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <Square className="h-3.5 w-3.5" /> Cancel
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-[var(--text-secondary)]">Assigned Mock Questions</h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {activeMock.problemIds.map((pid) => {
                const p = PROBLEMS_BY_ID[pid];
                if (!p) return null;
                return (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => onOpenProblem(pid)}
                    className="flex items-center justify-between rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-left text-xs hover:border-[var(--accent)] cursor-pointer"
                  >
                    <div className="min-w-0 truncate">
                      <span className="mr-2 font-mono text-[var(--text-muted)]">{p.id}</span>
                      <span className="text-[var(--text-primary)]">{p.title}</span>
                    </div>
                    <DifficultyText difficulty={p.difficulty} />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
            <h3 className="text-xs font-semibold text-[var(--text-primary)]">Scorecard Rubric (/100)</h3>
            {activeMock.rubricWeights.map((r) => (
              <div key={r.label} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-[var(--text-secondary)]">{r.label}</span>
                  <span className="font-mono text-[var(--text-primary)] tabular-nums">
                    {scoresByRubric[r.label] ?? 0} / {r.max}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={r.max}
                  value={scoresByRubric[r.label] ?? 0}
                  onChange={(e) =>
                    setScoresByRubric((prev) => ({ ...prev, [r.label]: Number(e.target.value) }))
                  }
                  className="w-full accent-[var(--accent)]"
                />
              </div>
            ))}
            <div className="flex items-center justify-between pt-2">
              <div className="text-sm font-semibold text-[var(--text-primary)] tabular-nums">
                Total:{' '}
                {Math.round(
                  (activeMock.rubricWeights.reduce((a, r) => a + (scoresByRubric[r.label] ?? 0), 0) /
                    activeMock.rubricWeights.reduce((a, r) => a + r.max, 0)) *
                    100
                )}{' '}
                / 100
              </div>
              <button
                type="button"
                onClick={finishMock}
                className="rounded bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer"
              >
                Finish & Save Score
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {MOCK_DEFINITIONS.map((m) => (
            <div
              key={m.id}
              className="flex flex-col justify-between rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                  <span>{m.subject}</span>
                  <span className="font-mono tabular-nums">{m.durationMinutes} min</span>
                </div>
                <h2 className="mt-1.5 text-sm font-semibold text-[var(--text-primary)]">{m.title}</h2>
                <p className="mt-1.5 text-xs text-[var(--text-secondary)] leading-5">{m.description}</p>
                <div className="mt-3 text-[11px] font-mono text-[var(--text-muted)]">
                  {m.problemIds.length} rounds · {m.problemIds.join(', ')}
                </div>
              </div>
              <button
                type="button"
                onClick={() => startMock(m)}
                className="mt-4 inline-flex items-center justify-center gap-1.5 rounded bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer"
              >
                <Play className="h-3.5 w-3.5" /> Start Mock
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Past Mock History */}
      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] overflow-x-auto">
        <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)]">
          Recorded Mock Scores ({mockScores.length})
        </div>
        {mockScores.length === 0 ? (
          <p className="p-4 text-xs text-[var(--text-secondary)]">No mock sessions recorded yet.</p>
        ) : (
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                <th className="px-4 py-2">Mock</th>
                <th className="px-4 py-2">Score</th>
                <th className="px-4 py-2">Duration</th>
                <th className="px-4 py-2 text-right">Completed</th>
              </tr>
            </thead>
            <tbody>
              {mockScores.map((ms) => (
                <tr key={ms.id} className="border-b border-[var(--border-subtle)]/60 last:border-b-0">
                  <td className="px-4 py-2 font-medium text-[var(--text-primary)]">{ms.mockTitle}</td>
                  <td className="px-4 py-2 font-mono font-semibold text-[var(--accent)] tabular-nums">
                    {ms.score} / {ms.maxScore}
                  </td>
                  <td className="px-4 py-2 font-mono text-[var(--text-secondary)] tabular-nums">
                    {fmt(ms.durationSec)}
                  </td>
                  <td className="px-4 py-2 text-right text-[var(--text-muted)] tabular-nums">
                    {new Date(ms.completedAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
