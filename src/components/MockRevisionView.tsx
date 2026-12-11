import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ALL_QUESTIONS, QUESTIONS_BY_TRACK } from '../data/questions';
import { TRACKS } from '../data/tracks';
import { getResolvedQuestionStatus } from '../utils/storage';
import {
  MockAttemptRecord,
  MockInterviewRound,
  Question,
  QuestionStatus,
  Sm2ReviewItem,
  TrackId,
  UserProgressState,
} from '../types/platform';
import { AssessmentHubView } from './AssessmentHubView';
import { Play, RotateCcw, Sparkles, Target, Zap } from 'lucide-react';

interface MockRevisionViewProps {
  progress: UserProgressState;
  activeMockNumber: number | null;
  customMockOverride: MockInterviewRound | null;
  onSelectMockNumber: (num: number | null) => void;
  onClearCustomMock: () => void;
  onRecordMock: (record: MockAttemptRecord) => void;
  onJumpToTrack: (trackId: TrackId) => void;
  onMarkBriefingRead: (levelId: string, read: boolean) => void;
  onStartSm2Review: (item: Sm2ReviewItem) => void;
  onOpenQuestion: (q: Question) => void;
  onLaunchWeakSpotMock: (weakTrackIds: TrackId[]) => void;
}

const STATUS_COLORS: Record<QuestionStatus, string> = {
  Mastered: '#34D399',
  Solved: '#38BDF8',
  'Needs Revision': '#EC4899',
  'In Progress': '#F59E0B',
  'Not Started': '#6B627A',
};

export const MockRevisionView: React.FC<MockRevisionViewProps> = ({
  progress,
  activeMockNumber,
  customMockOverride,
  onSelectMockNumber,
  onClearCustomMock,
  onRecordMock,
  onJumpToTrack,
  onMarkBriefingRead,
  onStartSm2Review,
  onOpenQuestion,
  onLaunchWeakSpotMock,
}) => {
  const sm2Items = useMemo(() => {
    return Object.values(progress.sm2Queue || {}).sort((a, b) =>
      a.nextReviewDate.localeCompare(b.nextReviewDate)
    );
  }, [progress.sm2Queue]);

  const statusDistribution = useMemo(() => {
    const counts: Record<QuestionStatus, number> = {
      Mastered: 0,
      Solved: 0,
      'Needs Revision': 0,
      'In Progress': 0,
      'Not Started': 0,
    };
    for (const q of ALL_QUESTIONS) {
      const st = getResolvedQuestionStatus(progress, q.id);
      counts[st] += 1;
    }
    return (Object.keys(counts) as QuestionStatus[]).map((status) => ({
      name: status,
      count: counts[status],
      color: STATUS_COLORS[status],
    }));
  }, [progress]);

  const mockScoreTrend = useMemo(() => {
    if (progress.mockHistory.length === 0) {
      return [
        { label: 'Target L4', score: 75 },
        { label: 'Target L5', score: 85 },
        { label: 'HC Bar', score: 90 },
      ];
    }
    return progress.mockHistory
      .slice(0, 8)
      .reverse()
      .map((m) => ({
        label: `#${String(m.mockNumber).padStart(2, '0')}`,
        score: m.score,
      }));
  }, [progress.mockHistory]);

  const weakTrackStats = useMemo(() => {
    const solvedSet = new Set(progress.solvedQuestionIds);
    return TRACKS.filter((t) => t.sectionGroup !== 'curated')
      .map((t) => {
        const qs = QUESTIONS_BY_TRACK[t.id] || [];
        const solved = qs.filter((q) => solvedSet.has(q.id)).length;
        return {
          track: t,
          solved,
          total: qs.length,
          pct: qs.length > 0 ? Math.round((solved / qs.length) * 100) : 0,
          nextQ: qs.find((q) => !solvedSet.has(q.id)) || qs[0],
        };
      })
      .sort((a, b) => a.pct - b.pct)
      .slice(0, 3);
  }, [progress.solvedQuestionIds]);

  const revisionQuestions = useMemo(() => {
    return ALL_QUESTIONS.filter(
      (q) => getResolvedQuestionStatus(progress, q.id) === 'Needs Revision'
    ).slice(0, 6);
  }, [progress]);

  return (
    <div className="space-y-6">
      {activeMockNumber === null && !customMockOverride && (
        <div className="space-y-5">
          <div className="clay-card p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-secondary border border-subtle text-[11px] font-bold text-accent">
                <RotateCcw className="w-3.5 h-3.5" />
                <span>SM-2 Spaced Revision &amp; Mock Performance</span>
              </div>
              <h2 className="font-display text-2xl font-extrabold text-primary">
                Mock Interviews &amp; Spaced Revision Engine
              </h2>
              <p className="text-xs sm:text-sm text-muted">
                Track Hiring Committee rubric scores, clear SM-2 spaced repetition reviews, and jump straight into weak-spot drills.
              </p>
            </div>

            <button
              type="button"
              onClick={() => onLaunchWeakSpotMock(weakTrackStats.map((w) => w.track.id))}
              className="clay-btn-coral px-5 py-2.5 text-xs font-bold inline-flex items-center gap-2 cursor-pointer shrink-0"
            >
              <Zap className="w-4 h-4" />
              <span>Launch Weak-Spot Custom Mock</span>
            </button>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-6 clay-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-base font-bold text-primary">
                    Mock Score Trajectory &amp; Bar
                  </h3>
                  <p className="text-xs text-muted">
                    {progress.mockHistory.length > 0
                      ? `${progress.mockHistory.length} completed mock rounds`
                      : 'Benchmark targets (complete your first timed mock below)'}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full badge-easy text-[11px] font-bold">
                  HC Target 80+
                </span>
              </div>
              <div className="h-48 clay-inset p-3">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={mockScoreTrend} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                    <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                    <YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderRadius: '14px',
                        border: '1px solid var(--border-subtle)',
                        color: 'var(--text-primary)',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="score" fill="var(--accent-primary)" radius={[10, 10, 4, 4]} maxBarSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="xl:col-span-6 clay-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-base font-bold text-primary">
                    5-State Mastery &amp; Revision Queue
                  </h3>
                  <p className="text-xs text-muted">
                    Mastered, Solved, Needs Revision, In Progress &amp; Not Started
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full badge-hard text-[11px] font-bold tabular-nums">
                  {sm2Items.length} SM-2 Due
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-3 clay-inset p-3">
                <div className="h-40 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={statusDistribution.filter((s) => s.count > 0)}
                        dataKey="count"
                        nameKey="name"
                        innerRadius={38}
                        outerRadius={62}
                        paddingAngle={3}
                        stroke="var(--bg-card)"
                        strokeWidth={2}
                      >
                        {statusDistribution
                          .filter((s) => s.count > 0)
                          .map((entry, idx) => (
                            <Cell key={`st-${idx}`} fill={entry.color} />
                          ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderRadius: '12px',
                          border: '1px solid var(--border-subtle)',
                          color: 'var(--text-primary)',
                          fontSize: '12px',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="space-y-1.5">
                  {statusDistribution.map((s) => (
                    <div key={s.name} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 text-primary font-medium">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                        {s.name}
                      </span>
                      <span className="font-mono font-bold text-muted tabular-nums">
                        {s.count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            <div className="clay-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-primary flex items-center gap-2">
                  <Target className="w-4 h-4 text-accent" />
                  <span>Due Spaced-Repetition Queue ({sm2Items.length + revisionQuestions.length})</span>
                </h3>
              </div>

              {sm2Items.length === 0 && revisionQuestions.length === 0 ? (
                <div className="clay-inset p-4 text-xs text-muted">
                  No overdue SM-2 reviews right now. Any question failed or tagged <strong className="text-primary">Needs Revision</strong> automatically queues here for 1 / 3 / 7 / 14 / 30-day intervals.
                </div>
              ) : (
                <div className="space-y-2">
                  {sm2Items.slice(0, 4).map((item) => (
                    <div
                      key={item.itemId}
                      className="clay-inset px-3.5 py-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-primary truncate">{item.title}</div>
                        <div className="text-[11px] text-muted">
                          {item.reason} · Step {item.intervalDays}d · Due {item.nextReviewDate}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onStartSm2Review(item)}
                        className="clay-btn-coral px-3 py-1 text-[11px] font-bold shrink-0 cursor-pointer"
                      >
                        Review
                      </button>
                    </div>
                  ))}
                  {revisionQuestions.slice(0, 3).map((q) => (
                    <div
                      key={q.id}
                      className="clay-inset px-3.5 py-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-primary truncate">{q.title}</div>
                        <div className="text-[11px] text-muted">
                          Tagged Needs Revision · {q.concept}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenQuestion(q)}
                        className="clay-pill px-3 py-1 text-[11px] font-bold text-accent shrink-0 cursor-pointer"
                      >
                        Practice
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="clay-card p-5 space-y-3">
              <h3 className="font-display text-base font-bold text-primary flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>Recommended Gap Drills (Lowest Track Coverage)</span>
              </h3>
              <div className="space-y-2">
                {weakTrackStats.map((w) => (
                  <div
                    key={w.track.id}
                    className="clay-inset px-3.5 py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-primary truncate">
                        {w.track.emoji} {w.track.shortName} ({w.solved}/{w.total})
                      </div>
                      <div className="text-[11px] text-muted truncate">
                        Next: {w.nextQ?.title || w.track.description}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        w.nextQ ? onOpenQuestion(w.nextQ) : onJumpToTrack(w.track.id)
                      }
                      className="clay-btn-teal px-3 py-1.5 text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>Drill</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <AssessmentHubView
        progress={progress}
        activeMockNumber={activeMockNumber}
        customMockOverride={customMockOverride}
        onSelectMockNumber={onSelectMockNumber}
        onClearCustomMock={onClearCustomMock}
        onRecordMock={onRecordMock}
        onJumpToTrack={onJumpToTrack}
        onMarkBriefingRead={onMarkBriefingRead}
      />
    </div>
  );
};
