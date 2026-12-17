import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  KEYBOARD_SHORTCUTS,
  loadShortcutsOsMode,
  saveShortcutsOsMode,
  SHORTCUT_CATEGORIES,
  ShortcutCategoryId,
  ShortcutItem,
  ShortcutsOsMode,
} from '../data/keyboardShortcuts';
import {
  ArrowLeft,
  Code2,
  ExternalLink,
  Keyboard,
  Layers,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';

interface KeyboardShortcutsContentProps {
  variant: 'page' | 'modal';
  onReturnPrevious?: () => void;
  previousLabel?: string;
  onOpenFullPage?: () => void;
  onCloseModal?: () => void;
}

const CATEGORY_ICONS: Record<ShortcutCategoryId, React.ComponentType<{ className?: string }>> = {
  editor: Code2,
  navigation: Layers,
  global: Sparkles,
};

const KeycapChordGroup: React.FC<{
  chords: string[][];
  compact?: boolean;
}> = ({ chords, compact = false }) => {
  return (
    <div className="flex flex-wrap items-center justify-end gap-1 shrink-0">
      {chords.map((chord, chordIdx) => (
        <React.Fragment key={`chord-${chordIdx}`}>
          {chordIdx > 0 && (
            <span className="text-[10.5px] font-bold text-muted px-0.5 select-none">/</span>
          )}
          <span className="inline-flex items-center gap-1">
            {chord.map((keyLabel, keyIdx) => (
              <React.Fragment key={`key-${chordIdx}-${keyIdx}`}>
                {keyIdx > 0 && (
                  <span className="text-[10px] font-bold text-muted select-none">+</span>
                )}
                <kbd
                  className={`kbd-chip ${compact ? 'kbd-chip-sm' : ''} ${
                    keyLabel === 'Ctrl' ||
                    keyLabel === '⌘' ||
                    keyLabel === 'Alt' ||
                    keyLabel === '⌥' ||
                    keyLabel === '?'
                      ? 'kbd-chip-accent'
                      : ''
                  }`}
                >
                  {keyLabel}
                </kbd>
              </React.Fragment>
            ))}
          </span>
        </React.Fragment>
      ))}
    </div>
  );
};

const KeyboardShortcutsContent: React.FC<KeyboardShortcutsContentProps> = ({
  variant,
  onReturnPrevious,
  previousLabel,
  onOpenFullPage,
  onCloseModal,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [osMode, setOsMode] = useState<ShortcutsOsMode>(() => loadShortcutsOsMode());
  const filterInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (variant === 'modal') {
      const t = window.setTimeout(() => filterInputRef.current?.focus(), 40);
      return () => window.clearTimeout(t);
    }
  }, [variant]);

  const handleChangeOsMode = (next: ShortcutsOsMode) => {
    setOsMode(next);
    saveShortcutsOsMode(next);
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredByCategory = useMemo(() => {
    const grouped: Record<ShortcutCategoryId, ShortcutItem[]> = {
      editor: [],
      navigation: [],
      global: [],
    };

    for (const item of KEYBOARD_SHORTCUTS) {
      const activeChords = osMode === 'mac' ? item.chordsMac : item.chordsCtrl;
      if (normalizedQuery) {
        const keyText = [...item.chordsCtrl.flat(), ...item.chordsMac.flat()]
          .join(' ')
          .toLowerCase();
        const catTitle =
          SHORTCUT_CATEGORIES.find((c) => c.id === item.category)?.title.toLowerCase() || '';
        const matches =
          item.action.toLowerCase().includes(normalizedQuery) ||
          item.detail.toLowerCase().includes(normalizedQuery) ||
          keyText.includes(normalizedQuery) ||
          catTitle.includes(normalizedQuery) ||
          activeChords.some((ch) => ch.join('+').toLowerCase().includes(normalizedQuery));
        if (!matches) continue;
      }
      grouped[item.category].push(item);
    }

    return grouped;
  }, [normalizedQuery, osMode]);

  const totalMatches =
    filteredByCategory.editor.length +
    filteredByCategory.navigation.length +
    filteredByCategory.global.length;

  return (
    <div className="space-y-4">
      {/* Header + Live Search Filter + OS Keycap Toggle */}
      <section className="clay-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-secondary border border-subtle flex items-center justify-center shrink-0">
              <Keyboard className="w-5 h-5 text-accent" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-extrabold text-primary leading-tight">
                Keyboard Shortcuts
              </h1>
              <p className="text-xs text-muted mt-0.5">
                Fast workspace execution, fixture switching, and global navigation across DataForge DE.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {variant === 'page' && onReturnPrevious && (
              <button
                type="button"
                onClick={onReturnPrevious}
                className="clay-pill px-3 py-1.5 text-xs font-bold text-primary inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-accent" />
                <span>{previousLabel ? `Back to ${previousLabel}` : 'Previous View'}</span>
                <kbd className="kbd-chip kbd-chip-sm ml-0.5">Esc</kbd>
              </button>
            )}

            {variant === 'modal' && onOpenFullPage && (
              <button
                type="button"
                onClick={onOpenFullPage}
                className="clay-pill px-3 py-1.5 text-xs font-bold text-primary inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5 text-accent" />
                <span>Open Full Page</span>
              </button>
            )}

            {variant === 'modal' && onCloseModal && (
              <button
                type="button"
                onClick={onCloseModal}
                aria-label="Close Keyboard Shortcuts Overlay"
                className="clay-icon-btn w-8 h-8 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Search Input + OS Keycap Toggle Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={filterInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter shortcuts by action or key..."
              aria-label="Filter shortcuts by action or key"
              className="w-full h-[38px] pl-10 pr-9 rounded-full bg-secondary border border-subtle text-xs font-medium text-primary placeholder:text-muted focus:outline-none focus:border-accent transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear shortcut filter"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full flex items-center justify-center text-muted hover:text-primary cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div
            role="group"
            aria-label="Operating System Keycap Style"
            className="clay-inset p-1 rounded-full inline-flex items-center gap-1 self-start md:self-auto shrink-0"
          >
            <button
              type="button"
              onClick={() => handleChangeOsMode('ctrl')}
              aria-pressed={osMode === 'ctrl'}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                osMode === 'ctrl'
                  ? 'clay-btn-coral'
                  : 'text-muted hover:text-primary'
              }`}
            >
              Windows / Linux (Ctrl)
            </button>
            <button
              type="button"
              onClick={() => handleChangeOsMode('mac')}
              aria-pressed={osMode === 'mac'}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                osMode === 'mac'
                  ? 'clay-btn-coral'
                  : 'text-muted hover:text-primary'
              }`}
            >
              macOS (⌘)
            </button>
          </div>
        </div>
      </section>

      {/* 3 Clean Bento Category Cards */}
      {totalMatches === 0 ? (
        <div className="clay-card p-8 text-center space-y-2.5">
          <p className="text-sm font-bold text-primary">
            No shortcuts match &ldquo;{searchQuery.trim()}&rdquo;
          </p>
          <p className="text-xs text-muted">
            Try searching by key name (Enter, Alt, Tab, Esc) or action (run, comment, mentor, search).
          </p>
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="clay-pill px-3.5 py-1.5 text-xs font-bold text-accent cursor-pointer"
          >
            Reset Filter
          </button>
        </div>
      ) : (
        <div
          className={`grid grid-cols-1 gap-4 items-start ${
            variant === 'page' ? 'xl:grid-cols-3' : 'lg:grid-cols-3'
          }`}
        >
          {SHORTCUT_CATEGORIES.map((category) => {
            const items = filteredByCategory[category.id];
            if (items.length === 0) return null;
            const CategoryIcon = CATEGORY_ICONS[category.id];

            return (
              <section
                key={category.id}
                aria-label={category.title}
                className="clay-card p-4 sm:p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-subtle">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-xl bg-secondary border border-subtle flex items-center justify-center shrink-0">
                      <CategoryIcon className="w-4 h-4 text-accent" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="font-display text-sm font-extrabold text-primary leading-snug">
                        {category.title}
                      </h2>
                      <p className="text-[11px] text-muted leading-snug mt-0.5">
                        {category.subtitle}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-[11px] font-bold text-muted tabular-nums shrink-0 pt-0.5">
                    {items.length}
                  </span>
                </div>

                <ul className="space-y-2">
                  {items.map((item) => {
                    const chords = osMode === 'mac' ? item.chordsMac : item.chordsCtrl;
                    return (
                      <li
                        key={item.id}
                        className="clay-inset px-3 py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="text-xs font-bold text-primary leading-snug">
                            {item.action}
                          </div>
                          <div className="text-[11px] text-muted leading-snug">
                            {item.detail}
                          </div>
                        </div>
                        <KeycapChordGroup chords={chords} compact={variant === 'modal'} />
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      {/* Safety & Double-Run Protection Inline Note */}
      <div className="clay-inset px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-muted min-w-0">
          <ShieldCheck className="w-4 h-4 text-accent shrink-0" />
          <span>
            Editor execution shortcuts automatically guard against double-runs while a query or test suite is executing, and workspace hotkeys never hijack typing inside search inputs or AI chat boxes.
          </span>
        </div>
        <span className="text-[11px] font-semibold text-muted whitespace-nowrap">
          Press <kbd className="kbd-chip kbd-chip-sm mx-0.5">?</kbd> anytime ·{' '}
          <kbd className="kbd-chip kbd-chip-sm mx-0.5">Esc</kbd> to return
        </span>
      </div>
    </div>
  );
};

interface KeyboardShortcutsViewProps {
  onReturnPrevious: () => void;
  previousLabel?: string;
}

export const KeyboardShortcutsView: React.FC<KeyboardShortcutsViewProps> = ({
  onReturnPrevious,
  previousLabel,
}) => {
  return (
    <KeyboardShortcutsContent
      variant="page"
      onReturnPrevious={onReturnPrevious}
      previousLabel={previousLabel}
    />
  );
};

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenFullPage: () => void;
}

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({
  isOpen,
  onClose,
  onOpenFullPage,
}) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard Shortcuts Quick Reference"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/45 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-6xl max-h-[88vh] overflow-y-auto rounded-[20px] bg-canvas border border-subtle p-4 sm:p-5 shadow-2xl"
      >
        <KeyboardShortcutsContent
          variant="modal"
          onCloseModal={onClose}
          onOpenFullPage={onOpenFullPage}
        />
      </div>
    </div>
  );
};
