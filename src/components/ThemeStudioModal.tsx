import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Clock,
  Dice5,
  Moon,
  Palette,
  Sparkles,
  Sun,
  Sunrise,
  X,
} from 'lucide-react';
import {
  ThemeCollection,
  ThemeId,
  ThemeSchedulerConfig,
} from '../types/platform';
import {
  getScheduledThemeForHour,
  getTimeBucketForHour,
  THEME_OPTIONS,
  ThemeOptionMeta,
} from '../utils/storage';
import { SatinBowSvg } from './visuals/SatinBowSvg';

interface ThemeStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeTheme: ThemeId;
  previewTheme: ThemeId | null;
  onPreviewTheme: (themeId: ThemeId | null) => void;
  onApplyTheme: (themeId: ThemeId) => void;
  schedulerConfig: ThemeSchedulerConfig;
  onUpdateScheduler: (config: ThemeSchedulerConfig) => void;
}

type CollectionFilter = 'all' | ThemeCollection;

export const ThemeStudioModal: React.FC<ThemeStudioModalProps> = ({
  isOpen,
  onClose,
  activeTheme,
  previewTheme,
  onPreviewTheme,
  onApplyTheme,
  schedulerConfig,
  onUpdateScheduler,
}) => {
  const [filter, setFilter] = useState<CollectionFilter>('all');

  const softCount = useMemo(
    () => THEME_OPTIONS.filter((t) => t.collection === 'soft').length,
    []
  );
  const darkCount = useMemo(
    () => THEME_OPTIONS.filter((t) => t.collection === 'dark').length,
    []
  );
  const energyCount = useMemo(
    () => THEME_OPTIONS.filter((t) => t.collection === 'energy').length,
    []
  );

  const filteredThemes = useMemo(() => {
    if (filter === 'all') return THEME_OPTIONS;
    return THEME_OPTIONS.filter((t) => t.collection === filter);
  }, [filter]);

  const currentShownThemeId = previewTheme || activeTheme;
  const currentShownMeta: ThemeOptionMeta = useMemo(
    () => THEME_OPTIONS.find((t) => t.id === currentShownThemeId) || THEME_OPTIONS[0],
    [currentShownThemeId]
  );

  const currentHour = new Date().getHours();
  const currentBucket = getTimeBucketForHour(currentHour);
  const scheduledNowId = getScheduledThemeForHour(currentHour, schedulerConfig);
  const scheduledNowMeta = THEME_OPTIONS.find((t) => t.id === scheduledNowId);

  const handleSurpriseMe = () => {
    const pool = THEME_OPTIONS.filter((t) => t.id !== currentShownThemeId);
    const chosen = pool[Math.floor(Math.random() * pool.length)] || THEME_OPTIONS[0];
    onPreviewTheme(chosen.id);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[3px] p-3 sm:p-6"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Theme Customisation Studio"
            className="w-full max-w-5xl max-h-[88vh] flex flex-col rounded-[24px] border border-subtle bg-surface text-primary shadow-soft overflow-hidden"
          >
            {/* Studio Header */}
            <div className="px-5 sm:px-6 py-4 border-b border-subtle bg-card flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-secondary border border-subtle flex items-center justify-center text-accent shrink-0">
                  {currentShownThemeId === 'coquette-aesthetic' ? (
                    <SatinBowSvg className="w-5 h-5" />
                  ) : (
                    <Palette className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight text-primary">
                      Theme Customisation Studio
                    </h2>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-secondary border border-subtle text-accent">
                      {THEME_OPTIONS.length} Curated Skins
                    </span>
                  </div>
                  <p className="text-xs text-muted truncate mt-0.5">
                    Click any theme card to preview live across DataForge DE · Active:{' '}
                    <span className="font-semibold text-primary">{currentShownMeta.name}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleSurpriseMe}
                  className="btn-tactile px-3.5 py-2 rounded-xl bg-accent text-accent-contrast hover:bg-accent-hover text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Dice5 className="w-3.5 h-3.5" />
                  <span>Surprise My Theme 🎲</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close Theme Customisation Studio"
                  className="btn-tactile p-2 rounded-xl border border-subtle bg-secondary text-muted hover:text-primary hover:border-accent"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Filter Pills & Auto Time-of-Day Scheduler */}
            <div className="px-5 sm:px-6 py-3.5 border-b border-subtle bg-secondary/70 space-y-3 shrink-0">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: `All (${THEME_OPTIONS.length})` },
                      { id: 'soft', label: `🌸 Soft Mode (${softCount})` },
                      { id: 'dark', label: `🖤 Dark Mode (${darkCount})` },
                      { id: 'energy', label: `⚡ Energy Mode (${energyCount})` },
                    ] as const
                  ).map((tab) => {
                    const active = filter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setFilter(tab.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-accent text-accent-contrast border-accent shadow-xs'
                            : 'bg-card border-subtle text-muted hover:text-primary hover:border-accent/50'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {/* Auto Time-of-Day Scheduler Toggle */}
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
                  <span>Auto Time-of-Day Scheduler</span>
                  <span
                    className={`w-8 h-4 rounded-full p-0.5 transition-colors flex items-center ${
                      schedulerConfig.enabled ? 'bg-accent justify-end' : 'bg-subtle justify-start'
                    }`}
                  >
                    <span className="w-3 h-3 rounded-full bg-white shadow-xs" />
                  </span>
                </button>
              </div>

              {/* Customizable Morning / Afternoon / Evening Scheduler Slots */}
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
                        schedulerConfig.enabled && isNow
                          ? 'border-accent bg-secondary'
                          : 'border-subtle bg-surface/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-muted">
                        <span className="flex items-center gap-1.5 text-primary">
                          {slot.icon}
                          {slot.label}
                        </span>
                        {isNow && (
                          <span className="text-[10px] font-bold text-accent">Now</span>
                        )}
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
                          if (nextCfg.enabled && isNow) {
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
                {schedulerConfig.enabled && scheduledNowMeta && (
                  <div className="md:col-span-3 flex items-center justify-between gap-2 pt-0.5 text-[11px] text-muted">
                    <span>
                      <Sparkles className="w-3 h-3 text-accent inline mr-1" />
                      Auto-Scheduler active for <strong>{currentBucket}</strong> →{' '}
                      <strong className="text-primary">{scheduledNowMeta.name}</strong>
                    </span>
                    <span className="text-[10px]">
                      Selecting a theme manually stays active until the next time window.
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* 12 Theme Cards Grid with Miniature Live UI Previews */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredThemes.map((t) => {
                  const isSaved = t.id === activeTheme;
                  const isPreviewing = t.id === previewTheme;
                  const isSelectedVisual = previewTheme ? isPreviewing : isSaved;
                  const contrastOnAccent =
                    t.id === 'sporty-minimalist' ||
                    t.id === 'clean-girl' ||
                    t.id === 'midnight-luxury'
                      ? '#111111'
                      : '#FFFFFF';

                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        if (t.id === activeTheme) {
                          onPreviewTheme(null);
                        } else {
                          onPreviewTheme(t.id);
                        }
                      }}
                      className={`group text-left rounded-2xl border p-3.5 transition-all flex flex-col gap-3 ${
                        isSelectedVisual
                          ? 'border-accent bg-secondary ring-2 ring-accent/35 shadow-sm'
                          : 'border-subtle bg-card hover:border-accent/60 hover:-translate-y-0.5'
                      }`}
                    >
                      {/* Miniature Live UI Preview Frame */}
                      <div
                        className="w-full h-32 rounded-xl p-2 transition-transform duration-200 group-hover:scale-[1.01] border"
                        style={{
                          backgroundColor: t.frame,
                          borderColor: t.border,
                        }}
                      >
                        <div
                          className="w-full h-full rounded-[10px] p-2 flex gap-2 shadow-sm border overflow-hidden"
                          style={{
                            backgroundColor: t.surface,
                            borderColor: t.border,
                          }}
                        >
                          {/* Mini Sidebar */}
                          <div
                            className="w-11 h-full rounded-md p-1.5 flex flex-col justify-between shrink-0 border"
                            style={{
                              backgroundColor: t.secondary,
                              borderColor: t.border,
                            }}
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
                              style={{
                                backgroundColor: t.accent,
                                color: contrastOnAccent,
                              }}
                            >
                              Aa
                            </div>
                          </div>

                          {/* Mini Main Dashboard Layout */}
                          <div className="flex-1 flex flex-col gap-1.5 min-w-0">
                            {/* Mini Top Bar */}
                            <div
                              className="h-4 rounded-md px-1.5 flex items-center justify-between border"
                              style={{
                                backgroundColor: t.card,
                                borderColor: t.border,
                              }}
                            >
                              <div className="flex items-center gap-1">
                                <span
                                  className="w-1.5 h-1.5 rounded-full"
                                  style={{ backgroundColor: t.accent }}
                                />
                                <span
                                  className="text-[8px] font-bold font-display truncate"
                                  style={{ color: t.text }}
                                >
                                  DataForge
                                </span>
                              </div>
                              <span
                                className="px-1.5 py-0.5 rounded text-[7px] font-bold"
                                style={{
                                  backgroundColor: t.accent,
                                  color: contrastOnAccent,
                                }}
                              >
                                SQL
                              </span>
                            </div>

                            {/* Mini Cards Row */}
                            <div className="flex-1 grid grid-cols-2 gap-1.5 min-h-0">
                              <div
                                className="rounded-md p-1.5 border flex flex-col justify-between"
                                style={{
                                  backgroundColor: t.card,
                                  borderColor: t.border,
                                }}
                              >
                                <span
                                  className="text-[11px] font-display font-bold leading-none"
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
                                style={{
                                  backgroundColor: t.card,
                                  borderColor: t.border,
                                }}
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

                      {/* Card Footer: Metadata & 5 Color Palette Dots */}
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-primary truncate flex items-center gap-1.5">
                              <span>{t.name}</span>
                            </div>
                            <div className="text-[11px] text-muted truncate mt-0.5">
                              {t.tag}
                            </div>
                          </div>
                          {isPreviewing ? (
                            <span className="px-2 py-0.5 rounded-full bg-accent text-accent-contrast text-[10px] font-bold shrink-0">
                              Previewing
                            </span>
                          ) : isSaved ? (
                            <span className="w-5 h-5 rounded-full bg-accent text-accent-contrast flex items-center justify-center shrink-0">
                              <Check className="w-3 h-3 stroke-[3]" />
                            </span>
                          ) : (
                            <span className="text-[10px] font-semibold text-muted shrink-0">
                              {t.collectionLabel}
                            </span>
                          )}
                        </div>

                        {/* 5 Color Palette Dots */}
                        <div className="flex items-center justify-between gap-2 pt-1 border-t border-subtle/70">
                          <div className="flex items-center gap-1.5">
                            {t.palette.map((hex, idx) => (
                              <span
                                key={`${t.id}-dot-${idx}`}
                                title={hex}
                                className="w-3.5 h-3.5 rounded-full border border-black/15"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                          <span className="text-[10px] font-semibold text-accent opacity-80 group-hover:opacity-100">
                            {isSaved && !previewTheme
                              ? 'Applied'
                              : isPreviewing
                              ? 'Preview Active'
                              : 'Preview →'}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
