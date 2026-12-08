import { FontPreset, ThemeCollection, ThemeId } from '../types/platform';

export interface ThemeOptionMeta {
  id: ThemeId;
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
  secondaryAccent: string;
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

export const DEFAULT_THEME_ID: ThemeId = 'soft-blush-pink';
export const DEFAULT_DARK_THEME_ID: ThemeId = 'pink-midnight';

export const FEATURED_CLAY_THEME_IDS: ThemeId[] = [
  'soft-blush-pink',
  'coquette-pink',
  'cherry-blossom',
  'pink-midnight',
  'sakura-night',
  'cherry-red',
  'crimson-luxury',
  'matcha-green',
  'midnight-blue',
  'peach-coral',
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
  if (clean.length !== 6) return `rgba(140, 100, 115, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

interface ThemeSeed {
  id: ThemeId;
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
}

function buildTheme(seed: ThemeSeed): ThemeOptionMeta {
  const { id, name, collection, collectionLabel, tag, isDark, featuredClay, bg, primary, secondary, text, accent } = seed;

  if (isDark) {
    const outerFrame = mixHex(bg, '#000000', 0.32);
    const surface = mixHex(bg, secondary, 0.30);
    const card = mixHex(bg, secondary, 0.34);
    const elevated = mixHex(bg, secondary, 0.56);
    const sidebar = mixHex(bg, secondary, 0.40);
    const border = mixHex(secondary, primary, 0.24);
    const textSecondary = mixHex(text, bg, 0.28);
    const heroBg = mixHex(secondary, accent, 0.18);
    const stripBg = mixHex(bg, secondary, 0.52);
    const activePill = mixHex(secondary, primary, 0.22);
    const pillBg = mixHex(bg, secondary, 0.52);
    const chartBg = card;
    const secondaryAccent = primary;
    const kpi1 = mixHex(bg, secondary, 0.42);
    const kpi2 = mixHex(secondary, accent, 0.14);
    const kpi3 = mixHex(secondary, primary, 0.14);
    const kpi4 = mixHex(bg, primary, 0.18);
    return {
      id,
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
      secondaryAccent,
      shellGrad: `linear-gradient(180deg, ${bg} 0%, ${mixHex(bg, '#000000', 0.18)} 100%)`,
      asideGrad: `linear-gradient(180deg, ${sidebar} 0%, ${bg} 100%)`,
      activePill,
      heroBg,
      heroGrad: `linear-gradient(135deg, ${heroBg} 0%, ${card} 100%)`,
      bannerGrad: `linear-gradient(135deg, ${heroBg} 0%, ${secondary} 100%)`,
      chartBg,
      pillBg,
      kpi1,
      kpi2,
      kpi3,
      kpi4,
      shadow:
        '0 8px 20px rgba(4, 2, 10, 0.48), inset 1.5px 1.5px 4px rgba(255, 255, 255, 0.06), inset -2px -2px 5px rgba(0, 0, 0, 0.36)',
      palette: [bg, primary, secondary, text, accent],
    };
  }

  const outerFrame = mixHex(secondary, bg, 0.22);
  const surface = mixHex(bg, secondary, 0.42);
  const card = bg === '#FFFFFF' ? '#FFFFFF' : mixHex(bg, '#FFFFFF', 0.68);
  const elevated = bg === '#FFFFFF' ? '#FFFFFF' : mixHex(bg, '#FFFFFF', 0.78);
  const sidebar = secondary;
  const border = mixHex(secondary, text, 0.13);
  const textSecondary = mixHex(text, bg, 0.33);
  const heroBg = mixHex(secondary, primary, 0.22);
  const stripBg = mixHex(secondary, primary, 0.14);
  const activePill = '#FFFFFF';
  const pillBg = elevated;
  const chartBg = card;
  const secondaryAccent = mixHex(accent, text, 0.18);
  const kpi1 = mixHex(bg, secondary, 0.55);
  const kpi2 = mixHex(secondary, primary, 0.16);
  const kpi3 = mixHex(bg, '#FBE8BD', 0.45);
  const kpi4 = mixHex(bg, '#E2EAF0', 0.45);

  return {
    id,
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
    secondaryAccent,
    shellGrad: `linear-gradient(180deg, ${bg} 0%, ${mixHex(bg, secondary, 0.24)} 100%)`,
    asideGrad: `linear-gradient(180deg, ${sidebar} 0%, ${mixHex(sidebar, primary, 0.14)} 100%)`,
    activePill,
    heroBg,
    heroGrad: `linear-gradient(135deg, ${heroBg} 0%, ${mixHex(heroBg, bg, 0.45)} 100%)`,
    bannerGrad: `linear-gradient(135deg, ${heroBg} 0%, ${secondary} 100%)`,
    chartBg,
    pillBg,
    kpi1,
    kpi2,
    kpi3,
    kpi4,
    shadow: `0 6px 16px ${hexToRgba(text, 0.11)}, inset 2px 2px 4px rgba(255, 255, 255, 0.80), inset -2px -2px 5px ${hexToRgba(text, 0.06)}`,
    palette: [bg, primary, secondary, text, accent],
  };
}

export const THEME_OPTIONS: ThemeOptionMeta[] = [
  // =========================================================================
  // 1–10: PINK THEMES (DEFAULT LIGHT & DARK INCLUDED)
  // =========================================================================
  buildTheme({
    id: 'soft-blush-pink',
    name: 'Soft Blush Pink (Default Light)',
    collection: 'pink',
    collectionLabel: 'Pink Theme',
    tag: 'Default light blush canvas, soft petal rail & warm berry-rose accent',
    isDark: false,
    featuredClay: true,
    bg: '#FFF5F7',
    primary: '#E8A1B1',
    secondary: '#F7DCE3',
    text: '#49343C',
    accent: '#C65F80',
  }),
  buildTheme({
    id: 'coquette-pink',
    name: 'Coquette Pink',
    collection: 'pink',
    collectionLabel: 'Pink Theme',
    tag: 'Airy ribbon blush, soft peony rail & rich coquette rose',
    isDark: false,
    featuredClay: true,
    bg: '#FFF0F5',
    primary: '#EFA6C1',
    secondary: '#FAD1E0',
    text: '#573747',
    accent: '#C65B89',
  }),
  buildTheme({
    id: 'cherry-blossom',
    name: 'Cherry Blossom',
    collection: 'pink',
    collectionLabel: 'Pink Theme',
    tag: 'Crisp sakura milk canvas, petal pink rail & blossom coral',
    isDark: false,
    featuredClay: true,
    bg: '#FFF8FA',
    primary: '#F2A7B5',
    secondary: '#FCE1E6',
    text: '#44333B',
    accent: '#D66B85',
  }),
  buildTheme({
    id: 'dusty-rose-luxury',
    name: 'Dusty Rose Luxury',
    collection: 'pink',
    collectionLabel: 'Pink Theme',
    tag: 'Editorial mauve-cream canvas, muted rose rail & deep plum-rose accent',
    isDark: false,
    bg: '#F8F0F1',
    primary: '#B97889',
    secondary: '#E8CDD3',
    text: '#38272D',
    accent: '#85485D',
  }),
  buildTheme({
    id: 'pink-midnight',
    name: 'Pink & Midnight (Default Dark)',
    collection: 'pink',
    collectionLabel: 'Pink Dark',
    tag: 'Paired dark plum-obsidian canvas, luminous rose & neon berry accent',
    isDark: true,
    featuredClay: true,
    bg: '#171318',
    primary: '#FF8FB8',
    secondary: '#3B2935',
    text: '#FFF1F6',
    accent: '#F04F91',
  }),
  buildTheme({
    id: 'strawberry-milk',
    name: 'Strawberry Milk 🍓',
    collection: 'pink',
    collectionLabel: 'Pink Theme',
    tag: 'Warm strawberry cream, pastel berry milk rail & coral-pink accent',
    isDark: false,
    bg: '#FFF6F5',
    primary: '#F4A6B8',
    secondary: '#FFDDE5',
    text: '#57343F',
    accent: '#E86B87',
  }),
  buildTheme({
    id: 'barbiecore-pink',
    name: 'Barbiecore Pink',
    collection: 'pink',
    collectionLabel: 'Pink Theme',
    tag: 'Vibrant magenta-pop studio, candy rose rail & bold hot-pink CTAs',
    isDark: false,
    bg: '#FFF0F6',
    primary: '#FF4F9A',
    secondary: '#FFC1DA',
    text: '#381326',
    accent: '#D91B72',
  }),
  buildTheme({
    id: 'lavender-rose',
    name: 'Lavender Rose',
    collection: 'pink',
    collectionLabel: 'Pink Theme',
    tag: 'Orchid-mist canvas, lilac-rose rail & violet-berry accent',
    isDark: false,
    bg: '#F9F5FF',
    primary: '#D8B8F0',
    secondary: '#F6DDF1',
    text: '#40334D',
    accent: '#B66BCB',
  }),
  buildTheme({
    id: 'sakura-night',
    name: 'Sakura Night 🌸',
    collection: 'pink',
    collectionLabel: 'Pink Dark',
    tag: 'Evening twilight plum canvas, soft sakura pink & luminous petal CTA',
    isDark: true,
    featuredClay: true,
    bg: '#211821',
    primary: '#F49AB9',
    secondary: '#493044',
    text: '#FFF0F5',
    accent: '#FF6FAD',
  }),
  buildTheme({
    id: 'rose-gold',
    name: 'Rose Gold',
    collection: 'pink',
    collectionLabel: 'Pink Theme',
    tag: 'Warm champagne-ivory canvas, rose-quartz rail & burnished copper-rose',
    isDark: false,
    bg: '#FCF7F4',
    primary: '#D9A0A7',
    secondary: '#F0DAD7',
    text: '#493638',
    accent: '#B77B76',
  }),

  // =========================================================================
  // 11–15: RED UI THEMES
  // =========================================================================
  buildTheme({
    id: 'cherry-red',
    name: 'Cherry Red',
    collection: 'red',
    collectionLabel: 'Red UI',
    tag: 'Porcelain rose-white canvas, soft cherry blush rail & deep ruby CTA',
    isDark: false,
    featuredClay: true,
    bg: '#FFF7F7',
    primary: '#C62842',
    secondary: '#F8DADD',
    text: '#321B20',
    accent: '#8E1830',
  }),
  buildTheme({
    id: 'crimson-luxury',
    name: 'Crimson Luxury',
    collection: 'red',
    collectionLabel: 'Red Dark',
    tag: 'Velvet obsidian-garnet canvas, dark wine rail & bright crimson accent',
    isDark: true,
    featuredClay: true,
    bg: '#190D11',
    primary: '#C51E3A',
    secondary: '#3A1822',
    text: '#FFF0F1',
    accent: '#F05270',
  }),
  buildTheme({
    id: 'scarlet-white',
    name: 'Scarlet & White',
    collection: 'red',
    collectionLabel: 'Red UI',
    tag: 'Pure crisp white canvas, soft blush-red rail & bold scarlet accent',
    isDark: false,
    bg: '#FFFFFF',
    primary: '#E32636',
    secondary: '#FFE5E5',
    text: '#292124',
    accent: '#B51226',
  }),
  buildTheme({
    id: 'burgundy-wine',
    name: 'Burgundy Wine',
    collection: 'red',
    collectionLabel: 'Red UI',
    tag: 'Warm parchment-rose canvas, dusty wine rail & rich bordeaux accent',
    isDark: false,
    bg: '#FAF3F0',
    primary: '#722F3E',
    secondary: '#EBD5D5',
    text: '#321C24',
    accent: '#A34255',
  }),
  buildTheme({
    id: 'blood-moon',
    name: 'Blood Moon 🌙',
    collection: 'red',
    collectionLabel: 'Red Dark',
    tag: 'Deep eclipse charcoal canvas, ember-wine rail & vivid scarlet glow',
    isDark: true,
    bg: '#100D0E',
    primary: '#FF303F',
    secondary: '#351417',
    text: '#FCEBEC',
    accent: '#FF5964',
  }),

  // =========================================================================
  // 16–22: ADDITIONAL COLOR PALETTES
  // =========================================================================
  buildTheme({
    id: 'matcha-green',
    name: 'Matcha Green 🌿',
    collection: 'palette',
    collectionLabel: 'Color Palette',
    tag: 'Botanical oat-cream canvas, soft sage-matcha rail & forest leaf accent',
    isDark: false,
    featuredClay: true,
    bg: '#F5F7EF',
    primary: '#879B70',
    secondary: '#DCE5D1',
    text: '#293528',
    accent: '#526B46',
  }),
  buildTheme({
    id: 'midnight-blue',
    name: 'Midnight Blue 🌌',
    collection: 'palette',
    collectionLabel: 'Dark Palette',
    tag: 'Deep midnight indigo canvas, slate-navy rail & sky-cobalt highlights',
    isDark: true,
    featuredClay: true,
    bg: '#101827',
    primary: '#5686D8',
    secondary: '#243752',
    text: '#F1F5FC',
    accent: '#79B8F5',
  }),
  buildTheme({
    id: 'butter-yellow',
    name: 'Butter Yellow 🧈',
    collection: 'palette',
    collectionLabel: 'Color Palette',
    tag: 'Warm sunlit butter-cream canvas, honey rail & burnished amber accent',
    isDark: false,
    bg: '#FFFDF2',
    primary: '#E7BD55',
    secondary: '#F8EBC1',
    text: '#42391F',
    accent: '#B88A27',
  }),
  buildTheme({
    id: 'lilac-dream',
    name: 'Lilac Dream 💜',
    collection: 'palette',
    collectionLabel: 'Color Palette',
    tag: 'Soft lavender-cloud canvas, pastel lilac rail & iris-violet accent',
    isDark: false,
    bg: '#F8F5FF',
    primary: '#A78BDB',
    secondary: '#E9DFFA',
    text: '#332A45',
    accent: '#7856B5',
  }),
  buildTheme({
    id: 'mocha-brown',
    name: 'Mocha Brown ☕',
    collection: 'palette',
    collectionLabel: 'Color Palette',
    tag: 'Latte parchment canvas, warm oat-cocoa rail & espresso accent',
    isDark: false,
    bg: '#F7F1E9',
    primary: '#96745B',
    secondary: '#E5D5C5',
    text: '#35271F',
    accent: '#654631',
  }),
  buildTheme({
    id: 'cyber-teal',
    name: 'Cyber Teal 🩵',
    collection: 'palette',
    collectionLabel: 'Dark Palette',
    tag: 'Deep lagoon-slate canvas, ocean-teal rail & luminous mint-cyan CTAs',
    isDark: true,
    bg: '#101C20',
    primary: '#21B6AA',
    secondary: '#203A3D',
    text: '#E8FAF7',
    accent: '#63E6D5',
  }),
  buildTheme({
    id: 'peach-coral',
    name: 'Peach & Coral 🍑',
    collection: 'palette',
    collectionLabel: 'Color Palette',
    tag: 'Warm apricot-ivory canvas, soft peach rail & terracotta-coral CTAs',
    isDark: false,
    featuredClay: true,
    bg: '#FFF7F0',
    primary: '#F18B72',
    secondary: '#FFE0D2',
    text: '#49302B',
    accent: '#D65E48',
  }),
];

const LEGACY_THEME_MAP: Record<string, ThemeId> = {
  'warm-oat-sage': 'soft-blush-pink',
  'rose-quartz-blush': 'coquette-pink',
  'mint-sky-breeze': 'matcha-green',
  'lavender-lilac-clay': 'lilac-dream',
  'lemon-honey-clay': 'butter-yellow',
  'sky-breeze': 'lilac-dream',
  'editorial-parchment': 'mocha-brown',
  'nordic-frost': 'scarlet-white',
  'sandstone-desert': 'peach-coral',
  'kyoto-matcha': 'matcha-green',
  'monochrome-ink': 'scarlet-white',
  'obsidian-plum-dark': 'pink-midnight',
  'midnight-slate-cyan': 'midnight-blue',
  'velvet-espresso-crimson': 'crimson-luxury',
  'forest-night-emerald': 'cyber-teal',
  'nocturne-indigo-coral': 'midnight-blue',
  'cyber-violet': 'sakura-night',
  'copper-patina': 'cyber-teal',
  'sunset-coral-plum': 'pink-midnight',
  'high-contrast-daylight': 'scarlet-white',
  'plum-velvet': 'pink-midnight',
  'obsidian-crimson': 'crimson-luxury',
  'deep-ocean-slate': 'midnight-blue',
  'warm-oat-clay': 'soft-blush-pink',
  'sage-botanical': 'matcha-green',
  'lavender-mist': 'lavender-rose',
  'peach-sunset': 'peach-coral',
  'butter-cream': 'butter-yellow',
  'rose-quartz': 'rose-gold',
  'mint-macaron': 'matcha-green',
  'stealth-graphite': 'cyber-teal',
  'emerald-night': 'cyber-teal',
  'amber-dusk': 'sakura-night',
  'cocoa-mocha': 'mocha-brown',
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
