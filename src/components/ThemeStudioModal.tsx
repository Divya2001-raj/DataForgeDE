import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Clock,
  Dice5,
  Download,
  HardDrive,
  Moon,
  Palette,
  RotateCcw,
  Sparkles,
  Sun,
  Sunrise,
  Type,
  Upload,
  X,
} from 'lucide-react';
import {
  CanvasBackdropId,
  FontPreset,
  ShutdownSprintState,
  ThemeCollection,
  ThemeId,
  ThemeSchedulerConfig,
  UserProgressState,
} from '../types/platform';
import {
  CANVAS_BACKDROP_OPTIONS,
  exportProgressJson,
  FONT_PRESETS,
  getScheduledThemeForHour,
  getTimeBucketForHour,
  importProgressJson,
  THEME_OPTIONS,
  ThemeOptionMeta,
} from '../utils/storage';
import { useAvatarAsset } from '../hooks/useAvatarAsset';

interface ThemeStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'themes' | 'fonts' | 'backup';
  activeTheme: ThemeId;
  previewTheme: ThemeId | null;
  onPreviewTheme: (themeId: ThemeId | null) => void;
  onApplyTheme: (themeId: ThemeId) => void;
  activeBackdrop: CanvasBackdropId;
  onApplyBackdrop: (backdrop: CanvasBackdropId) => void;
  activeFont: FontPreset;
  onApplyFont: (font: FontPreset) => void;
  schedulerConfig: ThemeSchedulerConfig;
  onUpdateScheduler: (config: ThemeSchedulerConfig) => void;
  progress: UserProgressState;
  onImportSuccess: (
    nextProgress: UserProgressState,
    nextTheme?: ThemeId,
    nextFont?: FontPreset,
    nextBackdrop?: CanvasBackdropId,
    nextShutdownSprint?: ShutdownSprintState
  ) => void;
  onResetProgress: () => void;
}

type StudioTab = 'themes' | 'fonts' | 'backup';
type CollectionFilter =
  | 'all'
  | 'light-mode'
  | 'dark-mode'
  | 'featured'
  | ThemeCollection;
type FontFilter = 'all' | 'Sans' | 'Serif' | 'Monospace';

function srgbChannelToLinear(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function getRelativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 0.2;
  const r = srgbChannelToLinear(parseInt(clean.slice(0, 2), 16));
  const g = srgbChannelToLinear(parseInt(clean.slice(2, 4), 16));
  const b = srgbChannelToLinear(parseInt(clean.slice(4, 6), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function getReadableTextOnHex(hex: string): string {
  const lum = getRelativeLuminance(hex);
  const contrastWithWhite = 1.05 / (lum + 0.05);
  const contrastWithDark = (lum + 0.05) / 0.057;
  return contrastWithDark > contrastWithWhite ? '#141416' : '#FFFFFF';
}

export const ThemeStudioModal: React.FC<ThemeStudioModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'themes',
  activeTheme,
  previewTheme,
  onPreviewTheme,
  onApplyTheme,
  activeBackdrop,
  onApplyBackdrop,
  activeFont,
  onApplyFont,
  schedulerConfig,
  onUpdateScheduler,
  progress,
  onImportSuccess,
  onResetProgress,
}) => {
  const [studioTab, setStudioTab] = useState<StudioTab>(initialTab);
  const [themeFilter, setThemeFilter] = useState<CollectionFilter>('all');
  const [fontFilter, setFontFilter] = useState<FontFilter>('all');
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);
  const {
    avatarUrl,
    isCustomAvatar,
    mascotEnabled,
    uploadAvatarFile,
    resetToDefaultAvatar,
    toggleMascotBadge,
  } = useAvatarAsset();

  useEffect(() => {
    if (isOpen) {
      setStudioTab(initialTab);
      setBackupMessage(null);
      setBackupError(null);
      setConfirmReset(false);
    }
  }, [isOpen, initialTab]);

  const lightModeCount = useMemo(
    () => THEME_OPTIONS.filter((t) => !t.isDark).length,
    []
  );
  const darkModeCount = useMemo(
    () => THEME_OPTIONS.filter((t) => t.isDark).length,
    []
  );
  const featuredCount = useMemo(
    () => THEME_OPTIONS.filter((t) => t.featuredClay).length,
    []
  );

  const filteredThemes = useMemo(() => {
    if (themeFilter === 'all') return THEME_OPTIONS;
    if (themeFilter === 'light-mode') return THEME_OPTIONS.filter((t) => !t.isDark);
    if (themeFilter === 'dark-mode') return THEME_OPTIONS.filter((t) => t.isDark);
    if (themeFilter === 'featured') return THEME_OPTIONS.filter((t) => t.featuredClay);
    return THEME_OPTIONS.filter((t) => t.collection === themeFilter);
  }, [themeFilter]);

  const filteredFonts = useMemo(() => {
    if (fontFilter === 'all') return FONT_PRESETS;
    return FONT_PRESETS.filter((f) => f.category === fontFilter);
  }, [fontFilter]);

  const currentShownThemeId = previewTheme || activeTheme;
  const currentShownMeta: ThemeOptionMeta = useMemo(
    () => THEME_OPTIONS.find((t) => t.id === currentShownThemeId) || THEME_OPTIONS[0],
    [currentShownThemeId]
  );
  const activeFontMeta = useMemo(
    () => FONT_PRESETS.find((f) => f.id === activeFont) || FONT_PRESETS[0],
    [activeFont]
  );

  const currentHour = new Date().getHours();
  const currentBucket = getTimeBucketForHour(currentHour);
  const scheduledNowId = getScheduledThemeForHour(currentHour, schedulerConfig);
  const scheduledNowMeta = THEME_OPTIONS.find((t) => t.id === scheduledNowId);

  const handleSurpriseMe = () => {
    if (studioTab === 'fonts') {
      const pool = FONT_PRESETS.filter((f) => f.id !== activeFont);
      const chosen = pool[Math.floor(Math.random() * pool.length)] || FONT_PRESETS[0];
      onApplyFont(chosen.id);
      return;
    }
    const pool = THEME_OPTIONS.filter((t) => t.id !== currentShownThemeId);
    const chosen = pool[Math.floor(Math.random() * pool.length)] || THEME_OPTIONS[0];
    onPreviewTheme(chosen.id);
    onApplyTheme(chosen.id);
  };

  const handleExportDownload = () => {
    const json = exportProgressJson(progress);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dataforge-de-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupError(null);
    setBackupMessage('Exported DataForge DE progress, notes, study plan, theme, and font JSON.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = importProgressJson(text);
      if (!res.ok || !res.progress) {
        setBackupError(res.error || 'Could not import JSON backup.');
        setBackupMessage(null);
      } else {
        onImportSuccess(
          res.progress,
          res.theme,
          res.fontPreset,
          res.canvasBackdrop,
          res.shutdownSprint
        );
        setBackupError(null);
        setBackupMessage('Imported backup JSON cleanly into localStorage.');
      }
    } catch {
      setBackupError('Failed to read selected JSON file.');
      setBackupMessage(null);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[4px] p-3 sm:p-6"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Appearance Studio and Local Backup"
            className="w-full max-w-5xl max-h-[88vh] flex flex-col rounded-[24px] border border-subtle bg-surface text-primary shadow-soft overflow-hidden"
          >
            {/* Studio Header */}
            <div className="px-5 sm:px-6 py-4 border-b border-subtle bg-card flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-secondary border border-subtle flex items-center justify-center text-accent shrink-0">
                  {studioTab === 'fonts' ? (
                    <Type className="w-5 h-5" />
                  ) : studioTab === 'backup' ? (
                    <HardDrive className="w-5 h-5" />
                  ) : (
                    <Palette className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight text-primary">
                      Appearance &amp; Local Studio
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-secondary border border-subtle text-accent">
                      {THEME_OPTIONS.length} Themes · {FONT_PRESETS.length} Fonts · localStorage
                    </span>
                  </div>
                  <p className="text-xs text-muted truncate mt-0.5">
                    Theme: <span className="font-semibold text-primary">{currentShownMeta.name}</span> · Font:{' '}
                    <span className="font-semibold text-primary">{activeFontMeta.label}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {studioTab !== 'backup' && (
                  <button
                    type="button"
                    onClick={handleSurpriseMe}
                    className="btn-tactile px-3.5 py-2 rounded-xl bg-accent text-accent-contrast hover:bg-accent-hover text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Dice5 className="w-3.5 h-3.5" />
                    <span>{studioTab === 'fonts' ? 'Random Font' : 'Surprise Theme'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close Appearance Studio"
                  className="btn-tactile p-2 rounded-xl border border-subtle bg-secondary text-muted hover:text-primary hover:border-accent"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Studio Primary Tabs */}
            <div className="px-5 sm:px-6 pt-3 pb-2.5 border-b border-subtle bg-sidebar flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                {(
                  [
                    { id: 'themes', label: `Themes (${THEME_OPTIONS.length})`, icon: <Palette className="w-3.5 h-3.5" /> },
                    { id: 'fonts', label: `Typography (${FONT_PRESETS.length})`, icon: <Type className="w-3.5 h-3.5" /> },
                    { id: 'backup', label: 'Export / Import JSON', icon: <HardDrive className="w-3.5 h-3.5" /> },
                  ] as const
                ).map((tab) => {
                  const active = studioTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setStudioTab(tab.id)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all whitespace-nowrap ${
                        active
                          ? 'bg-accent text-accent-contrast border-accent'
                          : 'bg-card border-subtle text-muted hover:text-primary hover:border-accent/50'
                      }`}
                    >
                      {tab.icon}
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
              <span className="text-[11px] text-muted">
                All preferences save immediately to browser localStorage.
              </span>
            </div>

            {/* TAB 1: 12 COLOR FAMILIES × LIGHT/DARK (24 STATES) */}
            {studioTab === 'themes' && (
              <>
                <div className="px-5 sm:px-6 py-3 border-b border-subtle bg-secondary/50 space-y-3 shrink-0">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          { id: 'all', label: `All (${THEME_OPTIONS.length})` },
                          { id: 'light-mode', label: `Light (${lightModeCount})` },
                          { id: 'dark-mode', label: `Dark (${darkModeCount})` },
                          { id: 'featured', label: `Featured (${featuredCount})` },
                          { id: 'violet', label: 'Violet & Iris' },
                          { id: 'pink', label: 'Pink & Berry' },
                          { id: 'palette', label: 'Nature & Tech' },
                        ] as const
                      ).map((tab) => {
                        const active = themeFilter === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setThemeFilter(tab.id)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all whitespace-nowrap shrink-0 ${
                              active
                                ? 'bg-accent text-accent-contrast border-accent'
                                : 'bg-card border-subtle text-muted hover:text-primary hover:border-accent/50'
                            }`}
                          >
                            {tab.label}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={schedulerConfig.enabled}
                      onClick={() => {
                        const nextEnabled = !schedulerConfig.enabled;
                        const nextConfig = { ...schedulerConfig, enabled: nextEnabled };
                        onUpdateScheduler(nextConfig);
                        if (nextEnabled) {
                          const target = getScheduledThemeForHour(new Date().getHours(), nextConfig);
                          onPreviewTheme(null);
                          onApplyTheme(target);
                        }
                      }}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all whitespace-nowrap shrink-0 ${
                        schedulerConfig.enabled
                          ? 'bg-accent/15 border-accent text-primary'
                          : 'bg-card border-subtle text-muted hover:text-primary'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5 text-accent" />
                      <span>Auto Time-of-Day</span>
                      <span
                        className={`w-8 h-4 rounded-full p-0.5 transition-colors flex items-center ${
                          schedulerConfig.enabled ? 'bg-accent justify-end' : 'bg-subtle justify-start'
                        }`}
                      >
                        <span className="w-3 h-3 rounded-full bg-white shadow-xs" />
                      </span>
                    </button>
                  </div>

                  {/* Whisper-Faint (4%) Matte Canvas Backdrop Selector */}
                  <div className="rounded-2xl border border-subtle bg-card p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-primary">
                          Canvas Backdrop (4% Whisper-Faint Matte Overlay)
                        </div>
                        <div className="text-[11px] text-muted">
                          Persisted in localStorage (<span className="font-mono">dataforge_de_canvas_bg_v1</span>) behind white Bento cards.
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-secondary border border-subtle text-[10px] font-bold text-accent">
                        Active: {CANVAS_BACKDROP_OPTIONS.find((b) => b.id === activeBackdrop)?.label}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                      {CANVAS_BACKDROP_OPTIONS.map((opt) => {
                        const selected = activeBackdrop === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => onApplyBackdrop(opt.id)}
                            className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                              selected
                                ? 'border-accent bg-secondary ring-1 ring-accent/30'
                                : 'border-subtle bg-surface/60 hover:border-accent/60'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-[11.5px] font-bold text-primary truncate">
                                {opt.label}
                              </span>
                              {opt.badge && (
                                <span className="px-1.5 py-0.5 rounded-full bg-card border border-subtle text-[9px] font-bold text-accent shrink-0">
                                  {opt.badge}
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-muted leading-snug mt-1 line-clamp-2">
                              {opt.description}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {schedulerConfig.enabled && (
                    <div className="rounded-2xl border border-subtle bg-card p-3 grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
                      {(
                        [
                          {
                            key: 'morningTheme',
                            bucket: 'morning',
                            label: 'Morning (06:00–12:00)',
                            icon: <Sunrise className="w-3.5 h-3.5 text-accent" />,
                          },
                          {
                            key: 'afternoonTheme',
                            bucket: 'afternoon',
                            label: 'Afternoon (12:00–18:00)',
                            icon: <Sun className="w-3.5 h-3.5 text-accent" />,
                          },
                          {
                            key: 'eveningTheme',
                            bucket: 'evening',
                            label: 'Evening (18:00–06:00)',
                            icon: <Moon className="w-3.5 h-3.5 text-accent" />,
                          },
                        ] as const
                      ).map((slot) => {
                        const isNow = currentBucket === slot.bucket;
                        return (
                          <label
                            key={slot.key}
                            className={`flex flex-col gap-1 p-2 rounded-xl border transition-colors ${
                              isNow ? 'border-accent bg-secondary' : 'border-subtle bg-surface/60'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-muted">
                              <span className="flex items-center gap-1.5 text-primary">
                                {slot.icon}
                                {slot.label}
                              </span>
                              {isNow && <span className="text-[10px] font-bold text-accent">Now</span>}
                            </div>
                            <select
                              value={schedulerConfig[slot.key]}
                              onChange={(e) => {
                                const nextVal = e.target.value as ThemeId;
                                const nextCfg: ThemeSchedulerConfig = {
                                  ...schedulerConfig,
                                  [slot.key]: nextVal,
                                };
                                onUpdateScheduler(nextCfg);
                                if (isNow) {
                                  onPreviewTheme(null);
                                  onApplyTheme(nextVal);
                                }
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-subtle bg-card text-primary text-xs font-medium focus:outline-none focus:border-accent"
                            >
                              {THEME_OPTIONS.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  {opt.name}
                                </option>
                              ))}
                            </select>
                          </label>
                        );
                      })}
                      {scheduledNowMeta && (
                        <div className="md:col-span-3 flex items-center justify-between gap-2 pt-0.5 text-[11px] text-muted">
                          <span>
                            <Sparkles className="w-3 h-3 text-accent inline mr-1" />
                            Active slot <strong>{currentBucket}</strong> →{' '}
                            <strong className="text-primary">{scheduledNowMeta.name}</strong>
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto p-5 sm:p-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredThemes.map((t) => {
                      const isSaved = t.id === activeTheme;
                      const isPreviewing = t.id === previewTheme;
                      const isSelectedVisual = previewTheme ? isPreviewing : isSaved;
                      const contrastOnAccent = getReadableTextOnHex(t.accent);

                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            onPreviewTheme(null);
                            onApplyTheme(t.id);
                          }}
                          className={`group text-left rounded-2xl border p-3.5 transition-all flex flex-col gap-3 ${
                            isSelectedVisual
                              ? 'border-accent bg-secondary ring-2 ring-accent/35 shadow-sm'
                              : 'border-subtle bg-card hover:border-accent/60 hover:-translate-y-0.5'
                          }`}
                        >
                          <div
                            className="w-full h-28 rounded-xl p-2 transition-transform duration-200 group-hover:scale-[1.01] border"
                            style={{ background: t.shellGrad, borderColor: t.border }}
                          >
                            <div
                              className="w-full h-full rounded-[10px] p-2 flex gap-2 shadow-sm border overflow-hidden"
                              style={{ background: t.shellGrad, borderColor: t.border }}
                            >
                              <div
                                className="w-11 h-full rounded-md p-1.5 flex flex-col justify-between shrink-0 border"
                                style={{ background: t.asideGrad, borderColor: t.border }}
                              >
                                <div className="space-y-1.5">
                                  <div
                                    className="w-full h-2 rounded-sm"
                                    style={{ backgroundColor: t.accent }}
                                  />
                                  <div
                                    className="w-3/4 h-1.5 rounded-sm opacity-35"
                                    style={{ backgroundColor: t.text }}
                                  />
                                  <div
                                    className="w-4/5 h-1.5 rounded-sm opacity-25"
                                    style={{ backgroundColor: t.text }}
                                  />
                                </div>
                                <div
                                  className="w-full h-3 rounded-sm flex items-center justify-center text-[8px] font-bold"
                                  style={{ backgroundColor: t.accent, color: contrastOnAccent }}
                                >
                                  Aa
                                </div>
                              </div>

                              <div className="flex-1 flex flex-col gap-1.5 min-w-0">
                                <div
                                  className="h-4 rounded-md px-1.5 flex items-center justify-between border"
                                  style={{ background: t.heroGrad, borderColor: t.border }}
                                >
                                  <div className="flex items-center gap-1">
                                    <span
                                      className="w-1.5 h-1.5 rounded-full"
                                      style={{ backgroundColor: t.accent }}
                                    />
                                    <span
                                      className="text-[8px] font-bold truncate"
                                      style={{ color: t.text }}
                                    >
                                      DataForge
                                    </span>
                                  </div>
                                  <span
                                    className="px-1.5 py-0.5 rounded text-[7px] font-bold"
                                    style={{ backgroundColor: t.accent, color: contrastOnAccent }}
                                  >
                                    SQL
                                  </span>
                                </div>

                                <div className="flex-1 grid grid-cols-2 gap-1.5 min-h-0">
                                  <div
                                    className="rounded-md p-1.5 border flex flex-col justify-between"
                                    style={{ backgroundColor: t.kpi1, borderColor: t.border }}
                                  >
                                    <span
                                      className="text-[11px] font-bold leading-none"
                                      style={{ color: t.text }}
                                    >
                                      Aa
                                    </span>
                                    <div
                                      className="w-full h-1.5 rounded-full overflow-hidden"
                                      style={{ backgroundColor: t.secondary }}
                                    >
                                      <div
                                        className="w-3/4 h-full rounded-full"
                                        style={{ backgroundColor: t.accent }}
                                      />
                                    </div>
                                  </div>

                                  <div
                                    className="rounded-md p-1.5 border flex flex-col justify-between"
                                    style={{ backgroundColor: t.chartBg, borderColor: t.border }}
                                  >
                                    <div className="flex items-center justify-between">
                                      <span
                                        className="w-4 h-1.5 rounded-sm opacity-45"
                                        style={{ backgroundColor: t.text }}
                                      />
                                      <span
                                        className="w-2 h-2 rounded-full"
                                        style={{ backgroundColor: t.secondaryAccent }}
                                      />
                                    </div>
                                    <div className="space-y-1">
                                      <div
                                        className="w-full h-1 rounded-sm opacity-25"
                                        style={{ backgroundColor: t.text }}
                                      />
                                      <div
                                        className="w-2/3 h-1 rounded-sm opacity-25"
                                        style={{ backgroundColor: t.text }}
                                      />
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-sm font-bold text-primary truncate">
                                  {t.name}
                                </div>
                                <div className="text-[11px] text-muted truncate mt-0.5">
                                  {t.tag}
                                </div>
                              </div>
                              {isSaved ? (
                                <span className="w-5 h-5 rounded-full bg-accent text-accent-contrast flex items-center justify-center shrink-0">
                                  <Check className="w-3 h-3 stroke-[3]" />
                                </span>
                              ) : (
                                <span className="text-[10px] font-semibold text-muted shrink-0">
                                  {t.collectionLabel}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-1 border-t border-subtle/70">
                              <div className="flex items-center gap-1.5">
                                {t.palette.map((hex, idx) => (
                                  <span
                                    key={`${t.id}-dot-${idx}`}
                                    title={hex}
                                    className="w-3.5 h-3.5 rounded-full border border-white/15"
                                    style={{ backgroundColor: hex }}
                                  />
                                ))}
                              </div>
                              <span className="text-[10px] font-semibold text-accent">
                                {isSaved ? 'Applied' : 'Apply →'}
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {/* TAB 2: TYPOGRAPHY (20 FONTS) */}
            {studioTab === 'fonts' && (
              <>
                <div className="px-5 sm:px-6 py-3 border-b border-subtle bg-secondary/50 flex flex-wrap items-center justify-between gap-3 shrink-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'all', label: `All (${FONT_PRESETS.length})` },
                        { id: 'Sans', label: `Sans (${FONT_PRESETS.filter((f) => f.category === 'Sans').length})` },
                        { id: 'Serif', label: `Serif (${FONT_PRESETS.filter((f) => f.category === 'Serif').length})` },
                        { id: 'Monospace', label: `Monospace (${FONT_PRESETS.filter((f) => f.category === 'Monospace').length})` },
                      ] as const
                    ).map((tab) => {
                      const active = fontFilter === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setFontFilter(tab.id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all whitespace-nowrap ${
                            active
                              ? 'bg-accent text-accent-contrast border-accent'
                              : 'bg-card border-subtle text-muted hover:text-primary'
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>
                  <span className="text-xs text-muted">
                    Click any font card to apply immediately across UI, cards &amp; code sandboxes.
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto p-5 sm:p-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {filteredFonts.map((f) => {
                      const isActive = f.id === activeFont;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => onApplyFont(f.id)}
                          className={`text-left rounded-2xl border p-4 transition-all flex flex-col justify-between gap-3 ${
                            isActive
                              ? 'border-accent bg-secondary ring-2 ring-accent/35'
                              : 'border-subtle bg-card hover:border-accent/60 hover:-translate-y-0.5'
                          }`}
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-secondary border border-subtle text-muted">
                                #{f.order} · {f.category}
                              </span>
                              {isActive ? (
                                <span className="w-5 h-5 rounded-full bg-accent text-accent-contrast flex items-center justify-center">
                                  <Check className="w-3 h-3 stroke-[3]" />
                                </span>
                              ) : (
                                <span className="text-[11px] font-semibold text-accent">Apply</span>
                              )}
                            </div>

                            <div
                              className="text-lg font-bold text-primary leading-snug"
                              style={{ fontFamily: f.headingFont }}
                            >
                              {f.label}
                            </div>

                            <div
                              className="text-xs text-muted leading-relaxed"
                              style={{ fontFamily: f.bodyFont }}
                            >
                              {f.sampleHeadline} — {f.desc}
                            </div>
                          </div>

                          <div
                            className="px-2.5 py-1.5 rounded-lg bg-secondary border border-subtle text-[11px] text-primary truncate"
                            style={{ fontFamily: f.monoFont }}
                          >
                            {f.sampleCode}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {/* TAB 3: LOCALSTORAGE BACKUP (EXPORT / IMPORT / RESET JSON) */}
            {studioTab === 'backup' && (
              <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
                <div className="rounded-2xl border border-subtle bg-card p-5 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-primary">
                    <HardDrive className="w-4 h-4 text-accent" />
                    <span>100% Client-Side Browser Storage</span>
                  </div>
                  <p className="text-xs text-muted leading-relaxed">
                    DataForge DE runs strictly in your browser with zero external database setup or login prompts. Your solved problems, confidence tags, Study Plan progress, mock interview history, SM-2 queue, job applications, notes, and active theme/font live in localStorage.
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                    <div className="rounded-xl bg-secondary border border-subtle p-3">
                      <div className="text-[11px] text-muted">Solved Questions</div>
                      <div className="text-lg font-bold text-primary tabular-nums">
                        {progress.solvedQuestionIds.length}
                      </div>
                    </div>
                    <div className="rounded-xl bg-secondary border border-subtle p-3">
                      <div className="text-[11px] text-muted">Study Plan Tasks</div>
                      <div className="text-lg font-bold text-primary tabular-nums">
                        {(progress.studyPlanCompletedTaskIds || []).length}
                      </div>
                    </div>
                    <div className="rounded-xl bg-secondary border border-subtle p-3">
                      <div className="text-[11px] text-muted">Mock Interviews</div>
                      <div className="text-lg font-bold text-primary tabular-nums">
                        {progress.mockHistory.length}
                      </div>
                    </div>
                    <div className="rounded-xl bg-secondary border border-subtle p-3">
                      <div className="text-[11px] text-muted">Saved Notes</div>
                      <div className="text-lg font-bold text-primary tabular-nums">
                        {progress.savedNotes.length}
                      </div>
                    </div>
                  </div>
                </div>

                {backupMessage && (
                  <div className="rounded-xl badge-easy px-4 py-3 text-xs font-medium">
                    {backupMessage}
                  </div>
                )}
                {backupError && (
                  <div className="rounded-xl badge-hard px-4 py-3 text-xs font-medium">
                    {backupError}
                  </div>
                )}

                {/* Profile Avatar & Brand Mascot Customization (persisted in dataforge_de_avatar_v1) */}
                <div className="rounded-2xl border border-subtle bg-card p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className="w-[56px] h-[56px] rounded-full overflow-hidden border border-[var(--rim-highlight)] shrink-0 bg-secondary"
                      style={{ boxShadow: 'var(--clay-shadow-pill)' }}
                    >
                      <img
                        src={avatarUrl}
                        alt="Current Profile Avatar"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div
                      className="w-[38px] h-[38px] rounded-[12px] overflow-hidden border border-[var(--rim-highlight)] shrink-0 bg-secondary"
                      style={{ boxShadow: 'var(--clay-shadow-pill)' }}
                      title="Sidebar Brand Badge Preview (38×38)"
                    >
                      <img
                        src={avatarUrl}
                        alt="Sidebar Mascot Preview"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-primary">
                        Profile Avatar &amp; Brand Mascot
                      </h3>
                      <p className="text-xs text-muted">
                        Saved in browser localStorage (<span className="font-mono">dataforge_de_avatar_v1</span>) with Cozy Blue-Eyed Husky Puppy default.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <input
                      ref={avatarFileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          await uploadAvatarFile(file);
                          setBackupError(null);
                          setBackupMessage('Saved custom avatar & brand mascot to localStorage.');
                        } catch (err) {
                          setBackupMessage(null);
                          setBackupError(
                            err instanceof Error ? err.message : 'Unable to upload avatar image.'
                          );
                        } finally {
                          if (avatarFileInputRef.current) avatarFileInputRef.current.value = '';
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => avatarFileInputRef.current?.click()}
                      className="btn-tactile px-3.5 py-2 rounded-xl bg-accent text-accent-contrast text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Custom Image</span>
                    </button>
                    {isCustomAvatar && (
                      <button
                        type="button"
                        onClick={() => {
                          resetToDefaultAvatar();
                          setBackupError(null);
                          setBackupMessage('Restored default Cozy Blue-Eyed Husky Puppy mascot.');
                        }}
                        className="btn-tactile px-3.5 py-2 rounded-xl border border-subtle bg-secondary text-xs font-bold text-primary inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Reset Husky Default</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleMascotBadge()}
                      className="btn-tactile px-3 py-2 rounded-xl border border-subtle bg-secondary text-xs font-semibold text-primary cursor-pointer"
                    >
                      AI Header Mascot: {mascotEnabled ? 'On' : 'Off'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="rounded-2xl border border-subtle bg-card p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-1.5">
                      <h3 className="text-sm font-bold text-primary">Export Progress JSON</h3>
                      <p className="text-xs text-muted">
                        Download a complete snapshot of your progress, code drafts, notes, and active theme/font.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleExportDownload}
                      className="btn-tactile w-full py-2.5 px-4 rounded-xl bg-accent text-accent-contrast text-xs font-bold flex items-center justify-center gap-2"
                    >
                      <Download className="w-4 h-4" />
                      <span>Download JSON Backup</span>
                    </button>
                  </div>

                  <div className="rounded-2xl border border-subtle bg-card p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-1.5">
                      <h3 className="text-sm font-bold text-primary">Import Progress JSON</h3>
                      <p className="text-xs text-muted">
                        Restore an exported DataForge DE backup file into this browser immediately.
                      </p>
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".json,application/json"
                      onChange={handleImportFile}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="btn-tactile w-full py-2.5 px-4 rounded-xl border border-subtle bg-secondary text-primary hover:border-accent text-xs font-bold flex items-center justify-center gap-2"
                    >
                      <Upload className="w-4 h-4 text-accent" />
                      <span>Choose JSON File</span>
                    </button>
                  </div>

                  <div className="rounded-2xl border border-subtle bg-card p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-1.5">
                      <h3 className="text-sm font-bold text-primary">Reset Local Progress</h3>
                      <p className="text-xs text-muted">
                        Clear solved counts, streak, study plan ticks, and saved drafts back to a fresh workspace.
                      </p>
                    </div>
                    {!confirmReset ? (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(true)}
                        className="btn-tactile w-full py-2.5 px-4 rounded-xl badge-hard text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>Reset All Progress</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onResetProgress();
                            setConfirmReset(false);
                            setBackupError(null);
                            setBackupMessage('Progress reset to clean starter workspace.');
                          }}
                          className="flex-1 py-2.5 px-3 rounded-xl bg-rose-600 text-white text-xs font-bold"
                        >
                          Confirm Reset
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          className="py-2.5 px-3 rounded-xl border border-subtle bg-secondary text-xs font-semibold text-muted"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
