import {
  CanvasBackdropId,
  ColorFamilyId,
  ColorMode,
  FontPreset,
  ThemeCollection,
  ThemeId,
} from '../types/platform';

export interface CanvasBackdropOptionMeta {
  id: CanvasBackdropId;
  label: string;
  shortLabel: string;
  description: string;
  badge?: string;
}

export const DEFAULT_CANVAS_BACKDROP: CanvasBackdropId = 'code-dag-blueprint';

export const CANVAS_BACKDROP_OPTIONS: CanvasBackdropOptionMeta[] = [
  {
    id: 'code-dag-blueprint',
    label: 'Code & DAG Blueprint',
    shortLabel: 'Blueprint',
    description: '20px micro-dot grid with whisper-faint SQL window snippets, PySpark & pipeline DAG nodes (4% opacity)',
    badge: 'Default',
  },
  {
    id: 'auto',
    label: 'Auto (Theme-Synced)',
    shortLabel: 'Auto',
    description: 'Automatically pairs Misty Contours with botanical/rose palettes and Code Blueprint with slate/iris palettes',
  },
  {
    id: 'misty-contours',
    label: 'Misty Nature & Contours',
    shortLabel: 'Contours',
    description: 'Soft topographic & horizon contour lines floating calmly at 4% matte opacity',
  },
  {
    id: 'micro-dot-grid',
    label: 'Micro-Dot Grid',
    shortLabel: 'Dot Grid',
    description: 'Clean 20px architectural dot matrix without code or pipeline linework',
  },
  {
    id: 'pure-flat',
    label: 'Pure Flat Matte',
    shortLabel: 'Pure Flat',
    description: 'Clean uniform matte canvas wash with zero pattern overlay',
  },
];

export function resolveCanvasBackdropId(raw: unknown): CanvasBackdropId {
  if (
    typeof raw === 'string' &&
    CANVAS_BACKDROP_OPTIONS.some((opt) => opt.id === raw)
  ) {
    return raw as CanvasBackdropId;
  }
  return DEFAULT_CANVAS_BACKDROP;
}

export function resolveEffectiveBackdropPattern(
  backdrop: CanvasBackdropId,
  themeId: ThemeId
): Exclude<CanvasBackdropId, 'auto'> {
  if (backdrop !== 'auto') return backdrop;
  if (
    themeId.startsWith('emerald-mint') ||
    themeId.startsWith('ocean-sapphire') ||
    themeId.startsWith('sunset-coral') ||
    themeId.startsWith('soft-blush-pink') ||
    themeId.startsWith('coquette-rose')
  ) {
    return 'misty-contours';
  }
  if (themeId.startsWith('noir-monochrome-light')) {
    return 'micro-dot-grid';
  }
  return 'code-dag-blueprint';
}

export function getPaletteSlugForFamily(familyId: ColorFamilyId): string {
  return familyId === 'noir-monochrome' ? 'noir' : familyId;
}

export interface ThemeOptionMeta {
  id: ThemeId;
  familyId: ColorFamilyId;
  paletteSlug: string;
  familyName: string;
  mode: ColorMode;
  name: string;
  collection: ThemeCollection;
  collectionLabel: string;
  tag: string;
  isDark: boolean;
  featuredClay?: boolean;
  primaryColor: string;
  secondaryColor: string;
  outerFrame: string;
  stripBg: string;
  frame: string;
  canvas: string;
  surface: string;
  surfaceMuted: string;
  elevated: string;
  card: string;
  sidebar: string;
  secondary: string;
  border: string;
  borderHairline: string;
  text: string;
  textSecondary: string;
  accent: string;
  accentHover: string;
  accentInk: string;
  accentContrast: string;
  accentSoftBg: string;
  accentSoftBorder: string;
  secondaryAccent: string;
  exploreContrast: string;
  dotGridColor: string;
  backdropTint: string;
  shellGrad: string;
  asideGrad: string;
  activePill: string;
  heroBg: string;
  heroGrad: string;
  bannerGrad: string;
  chartBg: string;
  pillBg: string;
  kpi1: string;
  kpi2: string;
  kpi3: string;
  kpi4: string;
  shadow: string;
  palette: [string, string, string, string, string];
}

export interface ColorFamilyMeta {
  id: ColorFamilyId;
  paletteSlug: string;
  name: string;
  collection: ThemeCollection;
  collectionLabel: string;
  tagline: string;
  featuredClay?: boolean;
  lightThemeId: ThemeId;
  darkThemeId: ThemeId;
  lightSwatch: string;
  darkSwatch: string;
  accentSwatch: string;
}

export const DEFAULT_COLOR_FAMILY: ColorFamilyId = 'lavender';
export const DEFAULT_COLOR_MODE: ColorMode = 'light';
export const DEFAULT_THEME_ID: ThemeId = 'lavender-light';
export const DEFAULT_DARK_THEME_ID: ThemeId = 'lavender-dark';

export const FEATURED_CLAY_THEME_IDS: ThemeId[] = [
  'lavender-light',
  'lavender-dark',
  'noir-monochrome-light',
  'noir-monochrome-dark',
  'soft-blush-pink-light',
  'soft-blush-pink-dark',
  'crimson-obsidian-dark',
  'emerald-mint-light',
  'ocean-sapphire-light',
  'cyber-cyan-dark',
];

function mixHex(hexA: string, hexB: string, weightB: number): string {
  const cleanA = hexA.replace('#', '');
  const cleanB = hexB.replace('#', '');
  if (cleanA.length !== 6 || cleanB.length !== 6) return hexA;
  const rA = parseInt(cleanA.slice(0, 2), 16);
  const gA = parseInt(cleanA.slice(2, 4), 16);
  const bA = parseInt(cleanA.slice(4, 6), 16);
  const rB = parseInt(cleanB.slice(0, 2), 16);
  const gB = parseInt(cleanB.slice(2, 4), 16);
  const bB = parseInt(cleanB.slice(4, 6), 16);
  const r = Math.round(rA + (rB - rA) * weightB);
  const g = Math.round(gA + (gB - gA) * weightB);
  const b = Math.round(bA + (bB - bA) * weightB);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`.toUpperCase();
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(124, 77, 255, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function srgbToLinear(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function getLum(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 0.2;
  const r = srgbToLinear(parseInt(clean.slice(0, 2), 16));
  const g = srgbToLinear(parseInt(clean.slice(2, 4), 16));
  const b = srgbToLinear(parseInt(clean.slice(4, 6), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function shiftHex(hex: string, delta: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const clamp = (v: number) => Math.max(0, Math.min(255, v));
  const r = clamp(parseInt(clean.slice(0, 2), 16) + delta);
  const g = clamp(parseInt(clean.slice(2, 4), 16) + delta);
  const b = clamp(parseInt(clean.slice(4, 6), 16) + delta);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`.toUpperCase();
}

function computeContrastInk(bgHex: string, darkInk = '#141416'): string {
  const lum = getLum(bgHex);
  const whiteContrast = 1.05 / (lum + 0.05);
  const darkContrast = (lum + 0.05) / (getLum(darkInk) + 0.05);
  return darkContrast > whiteContrast ? darkInk : '#FFFFFF';
}

function getContrastRatio(hexA: string, hexB: string): number {
  const la = getLum(hexA);
  const lb = getLum(hexB);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function ensureReadableAccentInk(
  accent: string,
  againstBg: string,
  isDark: boolean,
  minRatio = 4.65
): string {
  let candidate = accent;
  for (let i = 0; i < 16; i += 1) {
    if (getContrastRatio(candidate, againstBg) >= minRatio) return candidate;
    candidate = shiftHex(candidate, isDark ? 10 : -10);
  }
  return candidate;
}

interface ThemeSeed {
  id: ThemeId;
  familyId: ColorFamilyId;
  familyName: string;
  mode: ColorMode;
  name: string;
  collection: ThemeCollection;
  collectionLabel: string;
  tag: string;
  isDark: boolean;
  featuredClay?: boolean;
  bg: string;
  primary: string;
  secondary: string;
  text: string;
  accent: string;
  surfaceOverride?: string;
  surfaceMutedOverride?: string;
  cardOverride?: string;
  sidebarOverride?: string;
  borderOverride?: string;
  textSecondaryOverride?: string;
  accentHoverOverride?: string;
  accentInkOverride?: string;
  accentContrastOverride?: string;
  accentSoftBgOverride?: string;
  accentSoftBorderOverride?: string;
  secondaryAccentOverride?: string;
  shadowOverride?: string;
  dotGridColorOverride?: string;
  backdropTintOverride?: string;
}

function buildTheme(seed: ThemeSeed): ThemeOptionMeta {
  const {
    id,
    familyId,
    familyName,
    mode,
    name,
    collection,
    collectionLabel,
    tag,
    isDark,
    featuredClay,
    bg,
    primary,
    secondary,
    text,
    accent,
    surfaceOverride,
    surfaceMutedOverride,
    cardOverride,
    sidebarOverride,
    borderOverride,
    textSecondaryOverride,
    accentHoverOverride,
    accentInkOverride,
    accentContrastOverride,
    accentSoftBgOverride,
    accentSoftBorderOverride,
    secondaryAccentOverride,
    shadowOverride,
    dotGridColorOverride,
    backdropTintOverride,
  } = seed;

  const paletteSlug = getPaletteSlugForFamily(familyId);

  if (isDark) {
    const outerFrame = bg;
    const card = cardOverride || surfaceOverride || mixHex(bg, secondary, 0.36);
    const surface = surfaceOverride || card;
    const surfaceMuted = surfaceMutedOverride || secondary;
    const elevated = mixHex(card, secondary, 0.45);
    const sidebar = sidebarOverride || card;
    const border = borderOverride || mixHex(secondary, text, 0.14);
    const textSecondary = textSecondaryOverride || mixHex(text, bg, 0.36);
    const heroBg = surfaceMuted;
    const stripBg = mixHex(bg, secondary, 0.42);
    const activePill = surfaceMuted;
    const pillBg = surface;
    const chartBg = card;
    const secondaryAccent = secondaryAccentOverride || primary;
    const accentHover = accentHoverOverride || shiftHex(accent, 12);
    const accentInk =
      accentInkOverride || ensureReadableAccentInk(accent, card, true);
    const accentContrast =
      accentContrastOverride || computeContrastInk(accent, bg);
    const accentSoftBg = accentSoftBgOverride || hexToRgba(accent, 0.14);
    const accentSoftBorder = accentSoftBorderOverride || hexToRgba(accent, 0.34);
    const exploreContrast = computeContrastInk(secondaryAccent, bg);
    const dotGridColor = dotGridColorOverride || hexToRgba(accent, 0.1);
    const backdropTint = backdropTintOverride || hexToRgba(accent, 0.045);
    const kpi1 = mixHex(card, secondary, 0.34);
    const kpi2 = surfaceMuted;
    const kpi3 = mixHex(card, secondary, 0.24);
    const kpi4 = mixHex(card, secondary, 0.42);
    return {
      id,
      familyId,
      paletteSlug,
      familyName,
      mode,
      name,
      collection,
      collectionLabel,
      tag,
      isDark: true,
      featuredClay,
      primaryColor: primary,
      secondaryColor: surfaceMuted,
      outerFrame,
      stripBg,
      frame: bg,
      canvas: bg,
      surface,
      surfaceMuted,
      elevated,
      card,
      sidebar,
      secondary: surfaceMuted,
      border,
      borderHairline: border,
      text,
      textSecondary,
      accent,
      accentHover,
      accentInk,
      accentContrast,
      accentSoftBg,
      accentSoftBorder,
      secondaryAccent,
      exploreContrast,
      dotGridColor,
      backdropTint,
      shellGrad: bg,
      asideGrad: sidebar,
      activePill,
      heroBg,
      heroGrad: heroBg,
      bannerGrad: heroBg,
      chartBg,
      pillBg,
      kpi1,
      kpi2,
      kpi3,
      kpi4,
      shadow: shadowOverride || '0 1px 3px rgba(0, 0, 0, 0.28)',
      palette: [bg, card, surfaceMuted, text, accent],
    };
  }

  const outerFrame = bg;
  const card = cardOverride || '#FFFFFF';
  const surface = surfaceOverride || card;
  const surfaceMuted = surfaceMutedOverride || secondary;
  const elevated = surface;
  const sidebar = sidebarOverride || surface;
  const border = borderOverride || mixHex(secondary, text, 0.14);
  const textSecondary = textSecondaryOverride || mixHex(text, bg, 0.3);
  const heroBg = surfaceMuted;
  const stripBg = mixHex(surfaceMuted, bg, 0.38);
  const activePill = surface;
  const pillBg = surface;
  const chartBg = card;
  const secondaryAccent = secondaryAccentOverride || mixHex(accent, text, 0.14);
  const accentHover = accentHoverOverride || shiftHex(accent, -14);
  const accentInk =
    accentInkOverride || ensureReadableAccentInk(accent, card, false);
  const accentContrast =
    accentContrastOverride || computeContrastInk(accent, '#141416');
  const accentSoftBg = accentSoftBgOverride || surfaceMuted;
  const accentSoftBorder = accentSoftBorderOverride || hexToRgba(accent, 0.32);
  const exploreContrast = computeContrastInk(secondaryAccent, '#141416');
  const dotGridColor = dotGridColorOverride || hexToRgba(accent, 0.11);
  const backdropTint = backdropTintOverride || hexToRgba(accent, 0.04);
  const kpi1 = mixHex(bg, surfaceMuted, 0.6);
  const kpi2 = surfaceMuted;
  const kpi3 = mixHex(bg, surfaceMuted, 0.4);
  const kpi4 = mixHex(bg, surfaceMuted, 0.8);

  return {
    id,
    familyId,
    paletteSlug,
    familyName,
    mode,
    name,
    collection,
    collectionLabel,
    tag,
    isDark: false,
    featuredClay,
    primaryColor: primary,
    secondaryColor: surfaceMuted,
    outerFrame,
    stripBg,
    frame: bg,
    canvas: bg,
    surface,
    surfaceMuted,
    elevated,
    card,
    sidebar,
    secondary: surfaceMuted,
    border,
    borderHairline: border,
    text,
    textSecondary,
    accent,
    accentHover,
    accentInk,
    accentContrast,
    accentSoftBg,
    accentSoftBorder,
    secondaryAccent,
    exploreContrast,
    dotGridColor,
    backdropTint,
    shellGrad: bg,
    asideGrad: sidebar,
    activePill,
    heroBg,
    heroGrad: heroBg,
    bannerGrad: heroBg,
    chartBg,
    pillBg,
    kpi1,
    kpi2,
    kpi3,
    kpi4,
    shadow: shadowOverride || '0 1px 3px rgba(15, 23, 42, 0.04)',
    palette: [bg, card, surfaceMuted, text, accent],
  };
}

interface ColorFamilySeed {
  id: ColorFamilyId;
  name: string;
  collection: ThemeCollection;
  collectionLabel: string;
  tagline: string;
  featuredClay?: boolean;
  light: {
    bg: string;
    surfaceOverride?: string;
    surfaceMutedOverride?: string;
    cardOverride?: string;
    sidebarOverride?: string;
    borderOverride?: string;
    textSecondaryOverride?: string;
    accentHoverOverride?: string;
    accentInkOverride?: string;
    accentContrastOverride?: string;
    accentSoftBgOverride?: string;
    accentSoftBorderOverride?: string;
    secondaryAccentOverride?: string;
    shadowOverride?: string;
    dotGridColorOverride?: string;
    backdropTintOverride?: string;
    primary: string;
    secondary: string;
    text: string;
    accent: string;
    tag: string;
  };
  dark: {
    bg: string;
    surfaceOverride?: string;
    surfaceMutedOverride?: string;
    cardOverride?: string;
    sidebarOverride?: string;
    borderOverride?: string;
    textSecondaryOverride?: string;
    accentHoverOverride?: string;
    accentInkOverride?: string;
    accentContrastOverride?: string;
    accentSoftBgOverride?: string;
    accentSoftBorderOverride?: string;
    secondaryAccentOverride?: string;
    shadowOverride?: string;
    dotGridColorOverride?: string;
    backdropTintOverride?: string;
    primary: string;
    secondary: string;
    text: string;
    accent: string;
    tag: string;
  };
}

const COLOR_FAMILY_SEEDS: ColorFamilySeed[] = [
  {
    id: 'lavender',
    name: 'Lavender',
    collection: 'violet',
    collectionLabel: 'Matte Lavender',
    tagline: 'Soft pale lavender canvas (#F6F3FB), white Bento cards & matte #B57EDC accent (Default)',
    featuredClay: true,
    light: {
      bg: '#F6F3FB',
      surfaceOverride: '#FFFFFF',
      surfaceMutedOverride: '#F2EBF9',
      cardOverride: '#FFFFFF',
      sidebarOverride: '#FFFFFF',
      borderOverride: '#E5D9F2',
      textSecondaryOverride: '#5B5670',
      accentHoverOverride: '#6D3B96',
      accentInkOverride: '#6D3B96',
      accentContrastOverride: '#FFFFFF',
      accentSoftBgOverride: '#F2EBF9',
      accentSoftBorderOverride: '#B57EDC',
      secondaryAccentOverride: '#6D3B96',
      shadowOverride: '0 1px 3px rgba(15, 23, 42, 0.04)',
      dotGridColorOverride: 'rgba(181, 126, 220, 0.14)',
      backdropTintOverride: 'rgba(181, 126, 220, 0.04)',
      primary: '#B57EDC',
      secondary: '#F2EBF9',
      text: '#1E1B2E',
      accent: '#8E58B8',
      tag: 'Default Light Lavender (#F6F3FB), #FFFFFF cards, #E5D9F2 borders & #B57EDC lavender family',
    },
    dark: {
      bg: '#110E1A',
      surfaceOverride: '#191526',
      surfaceMutedOverride: '#231E35',
      cardOverride: '#191526',
      sidebarOverride: '#191526',
      borderOverride: '#2E2745',
      textSecondaryOverride: '#A7A0C2',
      accentHoverOverride: '#C18EE6',
      accentInkOverride: '#C99EEB',
      accentContrastOverride: '#14101D',
      accentSoftBgOverride: 'rgba(181, 126, 220, 0.16)',
      accentSoftBorderOverride: 'rgba(181, 126, 220, 0.36)',
      secondaryAccentOverride: '#9B76C9',
      dotGridColorOverride: 'rgba(181, 126, 220, 0.10)',
      backdropTintOverride: 'rgba(181, 126, 220, 0.045)',
      primary: '#B57EDC',
      secondary: '#231E35',
      text: '#ECEAF4',
      accent: '#B57EDC',
      tag: 'Deep matte plum-slate canvas (#110E1A), #191526 cards & #B57EDC accent',
    },
  },
  {
    id: 'noir-monochrome',
    name: 'Noir Monochrome',
    collection: 'monochrome',
    collectionLabel: 'Black & White',
    tagline: 'Crisp Swiss Black & White (#F4F4F5 light / #0D0D0F dark)',
    featuredClay: true,
    light: {
      bg: '#F4F4F5',
      surfaceOverride: '#FFFFFF',
      surfaceMutedOverride: '#ECECEF',
      cardOverride: '#FFFFFF',
      sidebarOverride: '#FFFFFF',
      borderOverride: '#E4E4E7',
      textSecondaryOverride: '#52525B',
      accentHoverOverride: '#27272A',
      accentInkOverride: '#18181B',
      accentContrastOverride: '#FFFFFF',
      accentSoftBgOverride: '#ECECEF',
      accentSoftBorderOverride: '#D4D4D8',
      secondaryAccentOverride: '#27272A',
      shadowOverride: '0 1px 3px rgba(17, 17, 17, 0.05)',
      dotGridColorOverride: 'rgba(24, 24, 27, 0.10)',
      backdropTintOverride: 'rgba(24, 24, 27, 0.04)',
      primary: '#18181B',
      secondary: '#ECECEF',
      text: '#18181B',
      accent: '#18181B',
      tag: 'Black & White (#F4F4F5 canvas, #FFFFFF cards, #18181B buttons & pills)',
    },
    dark: {
      bg: '#0D0D0F',
      surfaceOverride: '#16161A',
      surfaceMutedOverride: '#202026',
      cardOverride: '#16161A',
      sidebarOverride: '#16161A',
      borderOverride: '#2A2A32',
      textSecondaryOverride: '#A1A1AA',
      accentHoverOverride: '#FFFFFF',
      accentInkOverride: '#F4F4F5',
      accentContrastOverride: '#0D0D0F',
      accentSoftBgOverride: 'rgba(244, 244, 245, 0.12)',
      accentSoftBorderOverride: 'rgba(244, 244, 245, 0.28)',
      secondaryAccentOverride: '#E4E4E7',
      dotGridColorOverride: 'rgba(244, 244, 245, 0.08)',
      backdropTintOverride: 'rgba(244, 244, 245, 0.04)',
      primary: '#F4F4F5',
      secondary: '#202026',
      text: '#F4F4F5',
      accent: '#F4F4F5',
      tag: 'Matte Noir (#0D0D0F canvas, #16161A cards, #F4F4F5 buttons & #0D0D0F text)',
    },
  },
  {
    id: 'soft-blush-pink',
    name: 'Soft Blush Pink',
    collection: 'pink',
    collectionLabel: 'Matte Blush',
    tagline: 'Calm blush paper (#FAF3F5) & matte rose-plum dark mode (#171014)',
    featuredClay: true,
    light: {
      bg: '#FAF3F5',
      surfaceOverride: '#FFFFFF',
      surfaceMutedOverride: '#F6E6EB',
      cardOverride: '#FFFFFF',
      sidebarOverride: '#FFFFFF',
      borderOverride: '#EDD8DF',
      textSecondaryOverride: '#745F66',
      accentContrastOverride: '#FFFFFF',
      accentSoftBgOverride: '#F6E6EB',
      accentSoftBorderOverride: '#E7C7D2',
      primary: '#B55D79',
      secondary: '#F6E6EB',
      text: '#3A232B',
      accent: '#B55D79',
      tag: 'Blush paper (#FAF3F5), #F6E6EB soft tint & matte rose (#B55D79)',
    },
    dark: {
      bg: '#171014',
      surfaceOverride: '#21171C',
      surfaceMutedOverride: '#2B1E25',
      cardOverride: '#21171C',
      sidebarOverride: '#21171C',
      borderOverride: '#3A2932',
      textSecondaryOverride: '#B09BA4',
      accentContrastOverride: '#171014',
      accentSoftBgOverride: 'rgba(226, 141, 168, 0.14)',
      accentSoftBorderOverride: 'rgba(226, 141, 168, 0.34)',
      primary: '#E28DA8',
      secondary: '#2B1E25',
      text: '#F5EAF0',
      accent: '#E28DA8',
      tag: 'Matte rose-plum night (#171014), #21171C cards & #E28DA8 accent',
    },
  },
  {
    id: 'crimson-obsidian',
    name: 'Crimson & Obsidian',
    collection: 'red',
    collectionLabel: 'Matte Crimson',
    tagline: 'Editorial porcelain crimson (#F9F3F4) & matte obsidian (#140D0E)',
    featuredClay: true,
    light: {
      bg: '#F9F3F4',
      surfaceOverride: '#FFFFFF',
      surfaceMutedOverride: '#F5E5E7',
      cardOverride: '#FFFFFF',
      sidebarOverride: '#FFFFFF',
      borderOverride: '#ECD6D9',
      textSecondaryOverride: '#70585B',
      accentContrastOverride: '#FFFFFF',
      accentSoftBgOverride: '#F5E5E7',
      accentSoftBorderOverride: '#E5C3C7',
      primary: '#A8323D',
      secondary: '#F5E5E7',
      text: '#36171B',
      accent: '#A8323D',
      tag: 'Porcelain canvas (#F9F3F4) with matte crimson (#A8323D)',
    },
    dark: {
      bg: '#140D0E',
      surfaceOverride: '#1E1416',
      surfaceMutedOverride: '#291B1E',
      cardOverride: '#1E1416',
      sidebarOverride: '#1E1416',
      borderOverride: '#392529',
      textSecondaryOverride: '#A99B9D',
      accentContrastOverride: '#140D0E',
      accentSoftBgOverride: 'rgba(224, 108, 117, 0.15)',
      accentSoftBorderOverride: 'rgba(224, 108, 117, 0.34)',
      primary: '#E06C75',
      secondary: '#291B1E',
      text: '#F6EAEB',
      accent: '#E06C75',
      tag: 'Matte obsidian (#140D0E), #1E1416 cards & calm crimson (#E06C75)',
    },
  },
  {
    id: 'coquette-rose',
    name: 'Coquette Rose',
    collection: 'pink',
    collectionLabel: 'Matte Rose-Berry',
    tagline: 'Muted peony paper (#FBF4F7) & dusty rosewood midnight (#181015)',
    featuredClay: true,
    light: {
      bg: '#FBF4F7',
      surfaceOverride: '#FFFFFF',
      surfaceMutedOverride: '#F6E6ED',
      cardOverride: '#FFFFFF',
      sidebarOverride: '#FFFFFF',
      borderOverride: '#EDD7E1',
      textSecondaryOverride: '#755E68',
      accentSoftBgOverride: '#F6E6ED',
      accentSoftBorderOverride: '#E6C6D5',
      primary: '#C2648A',
      secondary: '#F6E6ED',
      text: '#3D222E',
      accent: '#C2648A',
      tag: 'Peony paper (#FBF4F7) & matte rose-berry (#C2648A)',
    },
    dark: {
      bg: '#181015',
      surfaceOverride: '#23171F',
      surfaceMutedOverride: '#2E1F29',
      cardOverride: '#23171F',
      sidebarOverride: '#23171F',
      borderOverride: '#3D2936',
      textSecondaryOverride: '#AC9BA5',
      accentContrastOverride: '#181015',
      accentSoftBgOverride: 'rgba(232, 146, 181, 0.14)',
      accentSoftBorderOverride: 'rgba(232, 146, 181, 0.34)',
      primary: '#E892B5',
      secondary: '#2E1F29',
      text: '#F6EBF0',
      accent: '#E892B5',
      tag: 'Rosewood night (#181015), #23171F cards & soft rose (#E892B5)',
    },
  },
  {
    id: 'emerald-mint',
    name: 'Emerald Mint',
    collection: 'palette',
    collectionLabel: 'Matte Sage-Emerald',
    tagline: 'Botanical sage paper (#F2F7F4) & calm forest slate night (#0D1612)',
    featuredClay: true,
    light: {
      bg: '#F2F7F4',
      surfaceOverride: '#FFFFFF',
      surfaceMutedOverride: '#E4F0EA',
      cardOverride: '#FFFFFF',
      sidebarOverride: '#FFFFFF',
      borderOverride: '#D3E5DB',
      textSecondaryOverride: '#52685E',
      accentContrastOverride: '#FFFFFF',
      accentSoftBgOverride: '#E4F0EA',
      accentSoftBorderOverride: '#BFE0CE',
      primary: '#2F7D5B',
      secondary: '#E4F0EA',
      text: '#142C22',
      accent: '#2F7D5B',
      tag: 'Botanical sage (#F2F7F4) with matte sage-emerald (#2F7D5B)',
    },
    dark: {
      bg: '#0D1612',
      surfaceOverride: '#15221C',
      surfaceMutedOverride: '#1E2F27',
      cardOverride: '#15221C',
      sidebarOverride: '#15221C',
      borderOverride: '#273E34',
      textSecondaryOverride: '#98A8A0',
      accentContrastOverride: '#0D1612',
      accentSoftBgOverride: 'rgba(107, 196, 155, 0.14)',
      accentSoftBorderOverride: 'rgba(107, 196, 155, 0.34)',
      primary: '#6BC49B',
      secondary: '#1E2F27',
      text: '#EAF4EF',
      accent: '#6BC49B',
      tag: 'Matte pine night (#0D1612), #15221C cards & muted mint (#6BC49B)',
    },
  },
  {
    id: 'ocean-sapphire',
    name: 'Ocean Sapphire',
    collection: 'palette',
    collectionLabel: 'Matte Sapphire',
    tagline: 'Glacier daylight (#F2F5F9) & calm midnight navy (#0D131A)',
    featuredClay: true,
    light: {
      bg: '#F2F5F9',
      surfaceOverride: '#FFFFFF',
      surfaceMutedOverride: '#E6EDF6',
      cardOverride: '#FFFFFF',
      sidebarOverride: '#FFFFFF',
      borderOverride: '#D4E0EE',
      textSecondaryOverride: '#556272',
      accentContrastOverride: '#FFFFFF',
      accentSoftBgOverride: '#E6EDF6',
      accentSoftBorderOverride: '#C2D4EA',
      primary: '#2B5B84',
      secondary: '#E6EDF6',
      text: '#142336',
      accent: '#2B5B84',
      tag: 'Glacier paper (#F2F5F9) with matte slate-sapphire (#2B5B84)',
    },
    dark: {
      bg: '#0D131A',
      surfaceOverride: '#151E29',
      surfaceMutedOverride: '#1E2A39',
      cardOverride: '#151E29',
      sidebarOverride: '#151E29',
      borderOverride: '#28384B',
      textSecondaryOverride: '#99A3B0',
      accentContrastOverride: '#0D131A',
      accentSoftBgOverride: 'rgba(111, 163, 210, 0.14)',
      accentSoftBorderOverride: 'rgba(111, 163, 210, 0.34)',
      primary: '#6FA3D2',
      secondary: '#1E2A39',
      text: '#EAF0F8',
      accent: '#6FA3D2',
      tag: 'Midnight navy (#0D131A), #151E29 cards & matte sapphire (#6FA3D2)',
    },
  },
  {
    id: 'sunset-coral',
    name: 'Sunset Coral',
    collection: 'palette',
    collectionLabel: 'Matte Coral',
    tagline: 'Warm linen daylight (#FBF5F2) & burnt terracotta dusk (#18110E)',
    featuredClay: true,
    light: {
      bg: '#FBF5F2',
      surfaceOverride: '#FFFFFF',
      surfaceMutedOverride: '#F6E8E2',
      cardOverride: '#FFFFFF',
      sidebarOverride: '#FFFFFF',
      borderOverride: '#ECDAD1',
      textSecondaryOverride: '#725E55',
      accentSoftBgOverride: '#F6E8E2',
      accentSoftBorderOverride: '#E7C8BA',
      primary: '#C45D3B',
      secondary: '#F6E8E2',
      text: '#362018',
      accent: '#C45D3B',
      tag: 'Warm linen paper (#FBF5F2) with matte coral-terracotta (#C45D3B)',
    },
    dark: {
      bg: '#18110E',
      surfaceOverride: '#241915',
      surfaceMutedOverride: '#2F211C',
      cardOverride: '#241915',
      sidebarOverride: '#241915',
      borderOverride: '#3E2D26',
      textSecondaryOverride: '#AA9C96',
      accentContrastOverride: '#18110E',
      accentSoftBgOverride: 'rgba(232, 139, 106, 0.14)',
      accentSoftBorderOverride: 'rgba(232, 139, 106, 0.34)',
      primary: '#E88B6A',
      secondary: '#2F211C',
      text: '#F6EDE9',
      accent: '#E88B6A',
      tag: 'Espresso dusk (#18110E), #241915 cards & matte coral (#E88B6A)',
    },
  },
  {
    id: 'cyber-cyan',
    name: 'Cyber Cyan',
    collection: 'palette',
    collectionLabel: 'Matte Teal-Cyan',
    tagline: 'Mineral-aqua daylight (#F1F7F8) & deep slate-teal (#0C1517)',
    featuredClay: true,
    light: {
      bg: '#F1F7F8',
      surfaceOverride: '#FFFFFF',
      surfaceMutedOverride: '#E4F0F2',
      cardOverride: '#FFFFFF',
      sidebarOverride: '#FFFFFF',
      borderOverride: '#D1E4E8',
      textSecondaryOverride: '#53676B',
      accentContrastOverride: '#FFFFFF',
      accentSoftBgOverride: '#E4F0F2',
      accentSoftBorderOverride: '#BCD9DE',
      primary: '#1F6F78',
      secondary: '#E4F0F2',
      text: '#12292E',
      accent: '#1F6F78',
      tag: 'Mineral aqua (#F1F7F8) with matte teal-cyan (#1F6F78)',
    },
    dark: {
      bg: '#0C1517',
      surfaceOverride: '#132024',
      surfaceMutedOverride: '#1B2D33',
      cardOverride: '#132024',
      sidebarOverride: '#132024',
      borderOverride: '#243B42',
      textSecondaryOverride: '#97A5A8',
      accentContrastOverride: '#0C1517',
      accentSoftBgOverride: 'rgba(91, 182, 194, 0.14)',
      accentSoftBorderOverride: 'rgba(91, 182, 194, 0.34)',
      primary: '#5BB6C2',
      secondary: '#1B2D33',
      text: '#E9F4F6',
      accent: '#5BB6C2',
      tag: 'Nocturnal slate (#0C1517), #132024 cards & matte cyan (#5BB6C2)',
    },
  },
  {
    id: 'amber-gold',
    name: 'Amber Gold',
    collection: 'palette',
    collectionLabel: 'Matte Amber-Ochre',
    tagline: 'Warm honey parchment (#FAF6EE) & obsidian bronze (#17130C)',
    light: {
      bg: '#FAF6EE',
      surfaceOverride: '#FFFFFF',
      surfaceMutedOverride: '#F4EBD9',
      cardOverride: '#FFFFFF',
      sidebarOverride: '#FFFFFF',
      borderOverride: '#E8DCC3',
      textSecondaryOverride: '#6D624F',
      accentContrastOverride: '#FFFFFF',
      accentSoftBgOverride: '#F4EBD9',
      accentSoftBorderOverride: '#E1CEAA',
      primary: '#9E6B1B',
      secondary: '#F4EBD9',
      text: '#332612',
      accent: '#9E6B1B',
      tag: 'Parchment linen (#FAF6EE) with matte amber-ochre (#9E6B1B)',
    },
    dark: {
      bg: '#17130C',
      surfaceOverride: '#221C12',
      surfaceMutedOverride: '#2D2518',
      cardOverride: '#221C12',
      sidebarOverride: '#221C12',
      borderOverride: '#3B301F',
      textSecondaryOverride: '#A89F92',
      accentContrastOverride: '#17130C',
      accentSoftBgOverride: 'rgba(217, 162, 70, 0.14)',
      accentSoftBorderOverride: 'rgba(217, 162, 70, 0.34)',
      primary: '#D9A246',
      secondary: '#2D2518',
      text: '#F5EFE2',
      accent: '#D9A246',
      tag: 'Obsidian bronze (#17130C), #221C12 cards & matte gold (#D9A246)',
    },
  },
  {
    id: 'periwinkle-sky',
    name: 'Periwinkle Sky',
    collection: 'violet',
    collectionLabel: 'Matte Periwinkle',
    tagline: 'Periwinkle mist (#F3F5FC) & calm twilight indigo (#0F121E)',
    light: {
      bg: '#F3F5FC',
      surfaceOverride: '#FFFFFF',
      surfaceMutedOverride: '#E7ECFA',
      cardOverride: '#FFFFFF',
      sidebarOverride: '#FFFFFF',
      borderOverride: '#D7DFF5',
      textSecondaryOverride: '#5A5F78',
      accentContrastOverride: '#FFFFFF',
      accentSoftBgOverride: '#E7ECFA',
      accentSoftBorderOverride: '#C4D0F0',
      primary: '#4B5FC7',
      secondary: '#E7ECFA',
      text: '#1A1F3B',
      accent: '#4B5FC7',
      tag: 'Periwinkle mist (#F3F5FC) with matte periwinkle (#4B5FC7)',
    },
    dark: {
      bg: '#0F121E',
      surfaceOverride: '#171B2E',
      surfaceMutedOverride: '#202640',
      cardOverride: '#171B2E',
      sidebarOverride: '#171B2E',
      borderOverride: '#2B3252',
      textSecondaryOverride: '#9C9FB0',
      accentContrastOverride: '#0F121E',
      accentSoftBgOverride: 'rgba(137, 155, 242, 0.14)',
      accentSoftBorderOverride: 'rgba(137, 155, 242, 0.34)',
      primary: '#899BF2',
      secondary: '#202640',
      text: '#ECEEF8',
      accent: '#899BF2',
      tag: 'Twilight indigo (#0F121E), #171B2E cards & matte periwinkle (#899BF2)',
    },
  },
  {
    id: 'plum-berry',
    name: 'Plum Berry',
    collection: 'pink',
    collectionLabel: 'Matte Plum',
    tagline: 'Orchid cream daylight (#F8F2F8) & aubergine night (#160E16)',
    light: {
      bg: '#F8F2F8',
      surfaceOverride: '#FFFFFF',
      surfaceMutedOverride: '#EFE2EF',
      cardOverride: '#FFFFFF',
      sidebarOverride: '#FFFFFF',
      borderOverride: '#E4D1E4',
      textSecondaryOverride: '#6C596C',
      accentContrastOverride: '#FFFFFF',
      accentSoftBgOverride: '#EFE2EF',
      accentSoftBorderOverride: '#D8BBD8',
      primary: '#7E3F75',
      secondary: '#EFE2EF',
      text: '#311A2E',
      accent: '#7E3F75',
      tag: 'Orchid cream (#F8F2F8) with matte plum (#7E3F75)',
    },
    dark: {
      bg: '#160E16',
      surfaceOverride: '#221622',
      surfaceMutedOverride: '#2D1D2D',
      cardOverride: '#221622',
      sidebarOverride: '#221622',
      borderOverride: '#3B273B',
      textSecondaryOverride: '#A89AA8',
      accentContrastOverride: '#160E16',
      accentSoftBgOverride: 'rgba(196, 123, 189, 0.14)',
      accentSoftBorderOverride: 'rgba(196, 123, 189, 0.34)',
      primary: '#C47BBD',
      secondary: '#2D1D2D',
      text: '#F4EAF3',
      accent: '#C47BBD',
      tag: 'Aubergine night (#160E16), #221622 cards & matte plum (#C47BBD)',
    },
  },
];

export const COLOR_FAMILIES: ColorFamilyMeta[] = COLOR_FAMILY_SEEDS.map((fam) => ({
  id: fam.id,
  paletteSlug: getPaletteSlugForFamily(fam.id),
  name: fam.name,
  collection: fam.collection,
  collectionLabel: fam.collectionLabel,
  tagline: fam.tagline,
  featuredClay: fam.featuredClay,
  lightThemeId: `${fam.id}-light` as ThemeId,
  darkThemeId: `${fam.id}-dark` as ThemeId,
  lightSwatch: fam.light.bg,
  darkSwatch: fam.dark.bg,
  accentSwatch: fam.id === 'lavender' ? '#B57EDC' : fam.light.accent,
}));

export const THEME_OPTIONS: ThemeOptionMeta[] = COLOR_FAMILY_SEEDS.flatMap((fam) => [
  buildTheme({
    id: `${fam.id}-light` as ThemeId,
    familyId: fam.id,
    familyName: fam.name,
    mode: 'light',
    name: `${fam.name} Light`,
    collection: fam.collection,
    collectionLabel: fam.collectionLabel,
    tag: fam.light.tag,
    isDark: false,
    featuredClay: fam.featuredClay,
    bg: fam.light.bg,
    surfaceOverride: fam.light.surfaceOverride,
    surfaceMutedOverride: fam.light.surfaceMutedOverride,
    cardOverride: fam.light.cardOverride,
    sidebarOverride: fam.light.sidebarOverride,
    borderOverride: fam.light.borderOverride,
    textSecondaryOverride: fam.light.textSecondaryOverride,
    accentHoverOverride: fam.light.accentHoverOverride,
    accentInkOverride: fam.light.accentInkOverride,
    accentContrastOverride: fam.light.accentContrastOverride,
    accentSoftBgOverride: fam.light.accentSoftBgOverride,
    accentSoftBorderOverride: fam.light.accentSoftBorderOverride,
    secondaryAccentOverride: fam.light.secondaryAccentOverride,
    shadowOverride: fam.light.shadowOverride,
    dotGridColorOverride: fam.light.dotGridColorOverride,
    backdropTintOverride: fam.light.backdropTintOverride,
    primary: fam.light.primary,
    secondary: fam.light.secondary,
    text: fam.light.text,
    accent: fam.light.accent,
  }),
  buildTheme({
    id: `${fam.id}-dark` as ThemeId,
    familyId: fam.id,
    familyName: fam.name,
    mode: 'dark',
    name: `${fam.name} Dark`,
    collection: fam.collection,
    collectionLabel: fam.collectionLabel,
    tag: fam.dark.tag,
    isDark: true,
    featuredClay: fam.featuredClay,
    bg: fam.dark.bg,
    surfaceOverride: fam.dark.surfaceOverride,
    surfaceMutedOverride: fam.dark.surfaceMutedOverride,
    cardOverride: fam.dark.cardOverride,
    sidebarOverride: fam.dark.sidebarOverride,
    borderOverride: fam.dark.borderOverride,
    textSecondaryOverride: fam.dark.textSecondaryOverride,
    accentHoverOverride: fam.dark.accentHoverOverride,
    accentInkOverride: fam.dark.accentInkOverride,
    accentContrastOverride: fam.dark.accentContrastOverride,
    accentSoftBgOverride: fam.dark.accentSoftBgOverride,
    accentSoftBorderOverride: fam.dark.accentSoftBorderOverride,
    secondaryAccentOverride: fam.dark.secondaryAccentOverride,
    shadowOverride: fam.dark.shadowOverride,
    dotGridColorOverride: fam.dark.dotGridColorOverride,
    backdropTintOverride: fam.dark.backdropTintOverride,
    primary: fam.dark.primary,
    secondary: fam.dark.secondary,
    text: fam.dark.text,
    accent: fam.dark.accent,
  }),
]);

export function getThemeIdForFamilyAndMode(
  family: ColorFamilyId,
  mode: ColorMode
): ThemeId {
  const candidate = `${family}-${mode}` as ThemeId;
  if (THEME_OPTIONS.some((t) => t.id === candidate)) return candidate;
  return mode === 'dark' ? DEFAULT_DARK_THEME_ID : DEFAULT_THEME_ID;
}

export function splitThemeId(themeId: ThemeId): {
  familyId: ColorFamilyId;
  mode: ColorMode;
} {
  const found = THEME_OPTIONS.find((t) => t.id === themeId);
  if (found) {
    return { familyId: found.familyId, mode: found.mode };
  }
  return { familyId: DEFAULT_COLOR_FAMILY, mode: DEFAULT_COLOR_MODE };
}

export function resolveColorFamilyId(raw: unknown): ColorFamilyId {
  if (raw === 'noir') return 'noir-monochrome';
  if (typeof raw === 'string' && COLOR_FAMILIES.some((f) => f.id === raw)) {
    return raw as ColorFamilyId;
  }
  return DEFAULT_COLOR_FAMILY;
}

export function resolveColorMode(raw: unknown): ColorMode {
  return raw === 'dark' ? 'dark' : 'light';
}

const LEGACY_THEME_MAP: Record<string, ThemeId> = {
  'soft-blush-pink': 'soft-blush-pink-light',
  'pink-midnight': 'soft-blush-pink-dark',
  'coquette-pink': 'coquette-rose-light',
  'cherry-blossom': 'soft-blush-pink-light',
  'dusty-rose-luxury': 'coquette-rose-dark',
  'strawberry-milk': 'soft-blush-pink-light',
  'barbiecore-pink': 'coquette-rose-light',
  'lavender-rose': 'lavender-light',
  'sakura-night': 'coquette-rose-dark',
  'rose-gold': 'sunset-coral-light',
  'cherry-red': 'crimson-obsidian-light',
  'crimson-luxury': 'crimson-obsidian-dark',
  'scarlet-white': 'crimson-obsidian-light',
  'burgundy-wine': 'plum-berry-dark',
  'blood-moon': 'crimson-obsidian-dark',
  'matcha-green': 'emerald-mint-light',
  'midnight-blue': 'ocean-sapphire-dark',
  'butter-yellow': 'amber-gold-light',
  'lilac-dream': 'lavender-light',
  'mocha-brown': 'amber-gold-dark',
  'cyber-teal': 'cyber-cyan-dark',
  'peach-coral': 'sunset-coral-light',
  'warm-oat-sage': 'lavender-light',
  'rose-quartz-blush': 'soft-blush-pink-light',
  'mint-sky-breeze': 'emerald-mint-light',
  'lavender-lilac-clay': 'lavender-light',
  'lemon-honey-clay': 'amber-gold-light',
  'sky-breeze': 'periwinkle-sky-light',
  'editorial-parchment': 'noir-monochrome-light',
  'nordic-frost': 'noir-monochrome-light',
  'sandstone-desert': 'sunset-coral-light',
  'kyoto-matcha': 'emerald-mint-light',
  'monochrome-ink': 'noir-monochrome-light',
  'obsidian-plum-dark': 'plum-berry-dark',
  'midnight-slate-cyan': 'cyber-cyan-dark',
  'velvet-espresso-crimson': 'crimson-obsidian-dark',
  'forest-night-emerald': 'emerald-mint-dark',
  'nocturne-indigo-coral': 'periwinkle-sky-dark',
  'cyber-violet': 'lavender-dark',
  'copper-patina': 'cyber-cyan-dark',
  'sunset-coral-plum': 'sunset-coral-dark',
  'high-contrast-daylight': 'noir-monochrome-light',
  'plum-velvet': 'plum-berry-dark',
  'obsidian-crimson': 'crimson-obsidian-dark',
  'deep-ocean-slate': 'ocean-sapphire-dark',
};

export function resolveThemeId(raw: unknown): ThemeId {
  if (typeof raw !== 'string') return DEFAULT_THEME_ID;
  if (THEME_OPTIONS.some((t) => t.id === raw)) return raw as ThemeId;
  return LEGACY_THEME_MAP[raw] || DEFAULT_THEME_ID;
}

export interface FontPresetMeta {
  id: FontPreset;
  order: number;
  label: string;
  category: 'Sans' | 'Serif' | 'Monospace';
  desc: string;
  headingFont: string;
  bodyFont: string;
  monoFont: string;
  sampleHeadline: string;
  sampleCode: string;
}

export const DEFAULT_FONT_PRESET: FontPreset = 'dm-sans';

export const FONT_PRESETS: FontPresetMeta[] = [
  {
    id: 'dm-sans',
    order: 1,
    label: 'DM Sans',
    category: 'Sans',
    desc: 'Default clean geometric sans paired with JetBrains Mono',
    headingFont: "'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif",
    bodyFont: "'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif",
    monoFont: "'JetBrains Mono', monospace",
    sampleHeadline: 'Incremental Backfill DAG',
    sampleCode: 'MERGE INTO target USING src',
  },
  {
    id: 'plus-jakarta-sans',
    order: 2,
    label: 'Plus Jakarta Sans',
    category: 'Sans',
    desc: 'Warm modern geometric UI paired with JetBrains Mono',
    headingFont: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
    bodyFont: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
    monoFont: "'JetBrains Mono', monospace",
    sampleHeadline: 'Pipeline Watermark SLA',
    sampleCode: 'QUALIFY ROW_NUMBER() = 1',
  },
  {
    id: 'inter',
    order: 3,
    label: 'Inter',
    category: 'Sans',
    desc: 'Crisp technical interface with clean tabular numerals',
    headingFont: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
    bodyFont: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
    monoFont: "'JetBrains Mono', monospace",
    sampleHeadline: 'BigQuery Partition Pruning',
    sampleCode: 'WHERE dt >= CURRENT_DATE - 7',
  },
  {
    id: 'outfit',
    order: 4,
    label: 'Outfit',
    category: 'Sans',
    desc: 'Friendly modern display & UI typography',
    headingFont: "'Outfit', -apple-system, BlinkMacSystemFont, sans-serif",
    bodyFont: "'Outfit', -apple-system, BlinkMacSystemFont, sans-serif",
    monoFont: "'JetBrains Mono', monospace",
    sampleHeadline: 'Lakehouse Star Schema',
    sampleCode: 'OVER (PARTITION BY user_id)',
  },
  {
    id: 'manrope',
    order: 5,
    label: 'Manrope',
    category: 'Sans',
    desc: 'Balanced geometric sans with crisp hierarchy',
    headingFont: "'Manrope', -apple-system, BlinkMacSystemFont, sans-serif",
    bodyFont: "'Manrope', -apple-system, BlinkMacSystemFont, sans-serif",
    monoFont: "'JetBrains Mono', monospace",
    sampleHeadline: 'Staff Data Architecture',
    sampleCode: 'CLUSTER BY region, event_ts',
  },
  {
    id: 'space-grotesk',
    order: 6,
    label: 'Space Grotesk',
    category: 'Sans',
    desc: 'Sharp technical character for data platforms',
    headingFont: "'Space Grotesk', -apple-system, BlinkMacSystemFont, sans-serif",
    bodyFont: "'Space Grotesk', -apple-system, BlinkMacSystemFont, sans-serif",
    monoFont: "'JetBrains Mono', monospace",
    sampleHeadline: 'Distributed Shuffle Tuning',
    sampleCode: 'df.repartition(64, "tenant")',
  },
  {
    id: 'work-sans',
    order: 7,
    label: 'Work Sans',
    category: 'Sans',
    desc: 'Clean editorial & UI sans with IBM Plex Mono',
    headingFont: "'Work Sans', -apple-system, BlinkMacSystemFont, sans-serif",
    bodyFont: "'Work Sans', -apple-system, BlinkMacSystemFont, sans-serif",
    monoFont: "'IBM Plex Mono', monospace",
    sampleHeadline: 'Deterministic Pipeline Run',
    sampleCode: 'COMMIT OFFSET = 948120',
  },
  {
    id: 'sora',
    order: 8,
    label: 'Sora',
    category: 'Sans',
    desc: 'Contemporary tech-forward geometric sans',
    headingFont: "'Sora', -apple-system, BlinkMacSystemFont, sans-serif",
    bodyFont: "'Sora', -apple-system, BlinkMacSystemFont, sans-serif",
    monoFont: "'JetBrains Mono', monospace",
    sampleHeadline: 'Vertex AI Vector Search',
    sampleCode: 'ANN_SEARCH(embed, k=12)',
  },
  {
    id: 'rubik',
    order: 9,
    label: 'Rubik',
    category: 'Sans',
    desc: 'Soft rounded geometric sans for long study blocks',
    headingFont: "'Rubik', -apple-system, BlinkMacSystemFont, sans-serif",
    bodyFont: "'Rubik', -apple-system, BlinkMacSystemFont, sans-serif",
    monoFont: "'JetBrains Mono', monospace",
    sampleHeadline: 'Idempotent Kafka Sink',
    sampleCode: 'WATERMARK_DELAY = 15s;',
  },
  {
    id: 'poppins',
    order: 10,
    label: 'Poppins',
    category: 'Sans',
    desc: 'Smooth friendly curves for tactile study surfaces',
    headingFont: "'Poppins', -apple-system, BlinkMacSystemFont, sans-serif",
    bodyFont: "'Poppins', -apple-system, BlinkMacSystemFont, sans-serif",
    monoFont: "'JetBrains Mono', monospace",
    sampleHeadline: 'SCD Type-2 Dimension',
    sampleCode: 'valid_to = DATE "9999-12-31"',
  },
  {
    id: 'nunito',
    order: 11,
    label: 'Nunito',
    category: 'Sans',
    desc: 'Warm rounded study sans for comfortable reading',
    headingFont: "'Nunito', -apple-system, BlinkMacSystemFont, sans-serif",
    bodyFont: "'Nunito', -apple-system, BlinkMacSystemFont, sans-serif",
    monoFont: "'JetBrains Mono', monospace",
    sampleHeadline: 'Daily SQL Retention Drill',
    sampleCode: 'LAG(dt) OVER (ORDER BY dt)',
  },
  {
    id: 'figtree',
    order: 12,
    label: 'Figtree',
    category: 'Sans',
    desc: 'Calm modern sans with clean numeral clarity',
    headingFont: "'Figtree', -apple-system, BlinkMacSystemFont, sans-serif",
    bodyFont: "'Figtree', -apple-system, BlinkMacSystemFont, sans-serif",
    monoFont: "'JetBrains Mono', monospace",
    sampleHeadline: 'Medallion Silver Transform',
    sampleCode: 'INSERT OVERWRITE PARTITION',
  },
  {
    id: 'lexend',
    order: 13,
    label: 'Lexend',
    category: 'Sans',
    desc: 'Reading-comfort & focus sans for deep study sessions',
    headingFont: "'Lexend', -apple-system, BlinkMacSystemFont, sans-serif",
    bodyFont: "'Lexend', -apple-system, BlinkMacSystemFont, sans-serif",
    monoFont: "'JetBrains Mono', monospace",
    sampleHeadline: 'H3 Spatial Catchment Grid',
    sampleCode: 'h3.latlng_to_cell(lat, lon, 8)',
  },
  {
    id: 'ibm-plex-sans',
    order: 14,
    label: 'IBM Plex Sans',
    category: 'Sans',
    desc: 'Structured engineering & docs sans + IBM Plex Mono',
    headingFont: "'IBM Plex Sans', -apple-system, BlinkMacSystemFont, sans-serif",
    bodyFont: "'IBM Plex Sans', -apple-system, BlinkMacSystemFont, sans-serif",
    monoFont: "'IBM Plex Mono', monospace",
    sampleHeadline: 'Event-Driven CDC Architecture',
    sampleCode: 'DEBEZIUM_LSN = 0/16B3748',
  },
  {
    id: 'bricolage-grotesque',
    order: 15,
    label: 'Bricolage Grotesque',
    category: 'Sans',
    desc: 'Expressive modern grotesque display & UI',
    headingFont: "'Bricolage Grotesque', -apple-system, BlinkMacSystemFont, sans-serif",
    bodyFont: "'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif",
    monoFont: "'JetBrains Mono', monospace",
    sampleHeadline: 'Google Data Engineer Loop',
    sampleCode: 'GROUP BY 1, 2 HAVING COUNT(*) > 1',
  },
  {
    id: 'fraunces',
    order: 16,
    label: 'Fraunces',
    category: 'Serif',
    desc: 'Soft optical-size serif headings paired with DM Sans',
    headingFont: "'Fraunces', Georgia, serif",
    bodyFont: "'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif",
    monoFont: "'JetBrains Mono', monospace",
    sampleHeadline: 'Hiring Committee Readiness',
    sampleCode: 'SELECT DISTINCT user_sk FROM fact',
  },
  {
    id: 'newsreader',
    order: 17,
    label: 'Newsreader',
    category: 'Serif',
    desc: 'Calm literary serif for reading study sessions & notes',
    headingFont: "'Newsreader', Georgia, serif",
    bodyFont: "'Newsreader', Georgia, serif",
    monoFont: "'JetBrains Mono', monospace",
    sampleHeadline: 'Distributed Consensus Notes',
    sampleCode: 'EXPLAIN ANALYZE SELECT ...',
  },
  {
    id: 'lora',
    order: 18,
    label: 'Lora',
    category: 'Serif',
    desc: 'Warm classic serif paired with crisp technical mono',
    headingFont: "'Lora', Georgia, serif",
    bodyFont: "'Lora', Georgia, serif",
    monoFont: "'JetBrains Mono', monospace",
    sampleHeadline: 'CARL Behavioral Story Archive',
    sampleCode: 'MIGRATION_CUTOVER = TRUE',
  },
  {
    id: 'jetbrains-mono',
    order: 19,
    label: 'JetBrains Mono',
    category: 'Monospace',
    desc: 'Developer code & SQL font across headings and IDE',
    headingFont: "'JetBrains Mono', monospace",
    bodyFont: "'JetBrains Mono', monospace",
    monoFont: "'JetBrains Mono', monospace",
    sampleHeadline: 'EXPLAIN ANALYZE STAGE 01',
    sampleCode: 'SCAN orders USING idx_dt',
  },
  {
    id: 'ibm-plex-mono',
    order: 20,
    label: 'IBM Plex Mono',
    category: 'Monospace',
    desc: 'Clean structured code & terminal telemetry font',
    headingFont: "'IBM Plex Mono', monospace",
    bodyFont: "'IBM Plex Mono', monospace",
    monoFont: "'IBM Plex Mono', monospace",
    sampleHeadline: 'BIGQUERY_SLOT_AUTOSCALE',
    sampleCode: 'BYTES_BILLED = 1048576',
  },
];

const LEGACY_FONT_MAP: Record<string, FontPreset> = {
  'atkinson-hyperlegible': 'inter',
  'be-vietnam-pro': 'dm-sans',
  barlow: 'ibm-plex-sans',
  'source-sans-3': 'ibm-plex-sans',
  'merriweather-sans': 'work-sans',
  'playfair-display': 'fraunces',
  'fira-code': 'jetbrains-mono',
  'source-code-pro': 'jetbrains-mono',
  'space-mono': 'ibm-plex-mono',
  inconsolata: 'ibm-plex-mono',
};

export function resolveFontPreset(raw: unknown): FontPreset {
  if (typeof raw !== 'string') return DEFAULT_FONT_PRESET;
  if (FONT_PRESETS.some((f) => f.id === raw)) return raw as FontPreset;
  return LEGACY_FONT_MAP[raw] || DEFAULT_FONT_PRESET;
}
