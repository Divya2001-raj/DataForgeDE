import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  Check,
  Copy,
  Download,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
  CheckCircle2,
  AlertCircle,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { ALL_PROBLEMS, PROBLEMS_BY_ID, PROBLEMS_BY_TRACK } from '../data/index';
import { THEME_PRESETS, getThemePreset } from '../data/themes';
import {
  MISTAKE_TAG_OPTIONS,
  MistakeTag,
  PracticeState,
  ProblemStatus,
  SubmissionRecord,
  TrackId,
  UserSettings,
} from '../data/types';
import { AiHealthResponse, checkGeminiHealth } from '../services/aiService';
import {
  OfflineDiagnostics,
  collectOfflineDiagnostics,
  prewarmOfflineCache,
  refreshOfflineServiceWorker,
} from '../utils/offlineDiagnostics';
import { PWAInstallButton } from './OfflineErrorBoundary';
import { DifficultyText } from './shared';
import { AuthSession } from '../lib/authSession';
import { GitHubConfig, GitQueueItem } from '../lib/githubSync';
import { AccountSettingsCard, GitHubSyncSettingsCard } from './AccountAndGitHubUI';
import { DashboardReadinessBanner } from './StreakCalendar90';
import { SectionStreaksState } from '../lib/sectionStreaks';
import { getLastBackupAt, isBackupOverdue } from '../storage/db';

export function RevisionView({
  revisionQueue,
  statuses,
  submissions = [],
  onRetryProblem,
  onRemoveFromQueue,
}: {
  revisionQueue: string[];
  statuses: Record<string, ProblemStatus>;
  submissions?: SubmissionRecord[];
  onRetryProblem: (id: string) => void;
  onRemoveFromQueue: (id: string) => void;
}) {
  const [tagFilter, setTagFilter] = useState<'All' | MistakeTag>('All');

  const tagsByProblem = useMemo(() => {
    const map: Record<string, Set<MistakeTag>> = {};
    for (const sub of submissions) {
      if (!sub.mistakeTags || sub.mistakeTags.length === 0) continue;
      if (!map[sub.problemId]) map[sub.problemId] = new Set();
      for (const t of sub.mistakeTags) map[sub.problemId].add(t);
    }
    return map;
  }, [submissions]);

  const latestComplexityByProblem = useMemo(() => {
    const map: Record<string, SubmissionRecord['complexity']> = {};
    for (const sub of submissions) {
      if (!sub.complexity || map[sub.problemId]) continue;
      map[sub.problemId] = sub.complexity;
    }
    return map;
  }, [submissions]);

  const items = useMemo(() => {
    const all = revisionQueue.map((id) => PROBLEMS_BY_ID[id]).filter(Boolean);
    if (tagFilter === 'All') return all;
    return all.filter((p) => tagsByProblem[p.id]?.has(tagFilter));
  }, [revisionQueue, tagFilter, tagsByProblem]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-[var(--text-primary)]">Revision Queue</h1>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Failed submissions are auto-queued here. Launching Retry hides prior solutions until you pass.
        </p>
      </div>

      {/* Mistake Tag Filter Strip */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-medium text-[var(--text-muted)] mr-1">Mistake Tags:</span>
        <button
          type="button"
          onClick={() => setTagFilter('All')}
          className={`rounded border px-2 py-0.5 text-[11px] cursor-pointer ${
            tagFilter === 'All'
              ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)] font-medium'
              : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          All ({revisionQueue.length})
        </button>
        {MISTAKE_TAG_OPTIONS.map((opt) => {
          const count = revisionQueue.filter((id) => tagsByProblem[id]?.has(opt.id)).length;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTagFilter(opt.id)}
              className={`rounded border px-2 py-0.5 font-mono text-[11px] cursor-pointer ${
                tagFilter === opt.id
                  ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)] font-medium'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {opt.label} ({count})
            </button>
          );
        })}
      </div>

      {items.length === 0 ? (
        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-8 text-center text-xs text-[var(--text-secondary)]">
          {revisionQueue.length === 0
            ? 'Your revision queue is clear. Any failed submission automatically lands here for spaced retry.'
            : `No queued items tagged with "${tagFilter}".`}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)]">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] text-[var(--text-secondary)]">
                <th className="px-4 py-2.5">ID</th>
                <th className="px-4 py-2.5">Title</th>
                <th className="px-4 py-2.5">Track</th>
                <th className="px-4 py-2.5">Tags</th>
                <th className="px-4 py-2.5">Complexity</th>
                <th className="px-4 py-2.5">Difficulty</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((p) => {
                const tags = Array.from(tagsByProblem[p.id] ?? []);
                return (
                  <tr key={p.id} className="border-b border-[var(--border-subtle)]/70 last:border-b-0">
                    <td className="px-4 py-2.5 font-mono text-[var(--text-secondary)]">{p.id}</td>
                    <td className="px-4 py-2.5 font-medium text-[var(--text-primary)]">{p.title}</td>
                    <td className="px-4 py-2.5 text-[var(--text-secondary)]">{p.track}</td>
                    <td className="px-4 py-2.5">
                      {tags.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {tags.map((t) => (
                            <span
                              key={t}
                              className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]"
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[10px] text-[var(--text-muted)]">—</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      {(() => {
                        const cx = latestComplexityByProblem[p.id];
                        if (!cx) return <span className="text-[10px] text-[var(--text-muted)]">—</span>;
                        return (
                          <div className="flex flex-wrap items-center gap-1 text-[10px]">
                            <span
                              className={`rounded px-1.5 py-0.5 font-semibold ${
                                cx.matched
                                  ? 'bg-[var(--status-pass)]/15 text-[var(--status-pass)]'
                                  : cx.matched === false
                                  ? 'bg-[var(--diff-medium)]/15 text-[var(--diff-medium)]'
                                  : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                              }`}
                            >
                              {cx.matched ? 'Match' : cx.matched === false ? 'Review' : 'Saved'}
                            </span>
                            <span className="font-mono text-[var(--text-secondary)]">
                              {[cx.timeComplexity, cx.spaceComplexity].filter(Boolean).join(' / ')}
                            </span>
                          </div>
                        );
                      })()}
                    </td>
                    <td className="px-4 py-2.5">
                      <DifficultyText difficulty={p.difficulty} />
                    </td>
                    <td className="px-4 py-2.5 text-[var(--text-secondary)] capitalize">
                      {statuses[p.id] ?? 'attempted'}
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => onRetryProblem(p.id)}
                        className="rounded bg-[var(--accent)] px-3 py-1 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] cursor-pointer"
                      >
                        Retry (Hide Solution)
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveFromQueue(p.id)}
                        className="rounded border border-[var(--border-subtle)] p-1 text-[var(--text-muted)] hover:text-[var(--status-fail)] cursor-pointer"
                        aria-label={`Remove ${p.id}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function ProgressView({
  statuses,
  submissions,
  activityTimestamps,
  sectionStreaks,
  completedSprintItems = 0,
  onOpenProblem,
}: {
  statuses: Record<string, ProblemStatus>;
  submissions: SubmissionRecord[];
  activityTimestamps: string[];
  sectionStreaks?: SectionStreaksState;
  completedSprintItems?: number;
  onOpenProblem: (id: string) => void;
}) {
  const chartData = useMemo(() => {
    const tracks: TrackId[] = [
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
    return tracks.map((track) => {
      const total = PROBLEMS_BY_TRACK[track].length;
      const solved = PROBLEMS_BY_TRACK[track].filter((p) => statuses[p.id] === 'solved').length;
      return {
        name:
          track === 'Data Engineering'
            ? 'DE'
            : track === 'Data Modelling'
            ? 'Model'
            : track === 'System Design'
            ? 'Design'
            : track === 'Senior DE'
            ? 'SDE'
            : track === 'AI / GenAI'
            ? 'AI'
            : track,
        solved,
        remaining: total - solved,
        total,
      };
    });
  }, [statuses]);

  // 84-day (12-week) activity heatmap
  const heatmapDays = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const ts of activityTimestamps) {
      const day = ts.slice(0, 10);
      counts[day] = (counts[day] ?? 0) + 1;
    }
    const today = new Date();
    const list: { date: string; count: number }[] = [];
    for (let i = 83; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      list.push({ date: iso, count: counts[iso] ?? 0 });
    }
    return list;
  }, [activityTimestamps]);

  const totalSolved = ALL_PROBLEMS.filter((p) => statuses[p.id] === 'solved').length;
  const acceptedSubs = submissions.filter(
    (s) => s.status === 'Accepted' || s.status === 'Validated' || s.status === 'Self-Evaluated'
  ).length;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-semibold text-[var(--text-primary)]">Progress & Activity</h1>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Track mastery across all 8 domains, 12-week submission heatmap, and recent run history.
        </p>
      </div>

      {sectionStreaks && (
        <DashboardReadinessBanner
          sectionStreaks={sectionStreaks}
          completedSprintItems={completedSprintItems}
        />
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4">
          <div className="text-xs text-[var(--text-secondary)]">Solved Problems</div>
          <div className="mt-1 text-2xl font-semibold text-[var(--status-pass)] tabular-nums">
            {totalSolved} / {ALL_PROBLEMS.length}
          </div>
        </div>
        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4">
          <div className="text-xs text-[var(--text-secondary)]">Total Submissions</div>
          <div className="mt-1 text-2xl font-semibold text-[var(--text-primary)] tabular-nums">
            {submissions.length}
          </div>
        </div>
        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4">
          <div className="text-xs text-[var(--text-secondary)]">Pass Rate</div>
          <div className="mt-1 text-2xl font-semibold text-[var(--accent)] tabular-nums">
            {submissions.length ? Math.round((acceptedSubs / submissions.length) * 100) : 0}%
          </div>
        </div>
        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4">
          <div className="text-xs text-[var(--text-secondary)]">Active Days (12w)</div>
          <div className="mt-1 text-2xl font-semibold text-[var(--diff-easy)] tabular-nums">
            {heatmapDays.filter((d) => d.count > 0).length}
          </div>
        </div>
      </div>

      {/* Activity Heatmap */}
      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[var(--text-primary)]">12-Week Activity Heatmap</span>
          <span className="text-[var(--text-muted)]">{activityTimestamps.length} total actions</span>
        </div>
        <div className="flex flex-wrap gap-1">
          {heatmapDays.map((d) => {
            const bg =
              d.count === 0
                ? 'var(--bg-canvas)'
                : d.count === 1
                ? 'rgba(0, 184, 163, 0.35)'
                : d.count <= 3
                ? 'rgba(0, 184, 163, 0.65)'
                : '#2CBB5D';
            return (
              <div
                key={d.date}
                title={`${d.date}: ${d.count} activity event(s)`}
                className="h-4 w-4 rounded-sm border border-[var(--border-subtle)]/50"
                style={{ backgroundColor: bg }}
              />
            );
          })}
        </div>
      </div>

      {/* Track Bar Chart */}
      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-3">
        <h2 className="text-xs font-semibold text-[var(--text-primary)]">Solved vs Remaining by Track</h2>
        <div className="h-[240px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <XAxis dataKey="name" stroke="var(--text-secondary)" fontSize={11} />
              <YAxis stroke="var(--text-secondary)" fontSize={11} />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--bg-sidebar)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: '12px',
                  color: 'var(--text-primary)',
                }}
              />
              <Bar dataKey="solved" stackId="a" fill="var(--status-pass)" name="Solved" />
              <Bar dataKey="remaining" stackId="a" fill="var(--border-subtle)" name="Remaining" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Recent Submissions */}
      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] overflow-x-auto">
        <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)]">
          Recent Submissions
        </div>
        {submissions.length === 0 ? (
          <p className="p-4 text-xs text-[var(--text-secondary)]">No submissions logged yet.</p>
        ) : (
          <table className="w-full border-collapse text-left text-xs">
            <tbody>
              {submissions.slice(0, 20).map((s) => (
                <tr
                  key={s.id}
                  onClick={() => onOpenProblem(s.problemId)}
                  className="border-b border-[var(--border-subtle)]/60 last:border-b-0 hover:bg-[var(--bg-panel-hover)] cursor-pointer"
                >
                  <td className="px-4 py-2 font-mono text-[var(--text-secondary)]">{s.problemId}</td>
                  <td className="px-4 py-2 text-[var(--text-secondary)]">{s.track}</td>
                  <td
                    className={`px-4 py-2 font-medium ${
                      s.status === 'Accepted' || s.status === 'Validated' || s.status === 'Self-Evaluated'
                        ? 'text-[var(--status-pass)]'
                        : 'text-[var(--status-fail)]'
                    }`}
                  >
                    {s.status}
                  </td>
                  <td className="px-4 py-2 text-[var(--text-muted)] truncate max-w-[260px]">{s.summary}</td>
                  <td className="px-4 py-2 text-right font-mono text-[var(--text-muted)] tabular-nums">
                    {new Date(s.createdAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Mistake Tags & Dialect Breakdown */}
      {submissions.length > 0 && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-2">
            <h2 className="text-xs font-semibold text-[var(--text-primary)]">Mistake Tags</h2>
            <div className="flex flex-wrap gap-1.5">
              {(() => {
                const counts = new Map<string, number>();
                for (const s of submissions) {
                  for (const tag of s.mistakeTags ?? []) {
                    counts.set(tag, (counts.get(tag) ?? 0) + 1);
                  }
                }
                const entries = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
                if (entries.length === 0) {
                  return <span className="text-xs text-[var(--text-muted)]">Tag failed runs inside the workspace to track recurring patterns.</span>;
                }
                return entries.map(([tag, cnt]) => (
                  <span
                    key={tag}
                    className="rounded border border-[var(--diff-medium)]/40 bg-[var(--diff-medium)]/10 px-2 py-0.5 font-mono text-[11px] text-[var(--diff-medium)]"
                  >
                    {tag}: {cnt}
                  </span>
                ));
              })()}
            </div>
          </div>
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-2">
            <h2 className="text-xs font-semibold text-[var(--text-primary)]">SQL Dialects &amp; Avg Solve Duration</h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
              {(() => {
                const dCounts = new Map<string, number>();
                const durations: number[] = [];
                for (const s of submissions) {
                  if (s.dialect) dCounts.set(s.dialect, (dCounts.get(s.dialect) ?? 0) + 1);
                  if (typeof s.durationSec === 'number' && s.durationSec > 0) durations.push(s.durationSec);
                }
                const avg = durations.length
                  ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
                  : 0;
                return (
                  <>
                    {Array.from(dCounts.entries()).map(([d, c]) => (
                      <span
                        key={d}
                        className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-primary)]"
                      >
                        {d}: {c}
                      </span>
                    ))}
                    <span className="font-mono text-[11px] text-[var(--accent)]">
                      Avg Duration: {avg > 0 ? `${avg}s` : '—'}
                    </span>
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function SettingsView({
  state,
  authSession,
  githubConfig,
  githubQueue,
  githubSyncing,
  githubLastError,
  githubPrForbidden,
  onSaveAuthSession,
  onSaveGitHubConfig,
  onDisconnectGitHub,
  onSyncGitHubQueue,
  onRetryGitHubDirectPush,
  onUpdateSettings,
  onExportJson,
  onImportJson,
  onResetAll,
}: {
  state: PracticeState;
  authSession: AuthSession;
  githubConfig: GitHubConfig;
  githubQueue: GitQueueItem[];
  githubSyncing: boolean;
  githubLastError: string | null;
  githubPrForbidden: boolean;
  onSaveAuthSession: (next: AuthSession) => void;
  onSaveGitHubConfig: (next: GitHubConfig) => void;
  onDisconnectGitHub: () => void;
  onSyncGitHubQueue: () => void;
  onRetryGitHubDirectPush: () => void;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onExportJson: () => void;
  onImportJson: (raw: string) => void;
  onResetAll: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [health, setHealth] = useState<AiHealthResponse | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [diagnostics, setDiagnostics] = useState<OfflineDiagnostics | null>(null);
  const [refreshingDiag, setRefreshingDiag] = useState(false);
  const [copiedDiag, setCopiedDiag] = useState(false);
  const [diagTextPreview, setDiagTextPreview] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void collectOfflineDiagnostics().then((d) => {
      if (active) setDiagnostics(d);
    });
    return () => {
      active = false;
    };
  }, []);

  async function runHealthCheck() {
    setCheckingHealth(true);
    const res = await checkGeminiHealth();
    setHealth(res);
    setCheckingHealth(false);
  }

  async function handleRefreshOffline() {
    setRefreshingDiag(true);
    const d = await refreshOfflineServiceWorker();
    setDiagnostics(d);
    setRefreshingDiag(false);
  }

  async function handleCopyOfflineDiagnostics() {
    const d = await collectOfflineDiagnostics();
    setDiagnostics(d);
    const payload = JSON.stringify(
      {
        swState: d.swState,
        controllerScriptURL: d.controllerScriptURL,
        cacheKeys: d.cacheKeys,
        lastFailedUrl: d.lastFailedUrl,
        online: d.online,
        registrationScope: d.registrationScope,
        cachedAssetCount: d.cachedAssetCount,
        timestamp: d.timestamp,
      },
      null,
      2
    );
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(payload);
        setCopiedDiag(true);
        setDiagTextPreview(null);
        setMessage('Offline diagnostics copied to clipboard.');
        window.setTimeout(() => setCopiedDiag(false), 1800);
        return;
      }
    } catch {
      // Fallback preview when iframe blocks clipboard API
    }
    setDiagTextPreview(payload);
    setMessage('Diagnostics ready below (select and copy).');
  }

  const [lastBackupAt, setLastBackupAtState] = useState<string | null>(() => getLastBackupAt());
  const backupStatus = isBackupOverdue(lastBackupAt, 7);

  const handleExportBackupClick = () => {
    onExportJson();
    setLastBackupAtState(new Date().toISOString());
    setMessage('Backup exported (.json) including streaks, Morning Reading history, HLD notes, drafts, and complexity answers.');
  };

  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">Settings</h1>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Editor preferences, local backup &amp; restore under DataForge storage keys, and server-side /api/gemini health check.
          </p>
        </div>
        {backupStatus.overdue && (
          <button
            type="button"
            onClick={handleExportBackupClick}
            className="inline-flex items-center gap-1.5 rounded border border-amber-400/50 bg-amber-400/15 px-2.5 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-400/25 cursor-pointer shrink-0"
            title={
              backupStatus.daysSince === null
                ? 'No local backup exported yet'
                : `Last backup was ${backupStatus.daysSince} days ago`
            }
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            Export Backup (.json)
            <span className="font-mono text-[10px] opacity-80">
              {backupStatus.daysSince === null ? '· not backed up' : `· ${backupStatus.daysSince}d ago`}
            </span>
          </button>
        )}
      </div>

      {message && (
        <div className="rounded border border-[var(--accent)] bg-[var(--accent)]/10 px-3 py-2 text-xs text-[var(--text-primary)]">
          {message}
        </div>
      )}

      {/* Account (Optional Google Login) */}
      <AccountSettingsCard session={authSession} onSaveSession={onSaveAuthSession} />

      {/* GitHub Sync (Auto-Commit, Push & Auto-Merge) */}
      <GitHubSyncSettingsCard
        config={githubConfig}
        pendingQueue={githubQueue}
        isSyncing={githubSyncing}
        lastError={githubLastError}
        isPrForbidden={githubPrForbidden}
        onSaveConfig={onSaveGitHubConfig}
        onDisconnect={onDisconnectGitHub}
        onSyncPending={onSyncGitHubQueue}
        onRetryDirectPush={onRetryGitHubDirectPush}
      />

      {/* Appearance & Editor */}
      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-4">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">Appearance &amp; Editor</h2>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[var(--text-primary)]">Theme Preset</span>
            <span className="text-[11px] text-[var(--text-muted)]">
              Saved under <span className="font-mono">practice_theme_v1</span>
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {THEME_PRESETS.map((preset) => {
              const selected = state.settings.themeId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onUpdateSettings({ themeId: preset.id, theme: preset.mode })}
                  className={`flex items-start justify-between gap-2.5 rounded-md border p-2.5 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="mt-0.5 flex overflow-hidden rounded border border-[var(--border-strong)] shrink-0">
                      <span className="h-5 w-3.5" style={{ backgroundColor: preset.swatches.canvas }} />
                      <span className="h-5 w-3.5" style={{ backgroundColor: preset.swatches.panel }} />
                      <span className="h-5 w-3.5" style={{ backgroundColor: preset.swatches.accent }} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)]">
                        <span className="truncate">{preset.name}</span>
                        <span className="rounded border border-[var(--border-subtle)] px-1 py-0 text-[9px] uppercase text-[var(--text-muted)]">
                          {preset.mode}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                        {preset.description}
                      </div>
                    </div>
                  </div>
                  {selected && <Check className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs">
          <div>
            <div className="text-[var(--text-primary)] font-medium">Editor Theme</div>
            <div className="text-[11px] text-[var(--text-secondary)]">
              Keep Monaco high-contrast dark even on light editorial themes.
            </div>
          </div>
          <div className="flex gap-1.5">
            {([
              { id: 'vs-dark', label: 'Dark (VS Code)' },
              { id: 'match', label: `Match Page (${getThemePreset(state.settings.themeId).mode})` },
            ] as const).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateSettings({ editorTheme: opt.id })}
                className={`rounded border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  state.settings.editorTheme === opt.id
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-ink)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between text-xs">
          <span className="text-[var(--text-secondary)]">Editor Font Size ({state.settings.fontSize}px)</span>
          <input
            type="range"
            min={11}
            max={20}
            value={state.settings.fontSize}
            onChange={(e) => onUpdateSettings({ fontSize: Number(e.target.value) })}
            className="w-40 accent-[var(--accent)]"
          />
        </div>

        <div className="flex items-center justify-between text-xs">
          <span className="text-[var(--text-secondary)]">Tab Size</span>
          <div className="flex gap-1.5">
            {([2, 4] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => onUpdateSettings({ tabSize: sz })}
                className={`rounded border px-3 py-1 font-mono cursor-pointer ${
                  state.settings.tabSize === sz
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                }`}
              >
                {sz} spaces
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-center justify-between text-xs cursor-pointer">
          <span className="text-[var(--text-secondary)]">Editor Word Wrap</span>
          <input
            type="checkbox"
            checked={state.settings.wordWrap}
            onChange={(e) => onUpdateSettings({ wordWrap: e.target.checked })}
            className="accent-[var(--accent)]"
          />
        </label>
      </div>

      {/* /api/gemini Health Check */}
      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">AI Proxy Health (/api/gemini)</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Reads GEMINI_API_KEY strictly on the server. Offline fallbacks remain active when unconfigured.
            </p>
          </div>
          <button
            type="button"
            disabled={checkingHealth}
            onClick={() => void runHealthCheck()}
            className="inline-flex items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checkingHealth ? 'animate-spin' : ''}`} />
            Check Health
          </button>
        </div>

        {health && (
          <div className="flex items-center gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs">
            {health.ok && health.configured ? (
              <CheckCircle2 className="h-4 w-4 text-[var(--status-pass)]" />
            ) : (
              <AlertCircle className="h-4 w-4 text-[var(--diff-medium)]" />
            )}
            <span className="text-[var(--text-primary)]">
              Endpoint: {health.ok ? 'Reachable' : 'Unreachable'} · Key:{' '}
              {health.configured ? 'Configured' : 'Not set (offline fallback active)'} · Model: {health.model}
            </span>
          </div>
        )}
      </div>

      {/* Offline Mode & Diagnostics */}
      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Offline Mode &amp; Diagnostics</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Service worker precaches the app shell, local Monaco editor, and sql-wasm.wasm for offline practice.
            </p>
          </div>
          <PWAInstallButton />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs font-mono">
          <div className="flex items-center gap-1.5">
            {diagnostics?.online !== false ? (
              <Wifi className="h-3.5 w-3.5 text-[var(--status-pass)] shrink-0" />
            ) : (
              <WifiOff className="h-3.5 w-3.5 text-[var(--diff-medium)] shrink-0" />
            )}
            <span className="text-[var(--text-secondary)]">network:</span>
            <span className="text-[var(--text-primary)]">{diagnostics?.online === false ? 'offline' : 'online'}</span>
          </div>
          <div className="truncate">
            <span className="text-[var(--text-secondary)]">swState: </span>
            <span className="text-[var(--text-primary)]">{diagnostics?.swState ?? 'checking...'}</span>
          </div>
          <div className="sm:col-span-2 truncate">
            <span className="text-[var(--text-secondary)]">controllerScriptURL: </span>
            <span className="text-[var(--text-primary)]">{diagnostics?.controllerScriptURL ?? 'checking...'}</span>
          </div>
          <div className="sm:col-span-2 truncate">
            <span className="text-[var(--text-secondary)]">cacheKeys: </span>
            <span className="text-[var(--text-primary)]">
              {diagnostics?.cacheKeys?.length
                ? `${diagnostics.cacheKeys.join(', ')} (${diagnostics.cachedAssetCount} entries)`
                : 'none'}
            </span>
          </div>
          <div className="sm:col-span-2 truncate">
            <span className="text-[var(--text-secondary)]">lastFailedUrl: </span>
            <span
              className={
                diagnostics?.lastFailedUrl && diagnostics.lastFailedUrl !== 'none'
                  ? 'text-[var(--diff-medium)]'
                  : 'text-[var(--text-primary)]'
              }
            >
              {diagnostics?.lastFailedUrl ?? 'none'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleCopyOfflineDiagnostics()}
            className="inline-flex items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
          >
            {copiedDiag ? <Check className="h-3.5 w-3.5 text-[var(--status-pass)]" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedDiag ? 'Copied Diagnostics' : 'Copy Offline Diagnostics'}
          </button>
          <button
            type="button"
            disabled={refreshingDiag}
            onClick={() => void handleRefreshOffline()}
            className="inline-flex items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshingDiag ? 'animate-spin' : ''}`} />
            Refresh SW Status
          </button>
          <button
            type="button"
            onClick={() => {
              void prewarmOfflineCache().then(async (res) => {
                setMessage(res.message);
                setDiagnostics(await collectOfflineDiagnostics());
              });
            }}
            className="inline-flex items-center gap-1.5 rounded border border-[var(--accent)]/60 bg-[var(--accent)]/10 px-3 py-1.5 text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent)]/20 cursor-pointer"
          >
            Prewarm Offline Cache
          </button>
        </div>

        {diagTextPreview && (
          <textarea
            readOnly
            rows={8}
            value={diagTextPreview}
            onFocus={(e) => e.currentTarget.select()}
            className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-editor)] p-2.5 font-mono text-[11px] text-[var(--text-primary)]"
          />
        )}
      </div>

      {/* Backup & Reset */}
      <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Data &amp; Backup (IndexedDB + localStorage)
            </h2>
            <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
              Includes code drafts, submissions, complexity answers, notes, streaks, Morning Reading history, and HLD checklists. GitHub tokens are excluded.
            </p>
          </div>
          {backupStatus.overdue ? (
            <span className="inline-flex items-center gap-1 rounded border border-amber-400/50 bg-amber-400/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300 shrink-0">
              <AlertCircle className="h-3 w-3" />
              {backupStatus.daysSince === null
                ? 'Backup recommended'
                : `Last backup ${backupStatus.daysSince}d ago`}
            </span>
          ) : (
            <span className="font-mono text-[10px] text-[var(--text-muted)] shrink-0">
              Last exported: {new Date(lastBackupAt!).toLocaleDateString()}
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportBackupClick}
            className="inline-flex items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" /> Export Backup (.json)
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" /> Import Backup (.json)
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => {
                try {
                  onImportJson(String(reader.result));
                  setMessage('Practice backup imported successfully.');
                } catch (err) {
                  setMessage(err instanceof Error ? err.message : 'Failed to import backup JSON.');
                }
              };
              reader.readAsText(file);
              e.target.value = '';
            }}
          />

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 rounded border border-[var(--status-fail)]/60 px-3 py-1.5 text-xs font-medium text-[var(--status-fail)] hover:bg-[var(--status-fail)]/10 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset All Progress
            </button>
          ) : (
            <div className="inline-flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetAll();
                  setConfirmReset(false);
                  setMessage('All Practice progress has been reset.');
                }}
                className="rounded bg-[var(--status-fail)] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
