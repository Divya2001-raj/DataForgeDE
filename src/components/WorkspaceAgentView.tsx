import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AgentActionButton,
  askWorkspaceAgent,
  buildWorkspaceSnapshot,
} from '../services/aiAgentsService';
import { UserProgressState } from '../types/platform';
import { useAvatarAsset } from '../hooks/useAvatarAsset';
import {
  ArrowRight,
  BookmarkPlus,
  Bot,
  CalendarPlus,
  Check,
  Compass,
  Flame,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  Target,
  X,
} from 'lucide-react';

interface WorkspaceAgentMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  modelUsed?: string;
  isLiveGemini?: boolean;
  actions?: AgentActionButton[];
  createdAt: string;
}

const WORKSPACE_AGENT_STORAGE_KEY = 'dataforge_workspace_agent_chat_v1';

const STARTER_PROMPTS = [
  'Explain S2 & H3 Spatial Indexing simply first, then give me a Staff-level deep dive and a quick interview example',
  "Plan today's focus based on my progress and overdue tasks",
  'Find my weakest topics, blind spots, and recommended questions',
  'Compare PySpark Broadcast Join vs Salted Sort-Merge Join with code',
];

function loadAgentMessages(): WorkspaceAgentMessage[] {
  try {
    const raw = localStorage.getItem(WORKSPACE_AGENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as WorkspaceAgentMessage[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveAgentMessages(messages: WorkspaceAgentMessage[]): void {
  try {
    localStorage.setItem(WORKSPACE_AGENT_STORAGE_KEY, JSON.stringify(messages.slice(-30)));
  } catch {
    // ignore storage quota errors
  }
}

function renderInlineSegments(text: string): React.ReactNode {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return (
        <code
          key={idx}
          className="font-mono text-[0.9em] px-1.5 py-0.5 rounded bg-elevated border border-subtle text-primary"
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
    if (part.startsWith('*') && part.endsWith('*') && part.length >= 3) {
      return (
        <em key={idx} className="italic text-primary/90">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{part.replace(/`/g, '').replace(/\*\*/g, '')}</React.Fragment>;
  });
}

function renderMarkdownLite(raw: string): React.ReactNode {
  const blocks = raw.split(/(```[\s\S]*?```)/g);
  return blocks.map((block, bIdx) => {
    if (block.startsWith('```') && block.endsWith('```')) {
      const inner = block.slice(3, -3).replace(/^[a-zA-Z0-9_-]+\n/, '');
      return (
        <pre
          key={bIdx}
          className="my-2 p-3 rounded-xl bg-editor border border-subtle font-mono text-[11px] text-primary overflow-x-auto leading-relaxed"
        >
          <code>{inner.trim()}</code>
        </pre>
      );
    }

    const lines = block.split('\n');
    const elements: React.ReactNode[] = [];
    let i = 0;

    while (i < lines.length) {
      const trimmed = lines[i].trim();
      if (!trimmed) {
        i += 1;
        continue;
      }

      // Render Markdown tables cleanly
      if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
        const tableLines: string[] = [];
        while (i < lines.length && lines[i].trim().startsWith('|')) {
          tableLines.push(lines[i].trim());
          i += 1;
        }
        const parsedRows = tableLines
          .filter((row) => !/^\|[\s:-]+\|/.test(row.replace(/\|/g, '|').replace(/[^|\s:-]/g, '') === row ? row : ''))
          .filter((row) => !/^\|(?:\s*:?-+:?\s*\|)+$/.test(row))
          .map((row) =>
            row
              .slice(1, -1)
              .split('|')
              .map((cell) => cell.trim())
          );
        if (parsedRows.length > 0) {
          const [headerRow, ...bodyRows] = parsedRows;
          elements.push(
            <div key={`tbl-${bIdx}-${i}`} className="my-2 overflow-x-auto rounded-xl border border-subtle">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead>
                  <tr className="bg-elevated/80 border-b border-subtle">
                    {headerRow.map((cell, cIdx) => (
                      <th key={cIdx} className="px-2.5 py-1.5 font-bold text-primary">
                        {renderInlineSegments(cell)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {bodyRows.map((row, rIdx) => (
                    <tr key={rIdx} className="border-b border-subtle/60 last:border-b-0">
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-2.5 py-1.5 text-primary/90 align-top">
                          {renderInlineSegments(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        continue;
      }

      if (trimmed.startsWith('#### ')) {
        elements.push(
          <div key={`h4-${bIdx}-${i}`} className="font-display text-xs font-extrabold text-accent pt-1.5">
            {renderInlineSegments(trimmed.slice(5))}
          </div>
        );
      } else if (trimmed.startsWith('### ') || trimmed.startsWith('## ')) {
        const clean = trimmed.replace(/^#{2,3}\s+/, '');
        elements.push(
          <div key={`h-${bIdx}-${i}`} className="font-display text-sm font-extrabold text-primary pt-1">
            {renderInlineSegments(clean)}
          </div>
        );
      } else if (/^[-*]\s+/.test(trimmed)) {
        elements.push(
          <div key={`ul-${bIdx}-${i}`} className="flex items-start gap-2 pl-1">
            <span className="text-accent font-bold mt-0.5">•</span>
            <span className="flex-1 leading-relaxed">
              {renderInlineSegments(trimmed.replace(/^[-*]\s+/, ''))}
            </span>
          </div>
        );
      } else if (/^\d+\.\s+/.test(trimmed)) {
        const match = trimmed.match(/^(\d+\.)\s+(.*)$/);
        elements.push(
          <div key={`ol-${bIdx}-${i}`} className="flex items-start gap-2 pl-1">
            <span className="font-mono font-bold text-accent shrink-0">{match?.[1]}</span>
            <span className="flex-1 leading-relaxed">
              {renderInlineSegments(match?.[2] || trimmed)}
            </span>
          </div>
        );
      } else {
        elements.push(
          <p key={`p-${bIdx}-${i}`} className="leading-relaxed">
            {renderInlineSegments(trimmed)}
          </p>
        );
      }
      i += 1;
    }

    return (
      <div key={bIdx} className="space-y-1.5">
        {elements}
      </div>
    );
  });
}

interface WorkspaceAgentViewProps {
  variant: 'page' | 'drawer';
  progress: UserProgressState;
  queuedPrompt?: string | null;
  onConsumeQueuedPrompt?: () => void;
  onCloseDrawer?: () => void;
  onExecuteAction: (action: AgentActionButton) => void;
}

export const WorkspaceAgentView: React.FC<WorkspaceAgentViewProps> = ({
  variant,
  progress,
  queuedPrompt,
  onConsumeQueuedPrompt,
  onCloseDrawer,
  onExecuteAction,
}) => {
  const [messages, setMessages] = useState<WorkspaceAgentMessage[]>(() => loadAgentMessages());
  const [inputVal, setInputVal] = useState('');
  const [loading, setLoading] = useState(false);
  const [executedIds, setExecutedIds] = useState<Record<string, boolean>>({});
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const lastQueuedRef = useRef<string | null>(null);
  const {
    avatarUrl,
    mascotEnabled,
    imgFailed: mascotImgFailed,
    setImgFailed: setMascotImgFailed,
    toggleMascotBadge,
  } = useAvatarAsset();

  const snapshot = useMemo(() => buildWorkspaceSnapshot(progress), [progress]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, loading]);

  const sendMessage = useCallback(
    async (promptText: string) => {
      const clean = promptText.trim();
      if (!clean || loading) return;

      const userMsg: WorkspaceAgentMessage = {
        id: `wa-u-${Date.now()}`,
        role: 'user',
        content: clean,
        createdAt: new Date().toISOString(),
      };

      const nextHistory = [...messages, userMsg];
      setMessages(nextHistory);
      saveAgentMessages(nextHistory);
      setLoading(true);

      const res = await askWorkspaceAgent({
        messages: nextHistory.slice(-12).map((m) => ({ role: m.role, content: m.content })),
        progress,
      });

      const assistantMsg: WorkspaceAgentMessage = {
        id: `wa-a-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        modelUsed: res.modelUsed,
        isLiveGemini: res.isLiveGemini,
        actions: res.actions,
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) => {
        const updated = [...prev, assistantMsg];
        saveAgentMessages(updated);
        return updated;
      });
      setLoading(false);
    },
    [loading, messages, progress]
  );

  useEffect(() => {
    if (queuedPrompt && queuedPrompt !== lastQueuedRef.current) {
      lastQueuedRef.current = queuedPrompt;
      sendMessage(queuedPrompt);
      onConsumeQueuedPrompt?.();
    } else if (!queuedPrompt) {
      lastQueuedRef.current = null;
    }
  }, [queuedPrompt, sendMessage, onConsumeQueuedPrompt]);

  const handleActionClick = (action: AgentActionButton) => {
    onExecuteAction(action);
    if (action.type === 'add-calendar' || action.type === 'save-kb') {
      setExecutedIds((prev) => ({ ...prev, [action.id]: true }));
    } else if (variant === 'drawer') {
      onCloseDrawer?.();
    }
  };

  const renderActionIcon = (action: AgentActionButton, done: boolean) => {
    if (done) return <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />;
    if (action.type === 'add-calendar') return <CalendarPlus className="w-3.5 h-3.5 text-accent" />;
    if (action.type === 'save-kb') return <BookmarkPlus className="w-3.5 h-3.5 text-accent" />;
    return <ArrowRight className="w-3.5 h-3.5 text-accent" />;
  };

  const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant');

  return (
    <div
      className={
        variant === 'page'
          ? 'space-y-4'
          : 'flex flex-col h-full justify-between gap-3'
      }
    >
      {/* Top Workspace Snapshot Header */}
      <section className={variant === 'page' ? 'clay-card p-5 space-y-4' : 'space-y-3'}>
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            {mascotEnabled && !mascotImgFailed ? (
              <div
                className="w-9 h-9 rounded-2xl border border-[var(--rim-highlight)] overflow-hidden shrink-0 bg-card"
                style={{ boxShadow: 'var(--clay-shadow-pill)' }}
              >
                <img
                  src={avatarUrl}
                  alt="DataForge Copilot Mascot"
                  onError={() => setMascotImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <span className="w-9 h-9 rounded-2xl bg-accent/15 text-accent flex items-center justify-center shrink-0">
                <Bot className="w-5 h-5" />
              </span>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base sm:text-lg font-extrabold text-primary truncate">
                  DataForge Workspace Agent
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-secondary border border-subtle text-[10px] font-bold text-accent whitespace-nowrap">
                  {lastAssistant?.isLiveGemini ? 'Live Gemini' : 'Context-Aware Ready'}
                </span>
              </div>
              <p className="text-[11px] text-muted truncate">
                Cross-app strategist reading your Study Plan, Calendar, Job Tracker &amp; SM-2 Queue
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => toggleMascotBadge()}
              title={mascotEnabled ? 'Switch to Bot icon badge' : 'Show Husky mascot badge'}
              aria-pressed={mascotEnabled}
              className="clay-pill px-2.5 py-1 text-[10.5px] font-bold text-muted hover:text-primary cursor-pointer"
            >
              {mascotEnabled ? 'Mascot On' : 'Mascot Off'}
            </button>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  saveAgentMessages([]);
                  setExecutedIds({});
                }}
                className="clay-pill px-2.5 py-1 text-[11px] font-bold text-muted hover:text-primary inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Clear</span>
              </button>
            )}
            {variant === 'drawer' && onCloseDrawer && (
              <button
                type="button"
                onClick={onCloseDrawer}
                aria-label="Close Workspace Agent drawer"
                className="clay-pill p-1.5 text-muted hover:text-primary cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Live Telemetry Snapshot Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] tabular-nums">
          <div className="clay-inset px-3 py-2 flex items-center gap-2">
            <Target className="w-3.5 h-3.5 text-accent shrink-0" />
            <div className="min-w-0">
              <div className="text-[10px] text-muted">Solved</div>
              <div className="font-mono font-bold text-primary truncate">
                {snapshot.solvedCount}/{snapshot.totalQuestions}
              </div>
            </div>
          </div>
          <div className="clay-inset px-3 py-2 flex items-center gap-2">
            <Flame className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <div className="min-w-0">
              <div className="text-[10px] text-muted">Streak / Today</div>
              <div className="font-mono font-bold text-primary truncate">
                {snapshot.streakDays}d · {snapshot.todayActivityCount}/{snapshot.dailyTarget}
              </div>
            </div>
          </div>
          <div className="clay-inset px-3 py-2 flex items-center gap-2">
            <Compass className="w-3.5 h-3.5 text-accent shrink-0" />
            <div className="min-w-0">
              <div className="text-[10px] text-muted">Weakest Track</div>
              <div className="font-bold text-primary truncate">
                {snapshot.weakestTracks[0]?.name || 'Balanced'} ({snapshot.weakestTracks[0]?.pct ?? 0}%)
              </div>
            </div>
          </div>
          <div className="clay-inset px-3 py-2 flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-accent shrink-0" />
            <div className="min-w-0">
              <div className="text-[10px] text-muted">SM-2 Due · Overdue</div>
              <div className="font-mono font-bold text-primary truncate">
                {snapshot.dueSm2Items.length} due · {snapshot.overdueTasksCount} late
              </div>
            </div>
          </div>
        </div>

        {/* Starter Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          {STARTER_PROMPTS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => sendMessage(chip)}
              disabled={loading}
              className="clay-pill px-3 py-1.5 text-[11px] font-bold text-primary hover:text-accent cursor-pointer disabled:opacity-50 text-left"
            >
              {chip}
            </button>
          ))}
        </div>
      </section>

      {/* Conversation Thread + Input */}
      <section
        className={
          variant === 'page'
            ? 'clay-card p-5 flex flex-col gap-4'
            : 'flex-1 flex flex-col min-h-0 gap-3'
        }
      >
        <div
          className={
            variant === 'page'
              ? 'min-h-[340px] max-h-[520px] overflow-y-auto space-y-3 pr-1'
              : 'flex-1 overflow-y-auto space-y-3 pr-1'
          }
        >
          {messages.length === 0 ? (
            <div className="clay-inset p-5 text-xs text-muted space-y-2">
              <div className="font-display text-sm font-extrabold text-primary">
                Your Prep Strategist Across Every View
              </div>
              <p className="leading-relaxed">
                Ask me what to focus on today, which blind spots are slowing down your mocks,
                how your solved tracks compare against your Job Tracker JDs, or ask me to
                schedule revision blocks directly onto your Master Calendar.
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isAssistant = msg.role === 'assistant';
              return (
                <div
                  key={msg.id}
                  className={`rounded-2xl p-3.5 sm:p-4 text-xs space-y-2.5 ${
                    isAssistant
                      ? 'clay-inset text-primary'
                      : 'bg-accent/12 border border-accent/30 text-primary ml-auto max-w-[92%]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
                    <span className="font-bold text-accent flex items-center gap-1.5">
                      {isAssistant ? (
                        <>
                          <Bot className="w-3.5 h-3.5" />
                          <span>Workspace Agent</span>
                        </>
                      ) : (
                        <span>You</span>
                      )}
                    </span>
                    {msg.modelUsed && (
                      <span className="font-mono text-muted">{msg.modelUsed}</span>
                    )}
                  </div>

                  <div className="text-primary/95">{renderMarkdownLite(msg.content)}</div>

                  {isAssistant && msg.actions && msg.actions.length > 0 && (
                    <div className="pt-2.5 border-t border-subtle/70 flex flex-wrap items-center gap-2">
                      {msg.actions.map((act) => {
                        const done = Boolean(executedIds[act.id]);
                        return (
                          <button
                            key={act.id}
                            type="button"
                            onClick={() => handleActionClick(act)}
                            className={`clay-pill px-2.5 py-1.5 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                              done
                                ? 'text-emerald-700 dark:text-emerald-400 border-emerald-500/40'
                                : 'text-primary hover:text-accent'
                            }`}
                          >
                            {renderActionIcon(act, done)}
                            <span>
                              {done
                                ? act.type === 'add-calendar'
                                  ? 'Added to Calendar ✓'
                                  : 'Saved to Knowledge Base ✓'
                                : act.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}

          {loading && (
            <div className="clay-inset p-3.5 text-xs text-muted flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-accent" />
              <span>Reviewing your Study Plan, Calendar, JD gaps, and SM-2 queue...</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const val = inputVal.trim();
            if (!val) return;
            setInputVal('');
            sendMessage(val);
          }}
          className="flex flex-wrap sm:flex-nowrap items-center gap-2 pt-2 border-t border-subtle/70"
        >
          <input
            type="text"
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            placeholder="Ask any DE concept (S2/H3, Spark skew, SCD2), debug SQL/Python, or plan today's prep..."
            aria-label="Ask DataForge Workspace Agent"
            className="flex-1 min-w-[200px] px-3.5 py-2.5 text-xs rounded-full clay-inset text-primary placeholder:text-muted focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !inputVal.trim()}
            className="clay-btn-coral px-4 py-2.5 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Ask Agent</span>
          </button>
        </form>
      </section>
    </div>
  );
};
