import React, { useMemo } from 'react';
import { Check, Moon, Palette, SlidersHorizontal, Sun } from 'lucide-react';
import {
  CanvasBackdropId,
  ColorFamilyId,
  ColorMode,
  ThemeId,
} from '../types/platform';
import {
  CANVAS_BACKDROP_OPTIONS,
  COLOR_FAMILIES,
  FONT_PRESETS,
  getThemeIdForFamilyAndMode,
  THEME_OPTIONS,
  ThemeOptionMeta,
} from '../utils/storage';

interface ThemeSwitcherPopoverProps {
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  selectedColorFamily: ColorFamilyId;
  colorMode: ColorMode;
  previewTheme: ThemeId | null;
  canvasBackdrop: CanvasBackdropId;
  onSelectColorFamily: (familyId: ColorFamilyId) => void;
  onSetColorMode: (mode: ColorMode) => void;
  onToggleColorMode: () => void;
  onSelectCanvasBackdrop: (backdrop: CanvasBackdropId) => void;
  onOpenStudio: (tab: 'themes' | 'fonts' | 'backup') => void;
}

export const ThemeSwitcherPopover: React.FC<ThemeSwitcherPopoverProps> = ({
  isOpen,
  onToggle,
  onClose,
  selectedColorFamily,
  colorMode,
  previewTheme,
  canvasBackdrop,
  onSelectColorFamily,
  onSetColorMode,
  onToggleColorMode,
  onSelectCanvasBackdrop,
  onOpenStudio,
}) => {
  const effectiveId =
    previewTheme || getThemeIdForFamilyAndMode(selectedColorFamily, colorMode);

  const activeMeta: ThemeOptionMeta = useMemo(
    () => THEME_OPTIONS.find((t) => t.id === effectiveId) || THEME_OPTIONS[0],
    [effectiveId]
  );

  const activeFamilyMeta = useMemo(
    () =>
      COLOR_FAMILIES.find((f) => f.id === activeMeta.familyId) || COLOR_FAMILIES[0],
    [activeMeta.familyId]
  );

  return (
    <div className="relative">
      <div className="flex items-center gap-1.5">
        {/* Independent Light / Dark Mode Toggle (flips active color family only) */}
        <button
          type="button"
          onClick={onToggleColorMode}
          title={
            activeMeta.isDark
              ? `Switch ${activeFamilyMeta.name} to Light Mode`
              : `Switch ${activeFamilyMeta.name} to Dark Mode`
          }
          aria-label={
            activeMeta.isDark
              ? `Switch ${activeFamilyMeta.name} to Light Mode`
              : `Switch ${activeFamilyMeta.name} to Dark Mode`
          }
          className="clay-pill h-[38px] px-2.5 text-xs font-bold text-primary inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          {activeMeta.isDark ? (
            <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          ) : (
            <Moon className="w-3.5 h-3.5 text-accent shrink-0" />
          )}
          <span className="hidden xl:inline text-[11px]">
            {activeMeta.isDark ? 'Dark' : 'Light'}
          </span>
        </button>

        {/* 12 Color Family Palette Picker */}
        <button
          type="button"
          onClick={onToggle}
          aria-label="Open 12 Color Palettes & Light/Dark Theme Switcher"
          aria-expanded={isOpen}
          title={`Palette: ${activeFamilyMeta.name} (${activeMeta.isDark ? 'Dark' : 'Light'})`}
          className={`h-[38px] px-3 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all ${
            isOpen || previewTheme ? 'clay-pill-active text-primary' : 'clay-pill text-primary'
          }`}
        >
          <span className="flex items-center -space-x-1 shrink-0">
            <span
              className="w-2.5 h-2.5 rounded-full border border-black/15"
              style={{ backgroundColor: activeMeta.canvas }}
            />
            <span
              className="w-2.5 h-2.5 rounded-full border border-black/15"
              style={{ backgroundColor: activeMeta.accent }}
            />
          </span>
          <Palette className="w-3.5 h-3.5 text-accent hidden sm:inline shrink-0" />
          <span className="hidden lg:inline max-w-[115px] truncate">
            {activeFamilyMeta.name}
          </span>
          <span className="lg:hidden">Palette</span>
        </button>
      </div>

      {isOpen && (
        <div className="absolute right-0 mt-2.5 w-[332px] sm:w-[376px] max-h-[82vh] overflow-y-auto clay-card z-50 p-4 space-y-3.5 text-xs">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-subtle">
            <div>
              <div className="font-display text-sm font-extrabold text-primary">
                Color Palette &amp; Mode
              </div>
              <div className="text-[11px] text-muted">
                12 paired color families · Light &amp; Dark in every palette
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

          {/* Orthogonal Light / Dark Mode Switch */}
          <div
            role="group"
            aria-label="Theme Light or Dark Mode"
            className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl clay-inset"
          >
            <button
              type="button"
              onClick={() => onSetColorMode('light')}
              className={`py-2 px-3 rounded-xl text-[11.5px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                !activeMeta.isDark
                  ? 'clay-btn-coral'
                  : 'text-muted hover:text-primary'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Light Mode</span>
            </button>
            <button
              type="button"
              onClick={() => onSetColorMode('dark')}
              className={`py-2 px-3 rounded-xl text-[11.5px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeMeta.isDark
                  ? 'clay-btn-coral'
                  : 'text-muted hover:text-primary'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>Dark Mode</span>
            </button>
          </div>

          {/* Canvas Backdrop (4% Matte Overlay) */}
          <div className="space-y-1.5 pt-1 border-t border-subtle">
            <div className="flex items-center justify-between px-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                Canvas Backdrop (4% Matte Overlay)
              </span>
              <span className="text-[10px] font-semibold text-accent">
                {CANVAS_BACKDROP_OPTIONS.find((b) => b.id === canvasBackdrop)?.shortLabel || 'Blueprint'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1">
              {CANVAS_BACKDROP_OPTIONS.map((opt) => {
                const active = canvasBackdrop === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.description}
                    onClick={() => onSelectCanvasBackdrop(opt.id)}
                    className={`px-2 py-1.5 rounded-xl text-[10.5px] font-bold border transition-all cursor-pointer truncate ${
                      active
                        ? 'clay-pill-active text-primary border-[var(--accent-primary)] bg-[var(--accent-soft-bg)]'
                        : 'bg-[var(--bg-surface-muted)] border-[var(--border-hairline)] text-muted hover:text-primary hover:border-[var(--accent-primary)]'
                    }`}
                  >
                    {opt.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 12 Paired Color Families */}
          <div className="space-y-1.5 pt-1 border-t border-subtle">
            <div className="flex items-center justify-between px-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                12 Color Families ({activeMeta.isDark ? 'Dark' : 'Light'} Active)
              </span>
              <span className="text-[10px] font-semibold text-accent">
                Default: Lavender
              </span>
            </div>

            <div className="grid grid-cols-1 gap-1.5">
              {COLOR_FAMILIES.map((fam) => {
                const isSelected = fam.id === activeMeta.familyId;
                const variantId = getThemeIdForFamilyAndMode(
                  fam.id,
                  activeMeta.isDark ? 'dark' : 'light'
                );
                const variantMeta =
                  THEME_OPTIONS.find((t) => t.id === variantId) || THEME_OPTIONS[0];

                return (
                  <button
                    key={fam.id}
                    type="button"
                    data-palette-option={fam.paletteSlug}
                    aria-pressed={isSelected}
                    onClick={() => {
                      onSelectColorFamily(fam.id);
                    }}
                    className={`w-full px-2.5 py-2 rounded-2xl text-left flex items-center justify-between gap-2 transition-all cursor-pointer border ${
                      isSelected
                        ? 'clay-pill-active font-bold border-[var(--accent-primary)] bg-[var(--accent-soft-bg)] text-primary'
                        : 'bg-[var(--bg-surface-muted)] border-[var(--border-hairline)] hover:border-[var(--accent-primary)] text-primary'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {/* Dual Light + Dark + Accent Swatch Trio */}
                      <div className="flex items-center -space-x-1 shrink-0">
                        <span
                          title={`${fam.name} Light`}
                          className="w-3.5 h-3.5 rounded-full border border-black/15"
                          style={{ backgroundColor: fam.lightSwatch }}
                        />
                        <span
                          title={`${fam.name} Dark`}
                          className="w-3.5 h-3.5 rounded-full border border-white/25"
                          style={{ backgroundColor: fam.darkSwatch }}
                        />
                        <span
                          title="Accent"
                          className="w-3.5 h-3.5 rounded-full border border-black/15"
                          style={{ backgroundColor: variantMeta.accent }}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-[11.5px] font-bold text-primary">
                          {fam.name}
                          {fam.id === 'lavender' && (
                            <span className="ml-1.5 text-[9.5px] font-semibold text-accent">
                              Default
                            </span>
                          )}
                        </div>
                        <div className="truncate text-[10px] text-muted">
                          {fam.collectionLabel}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-muted">
                        {activeMeta.isDark ? 'Dark' : 'Light'}
                      </span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-accent shrink-0" />}
                    </div>
                  </button>
                );
              })}
            </div>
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
