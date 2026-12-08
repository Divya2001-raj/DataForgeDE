import React, { useMemo } from 'react';
import { Check, Moon, Palette, SlidersHorizontal, Sun } from 'lucide-react';
import { ThemeId } from '../types/platform';
import {
  DEFAULT_DARK_THEME_ID,
  DEFAULT_THEME_ID,
  FONT_PRESETS,
  THEME_OPTIONS,
  ThemeOptionMeta,
} from '../utils/storage';

interface ThemeSwitcherPopoverProps {
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  activeTheme: ThemeId;
  previewTheme: ThemeId | null;
  onSelectTheme: (themeId: ThemeId) => void;
  onOpenStudio: (tab: 'themes' | 'fonts' | 'backup') => void;
}

export const ThemeSwitcherPopover: React.FC<ThemeSwitcherPopoverProps> = ({
  isOpen,
  onToggle,
  onClose,
  activeTheme,
  previewTheme,
  onSelectTheme,
  onOpenStudio,
}) => {
  const effectiveId = previewTheme || activeTheme;
  const activeMeta: ThemeOptionMeta = useMemo(
    () => THEME_OPTIONS.find((t) => t.id === effectiveId) || THEME_OPTIONS[0],
    [effectiveId]
  );

  const pinkThemes = useMemo(
    () => THEME_OPTIONS.filter((t) => t.collection === 'pink'),
    []
  );
  const redThemes = useMemo(
    () => THEME_OPTIONS.filter((t) => t.collection === 'red'),
    []
  );
  const paletteThemes = useMemo(
    () => THEME_OPTIONS.filter((t) => t.collection === 'palette'),
    []
  );

  const handleQuickLightDark = () => {
    if (activeMeta.isDark) {
      onSelectTheme(DEFAULT_THEME_ID);
    } else {
      onSelectTheme(DEFAULT_DARK_THEME_ID);
    }
  };

  const renderThemeRow = (t: ThemeOptionMeta) => {
    const selected = t.id === effectiveId;
    return (
      <button
        key={t.id}
        type="button"
        onClick={() => {
          onSelectTheme(t.id);
          onClose();
        }}
        className={`w-full px-2.5 py-1.5 rounded-2xl text-left flex items-center justify-between gap-2 transition-all cursor-pointer border ${
          selected
            ? 'clay-pill-active font-bold'
            : 'bg-secondary/65 border-subtle hover:border-accent/60 text-primary'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex items-center -space-x-1 shrink-0">
            {t.palette.map((hex, i) => (
              <span
                key={`${t.id}-sw-${i}`}
                className={`w-3 h-3 rounded-full border ${
                  t.isDark ? 'border-white/25' : 'border-black/15'
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
          <span className="truncate text-[11.5px] font-semibold text-primary">
            {t.name}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {t.isDark && (
            <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-card border border-subtle text-muted">
              Dark
            </span>
          )}
          {selected && <Check className="w-3.5 h-3.5 text-accent shrink-0" />}
        </div>
      </button>
    );
  };

  return (
    <div className="relative">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={handleQuickLightDark}
          title={
            activeMeta.isDark
              ? 'Switch to Pink Light (Soft Blush Pink)'
              : 'Switch to Pink Dark (Pink & Midnight)'
          }
          aria-label={
            activeMeta.isDark
              ? 'Switch to Pink Light theme'
              : 'Switch to Pink Dark theme'
          }
          className="clay-icon-btn cursor-pointer shrink-0"
        >
          {activeMeta.isDark ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4 text-accent" />
          )}
        </button>

        <button
          type="button"
          onClick={onToggle}
          aria-label="Open 22-Theme Selector"
          aria-expanded={isOpen}
          title={`Active theme: ${activeMeta.name}`}
          className={`h-[40px] px-3 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all ${
            isOpen || previewTheme ? 'clay-pill-active' : 'clay-pill text-primary'
          }`}
        >
          <span className="flex items-center -space-x-1 shrink-0">
            <span
              className="w-2.5 h-2.5 rounded-full border border-black/15"
              style={{ backgroundColor: activeMeta.canvas }}
            />
            <span
              className="w-2.5 h-2.5 rounded-full border border-black/15"
              style={{ backgroundColor: activeMeta.primaryColor }}
            />
            <span
              className="w-2.5 h-2.5 rounded-full border border-black/15"
              style={{ backgroundColor: activeMeta.accent }}
            />
          </span>
          <Palette className="w-3.5 h-3.5 text-accent hidden sm:inline shrink-0" />
          <span className="hidden lg:inline max-w-[130px] truncate">
            {activeMeta.name.replace(' (Default Light)', '').replace(' (Default Dark)', '')}
          </span>
          <span className="lg:hidden">Themes</span>
        </button>
      </div>

      {isOpen && (
        <div className="absolute right-0 mt-2.5 w-[336px] sm:w-[376px] max-h-[82vh] overflow-y-auto clay-card z-50 p-4 space-y-3.5 text-xs">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-subtle">
            <div>
              <div className="font-display text-sm font-extrabold text-primary">
                22 UI Themes
              </div>
              <div className="text-[11px] text-muted">
                Pink Light/Dark default · Red UI · Color Palettes
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenStudio('themes');
              }}
              className="clay-pill px-2.5 py-1 text-[11px] font-bold text-accent flex items-center gap-1 cursor-pointer shrink-0"
            >
              <SlidersHorizontal className="w-3 h-3" />
              <span>Studio</span>
            </button>
          </div>

          {/* Default Pink Light & Dark Quick Pair */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                onSelectTheme(DEFAULT_THEME_ID);
                onClose();
              }}
              className={`px-2.5 py-2 rounded-2xl border text-left flex items-center gap-2 transition-all cursor-pointer ${
                effectiveId === DEFAULT_THEME_ID
                  ? 'clay-pill-active font-bold'
                  : 'bg-secondary/65 border-subtle hover:border-accent/60 text-primary'
              }`}
            >
              <Sun className="w-3.5 h-3.5 text-accent shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] font-bold truncate">Pink Light</div>
                <div className="text-[9.5px] text-muted truncate">Soft Blush Pink</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => {
                onSelectTheme(DEFAULT_DARK_THEME_ID);
                onClose();
              }}
              className={`px-2.5 py-2 rounded-2xl border text-left flex items-center gap-2 transition-all cursor-pointer ${
                effectiveId === DEFAULT_DARK_THEME_ID
                  ? 'clay-pill-active font-bold'
                  : 'bg-secondary/65 border-subtle hover:border-accent/60 text-primary'
              }`}
            >
              <Moon className="w-3.5 h-3.5 text-accent shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] font-bold truncate">Pink Dark</div>
                <div className="text-[9.5px] text-muted truncate">Pink &amp; Midnight</div>
              </div>
            </button>
          </div>

          <div className="space-y-1.5 pt-1 border-t border-subtle">
            <div className="text-[10px] font-bold uppercase tracking-wider text-muted px-1">
              Pink Themes ({pinkThemes.length})
            </div>
            <div className="space-y-1">{pinkThemes.map(renderThemeRow)}</div>
          </div>

          <div className="space-y-1.5 pt-1 border-t border-subtle">
            <div className="text-[10px] font-bold uppercase tracking-wider text-muted px-1">
              Red UI Themes ({redThemes.length})
            </div>
            <div className="space-y-1">{redThemes.map(renderThemeRow)}</div>
          </div>

          <div className="space-y-1.5 pt-1 border-t border-subtle">
            <div className="text-[10px] font-bold uppercase tracking-wider text-muted px-1">
              Color Palettes ({paletteThemes.length})
            </div>
            <div className="space-y-1">{paletteThemes.map(renderThemeRow)}</div>
          </div>

          <div className="pt-2 border-t border-subtle flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenStudio('fonts');
              }}
              className="clay-pill flex-1 py-1.5 px-3 text-[11px] font-bold text-primary cursor-pointer"
            >
              {FONT_PRESETS.length} Fonts
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenStudio('themes');
              }}
              className="clay-btn-coral flex-1 py-1.5 px-3 text-[11px] font-bold cursor-pointer"
            >
              Open Full Studio →
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
