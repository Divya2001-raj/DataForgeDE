import React, { useMemo } from 'react';
import { Palette } from 'lucide-react';
import { ThemeId } from '../types/platform';
import { THEME_OPTIONS, ThemeOptionMeta } from '../utils/storage';

interface ThemeSwitcherPopoverProps {
  isOpen: boolean;
  onToggle: () => void;
  activeTheme: ThemeId;
  previewTheme: ThemeId | null;
}

export const ThemeSwitcherPopover: React.FC<ThemeSwitcherPopoverProps> = ({
  isOpen,
  onToggle,
  activeTheme,
  previewTheme,
}) => {
  const activeMeta: ThemeOptionMeta = useMemo(
    () =>
      THEME_OPTIONS.find((t) => t.id === (previewTheme || activeTheme)) ||
      THEME_OPTIONS[0],
    [activeTheme, previewTheme]
  );

  const lockedMeta: ThemeOptionMeta = useMemo(
    () => THEME_OPTIONS.find((t) => t.id === activeTheme) || THEME_OPTIONS[0],
    [activeTheme]
  );

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label="Open Theme Customisation Studio"
      aria-expanded={isOpen}
      title={`Theme: ${lockedMeta.name} — Click to open Theme Customisation Studio`}
      className={`btn-tactile px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
        isOpen || previewTheme
          ? 'border-accent bg-secondary text-primary ring-1 ring-accent/30'
          : 'border-subtle bg-card hover:border-accent text-primary'
      }`}
    >
      <span className="flex items-center -space-x-1 shrink-0">
        <span
          className="w-2.5 h-2.5 rounded-full border border-subtle"
          style={{ backgroundColor: activeMeta.frame }}
        />
        <span
          className="w-2.5 h-2.5 rounded-full border border-subtle"
          style={{ backgroundColor: activeMeta.card }}
        />
        <span
          className="w-2.5 h-2.5 rounded-full border border-black/20"
          style={{ backgroundColor: activeMeta.accent }}
        />
      </span>
      <Palette className="w-3.5 h-3.5 text-accent hidden xl:inline shrink-0" />
      <span>🎨 Theme</span>
    </button>
  );
};
