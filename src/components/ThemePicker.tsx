import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Palette } from 'lucide-react';
import {
  EditorThemeMode,
  getThemePreset,
  THEME_PRESETS,
  ThemeId,
} from '../data/themes';

export function ThemePickerPopover({
  themeId,
  editorTheme,
  onSelectTheme,
  onSelectEditorTheme,
}: {
  themeId: ThemeId;
  editorTheme: EditorThemeMode;
  onSelectTheme: (id: ThemeId) => void;
  onSelectEditorTheme: (mode: EditorThemeMode) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const active = getThemePreset(themeId);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Switch theme"
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-panel-hover)] whitespace-nowrap shrink-0 cursor-pointer"
      >
        <span
          className="h-2.5 w-2.5 rounded-full border border-black/15 shrink-0"
          style={{ backgroundColor: active.swatches.accent }}
        />
        <Palette className="h-3.5 w-3.5 text-[var(--text-secondary)] hidden sm:block" />
        <span className="hidden md:inline">{active.shortName}</span>
        <ChevronDown className="h-3 w-3 text-[var(--text-muted)]" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-1.5 w-[272px] rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2 shadow-xl"
        >
          <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Theme Presets
          </div>
          <div className="space-y-1">
            {THEME_PRESETS.map((preset) => {
              const selected = preset.id === active.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectTheme(preset.id)}
                  className={`flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[var(--accent-primary)]/15 text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-panel-hover)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="flex items-center overflow-hidden rounded border border-[var(--border-strong)] shrink-0">
                      <span className="h-3.5 w-2.5" style={{ backgroundColor: preset.swatches.canvas }} />
                      <span className="h-3.5 w-2.5" style={{ backgroundColor: preset.swatches.panel }} />
                      <span className="h-3.5 w-2.5" style={{ backgroundColor: preset.swatches.accent }} />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate font-medium text-[var(--text-primary)]">{preset.name}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[10px] uppercase text-[var(--text-muted)]">{preset.mode}</span>
                    {selected && <Check className="h-3.5 w-3.5 text-[var(--accent-primary)]" />}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-2 border-t border-[var(--border-subtle)] pt-2 px-1 space-y-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Editor Theme
            </div>
            <div className="grid grid-cols-2 gap-1">
              {([
                { id: 'vs-dark', label: 'Dark (VS Code)' },
                { id: 'match', label: 'Match Page' },
              ] as const).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSelectEditorTheme(opt.id)}
                  className={`rounded border px-2 py-1 text-[11px] font-medium cursor-pointer ${
                    editorTheme === opt.id
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-ink)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
