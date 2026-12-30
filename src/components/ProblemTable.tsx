import React, { useMemo, useState } from 'react';
import { ArrowUpDown, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import {
  Difficulty,
  Problem,
  ProblemStatus,
  SourceTag,
  TrackId,
} from '../data/types';
import { TARGET_COMPANIES, PREPARE_SH_SECTIONS } from '../data/index';
import { SPRINT_DAY_BY_PROBLEM_ID } from '../data/sprint30';
import { CompanyLogoRow } from './CompanyLogo';
import { BookmarkButton, DifficultyText, StatusIcon } from './shared';

const TRACK_OPTIONS: ('All' | TrackId)[] = [
  'All',
  'SQL',
  'Python',
  'DSA',
  'PySpark',
  'Data Modelling',
  'System Design',
  'Data Engineering',
  'Senior DE',
  'AI / GenAI',
];

function computeAcceptancePct(p: Problem): number {
  let hash = 0;
  for (let i = 0; i < p.id.length; i++) {
    hash = (hash * 31 + p.id.charCodeAt(i)) % 1000;
  }
  const base = p.difficulty === 'Easy' ? 62 : p.difficulty === 'Medium' ? 44 : 28;
  const variance = (hash % 210) / 10; // 0.0 - 20.9
  return Math.round((base + variance) * 10) / 10;
}

type SourceFilterValue = 'All' | SourceTag | 'prepare.sh';
type SectionFilterValue = (typeof PREPARE_SH_SECTIONS)[number];

const SOURCE_OPTIONS: SourceFilterValue[] = [
  'All',
  'prepare.sh',
  'Candidate-Reported',
  'Common Pattern',
  'AI-Generated Practice',
];

type ReadinessFilterValue = 'All' | 'Unseen in 30d Sprint' | 'Dialect-Ready' | 'Needs Revision';

const READINESS_OPTIONS: ReadinessFilterValue[] = [
  'All',
  'Unseen in 30d Sprint',
  'Dialect-Ready',
  'Needs Revision',
];

export function ProblemTable({
  problems,
  statuses,
  bookmarks,
  revisionQueue = [],
  onOpenProblem,
  onToggleBookmark,
  fixedTrack,
  fixedCompany,
  showSourceTag = false,
  pageSize = 20,
}: {
  problems: Problem[];
  statuses: Record<string, ProblemStatus>;
  bookmarks: string[];
  revisionQueue?: string[];
  onOpenProblem: (id: string) => void;
  onToggleBookmark: (id: string) => void;
  fixedTrack?: TrackId;
  fixedCompany?: string;
  showSourceTag?: boolean;
  pageSize?: number;
}) {
  const [search, setSearch] = useState('');
  const [trackFilter, setTrackFilter] = useState<'All' | TrackId>(fixedTrack ?? 'All');
  const [diffFilter, setDiffFilter] = useState<'All' | Difficulty>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | ProblemStatus>('All');
  const [readinessFilter, setReadinessFilter] = useState<ReadinessFilterValue>('All');
  const [companyFilter, setCompanyFilter] = useState<string>(fixedCompany ?? 'All');
  const [sourceFilter, setSourceFilter] = useState<SourceFilterValue>('All');
  const [sectionFilter, setSectionFilter] = useState<SectionFilterValue>('All');
  const [sortBy, setSortBy] = useState<'id' | 'title' | 'difficulty' | 'acceptance'>('id');
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(1);

  const companyOptions = useMemo(() => {
    const set = new Set<string>(TARGET_COMPANIES);
    for (const p of problems) {
      for (const c of p.companies) {
        if (c) set.add(c);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [problems]);

  const bookmarkSet = useMemo(() => new Set(bookmarks), [bookmarks]);
  const diffRank: Record<Difficulty, number> = { Easy: 1, Medium: 2, Hard: 3 };

  const revisionSet = useMemo(() => new Set(revisionQueue), [revisionQueue]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = problems.filter((p) => {
      const effectiveTrack = fixedTrack ?? trackFilter;
      if (effectiveTrack !== 'All' && p.track !== effectiveTrack) return false;
      if (diffFilter !== 'All' && p.difficulty !== diffFilter) return false;
      const st = statuses[p.id] ?? 'unattempted';
      if (statusFilter !== 'All' && st !== statusFilter) return false;
      if (readinessFilter === 'Unseen in 30d Sprint') {
        if (!SPRINT_DAY_BY_PROBLEM_ID[p.id] || st !== 'unattempted') return false;
      } else if (readinessFilter === 'Dialect-Ready') {
        if (!p.dialects) return false;
      } else if (readinessFilter === 'Needs Revision') {
        if (!revisionSet.has(p.id)) return false;
      }
      const effectiveCompany = fixedCompany ?? companyFilter;
      if (effectiveCompany !== 'All' && !p.companies.includes(effectiveCompany)) return false;
      if (sourceFilter === 'prepare.sh') {
        if (p.origin !== 'prepare.sh') return false;
      } else if (sourceFilter !== 'All' && p.sourceTag !== sourceFilter) {
        return false;
      }
      if (sectionFilter !== 'All' && p.prepareSection !== sectionFilter) return false;
      if (
        q &&
        !`${p.id} ${p.title} ${p.topic} ${p.track} ${p.prepareSection ?? ''} ${p.origin ?? ''} ${(p.tags ?? []).join(' ')} ${p.companies.join(' ')}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'id') cmp = a.id.localeCompare(b.id, undefined, { numeric: true });
      else if (sortBy === 'title') cmp = a.title.localeCompare(b.title);
      else if (sortBy === 'acceptance') cmp = computeAcceptancePct(a) - computeAcceptancePct(b);
      else cmp = diffRank[a.difficulty] - diffRank[b.difficulty];
      return sortAsc ? cmp : -cmp;
    });
  }, [
    problems,
    search,
    trackFilter,
    fixedTrack,
    diffFilter,
    statusFilter,
    readinessFilter,
    revisionSet,
    companyFilter,
    fixedCompany,
    sourceFilter,
    sectionFilter,
    sortBy,
    sortAsc,
    statuses,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  function toggleSort(col: 'id' | 'title' | 'difficulty' | 'acceptance') {
    if (sortBy === col) setSortAsc(!sortAsc);
    else {
      setSortBy(col);
      setSortAsc(true);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Filter Controls */}
      <div className="flex flex-wrap items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search ID, title, topic, or company..."
            className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        {!fixedTrack && (
          <select
            value={trackFilter}
            onChange={(e) => {
              setTrackFilter(e.target.value as 'All' | TrackId);
              setPage(1);
            }}
            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
          >
            {TRACK_OPTIONS.map((t) => (
              <option key={t} value={t}>
                Track: {t}
              </option>
            ))}
          </select>
        )}

        <select
          value={diffFilter}
          onChange={(e) => {
            setDiffFilter(e.target.value as 'All' | Difficulty);
            setPage(1);
          }}
          className="rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
        >
          <option value="All">Difficulty: All</option>
          <option value="Easy">Easy</option>
          <option value="Medium">Medium</option>
          <option value="Hard">Hard</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as 'All' | ProblemStatus);
            setPage(1);
          }}
          className="rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
        >
          <option value="All">Status: All</option>
          <option value="unattempted">Unattempted</option>
          <option value="attempted">Attempted</option>
          <option value="solved">Solved</option>
        </select>

        <select
          value={readinessFilter}
          onChange={(e) => {
            setReadinessFilter(e.target.value as ReadinessFilterValue);
            setPage(1);
          }}
          className="rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
        >
          {READINESS_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              Sprint: {opt}
            </option>
          ))}
        </select>

        {!fixedCompany && (
          <select
            value={companyFilter}
            onChange={(e) => {
              setCompanyFilter(e.target.value);
              setPage(1);
            }}
            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] max-w-[180px]"
          >
            <option value="All">Company: All</option>
            {companyOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        )}

        {showSourceTag && (
          <select
            value={sourceFilter}
            onChange={(e) => {
              setSourceFilter(e.target.value as SourceFilterValue);
              setPage(1);
            }}
            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
          >
            {SOURCE_OPTIONS.map((s) => (
              <option key={s} value={s}>
                Source: {s}
              </option>
            ))}
          </select>
        )}
      </div>

      {showSourceTag && (
        <div className="flex flex-wrap items-center gap-1.5 px-0.5">
          <span className="text-[11px] font-medium text-[var(--text-muted)] mr-1">Section:</span>
          {PREPARE_SH_SECTIONS.map((sec) => {
            const active = sectionFilter === sec;
            return (
              <button
                key={sec}
                type="button"
                onClick={() => {
                  setSectionFilter(sec);
                  setPage(1);
                }}
                className={`rounded border px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {sec}
              </button>
            );
          })}
        </div>
      )}

      {/* Dense Grid Table */}
      <div className="overflow-x-auto rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)]">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] text-[var(--text-secondary)]">
              <th className="w-10 px-3 py-2.5 font-medium">St</th>
              <th className="px-3 py-2.5 font-medium">
                <button
                  type="button"
                  onClick={() => toggleSort('id')}
                  className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] cursor-pointer"
                >
                  ID <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-3 py-2.5 font-medium">
                <button
                  type="button"
                  onClick={() => toggleSort('title')}
                  className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] cursor-pointer"
                >
                  Title <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              {!fixedTrack && <th className="px-3 py-2.5 font-medium">Track</th>}
              <th className="px-3 py-2.5 font-medium">Topic</th>
              {showSourceTag && <th className="px-3 py-2.5 font-medium">Source</th>}
              <th className="px-3 py-2.5 font-medium">
                <button
                  type="button"
                  onClick={() => toggleSort('difficulty')}
                  className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] cursor-pointer"
                >
                  Difficulty <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-3 py-2.5 font-medium">
                <button
                  type="button"
                  onClick={() => toggleSort('acceptance')}
                  className="inline-flex items-center gap-1 hover:text-[var(--text-primary)] cursor-pointer"
                >
                  Acceptance <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="w-12 px-3 py-2.5 text-right font-medium">Save</th>
            </tr>
          </thead>
          <tbody>
            {pageItems.length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-[var(--text-secondary)]">
                  No problems match your current filters.
                </td>
              </tr>
            )}
            {pageItems.map((p) => {
              const st = statuses[p.id] ?? 'unattempted';
              return (
                <tr
                  key={p.id}
                  onClick={() => onOpenProblem(p.id)}
                  className="border-b border-[var(--border-subtle)]/70 last:border-b-0 hover:bg-[var(--bg-panel-hover)] transition-colors cursor-pointer"
                >
                  <td className="px-3 py-2.5">
                    <StatusIcon status={st} />
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[var(--text-secondary)] whitespace-nowrap tabular-nums">
                    {p.id}
                  </td>
                  <td className="px-3 py-2.5 font-medium text-[var(--text-primary)] max-w-[360px]">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span className="truncate">{p.title}</span>
                      {SPRINT_DAY_BY_PROBLEM_ID[p.id] && (
                        <span className="shrink-0 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1 py-0 font-mono text-[10px] text-[var(--text-secondary)]">
                          D{SPRINT_DAY_BY_PROBLEM_ID[p.id]}
                        </span>
                      )}
                      {p.tags?.includes('de-design') && (
                        <span className="shrink-0 rounded border border-[var(--diff-easy)]/40 bg-[var(--diff-easy)]/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--diff-easy)]">
                          de-design
                        </span>
                      )}
                      {p.executionFlag && (
                        <span className="shrink-0 rounded border border-[var(--diff-medium)]/40 bg-[var(--diff-medium)]/10 px-1.5 py-0.5 text-[10px] font-medium text-[var(--diff-medium)]">
                          {p.executionFlag}
                        </span>
                      )}
                      {p.companies.length > 0 && (
                        <span className="shrink-0">
                          <CompanyLogoRow companies={p.companies} max={2} size={13} />
                        </span>
                      )}
                    </div>
                  </td>
                  {!fixedTrack && (
                    <td className="px-3 py-2.5 text-[var(--text-secondary)] whitespace-nowrap">
                      {p.track}
                    </td>
                  )}
                  <td className="px-3 py-2.5 text-[var(--text-secondary)] whitespace-nowrap">
                    {p.topic}
                  </td>
                  {showSourceTag && (
                    <td className="px-3 py-2.5 text-[var(--text-secondary)] whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <span>{p.sourceTag}</span>
                        {p.origin === 'prepare.sh' && (
                          <span className="rounded border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--accent)]">
                            prepare.sh
                          </span>
                        )}
                      </div>
                    </td>
                  )}
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <DifficultyText difficulty={p.difficulty} />
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[var(--text-secondary)] whitespace-nowrap tabular-nums">
                    {computeAcceptancePct(p).toFixed(1)}%
                  </td>
                  <td
                    className="px-3 py-2.5 text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <BookmarkButton
                      active={bookmarkSet.has(p.id)}
                      onToggle={(e) => {
                        e.stopPropagation();
                        onToggleBookmark(p.id);
                      }}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
        <span className="tabular-nums">
          Showing {filtered.length === 0 ? 0 : (safePage - 1) * pageSize + 1}–
          {Math.min(safePage * pageSize, filtered.length)} of {filtered.length}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage(safePage - 1)}
            className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 hover:bg-[var(--bg-panel-hover)] disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" /> Prev
          </button>
          <span className="px-2 tabular-nums">
            Page {safePage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage(safePage + 1)}
            className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 hover:bg-[var(--bg-panel-hover)] disabled:opacity-40 cursor-pointer"
          >
            Next <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
