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
  elevated: string;
  card: string;
  sidebar: string;
  secondary: string;
  border: string;
  text: string;
  textSecondary: string;
  accent: string;
  accentInk: string;
  accentContrast: string;
  secondaryAccent: string;
  exploreContrast: string;
  dotGridColor: string;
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
  if (clean.length !== 6) return `rgba(181, 126, 220, ${alpha})`;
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
  cardOverride?: string;
  sidebarOverride?: string;
  borderOverride?: string;
  textSecondaryOverride?: string;
  accentInkOverride?: string;
  accentContrastOverride?: string;
  secondaryAccentOverride?: string;
  shadowOverride?: string;
  dotGridColorOverride?: string;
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
    cardOverride,
    sidebarOverride,
    borderOverride,
    textSecondaryOverride,
    accentInkOverride,
    accentContrastOverride,
    secondaryAccentOverride,
    shadowOverride,
    dotGridColorOverride,
  } = seed;

  const paletteSlug = getPaletteSlugForFamily(familyId);

  if (isDark) {
    const outerFrame = bg;
    const surface = mixHex(bg, secondary, 0.32);
    const card = cardOverride || mixHex(bg, secondary, 0.36);
    const elevated = mixHex(card, secondary, 0.38);
    const sidebar = sidebarOverride || mixHex(bg, card, 0.55);
    const border = borderOverride || mixHex(secondary, text, 0.14);
    const textSecondary = textSecondaryOverride || mixHex(text, bg, 0.36);
    const heroBg = secondary;
    const stripBg = mixHex(bg, secondary, 0.42);
    const activePill = secondary;
    const pillBg = elevated;
    const chartBg = card;
    const secondaryAccent = secondaryAccentOverride || primary;
    const accentInk =
      accentInkOverride || ensureReadableAccentInk(accent, secondary, true);
    const accentContrast =
      accentContrastOverride || computeContrastInk(accent, '#0E0E10');
    const exploreContrast = computeContrastInk(secondaryAccent, '#0E0E10');
    const dotGridColor = dotGridColorOverride || hexToRgba(accent, 0.08);
    const kpi1 = mixHex(card, secondary, 0.34);
    const kpi2 = secondary;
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
      secondaryColor: secondary,
      outerFrame,
      stripBg,
      frame: bg,
      canvas: bg,
      surface,
      elevated,
      card,
      sidebar,
      secondary,
      border,
      text,
      textSecondary,
      accent,
      accentInk,
      accentContrast,
      secondaryAccent,
      exploreContrast,
      dotGridColor,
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
      palette: [bg, primary, secondary, text, accent],
    };
  }

  const outerFrame = bg;
  const surface = mixHex(bg, secondary, 0.35);
  const card = cardOverride || '#FFFFFF';
  const elevated = '#FFFFFF';
  const sidebar = sidebarOverride || mixHex(bg, '#FFFFFF', 0.55);
  const border = borderOverride || mixHex(secondary, text, 0.14);
  const textSecondary = textSecondaryOverride || mixHex(text, bg, 0.30);
  const heroBg = secondary;
  const stripBg = mixHex(secondary, bg, 0.38);
  const activePill = '#FFFFFF';
  const pillBg = elevated;
  const chartBg = card;
  const secondaryAccent = secondaryAccentOverride || mixHex(accent, text, 0.14);
  const accentInk =
    accentInkOverride || ensureReadableAccentInk(accent, secondary, false);
  const accentContrast = accentContrastOverride || computeContrastInk(accent, '#141416');
  const exploreContrast = computeContrastInk(secondaryAccent, '#141416');
  const dotGridColor = dotGridColorOverride || hexToRgba(accent, 0.08);
  const kpi1 = mixHex(bg, secondary, 0.52);
  const kpi2 = secondary;
  const kpi3 = mixHex(bg, '#EFEAD8', 0.35);
  const kpi4 = mixHex(bg, '#E8EDF2', 0.38);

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
    secondaryColor: secondary,
    outerFrame,
    stripBg,
    frame: bg,
    canvas: bg,
    surface,
    elevated,
    card,
    sidebar,
    secondary,
    border,
    text,
    textSecondary,
    accent,
    accentInk,
    accentContrast,
    secondaryAccent,
    exploreContrast,
    dotGridColor,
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
    palette: [bg, primary, secondary, text, accent],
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
    cardOverride?: string;
    sidebarOverride?: string;
    borderOverride?: string;
    textSecondaryOverride?: string;
    accentInkOverride?: string;
    accentContrastOverride?: string;
    secondaryAccentOverride?: string;
    shadowOverride?: string;
    dotGridColorOverride?: string;
    primary: string;
    secondary: string;
    text: string;
    accent: string;
    tag: string;
  };
  dark: {
    bg: string;
    cardOverride?: string;
    sidebarOverride?: string;
    borderOverride?: string;
    textSecondaryOverride?: string;
    accentInkOverride?: string;
    accentContrastOverride?: string;
    secondaryAccentOverride?: string;
    shadowOverride?: string;
    dotGridColorOverride?: string;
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
    tagline: 'Soft pale lavender canvas (#F7F4FC), crisp white cards & matte #B57EDC accent (Default)',
    featuredClay: true,
    light: {
      bg: '#F7F4FC',
      cardOverride: '#FFFFFF',
      sidebarOverride: '#FCFAFF',
      borderOverride: '#E5D9F2',
      textSecondaryOverride: '#5B5670',
      accentInkOverride: '#7E44AD',
      accentContrastOverride: '#1B1226',
      secondaryAccentOverride: '#7E44AD',
      shadowOverride: '0 1px 3px rgba(30, 20, 45, 0.05)',
      dotGridColorOverride: 'rgba(181, 126, 220, 0.14)',
      primary: '#8E5BB8',
      secondary: '#F1E9F9',
      text: '#1E1B2E',
      accent: '#B57EDC',
      tag: 'Default Light Lavender (#F7F4FC), white cards, #E5D9F2 hairlines & #B57EDC accent',
    },
    dark: {
      bg: '#12101B',
      cardOverride: '#191724',
      sidebarOverride: '#151320',
      borderOverride: '#2D2842',
      textSecondaryOverride: '#A7A0C2',
      accentInkOverride: '#C99EEB',
      accentContrastOverride: '#14101D',
      secondaryAccentOverride: '#9B76C9',
      primary: '#B59CE0',
      secondary: '#221F2E',
      text: '#ECEAF4',
      accent: '#B57EDC',
      tag: 'Deep matte plum-slate canvas (#12101B) & muted lavender (#B57EDC)',
    },
  },
  {
    id: 'noir-monochrome',
    name: 'Noir Monochrome',
    collection: 'monochrome',
    collectionLabel: 'Black & White',
    tagline: 'Crisp Swiss monochrome light (#F6F6F7) & matte charcoal-black (#0E0E10) dark UI',
    featuredClay: true,
    light: {
      bg: '#F6F6F7',
      cardOverride: '#FFFFFF',
      sidebarOverride: '#FAFAFB',
      borderOverride: '#E4E4E7',
      textSecondaryOverride: '#52525B',
      accentInkOverride: '#111111',
      accentContrastOverride: '#FFFFFF',
      secondaryAccentOverride: '#27272A',
      shadowOverride: '0 1px 3px rgba(17, 17, 17, 0.05)',
      primary: '#52525B',
      secondary: '#ECECEE',
      text: '#111111',
      accent: '#111111',
      tag: 'Crisp Black & White (#F6F6F7 canvas, #FFFFFF cards, #111111 ink & buttons)',
    },
    dark: {
      bg: '#0E0E10',
      cardOverride: '#17171A',
      sidebarOverride: '#121215',
      borderOverride: '#27272A',
      textSecondaryOverride: '#A1A1AA',
      accentInkOverride: '#FAFAFA',
      accentContrastOverride: '#0E0E10',
      secondaryAccentOverride: '#E4E4E7',
      primary: '#D4D4D8',
      secondary: '#202024',
      text: '#FAFAFA',
      accent: '#FAFAFA',
      tag: 'Matte charcoal-black (#0E0E10 canvas, #17171A cards, #FAFAFA ink & buttons)',
    },
  },
  {
    id: 'soft-blush-pink',
    name: 'Soft Blush Pink',
    collection: 'pink',
    collectionLabel: 'Matte Blush',
    tagline: 'Calm rose-blush paper daylight & muted dusty-mauve dark mode',
    featuredClay: true,
    light: {
      bg: '#FBF7F8',
      cardOverride: '#FFFFFF',
      sidebarOverride: '#FDFBFC',
      borderOverride: '#EEDCE2',
      primary: '#C97B8F',
      secondary: '#F7EBEE',
      text: '#3A282E',
      accent: '#AE526B',
      tag: 'Matte blush paper (#FBF7F8), soft rose tint & dusty berry (#AE526B)',
    },
    dark: {
      bg: '#181215',
      cardOverride: '#20181C',
      sidebarOverride: '#1C1518',
      borderOverride: '#36272E',
      primary: '#DF9EAE',
      secondary: '#281D21',
      text: '#F4EAEF',
      accent: '#D48A9E',
      tag: 'Pink & Midnight: deep cocoa-plum canvas with muted rose (#D48A9E)',
    },
  },
  {
    id: 'crimson-obsidian',
    name: 'Crimson & Obsidian',
    collection: 'red',
    collectionLabel: 'Matte Brick',
    tagline: 'Editorial porcelain brick-rose & matte obsidian crimson',
    featuredClay: true,
    light: {
      bg: '#FBF7F7',
      cardOverride: '#FFFFFF',
      sidebarOverride: '#FDFBFB',
      borderOverride: '#EEDADA',
      primary: '#BA5661',
      secondary: '#F6E9EB',
      text: '#361A1E',
      accent: '#A63A46',
      tag: 'Warm porcelain canvas (#FBF7F7) with muted brick-crimson (#A63A46)',
    },
    dark: {
      bg: '#161011',
      cardOverride: '#201719',
      sidebarOverride: '#1B1315',
      borderOverride: '#382528',
      primary: '#DBA0A7',
      secondary: '#2B1B1E',
      text: '#F5EAEC',
      accent: '#CF6A75',
      tag: 'Matte obsidian espresso (#161011) with calm dusty crimson (#CF6A75)',
    },
  },
  {
    id: 'coquette-rose',
    name: 'Coquette Rose',
    collection: 'pink',
    collectionLabel: 'Matte Rose',
    tagline: 'Muted peony paper & dusty rosewood midnight',
    featuredClay: true,
    light: {
      bg: '#FAF5F7',
      cardOverride: '#FFFFFF',
      sidebarOverride: '#FDFBFC',
      borderOverride: '#EBD7DF',
      primary: '#C77E9B',
      secondary: '#F5E8EE',
      text: '#3E2430',
      accent: '#A85376',
      tag: 'Muted peony paper (#FAF5F7) & calm dusty rose (#A85376)',
    },
    dark: {
      bg: '#171115',
      cardOverride: '#21181E',
      sidebarOverride: '#1C1419',
      borderOverride: '#382832',
      primary: '#DDA2B9',
      secondary: '#2B1E26',
      text: '#F5EBF0',
      accent: '#CE8BA5',
      tag: 'Matte rosewood night (#171115) with soft muted mauve (#CE8BA5)',
    },
  },
  {
    id: 'emerald-mint',
    name: 'Emerald Mint',
    collection: 'palette',
    collectionLabel: 'Matte Sage',
    tagline: 'Botanical sage-mint paper & calm pine slate night',
    featuredClay: true,
    light: {
      bg: '#F4F8F6',
      cardOverride: '#FFFFFF',
      sidebarOverride: '#FAFDFB',
      borderOverride: '#D6E7DF',
      primary: '#4B967C',
      secondary: '#E7F1EC',
      text: '#162D25',
      accent: '#2E7D62',
      tag: 'Calm botanical sage (#F4F8F6) with matte pine-emerald (#2E7D62)',
    },
    dark: {
      bg: '#101815',
      cardOverride: '#16211D',
      sidebarOverride: '#131C19',
      borderOverride: '#253730',
      primary: '#8AC2AE',
      secondary: '#1D2B26',
      text: '#EAF3EF',
      accent: '#6BB39B',
      tag: 'Matte pine forest night (#101815) with soft muted jade (#6BB39B)',
    },
  },
  {
    id: 'ocean-sapphire',
    name: 'Ocean Sapphire',
    collection: 'palette',
    collectionLabel: 'Matte Slate Blue',
    tagline: 'Crisp glacier-slate daylight & calm midnight navy',
    featuredClay: true,
    light: {
      bg: '#F4F7FA',
      cardOverride: '#FFFFFF',
      sidebarOverride: '#FAFCFE',
      borderOverride: '#D8E3EE',
      primary: '#5782B2',
      secondary: '#E8EFF7',
      text: '#162538',
      accent: '#3D6A9E',
      tag: 'Calm glacier paper (#F4F7FA) with muted denim-sapphire (#3D6A9E)',
    },
    dark: {
      bg: '#10151E',
      cardOverride: '#161D29',
      sidebarOverride: '#131924',
      borderOverride: '#263144',
      primary: '#98B8DA',
      secondary: '#1D2636',
      text: '#EAF0F8',
      accent: '#7CA4CE',
      tag: 'Matte midnight navy (#10151E) with dusty slate-blue (#7CA4CE)',
    },
  },
  {
    id: 'sunset-coral',
    name: 'Sunset Coral',
    collection: 'palette',
    collectionLabel: 'Matte Terracotta',
    tagline: 'Warm linen daylight & matte burnt terracotta dusk',
    featuredClay: true,
    light: {
      bg: '#FAF6F3',
      cardOverride: '#FFFFFF',
      sidebarOverride: '#FDFBFA',
      borderOverride: '#ECE0D8',
      primary: '#CE8163',
      secondary: '#F6ECE6',
      text: '#38231B',
      accent: '#AC5A3B',
      tag: 'Warm oat-apricot paper (#FAF6F3) with matte terracotta (#AC5A3B)',
    },
    dark: {
      bg: '#181210',
      cardOverride: '#221A17',
      sidebarOverride: '#1D1613',
      borderOverride: '#392B26',
      primary: '#E0A892',
      secondary: '#2B201C',
      text: '#F6EDE9',
      accent: '#D49177',
      tag: 'Matte espresso dusk (#181210) with calm warm clay (#D49177)',
    },
  },
  {
    id: 'cyber-cyan',
    name: 'Cyber Cyan',
    collection: 'palette',
    collectionLabel: 'Matte Teal',
    tagline: 'Soft mineral-aqua paper & calm slate-teal console',
    featuredClay: true,
    light: {
      bg: '#F3F8F9',
      cardOverride: '#FFFFFF',
      sidebarOverride: '#FAFDFE',
      borderOverride: '#D5E7EB',
      primary: '#4B97A4',
      secondary: '#E6F1F3',
      text: '#14292E',
      accent: '#2D7E8B',
      tag: 'Muted mineral-aqua (#F3F8F9) with calm lagoon teal (#2D7E8B)',
    },
    dark: {
      bg: '#0F171A',
      cardOverride: '#152024',
      sidebarOverride: '#121C20',
      borderOverride: '#23353B',
      primary: '#8DC6D0',
      secondary: '#1B2A2F',
      text: '#E9F4F6',
      accent: '#6DB3BF',
      tag: 'Matte nocturnal slate (#0F171A) with muted mineral-cyan (#6DB3BF)',
    },
  },
  {
    id: 'amber-gold',
    name: 'Amber Gold',
    collection: 'palette',
    collectionLabel: 'Matte Ochre',
    tagline: 'Warm honey parchment & matte bronze ochre',
    light: {
      bg: '#FAF7F0',
      cardOverride: '#FFFFFF',
      sidebarOverride: '#FDFBF7',
      borderOverride: '#EAE1CC',
      primary: '#BA8E45',
      secondary: '#F4EDDB',
      text: '#332813',
      accent: '#996E24',
      tag: 'Calm parchment linen (#FAF7F0) with matte burnished ochre (#996E24)',
    },
    dark: {
      bg: '#16130D',
      cardOverride: '#201B12',
      sidebarOverride: '#1B1710',
      borderOverride: '#362D1E',
      primary: '#D9BA7C',
      secondary: '#2A2317',
      text: '#F5EFE2',
      accent: '#C9A55C',
      tag: 'Matte obsidian bronze (#16130D) with muted warm ochre (#C9A55C)',
    },
  },
  {
    id: 'periwinkle-sky',
    name: 'Periwinkle Sky',
    collection: 'violet',
    collectionLabel: 'Matte Periwinkle',
    tagline: 'Airy dusty-cobalt daylight & calm twilight indigo',
    light: {
      bg: '#F4F6FB',
      cardOverride: '#FFFFFF',
      sidebarOverride: '#FAFBFE',
      borderOverride: '#DBE0F0',
      primary: '#7279B8',
      secondary: '#EAEDF8',
      text: '#1C203B',
      accent: '#5A61A3',
      tag: 'Calm periwinkle mist (#F4F6FB) with matte iris-indigo (#5A61A3)',
    },
    dark: {
      bg: '#11131F',
      cardOverride: '#171B2B',
      sidebarOverride: '#141725',
      borderOverride: '#282E47',
      primary: '#A8AED9',
      secondary: '#1F2438',
      text: '#ECEEF8',
      accent: '#8E95C8',
      tag: 'Matte twilight indigo (#11131F) with muted periwinkle (#8E95C8)',
    },
  },
  {
    id: 'plum-berry',
    name: 'Plum Berry',
    collection: 'pink',
    collectionLabel: 'Matte Plum',
    tagline: 'Muted orchid cream daylight & calm aubergine night',
    light: {
      bg: '#F9F4F8',
      cardOverride: '#FFFFFF',
      sidebarOverride: '#FCFAFC',
      borderOverride: '#E7D7E5',
      primary: '#A36B9F',
      secondary: '#F2E8F1',
      text: '#331D32',
      accent: '#8D4E89',
      tag: 'Soft orchid paper (#F9F4F8) with muted berry-plum (#8D4E89)',
    },
    dark: {
      bg: '#171017',
      cardOverride: '#211721',
      sidebarOverride: '#1C141C',
      borderOverride: '#372637',
      primary: '#C99DC6',
      secondary: '#2A1E2A',
      text: '#F4EAF3',
      accent: '#B884B5',
      tag: 'Matte aubergine night (#171017) with calm dusty orchid (#B884B5)',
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
  accentSwatch: fam.light.accent,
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
    cardOverride: fam.light.cardOverride,
    sidebarOverride: fam.light.sidebarOverride,
    borderOverride: fam.light.borderOverride,
    textSecondaryOverride: fam.light.textSecondaryOverride,
    accentInkOverride: fam.light.accentInkOverride,
    accentContrastOverride: fam.light.accentContrastOverride,
    secondaryAccentOverride: fam.light.secondaryAccentOverride,
    shadowOverride: fam.light.shadowOverride,
    dotGridColorOverride: fam.light.dotGridColorOverride,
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
    cardOverride: fam.dark.cardOverride,
    sidebarOverride: fam.dark.sidebarOverride,
    borderOverride: fam.dark.borderOverride,
    textSecondaryOverride: fam.dark.textSecondaryOverride,
    accentInkOverride: fam.dark.accentInkOverride,
    accentContrastOverride: fam.dark.accentContrastOverride,
    secondaryAccentOverride: fam.dark.secondaryAccentOverride,
    shadowOverride: fam.dark.shadowOverride,
    dotGridColorOverride: fam.dark.dotGridColorOverride,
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
