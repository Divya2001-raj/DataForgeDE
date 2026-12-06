import React, { useMemo } from 'react';
import { Check, Moon, Palette, SlidersHorizontal, Sun } from 'lucide-react';
import { ThemeId } from '../types/platform';
import { FEATURED_CLAY_THEME_IDS, THEME_OPTIONS, ThemeOptionMeta } from '../utils/storage';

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

  const featuredThemes = useMemo(
    () =>
      FEATURED_CLAY_THEME_IDS.map((id) => THEME_OPTIONS.find((t) => t.id === id)).filter(
        (t): t is ThemeOptionMeta => Boolean(t)
      ),
    []
  );

  const lightClay = useMemo(() => featuredThemes.filter((t) => !t.isDark), [featuredThemes]);
  const darkClay = useMemo(() => featuredThemes.filter((t) => t.isDark), [featuredThemes]);

  const handleQuickLightDark = () => {
    if (activeMeta.isDark) {
      onSelectTheme('warm-oat-sage');
    } else {
      onSelectTheme('obsidian-plum-dark');
    }
  };

  return (
    <div className="relative">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={handleQuickLightDark}
          title={activeMeta.isDark ? 'Switch to Light Clay (Warm Oat & Sage)' : 'Switch to Dark Clay (Obsidian Plum Dark)'}
          aria-label={activeMeta.isDark ? 'Switch to Light Clay theme' : 'Switch to Dark Clay theme'}
          className="clay-pill w-9 h-9 flex items-center justify-center text-primary cursor-pointer shrink-0"
        >
          {activeMeta.isDark ? (
            <Sun className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          ) : (
            <Moon className="w-4 h-4 text-accent" />
          )}
        </button>

        <button
          type="button"
          onClick={onToggle}
          aria-label="Open Theme Switcher"
          aria-expanded={isOpen}
          title={`Active theme: ${activeMeta.name}`}
          className={`px-3 py-1.5 text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-all ${
            isOpen || previewTheme ? 'clay-pill-active' : 'clay-pill text-primary'
          }`}
        >
          <span className="flex items-center -space-x-1 shrink-0">
            <span
              className="w-2.5 h-2.5 rounded-full border border-black/15"
              style={{ backgroundColor: activeMeta.frame }}
            />
            <span
              className="w-2.5 h-2.5 rounded-full border border-black/15"
              style={{ backgroundColor: activeMeta.sidebar }}
            />
            <span
              className="w-2.5 h-2.5 rounded-full border border-black/15"
              style={{ backgroundColor: activeMeta.accent }}
            />
          </span>
          <Palette className="w-3.5 h-3.5 text-accent hidden sm:inline shrink-0" />
          <span className="hidden md:inline max-w-[130px] truncate">{activeMeta.name.replace(' (Default)', '')}</span>
          <span className="md:hidden">Themes</span>
        </button>
      </div>

      {isOpen && (
        <div className="absolute right-0 mt-2.5 w-[340px] sm:w-[370px] max-h-[82vh] overflow-y-auto clay-card z-50 p-4 space-y-3.5 text-xs">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-subtle">
            <div>
              <div className="font-display text-sm font-extrabold text-primary">
                Claymorphic Themes
              </div>
              <div className="text-[11px] text-muted">
                Light, Dark &amp; Multi-Color tactile palettes
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenStudio('themes');
              }}
              className="clay-pill px-2.5 py-1 text-[11px] font-bold text-accent flex items-center gap-1 cursor-pointer"
            >
              <SlidersHorizontal className="w-3 h-3" />
              <span>Studio</span>
            </button>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-muted px-1">
              <Sun className="w-3 h-3 text-accent" />
              <span>Light &amp; Pastel Clay (5)</span>
            </div>
            <div className="space-y-1.5">
              {lightClay.map((t) => {
                const selected = t.id === effectiveId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      onSelectTheme(t.id);
                      onClose();
                    }}
                    className={`w-full px-3 py-2 rounded-2xl text-left flex items-center justify-between gap-2.5 transition-all cursor-pointer border ${
                      selected
                        ? 'clay-pill-active font-bold'
                        : 'bg-secondary/70 border-subtle hover:border-accent/60 text-primary'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex items-center -space-x-1 shrink-0">
                        {t.palette.slice(0, 4).map((hex, i) => (
                          <span
                            key={`${t.id}-sw-${i}`}
                            className="w-3.5 h-3.5 rounded-full border border-black/15"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                      <span className="truncate font-semibold text-primary">{t.name}</span>
                    </div>
                    {selected && <Check className="w-3.5 h-3.5 text-accent shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 pt-1 border-t border-subtle">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-muted px-1">
              <Moon className="w-3 h-3 text-accent" />
              <span>Dark Clay Palettes (5)</span>
            </div>
            <div className="space-y-1.5">
              {darkClay.map((t) => {
                const selected = t.id === effectiveId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      onSelectTheme(t.id);
                      onClose();
                    }}
                    className={`w-full px-3 py-2 rounded-2xl text-left flex items-center justify-between gap-2.5 transition-all cursor-pointer border ${
                      selected
                        ? 'clay-pill-active font-bold'
                        : 'bg-secondary/70 border-subtle hover:border-accent/60 text-primary'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex items-center -space-x-1 shrink-0">
                        {t.palette.slice(0, 4).map((hex, i) => (
                          <span
                            key={`${t.id}-sw-${i}`}
                            className="w-3.5 h-3.5 rounded-full border border-white/20"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                      <span className="truncate font-semibold text-primary">{t.name}</span>
                    </div>
                    {selected && <Check className="w-3.5 h-3.5 text-accent shrink-0" />}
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
              30 Fonts
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenStudio('themes');
              }}
              className="clay-btn-coral flex-1 py-1.5 px-3 text-[11px] font-bold cursor-pointer"
            >
              All {THEME_OPTIONS.length} Themes →
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
