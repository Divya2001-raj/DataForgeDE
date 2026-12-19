import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Filter,
  MessageSquareText,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import {
  QA_CATEGORIES,
  QaCategoryId,
  QaItem,
  QaPriority,
  QaProgressState,
} from '../data/qaBankData';
import { renderCleanText } from './CleanFormattedText';

interface QaBankViewProps {
  items: QaItem[];
  progress: QaProgressState;
  onToggleReviewed: (id: string) => void;
  onToggleBookmark: (id: string) => void;
  onAddCustomQa: (item: Omit<QaItem, 'id' | 'isCustom'>) => void;
  onDeleteCustomQa: (id: string) => void;
  onAddToMistakeVault: (item: QaItem) => void;
}

export const QaBankView: React.FC<QaBankViewProps> = ({
  items,
  progress,
  onToggleReviewed,
  onToggleBookmark,
  onAddCustomQa,
  onDeleteCustomQa,
  onAddToMistakeVault,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<QaCategoryId | 'all' | 'bookmarked'>('all');
  const [priorityFilter, setPriorityFilter] = useState<'All' | QaPriority>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [vaultAddedIds, setVaultAddedIds] = useState<Record<string, boolean>>({});
  const [mobileRailOpen, setMobileRailOpen] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);

  // Add form state
  const [newCategory, setNewCategory] = useState<QaCategoryId>('sql-opt');
  const [newPriority, setNewPriority] = useState<QaPriority>('Must-Know');
  const [newQuestion, setNewQuestion] = useState('');
  const [newSpoken, setNewSpoken] = useState('');
  const [newProbe, setNewProbe] = useState('');
  const [newProbeAns, setNewProbeAns] = useState('');
  const [newSnippet, setNewSnippet] = useState('');

  const reviewedSet = useMemo(() => new Set(progress.reviewedIds), [progress.reviewedIds]);
  const bookmarkedSet = useMemo(() => new Set(progress.bookmarkedIds), [progress.bookmarkedIds]);

  const countsByCategory = useMemo(() => {
    const map: Record<string, { total: number; reviewed: number }> = {};
    for (const cat of QA_CATEGORIES) {
      map[cat.id] = { total: 0, reviewed: 0 };
    }
    for (const it of items) {
      if (!map[it.category]) map[it.category] = { total: 0, reviewed: 0 };
      map[it.category].total += 1;
      if (reviewedSet.has(it.id)) map[it.category].reviewed += 1;
    }
    return map;
  }, [items, reviewedSet]);

  const totalReviewed = useMemo(
    () => items.filter((it) => reviewedSet.has(it.id)).length,
    [items, reviewedSet]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedCategory === 'bookmarked' && !bookmarkedSet.has(item.id)) return false;
      if (
        selectedCategory !== 'all' &&
        selectedCategory !== 'bookmarked' &&
        item.category !== selectedCategory
      ) {
        return false;
      }
      if (priorityFilter !== 'All' && item.priority !== priorityFilter) return false;
      if (!q) return true;
      return (
        item.question.toLowerCase().includes(q) ||
        item.spokenAnswer.toLowerCase().includes(q) ||
        item.followUpProbe.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [items, selectedCategory, priorityFilter, searchQuery, bookmarkedSet]);

  const handleCopySnippet = (id: string, snippet: string) => {
    navigator.clipboard?.writeText(snippet).catch(() => {});
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
  };

  const handleCreateCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuestion.trim() || !newSpoken.trim()) return;
    onAddCustomQa({
      category: newCategory,
      priority: newPriority,
      question: newQuestion.trim(),
      spokenAnswer: newSpoken.trim(),
      followUpProbe: newProbe.trim() || 'How does this behave at 10TB scale?',
      followUpAnswer:
        newProbeAns.trim() || 'Discuss partitioning, skew, idempotency, and cost/SLA trade-offs.',
      codeSnippet: newSnippet.trim() || undefined,
      codeLang: newSnippet.trim() ? 'sql' : undefined,
      tags: ['Custom'],
    });
    setNewQuestion('');
    setNewSpoken('');
    setNewProbe('');
    setNewProbeAns('');
    setNewSnippet('');
    setShowAddModal(false);
  };

  const activeCategoryLabel =
    selectedCategory === 'all'
      ? 'All Categories'
      : selectedCategory === 'bookmarked'
      ? 'Bookmarked Q&As'
      : QA_CATEGORIES.find((c) => c.id === selectedCategory)?.label || 'Q&A Bank';

  const renderCategoryRail = () => (
    <nav className="space-y-1" aria-label="Q&A Categories">
      <button
        type="button"
        onClick={() => {
          setSelectedCategory('all');
          setMobileRailOpen(false);
        }}
        className={`w-full px-2.5 py-2 rounded-xl text-left text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
          selectedCategory === 'all' ? 'font-bold' : 'text-muted hover:text-primary'
        }`}
        style={
          selectedCategory === 'all'
            ? { backgroundColor: 'var(--accent-soft-bg)', color: 'var(--accent-ink)' }
            : undefined
        }
      >
        <span>All Categories</span>
        <span className="font-mono text-[10px] tabular-nums">{items.length}</span>
      </button>

      <button
        type="button"
        onClick={() => {
          setSelectedCategory('bookmarked');
          setMobileRailOpen(false);
        }}
        className={`w-full px-2.5 py-2 rounded-xl text-left text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
          selectedCategory === 'bookmarked' ? 'font-bold' : 'text-muted hover:text-primary'
        }`}
        style={
          selectedCategory === 'bookmarked'
            ? { backgroundColor: 'var(--accent-soft-bg)', color: 'var(--accent-ink)' }
            : undefined
        }
      >
        <span className="inline-flex items-center gap-1.5">
          <Bookmark className="w-3 h-3" />
          <span>Bookmarked</span>
        </span>
        <span className="font-mono text-[10px] tabular-nums">{bookmarkedSet.size}</span>
      </button>

      <div className="my-2 border-t" style={{ borderColor: 'var(--border-hairline)' }} />

      {QA_CATEGORIES.map((cat) => {
        const stats = countsByCategory[cat.id] || { total: 0, reviewed: 0 };
        const isActive = selectedCategory === cat.id;
        return (
          <button
            key={cat.id}
            type="button"
            onClick={() => {
              setSelectedCategory(cat.id);
              setMobileRailOpen(false);
            }}
            title={cat.label}
            className={`w-full px-2.5 py-2 rounded-xl text-left text-[11.5px] leading-snug flex items-start justify-between gap-2 cursor-pointer transition-colors ${
              isActive ? 'font-bold' : 'text-muted hover:text-primary'
            }`}
            style={
              isActive
                ? { backgroundColor: 'var(--accent-soft-bg)', color: 'var(--accent-ink)' }
                : undefined
            }
          >
            <span className="min-w-0 flex-1">{cat.label}</span>
            <span className="font-mono text-[10px] tabular-nums shrink-0 opacity-80 pt-0.5">
              {stats.reviewed}/{stats.total}
            </span>
          </button>
        );
      })}
    </nav>
  );

  return (
    <div className="space-y-4">
      {/* Top Controls Bar */}
      <div className="clay-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <div className="flex items-center gap-2">
            <MessageSquareText className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
            <h2 className="font-display text-lg font-extrabold text-primary">
              DE Interview Q&amp;A Bank
            </h2>
          </div>
          <span
            className="px-2.5 py-1 rounded-full text-[11px] font-bold font-mono tabular-nums border"
            style={{
              backgroundColor: 'var(--accent-soft-bg)',
              borderColor: 'var(--accent-soft-border)',
              color: 'var(--accent-ink)',
            }}
          >
            Reviewed ({totalReviewed} / {items.length})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileRailOpen((v) => !v)}
            className="lg:hidden clay-pill px-3 py-1.5 text-xs font-bold text-primary inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Filter className="w-3.5 h-3.5" />
            <span>Categories</span>
          </button>

          {/* Search */}
          <div className="clay-search-pill flex items-center gap-2 px-3 py-1.5 w-[220px] sm:w-[250px]">
            <Search className="w-3.5 h-3.5 text-muted shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Q&As, tags..."
              className="w-full bg-transparent text-xs text-primary placeholder:text-muted focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-muted hover:text-primary cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Priority Filter */}
          <div className="flex items-center gap-1">
            {(['Must-Know', 'Deep Dive', 'All'] as const).map((p) => {
              const active = priorityFilter === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriorityFilter(p)}
                  className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                    active ? 'btn-submit-primary' : 'clay-pill text-primary'
                  }`}
                >
                  {p}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="btn-submit-primary px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Q&amp;A</span>
          </button>
        </div>
      </div>

      {/* Main Split: Collapsible Left Category Rail (~230px) + Cards */}
      <div className="flex flex-col lg:flex-row gap-4 items-start">
        {/* Mobile Collapsible Rail */}
        {mobileRailOpen && (
          <div className="w-full lg:hidden clay-card p-3 max-h-[320px] overflow-y-auto">
            {renderCategoryRail()}
          </div>
        )}

        {/* Desktop Left Category Rail (~230px) */}
        <aside className="hidden lg:block w-[238px] shrink-0 clay-card p-3 sticky top-4 max-h-[calc(100dvh-110px)] overflow-y-auto">
          {renderCategoryRail()}
        </aside>

        {/* Cards List */}
        <div className="flex-1 min-w-0 w-full space-y-3">
          <div className="flex items-center justify-between px-1 text-xs text-muted">
            <span className="font-bold text-primary">{activeCategoryLabel}</span>
            <span className="font-mono tabular-nums">{filteredItems.length} cards</span>
          </div>

          {filteredItems.length === 0 ? (
            <div className="clay-card p-8 text-center space-y-2 text-xs text-muted">
              <div className="font-bold text-primary text-sm">No matching Q&amp;A cards</div>
              <p>Try clearing the search query or switching priority to All.</p>
            </div>
          ) : (
            filteredItems.map((item) => {
              const isExpanded = Boolean(expandedIds[item.id]);
              const isReviewed = reviewedSet.has(item.id);
              const isBookmarked = bookmarkedSet.has(item.id);
              const catLabel =
                QA_CATEGORIES.find((c) => c.id === item.category)?.shortLabel || item.category;

              return (
                <article
                  key={item.id}
                  className="clay-card overflow-hidden transition-colors"
                  style={
                    isReviewed
                      ? { borderColor: 'var(--accent-soft-border)' }
                      : undefined
                  }
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                    }
                    className="w-full px-5 py-4 text-left flex items-start justify-between gap-3 cursor-pointer hover:opacity-95"
                  >
                    <div className="space-y-2 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-bold">
                        <span
                          className="px-2 py-0.5 rounded-full border"
                          style={{
                            backgroundColor:
                              item.priority === 'Must-Know'
                                ? 'var(--accent-soft-bg)'
                                : 'var(--bg-surface-muted)',
                            borderColor:
                              item.priority === 'Must-Know'
                                ? 'var(--accent-soft-border)'
                                : 'var(--border-hairline)',
                            color:
                              item.priority === 'Must-Know'
                                ? 'var(--accent-ink)'
                                : 'var(--text-secondary)',
                          }}
                        >
                          {item.priority}
                        </span>
                        <span className="clay-pill px-2 py-0.5 text-muted">{catLabel}</span>
                        {isReviewed && (
                          <span className="px-2 py-0.5 rounded-full text-emerald-700 dark:text-emerald-400 bg-emerald-500/12 inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Reviewed</span>
                          </span>
                        )}
                        {item.isCustom && (
                          <span className="clay-pill px-2 py-0.5 text-muted">Custom</span>
                        )}
                      </div>
                      <h3 className="font-display text-[15px] font-extrabold text-primary leading-snug">
                        {item.question}
                      </h3>
                    </div>
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4 text-muted shrink-0 mt-1" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-muted shrink-0 mt-1" />
                    )}
                  </button>

                  {isExpanded && (
                    <div
                      className="px-5 pb-5 pt-4 border-t space-y-4 text-[13.5px] leading-[1.68]"
                      style={{
                        borderColor: 'var(--border-hairline)',
                        backgroundColor: 'var(--bg-surface-muted)',
                      }}
                    >
                      {/* 1. How to Answer in the Interview */}
                      <div className="space-y-1.5">
                        <div
                          className="text-[11px] font-extrabold uppercase tracking-wider"
                          style={{ color: 'var(--accent-ink)' }}
                        >
                          1. How to Answer in the Interview (~45–90s Spoken)
                        </div>
                        <p className="text-primary">{renderCleanText(item.spokenAnswer)}</p>
                      </div>

                      {/* 2. Follow-Up / Trap to Expect */}
                      <div
                        className="rounded-xl p-3.5 border space-y-1"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-hairline)',
                        }}
                      >
                        <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                          2. Follow-Up / Trap to Expect
                        </div>
                        <div className="font-bold text-primary text-[13px]">
                          “{item.followUpProbe}”
                        </div>
                        <p className="text-muted text-[13px]">
                          {renderCleanText(item.followUpAnswer)}
                        </p>
                      </div>

                      {/* 3. Optional Code / Pattern Snippet */}
                      {item.codeSnippet && (
                        <div
                          className="rounded-xl border overflow-hidden"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-hairline)',
                          }}
                        >
                          <div
                            className="px-3 py-1.5 border-b flex items-center justify-between text-[10.5px]"
                            style={{ borderColor: 'var(--border-hairline)' }}
                          >
                            <span className="font-mono font-bold uppercase text-muted">
                              3. Pattern Snippet ({item.codeLang || 'sql'})
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopySnippet(item.id, item.codeSnippet!)}
                              className="clay-pill px-2 py-0.5 text-[10.5px] font-bold text-primary inline-flex items-center gap-1 cursor-pointer"
                            >
                              {copiedId === item.id ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-600" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                          </div>
                          <pre className="p-3.5 overflow-x-auto text-[12px] font-mono leading-relaxed text-primary">
                            {item.codeSnippet}
                          </pre>
                        </div>
                      )}

                      {/* 4. Quick Actions */}
                      <div
                        className="pt-2 border-t flex flex-wrap items-center justify-between gap-2"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onToggleReviewed(item.id)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                              isReviewed ? 'btn-submit-primary' : 'clay-pill text-primary'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{isReviewed ? 'Reviewed ✓' : 'Mark Reviewed'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onToggleBookmark(item.id)}
                            className={`clay-pill px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                              isBookmarked ? 'text-amber-700 dark:text-amber-400' : 'text-primary'
                            }`}
                          >
                            <Bookmark
                              className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`}
                            />
                            <span>{isBookmarked ? 'Bookmarked' : 'Bookmark'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              onAddToMistakeVault(item);
                              setVaultAddedIds((prev) => ({ ...prev, [item.id]: true }));
                            }}
                            className="clay-pill px-3 py-1.5 text-xs font-bold text-primary inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />
                            <span>
                              {vaultAddedIds[item.id]
                                ? 'Added to Vault ✓'
                                : 'Add to Mistake Vault'}
                            </span>
                          </button>
                        </div>

                        {item.isCustom && (
                          <button
                            type="button"
                            onClick={() => onDeleteCustomQa(item.id)}
                            className="clay-pill px-2.5 py-1.5 text-xs font-bold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </div>

      {/* Add Custom Q&A Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <form
            onSubmit={handleCreateCustom}
            className="clay-card w-full max-w-[560px] max-h-[90vh] overflow-y-auto p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--border-hairline)' }}>
              <h3 className="font-display text-base font-extrabold text-primary">
                Add Custom Interview Q&amp;A
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="clay-pill p-1 text-muted hover:text-primary cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs font-bold text-muted">
                <span>Category</span>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as QaCategoryId)}
                  className="w-full rounded-xl px-3 py-2 text-xs text-primary border"
                  style={{
                    backgroundColor: 'var(--bg-surface-muted)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  {QA_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-xs font-bold text-muted">
                <span>Priority</span>
                <select
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value as QaPriority)}
                  className="w-full rounded-xl px-3 py-2 text-xs text-primary border"
                  style={{
                    backgroundColor: 'var(--bg-surface-muted)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <option value="Must-Know">Must-Know</option>
                  <option value="Deep Dive">Deep Dive</option>
                </select>
              </label>
            </div>

            <label className="block space-y-1 text-xs font-bold text-muted">
              <span>Question *</span>
              <input
                required
                type="text"
                value={newQuestion}
                onChange={(e) => setNewQuestion(e.target.value)}
                placeholder="e.g., How do Iceberg partition transforms avoid full rewrites?"
                className="w-full rounded-xl px-3 py-2 text-xs text-primary border focus:outline-none"
                style={{
                  backgroundColor: 'var(--bg-surface-muted)',
                  borderColor: 'var(--border-hairline)',
                }}
              />
            </label>

            <label className="block space-y-1 text-xs font-bold text-muted">
              <span>How to Answer (Spoken ~45–90s) *</span>
              <textarea
                required
                rows={4}
                value={newSpoken}
                onChange={(e) => setNewSpoken(e.target.value)}
                placeholder="Write a crisp first-person spoken explanation..."
                className="w-full rounded-xl px-3 py-2 text-xs text-primary border resize-y focus:outline-none"
                style={{
                  backgroundColor: 'var(--bg-surface-muted)',
                  borderColor: 'var(--border-hairline)',
                }}
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1 text-xs font-bold text-muted">
                <span>Follow-Up Probe</span>
                <input
                  type="text"
                  value={newProbe}
                  onChange={(e) => setNewProbe(e.target.value)}
                  placeholder="Optional trap question..."
                  className="w-full rounded-xl px-3 py-2 text-xs text-primary border focus:outline-none"
                  style={{
                    backgroundColor: 'var(--bg-surface-muted)',
                    borderColor: 'var(--border-hairline)',
                  }}
                />
              </label>
              <label className="block space-y-1 text-xs font-bold text-muted">
                <span>Follow-Up Answer</span>
                <input
                  type="text"
                  value={newProbeAns}
                  onChange={(e) => setNewProbeAns(e.target.value)}
                  placeholder="Concise answer..."
                  className="w-full rounded-xl px-3 py-2 text-xs text-primary border focus:outline-none"
                  style={{
                    backgroundColor: 'var(--bg-surface-muted)',
                    borderColor: 'var(--border-hairline)',
                  }}
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs font-bold text-muted">
              <span>Code / Pattern Snippet (optional)</span>
              <textarea
                rows={3}
                value={newSnippet}
                onChange={(e) => setNewSnippet(e.target.value)}
                placeholder="Optional SQL/Python/YAML snippet..."
                className="w-full rounded-xl px-3 py-2 font-mono text-xs text-primary border resize-y focus:outline-none"
                style={{
                  backgroundColor: 'var(--bg-surface-muted)',
                  borderColor: 'var(--border-hairline)',
                }}
              />
            </label>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="clay-pill px-4 py-2 text-xs font-bold text-primary cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-submit-primary px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer"
              >
                Save to Q&amp;A Bank
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
