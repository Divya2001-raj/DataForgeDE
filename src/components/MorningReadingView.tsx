import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Copy,
  Flame,
  Moon,
  RotateCcw,
  Search,
  Shuffle,
  Sun,
} from 'lucide-react';
import {
  MORNING_READING_CATEGORIES,
  MORNING_READING_PACING,
  MORNING_READING_QUESTIONS,
  MORNING_READING_TOPICS,
  MorningReadingPriority,
  MorningReadingTopic,
} from '../data/morningReadingTopics';
import {
  MORNING_READING_STORAGE_KEY,
  MorningReadingState,
  ReadingSlot,
  resolveDailyReadingSlots,
  resolveTodaysReadingTopic,
} from '../lib/dailyReadingPicker';
import {
  ComputedStreak,
  STREAK_SECTION_LABELS,
  SectionStreaksState,
  StreakSectionId,
  computeSectionStreak,
  getKolkataDateKey,
} from '../lib/sectionStreaks';

function priorityBadgeClasses(priority: MorningReadingPriority): string {
  switch (priority) {
    case 'High':
      return 'border-[var(--diff-hard)]/40 bg-[var(--diff-hard)]/10 text-[var(--diff-hard)]';
    case 'Medium':
      return 'border-[var(--diff-medium)]/40 bg-[var(--diff-medium)]/10 text-[var(--diff-medium)]';
    case 'Additional':
      return 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]';
  }
}

function TopicTitleCopyButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const markCopied = () => {
      setCopied(true);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        setCopied(false);
        timerRef.current = null;
      }, 1500);
    };

    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(title)
        .then(markCopied)
        .catch(() => {
          // Clipboard write blocked in restricted contexts; fall back silently
        });
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label="Copy topic name"
      title={copied ? 'Copied!' : 'Copy topic'}
      className="inline-flex shrink-0 items-center justify-center rounded p-1 text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] cursor-pointer"
    >
      {copied ? (
        <Check className="h-3.5 w-3.5 text-[var(--status-pass)]" />
      ) : (
        <Copy className="h-3.5 w-3.5" />
      )}
    </button>
  );
}

export function SectionStreakPill({
  label,
  streak,
  onClick,
}: {
  label: string;
  streak: ComputedStreak;
  onClick?: () => void;
}) {
  const active = streak.current > 0;
  const content = (
    <>
      <Flame
        className={`h-3 w-3 shrink-0 ${
          streak.completedToday
            ? 'text-[var(--status-pass)]'
            : active
            ? 'text-[var(--accent)]'
            : 'text-[var(--text-muted)]'
        }`}
      />
      <span className="font-medium">{label}</span>
      <span
        className={`font-mono tabular-nums ${
          streak.completedToday
            ? 'text-[var(--status-pass)]'
            : active
            ? 'text-[var(--accent)]'
            : 'text-[var(--text-muted)]'
        }`}
      >
        {streak.current}d
      </span>
    </>
  );

  const classes = `inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] whitespace-nowrap transition-colors ${
    streak.completedToday
      ? 'border-[var(--status-pass)]/40 bg-[var(--status-pass)]/10 text-[var(--text-primary)]'
      : active
      ? 'border-[var(--accent)]/40 bg-[var(--accent)]/10 text-[var(--text-primary)]'
      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
  } ${onClick ? 'hover:border-[var(--accent)] cursor-pointer' : ''}`;

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={`${label} streak: ${streak.current}d (Best: ${streak.best}d · Since Jan 1, 2027)`}
        className={classes}
      >
        {content}
      </button>
    );
  }
  return (
    <span
      title={`${label} streak: ${streak.current}d (Best: ${streak.best}d · Since Jan 1, 2027)`}
      className={classes}
    >
      {content}
    </span>
  );
}

const DASHBOARD_STREAK_SECTIONS: StreakSectionId[] = [
  'sql',
  'python',
  'dsa',
  'pyspark',
  'modeling',
  'design',
  'seniorDe',
  'ai',
  'morningReading',
];

export function DashboardStreakStrip({
  sectionStreaks,
  onSelectSection,
}: {
  sectionStreaks: SectionStreaksState;
  onSelectSection?: (section: StreakSectionId) => void;
}) {
  const todayKey = getKolkataDateKey();
  return (
    <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <span className="text-xs font-semibold text-[var(--text-primary)]">
          Section Streaks
        </span>
        <span className="font-mono text-[10px] text-[var(--text-muted)]">
          Asia/Kolkata · Since Jan 1, 2027 ({todayKey})
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {DASHBOARD_STREAK_SECTIONS.map((sec) => {
          const streak = computeSectionStreak(sectionStreaks, sec, todayKey);
          return (
            <SectionStreakPill
              key={sec}
              label={STREAK_SECTION_LABELS[sec]}
              streak={streak}
              onClick={onSelectSection ? () => onSelectSection(sec) : undefined}
            />
          );
        })}
      </div>
    </div>
  );
}

function TopicInterviewChecklist({
  topicId,
  readingState,
  onUpdateNote,
}: {
  topicId: string;
  readingState: MorningReadingState;
  onUpdateNote: (topicId: string, patch: { questionId?: string; answer?: string; checked?: boolean }) => void;
}) {
  const note = readingState.notes[topicId];
  return (
    <div className="space-y-2.5 pt-2">
      {MORNING_READING_QUESTIONS.map((q, idx) => {
        const isChecked = Boolean(note?.checked[q.id]);
        const answer = note?.answers[q.id] ?? '';
        return (
          <div
            key={q.id}
            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5 space-y-1.5"
          >
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onUpdateNote(topicId, { questionId: q.id, checked: !isChecked })}
                className={`shrink-0 cursor-pointer ${
                  isChecked ? 'text-[var(--status-pass)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
                aria-label={`Mark "${q.label}" ${isChecked ? 'incomplete' : 'complete'}`}
              >
                {isChecked ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Circle className="h-3.5 w-3.5" />}
              </button>
              <span className="text-[11px] font-semibold text-[var(--text-primary)]">
                {idx + 1}. {q.label}
              </span>
            </div>
            <textarea
              rows={2}
              value={answer}
              onChange={(e) => onUpdateNote(topicId, { questionId: q.id, answer: e.target.value })}
              placeholder={q.placeholder}
              className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-editor)] px-2 py-1.5 text-[11px] leading-4 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
        );
      })}
      <div className="text-right font-mono text-[10px] text-[var(--text-muted)]">
        Auto-saved locally · {MORNING_READING_STORAGE_KEY}
      </div>
    </div>
  );
}

export function MorningReadingCard({
  readingState,
  sectionStreaks,
  onPickAnother,
  onResetPick,
  onToggleRead,
  onChangePriority,
  onChangeCategory,
  onUpdateNote,
  onBrowseAll,
  defaultExpanded = false,
}: {
  readingState: MorningReadingState;
  sectionStreaks: SectionStreaksState;
  onPickAnother: () => void;
  onResetPick: () => void;
  onToggleRead: (topicId: string) => void;
  onChangePriority: (priority: 'All' | MorningReadingPriority) => void;
  onChangeCategory: (categoryId: string) => void;
  onUpdateNote: (topicId: string, patch: { questionId?: string; answer?: string; checked?: boolean }) => void;
  onBrowseAll?: () => void;
  defaultExpanded?: boolean;
}) {
  const [checklistOpen, setChecklistOpen] = useState(defaultExpanded);
  const todayKey = getKolkataDateKey();
  const { topic, isOverride } = useMemo(
    () => resolveTodaysReadingTopic(readingState, todayKey),
    [readingState, todayKey]
  );
  const isRead = readingState.readTopicIds.includes(topic.id);
  const readingStreak = useMemo(
    () => computeSectionStreak(sectionStreaks, 'morningReading', todayKey),
    [sectionStreaks, todayKey]
  );

  const note = readingState.notes[topic.id];
  const answeredCount = MORNING_READING_QUESTIONS.filter(
    (q) => Boolean(note?.checked[q.id]) || Boolean(note?.answers[q.id]?.trim())
  ).length;

  return (
    <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1 font-semibold text-[var(--accent)]">
              <BookOpen className="h-3.5 w-3.5" />
              Morning Reading
            </span>
            <span className="text-[var(--text-muted)]">·</span>
            <span className="text-[var(--text-secondary)]">
              {topic.category}
              {topic.subCategory ? ` (${topic.subCategory})` : ''}
            </span>
            <span
              className={`rounded border px-1.5 py-0 text-[10px] font-medium ${priorityBadgeClasses(topic.priority)}`}
            >
              {topic.priority}
            </span>
            {isOverride && (
              <span className="text-[10px] text-[var(--text-muted)]">Manual pick</span>
            )}
          </div>
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
              {topic.title}
            </h2>
            <TopicTitleCopyButton title={topic.title} />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[var(--text-primary)]">
              <Flame
                className={`h-3.5 w-3.5 ${
                  readingStreak.completedToday
                    ? 'text-[var(--status-pass)]'
                    : readingStreak.current > 0
                    ? 'text-[var(--accent)]'
                    : 'text-[var(--text-muted)]'
                }`}
              />
              Streak: {readingStreak.current}d (Best: {readingStreak.best}d · Since Jan 1, 2027)
            </span>
            <span className="text-[var(--text-muted)]">·</span>
            <span className="font-mono text-[10px] text-[var(--text-muted)]">{topic.id}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onToggleRead(topic.id)}
            className={`inline-flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              isRead
                ? 'border-[var(--status-pass)]/50 bg-[var(--status-pass)]/15 text-[var(--status-pass)]'
                : 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]'
            }`}
          >
            {isRead ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Circle className="h-3.5 w-3.5" />}
            {isRead ? 'Read' : 'Mark Read'}
          </button>
        </div>
      </div>

      {/* 20-min Pacing Strip */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-[11px] text-[var(--text-secondary)]">
        <span className="font-semibold text-[var(--text-primary)] mr-1">20-min pacing:</span>
        {MORNING_READING_PACING.map((seg, idx) => (
          <React.Fragment key={seg.range}>
            <span className="whitespace-nowrap">
              <span className="font-mono text-[var(--accent)]">{seg.range}</span> {seg.label}
            </span>
            {idx < MORNING_READING_PACING.length - 1 && (
              <span className="text-[var(--text-muted)]">·</span>
            )}
          </React.Fragment>
        ))}
      </div>

      {/* Filters & Picker Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['All', 'High', 'Medium', 'Additional'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onChangePriority(p)}
              className={`rounded border px-2 py-1 text-[11px] font-medium cursor-pointer ${
                readingState.priorityFilter === p
                  ? 'border-[var(--accent)] bg-[var(--accent)]/12 text-[var(--accent)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {p}
            </button>
          ))}
          <select
            value={readingState.categoryFilter}
            onChange={(e) => onChangeCategory(e.target.value)}
            aria-label="Filter morning reading category"
            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 text-[11px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          >
            <option value="All">All Categories (13)</option>
            {MORNING_READING_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.number}. {c.name} ({c.topicCount})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onPickAnother}
            className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
          >
            <Shuffle className="h-3 w-3" />
            Pick Another
          </button>
          {isOverride && (
            <button
              type="button"
              onClick={onResetPick}
              className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Reset to Today&apos;s Pick
            </button>
          )}
        </div>
      </div>

      {/* Expandable 5-Question Interview Checklist */}
      <div className="border-t border-[var(--border-subtle)]/70 pt-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setChecklistOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)] hover:text-[var(--accent)] cursor-pointer"
          >
            {checklistOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            5-Question Interview Checklist
            <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
              ({answeredCount}/5)
            </span>
          </button>
          {onBrowseAll && (
            <button
              type="button"
              onClick={onBrowseAll}
              className="inline-flex items-center gap-1 text-xs text-[var(--accent)] hover:underline cursor-pointer"
            >
              All {MORNING_READING_TOPICS.length} topics <ArrowRight className="h-3 w-3" />
            </button>
          )}
        </div>
        {checklistOpen && (
          <TopicInterviewChecklist
            topicId={topic.id}
            readingState={readingState}
            onUpdateNote={onUpdateNote}
          />
        )}
      </div>
    </div>
  );
}

export function MorningReadingMinimalCard({
  readingState,
  sectionStreaks,
  onToggleRead,
  onPickAnother,
  onOpenTopicPage,
}: {
  readingState: MorningReadingState;
  sectionStreaks: SectionStreaksState;
  onToggleRead: (topicId: string) => void;
  onPickAnother: (slot: ReadingSlot) => void;
  onOpenTopicPage: () => void;
}) {
  const todayKey = getKolkataDateKey();
  const { morning, evening } = useMemo(
    () => resolveDailyReadingSlots(readingState, todayKey),
    [readingState, todayKey]
  );
  const readingStreak = useMemo(
    () => computeSectionStreak(sectionStreaks, 'morningReading', todayKey),
    [sectionStreaks, todayKey]
  );
  const doneCount = (morning.isRead ? 1 : 0) + (evening.isRead ? 1 : 0);

  const renderSlot = (
    slot: ReadingSlot,
    entry: { topic: MorningReadingTopic; isRead: boolean }
  ) => {
    const isMorning = slot === 'morning';
    const Icon = isMorning ? Sun : Moon;
    return (
      <div key={slot} className="flex flex-col justify-between gap-2.5 p-3.5 sm:px-4 sm:py-3.5 min-w-0">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="inline-flex items-center gap-1 font-semibold text-[var(--text-primary)]">
              <Icon className={`h-3 w-3 shrink-0 ${isMorning ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'}`} />
              {isMorning ? 'Morning' : 'Evening'}
            </span>
            <span className="text-[var(--text-muted)]">·</span>
            <span className="truncate text-[var(--text-secondary)]">
              {entry.topic.category}
              {entry.topic.subCategory ? ` (${entry.topic.subCategory})` : ''}
            </span>
            <span
              className={`rounded border px-1.5 py-0 text-[10px] font-medium ${priorityBadgeClasses(entry.topic.priority)}`}
            >
              {entry.topic.priority}
            </span>
          </div>

          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onOpenTopicPage}
              className="min-w-0 text-left text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors cursor-pointer"
            >
              {entry.topic.title}
            </button>
            <TopicTitleCopyButton title={entry.topic.title} />
          </div>
        </div>

        <div className="flex items-center justify-end gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onPickAnother(slot)}
            title={`Pick another ${slot} topic`}
            aria-label={`Pick another ${slot} reading topic`}
            className="inline-flex h-7 w-7 items-center justify-center rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <Shuffle className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => onToggleRead(entry.topic.id)}
            className={`inline-flex h-7 items-center gap-1 rounded border px-2.5 text-[11px] font-semibold cursor-pointer ${
              entry.isRead
                ? 'border-[var(--status-pass)]/50 bg-[var(--status-pass)]/15 text-[var(--status-pass)]'
                : 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]'
            }`}
          >
            {entry.isRead ? <CheckCircle2 className="h-3 w-3" /> : <Circle className="h-3 w-3" />}
            {entry.isRead ? 'Read' : 'Mark Read'}
          </button>
        </div>
      </div>
    );
  };

  return (
    <section className="overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)]">
      <div className="grid grid-cols-1 divide-y divide-[var(--border-subtle)] md:grid-cols-2 md:divide-x md:divide-y-0">
        {renderSlot('morning', morning)}
        {renderSlot('evening', evening)}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/50 px-3.5 py-2 sm:px-4 text-[11px]">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono tabular-nums text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1">
            <Flame
              className={`h-3 w-3 ${
                readingStreak.completedToday
                  ? 'text-[var(--status-pass)]'
                  : readingStreak.current > 0
                  ? 'text-[var(--accent)]'
                  : 'text-[var(--text-muted)]'
              }`}
            />
            Streak: {readingStreak.current}d · Best: {readingStreak.best}d
          </span>
          <span className="text-[var(--border-strong)]">·</span>
          <span className={doneCount > 0 ? 'text-[var(--status-pass)] font-semibold' : ''}>
            {doneCount}/2 today
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenTopicPage}
          className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          All {MORNING_READING_TOPICS.length} topics
          <ArrowRight className="h-3 w-3" />
        </button>
      </div>
    </section>
  );
}

export function MorningReadingPageView({
  readingState,
  sectionStreaks,
  onPickAnother,
  onResetPick,
  onToggleRead,
  onChangePriority,
  onChangeCategory,
  onUpdateNote,
}: {
  readingState: MorningReadingState;
  sectionStreaks: SectionStreaksState;
  onPickAnother: () => void;
  onResetPick: () => void;
  onToggleRead: (topicId: string) => void;
  onChangePriority: (priority: 'All' | MorningReadingPriority) => void;
  onChangeCategory: (categoryId: string) => void;
  onUpdateNote: (topicId: string, patch: { questionId?: string; answer?: string; checked?: boolean }) => void;
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'unread' | 'read'>('All');
  const [expandedTopicId, setExpandedTopicId] = useState<string | null>(null);

  const readSet = useMemo(() => new Set(readingState.readTopicIds), [readingState.readTopicIds]);
  const todayKey = getKolkataDateKey();
  const readingStreak = useMemo(
    () => computeSectionStreak(sectionStreaks, 'morningReading', todayKey),
    [sectionStreaks, todayKey]
  );

  const grouped = useMemo(() => {
    const q = search.trim().toLowerCase();
    const map = new Map<string, MorningReadingTopic[]>();
    for (const t of MORNING_READING_TOPICS) {
      if (readingState.priorityFilter !== 'All' && t.priority !== readingState.priorityFilter) continue;
      if (readingState.categoryFilter !== 'All' && t.categoryId !== readingState.categoryFilter) continue;
      const isRead = readSet.has(t.id);
      if (statusFilter === 'read' && !isRead) continue;
      if (statusFilter === 'unread' && isRead) continue;
      if (
        q &&
        !`${t.id} ${t.title} ${t.category} ${t.subCategory ?? ''}`.toLowerCase().includes(q)
      ) {
        continue;
      }
      const list = map.get(t.categoryId) ?? [];
      list.push(t);
      map.set(t.categoryId, list);
    }
    return MORNING_READING_CATEGORIES.filter((c) => map.has(c.id)).map((c) => ({
      category: c,
      topics: map.get(c.id) ?? [],
    }));
  }, [readingState.priorityFilter, readingState.categoryFilter, readSet, statusFilter, search]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">Morning Reading</h1>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Daily 20-minute deep-dive rotation across all 13 Data Engineering &amp; AI categories ({MORNING_READING_TOPICS.length} topics).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
          <SectionStreakPill label="Reading" streak={readingStreak} />
          <span className="text-[var(--text-secondary)]">
            {readingState.readTopicIds.length} / {MORNING_READING_TOPICS.length} read
          </span>
        </div>
      </div>

      {/* Featured Today's Pick */}
      <MorningReadingCard
        readingState={readingState}
        sectionStreaks={sectionStreaks}
        onPickAnother={onPickAnother}
        onResetPick={onResetPick}
        onToggleRead={onToggleRead}
        onChangePriority={onChangePriority}
        onChangeCategory={onChangeCategory}
        onUpdateNote={onUpdateNote}
        defaultExpanded
      />

      {/* Browse Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--text-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search all 287 topics or categories..."
            className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'All' | 'unread' | 'read')}
          className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
        >
          <option value="All">All Statuses</option>
          <option value="unread">Unread</option>
          <option value="read">Read</option>
        </select>
      </div>

      {/* Grouped Topic Bank */}
      {grouped.length === 0 ? (
        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-6 text-center text-xs text-[var(--text-muted)]">
          No reading topics match the active filters.
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map(({ category, topics }) => {
            const totalCatRead = MORNING_READING_TOPICS.filter(
              (t) => t.categoryId === category.id && readSet.has(t.id)
            ).length;
            return (
              <section
                key={category.id}
                className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-4 py-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] text-[var(--text-muted)]">
                      {category.number}.
                    </span>
                    <h2 className="text-xs font-semibold text-[var(--text-primary)]">
                      {category.name}
                    </h2>
                    <span
                      className={`rounded border px-1.5 py-0 text-[10px] font-medium ${priorityBadgeClasses(category.priority)}`}
                    >
                      {category.priority}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
                    {totalCatRead}/{category.topicCount} read
                  </span>
                </div>
                <div className="divide-y divide-[var(--border-subtle)]/70">
                  {topics.map((t) => {
                    const isRead = readSet.has(t.id);
                    const isOpen = expandedTopicId === t.id;
                    const note = readingState.notes[t.id];
                    const hasNotes = Boolean(
                      note &&
                        Object.values(note.answers).some((v) => v.trim().length > 0)
                    );
                    return (
                      <div key={t.id} className="px-4 py-2.5">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <button
                              type="button"
                              onClick={() => onToggleRead(t.id)}
                              className={`shrink-0 cursor-pointer ${
                                isRead
                                  ? 'text-[var(--status-pass)]'
                                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                              }`}
                              aria-label={`Mark ${t.title} ${isRead ? 'unread' : 'read'}`}
                            >
                              {isRead ? (
                                <CheckCircle2 className="h-4 w-4" />
                              ) : (
                                <Circle className="h-4 w-4" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => setExpandedTopicId(isOpen ? null : t.id)}
                              className="min-w-0 flex-1 text-left cursor-pointer"
                            >
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="font-mono text-[10px] text-[var(--text-muted)] shrink-0">
                                  {t.order}.
                                </span>
                                <span
                                  className={
                                    isRead
                                      ? 'line-through text-[var(--text-muted)]'
                                      : 'text-[var(--text-primary)]'
                                  }
                                >
                                  {t.title}
                                </span>
                                {t.subCategory && (
                                  <span className="font-mono text-[10px] text-[var(--accent)]">
                                    {t.subCategory}
                                  </span>
                                )}
                                {hasNotes && (
                                  <span className="font-mono text-[10px] text-[var(--status-pass)]">
                                    notes
                                  </span>
                                )}
                              </div>
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => setExpandedTopicId(isOpen ? null : t.id)}
                            className="shrink-0 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                            aria-label={`${isOpen ? 'Collapse' : 'Expand'} notes for ${t.title}`}
                          >
                            {isOpen ? (
                              <ChevronDown className="h-4 w-4" />
                            ) : (
                              <ChevronRight className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                        {isOpen && (
                          <div className="ml-6 mt-1">
                            <TopicInterviewChecklist
                              topicId={t.id}
                              readingState={readingState}
                              onUpdateNote={onUpdateNote}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
