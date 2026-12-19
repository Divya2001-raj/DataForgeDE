import React, { useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Circle,
  Clock,
  Sparkles,
  Loader2,
  AlertCircle,
  Lock,
  Send,
} from 'lucide-react';
import {
  AiAction,
  AiMode,
  DiagramEdge,
  DiagramNode,
  Difficulty,
  ProblemStatus,
} from '../data/types';
import { AiReply, askGeminiTutor } from '../services/aiService';

export const AI_ACTIONS: AiAction[] = [
  'Explain',
  'Hint 1',
  'Hint 2',
  'Debug Code',
  'Explain Error',
  'Find Edge Cases',
  'Optimize',
  'Time Complexity',
  'Compare Approach',
];

export function DifficultyText({ difficulty }: { difficulty: Difficulty }) {
  const color =
    difficulty === 'Easy'
      ? 'text-[var(--diff-easy)]'
      : difficulty === 'Medium'
      ? 'text-[var(--diff-medium)]'
      : 'text-[var(--diff-hard)]';
  return <span className={`text-xs font-medium tabular-nums ${color}`}>{difficulty}</span>;
}

export function StatusIcon({ status }: { status: ProblemStatus }) {
  if (status === 'solved') {
    return (
      <span title="Solved" className="inline-flex items-center text-[var(--status-pass)]">
        <CheckCircle2 className="h-4 w-4" />
      </span>
    );
  }
  if (status === 'attempted') {
    return (
      <span title="Attempted" className="inline-flex items-center text-[var(--accent)]">
        <Clock className="h-4 w-4" />
      </span>
    );
  }
  return (
    <span title="Unattempted" className="inline-flex items-center text-[var(--text-muted)]">
      <Circle className="h-3.5 w-3.5" />
    </span>
  );
}

export function BookmarkButton({
  active,
  onToggle,
  size = 'sm',
}: {
  active: boolean;
  onToggle: (e: React.MouseEvent) => void;
  size?: 'sm' | 'md';
}) {
  const cls = size === 'sm' ? 'h-4 w-4' : 'h-4 w-4';
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={active ? 'Remove bookmark' : 'Add bookmark'}
      className={`inline-flex items-center justify-center rounded p-1.5 transition-colors cursor-pointer ${
        active
          ? 'text-[var(--accent)] hover:bg-[var(--bg-panel-hover)]'
          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-panel-hover)]'
      }`}
    >
      <Bookmark className={`${cls} ${active ? 'fill-current' : ''}`} />
    </button>
  );
}

export function DiagramSvg({
  nodes,
  edges,
  title,
}: {
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  title: string;
}) {
  if (!nodes.length) return null;
  const maxX = Math.max(...nodes.map((n) => n.x)) + 150;
  const maxY = Math.max(...nodes.map((n) => n.y)) + 78;
  const nodeMap = Object.fromEntries(nodes.map((n) => [n.id, n]));

  const kindStroke = (kind: DiagramNode['kind']) => {
    switch (kind) {
      case 'fact':
      case 'storage':
        return 'var(--accent)';
      case 'quality':
        return 'var(--diff-hard)';
      case 'process':
        return 'var(--diff-easy)';
      case 'serve':
        return 'var(--status-pass)';
      default:
        return 'var(--border-strong)';
    }
  };

  return (
    <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-editor)] p-3 overflow-x-auto">
      <div className="mb-2 flex items-center justify-between text-xs text-[var(--text-secondary)]">
        <span className="font-medium text-[var(--text-primary)]">{title}</span>
        <span>Reference Diagram</span>
      </div>
      <svg
        viewBox={`0 0 ${maxX} ${maxY}`}
        className="w-full min-w-[520px] max-h-[240px]"
        role="img"
        aria-label={title}
      >
        <defs>
          <marker
            id="practice-arrow"
            markerWidth="8"
            markerHeight="8"
            refX="7"
            refY="4"
            orient="auto"
          >
            <path d="M0,1 L7,4 L0,7 Z" fill="var(--text-muted)" />
          </marker>
        </defs>
        {edges.map((e, i) => {
          const from = nodeMap[e.from];
          const to = nodeMap[e.to];
          if (!from || !to) return null;
          const x1 = from.x + 124;
          const y1 = from.y + 26;
          const x2 = to.x;
          const y2 = to.y + 26;
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2 - 5;
          return (
            <g key={i}>
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="var(--text-muted)"
                strokeWidth="1.25"
                markerEnd="url(#practice-arrow)"
              />
              {e.label && (
                <text
                  x={mx}
                  y={my}
                  textAnchor="middle"
                  fill="var(--text-secondary)"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {e.label}
                </text>
              )}
            </g>
          );
        })}
        {nodes.map((n) => (
          <g key={n.id} transform={`translate(${n.x}, ${n.y})`}>
            <rect
              width="124"
              height="52"
              rx="6"
              fill="var(--bg-panel)"
              stroke={kindStroke(n.kind)}
              strokeWidth="1.25"
            />
            <text
              x="62"
              y="22"
              textAnchor="middle"
              fill="var(--text-primary)"
              fontSize="11"
              fontWeight="600"
              fontFamily="Inter, sans-serif"
            >
              {n.label}
            </text>
            {n.sublabel && (
              <text
                x="62"
                y="38"
                textAnchor="middle"
                fill="var(--text-secondary)"
                fontSize="9.5"
                fontFamily="JetBrains Mono, monospace"
              >
                {n.sublabel}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}

export function AiTutorPanel({
  mode,
  problemTitle,
  problemPrompt,
  userCode,
  errorOutput,
  schemaInfo,
}: {
  mode: AiMode;
  problemTitle: string;
  problemPrompt: string;
  userCode?: string;
  errorOutput?: string;
  schemaInfo?: string;
}) {
  const [loading, setLoading] = useState(false);
  const [activeAction, setActiveAction] = useState<AiAction | null>(null);
  const [reply, setReply] = useState<AiReply | null>(null);
  const [followUp, setFollowUp] = useState('');

  async function trigger(action: AiAction, customQuestion?: string) {
    setLoading(true);
    setActiveAction(action);
    const res = await askGeminiTutor({
      mode,
      action,
      problemTitle,
      problemPrompt,
      userCode,
      errorOutput,
      schemaInfo,
      followUpQuestion: customQuestion,
    });
    setReply(res);
    setLoading(false);
  }

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
        <div className="flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
          <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
          <span>AI Tutor · {mode}</span>
        </div>
        <span>Server-side /api/gemini</span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {AI_ACTIONS.map((action) => {
          const isHint = action === 'Hint 1' || action === 'Hint 2';
          const selected = activeAction === action;
          return (
            <button
              key={action}
              type="button"
              disabled={loading}
              onClick={() => trigger(action)}
              className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50 ${
                selected
                  ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
              }`}
            >
              {isHint && <Lock className="h-3 w-3 opacity-80" />}
              {action}
            </button>
          );
        })}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!followUp.trim() || loading) return;
          const q = followUp.trim();
          setFollowUp('');
          void trigger('Explain', q);
        }}
        className="flex items-center gap-2"
      >
        <input
          type="text"
          value={followUp}
          onChange={(e) => setFollowUp(e.target.value)}
          placeholder="Ask a specific follow-up question..."
          className="flex-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !followUp.trim()}
          className="inline-flex items-center gap-1 rounded bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-50 cursor-pointer"
        >
          <Send className="h-3 w-3" />
          Ask
        </button>
      </form>

      {loading && (
        <div className="flex items-center gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs text-[var(--text-secondary)]">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
          <span>Thinking ({activeAction})...</span>
        </div>
      )}

      {!loading && reply && (
        <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs leading-relaxed">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
            <span>
              {activeAction} · {reply.source === 'live' ? `Live (${reply.model})` : 'Offline fallback'}
              {reply.solutionGated ? ' · Full solution gated' : ''}
            </span>
          </div>
          {reply.notice && (
            <div className="mb-2 flex items-start gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 text-[11px] text-[var(--diff-medium)]">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{reply.notice}</span>
            </div>
          )}
          <div className="whitespace-pre-wrap text-[var(--text-primary)] font-sans">{reply.reply}</div>
        </div>
      )}
    </div>
  );
}
