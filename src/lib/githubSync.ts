import { openDB, IDBPDatabase } from 'idb';
import { SqlDialect, TrackId } from '../data/types';

export const GITHUB_CONFIG_STORAGE_KEY = 'dataforge_github_config_v1';
export const GITHUB_QUEUE_IDB_KEY = 'dataforge_git_queue_v1';
const GITHUB_QUEUE_DB_NAME = 'dataforge_git_queue_db_v1';
const GITHUB_QUEUE_STORE_NAME = 'queue_kv';
const GITHUB_API_BASE = 'https://api.github.com';
const GITHUB_API_VERSION = '2026-03-10';

export type GitHubCommitMode = 'branch-pr' | 'direct';

export interface GitHubConfig {
  repo: string; // owner/repo
  branch: string; // default 'main'
  commitMode: GitHubCommitMode;
  token: string;
  lastSyncedAt?: string;
}

export interface GitQueueItem {
  id: string;
  problemId: string;
  problemTitle: string;
  track: TrackId;
  day: number;
  dialect?: SqlDialect;
  code: string;
  status: 'Accepted' | 'Validated' | 'Self-Evaluated';
  solvedCount: number;
  totalProblems: number;
  streakDays: number;
  createdAt: string;
  attempts: number;
  lastError?: string;
  isPrForbidden?: boolean;
}

export class GitHubSyncError extends Error {
  status: number;
  isTokenError: boolean;
  isPrForbidden: boolean;

  constructor(
    message: string,
    options: { status?: number; isTokenError?: boolean; isPrForbidden?: boolean } = {}
  ) {
    super(message);
    this.name = 'GitHubSyncError';
    this.status = options.status ?? 0;
    this.isTokenError = Boolean(options.isTokenError);
    this.isPrForbidden = Boolean(options.isPrForbidden);
  }
}

export function createDefaultGitHubConfig(): GitHubConfig {
  return {
    repo: 'Divya2001-raj/data-engineering-practice',
    branch: 'main',
    commitMode: 'branch-pr',
    token: '',
  };
}

export function loadGitHubConfig(): GitHubConfig {
  const defaults = createDefaultGitHubConfig();
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(GITHUB_CONFIG_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<GitHubConfig>;
    return {
      repo:
        typeof parsed.repo === 'string' && parsed.repo.trim()
          ? parsed.repo.trim()
          : defaults.repo,
      branch:
        typeof parsed.branch === 'string' && parsed.branch.trim()
          ? parsed.branch.trim()
          : defaults.branch,
      commitMode: parsed.commitMode === 'direct' ? 'direct' : 'branch-pr',
      token: typeof parsed.token === 'string' ? parsed.token.trim() : '',
      lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : undefined,
    };
  } catch {
    return defaults;
  }
}

export function saveGitHubConfig(config: GitHubConfig): GitHubConfig {
  const clean: GitHubConfig = {
    repo: config.repo.trim() || 'Divya2001-raj/data-engineering-practice',
    branch: config.branch.trim() || 'main',
    commitMode: config.commitMode === 'direct' ? 'direct' : 'branch-pr',
    token: config.token.trim(),
    lastSyncedAt: config.lastSyncedAt,
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(GITHUB_CONFIG_STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // Ignore quota errors
    }
  }
  return clean;
}

export function disconnectGitHubConfig(): GitHubConfig {
  const defaults = createDefaultGitHubConfig();
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(GITHUB_CONFIG_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
  return defaults;
}

function parseRepoSlug(repo: string): { owner: string; name: string } {
  const clean = repo.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '');
  const [owner, name] = clean.split('/').map((s) => s.trim());
  if (!owner || !name) {
    throw new GitHubSyncError('Repository must be in "owner/repo" format.');
  }
  return { owner, name };
}

function encodeBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function githubHeaders(token: string): HeadersInit {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': GITHUB_API_VERSION,
    'Content-Type': 'application/json',
  };
  if (token.trim()) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }
  return headers;
}

async function githubFetch<T>(
  path: string,
  token: string,
  init: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${GITHUB_API_BASE}${path}`, {
    ...init,
    headers: {
      ...githubHeaders(token),
      ...(init.headers as Record<string, string> | undefined),
    },
  });

  if (res.status === 401) {
    throw new GitHubSyncError(
      'GitHub token is invalid or expired (401). Check your fine-grained PAT.',
      { status: 401, isTokenError: true }
    );
  }

  if (!res.ok) {
    let detail = `GitHub API error (${res.status})`;
    try {
      const data = (await res.json()) as { message?: string };
      if (data?.message) detail = `${data.message} (${res.status})`;
    } catch {
      // Keep default detail
    }
    throw new GitHubSyncError(detail, { status: res.status });
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

// IndexedDB queue storage (`dataforge_git_queue_v1`) with localStorage fallback
let queueDbPromise: Promise<IDBPDatabase> | null = null;

function getQueueDb(): Promise<IDBPDatabase> {
  if (!queueDbPromise) {
    queueDbPromise = openDB(GITHUB_QUEUE_DB_NAME, 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(GITHUB_QUEUE_STORE_NAME)) {
          db.createObjectStore(GITHUB_QUEUE_STORE_NAME);
        }
      },
    });
  }
  return queueDbPromise;
}

export async function loadGitQueue(): Promise<GitQueueItem[]> {
  try {
    const db = await getQueueDb();
    const stored = (await db.get(GITHUB_QUEUE_STORE_NAME, GITHUB_QUEUE_IDB_KEY)) as
      | GitQueueItem[]
      | undefined;
    if (Array.isArray(stored)) return stored;
  } catch {
    // Fall back to localStorage
  }
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(GITHUB_QUEUE_IDB_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as GitQueueItem[];
      }
    } catch {
      // Ignore
    }
  }
  return [];
}

export async function saveGitQueue(items: GitQueueItem[]): Promise<void> {
  const trimmed = items.slice(-200);
  try {
    const db = await getQueueDb();
    await db.put(GITHUB_QUEUE_STORE_NAME, trimmed, GITHUB_QUEUE_IDB_KEY);
  } catch {
    // Fall back to localStorage
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(GITHUB_QUEUE_IDB_KEY, JSON.stringify(trimmed));
    } catch {
      // Ignore
    }
  }
}

export async function enqueueGitCommit(item: Omit<GitQueueItem, 'id' | 'createdAt' | 'attempts'>): Promise<GitQueueItem[]> {
  const current = await loadGitQueue();
  // Deduplicate identical problemId+dialect keeping latest submission code
  const keyOf = (x: { problemId: string; dialect?: SqlDialect }) =>
    `${x.problemId}::${x.dialect ?? 'default'}`;
  const filtered = current.filter((x) => keyOf(x) !== keyOf(item));
  const next: GitQueueItem = {
    ...item,
    id: `git-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    createdAt: new Date().toISOString(),
    attempts: 0,
  };
  const updated = [...filtered, next];
  await saveGitQueue(updated);
  return updated;
}

export async function testGitHubConnection(
  config: GitHubConfig
): Promise<{ ok: boolean; message: string; isTokenError?: boolean }> {
  try {
    if (!config.token.trim()) {
      return {
        ok: false,
        message: 'Enter a fine-grained GitHub PAT with Contents & Pull requests Read/Write access.',
        isTokenError: true,
      };
    }
    const { owner, name } = parseRepoSlug(config.repo);
    const repoData = await githubFetch<{
      full_name: string;
      default_branch: string;
      private: boolean;
      permissions?: { push?: boolean; pull?: boolean };
    }>(`/repos/${owner}/${name}`, config.token);

    if (repoData.permissions && repoData.permissions.push === false) {
      return {
        ok: false,
        message: `Connected to ${repoData.full_name}, but this token lacks Contents: Read & write permission.`,
        isTokenError: true,
      };
    }
    return {
      ok: true,
      message: `Connected to ${repoData.full_name} (default branch: ${repoData.default_branch}${repoData.private ? ', private' : ''}).`,
    };
  } catch (err) {
    const isTokenError = err instanceof GitHubSyncError ? err.isTokenError : false;
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Unable to reach GitHub API.',
      isTokenError,
    };
  }
}

export async function getExistingFileSha(
  config: GitHubConfig,
  filePath: string,
  ref: string
): Promise<string | null> {
  const { owner, name } = parseRepoSlug(config.repo);
  const encodedPath = filePath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  try {
    const data = await githubFetch<{ sha?: string }>(
      `/repos/${owner}/${name}/contents/${encodedPath}?ref=${encodeURIComponent(ref)}`,
      config.token
    );
    return data?.sha ?? null;
  } catch (err) {
    if (err instanceof GitHubSyncError && err.status === 404) {
      return null;
    }
    throw err;
  }
}

async function putFileContent(
  config: GitHubConfig,
  filePath: string,
  content: string,
  message: string,
  branch: string
): Promise<void> {
  const { owner, name } = parseRepoSlug(config.repo);
  const encodedPath = filePath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  const sha = await getExistingFileSha(config, filePath, branch);
  await githubFetch(`/repos/${owner}/${name}/contents/${encodedPath}`, config.token, {
    method: 'PUT',
    body: JSON.stringify({
      message,
      content: encodeBase64Utf8(content),
      branch,
      ...(sha ? { sha } : {}),
    }),
  });
}

async function getBranchSha(config: GitHubConfig, branch: string): Promise<string> {
  const { owner, name } = parseRepoSlug(config.repo);
  const ref = await githubFetch<{ object: { sha: string } }>(
    `/repos/${owner}/${name}/git/ref/heads/${encodeURIComponent(branch)}`,
    config.token
  );
  return ref.object.sha;
}

async function ensureBranch(
  config: GitHubConfig,
  targetBranch: string,
  baseBranch: string
): Promise<void> {
  const { owner, name } = parseRepoSlug(config.repo);
  try {
    await getBranchSha(config, targetBranch);
    return;
  } catch (err) {
    if (!(err instanceof GitHubSyncError) || err.status !== 404) {
      throw err;
    }
  }
  const baseSha = await getBranchSha(config, baseBranch);
  await githubFetch(`/repos/${owner}/${name}/git/refs`, config.token, {
    method: 'POST',
    body: JSON.stringify({
      ref: `refs/heads/${targetBranch}`,
      sha: baseSha,
    }),
  });
}

async function openAndAutoMergePr(
  config: GitHubConfig,
  headBranch: string,
  baseBranch: string,
  title: string,
  body: string
): Promise<number> {
  const { owner, name } = parseRepoSlug(config.repo);
  let prNumber: number;

  try {
    const created = await githubFetch<{ number: number }>(
      `/repos/${owner}/${name}/pulls`,
      config.token,
      {
        method: 'POST',
        body: JSON.stringify({
          title,
          head: headBranch,
          base: baseBranch,
          body,
        }),
      }
    );
    prNumber = created.number;
  } catch (err) {
    if (err instanceof GitHubSyncError && err.status === 403) {
      throw new GitHubSyncError(
        'Pull Request creation returned 403 Forbidden. Check that your PAT has "Pull requests: Read & write" — or retry using Direct push to branch.',
        { status: 403, isPrForbidden: true }
      );
    }
    if (err instanceof GitHubSyncError && err.status === 422) {
      // PR may already exist for headBranch -> find open PR and merge it
      const existing = await githubFetch<{ number: number }[]>(
        `/repos/${owner}/${name}/pulls?state=open&head=${encodeURIComponent(`${owner}:${headBranch}`)}&base=${encodeURIComponent(baseBranch)}`,
        config.token
      );
      if (existing.length > 0) {
        prNumber = existing[0].number;
      } else {
        throw err;
      }
    } else {
      throw err;
    }
  }

  await githubFetch(`/repos/${owner}/${name}/pulls/${prNumber}/merge`, config.token, {
    method: 'PUT',
    body: JSON.stringify({
      commit_title: title,
      merge_method: 'squash',
    }),
  });

  return prNumber;
}

export function buildSolutionFilePath(item: GitQueueItem): string {
  const dayStr = String(Math.max(1, item.day)).padStart(2, '0');
  const trackSlug = item.track.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const safeId = item.problemId.replace(/[^a-zA-Z0-9_-]+/g, '-');
  let ext = 'md';
  if (item.track === 'SQL' || item.dialect) ext = 'sql';
  else if (item.track === 'Python' || item.track === 'DSA' || item.track === 'PySpark') ext = 'py';
  const dialectSuffix = item.dialect ? `.${item.dialect}` : '';
  return `solutions/day-${dayStr}/${trackSlug}/${safeId}${dialectSuffix}.${ext}`;
}

function buildSolutionFileContent(item: GitQueueItem): string {
  const isSql = item.track === 'SQL' || Boolean(item.dialect);
  const isPy = item.track === 'Python' || item.track === 'DSA' || item.track === 'PySpark';
  const headerLines = [
    `Problem: ${item.problemId} — ${item.problemTitle}`,
    `Track: ${item.track}${item.dialect ? ` (${item.dialect})` : ''}`,
    `Sprint Day: Day ${item.day}`,
    `Status: ${item.status}`,
    `Synced At: ${item.createdAt}`,
  ];
  const header = isSql
    ? headerLines.map((l) => `-- ${l}`).join('\n')
    : isPy
    ? headerLines.map((l) => `# ${l}`).join('\n')
    : headerLines.map((l) => `> ${l}`).join('\n');

  return `${header}\n\n${item.code.trim()}\n`;
}

export function buildReadmeContent(item: GitQueueItem, repo: string): string {
  const pct = item.totalProblems > 0 ? Math.round((item.solvedCount / item.totalProblems) * 100) : 0;
  return `# Data Engineering Practice

Automated solutions log synced from **Practice** to \`${repo}\`.

## Progress Snapshot

| Metric | Value |
| --- | --- |
| Solved Problems | **${item.solvedCount} / ${item.totalProblems}** (${pct}%) |
| Current Streak | **${item.streakDays} day${item.streakDays === 1 ? '' : 's'}** |
| Latest Solved | \`${item.problemId}\` — ${item.problemTitle} |
| Track | ${item.track}${item.dialect ? ` (${item.dialect})` : ''} |
| Active Sprint Day | Day ${item.day} |
| Last Synced | ${new Date(item.createdAt).toISOString()} |

Solutions are organized under \`solutions/day-XX/<track>/<problemId>\`.
`;
}

export async function syncQueueItem(
  config: GitHubConfig,
  item: GitQueueItem
): Promise<{ commitBranch: string; prNumber?: number }> {
  if (!config.token.trim()) {
    throw new GitHubSyncError('GitHub token is missing.', { isTokenError: true });
  }
  const baseBranch = config.branch.trim() || 'main';
  const dayStr = String(Math.max(1, item.day)).padStart(2, '0');
  const solutionPath = buildSolutionFilePath(item);
  const solutionBody = buildSolutionFileContent(item);
  const readmeBody = buildReadmeContent(item, config.repo);
  const commitMsg = `solve(${item.problemId}): ${item.problemTitle} [Day ${dayStr}]`;

  if (config.commitMode === 'branch-pr') {
    const prBranch = `practice/day-${dayStr}`;
    await ensureBranch(config, prBranch, baseBranch);
    await putFileContent(config, solutionPath, solutionBody, commitMsg, prBranch);
    await putFileContent(
      config,
      'README.md',
      readmeBody,
      `docs: update README progress (${item.solvedCount} solved, ${item.streakDays}d streak)`,
      prBranch
    );
    const prNumber = await openAndAutoMergePr(
      config,
      prBranch,
      baseBranch,
      commitMsg,
      `Automated submission for **${item.problemId}: ${item.problemTitle}** (${item.track}).\n\n- Solved: ${item.solvedCount}/${item.totalProblems}\n- Streak: ${item.streakDays} day(s)`
    );
    return { commitBranch: prBranch, prNumber };
  }

  // Direct push to branch
  await putFileContent(config, solutionPath, solutionBody, commitMsg, baseBranch);
  await putFileContent(
    config,
    'README.md',
    readmeBody,
    `docs: update README progress (${item.solvedCount} solved, ${item.streakDays}d streak)`,
    baseBranch
  );
  return { commitBranch: baseBranch };
}

export interface FlushResult {
  syncedCount: number;
  remainingQueue: GitQueueItem[];
  lastError?: string;
  isTokenError?: boolean;
  isPrForbidden?: boolean;
}

export async function flushGitQueue(config: GitHubConfig): Promise<FlushResult> {
  const queue = await loadGitQueue();
  if (queue.length === 0) {
    return { syncedCount: 0, remainingQueue: [] };
  }
  if (!config.token.trim()) {
    return {
      syncedCount: 0,
      remainingQueue: queue,
      lastError: 'GitHub PAT not configured.',
      isTokenError: true,
    };
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      syncedCount: 0,
      remainingQueue: queue,
      lastError: 'Browser is offline — commits remain queued.',
    };
  }

  let syncedCount = 0;
  const remaining: GitQueueItem[] = [];
  let lastError: string | undefined;
  let isTokenError = false;
  let isPrForbidden = false;

  for (let i = 0; i < queue.length; i++) {
    const item = queue[i];
    try {
      await syncQueueItem(config, item);
      syncedCount += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'GitHub sync failed.';
      lastError = msg;
      const tokenErr = err instanceof GitHubSyncError && err.isTokenError;
      const prErr = err instanceof GitHubSyncError && err.isPrForbidden;
      if (tokenErr) isTokenError = true;
      if (prErr) isPrForbidden = true;

      remaining.push({
        ...item,
        attempts: item.attempts + 1,
        lastError: msg,
        isPrForbidden: prErr,
      });

      if (tokenErr || prErr) {
        // Keep remaining items intact so user can fix token or switch to Direct push
        for (let j = i + 1; j < queue.length; j++) {
          remaining.push(queue[j]);
        }
        break;
      }
    }
  }

  await saveGitQueue(remaining);
  if (syncedCount > 0) {
    saveGitHubConfig({ ...config, lastSyncedAt: new Date().toISOString() });
  }
  return { syncedCount, remainingQueue: remaining, lastError, isTokenError, isPrForbidden };
}

export type SyncPillKind = 'synced' | 'pending' | 'offline' | 'token-error';

export function getSyncPillMeta(params: {
  hasToken: boolean;
  pendingCount: number;
  online: boolean;
  isTokenError: boolean;
  isSyncing: boolean;
}): { kind: SyncPillKind; label: string } {
  if (params.isTokenError) {
    return { kind: 'token-error', label: 'Token Error' };
  }
  if (!params.online && params.pendingCount > 0) {
    return { kind: 'offline', label: 'Offline (Queued)' };
  }
  if (!params.online) {
    return { kind: 'offline', label: 'Offline (Queued)' };
  }
  if (params.isSyncing && params.pendingCount > 0) {
    return { kind: 'pending', label: `Pending (${params.pendingCount})` };
  }
  if (params.pendingCount > 0) {
    return { kind: 'pending', label: `Pending (${params.pendingCount})` };
  }
  if (params.hasToken) {
    return { kind: 'synced', label: 'GitHub: Synced' };
  }
  return { kind: 'synced', label: 'GitHub: Synced' };
}
