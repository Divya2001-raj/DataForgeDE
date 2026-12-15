import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  askQuestionMentor,
  QuestionMentorContext,
  QuestionMentorMode,
} from '../services/aiAgentsService';
import { StudyNote, TrackId } from '../types/platform';
import { useAvatarAsset } from '../hooks/useAvatarAsset';
import {
  ArrowRight,
  BookmarkPlus,
  BookOpen,
  Bot,
  CalendarPlus,
  Check,
  ChevronUp,
  Code2,
  Compass,
  Database,
  HelpCircle,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';

export interface QuestionMentorQuickChip {
  mode: QuestionMentorMode;
  label: string;
  prompt: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const QUESTION_MENTOR_CHIPS: QuestionMentorQuickChip[] = [
  {
    mode: 'word-by-word',
    label: 'Word-by-word meaning',
    prompt:
      'Break down every key phrase and clause in this question word-by-word and translate what each requires.',
    icon: BookOpen,
  },
  {
    mode: 'concept-syntax',
    label: 'Concept & syntax',
    prompt:
      'Explain the core Data Engineering concept, key types, and clean syntax / dialect pattern used here.',
    icon: Code2,
  },
  {
    mode: 'data-model',
    label: 'Data model',
    prompt:
      'Explain the target output grain, entities/keys, relationships, and NULL/CDC/skew edge cases in this data model.',
    icon: Database,
  },
  {
    mode: 'debug',
    label: 'Debug my code',
    prompt:
      'Inspect my current code/query, selected option, and latest sandbox error to explain why it failed.',
    icon: Wrench,
  },
  {
    mode: 'hint',
    label: 'Hint only',
    prompt:
      'Give me a progressive non-spoiler hint only—do not reveal the full solution.',
    icon: HelpCircle,
  },
  {
    mode: 'approach',
    label: 'How a DE approaches this',
    prompt:
      'Walk through clarifying questions, edge cases, step-by-step DE approach, and target complexity.',
    icon: Compass,
  },
  {
    mode: 'next-step',
    label: 'How this connects to next step',
    prompt:
      'Explain how my solution, grain, or algorithm here feeds directly into the next step of this domain Project Arc.',
    icon: ArrowRight,
  },
];

interface MentorMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mode: QuestionMentorMode;
  modelUsed?: string;
  isLiveGemini?: boolean;
  createdAt: string;
}

const MENTOR_CHATS_STORAGE_KEY = 'dataforge_question_mentor_chats_v1';

function loadMentorChats(): Record<string, MentorMessage[]> {
  try {
    const raw = localStorage.getItem(MENTOR_CHATS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, MentorMessage[]>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveMentorChatForQuestion(questionId: string, messages: MentorMessage[]): void {
  try {
    const all = loadMentorChats();
    all[questionId] = messages.slice(-20);
    // Cap stored threads at 80 most recent questions to stay comfortably under localStorage limits
    const keys = Object.keys(all);
    if (keys.length > 80) {
      delete all[keys[0]];
    }
    localStorage.setItem(MENTOR_CHATS_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // ignore quota errors
  }
}

function renderInlineSegments(text: string): React.ReactNode {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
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

      if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
        const tableLines: string[] = [];
        while (i < lines.length && lines[i].trim().startsWith('|')) {
          tableLines.push(lines[i].trim());
          i += 1;
        }
        const parsedRows = tableLines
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
          <div
            key={`h4-${bIdx}-${i}`}
            className="font-display text-xs font-extrabold text-accent pt-1.5"
          >
            {renderInlineSegments(trimmed.slice(5))}
          </div>
        );
      } else if (trimmed.startsWith('### ')) {
        elements.push(
          <div
            key={`h3-${bIdx}-${i}`}
            className="font-display text-[13px] font-extrabold text-primary pt-1"
          >
            {renderInlineSegments(trimmed.slice(4))}
          </div>
        );
      } else if (trimmed.startsWith('## ')) {
        elements.push(
          <div
            key={`h2-${bIdx}-${i}`}
            className="font-display text-sm font-extrabold text-primary pt-1"
          >
            {renderInlineSegments(trimmed.slice(3))}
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
        const numMatch = trimmed.match(/^(\d+\.)\s+(.*)$/);
        elements.push(
          <div key={`ol-${bIdx}-${i}`} className="flex items-start gap-2 pl-1">
            <span className="font-mono font-bold text-accent shrink-0">
              {numMatch?.[1]}
            </span>
            <span className="flex-1 leading-relaxed">
              {renderInlineSegments(numMatch?.[2] || trimmed)}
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

interface QuestionMentorQuickBarProps {
  onSelectChip: (mode: QuestionMentorMode, prompt: string) => void;
  activeMode?: QuestionMentorMode | null;
  compact?: boolean;
}

export const QuestionMentorQuickBar: React.FC<QuestionMentorQuickBarProps> = ({
  onSelectChip,
  activeMode,
  compact = false,
}) => (
  <div className="flex flex-wrap items-center gap-1.5">
    <span className="text-[11px] font-bold text-muted flex items-center gap-1 mr-1 whitespace-nowrap">
      <Sparkles className="w-3.5 h-3.5 text-accent" />
      <span>AI Mentor:</span>
    </span>
    {QUESTION_MENTOR_CHIPS.map((chip) => {
      const Icon = chip.icon;
      const isCurrent = activeMode === chip.mode;
      return (
        <button
          key={chip.mode}
          type="button"
          onClick={() => onSelectChip(chip.mode, chip.prompt)}
          className={`px-2.5 ${compact ? 'py-1' : 'py-1.5'} text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
            isCurrent
              ? 'clay-btn-teal'
              : 'clay-pill text-primary hover:text-accent'
          }`}
        >
          <Icon className="w-3 h-3 shrink-0" />
          <span>{chip.label}</span>
        </button>
      );
    })}
  </div>
);

export interface QuestionMentorTrigger {
  mode: QuestionMentorMode;
  prompt: string;
  seq: number;
}

interface QuestionMentorPanelProps {
  isOpen: boolean;
  onClose: () => void;
  context: QuestionMentorContext;
  pendingTrigger?: QuestionMentorTrigger | null;
  onConsumeTrigger?: () => void;
  onSavePersonalNote: (note: StudyNote) => void;
  onScheduleRevisionReminder: (payload: {
    questionId: string;
    title: string;
    trackId: TrackId;
    summary: string;
  }) => void;
}

export const QuestionMentorPanel: React.FC<QuestionMentorPanelProps> = ({
  isOpen,
  onClose,
  context,
  pendingTrigger,
  onConsumeTrigger,
  onSavePersonalNote,
  onScheduleRevisionReminder,
}) => {
  const [messages, setMessages] = useState<MentorMessage[]>(() => {
    const saved = loadMentorChats();
    return saved[context.questionId] || [];
  });
  const [inputVal, setInputVal] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeChipMode, setActiveChipMode] = useState<QuestionMentorMode | null>(null);
  const [savedReplyIds, setSavedReplyIds] = useState<Record<string, boolean>>({});
  const [scheduledReplyIds, setScheduledReplyIds] = useState<Record<string, boolean>>({});
  const {
    avatarUrl,
    mascotEnabled,
    imgFailed: mascotImgFailed,
    setImgFailed: setMascotImgFailed,
    toggleMascotBadge,
  } = useAvatarAsset();

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const lastConsumedSeqRef = useRef<number>(0);

  // Sync per-question isolated thread when switching questions
  useEffect(() => {
    const saved = loadMentorChats();
    setMessages(saved[context.questionId] || []);
    setActiveChipMode(null);
    setSavedReplyIds({});
    setScheduledReplyIds({});
  }, [context.questionId]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [messages, loading, isOpen]);

  const sendPrompt = useCallback(
    async (mode: QuestionMentorMode, promptText: string) => {
      const cleanPrompt = promptText.trim();
      if (!cleanPrompt || loading) return;

      const userMsg: MentorMessage = {
        id: `qm-u-${Date.now()}`,
        role: 'user',
        content: cleanPrompt,
        mode,
        createdAt: new Date().toISOString(),
      };

      const nextHistory = [...messages, userMsg];
      setMessages(nextHistory);
      saveMentorChatForQuestion(context.questionId, nextHistory);
      setActiveChipMode(mode);
      setLoading(true);

      const res = await askQuestionMentor({
        messages: nextHistory.slice(-10).map((m) => ({ role: m.role, content: m.content })),
        mode,
        context,
      });

      const assistantMsg: MentorMessage = {
        id: `qm-a-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        mode,
        modelUsed: res.modelUsed,
        isLiveGemini: res.isLiveGemini,
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) => {
        const updated = [...prev, assistantMsg];
        saveMentorChatForQuestion(context.questionId, updated);
        return updated;
      });
      setLoading(false);
    },
    [context, loading, messages]
  );

  // Consume external quick-chip or debug trigger
  useEffect(() => {
    if (!isOpen || !pendingTrigger) return;
    if (pendingTrigger.seq === lastConsumedSeqRef.current) return;
    lastConsumedSeqRef.current = pendingTrigger.seq;
    sendPrompt(pendingTrigger.mode, pendingTrigger.prompt);
    onConsumeTrigger?.();
  }, [isOpen, pendingTrigger, onConsumeTrigger, sendPrompt]);

  if (!isOpen) return null;

  const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant');

  return (
    <section
      aria-label="Per-Question AI Mentor"
      className="clay-card p-4 sm:p-5 space-y-3.5 border border-accent/25"
    >
      {/* Header & Live Question Context Awareness Pills */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-subtle">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          {mascotEnabled && !mascotImgFailed ? (
            <div
              className="w-8 h-8 rounded-xl border border-[var(--rim-highlight)] overflow-hidden shrink-0 bg-card"
              style={{ boxShadow: 'var(--clay-shadow-pill)' }}
            >
              <img
                src={avatarUrl}
                alt="DataForge AI Mentor Mascot"
                onError={() => setMascotImgFailed(true)}
                className="w-full h-full object-cover"
              />
            </div>
          ) : (
            <span className="w-8 h-8 rounded-xl bg-accent/15 text-accent flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4" />
            </span>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-sm font-extrabold text-primary">
                AI Question Mentor
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-secondary border border-subtle text-[10px] font-bold text-accent whitespace-nowrap">
                {lastAssistant?.isLiveGemini ? 'Live Gemini' : 'Context-Aware Ready'}
              </span>
            </div>
            <p className="text-[11px] text-muted truncate max-w-[520px]">
              Aware of: <strong className="text-primary">{context.title}</strong>
              {context.domainLabel ? ` · ${context.domainLabel}` : ''}
              {context.dataFormatLabel ? ` · ${context.dataFormatLabel}` : ''}
              {context.tableSchemas ? ' · Schemas' : ''}
              {context.userCodeOrQuery ? ' · Your Code' : ''}
              {context.selectedMcqOption ? ` · Choice ${context.selectedMcqOption}` : ''}
              {context.executionErrorOrResult ? ' · Run Output' : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => toggleMascotBadge()}
            title={mascotEnabled ? 'Switch to Bot icon badge' : 'Show Husky mascot badge'}
            aria-pressed={mascotEnabled}
            className="clay-pill px-2 py-1 text-[10.5px] font-bold text-muted hover:text-primary cursor-pointer"
          >
            {mascotEnabled ? 'Mascot On' : 'Mascot Off'}
          </button>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setMessages([]);
                saveMentorChatForQuestion(context.questionId, []);
                setActiveChipMode(null);
              }}
              title="Clear chat for this question"
              className="clay-pill px-2.5 py-1 text-[11px] font-bold text-muted hover:text-primary inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Collapse AI Question Mentor"
            className="clay-pill px-2.5 py-1 text-[11px] font-bold text-muted hover:text-primary inline-flex items-center gap-1 cursor-pointer"
          >
            <ChevronUp className="w-3.5 h-3.5" />
            <span>Hide</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Question Mentor"
            className="clay-pill p-1 text-muted hover:text-primary cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Quick Prompt Chips */}
      <QuestionMentorQuickBar
        compact
        activeMode={activeChipMode}
        onSelectChip={(mode, prompt) => sendPrompt(mode, prompt)}
      />

      {/* Conversation Thread */}
      <div className="max-h-[340px] overflow-y-auto space-y-3 pr-1">
        {messages.length === 0 ? (
          <div className="clay-inset p-4 text-xs text-muted space-y-1.5">
            <div className="font-bold text-primary">
              Ready to coach you on “{context.title}”
            </div>
            <p className="leading-relaxed">
              Pick any quick chip above (like <strong>Explain from scratch</strong> or{' '}
              <strong>Hint only</strong>) or type a specific question below. I automatically read
              this problem’s tables, sample rows, your active code/option, and sandbox errors.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isAssistant = msg.role === 'assistant';
            const noteSaved = Boolean(savedReplyIds[msg.id]);
            const revScheduled = Boolean(scheduledReplyIds[msg.id]);

            return (
              <div
                key={msg.id}
                className={`rounded-2xl p-3.5 text-xs space-y-2.5 ${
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
                        <span>AI Mentor</span>
                      </>
                    ) : (
                      <span>You</span>
                    )}
                  </span>
                  {msg.modelUsed && (
                    <span className="font-mono text-muted">{msg.modelUsed}</span>
                  )}
                </div>

                <div className="text-primary/90">{renderMarkdownLite(msg.content)}</div>

                {isAssistant && (
                  <div className="pt-2 border-t border-subtle/70 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSavePersonalNote({
                          id: `note-qm-${Date.now()}`,
                          title: `AI Mentor: ${context.title}`,
                          concept: context.concept || context.trackLabel,
                          content: msg.content,
                          createdAt: new Date().toISOString(),
                        });
                        setSavedReplyIds((prev) => ({ ...prev, [msg.id]: true }));
                      }}
                      className={`clay-pill px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                        noteSaved
                          ? 'text-emerald-700 dark:text-emerald-400 border-emerald-500/40'
                          : 'text-primary hover:text-accent'
                      }`}
                    >
                      {noteSaved ? (
                        <Check className="w-3 h-3" />
                      ) : (
                        <BookmarkPlus className="w-3 h-3 text-accent" />
                      )}
                      <span>{noteSaved ? 'Saved to Personal Notes ✓' : 'Save to Personal Notes'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onScheduleRevisionReminder({
                          questionId: context.questionId,
                          title: context.title,
                          trackId: context.trackId,
                          summary: msg.content.slice(0, 180),
                        });
                        setScheduledReplyIds((prev) => ({ ...prev, [msg.id]: true }));
                      }}
                      className={`clay-pill px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                        revScheduled
                          ? 'text-emerald-700 dark:text-emerald-400 border-emerald-500/40'
                          : 'text-primary hover:text-accent'
                      }`}
                    >
                      {revScheduled ? (
                        <Check className="w-3 h-3" />
                      ) : (
                        <CalendarPlus className="w-3 h-3 text-accent" />
                      )}
                      <span>
                        {revScheduled
                          ? 'Scheduled on Master Calendar ✓'
                          : 'Schedule Revision Reminder'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}

        {loading && (
          <div className="clay-inset p-3.5 text-xs text-muted flex items-center gap-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-accent" />
            <span>Analyzing schemas, code, and edge cases for {context.title}...</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Follow-up Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const val = inputVal.trim();
          if (!val) return;
          setInputVal('');
          sendPrompt('general', val);
        }}
        className="flex flex-wrap sm:flex-nowrap items-center gap-2"
      >
        <input
          type="text"
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          placeholder={`Ask a specific question about ${context.title}...`}
          aria-label="Ask AI Question Mentor"
          className="flex-1 min-w-[200px] px-3.5 py-2 text-xs rounded-full clay-inset text-primary placeholder:text-muted focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !inputVal.trim()}
          className="clay-btn-coral px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          <span>Ask Mentor</span>
        </button>
      </form>
    </section>
  );
};
