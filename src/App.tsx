import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { TRACKS } from './data/tracks';
import { ALL_QUESTIONS, QUESTIONS_BY_TRACK } from './data/questions';
import { DATASETS } from './data/datasets';
import { buildWeakSpotCustomMock } from './data/googleMocks';
import {
  EXPLICIT_TECH_MODULE_SHORTCUTS,
  GOOGLE_DE_16_STAGES,
  TIER1_COMPANIES,
} from './data/careerTracks';
import { STUDY_PLAN_TASKS, StudyPlanTask } from './data/studyPlan';
import { resolveQuestionProjectArc } from './data/projectArcs';
import {
  COMPANY_WISE_PAGE_SIZE,
  CompanyRoleId,
  CompanySectionId,
  CompanyWiseFilterState,
  createDefaultCompanyWiseFilters,
  filterCompanyWiseEntries,
  getGoogleRoleSpec,
  GOOGLE_REAL_QUESTIONS,
} from './data/companyWise';
import {
  createDefaultBankFilters,
  filterQuestionsForBank,
  QUESTION_BANK_PAGE_SIZE,
} from './utils/questionBankFilter';
import {
  ArchEdge,
  ArchNode,
  CanvasBackdropId,
  ColorFamilyId,
  ColorMode,
  DsaPattern,
  FontPreset,
  McqQuestion,
  McqSet,
  MockAttemptRecord,
  MockInterviewRound,
  Question,
  QuestionBankFilterState,
  QuestionStatus,
  SchemaRelation,
  SchemaTable,
  ShutdownSprintState,
  Sm2ReviewItem,
  StudyConfidenceTag,
  StudyNote,
  ThemeId,
  ThemeSchedulerConfig,
  TrackId,
  UserProgressState,
} from './types/platform';
import {
  addDaysToIso,
  addDiscussionComment,
  addGeneratedDsaQuestion,
  addMistakeLog,
  addStudyNote,
  COLOR_FAMILIES,
  deleteCarlStory,
  deleteCustomCalendarEvent,
  deleteJobApplication,
  deleteMistakeLog,
  deleteStudyNote,
  exportProgressJson,
  FEATURED_CLAY_THEME_IDS,
  FONT_PRESETS,
  getDefaultTargetInterviewDate,
  getResolvedQuestionStatus,
  getScheduledThemeForHour,
  getThemeIdForFamilyAndMode,
  getTodayIso,
  loadCanvasBackdrop,
  loadFontPreset,
  loadProgress,
  loadShutdownSprintState,
  loadThemeScheduler,
  loadThemeV3,
  markMcqBriefingRead,
  markProblemGuideRead,
  markQuestBriefingRead,
  markShutdownSprintQuestionCompleted,
  rebalanceOverdueStudyTasks,
  recordMcqAnswer,
  recordMockAttempt,
  recordQuestionSubmission,
  rescheduleSm2Item,
  resetAllProgress,
  resetMcqSetProgress,
  resetShutdownSprintState,
  saveCanvasBackdrop,
  saveCarlStory,
  saveCloudStagesConfig,
  saveFontPreset,
  saveLastActiveContext,
  deleteShutdownSprintDayHighlight,
  saveShutdownSprintDayHighlight,
  saveShutdownSprintDayNote,
  saveShutdownSprintReadProgress,
  saveThemeScheduler,
  saveThemeV3,
  setQuestionConfidence,
  setQuestionStatus,
  setShutdownSprintActiveDay,
  setStudyPlanHorizon,
  splitThemeId,
  THEME_OPTIONS,
  toggleCareerStage,
  toggleCustomCalendarEvent,
  toggleKnowledgeBookmark,
  toggleShutdownSprintItem,
  toggleShutdownSprintSpeakAloud,
  toggleStudyPlanTask,
  updateDailyTarget,
  upsertCustomCalendarEvent,
  upsertJobApplication,
} from './utils/storage';
import {
  findSprintItemsByQuestionId,
  getShutdownSprintDay,
  resolveStageIdForSlot,
  SHUTDOWN_SPRINT_CHAIN_STAGES,
  SHUTDOWN_SPRINT_DAYS,
} from './data/shutdownSprint';
import { getDeConceptGuideByQuestionId } from './data/deConceptGuides';
import {
  loadCustomQaItems,
  loadQaProgress,
  QaItem,
  QaProgressState,
  saveCustomQaItems,
  saveQaProgress,
  SEED_QA_ITEMS,
} from './data/qaBankData';
import { extractDatasetPreviewFromSql } from './utils/datasetPreviewExtractor';
import { QuestLevelContext } from './data/questBriefings';
import { getProblemStudySession } from './data/problemStudySessions';
import { CalendarView } from './components/CalendarView';
import { DashboardView } from './components/DashboardView';
import { StudyPlanView } from './components/StudyPlanView';
import { ShutdownSprintView } from './components/ShutdownSprintView';
import { renderCleanText } from './components/CleanFormattedText';
import { CareerTracksView } from './components/CareerTracksView';
import { QuestRoadmapView } from './components/QuestRoadmapView';
import { IntegratedStudyPanel } from './components/IntegratedStudyPanel';
import { QuestionBankView } from './components/QuestionBankView';
import { McqBankView } from './components/McqBankView';
import { RoleMcqsHubView } from './components/RoleMcqsHubView';
import { MockRevisionView } from './components/MockRevisionView';
import { JobTrackerNotesView } from './components/JobTrackerNotesView';
import { CompanyWiseView } from './components/CompanyWiseView';
import { ConceptDrawer } from './components/ConceptDrawer';
import { PatternMasterclassDrawer } from './components/PatternMasterclassDrawer';
import { DeCheatSheetDrawer } from './components/DeCheatSheetDrawer';
import { WorkspaceAgentView } from './components/WorkspaceAgentView';
import {
  QuestionMentorPanel,
  QuestionMentorQuickBar,
  QuestionMentorTrigger,
} from './components/QuestionMentorPanel';
import {
  AgentActionButton,
  QuestionMentorContext,
  QuestionMentorMode,
} from './services/aiAgentsService';
import { ThemeStudioModal } from './components/ThemeStudioModal';
import { ThemeSwitcherPopover } from './components/ThemeSwitcherPopover';
import { CanvasBackdropLayer } from './components/CanvasBackdropLayer';
import {
  KeyboardShortcutsModal,
  KeyboardShortcutsView,
} from './components/KeyboardShortcutsView';
import { IdeWorkspace } from './components/workspaces/IdeWorkspace';
import { ArchitectureWorkspace } from './components/workspaces/ArchitectureWorkspace';
import { ModelingWorkspace } from './components/workspaces/ModelingWorkspace';
import { ConceptualWorkspace } from './components/workspaces/ConceptualWorkspace';
import { DeConceptReader } from './components/workspaces/DeConceptReader';
import { QaBankView } from './components/QaBankView';
import { SpeakAloudMiniChecklist } from './components/workspaces/SpeakAloudMiniChecklist';
import { AnimatedConceptDiagram } from './components/visuals/AnimatedConceptDiagram';
import {
  buildFivePartQuestionAnatomy,
  resolveQuestionDomainAndFormat,
} from './data/industryDomainCatalog';
import { useAvatarAsset } from './hooks/useAvatarAsset';
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  Bot,
  Boxes,
  Briefcase,
  Building2,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Cloud,
  Code2,
  Compass,
  Cpu,
  Database,
  Download,
  FileText,
  Flame,
  Focus,
  HardDrive,
  Keyboard,
  Layers,
  LayoutDashboard,
  Lightbulb,
  Menu,
  MessageSquareText,
  Moon,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  ShieldAlert,
  Snowflake,
  Sparkles,
  Sun,
  Terminal,
  Timer,
  Trophy,
  Type,
  Volume2,
  Workflow,
  X,
} from 'lucide-react';

type AppTab =
  | 'dashboard'
  | 'calendar'
  | 'study-plan'
  | 'shutdown-sprint'
  | 'career-tracks'
  | 'bank'
  | 'leetneet'
  | 'companywise'
  | 'role-mcqs'
  | 'assessments'
  | 'tracker-notes'
  | 'quests'
  | 'mcq'
  | 'ai-agent'
  | 'qa-bank'
  | 'shortcuts'
  | 'workspace';

type WorkspaceReturnTab =
  | 'dashboard'
  | 'calendar'
  | 'study-plan'
  | 'shutdown-sprint'
  | 'career-tracks'
  | 'bank'
  | 'leetneet'
  | 'companywise'
  | 'assessments'
  | 'tracker-notes';

type WorkspaceViewMode = 'solve' | 'learn' | 'solution';

const QUESTION_STATUS_OPTIONS: QuestionStatus[] = [
  'Not Started',
  'In Progress',
  'Solved',
  'Needs Revision',
  'Mastered',
];

const ROUTE_TITLES: Record<AppTab, string> = {
  dashboard: 'Dashboard',
  calendar: 'Master Calendar & Activity Tracker',
  'study-plan': 'Study Plan (30 / 60 / 90 Days)',
  'shutdown-sprint': 'Shutdown Sprint (Dec 19 – Jan 1)',
  'career-tracks': 'Career Tracks & Role Maps',
  bank: 'Technical Modules',
  leetneet: 'LeetNeet (53) Coding Set',
  companywise: 'CompanyWise & 100 Role MCQs',
  'role-mcqs': '100 Role MCQs & Drills',
  assessments: 'Mock Simulator & Revision',
  'tracker-notes': 'Job Tracker, JD Analyzer & Knowledge Base',
  quests: 'Google Cloud DE Quest Roadmap',
  mcq: 'Topic MCQ Bank',
  'ai-agent': 'Workspace AI Agent',
  'qa-bank': 'Q&A Bank',
  shortcuts: 'Keyboard Shortcuts',
  workspace: 'Practice Workspace',
};

interface SidebarModuleItem {
  id: string;
  trackId: TrackId;
  title: string;
  subtitle: string;
  color: string;
  icon: React.ComponentType<{ className?: string }>;
  isMoreTopics?: boolean;
}

const SIDEBAR_CORE_MODULES: SidebarModuleItem[] = [
  {
    id: 'mod-sql',
    trackId: 'sql',
    title: 'SQL',
    subtitle: 'Practice & Notes',
    color: '#4B89A8',
    icon: Database,
  },
  {
    id: 'mod-python',
    trackId: 'python',
    title: 'Python',
    subtitle: 'Coding Practice',
    color: '#3D8B6E',
    icon: Terminal,
  },
  {
    id: 'mod-dsa',
    trackId: 'leetneet',
    title: 'DSA',
    subtitle: 'Problems & Patterns',
    color: 'var(--accent-primary)',
    icon: Code2,
  },
  {
    id: 'mod-modeling',
    trackId: 'modeling',
    title: 'Data Modelling',
    subtitle: 'Design & Model',
    color: '#B85D75',
    icon: Boxes,
  },
  {
    id: 'mod-sysdesign',
    trackId: 'sysdesign',
    title: 'System Design',
    subtitle: 'Build Big',
    color: '#B5843A',
    icon: Layers,
  },
  {
    id: 'mod-concepts',
    trackId: 'concepts',
    title: 'DE Concepts',
    subtitle: 'Core Concepts',
    color: 'var(--accent-primary)',
    icon: Lightbulb,
  },
  {
    id: 'mod-cloud',
    trackId: 'cloud',
    title: 'Cloud',
    subtitle: 'AWS · GCP · Azure',
    color: '#3F8B99',
    icon: Cloud,
  },
  {
    id: 'mod-snowflake',
    trackId: 'snowflake',
    title: 'Snowflake',
    subtitle: 'Hands-on & Concepts',
    color: '#4F7AA8',
    icon: Snowflake,
  },
  {
    id: 'mod-databricks',
    trackId: 'databricks',
    title: 'Databricks',
    subtitle: 'Spark & Lakehouse',
    color: '#BC6C49',
    icon: Cpu,
  },
  {
    id: 'mod-more',
    trackId: 'dataops',
    title: 'More Topics',
    subtitle: '(Airflow, dbt, etc.)',
    color: '#B25E80',
    icon: Workflow,
    isMoreTopics: true,
  },
];

const MORE_TOPIC_ITEMS: Array<{ trackId: TrackId; label: string; badge: string }> = [
  { trackId: 'dataops', label: 'dbt, Airflow & DataOps', badge: 'CI/CD' },
  { trackId: 'pyspark', label: 'PySpark & Streaming', badge: 'Spark' },
  { trackId: 'genai', label: 'GenAI, RAG & Vertex AI', badge: 'AI/LLM' },
  { trackId: 'mlfeatures', label: 'ML Feature Stores', badge: 'MLOps' },
  { trackId: 'geospatial', label: 'Geospatial & H3/S2', badge: 'Geo' },
  { trackId: 'behavioral', label: 'Behavioral & CARL', badge: 'Loop' },
  { trackId: 'dsa', label: 'Full DSA Bank', badge: 'Core' },
  { trackId: 'leetcode-sql', label: 'LeetCode SQL 50', badge: 'SQL' },
  { trackId: 'neetcode-sql', label: 'NeetCode SQL Set', badge: 'SQL' },
];

function hexToRgbString(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '181, 126, 220';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `${r}, ${g}, ${b}`;
}

function shiftHexBrightness(hex: string, delta: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const clamp = (v: number) => Math.max(0, Math.min(255, v));
  const r = clamp(parseInt(clean.slice(0, 2), 16) + delta);
  const g = clamp(parseInt(clean.slice(2, 4), 16) + delta);
  const b = clamp(parseInt(clean.slice(4, 6), 16) + delta);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

const GoldCrown3DSvg: React.FC = () => (
  <svg
    viewBox="0 0 64 48"
    className="w-10 h-8 mx-auto drop-shadow-xs"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="clayCrownGold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#FFF2B2" />
        <stop offset="48%" stopColor="#F5BD41" />
        <stop offset="100%" stopColor="#D6871A" />
      </linearGradient>
    </defs>
    <path
      d="M10 38 L7 16 L21 25 L32 9 L43 25 L57 16 L54 38 Z"
      fill="url(#clayCrownGold)"
      stroke="#C27816"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <rect x="10" y="37" width="44" height="5.5" rx="2.75" fill="#E39A24" stroke="#C27816" strokeWidth="1.5" />
    <circle cx="7" cy="14" r="3" fill="#FDE073" />
    <circle cx="32" cy="7.5" r="3.5" fill="#FFF1A8" />
    <circle cx="57" cy="14" r="3" fill="#FDE073" />
    <circle cx="32" cy="27" r="3" fill="#F28E6B" />
  </svg>
);

function applyThemeToDom(themeId: ThemeId, backdrop?: CanvasBackdropId): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const meta = THEME_OPTIONS.find((t) => t.id === themeId) || THEME_OPTIONS[0];
  const modeAttr = meta.isDark ? 'dark' : 'light';
  root.classList.toggle('dark', meta.isDark);
  root.dataset.themeMode = modeAttr;
  root.dataset.palette = meta.paletteSlug;
  root.dataset.theme = themeId;
  if (backdrop) {
    root.dataset.backdrop = backdrop;
    root.dataset.canvasBg = backdrop;
  }

  const accentRgb = hexToRgbString(meta.accent);
  const rimHighlight = meta.borderHairline || meta.border;
  const rimOuter = meta.isDark ? 'rgba(0, 0, 0, 0.25)' : 'rgba(15, 23, 42, 0.06)';
  const outerFrame = meta.outerFrame || meta.canvas;
  const stripBg = meta.stripBg || meta.sidebar;

  // Core Spec Tokens
  root.style.setProperty('--bg-canvas', meta.canvas);
  root.style.setProperty('--bg-surface', meta.surface);
  root.style.setProperty('--bg-surface-muted', meta.surfaceMuted);
  root.style.setProperty('--border-hairline', meta.borderHairline);
  root.style.setProperty('--accent-primary', meta.accent);
  root.style.setProperty('--accent-primary-hover', meta.accentHover);
  root.style.setProperty('--accent-text-on-primary', meta.accentContrast);
  root.style.setProperty('--accent-soft-bg', meta.accentSoftBg);
  root.style.setProperty('--accent-soft-border', meta.accentSoftBorder);
  root.style.setProperty('--accent-ink', meta.accentInk);
  root.style.setProperty('--text-primary', meta.text);
  root.style.setProperty('--text-secondary', meta.textSecondary);
  root.style.setProperty('--dot-grid-color', meta.dotGridColor);
  root.style.setProperty('--backdrop-tint', meta.backdropTint);

  // Compatibility & Legacy Alias Tokens
  root.style.setProperty('--color-primary', meta.primaryColor);
  root.style.setProperty('--color-secondary', meta.secondaryColor);
  root.style.setProperty('--color-text', meta.text);
  root.style.setProperty('--color-accent', meta.accent);
  root.style.setProperty('--bg-outer-frame', outerFrame);
  root.style.setProperty('--bg-strip', stripBg);
  root.style.setProperty('--bg-shell', meta.frame);
  root.style.setProperty('--bg-shell-grad', meta.shellGrad);
  root.style.setProperty('--bg-aside-grad', meta.asideGrad);
  root.style.setProperty('--bg-active-pill', meta.activePill);
  root.style.setProperty('--bg-hero-grad', meta.heroGrad);
  root.style.setProperty('--bg-banner-grad', meta.bannerGrad);
  root.style.setProperty('--bg-card', meta.card);
  root.style.setProperty('--bg-card-1', meta.kpi1);
  root.style.setProperty('--bg-card-2', meta.kpi2);
  root.style.setProperty('--bg-card-3', meta.kpi3);
  root.style.setProperty('--bg-card-4', meta.kpi4);
  root.style.setProperty('--bg-chart', meta.chartBg);
  root.style.setProperty('--bg-pill', meta.pillBg);
  root.style.setProperty('--bg-btn', meta.accent);
  root.style.setProperty('--bg-btn-explore', meta.secondaryAccent);
  root.style.setProperty('--explore-contrast', meta.exploreContrast);
  root.style.setProperty('--ink', meta.text);
  root.style.setProperty('--muted', meta.textSecondary);
  root.style.setProperty('--shadow', meta.shadow);
  root.style.setProperty('--rim-highlight', rimHighlight);
  root.style.setProperty('--rim-outer', rimOuter);
  root.style.setProperty('--bg-frame', meta.frame);
  root.style.setProperty('--bg-elevated', meta.elevated);
  root.style.setProperty('--bg-sidebar', meta.sidebar);
  root.style.setProperty('--bg-secondary', meta.secondary);
  root.style.setProperty('--bg-editor', meta.card);
  root.style.setProperty('--bg-hero', meta.heroBg);
  root.style.setProperty('--bg-kpi-1', meta.kpi1);
  root.style.setProperty('--bg-kpi-2', meta.kpi2);
  root.style.setProperty('--bg-kpi-3', meta.kpi3);
  root.style.setProperty('--bg-kpi-4', meta.kpi4);
  root.style.setProperty('--border-subtle', meta.borderHairline);
  root.style.setProperty('--text-muted', meta.textSecondary);
  root.style.setProperty('--accent-hover', meta.accentHover);
  root.style.setProperty('--accent-secondary', meta.secondaryAccent);
  root.style.setProperty('--accent-contrast', meta.accentContrast);
  root.style.setProperty('--accent-rgb', accentRgb);
  root.style.setProperty(
    '--accent-glow',
    meta.isDark ? 'rgba(0, 0, 0, 0.25)' : 'rgba(15, 23, 42, 0.06)'
  );
}

export default function App() {
  const [schedulerConfig, setSchedulerConfig] = useState<ThemeSchedulerConfig>(() =>
    loadThemeScheduler()
  );
  const [selectedColorFamily, setSelectedColorFamily] = useState<ColorFamilyId>(() => {
    const cfg = loadThemeScheduler();
    if (cfg.enabled) {
      return splitThemeId(getScheduledThemeForHour(new Date().getHours(), cfg)).familyId;
    }
    return loadThemeV3().selectedColorFamily;
  });
  const [colorMode, setColorMode] = useState<ColorMode>(() => {
    const cfg = loadThemeScheduler();
    if (cfg.enabled) {
      return splitThemeId(getScheduledThemeForHour(new Date().getHours(), cfg)).mode;
    }
    return loadThemeV3().colorMode;
  });
  const theme = useMemo<ThemeId>(
    () => getThemeIdForFamilyAndMode(selectedColorFamily, colorMode),
    [selectedColorFamily, colorMode]
  );
  const [previewTheme, setPreviewTheme] = useState<ThemeId | null>(null);
  const [canvasBackdrop, setCanvasBackdrop] = useState<CanvasBackdropId>(() =>
    loadCanvasBackdrop()
  );
  const disableSchedulerIfManual = useCallback(() => {
    setSchedulerConfig((prev) => (prev.enabled ? { ...prev, enabled: false } : prev));
  }, []);
  const setTheme = useCallback(
    (nextId: ThemeId, options?: { keepScheduler?: boolean }) => {
      const parts = splitThemeId(nextId);
      setPreviewTheme(null);
      if (!options?.keepScheduler) {
        disableSchedulerIfManual();
      }
      setSelectedColorFamily(parts.familyId);
      setColorMode(parts.mode);
      applyThemeToDom(nextId, canvasBackdrop);
      saveThemeV3(parts.familyId, parts.mode, canvasBackdrop);
    },
    [canvasBackdrop, disableSchedulerIfManual]
  );
  const handleSelectColorFamily = useCallback(
    (familyId: ColorFamilyId) => {
      const nextThemeId = getThemeIdForFamilyAndMode(familyId, colorMode);
      setPreviewTheme(null);
      disableSchedulerIfManual();
      setSelectedColorFamily(familyId);
      applyThemeToDom(nextThemeId, canvasBackdrop);
      saveThemeV3(familyId, colorMode, canvasBackdrop);
    },
    [canvasBackdrop, colorMode, disableSchedulerIfManual]
  );
  const handleSetColorMode = useCallback(
    (mode: ColorMode) => {
      const nextThemeId = getThemeIdForFamilyAndMode(selectedColorFamily, mode);
      setPreviewTheme(null);
      disableSchedulerIfManual();
      setColorMode(mode);
      applyThemeToDom(nextThemeId, canvasBackdrop);
      saveThemeV3(selectedColorFamily, mode, canvasBackdrop);
    },
    [canvasBackdrop, disableSchedulerIfManual, selectedColorFamily]
  );
  const toggleColorMode = useCallback(() => {
    const nextMode: ColorMode = colorMode === 'dark' ? 'light' : 'dark';
    const nextThemeId = getThemeIdForFamilyAndMode(selectedColorFamily, nextMode);
    setPreviewTheme(null);
    disableSchedulerIfManual();
    setColorMode(nextMode);
    applyThemeToDom(nextThemeId, canvasBackdrop);
    saveThemeV3(selectedColorFamily, nextMode, canvasBackdrop);
  }, [canvasBackdrop, colorMode, disableSchedulerIfManual, selectedColorFamily]);
  const handleSelectCanvasBackdrop = useCallback(
    (nextBackdrop: CanvasBackdropId) => {
      setCanvasBackdrop(nextBackdrop);
      document.documentElement.dataset.backdrop = nextBackdrop;
      document.documentElement.dataset.canvasBg = nextBackdrop;
      saveCanvasBackdrop(nextBackdrop);
      saveThemeV3(selectedColorFamily, colorMode, nextBackdrop);
    },
    [colorMode, selectedColorFamily]
  );
  const [showThemeMenu, setShowThemeMenu] = useState(false);
  const [showThemePopover, setShowThemePopover] = useState(false);
  const [studioInitialTab, setStudioInitialTab] = useState<'themes' | 'fonts' | 'backup'>('themes');
  const [showProgressPopover, setShowProgressPopover] = useState(false);
  const [cheatSheetOpen, setCheatSheetOpen] = useState(false);
  const [shortcutsModalOpen, setShortcutsModalOpen] = useState(false);
  const [showMoreTopics, setShowMoreTopics] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('dataforge_sidebar_collapsed_v1') === 'true';
    } catch {
      return false;
    }
  });
  const [studyFocusMode, setStudyFocusMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('dataforge_focus_mode_v1') === 'true';
    } catch {
      return false;
    }
  });
  const [freeRoamMode, setFreeRoamMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('dataforge_free_roam_v1') === 'true';
    } catch {
      return false;
    }
  });
  const [navGroups, setNavGroups] = useState<{
    rounds: boolean;
    plans: boolean;
    labs: boolean;
    tools: boolean;
  }>({
    rounds: true,
    plans: true,
    labs: true,
    tools: true,
  });
  const [trackerInitialSubTab, setTrackerInitialSubTab] = useState<
    'tracker' | 'jd-analyzer' | 'knowledge'
  >('tracker');
  const {
    avatarUrl,
    imgFailed: avatarImgFailed,
    setImgFailed: setAvatarImgFailed,
  } = useAvatarAsset();
  const [fontPreset, setFontPreset] = useState<FontPreset>(() => loadFontPreset());

  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const lastNonShortcutsTabRef = useRef<AppTab>('dashboard');
  const [careerSubTab, setCareerSubTab] = useState<'tier1' | 'google-de' | 'google-ce'>('tier1');
  const [roleMcqInitialMode, setRoleMcqInitialMode] = useState<'de-100' | 'ce-100' | 'track-mcqs'>(
    'de-100'
  );
  const [selectedTrackId, setSelectedTrackId] = useState<TrackId>('sql');

  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const globalSearchInputRef = useRef<HTMLInputElement | null>(null);

  const [bankFilters, setBankFilters] = useState<QuestionBankFilterState>(() =>
    createDefaultBankFilters()
  );
  const bankScrollYRef = useRef<number>(0);
  const shouldRestoreBankScrollRef = useRef<boolean>(false);

  const [leetneetFilters, setLeetneetFilters] = useState<QuestionBankFilterState>(() =>
    createDefaultBankFilters()
  );
  const leetneetScrollYRef = useRef<number>(0);
  const shouldRestoreLeetneetScrollRef = useRef<boolean>(false);

  const [lastOpenedQuestionId, setLastOpenedQuestionId] = useState<string | null>(null);

  const [companyRoleId, setCompanyRoleId] = useState<CompanyRoleId>('data-engineer');
  const [companyRoundId, setCompanyRoundId] = useState<string | 'ALL'>('ALL');
  const [companySectionId, setCompanySectionId] = useState<CompanySectionId>('all');
  const [companyRoleRelatedSubjectId, setCompanyRoleRelatedSubjectId] = useState<string>('all');
  const [companyFilters, setCompanyFilters] = useState<CompanyWiseFilterState>(() =>
    createDefaultCompanyWiseFilters()
  );
  const companyScrollYRef = useRef<number>(0);
  const shouldRestoreCompanyScrollRef = useRef<boolean>(false);

  const [workspaceReturnTab, setWorkspaceReturnTab] = useState<WorkspaceReturnTab>('bank');

  const [mcqTrackId, setMcqTrackId] = useState<TrackId>('concepts');
  const [activeQuestion, setActiveQuestion] = useState<Question>(QUESTIONS_BY_TRACK.sql[0]);
  const [activeMockNumber, setActiveMockNumber] = useState<number | null>(null);
  const [customMockOverride, setCustomMockOverride] = useState<MockInterviewRound | null>(null);
  const [launchPlainTextDocMode, setLaunchPlainTextDocMode] = useState(false);
  const [activeQuestContext, setActiveQuestContext] = useState<QuestLevelContext | null>(null);
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceViewMode>('solve');
  const [solutionApproachIdx, setSolutionApproachIdx] = useState(0);
  const [showSubmissionsAndNotes, setShowSubmissionsAndNotes] = useState(false);
  const [discussionInput, setDiscussionInput] = useState('');
  const [behavioralStoryBankTrigger, setBehavioralStoryBankTrigger] = useState(0);

  const [progress, setProgress] = useState<UserProgressState>(() => loadProgress());
  const [shutdownSprint, setShutdownSprint] = useState<ShutdownSprintState>(() =>
    loadShutdownSprintState()
  );
  const [qaProgress, setQaProgress] = useState<QaProgressState>(() => loadQaProgress());
  const [customQaItems, setCustomQaItems] = useState<QaItem[]>(() => loadCustomQaItems());
  const allQaItems = useMemo(() => [...customQaItems, ...SEED_QA_ITEMS], [customQaItems]);

  const [codeBuffer, setCodeBuffer] = useState<string>(QUESTIONS_BY_TRACK.sql[0].starterCode || '');
  const [conceptualBuffer, setConceptualBuffer] = useState<string>('');
  const [archNodes, setArchNodes] = useState<ArchNode[]>([]);
  const [archEdges, setArchEdges] = useState<ArchEdge[]>([]);
  const [schemaTables, setSchemaTables] = useState<SchemaTable[]>([]);
  const [schemaRelations, setSchemaRelations] = useState<SchemaRelation[]>([]);

  const [activeConceptDrawer, setActiveConceptDrawer] = useState<string | null>(null);
  const [activePatternDrawer, setActivePatternDrawer] = useState<DsaPattern | null>(null);
  const [activeMcqQuestion, setActiveMcqQuestion] = useState<McqQuestion | null>(null);
  const [activeMcqSet, setActiveMcqSet] = useState<McqSet | null>(null);

  const [globalAgentOpen, setGlobalAgentOpen] = useState(false);
  const [queuedGlobalAgentPrompt, setQueuedGlobalAgentPrompt] = useState<string | null>(null);
  const [questionMentorOpen, setQuestionMentorOpen] = useState(false);
  const [questionMentorTrigger, setQuestionMentorTrigger] = useState<QuestionMentorTrigger | null>(
    null
  );
  const [lastIdeExecutionSummary, setLastIdeExecutionSummary] = useState('');
  const [voiceActive, setVoiceActive] = useState(false);
  const questionMentorSectionRef = useRef<HTMLDivElement | null>(null);
  const [timedMockSession, setTimedMockSession] = useState<{
    active: boolean;
    finished: boolean;
    startedAtMs: number;
    remainingSec: number;
    questionIds: [string, string];
    activeSlotIdx: 0 | 1;
    submittedIds: string[];
    passedIds: string[];
    revisionScheduled?: boolean;
    scoreSummary?: {
      completedCount: number;
      passedCount: number;
      elapsedSec: number;
      missedEdgeCases: Array<{
        questionId: string;
        title: string;
        trackId: TrackId;
        edgeCase: string;
      }>;
    };
  } | null>(null);

  const effectiveTheme = previewTheme || theme;
  const previewThemeMeta = useMemo(
    () => (previewTheme ? THEME_OPTIONS.find((t) => t.id === previewTheme) || null : null),
    [previewTheme]
  );

  const activeFontMeta = useMemo(
    () => FONT_PRESETS.find((f) => f.id === fontPreset) || FONT_PRESETS[0],
    [fontPreset]
  );

  // Sync active theme live into root HTML attributes + CSS custom properties + html.dark
  useEffect(() => {
    applyThemeToDom(effectiveTheme, canvasBackdrop);
  }, [effectiveTheme, canvasBackdrop]);

  useEffect(() => {
    saveThemeV3(selectedColorFamily, colorMode, canvasBackdrop);
  }, [selectedColorFamily, colorMode, canvasBackdrop]);

  useEffect(() => {
    document.documentElement.setAttribute('data-backdrop', canvasBackdrop);
    document.documentElement.setAttribute('data-canvas-bg', canvasBackdrop);
    saveCanvasBackdrop(canvasBackdrop);
  }, [canvasBackdrop]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-font-preset', fontPreset);
    root.style.setProperty('--font-heading', activeFontMeta.headingFont);
    root.style.setProperty('--font-body', activeFontMeta.bodyFont);
    root.style.setProperty('--font-mono', activeFontMeta.monoFont);
    root.style.setProperty('--app-font-heading', activeFontMeta.headingFont);
    root.style.setProperty('--app-font-body', activeFontMeta.bodyFont);
    root.style.setProperty('--app-font-mono', activeFontMeta.monoFont);
    saveFontPreset(fontPreset);
  }, [fontPreset, activeFontMeta]);

  useEffect(() => {
    saveThemeScheduler(schedulerConfig);
    if (!schedulerConfig.enabled) return;
    const checkSchedule = () => {
      const target = getScheduledThemeForHour(new Date().getHours(), schedulerConfig);
      setTheme(target, { keepScheduler: true });
    };
    const timer = window.setInterval(checkSchedule, 60000);
    return () => window.clearInterval(timer);
  }, [schedulerConfig, setTheme]);

  useEffect(() => {
    try {
      localStorage.setItem('dataforge_sidebar_collapsed_v1', String(sidebarCollapsed));
    } catch {
      // ignore storage quota errors
    }
  }, [sidebarCollapsed]);

  useEffect(() => {
    try {
      localStorage.setItem('dataforge_focus_mode_v1', String(studyFocusMode));
    } catch {
      // ignore storage quota errors
    }
  }, [studyFocusMode]);

  useEffect(() => {
    try {
      localStorage.setItem('dataforge_free_roam_v1', String(freeRoamMode));
    } catch {
      // ignore storage quota errors
    }
  }, [freeRoamMode]);

  useEffect(() => {
    if (activeTab !== 'shortcuts') {
      lastNonShortcutsTabRef.current = activeTab;
    }
  }, [activeTab]);

  const cancelStudyVoice = useCallback(() => {
    setVoiceActive(false);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser cancel edge errors
      }
    }
  }, []);

  const navigateTab = useCallback(
    (tab: AppTab) => {
      cancelStudyVoice();
      setActiveTab(tab);
      setMobileSidebarOpen(false);
      setShowProgressPopover(false);
      setShowThemePopover(false);
      setShortcutsModalOpen(false);
    },
    [cancelStudyVoice]
  );

  const openAppearanceStudio = (tab: 'themes' | 'fonts' | 'backup') => {
    setStudioInitialTab(tab);
    setShowProgressPopover(false);
    setShowThemePopover(false);
    setShowThemeMenu(true);
  };

  const hasMountedNavSyncRef = useRef(false);
  useEffect(() => {
    if (!hasMountedNavSyncRef.current) {
      hasMountedNavSyncRef.current = true;
      return;
    }
    if (activeTab !== 'bank' && activeTab !== 'leetneet' && activeTab !== 'companywise') {
      return;
    }
    const nextTab = activeTab;
    const nextTrack: TrackId = nextTab === 'leetneet' ? 'leetneet' : selectedTrackId;
    const nextPage =
      nextTab === 'leetneet'
        ? leetneetFilters.page
        : nextTab === 'companywise'
        ? companyFilters.page
        : bankFilters.page;

    setProgress((prev) => {
      const cur = prev.lastActiveContext;
      if (
        cur &&
        cur.tab === nextTab &&
        cur.trackId === nextTrack &&
        cur.page === nextPage &&
        cur.companyRoleId === (nextTab === 'companywise' ? companyRoleId : cur.companyRoleId)
      ) {
        return prev;
      }
      return saveLastActiveContext(prev, {
        tab: nextTab,
        trackId: nextTrack,
        page: nextPage,
        questionId: cur?.questionId,
        companyRoleId: nextTab === 'companywise' ? companyRoleId : cur?.companyRoleId,
        updatedAt: new Date().toISOString(),
      });
    });
  }, [
    activeTab,
    selectedTrackId,
    bankFilters.page,
    leetneetFilters.page,
    companyFilters.page,
    companyRoleId,
  ]);

  const openQuestionInWorkspace = (
    q: Question,
    options?: {
      plainTextDocMode?: boolean;
      questContext?: QuestLevelContext;
      preserveBankScroll?: boolean;
      preserveTimedMock?: boolean;
      sourceTab?: WorkspaceReturnTab;
      initialMode?: WorkspaceViewMode;
    }
  ) => {
    cancelStudyVoice();
    if (!options?.preserveTimedMock) {
      setTimedMockSession(null);
    }
    const resolvedSourceTab: WorkspaceReturnTab =
      options?.sourceTab ||
      (activeTab === 'companywise'
        ? 'companywise'
        : activeTab === 'leetneet'
        ? 'leetneet'
        : activeTab === 'calendar'
        ? 'calendar'
        : activeTab === 'study-plan'
        ? 'study-plan'
        : activeTab === 'shutdown-sprint'
        ? 'shutdown-sprint'
        : activeTab === 'career-tracks'
        ? 'career-tracks'
        : activeTab === 'assessments'
        ? 'assessments'
        : activeTab === 'tracker-notes'
        ? 'tracker-notes'
        : activeTab === 'dashboard'
        ? 'dashboard'
        : activeTab === 'workspace'
        ? workspaceReturnTab
        : q.trackId === 'leetneet'
        ? 'leetneet'
        : 'bank');
    setWorkspaceReturnTab(resolvedSourceTab);

    if (activeTab === 'bank') {
      bankScrollYRef.current = window.scrollY;
      shouldRestoreBankScrollRef.current = true;
    } else if (!options?.preserveBankScroll) {
      shouldRestoreBankScrollRef.current = false;
    }

    if (activeTab === 'leetneet') {
      leetneetScrollYRef.current = window.scrollY;
      shouldRestoreLeetneetScrollRef.current = true;
    } else if (!options?.preserveBankScroll) {
      shouldRestoreLeetneetScrollRef.current = false;
    }

    if (activeTab === 'companywise') {
      companyScrollYRef.current = window.scrollY;
      shouldRestoreCompanyScrollRef.current = true;
    } else if (!options?.preserveBankScroll) {
      shouldRestoreCompanyScrollRef.current = false;
    }

    if (
      resolvedSourceTab === 'bank' &&
      q.trackId !== 'leetneet' &&
      q.trackId !== selectedTrackId
    ) {
      setSelectedTrackId(q.trackId);
      setBankFilters(createDefaultBankFilters());
      bankScrollYRef.current = 0;
      shouldRestoreBankScrollRef.current = false;
    }

    setLastOpenedQuestionId(q.id);
    const nextContextTab: 'bank' | 'leetneet' | 'companywise' =
      resolvedSourceTab === 'companywise'
        ? 'companywise'
        : resolvedSourceTab === 'leetneet'
        ? 'leetneet'
        : 'bank';
    const nextTrackId =
      nextContextTab === 'leetneet'
        ? 'leetneet'
        : nextContextTab === 'bank' && q.trackId !== 'leetneet'
        ? q.trackId
        : selectedTrackId;
    const nextPage =
      nextContextTab === 'leetneet'
        ? leetneetFilters.page
        : nextContextTab === 'companywise'
        ? companyFilters.page
        : nextContextTab === 'bank' && q.trackId !== selectedTrackId
        ? 1
        : bankFilters.page;

    setProgress((prev) =>
      saveLastActiveContext(prev, {
        tab: nextContextTab,
        trackId: nextTrackId,
        page: nextPage,
        questionId: q.id,
        companyRoleId: nextContextTab === 'companywise' ? companyRoleId : undefined,
        updatedAt: new Date().toISOString(),
      })
    );

    setLaunchPlainTextDocMode(Boolean(options?.plainTextDocMode));
    setActiveQuestContext(options?.questContext || null);
    setWorkspaceMode(options?.initialMode || 'solve');
    setSolutionApproachIdx(0);
    setShowSubmissionsAndNotes(false);
    setDiscussionInput('');
    setLastIdeExecutionSummary('');
    setQuestionMentorTrigger(null);
    setActiveQuestion(q);
    let savedDraftCode: string | null = null;
    try {
      const rawDrafts = localStorage.getItem('dataforge_ide_drafts_v1');
      if (rawDrafts) {
        const parsed = JSON.parse(rawDrafts) as Record<string, string>;
        if (typeof parsed[q.id] === 'string') {
          savedDraftCode = parsed[q.id];
        }
      }
    } catch {
      // ignore storage errors
    }
    setCodeBuffer(savedDraftCode !== null ? savedDraftCode : q.starterCode || '');
    setConceptualBuffer('');
    setArchNodes([]);
    setArchEdges([]);
    setSchemaTables(q.modelingSpec?.starterTables || []);
    setSchemaRelations([]);
    setActiveTab('workspace');
    setMobileSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleMarkBriefingRead = (levelId: string, read = true) => {
    setProgress((prev) => markQuestBriefingRead(prev, levelId, read));
  };

  const handleSelectTrack = (
    trackId: TrackId,
    options?: { preservePage?: boolean; confidence?: StudyConfidenceTag }
  ) => {
    cancelStudyVoice();
    setMobileSidebarOpen(false);
    if (trackId === 'leetneet') {
      if (!options?.preservePage) {
        setLeetneetFilters(createDefaultBankFilters());
      }
      if (options?.confidence) {
        setLeetneetFilters((prev) => ({
          ...prev,
          confidenceFilter: options.confidence!,
          page: 1,
        }));
      }
      leetneetScrollYRef.current = 0;
      shouldRestoreLeetneetScrollRef.current = false;
      setActiveTab('leetneet');
      return;
    }
    if (trackId !== selectedTrackId) {
      setSelectedTrackId(trackId);
      setBankFilters({
        ...createDefaultBankFilters(),
        ...(options?.confidence ? { confidenceFilter: options.confidence } : {}),
      });
      bankScrollYRef.current = 0;
      shouldRestoreBankScrollRef.current = false;
    } else if (options?.confidence) {
      setBankFilters((prev) => ({
        ...prev,
        confidenceFilter: options.confidence!,
        page: 1,
      }));
      bankScrollYRef.current = 0;
      shouldRestoreBankScrollRef.current = false;
    } else if (!options?.preservePage) {
      setBankFilters((prev) => ({ ...prev, page: 1 }));
      bankScrollYRef.current = 0;
      shouldRestoreBankScrollRef.current = false;
    }
    setActiveTab('bank');
  };

  const handleLaunchStudyPlanTask = (task: StudyPlanTask) => {
    if (task.actionType === 'leetneet') {
      handleSelectTrack('leetneet');
    } else if (task.actionType === 'role-mcqs') {
      setRoleMcqInitialMode(task.targetTrackId === 'genai' ? 'ce-100' : 'de-100');
      navigateTab('role-mcqs');
    } else if (task.actionType === 'mocks') {
      setCustomMockOverride(null);
      setActiveMockNumber(null);
      navigateTab('assessments');
    } else if (task.actionType === 'career-tracks') {
      setCareerSubTab('google-de');
      navigateTab('career-tracks');
    } else if (task.actionType === 'companywise') {
      handleSelectCompanyRole('cloud-engineer-data-ai');
      navigateTab('companywise');
    } else {
      handleSelectTrack(task.targetTrackId);
    }
  };

  const handleUpdateBankFilters = useCallback(
    (updater: (prev: QuestionBankFilterState) => QuestionBankFilterState) => {
      setBankFilters((prev) => {
        const next = updater(prev);
        const filterChanged =
          next.searchQuery !== prev.searchQuery ||
          next.selectedConcept !== prev.selectedConcept ||
          next.selectedPattern !== prev.selectedPattern ||
          next.selectedSubCluster !== prev.selectedSubCluster ||
          next.selectedApproachType !== prev.selectedApproachType ||
          next.selectedDomain !== prev.selectedDomain ||
          next.selectedDataFormat !== prev.selectedDataFormat ||
          next.sortOrder !== prev.sortOrder ||
          next.statusFilter !== prev.statusFilter ||
          next.confidenceFilter !== prev.confidenceFilter ||
          next.selectedDiffs.join('|') !== prev.selectedDiffs.join('|') ||
          next.selectedCompanies.join('|') !== prev.selectedCompanies.join('|');
        if (filterChanged || next.page !== prev.page) {
          bankScrollYRef.current = 0;
          shouldRestoreBankScrollRef.current = false;
        }
        return filterChanged ? { ...next, page: 1 } : next;
      });
    },
    []
  );

  const handleUpdateLeetneetFilters = useCallback(
    (updater: (prev: QuestionBankFilterState) => QuestionBankFilterState) => {
      setLeetneetFilters((prev) => {
        const next = updater(prev);
        const filterChanged =
          next.searchQuery !== prev.searchQuery ||
          next.selectedConcept !== prev.selectedConcept ||
          next.selectedPattern !== prev.selectedPattern ||
          next.selectedSubCluster !== prev.selectedSubCluster ||
          next.selectedApproachType !== prev.selectedApproachType ||
          next.selectedDomain !== prev.selectedDomain ||
          next.selectedDataFormat !== prev.selectedDataFormat ||
          next.sortOrder !== prev.sortOrder ||
          next.statusFilter !== prev.statusFilter ||
          next.confidenceFilter !== prev.confidenceFilter ||
          next.selectedDiffs.join('|') !== prev.selectedDiffs.join('|') ||
          next.selectedCompanies.join('|') !== prev.selectedCompanies.join('|');
        if (filterChanged || next.page !== prev.page) {
          leetneetScrollYRef.current = 0;
          shouldRestoreLeetneetScrollRef.current = false;
        }
        return filterChanged ? { ...next, page: 1 } : next;
      });
    },
    []
  );

  const handleSelectCompanyRole = useCallback(
    (nextRole: CompanyRoleId) => {
      cancelStudyVoice();
      setCompanyRoleId(nextRole);
      setCompanyRoundId('ALL');
      setCompanySectionId('all');
      setCompanyRoleRelatedSubjectId('all');
      setCompanyFilters(createDefaultCompanyWiseFilters());
      companyScrollYRef.current = 0;
      shouldRestoreCompanyScrollRef.current = false;
    },
    [cancelStudyVoice]
  );

  const handleSelectCompanyRound = useCallback(
    (nextRound: string | 'ALL') => {
      cancelStudyVoice();
      setCompanyRoundId(nextRound);
      setCompanySectionId('all');
      setCompanyRoleRelatedSubjectId('all');
      setCompanyFilters((prev) => ({ ...prev, page: 1 }));
      companyScrollYRef.current = 0;
      shouldRestoreCompanyScrollRef.current = false;
    },
    [cancelStudyVoice]
  );

  const handleSelectCompanySection = useCallback(
    (nextSection: CompanySectionId) => {
      cancelStudyVoice();
      setCompanySectionId(nextSection);
      setCompanyRoleRelatedSubjectId('all');
      setCompanyRoundId((prevRound) => {
        if (prevRound === 'ALL' || nextSection === 'all' || nextSection === '100-mcqs') {
          return nextSection === '100-mcqs' ? 'ALL' : prevRound;
        }
        const role = getGoogleRoleSpec(companyRoleId);
        const roundMeta = role.rounds.find((r) => r.id === prevRound);
        if (roundMeta && !roundMeta.sectionsCovered.includes(nextSection)) {
          return 'ALL';
        }
        return prevRound;
      });
      setCompanyFilters((prev) => ({ ...prev, page: 1 }));
      companyScrollYRef.current = 0;
      shouldRestoreCompanyScrollRef.current = false;
    },
    [cancelStudyVoice, companyRoleId]
  );

  const handleSelectCompanyRoleRelatedSubject = useCallback(
    (nextSubjectId: string) => {
      cancelStudyVoice();
      setCompanyRoleRelatedSubjectId(nextSubjectId);
      setCompanyFilters((prev) => ({ ...prev, page: 1 }));
      companyScrollYRef.current = 0;
      shouldRestoreCompanyScrollRef.current = false;
    },
    [cancelStudyVoice]
  );

  const handleUpdateCompanyFilters = useCallback(
    (updater: (prev: CompanyWiseFilterState) => CompanyWiseFilterState) => {
      setCompanyFilters((prev) => {
        const next = updater(prev);
        const filterChanged =
          next.searchQuery !== prev.searchQuery ||
          next.statusFilter !== prev.statusFilter ||
          next.confidenceFilter !== prev.confidenceFilter ||
          next.selectedDiffs.join('|') !== prev.selectedDiffs.join('|');
        if (filterChanged || next.page !== prev.page) {
          companyScrollYRef.current = 0;
          shouldRestoreCompanyScrollRef.current = false;
        }
        return filterChanged ? { ...next, page: 1 } : next;
      });
    },
    []
  );

  const handleRecordSubmission = (
    question: Question,
    passed: boolean,
    meta?: { runtimeMs?: number; language?: string; codeSnapshot?: string; failedHints?: string[] }
  ) => {
    setProgress((prev) =>
      recordQuestionSubmission(prev, question.id, passed, {
        title: question.title,
        trackId: question.trackId,
        concept: question.concept,
        tags: question.tags,
        dsaPattern: question.dsaPattern,
        failedHints: meta?.failedHints,
        runtimeMs: meta?.runtimeMs,
        language: meta?.language,
        codeSnapshot: meta?.codeSnapshot,
      })
    );
    if (passed) {
      setShutdownSprint((prev) => markShutdownSprintQuestionCompleted(prev, question.id));
    }
    setTimedMockSession((prev) => {
      if (!prev || !prev.active || prev.finished || !prev.questionIds.includes(question.id)) {
        return prev;
      }
      const nextSubmitted = prev.submittedIds.includes(question.id)
        ? prev.submittedIds
        : [...prev.submittedIds, question.id];
      const nextPassed =
        passed && !prev.passedIds.includes(question.id)
          ? [...prev.passedIds, question.id]
          : prev.passedIds;
      return {
        ...prev,
        submittedIds: nextSubmitted,
        passedIds: nextPassed,
      };
    });
  };

  const buildCompletedTimedMock = useCallback(
    (session: NonNullable<typeof timedMockSession>) => {
      const elapsedSec = Math.max(0, 45 * 60 - session.remainingSec);
      const missedEdgeCases: Array<{
        questionId: string;
        title: string;
        trackId: TrackId;
        edgeCase: string;
      }> = [];

      session.questionIds.forEach((qid) => {
        const q = ALL_QUESTIONS.find((item) => item.id === qid);
        if (!q) return;
        const anatomy = buildFivePartQuestionAnatomy(q);
        const passed = session.passedIds.includes(qid);
        const submitted = session.submittedIds.includes(qid);
        const cases = anatomy.dataModellingBlueprint.edgeCases;
        if (!passed) {
          cases.slice(0, 2).forEach((edgeCase) => {
            missedEdgeCases.push({
              questionId: q.id,
              title: q.title,
              trackId: q.trackId,
              edgeCase: submitted ? edgeCase : `[Not Submitted] ${edgeCase}`,
            });
          });
        } else if (cases[0]) {
          missedEdgeCases.push({
            questionId: q.id,
            title: q.title,
            trackId: q.trackId,
            edgeCase: `Double-check before interviews: ${cases[0]}`,
          });
        }
      });

      return {
        ...session,
        active: true,
        finished: true,
        scoreSummary: {
          completedCount: session.submittedIds.length,
          passedCount: session.passedIds.length,
          elapsedSec,
          missedEdgeCases,
        },
      };
    },
    []
  );

  useEffect(() => {
    if (!timedMockSession || !timedMockSession.active || timedMockSession.finished) return;
    const timer = window.setInterval(() => {
      setTimedMockSession((prev) => {
        if (!prev || !prev.active || prev.finished) return prev;
        if (prev.remainingSec <= 1) {
          return buildCompletedTimedMock({ ...prev, remainingSec: 0 });
        }
        return { ...prev, remainingSec: prev.remainingSec - 1 };
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [timedMockSession?.active, timedMockSession?.finished, buildCompletedTimedMock]);

  const startFortyFiveMinMock = () => {
    const sqlPool = ALL_QUESTIONS.filter(
      (q) =>
        q.language === 'sql' ||
        q.trackId === 'sql' ||
        q.trackId === 'snowflake' ||
        q.trackId === 'leetcode-sql' ||
        q.trackId === 'neetcode-sql'
    );
    const pyOrModelingPool = ALL_QUESTIONS.filter(
      (q) =>
        q.language === 'python' ||
        q.language === 'pyspark' ||
        q.workspaceType === 'modeling' ||
        q.trackId === 'python' ||
        q.trackId === 'pyspark' ||
        q.trackId === 'modeling'
    );

    const q1 =
      sqlPool[Math.floor(Math.random() * Math.max(1, sqlPool.length))] || activeQuestion;
    const filteredQ2Pool = pyOrModelingPool.filter((q) => q.id !== q1.id);
    const q2 =
      filteredQ2Pool[Math.floor(Math.random() * Math.max(1, filteredQ2Pool.length))] ||
      ALL_QUESTIONS.find((q) => q.id !== q1.id) ||
      q1;

    setTimedMockSession({
      active: true,
      finished: false,
      startedAtMs: Date.now(),
      remainingSec: 45 * 60,
      questionIds: [q1.id, q2.id],
      activeSlotIdx: 0,
      submittedIds: [],
      passedIds: [],
    });
    setQuestionMentorOpen(false);
    openQuestionInWorkspace(q1, { preserveBankScroll: true, preserveTimedMock: true });
  };

  const switchTimedMockSlot = (slotIdx: 0 | 1) => {
    if (!timedMockSession) return;
    const targetId = timedMockSession.questionIds[slotIdx];
    const targetQ = ALL_QUESTIONS.find((q) => q.id === targetId);
    if (!targetQ) return;
    setTimedMockSession((prev) => (prev ? { ...prev, activeSlotIdx: slotIdx } : prev));
    openQuestionInWorkspace(targetQ, { preserveBankScroll: true, preserveTimedMock: true });
  };

  const handleRecordMock = (record: MockAttemptRecord) => {
    setProgress((prev) => recordMockAttempt(prev, record));
  };

  const handlePinNote = (note: StudyNote) => {
    setProgress((prev) => addStudyNote(prev, note));
  };

  const handleDeleteNote = (noteId: string) => {
    setProgress((prev) => deleteStudyNote(prev, noteId));
  };

  const handleAddDiscussion = (questionId: string, text: string) => {
    setProgress((prev) => addDiscussionComment(prev, questionId, text));
  };

  const handleStartSm2Review = (item: Sm2ReviewItem) => {
    if (item.itemType === 'mock') {
      const match = item.itemId.match(/google-mock-(\d+)/);
      const mockNum = match ? Number(match[1]) : 1;
      setCustomMockOverride(null);
      setActiveMockNumber(mockNum);
      navigateTab('assessments');
      return;
    }
    const q = ALL_QUESTIONS.find((x) => x.id === item.itemId);
    if (q) {
      openQuestionInWorkspace(q);
    }
  };

  const handleLaunchWeakSpotMock = (weakTrackIds: TrackId[]) => {
    const customMock = buildWeakSpotCustomMock(weakTrackIds);
    setCustomMockOverride(customMock);
    setActiveMockNumber(null);
    navigateTab('assessments');
  };

  const triggerCopilotPrompt = (prompt: string, conceptOverride?: string) => {
    if (conceptOverride) {
      setActiveConceptDrawer(null);
    }
    setQueuedGlobalAgentPrompt(prompt);
    setGlobalAgentOpen(true);
  };

  const handleScheduleRevisionReminder = (payload: {
    questionId: string;
    title: string;
    trackId: TrackId;
    summary: string;
  }) => {
    const tomorrow = addDaysToIso(getTodayIso(), 1);
    setProgress((prev) => {
      const withSm2: UserProgressState = {
        ...prev,
        sm2Queue: {
          ...(prev.sm2Queue || {}),
          [payload.questionId]: {
            itemId: payload.questionId,
            itemType: 'question',
            title: payload.title,
            trackId: payload.trackId,
            intervalDays: 1,
            nextReviewDate: tomorrow,
            reason: 'AI Mentor revision reminder',
            lastResult: payload.summary.slice(0, 120) || 'Scheduled from AI Mentor',
          },
        },
      };
      return upsertCustomCalendarEvent(withSm2, {
        id: `rev-${payload.questionId}-${tomorrow}`,
        title: `Revise: ${payload.title}`,
        date: tomorrow,
        category: 'reminder',
        completed: false,
        notes: payload.summary,
        linkedTrackId: payload.trackId,
        createdAt: new Date().toISOString(),
      });
    });
  };

  const handleExecuteWorkspaceAgentAction = (action: AgentActionButton) => {
    if (action.type === 'add-calendar' && action.calendarPayload) {
      const payload = action.calendarPayload;
      setProgress((prev) =>
        upsertCustomCalendarEvent(prev, {
          id: `agent-cal-${Date.now()}`,
          title: payload.title,
          date: payload.date,
          category: payload.category,
          completed: false,
          notes: payload.notes,
          linkedTrackId: payload.trackId,
          createdAt: new Date().toISOString(),
        })
      );
      return;
    }
    if (action.type === 'save-kb' && action.kbPayload) {
      const kb = action.kbPayload;
      handlePinNote({
        id: `note-agent-${Date.now()}`,
        title: kb.title,
        concept: kb.concept,
        content: kb.content,
        createdAt: new Date().toISOString(),
      });
      return;
    }
    if (action.type === 'open-study-plan') {
      navigateTab('study-plan');
    } else if (action.type === 'open-calendar') {
      navigateTab('calendar');
    } else if (action.type === 'open-job-tracker') {
      setTrackerInitialSubTab('tracker');
      navigateTab('tracker-notes');
    } else if (action.type === 'open-mocks') {
      setCustomMockOverride(null);
      setActiveMockNumber(null);
      navigateTab('assessments');
    } else if (action.type === 'open-question' && action.questionId) {
      const q = ALL_QUESTIONS.find((item) => item.id === action.questionId);
      if (q) {
        openQuestionInWorkspace(q);
      }
    }
  };

  const handleVoiceAssist = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (voiceActive) {
      cancelStudyVoice();
      return;
    }
    const textToSpeak =
      activeTab === 'workspace'
        ? `${activeQuestion.title}. Concept: ${activeQuestion.concept}. ${activeQuestion.prompt}`
        : (activeTab === 'mcq' || activeTab === 'role-mcqs') && activeMcqQuestion && activeMcqSet
        ? `${activeMcqSet.title}. ${activeMcqQuestion.scenarioPrompt}`
        : `DataForge D E Dashboard. You have solved ${progress.solvedQuestionIds.length} questions on a ${progress.streakDays} day streak.`;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(textToSpeak);
      utter.rate = 1.02;
      utter.onend = () => setVoiceActive(false);
      utter.onerror = () => setVoiceActive(false);
      setVoiceActive(true);
      window.speechSynthesis.speak(utter);
    } catch {
      setVoiceActive(false);
    }
  };

  const allDsaQuestions = useMemo(
    () => [
      ...(progress.generatedDsaQuestions || []),
      ...(QUESTIONS_BY_TRACK.dsa || []),
      ...(QUESTIONS_BY_TRACK.leetneet || []),
    ],
    [progress.generatedDsaQuestions]
  );

  const dsaCoreQuestions = useMemo(
    () => [...(progress.generatedDsaQuestions || []), ...(QUESTIONS_BY_TRACK.dsa || [])],
    [progress.generatedDsaQuestions]
  );

  const activeBankFilteredQuestions = useMemo(() => {
    const base =
      selectedTrackId === 'dsa'
        ? dsaCoreQuestions
        : QUESTIONS_BY_TRACK[selectedTrackId] || [];
    return filterQuestionsForBank(base, selectedTrackId, bankFilters, progress);
  }, [selectedTrackId, dsaCoreQuestions, bankFilters, progress]);

  const activeLeetneetFilteredQuestions = useMemo(() => {
    const base = QUESTIONS_BY_TRACK.leetneet || [];
    return filterQuestionsForBank(base, 'leetneet', leetneetFilters, progress);
  }, [leetneetFilters, progress]);

  const activeCompanyFilteredQuestions = useMemo(
    () =>
      filterCompanyWiseEntries(
        companyRoleId,
        companyRoundId,
        companySectionId,
        companyFilters,
        progress,
        companyRoleRelatedSubjectId
      ).map((e) => e.question),
    [
      companyRoleId,
      companyRoundId,
      companySectionId,
      companyFilters,
      progress,
      companyRoleRelatedSubjectId,
    ]
  );

  const trackQuestions = useMemo(() => {
    if (
      workspaceReturnTab === 'companywise' &&
      activeCompanyFilteredQuestions.some((q) => q.id === activeQuestion.id)
    ) {
      return activeCompanyFilteredQuestions;
    }
    if (
      workspaceReturnTab === 'leetneet' &&
      activeLeetneetFilteredQuestions.some((q) => q.id === activeQuestion.id)
    ) {
      return activeLeetneetFilteredQuestions;
    }
    if (
      activeQuestion.trackId === selectedTrackId &&
      activeBankFilteredQuestions.some((q) => q.id === activeQuestion.id)
    ) {
      return activeBankFilteredQuestions;
    }
    const raw =
      activeQuestion.trackId === 'dsa'
        ? dsaCoreQuestions
        : QUESTIONS_BY_TRACK[activeQuestion.trackId] || ALL_QUESTIONS;
    return filterQuestionsForBank(
      raw,
      activeQuestion.trackId,
      createDefaultBankFilters(),
      progress
    );
  }, [
    workspaceReturnTab,
    activeCompanyFilteredQuestions,
    activeLeetneetFilteredQuestions,
    activeQuestion,
    selectedTrackId,
    activeBankFilteredQuestions,
    dsaCoreQuestions,
    progress,
  ]);

  const activeIndex = trackQuestions.findIndex((q) => q.id === activeQuestion.id);

  const goNeighborQuestion = (delta: number) => {
    const nextIdx = activeIndex + delta;
    if (nextIdx >= 0 && nextIdx < trackQuestions.length) {
      const nextQ = trackQuestions[nextIdx];
      if (workspaceReturnTab === 'companywise') {
        const syncedPage = Math.floor(nextIdx / COMPANY_WISE_PAGE_SIZE) + 1;
        if (syncedPage !== companyFilters.page) {
          setCompanyFilters((prev) => ({ ...prev, page: syncedPage }));
          shouldRestoreCompanyScrollRef.current = false;
        }
      } else if (workspaceReturnTab === 'leetneet') {
        const syncedPage = Math.floor(nextIdx / QUESTION_BANK_PAGE_SIZE) + 1;
        if (syncedPage !== leetneetFilters.page) {
          setLeetneetFilters((prev) => ({ ...prev, page: syncedPage }));
          shouldRestoreLeetneetScrollRef.current = false;
        }
      } else if (nextQ.trackId === selectedTrackId) {
        const syncedPage = Math.floor(nextIdx / QUESTION_BANK_PAGE_SIZE) + 1;
        if (syncedPage !== bankFilters.page) {
          setBankFilters((prev) => ({ ...prev, page: syncedPage }));
          shouldRestoreBankScrollRef.current = false;
        }
      }
      openQuestionInWorkspace(nextQ, {
        preserveBankScroll: true,
        sourceTab: workspaceReturnTab,
      });
    }
  };

  const handleActiveMcqChange = useCallback(
    (q: McqQuestion | null, setMeta: McqSet | null) => {
      setActiveMcqQuestion(q);
      setActiveMcqSet(setMeta);
    },
    []
  );

  const globalShortcutContextRef = useRef<{
    activeTab: AppTab;
    shortcutsModalOpen: boolean;
    showThemeMenu: boolean;
    showThemePopover: boolean;
    showProgressPopover: boolean;
    cheatSheetOpen: boolean;
    activeConceptDrawer: string | null;
    activePatternDrawer: DsaPattern | null;
    globalAgentOpen: boolean;
    questionMentorOpen: boolean;
    searchFocused: boolean;
    isMockLocked: boolean;
    workspaceMode: WorkspaceViewMode;
    activeQuestion: Question;
    workspaceReturnTab: WorkspaceReturnTab;
    activeIndex: number;
    trackQuestionsLength: number;
    goNeighborQuestion: (delta: number) => void;
    openQuestionInWorkspace: typeof openQuestionInWorkspace;
    navigateTab: (tab: AppTab) => void;
    cancelStudyVoice: () => void;
  }>({
    activeTab,
    shortcutsModalOpen,
    showThemeMenu,
    showThemePopover,
    showProgressPopover,
    cheatSheetOpen,
    activeConceptDrawer,
    activePatternDrawer,
    globalAgentOpen,
    questionMentorOpen,
    searchFocused,
    isMockLocked: Boolean(timedMockSession?.active && !timedMockSession.finished),
    workspaceMode,
    activeQuestion,
    workspaceReturnTab,
    activeIndex,
    trackQuestionsLength: trackQuestions.length,
    goNeighborQuestion,
    openQuestionInWorkspace,
    navigateTab,
    cancelStudyVoice,
  });

  globalShortcutContextRef.current = {
    activeTab,
    shortcutsModalOpen,
    showThemeMenu,
    showThemePopover,
    showProgressPopover,
    cheatSheetOpen,
    activeConceptDrawer,
    activePatternDrawer,
    globalAgentOpen,
    questionMentorOpen,
    searchFocused,
    isMockLocked: Boolean(timedMockSession?.active && !timedMockSession.finished),
    workspaceMode,
    activeQuestion,
    workspaceReturnTab,
    activeIndex,
    trackQuestionsLength: trackQuestions.length,
    goNeighborQuestion,
    openQuestionInWorkspace,
    navigateTab,
    cancelStudyVoice,
  };

  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      const ctx = globalShortcutContextRef.current;
      const target = e.target as HTMLElement | null;
      const tagName = target?.tagName || '';
      const isTypingTarget = Boolean(
        target &&
          (tagName === 'INPUT' ||
            tagName === 'TEXTAREA' ||
            tagName === 'SELECT' ||
            target.isContentEditable)
      );
      const isIdeEditor = Boolean(
        target &&
          tagName === 'TEXTAREA' &&
          target.getAttribute('aria-label') === 'Code and SQL Editor'
      );

      if (e.key === 'Escape') {
        if (ctx.shortcutsModalOpen) {
          e.preventDefault();
          setShortcutsModalOpen(false);
          return;
        }
        if (ctx.showThemeMenu) {
          e.preventDefault();
          setShowThemeMenu(false);
          return;
        }
        if (ctx.showThemePopover || ctx.showProgressPopover) {
          e.preventDefault();
          setShowThemePopover(false);
          setShowProgressPopover(false);
          return;
        }
        if (ctx.cheatSheetOpen) {
          e.preventDefault();
          setCheatSheetOpen(false);
          return;
        }
        if (ctx.activeConceptDrawer || ctx.activePatternDrawer) {
          e.preventDefault();
          setActiveConceptDrawer(null);
          setActivePatternDrawer(null);
          return;
        }
        if (ctx.globalAgentOpen) {
          e.preventDefault();
          setGlobalAgentOpen(false);
          return;
        }
        if (ctx.questionMentorOpen) {
          e.preventDefault();
          setQuestionMentorOpen(false);
          return;
        }
        if (ctx.searchFocused || document.activeElement === globalSearchInputRef.current) {
          e.preventDefault();
          setSearchFocused(false);
          globalSearchInputRef.current?.blur();
          return;
        }
        if (ctx.activeTab === 'shortcuts') {
          e.preventDefault();
          ctx.navigateTab(lastNonShortcutsTabRef.current || 'dashboard');
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === 'k' || e.code === 'KeyK')) {
        e.preventDefault();
        globalSearchInputRef.current?.focus();
        setSearchFocused(true);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === 'j' || e.code === 'KeyJ')) {
        e.preventDefault();
        setGlobalAgentOpen((v) => !v);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === 'b' || e.code === 'KeyB')) {
        e.preventDefault();
        setSidebarCollapsed((v) => !v);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === 'm' || e.code === 'KeyM')) {
        if (ctx.activeTab === 'workspace') {
          e.preventDefault();
          setQuestionMentorOpen((prev) => {
            const next = !prev;
            if (next) {
              window.setTimeout(() => {
                questionMentorSectionRef.current?.scrollIntoView({
                  behavior: 'smooth',
                  block: 'nearest',
                });
              }, 80);
            }
            return next;
          });
        }
        return;
      }

      // '?' (Shift+/) outside text inputs opens Keyboard Shortcuts page (or toggles back)
      if (
        !isTypingTarget &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        (e.key === '?' || (e.shiftKey && e.code === 'Slash'))
      ) {
        e.preventDefault();
        if (ctx.shortcutsModalOpen) {
          setShortcutsModalOpen(false);
          ctx.navigateTab('shortcuts');
        } else if (ctx.activeTab === 'shortcuts') {
          ctx.navigateTab(lastNonShortcutsTabRef.current || 'dashboard');
        } else {
          ctx.navigateTab('shortcuts');
        }
        return;
      }

      // Workspace-only Alt shortcuts (guard against hijacking search / AI chat boxes)
      if (ctx.activeTab === 'workspace' && !ctx.isMockLocked && e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        if ((e.code === 'KeyL' || e.key.toLowerCase() === 'l') && (!isTypingTarget || isIdeEditor)) {
          e.preventDefault();
          const nextMode: WorkspaceViewMode =
            ctx.workspaceMode === 'solve'
              ? 'learn'
              : ctx.workspaceMode === 'learn'
              ? 'solution'
              : 'solve';
          if (nextMode !== 'learn') {
            ctx.cancelStudyVoice();
          }
          setWorkspaceMode(nextMode);
          return;
        }

        if (!isTypingTarget && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
          e.preventDefault();
          const arcRes = resolveQuestionProjectArc(ctx.activeQuestion);
          if (e.key === 'ArrowLeft') {
            if (arcRes.activeStepIndex > 0) {
              ctx.openQuestionInWorkspace(arcRes.steps[arcRes.activeStepIndex - 1].question, {
                preserveBankScroll: true,
                sourceTab: ctx.workspaceReturnTab,
              });
            } else if (ctx.activeIndex > 0) {
              ctx.goNeighborQuestion(-1);
            }
          } else {
            if (arcRes.nextStep) {
              ctx.openQuestionInWorkspace(arcRes.nextStep.question, {
                preserveBankScroll: true,
                sourceTab: ctx.workspaceReturnTab,
              });
            } else if (ctx.activeIndex < ctx.trackQuestionsLength - 1) {
              ctx.goNeighborQuestion(1);
            }
          }
        }
      }
    };

    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, []);

  const questionMentorContext: QuestionMentorContext = useMemo(() => {
    const dataset =
      activeQuestion.customDataset ||
      (activeQuestion.datasetId ? DATASETS[activeQuestion.datasetId] : undefined);
    const previews = dataset ? extractDatasetPreviewFromSql(dataset) : [];
    const sampleRowsSummary = previews
      .map((tbl) => {
        const cols = tbl.columns.map((c) => c.name).join(', ');
        const rows = tbl.sampleRows
          .slice(0, 3)
          .map((r) => r.map((v) => (v === null ? 'NULL' : String(v))).join(' | '))
          .join('; ');
        return `${tbl.tableName}(${cols}): ${rows}`;
      })
      .join('\n');

    const studySession = getProblemStudySession(activeQuestion);
    const trackMeta = TRACKS.find((t) => t.id === activeQuestion.trackId);
    const { domain, dataFormat } = resolveQuestionDomainAndFormat(activeQuestion);
    const fivePart = buildFivePartQuestionAnatomy(activeQuestion);
    const arcResolved = resolveQuestionProjectArc(activeQuestion);

    const userDraft =
      activeQuestion.workspaceType === 'ide'
        ? codeBuffer
        : activeQuestion.workspaceType === 'conceptual'
        ? conceptualBuffer
        : activeQuestion.workspaceType === 'architecture'
        ? `Nodes: ${archNodes.map((n) => n.label).join(', ') || 'None'} | Edges: ${archEdges.length}`
        : `Tables: ${schemaTables
            .map((t) => `${t.tableType} ${t.name}(${t.columns.join(', ')})`)
            .join('; ')}`;

    return {
      questionId: activeQuestion.id,
      kind: 'workspace',
      title: activeQuestion.title,
      trackId: activeQuestion.trackId,
      trackLabel: trackMeta?.name || activeQuestion.trackId.toUpperCase(),
      difficulty: activeQuestion.difficulty,
      concept: activeQuestion.concept,
      prompt: activeQuestion.prompt,
      activeWorkspaceTab: workspaceMode,
      domainLabel: domain.label,
      dataFormatLabel: dataFormat.label,
      fivePartSummary: {
        wordByWord: fivePart.wordByWordBreakdown.map(
          (w) => `${w.phrase}: ${w.meaning} (${w.requirement})`
        ),
        grain: fivePart.dataModellingBlueprint.grain,
        syntaxPattern: fivePart.conceptAndSyntaxGuide.syntaxPattern,
        engineerSteps: fivePart.engineerApproach.stepByStepPlan,
      },
      tableSchemas: dataset?.ddl,
      sampleRowsSummary: sampleRowsSummary || undefined,
      userCodeOrQuery: userDraft || undefined,
      executionErrorOrResult: lastIdeExecutionSummary || undefined,
      learnTerms: studySession.guide.glossaryTerms.slice(0, 6).map((t) => ({
        term: t.term,
        what: t.plainMeaning,
        analogy: t.fromScratch,
      })),
      stepByStepSummary: studySession.guide.stepByStep.steps.map(
        (s) => `${s.title}: ${s.detail}`
      ),
      pitfalls: studySession.guide.edgeCases.map((e) => `${e.caseTitle}: ${e.exactRule}`),
      hintText:
        activeQuestion.architectureSpec?.hints?.[0] ||
        activeQuestion.approaches?.[0]?.walkthrough?.[0] ||
        activeQuestion.conceptualSpec?.rubricChecklist?.[0] ||
        studySession.guide.bigPicture.coreMentalModel,
      followUpQuestion: activeQuestion.followUps?.[0]?.question,
      optimalComplexity: activeQuestion.approaches?.[0]?.complexity,
      arcContext: {
        arcTitle: arcResolved.arc.title,
        domainLabel: arcResolved.arc.domain.shortLabel,
        stepNumber: arcResolved.activeStep.stepNumber,
        currentDiscipline: arcResolved.activeStep.discipline,
        nextDiscipline: arcResolved.nextStep?.discipline,
        nextQuestionTitle: arcResolved.nextStep?.question.title,
        bridgeExplanation: arcResolved.bridgeExplanation,
      },
    };
  }, [
    activeQuestion,
    workspaceMode,
    codeBuffer,
    conceptualBuffer,
    archNodes,
    archEdges,
    schemaTables,
    lastIdeExecutionSummary,
  ]);

  const solvedSet = useMemo(() => new Set(progress.solvedQuestionIds), [progress.solvedQuestionIds]);

  const statusSummary = useMemo(() => {
    let needsRevision = 0;
    let mastered = 0;
    const revisitQuestions: Question[] = [];
    for (const q of ALL_QUESTIONS) {
      const st = getResolvedQuestionStatus(progress, q.id);
      if (st === 'Needs Revision') {
        needsRevision += 1;
        if (revisitQuestions.length < 6) revisitQuestions.push(q);
      } else if (st === 'Mastered') {
        mastered += 1;
      }
    }
    return { needsRevision, mastered, revisitQuestions };
  }, [progress]);

  const dueSm2Items = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return Object.values(progress.sm2Queue || {})
      .filter((item) => item.nextReviewDate <= today)
      .sort((a, b) => a.nextReviewDate.localeCompare(b.nextReviewDate));
  }, [progress.sm2Queue]);

  const totalNotificationsCount = dueSm2Items.length + statusSummary.needsRevision;

  const globalSearchResults = useMemo(() => {
    const raw = globalSearchQuery.trim().toLowerCase();
    if (raw.length < 2) return null;
    const isHashMatch = raw.startsWith('#');
    const numQuery = isHashMatch ? raw.slice(1) : raw;

    const matchedQuestions = [...ALL_QUESTIONS, ...GOOGLE_REAL_QUESTIONS]
      .filter((q, idx, arr) => arr.findIndex((x) => x.id === q.id) === idx)
      .filter((q) => {
        if (isHashMatch && q.leetcodeNumber) {
          return String(q.leetcodeNumber) === numQuery;
        }
        return (
          q.title.toLowerCase().includes(raw) ||
          q.concept.toLowerCase().includes(raw) ||
          q.tags.some((t) => t.toLowerCase().includes(raw)) ||
          q.company.toLowerCase().includes(raw) ||
          (q.leetcodeNumber && String(q.leetcodeNumber) === numQuery)
        );
      })
      .slice(0, 6);

    const matchedCompanies = TIER1_COMPANIES.filter(
      (c) =>
        c.name.toLowerCase().includes(raw) ||
        c.coreStack.some((s) => s.toLowerCase().includes(raw))
    ).slice(0, 4);

    const matchedModules = EXPLICIT_TECH_MODULE_SHORTCUTS.filter(
      (m) =>
        m.label.toLowerCase().includes(raw) ||
        m.shortLabel.toLowerCase().includes(raw) ||
        m.description.toLowerCase().includes(raw)
    );

    const matchedStages = GOOGLE_DE_16_STAGES.filter(
      (s) =>
        s.title.toLowerCase().includes(raw) ||
        s.coreConcepts.some((t) => t.toLowerCase().includes(raw))
    ).slice(0, 3);

    return {
      questions: matchedQuestions,
      companies: matchedCompanies,
      modules: matchedModules,
      stages: matchedStages,
    };
  }, [globalSearchQuery]);

  const targetDateIso = progress.targetInterviewDate || getDefaultTargetInterviewDate();
  const sprintDaysLeft = useMemo(() => {
    const todayMs = new Date().setHours(0, 0, 0, 0);
    const targetMs = new Date(`${targetDateIso}T00:00:00`).getTime();
    return Math.max(1, Math.ceil((targetMs - todayMs) / (1000 * 60 * 60 * 24)));
  }, [targetDateIso]);

  const studyHorizon =
    progress.studyPlanHorizon === 60 || progress.studyPlanHorizon === 90
      ? progress.studyPlanHorizon
      : 30;
  const horizonTasksCount = useMemo(
    () => STUDY_PLAN_TASKS.filter((t) => t.horizon === studyHorizon).length,
    [studyHorizon]
  );

  const handleReturnFromWorkspace = () => {
    cancelStudyVoice();
    setTimedMockSession(null);
    setActiveTab(workspaceReturnTab);
  };

  const handleQuickExportJson = () => {
    const json = exportProgressJson(progress);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dataforge-de-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeThemeMeta = useMemo(
    () => THEME_OPTIONS.find((t) => t.id === effectiveTheme) || THEME_OPTIONS[0],
    [effectiveTheme]
  );

  const activeFamilyMeta = useMemo(
    () =>
      COLOR_FAMILIES.find((f) => f.id === activeThemeMeta.familyId) || COLOR_FAMILIES[0],
    [activeThemeMeta.familyId]
  );

  const renderSidebarBody = (collapsed = false) => {
    const interviewRoundsNav = [
      {
        id: 'round-dashboard',
        label: 'Dashboard',
        icon: LayoutDashboard,
        active: activeTab === 'dashboard',
        onClick: () => navigateTab('dashboard'),
      },
      {
        id: 'round-eight',
        label: '8 Interview Rounds',
        icon: Compass,
        active: activeTab === 'career-tracks',
        onClick: () => {
          setCareerSubTab('google-de');
          navigateTab('career-tracks');
        },
      },
      {
        id: 'round-concepts-mcqs',
        label: 'DE Concepts & MCQs',
        icon: Sparkles,
        active: activeTab === 'role-mcqs' || activeTab === 'mcq',
        onClick: () => {
          setRoleMcqInitialMode('de-100');
          navigateTab('role-mcqs');
        },
      },
      {
        id: 'round-company',
        label: 'Company Portals',
        icon: Building2,
        active:
          activeTab === 'companywise' ||
          (activeTab === 'workspace' && workspaceReturnTab === 'companywise'),
        onClick: () => navigateTab('companywise'),
      },
      {
        id: 'round-mocks',
        label: 'Live AI Interview',
        icon: Trophy,
        active: activeTab === 'assessments',
        onClick: () => navigateTab('assessments'),
      },
      {
        id: 'round-calendar',
        label: 'Master Calendar',
        icon: CalendarDays,
        active: activeTab === 'calendar',
        badge: dueSm2Items.length > 0 ? String(dueSm2Items.length) : undefined,
        onClick: () => navigateTab('calendar'),
      },
    ];

    const practiceLabsNav: Array<{
      id: string;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      trackId?: TrackId;
      isQuestLab?: boolean;
      expandable?: boolean;
    }> = [
      {
        id: 'lab-practical',
        label: 'Practical Lab',
        icon: Terminal,
        isQuestLab: true,
      },
      {
        id: 'lab-sql',
        label: 'SQL Arena',
        trackId: 'sql',
        icon: Database,
      },
      {
        id: 'lab-python-dsa',
        label: 'Python & DSA',
        trackId: 'leetneet',
        icon: Code2,
      },
      {
        id: 'lab-pyspark',
        label: 'PySpark & Labs',
        trackId: 'pyspark',
        icon: Cpu,
      },
      {
        id: 'lab-modeling',
        label: 'Data Modeling',
        trackId: 'modeling',
        icon: Boxes,
      },
      {
        id: 'lab-sysdesign',
        label: 'System Design',
        trackId: 'sysdesign',
        icon: Layers,
      },
      {
        id: 'lab-incidents',
        label: 'Incident Labs',
        trackId: 'dataops',
        icon: Cloud,
        expandable: true,
      },
    ];

    const studyPlansNav = [
      {
        id: 'plan-shutdown-sprint',
        label: 'Shutdown Sprint (Dec 19–Jan 1)',
        icon: Flame,
        active: activeTab === 'shutdown-sprint',
        onClick: () => navigateTab('shutdown-sprint'),
      },
      {
        id: 'plan-30-60-90',
        label: 'Study Plan (30 / 60 / 90d)',
        icon: CalendarClock,
        active: activeTab === 'study-plan',
        onClick: () => navigateTab('study-plan'),
      },
    ];

    const careerToolsNav = [
      {
        id: 'tool-vault',
        label: 'Mistake Vault',
        icon: ShieldAlert,
        active: activeTab === 'assessments',
        onClick: () => navigateTab('assessments'),
      },
      {
        id: 'tool-jobs',
        label: 'Job Radar',
        icon: Briefcase,
        active: activeTab === 'tracker-notes',
        onClick: () => {
          setTrackerInitialSubTab('tracker');
          navigateTab('tracker-notes');
        },
      },
      {
        id: 'tool-agent',
        label: 'Workspace AI Agent',
        icon: Bot,
        active: activeTab === 'ai-agent',
        onClick: () => navigateTab('ai-agent'),
      },
      {
        id: 'tool-shortcuts',
        label: 'Keyboard Shortcuts',
        icon: Keyboard,
        active: activeTab === 'shortcuts',
        onClick: () => navigateTab('shortcuts'),
      },
    ];

    if (collapsed) {
      return (
        <div className="flex flex-col h-full justify-between items-center gap-3">
          <div className="space-y-3 flex flex-col items-center w-full">
            <button
              type="button"
              onClick={() => navigateTab('dashboard')}
              title="DataForge DE — Data Engineer 360"
              className="w-[38px] h-[38px] rounded-[12px] bg-card border border-[var(--rim-highlight)] flex items-center justify-center font-display font-extrabold text-sm overflow-hidden cursor-pointer"
              style={{ boxShadow: 'var(--clay-shadow-pill)' }}
            >
              {!avatarImgFailed ? (
                <img
                  src={avatarUrl}
                  alt="DataForge DE Mascot"
                  onError={() => setAvatarImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-accent">DF</span>
              )}
            </button>

            <div className="w-full space-y-1.5 flex flex-col items-center pt-1 border-t border-subtle/70">
              {interviewRoundsNav.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onClick}
                    title={item.label}
                    aria-label={item.label}
                    className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
                      item.active
                        ? 'clay-nav-active text-accent'
                        : 'text-muted hover:text-primary hover:bg-elevated/50'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                );
              })}
              {studyPlansNav.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onClick}
                    title={item.label}
                    aria-label={item.label}
                    className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
                      item.active
                        ? 'clay-nav-active text-accent'
                        : 'text-muted hover:text-primary hover:bg-elevated/50'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                );
              })}
            </div>

            <div className="w-full space-y-1.5 flex flex-col items-center pt-1 border-t border-subtle/70">
              {practiceLabsNav.map((lab) => {
                const Icon = lab.icon;
                const isSelected = lab.isQuestLab
                  ? activeTab === 'quests'
                  : (lab.trackId === 'leetneet' && activeTab === 'leetneet') ||
                    (activeTab === 'bank' && selectedTrackId === lab.trackId);
                return (
                  <button
                    key={lab.id}
                    type="button"
                    onClick={() => {
                      if (lab.isQuestLab) {
                        navigateTab('quests');
                      } else if (lab.trackId) {
                        handleSelectTrack(lab.trackId);
                      }
                    }}
                    title={lab.label}
                    aria-label={lab.label}
                    className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
                      isSelected
                        ? 'clay-nav-active text-accent'
                        : 'text-muted hover:text-primary hover:bg-elevated/50'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="w-full space-y-2 flex flex-col items-center pt-2 border-t border-subtle/70">
            <button
              type="button"
              onClick={() => navigateTab('shortcuts')}
              title="Keyboard Shortcuts (?)"
              aria-label="Open Keyboard Shortcuts"
              className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
                activeTab === 'shortcuts'
                  ? 'clay-nav-active text-accent'
                  : 'clay-pill text-primary hover:text-accent'
              }`}
            >
              <Keyboard className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={toggleColorMode}
              title={`Toggle ${activeFamilyMeta.name} Light/Dark`}
              aria-label={`Toggle ${activeFamilyMeta.name} Light or Dark mode`}
              className="w-10 h-10 rounded-xl clay-pill flex items-center justify-center text-primary cursor-pointer"
            >
              {activeThemeMeta.isDark ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-accent" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              title="Expand Menu"
              aria-label="Expand sidebar menu"
              className="w-10 h-10 rounded-xl clay-pill flex items-center justify-center text-primary hover:text-accent cursor-pointer"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="flex flex-col h-full justify-between gap-3">
        <div className="space-y-3.5">
          {/* Brand Header: 38px Rounded Square Badge + Title + Tracked Subtitle */}
          <button
            type="button"
            onClick={() => navigateTab('dashboard')}
            className="w-full flex items-center gap-2.5 text-left px-1 pt-0.5 cursor-pointer"
          >
            <div
              className="w-[38px] h-[38px] rounded-[12px] bg-card border border-[var(--rim-highlight)] flex items-center justify-center shrink-0 overflow-hidden"
              style={{ boxShadow: 'var(--clay-shadow-pill)' }}
            >
              {!avatarImgFailed ? (
                <img
                  src={avatarUrl}
                  alt="DataForge DE Husky Mascot"
                  onError={() => setAvatarImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Database className="w-4 h-4 text-accent" />
              )}
            </div>
            <div className="min-w-0">
              <div className="font-display text-sm font-extrabold text-primary leading-tight truncate">
                DataForge DE
              </div>
              <div className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-muted truncate">
                DATA ENGINEER 360
              </div>
            </div>
          </button>

          {/* Group 1: INTERVIEW ROUNDS */}
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setNavGroups((g) => ({ ...g, rounds: !g.rounds }))}
              className="w-full px-2 py-1 flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-muted hover:text-primary cursor-pointer"
            >
              <span>INTERVIEW ROUNDS</span>
              {navGroups.rounds ? (
                <ChevronDown className="w-3 h-3" />
              ) : (
                <ChevronRight className="w-3 h-3" />
              )}
            </button>
            {navGroups.rounds && (
              <nav aria-label="Interview Rounds" className="space-y-0.5">
                {interviewRoundsNav.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={item.onClick}
                      className={`w-full min-w-0 px-2.5 py-1.5 text-left text-[12px] flex items-center justify-between gap-2 transition-all cursor-pointer ${
                        item.active
                          ? 'clay-nav-active font-bold text-primary border border-accent/35'
                          : 'rounded-xl border border-transparent text-muted hover:bg-elevated/55 hover:text-primary font-semibold'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Icon
                          className={`w-3.5 h-3.5 shrink-0 ${
                            item.active ? 'text-accent' : 'text-muted'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.badge && (
                        <span className="px-1.5 py-0.5 rounded-full bg-accent text-accent-contrast text-[9.5px] font-mono font-bold tabular-nums shrink-0">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            )}
          </div>

          {/* Group 1.5: STUDY PLANS */}
          <div className="space-y-1 pt-1.5 border-t border-subtle/60">
            <button
              type="button"
              onClick={() => setNavGroups((g) => ({ ...g, plans: !g.plans }))}
              className="w-full px-2 py-1 flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-muted hover:text-primary cursor-pointer"
            >
              <span>STUDY PLANS</span>
              {navGroups.plans ? (
                <ChevronDown className="w-3 h-3" />
              ) : (
                <ChevronRight className="w-3 h-3" />
              )}
            </button>
            {navGroups.plans && (
              <nav aria-label="Study Plans" className="space-y-0.5">
                {studyPlansNav.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={item.onClick}
                      className={`w-full min-w-0 px-2.5 py-1.5 text-left text-[12px] flex items-center gap-2 transition-all cursor-pointer ${
                        item.active
                          ? 'clay-nav-active font-bold text-primary border border-accent/35'
                          : 'rounded-xl border border-transparent text-muted hover:bg-elevated/55 hover:text-primary font-semibold'
                      }`}
                    >
                      <Icon
                        className={`w-3.5 h-3.5 shrink-0 ${
                          item.active ? 'text-accent' : 'text-muted'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            )}
          </div>

          {/* Group 2: PRACTICE LABS */}
          <div className="space-y-1 pt-1.5 border-t border-subtle/60">
            <button
              type="button"
              onClick={() => setNavGroups((g) => ({ ...g, labs: !g.labs }))}
              className="w-full px-2 py-1 flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-muted hover:text-primary cursor-pointer"
            >
              <span>PRACTICE LABS</span>
              {navGroups.labs ? (
                <ChevronDown className="w-3 h-3" />
              ) : (
                <ChevronRight className="w-3 h-3" />
              )}
            </button>
            {navGroups.labs && (
              <div className="space-y-0.5">
                {practiceLabsNav.map((lab) => {
                  const Icon = lab.icon;
                  const isCloudGroup = Boolean(lab.expandable);
                  const isCloudSubActive =
                    isCloudGroup &&
                    activeTab === 'bank' &&
                    MORE_TOPIC_ITEMS.some((m) => m.trackId === selectedTrackId);
                  const isSelected = lab.isQuestLab
                    ? activeTab === 'quests'
                    : (lab.trackId === 'leetneet' &&
                        (activeTab === 'leetneet' ||
                          (activeTab === 'workspace' && workspaceReturnTab === 'leetneet'))) ||
                      (activeTab === 'bank' && selectedTrackId === lab.trackId) ||
                      (activeTab === 'workspace' &&
                        workspaceReturnTab === 'bank' &&
                        activeQuestion.trackId === lab.trackId) ||
                      isCloudSubActive;

                  return (
                    <div key={lab.id}>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (lab.isQuestLab) {
                              navigateTab('quests');
                            } else if (lab.trackId) {
                              handleSelectTrack(lab.trackId);
                            }
                          }}
                          className={`flex-1 min-w-0 px-2.5 py-1.5 text-left text-[12px] flex items-center gap-2 transition-all cursor-pointer ${
                            isSelected
                              ? 'clay-nav-active font-bold text-primary border border-accent/35'
                              : 'rounded-xl border border-transparent text-muted hover:bg-elevated/55 hover:text-primary font-semibold'
                          }`}
                        >
                          <Icon
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isSelected ? 'text-accent' : 'text-muted'
                            }`}
                          />
                          <span className="truncate">{lab.label}</span>
                        </button>
                        {isCloudGroup && (
                          <button
                            type="button"
                            onClick={() => setShowMoreTopics((v) => !v)}
                            aria-label="Toggle Snowflake, Databricks, Cloud, GenAI and extra labs"
                            className="p-1 rounded-lg text-muted hover:text-primary hover:bg-elevated/60 cursor-pointer shrink-0"
                          >
                            {showMoreTopics ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>

                      {isCloudGroup && showMoreTopics && (
                        <div className="mt-1 ml-3 pl-2 border-l border-subtle space-y-0.5">
                          {[
                            { trackId: 'python' as TrackId, label: 'Python Pipelines (200+)' },
                            { trackId: 'cloud' as TrackId, label: 'Cloud Architecture' },
                            { trackId: 'snowflake' as TrackId, label: 'Snowflake Warehouse' },
                            { trackId: 'databricks' as TrackId, label: 'Databricks Lakehouse' },
                            { trackId: 'concepts' as TrackId, label: 'DE Core Concepts' },
                            { trackId: 'genai' as TrackId, label: 'GenAI, RAG & Vertex AI' },
                            { trackId: 'geospatial' as TrackId, label: 'Geospatial & H3/S2' },
                            { trackId: 'behavioral' as TrackId, label: 'Behavioral & CARL' },
                          ].map((sub) => {
                            const subActive =
                              activeTab === 'bank' && selectedTrackId === sub.trackId;
                            return (
                              <button
                                key={sub.trackId}
                                type="button"
                                onClick={() => handleSelectTrack(sub.trackId)}
                                className={`w-full px-2 py-1 rounded-lg text-left text-[11px] truncate cursor-pointer ${
                                  subActive
                                    ? 'bg-elevated text-accent font-bold'
                                    : 'text-muted hover:text-primary hover:bg-elevated/40'
                                }`}
                              >
                                {sub.label}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Group 3: CAREER */}
          <div className="space-y-1 pt-1.5 border-t border-subtle/60">
            <button
              type="button"
              onClick={() => setNavGroups((g) => ({ ...g, tools: !g.tools }))}
              className="w-full px-2 py-1 flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-muted hover:text-primary cursor-pointer"
            >
              <span>CAREER</span>
              {navGroups.tools ? (
                <ChevronDown className="w-3 h-3" />
              ) : (
                <ChevronRight className="w-3 h-3" />
              )}
            </button>
            {navGroups.tools && (
              <div className="space-y-0.5">
                {careerToolsNav.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={item.onClick}
                      className={`w-full px-2.5 py-1.5 text-left text-[12px] flex items-center gap-2 transition-all cursor-pointer ${
                        item.active
                          ? 'clay-nav-active font-bold text-primary border border-accent/35'
                          : 'rounded-xl border border-transparent text-muted hover:bg-elevated/55 hover:text-primary font-semibold'
                      }`}
                    >
                      <Icon
                        className={`w-3.5 h-3.5 shrink-0 ${
                          item.active ? 'text-accent' : 'text-muted'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Sidebar Footer Controls: Orthogonal Color Family + Light/Dark + Free Roam + Collapse Menu */}
        <div className="pt-2.5 border-t border-subtle/60 space-y-2">
          <div className="clay-inset px-2.5 py-2 space-y-1.5">
            <div className="flex items-center justify-between gap-1.5">
              <select
                aria-label="Select Color Family"
                value={selectedColorFamily}
                onChange={(e) => {
                  handleSelectColorFamily(e.target.value as ColorFamilyId);
                }}
                className="flex-1 min-w-0 bg-transparent text-[11px] font-bold text-primary focus:outline-none cursor-pointer truncate"
              >
                {COLOR_FAMILIES.map((fam) => (
                  <option key={fam.id} value={fam.id}>
                    {fam.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={toggleColorMode}
                title={
                  activeThemeMeta.isDark
                    ? `Switch ${activeFamilyMeta.name} to Light Mode`
                    : `Switch ${activeFamilyMeta.name} to Dark Mode`
                }
                className="px-2 py-0.5 rounded-full bg-card border border-subtle text-[10px] font-bold text-primary hover:border-accent flex items-center gap-1 cursor-pointer shrink-0"
              >
                {activeThemeMeta.isDark ? (
                  <>
                    <Moon className="w-3 h-3 text-accent" />
                    <span>Dark</span>
                  </>
                ) : (
                  <>
                    <Sun className="w-3 h-3 text-amber-500" />
                    <span>Light</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Free Roam Toggle Row */}
          <button
            type="button"
            onClick={() => {
              setFreeRoamMode((v) => !v);
              setStudyFocusMode((v) => !v);
            }}
            aria-pressed={freeRoamMode}
            className="w-full clay-inset px-2.5 py-2 flex items-center justify-between gap-2 text-[11px] font-bold text-primary cursor-pointer"
          >
            <span className="flex items-center gap-1.5 truncate">
              <Focus className="w-3.5 h-3.5 text-accent shrink-0" />
              <span>Free Roam</span>
            </span>
            <span
              className={`w-8 h-4 rounded-full p-0.5 transition-colors flex items-center ${
                freeRoamMode ? 'bg-accent justify-end' : 'bg-card border border-subtle justify-start'
              }`}
            >
              <span className="w-3 h-3 rounded-full bg-white shadow-xs" />
            </span>
          </button>

          {/* Collapse Menu Pill */}
          <button
            type="button"
            onClick={() => setSidebarCollapsed(true)}
            className="hidden min-[761px]:flex clay-pill w-full py-2 px-3 text-[11.5px] font-bold text-primary items-center justify-center gap-1.5 cursor-pointer"
          >
            <PanelLeftClose className="w-3.5 h-3.5 text-accent" />
            <span>Collapse Menu</span>
          </button>
        </div>
      </div>
    );
  };

  const isWorkspaceOpen = activeTab === 'workspace';
  const isIdeSolveOpen =
    isWorkspaceOpen &&
    workspaceMode === 'solve' &&
    activeQuestion.workspaceType === 'ide';

  return (
    <div
      className={`app-viewport text-primary transition-colors duration-200 ${
        isWorkspaceOpen ? 'workspace-fullscreen' : ''
      } ${isIdeSolveOpen ? 'workspace-locked' : ''}`}
    >
      <CanvasBackdropLayer
        backdrop={canvasBackdrop}
        themeId={effectiveTheme}
        isDark={activeThemeMeta.isDark}
      />
      {(showProgressPopover || showThemePopover) && (
        <div
          aria-hidden="true"
          onClick={() => {
            setShowProgressPopover(false);
            setShowThemePopover(false);
          }}
          className="fixed inset-0 z-20"
        />
      )}

      {/* Slide-Out Sidebar Drawer (Mobile + Workspace Focus Mode Toggle) */}
      <AnimatePresence>
        {mobileSidebarOpen && (
          <div
            className={`fixed inset-0 z-50 flex ${
              isWorkspaceOpen ? '' : 'min-[761px]:hidden'
            }`}
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileSidebarOpen(false)}
              className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: -300 }}
              animate={{ x: 0 }}
              exit={{ x: -300 }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              className="relative z-10 w-[256px] max-w-[85vw] h-full p-3.5 clay-sidebar rounded-none rounded-r-[28px] overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="font-display font-extrabold text-sm text-primary">
                  DataForge DE
                </span>
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(false)}
                  aria-label="Close navigation menu"
                  className="clay-pill p-1.5 text-muted hover:text-primary"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {renderSidebarBody(false)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <div
        className={`app-shell ${sidebarCollapsed ? 'sidebar-collapsed' : ''} ${
          isWorkspaceOpen ? 'workspace-fullscreen' : ''
        } ${isIdeSolveOpen ? 'workspace-locked' : ''}`}
      >
        {/* Desktop Persistent Collapsible Left Sidebar (hidden during full-screen workspace) */}
        {!isWorkspaceOpen && (
          <aside
            className={`app-aside-desktop clay-sidebar flex flex-col ${
              sidebarCollapsed ? 'p-2.5' : 'p-3.5'
            }`}
          >
            {renderSidebarBody(sidebarCollapsed)}
          </aside>
        )}

        {/* Right Main Column */}
        <div
          className={`app-main ${
            isWorkspaceOpen ? 'workspace-fullscreen' : ''
          } ${isIdeSolveOpen ? 'workspace-locked' : ''}`}
        >
          {/* Global Top Header Bar (hidden during full-screen workspace) */}
          {!isWorkspaceOpen && (
          <header
            className={`relative px-0.5 py-0.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-3 z-30 ${
              isIdeSolveOpen ? 'shrink-0' : ''
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0 shrink-0">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Open navigation menu"
                className="min-[761px]:hidden clay-icon-btn shrink-0 cursor-pointer"
              >
                <Menu className="w-4 h-4" />
              </button>
              <h1 className="font-display text-xl sm:text-[22px] font-extrabold text-primary tracking-tight truncate max-w-[280px] sm:max-w-[360px]">
                {ROUTE_TITLES[activeTab]}
              </h1>
            </div>

            {/* Center Wide Rounded Search Pill */}
            <div className="relative flex-1 max-w-[400px] min-w-[170px] mx-auto">
              <div className="clay-search-pill flex items-center gap-2 px-3.5 py-2">
                <Search className="w-3.5 h-3.5 text-muted shrink-0" />
                <input
                  ref={globalSearchInputRef}
                  type="text"
                  value={globalSearchQuery}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
                  onChange={(e) => setGlobalSearchQuery(e.target.value)}
                  placeholder="Search questions, Vault, MCQs..."
                  className="w-full bg-transparent text-xs text-primary placeholder:text-muted focus:outline-none"
                />
                {globalSearchQuery ? (
                  <button
                    type="button"
                    onClick={() => setGlobalSearchQuery('')}
                    aria-label="Clear search"
                    className="text-muted hover:text-primary cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <span className="px-1.5 py-0.5 rounded-md bg-secondary border border-subtle font-mono text-[10px] font-bold text-muted shrink-0">
                    ⌘K
                  </span>
                )}
              </div>

              {searchFocused && globalSearchResults && (
                <div className="absolute left-0 right-0 mt-2 clay-card p-3 z-50 max-h-[70vh] overflow-y-auto space-y-3 text-xs">
                  {globalSearchResults.questions.length === 0 &&
                  globalSearchResults.companies.length === 0 &&
                  globalSearchResults.modules.length === 0 &&
                  globalSearchResults.stages.length === 0 ? (
                    <div className="py-3 text-center text-muted">
                      No matching questions, companies, or modules found.
                    </div>
                  ) : (
                    <>
                      {globalSearchResults.questions.length > 0 && (
                        <div className="space-y-1">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-muted px-1">
                            Practice Questions
                          </div>
                          {globalSearchResults.questions.map((q) => (
                            <button
                              key={q.id}
                              type="button"
                              onMouseDown={() => {
                                setGlobalSearchQuery('');
                                openQuestionInWorkspace(q);
                              }}
                              className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-secondary flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <span className="font-semibold text-primary truncate">
                                {q.leetcodeNumber ? `#${q.leetcodeNumber} · ` : ''}
                                {q.title}
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-secondary border border-subtle text-[10px] font-bold text-accent shrink-0">
                                {q.trackId.toUpperCase()}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}

                      {globalSearchResults.companies.length > 0 && (
                        <div className="space-y-1">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-muted px-1">
                            Companies
                          </div>
                          {globalSearchResults.companies.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onMouseDown={() => {
                                setGlobalSearchQuery('');
                                if (c.id === 'google') {
                                  navigateTab('companywise');
                                } else {
                                  setCareerSubTab('tier1');
                                  navigateTab('career-tracks');
                                }
                              }}
                              className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-secondary flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <span className="font-semibold text-primary">{c.name}</span>
                              <span className="text-[10px] font-bold text-accent">
                                {c.tierLabel}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}

                      {globalSearchResults.modules.length > 0 && (
                        <div className="space-y-1">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-muted px-1">
                            Technical Modules
                          </div>
                          {globalSearchResults.modules.map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onMouseDown={() => {
                                setGlobalSearchQuery('');
                                handleSelectTrack(m.trackId);
                                handleUpdateBankFilters((prev) => ({
                                  ...prev,
                                  searchQuery: m.searchHint || '',
                                }));
                              }}
                              className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-secondary flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <span className="font-semibold text-primary">{m.label}</span>
                              <span className="text-[10px] text-muted truncate max-w-[180px]">
                                {m.shortLabel}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}

                      {globalSearchResults.stages.length > 0 && (
                        <div className="space-y-1">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-muted px-1">
                            Google DE 16-Stage Roadmap
                          </div>
                          {globalSearchResults.stages.map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              onMouseDown={() => {
                                setGlobalSearchQuery('');
                                setCareerSubTab('google-de');
                                navigateTab('career-tracks');
                              }}
                              className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-secondary flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <span className="font-semibold text-primary">
                                Stage {s.stageNumber}: {s.title}
                              </span>
                              <span className="text-[10px] text-accent font-bold shrink-0">
                                {s.phase}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Right Action Pills: ? Shortcuts, DE Cheat Sheet, Theme Switcher, Local Backup */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setShortcutsModalOpen((v) => !v);
                  setShowThemePopover(false);
                  setShowProgressPopover(false);
                }}
                title="Keyboard Shortcuts (?)"
                aria-label="Open Keyboard Shortcuts"
                aria-expanded={shortcutsModalOpen}
                className={`clay-icon-btn w-[38px] h-[38px] font-mono text-sm font-extrabold shrink-0 cursor-pointer ${
                  shortcutsModalOpen || activeTab === 'shortcuts'
                    ? 'border-accent text-accent'
                    : 'text-primary'
                }`}
              >
                ?
              </button>

              <button
                type="button"
                onClick={() => {
                  setCheatSheetOpen(true);
                  setShowThemePopover(false);
                  setShowProgressPopover(false);
                }}
                className="clay-pill h-[38px] px-3 text-xs font-bold text-primary inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-accent shrink-0" />
                <span>DE Cheat Sheet</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  navigateTab('qa-bank');
                  setShowThemePopover(false);
                  setShowProgressPopover(false);
                }}
                title="DE Interview Q&A Bank"
                className={`clay-pill h-[38px] px-3 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'qa-bank' ? 'btn-submit-primary' : 'text-primary'
                }`}
              >
                <MessageSquareText
                  className={`w-3.5 h-3.5 shrink-0 ${
                    activeTab === 'qa-bank' ? '' : 'text-accent'
                  }`}
                />
                <span>Q&amp;A</span>
              </button>

              <ThemeSwitcherPopover
                isOpen={showThemePopover}
                onToggle={() => {
                  setShowThemePopover((v) => !v);
                  setShowProgressPopover(false);
                }}
                onClose={() => setShowThemePopover(false)}
                selectedColorFamily={selectedColorFamily}
                colorMode={colorMode}
                previewTheme={previewTheme}
                canvasBackdrop={canvasBackdrop}
                onSelectColorFamily={handleSelectColorFamily}
                onSetColorMode={handleSetColorMode}
                onToggleColorMode={toggleColorMode}
                onSelectCanvasBackdrop={handleSelectCanvasBackdrop}
                onOpenStudio={openAppearanceStudio}
              />

              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowProgressPopover((v) => !v);
                    setShowThemePopover(false);
                  }}
                  aria-label="Local Backup & Profile"
                  aria-expanded={showProgressPopover}
                  className="clay-pill h-[38px] pl-2 pr-3 text-xs font-bold text-primary inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span className="w-[22px] h-[22px] rounded-full overflow-hidden border border-subtle bg-secondary flex items-center justify-center shrink-0">
                    {!avatarImgFailed ? (
                      <img
                        src={avatarUrl}
                        alt="Divya profile"
                        onError={() => setAvatarImgFailed(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <HardDrive className="w-3 h-3 text-accent" />
                    )}
                  </span>
                  <span className="hidden sm:inline">Local Backup</span>
                  {dueSm2Items.length > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-accent text-accent-contrast text-[9.5px] font-mono font-bold leading-none tabular-nums">
                      {dueSm2Items.length}
                    </span>
                  )}
                </button>

                {showProgressPopover && (
                  <div className="absolute right-0 mt-2.5 w-80 max-h-[82vh] overflow-y-auto clay-card z-40 p-4 space-y-3 text-xs">
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-subtle">
                      <div>
                        <div className="font-display font-extrabold text-sm text-primary">
                          Divya · Local Backup &amp; Profile
                        </div>
                        <div className="text-[10.5px] text-muted tabular-nums">
                          {progress.streakDays}d streak · {activeThemeMeta.name}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={toggleColorMode}
                        className="clay-pill px-2.5 py-1 text-[10.5px] font-bold text-primary inline-flex items-center gap-1 cursor-pointer"
                      >
                        {activeThemeMeta.isDark ? (
                          <>
                            <Sun className="w-3 h-3 text-amber-400" />
                            <span>Light</span>
                          </>
                        ) : (
                          <>
                            <Moon className="w-3 h-3 text-accent" />
                            <span>Dark</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pb-3 border-b border-subtle text-center tabular-nums">
                      <div className="clay-inset p-2">
                        <div className="font-mono font-extrabold text-sm text-emerald-700 dark:text-emerald-400">
                          {progress.solvedQuestionIds.length}
                        </div>
                        <div className="text-[10px] font-semibold text-muted mt-0.5">Solved</div>
                      </div>
                      <div className="clay-inset p-2">
                        <div className="font-mono font-extrabold text-sm text-accent">
                          {statusSummary.needsRevision}
                        </div>
                        <div className="text-[10px] font-semibold text-muted mt-0.5">Revisit</div>
                      </div>
                      <div className="clay-inset p-2">
                        <div className="font-mono font-extrabold text-sm text-sky-700 dark:text-sky-400">
                          {statusSummary.mastered}
                        </div>
                        <div className="text-[10px] font-semibold text-muted mt-0.5">Mastered</div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="px-1 text-[10px] font-bold uppercase tracking-wider text-muted">
                        Quick Actions
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => navigateTab('quests')}
                          className="clay-inset text-left px-2.5 py-2 hover:border-accent/60 text-primary font-semibold cursor-pointer"
                        >
                          Quest Roadmap
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowProgressPopover(false);
                            setGlobalAgentOpen(true);
                          }}
                          className="clay-inset text-left px-2.5 py-2 hover:border-accent/60 text-primary font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Bot className="w-3 h-3 text-accent" />
                          <span>Workspace Agent</span>
                        </button>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-subtle space-y-2">
                      <div className="px-1 text-[10px] font-bold uppercase tracking-wider text-muted">
                        Quick Themes &amp; Fonts
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 px-0.5">
                        {FEATURED_CLAY_THEME_IDS.map((tid) => {
                          const meta = THEME_OPTIONS.find((t) => t.id === tid);
                          if (!meta) return null;
                          const isSelected = effectiveTheme === tid;
                          return (
                            <button
                              key={tid}
                              type="button"
                              title={meta.name}
                              aria-label={`Select theme ${meta.name}`}
                              onClick={() => {
                                setPreviewTheme(null);
                                setTheme(tid);
                              }}
                              className={`w-5 h-5 rounded-full border transition-transform cursor-pointer ${
                                isSelected
                                  ? 'scale-115 ring-2 ring-accent border-white'
                                  : 'border-black/15 hover:scale-110'
                              }`}
                              style={{
                                backgroundColor: meta.accent,
                              }}
                            />
                          );
                        })}
                      </div>
                      <button
                        type="button"
                        onClick={() => openAppearanceStudio('themes')}
                        className="w-full clay-inset text-left px-2.5 py-2 hover:border-accent/60 flex items-center justify-between gap-2 text-primary font-semibold cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <Palette className="w-3.5 h-3.5 text-accent" />
                          <span>Theme Studio</span>
                        </span>
                        <span className="text-[10px] text-muted">{THEME_OPTIONS.length} Themes</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openAppearanceStudio('fonts')}
                        className="w-full clay-inset text-left px-2.5 py-2 hover:border-accent/60 flex items-center justify-between gap-2 text-primary font-semibold cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <Type className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                          <span>Font ({activeFontMeta.label})</span>
                        </span>
                        <span className="text-[10px] text-muted">{FONT_PRESETS.length} Fonts</span>
                      </button>
                    </div>

                    <div className="pt-2 border-t border-subtle space-y-2">
                      <div className="px-1 text-[10px] font-bold uppercase tracking-wider text-muted">
                        Client-Side Local Backup
                      </div>
                      <div className="clay-inset p-2.5 text-[11px] text-muted space-y-2">
                        <div className="flex items-center gap-1.5 text-primary font-semibold">
                          <HardDrive className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                          <span>100% browser localStorage</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleQuickExportJson}
                            className="clay-btn-coral px-2.5 py-1 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Download className="w-3 h-3" />
                            <span>Export JSON</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openAppearanceStudio('backup')}
                            className="clay-pill px-2.5 py-1 text-[10px] font-bold text-primary cursor-pointer"
                          >
                            Import / Reset
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </header>
          )}

          {/* Main Content Container */}
          <main
            className={`relative z-[1] flex-1 w-full ${
              isIdeSolveOpen
                ? 'min-h-0 flex flex-col overflow-y-auto lg:overflow-hidden pb-0'
                : isWorkspaceOpen
                ? 'pb-12'
                : 'pb-24'
            }`}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className={
                  isIdeSolveOpen
                    ? 'flex-1 min-h-0 flex flex-col'
                    : undefined
                }
              >
                {activeTab === 'dashboard' && (
                  <DashboardView
                    progress={progress}
                    activeTrackId={selectedTrackId}
                    activeBankPage={bankFilters.page}
                    onSelectTrack={handleSelectTrack}
                    onSelectStudyHorizon={(h) =>
                      setProgress((prev) => setStudyPlanHorizon(prev, h))
                    }
                    onOpenStudyPlan={() => navigateTab('study-plan')}
                    onOpenCalendar={() => navigateTab('calendar')}
                    onOpenCompanyWiseRole={(roleId, sectionId) => {
                      handleSelectCompanyRole(roleId);
                      if (sectionId) {
                        setCompanySectionId(sectionId);
                      }
                      navigateTab('companywise');
                    }}
                    onOpenRoleMcqs={(roleId) => {
                      setRoleMcqInitialMode(
                        roleId === 'cloud-engineer-data-ai' ? 'ce-100' : 'de-100'
                      );
                      navigateTab('role-mcqs');
                    }}
                    onOpenCareerTracks={(subTab) => {
                      setCareerSubTab(subTab || 'tier1');
                      navigateTab('career-tracks');
                    }}
                    onOpenQuestion={(q, sourceTab, mode) =>
                      openQuestionInWorkspace(q, {
                        sourceTab: sourceTab || 'dashboard',
                        initialMode: mode,
                      })
                    }
                    onOpenAssessments={() => {
                      setCustomMockOverride(null);
                      setActiveMockNumber(null);
                      navigateTab('assessments');
                    }}
                    onLaunchWeakSpotMock={handleLaunchWeakSpotMock}
                    onStartSm2Review={handleStartSm2Review}
                    onOpenTrackerNotes={() => {
                      setTrackerInitialSubTab('tracker');
                      navigateTab('tracker-notes');
                    }}
                    onOpenQuests={() => navigateTab('quests')}
                    shutdownSprint={shutdownSprint}
                    onToggleSprintItem={(itemId) =>
                      setShutdownSprint((prev) => toggleShutdownSprintItem(prev, itemId))
                    }
                    onChangeSprintDay={(dayNumber) =>
                      setShutdownSprint((prev) => setShutdownSprintActiveDay(prev, dayNumber))
                    }
                    onOpenShutdownSprint={() => navigateTab('shutdown-sprint')}
                    onStartTimedMock={startFortyFiveMinMock}
                    onOpenCarlBank={() => {
                      setSelectedTrackId('behavioral');
                      setBehavioralStoryBankTrigger((n) => n + 1);
                      navigateTab('bank');
                    }}
                  />
                )}

                {activeTab === 'shutdown-sprint' && (
                  <ShutdownSprintView
                    sprintState={shutdownSprint}
                    solvedQuestionIds={progress.solvedQuestionIds}
                    mistakeLogCount={(progress.mistakeLogs || []).length}
                    onToggleItem={(itemId) =>
                      setShutdownSprint((prev) => toggleShutdownSprintItem(prev, itemId))
                    }
                    onChangeActiveDay={(dayNumber) =>
                      setShutdownSprint((prev) => setShutdownSprintActiveDay(prev, dayNumber))
                    }
                    onSaveDayNote={(dayNumber, note) =>
                      setShutdownSprint((prev) => saveShutdownSprintDayNote(prev, dayNumber, note))
                    }
                    onResetSprint={() => setShutdownSprint(resetShutdownSprintState())}
                    onOpenQuestion={(q, mode) =>
                      openQuestionInWorkspace(q, {
                        sourceTab: 'shutdown-sprint',
                        initialMode: mode,
                      })
                    }
                    onStartTimedMock={startFortyFiveMinMock}
                    onOpenMistakeVault={() => {
                      setCustomMockOverride(null);
                      setActiveMockNumber(null);
                      navigateTab('assessments');
                    }}
                    onOpenCarlBank={() => {
                      setSelectedTrackId('behavioral');
                      setBehavioralStoryBankTrigger((n) => n + 1);
                      navigateTab('bank');
                    }}
                    onOpenStudyPlan={() => navigateTab('study-plan')}
                  />
                )}

                {activeTab === 'calendar' && (
                  <CalendarView
                    progress={progress}
                    onToggleStudyTask={(taskId) =>
                      setProgress((prev) => toggleStudyPlanTask(prev, taskId))
                    }
                    onLaunchStudyTask={handleLaunchStudyPlanTask}
                    onRebalanceOverdue={() => {
                      let moved = 0;
                      setProgress((prev) => {
                        const res = rebalanceOverdueStudyTasks(prev);
                        moved = res.rebalancedCount;
                        return res.nextState;
                      });
                      return moved;
                    }}
                    onOpenQuestion={(q) =>
                      openQuestionInWorkspace(q, { sourceTab: 'calendar' })
                    }
                    onStartSm2Review={handleStartSm2Review}
                    onRescheduleSm2={(itemId, intervalDays) =>
                      setProgress((prev) => rescheduleSm2Item(prev, itemId, intervalDays))
                    }
                    onOpenMockNumber={(num) => {
                      setCustomMockOverride(null);
                      setActiveMockNumber(num);
                      navigateTab('assessments');
                    }}
                    onOpenJobTracker={() => navigateTab('tracker-notes')}
                    onUpsertCustomEvent={(ev) =>
                      setProgress((prev) => upsertCustomCalendarEvent(prev, ev))
                    }
                    onToggleCustomEvent={(eventId) =>
                      setProgress((prev) => toggleCustomCalendarEvent(prev, eventId))
                    }
                    onDeleteCustomEvent={(eventId) =>
                      setProgress((prev) => deleteCustomCalendarEvent(prev, eventId))
                    }
                    shutdownSprint={shutdownSprint}
                    onToggleSprintItem={(itemId) =>
                      setShutdownSprint((prev) => toggleShutdownSprintItem(prev, itemId))
                    }
                    onOpenSprintDay={(dayNumber) => {
                      setShutdownSprint((prev) => setShutdownSprintActiveDay(prev, dayNumber));
                      navigateTab('shutdown-sprint');
                    }}
                  />
                )}

                {activeTab === 'study-plan' && (
                  <StudyPlanView
                    progress={progress}
                    onSelectHorizon={(h) => setProgress((prev) => setStudyPlanHorizon(prev, h))}
                    onToggleTask={(taskId) =>
                      setProgress((prev) => toggleStudyPlanTask(prev, taskId))
                    }
                    onUpdateDailyTarget={(target) =>
                      setProgress((prev) => updateDailyTarget(prev, target))
                    }
                    onLaunchTask={handleLaunchStudyPlanTask}
                    onOpenQuestion={(q) =>
                      openQuestionInWorkspace(q, { sourceTab: 'study-plan' })
                    }
                    freeRoamMode={freeRoamMode}
                  />
                )}

                {activeTab === 'career-tracks' && (
                  <CareerTracksView
                    key={careerSubTab}
                    initialSubTab={careerSubTab}
                    progress={progress}
                    onToggleCareerStage={(stageId) =>
                      setProgress((prev) => toggleCareerStage(prev, stageId))
                    }
                    onSaveCloudStagesConfig={(config) =>
                      setProgress((prev) => saveCloudStagesConfig(prev, config))
                    }
                    onOpenTrack={(trackId) => handleSelectTrack(trackId)}
                    onOpenQuestion={(q) =>
                      openQuestionInWorkspace(q, { sourceTab: 'career-tracks' })
                    }
                    onOpenCompanyBank={() => {
                      handleSelectCompanyRole('data-engineer');
                      navigateTab('companywise');
                    }}
                  />
                )}

                {activeTab === 'quests' && (
                  <QuestRoadmapView
                    progress={progress}
                    onMarkBriefingRead={handleMarkBriefingRead}
                    onOpenQuestion={openQuestionInWorkspace}
                    onLaunchMock={(num, questCtx) => {
                      setActiveQuestContext(questCtx || null);
                      setCustomMockOverride(null);
                      setActiveMockNumber(num);
                      navigateTab('assessments');
                    }}
                    onOpenCarlBank={(questCtx) => {
                      setActiveQuestContext(questCtx || null);
                      setSelectedTrackId('behavioral');
                      setBehavioralStoryBankTrigger((n) => n + 1);
                      navigateTab('bank');
                    }}
                  />
                )}

                {activeTab === 'bank' && (
                  <QuestionBankView
                    selectedTrackId={selectedTrackId}
                    onSelectTrack={handleSelectTrack}
                    destinationMode="core"
                    filters={bankFilters}
                    onChangeFilters={handleUpdateBankFilters}
                    onOpenQuestion={(q) => openQuestionInWorkspace(q, { sourceTab: 'bank' })}
                    onOpenConcept={(c) => setActiveConceptDrawer(c)}
                    onOpenPattern={(pat) => setActivePatternDrawer(pat)}
                    progress={progress}
                    onSaveCarlStory={(story) => setProgress((prev) => saveCarlStory(prev, story))}
                    onDeleteCarlStory={(storyId) =>
                      setProgress((prev) => deleteCarlStory(prev, storyId))
                    }
                    onAddGeneratedDsaQuestion={(q) =>
                      setProgress((prev) => addGeneratedDsaQuestion(prev, q))
                    }
                    behavioralStoryBankTrigger={behavioralStoryBankTrigger}
                    onMarkBriefingRead={handleMarkBriefingRead}
                    savedScrollY={bankScrollYRef.current}
                    shouldRestoreScroll={shouldRestoreBankScrollRef.current}
                    onDidRestoreScroll={() => {
                      shouldRestoreBankScrollRef.current = false;
                    }}
                    lastOpenedQuestionId={lastOpenedQuestionId}
                  />
                )}

                {activeTab === 'leetneet' && (
                  <QuestionBankView
                    selectedTrackId="leetneet"
                    onSelectTrack={handleSelectTrack}
                    destinationMode="leetneet"
                    filters={leetneetFilters}
                    onChangeFilters={handleUpdateLeetneetFilters}
                    onOpenQuestion={(q) => openQuestionInWorkspace(q, { sourceTab: 'leetneet' })}
                    onOpenConcept={(c) => setActiveConceptDrawer(c)}
                    onOpenPattern={(pat) => setActivePatternDrawer(pat)}
                    progress={progress}
                    onSaveCarlStory={(story) => setProgress((prev) => saveCarlStory(prev, story))}
                    onDeleteCarlStory={(storyId) =>
                      setProgress((prev) => deleteCarlStory(prev, storyId))
                    }
                    onAddGeneratedDsaQuestion={(q) =>
                      setProgress((prev) => addGeneratedDsaQuestion(prev, q))
                    }
                    savedScrollY={leetneetScrollYRef.current}
                    shouldRestoreScroll={shouldRestoreLeetneetScrollRef.current}
                    onDidRestoreScroll={() => {
                      shouldRestoreLeetneetScrollRef.current = false;
                    }}
                    lastOpenedQuestionId={lastOpenedQuestionId}
                  />
                )}

                {activeTab === 'companywise' && (
                  <CompanyWiseView
                    selectedRoleId={companyRoleId}
                    onSelectRole={handleSelectCompanyRole}
                    selectedRoundId={companyRoundId}
                    onSelectRound={handleSelectCompanyRound}
                    selectedSectionId={companySectionId}
                    onSelectSection={handleSelectCompanySection}
                    selectedRoleRelatedSubjectId={companyRoleRelatedSubjectId}
                    onSelectRoleRelatedSubject={handleSelectCompanyRoleRelatedSubject}
                    filters={companyFilters}
                    onChangeFilters={handleUpdateCompanyFilters}
                    onOpenQuestion={(q) =>
                      openQuestionInWorkspace(q, { sourceTab: 'companywise' })
                    }
                    onOpenConcept={(c) => setActiveConceptDrawer(c)}
                    onOpenPattern={(pat) => setActivePatternDrawer(pat)}
                    onRecordMcqAnswer={(questionId, selectedIndex, correct) =>
                      setProgress((prev) =>
                        recordMcqAnswer(prev, questionId, selectedIndex, correct)
                      )
                    }
                    onResetMcqSet={(questionIds) =>
                      setProgress((prev) => resetMcqSetProgress(prev, questionIds))
                    }
                    onSetQuestionConfidence={(questionId, tag) =>
                      setProgress((prev) => setQuestionConfidence(prev, questionId, tag))
                    }
                    onSavePersonalNote={handlePinNote}
                    onScheduleRevisionReminder={handleScheduleRevisionReminder}
                    progress={progress}
                    savedScrollY={companyScrollYRef.current}
                    shouldRestoreScroll={shouldRestoreCompanyScrollRef.current}
                    onDidRestoreScroll={() => {
                      shouldRestoreCompanyScrollRef.current = false;
                    }}
                    lastOpenedQuestionId={lastOpenedQuestionId}
                  />
                )}

                {activeTab === 'role-mcqs' && (
                  <RoleMcqsHubView
                    key={roleMcqInitialMode}
                    progress={progress}
                    initialMode={roleMcqInitialMode}
                    selectedTrackId={mcqTrackId}
                    onSelectTrack={setMcqTrackId}
                    onRecordMcqAnswer={(questionId, selectedIndex, correct) =>
                      setProgress((prev) =>
                        recordMcqAnswer(prev, questionId, selectedIndex, correct)
                      )
                    }
                    onResetMcqSet={(questionIds) =>
                      setProgress((prev) => resetMcqSetProgress(prev, questionIds))
                    }
                    onMarkMcqBriefingRead={(setId, read = true) =>
                      setProgress((prev) => markMcqBriefingRead(prev, setId, read))
                    }
                    onSetQuestionConfidence={(questionId, tag) =>
                      setProgress((prev) => setQuestionConfidence(prev, questionId, tag))
                    }
                    onAskCopilot={(prompt) => triggerCopilotPrompt(prompt)}
                    onSavePersonalNote={handlePinNote}
                    onScheduleRevisionReminder={handleScheduleRevisionReminder}
                    onActiveQuestionChange={handleActiveMcqChange}
                  />
                )}

                {activeTab === 'mcq' && (
                  <McqBankView
                    progress={progress}
                    selectedTrackId={mcqTrackId}
                    onSelectTrack={setMcqTrackId}
                    onRecordMcqAnswer={(questionId, selectedIndex, correct) =>
                      setProgress((prev) =>
                        recordMcqAnswer(prev, questionId, selectedIndex, correct)
                      )
                    }
                    onResetMcqSet={(questionIds) =>
                      setProgress((prev) => resetMcqSetProgress(prev, questionIds))
                    }
                    onMarkMcqBriefingRead={(setId, read = true) =>
                      setProgress((prev) => markMcqBriefingRead(prev, setId, read))
                    }
                    onAskCopilot={(prompt) => triggerCopilotPrompt(prompt)}
                    onSavePersonalNote={handlePinNote}
                    onScheduleRevisionReminder={handleScheduleRevisionReminder}
                    onActiveQuestionChange={handleActiveMcqChange}
                  />
                )}

                {activeTab === 'assessments' && (
                  <MockRevisionView
                    progress={progress}
                    activeMockNumber={activeMockNumber}
                    customMockOverride={customMockOverride}
                    onSelectMockNumber={setActiveMockNumber}
                    onClearCustomMock={() => setCustomMockOverride(null)}
                    onRecordMock={handleRecordMock}
                    onJumpToTrack={handleSelectTrack}
                    onMarkBriefingRead={handleMarkBriefingRead}
                    onStartSm2Review={handleStartSm2Review}
                    onOpenQuestion={(q) =>
                      openQuestionInWorkspace(q, { sourceTab: 'assessments' })
                    }
                    onLaunchWeakSpotMock={handleLaunchWeakSpotMock}
                  />
                )}

                {activeTab === 'tracker-notes' && (
                  <JobTrackerNotesView
                    progress={progress}
                    initialSubTab={trackerInitialSubTab}
                    onUpsertJob={(job) =>
                      setProgress((prev) => upsertJobApplication(prev, job))
                    }
                    onDeleteJob={(jobId) =>
                      setProgress((prev) => deleteJobApplication(prev, jobId))
                    }
                    onAddNote={handlePinNote}
                    onDeleteNote={handleDeleteNote}
                    onToggleBookmark={(bm) =>
                      setProgress((prev) => toggleKnowledgeBookmark(prev, bm))
                    }
                    onAddMistakeLog={(entry) =>
                      setProgress((prev) => addMistakeLog(prev, entry))
                    }
                    onDeleteMistakeLog={(entryId) =>
                      setProgress((prev) => deleteMistakeLog(prev, entryId))
                    }
                    onOpenTrack={(trackId) => handleSelectTrack(trackId)}
                    onOpenQuestion={(q) =>
                      openQuestionInWorkspace(q, { sourceTab: 'tracker-notes' })
                    }
                  />
                )}

                {activeTab === 'ai-agent' && (
                  <WorkspaceAgentView
                    variant="page"
                    progress={progress}
                    queuedPrompt={queuedGlobalAgentPrompt}
                    onConsumeQueuedPrompt={() => setQueuedGlobalAgentPrompt(null)}
                    onExecuteAction={handleExecuteWorkspaceAgentAction}
                  />
                )}

                {activeTab === 'qa-bank' && (
                  <QaBankView
                    items={allQaItems}
                    progress={qaProgress}
                    onToggleReviewed={(id) => {
                      setQaProgress((prev) => {
                        const set = new Set(prev.reviewedIds);
                        if (set.has(id)) set.delete(id);
                        else set.add(id);
                        const next: QaProgressState = {
                          ...prev,
                          reviewedIds: Array.from(set),
                          updatedAt: new Date().toISOString(),
                        };
                        saveQaProgress(next);
                        return next;
                      });
                    }}
                    onToggleBookmark={(id) => {
                      setQaProgress((prev) => {
                        const set = new Set(prev.bookmarkedIds);
                        if (set.has(id)) set.delete(id);
                        else set.add(id);
                        const next: QaProgressState = {
                          ...prev,
                          bookmarkedIds: Array.from(set),
                          updatedAt: new Date().toISOString(),
                        };
                        saveQaProgress(next);
                        return next;
                      });
                    }}
                    onAddCustomQa={(entry) => {
                      const created: QaItem = {
                        ...entry,
                        id: `qa-custom-${Date.now()}`,
                        isCustom: true,
                      };
                      setCustomQaItems((prev) => {
                        const next = [created, ...prev];
                        saveCustomQaItems(next);
                        return next;
                      });
                    }}
                    onDeleteCustomQa={(id) => {
                      setCustomQaItems((prev) => {
                        const next = prev.filter((item) => item.id !== id);
                        saveCustomQaItems(next);
                        return next;
                      });
                    }}
                    onAddToMistakeVault={(qa) => {
                      setProgress((prev) =>
                        addMistakeLog(prev, {
                          id: `mistake-qa-${Date.now()}-${qa.id}`,
                          questionId: qa.id,
                          title: qa.question,
                          technology: qa.category.toUpperCase(),
                          company: 'Q&A Bank',
                          rootCause: qa.followUpProbe,
                          fixTakeaway: qa.followUpAnswer,
                          createdAt: new Date().toISOString(),
                        })
                      );
                    }}
                  />
                )}

                {activeTab === 'shortcuts' && (
                  <KeyboardShortcutsView
                    onReturnPrevious={() =>
                      navigateTab(lastNonShortcutsTabRef.current || 'dashboard')
                    }
                    previousLabel={ROUTE_TITLES[lastNonShortcutsTabRef.current || 'dashboard']}
                  />
                )}

                {activeTab === 'workspace' &&
                  (() => {
                    const activeSubmissions = progress.submissionHistory?.[activeQuestion.id] || [];
                    const activeDiscussions = progress.discussionNotes?.[activeQuestion.id] || [];
                    const studySession = getProblemStudySession(activeQuestion);
                    const approaches = activeQuestion.approaches || [];
                    const activeApproach = approaches[solutionApproachIdx] || approaches[0];
                    const activeConfidence = progress.questionConfidence?.[activeQuestion.id];
                    const resolvedStatus = getResolvedQuestionStatus(progress, activeQuestion.id);
                    const isBookmarked = (progress.knowledgeBookmarks || []).some(
                      (b) => b.itemType === 'question' && b.refId === activeQuestion.id
                    );
                    const combinedAlternateNames = Array.from(
                      new Set([
                        ...(activeQuestion.alternateTitles || []),
                        ...(studySession.alsoKnownAs || []),
                      ])
                    );
                    const siblingBaseId = activeQuestion.variantOfId || activeQuestion.id;
                    const siblingQuestions = ALL_QUESTIONS.filter(
                      (q) =>
                        q.id !== activeQuestion.id &&
                        (q.id === siblingBaseId || q.variantOfId === siblingBaseId)
                    );
                    const sprintCompletedSet = new Set(shutdownSprint.completedItemIds);
                    const matchedSprintItems = findSprintItemsByQuestionId(activeQuestion.id);
                    const matchedSprintItemForActiveDay =
                      matchedSprintItems.find((it) => it.dayNumber === shutdownSprint.activeDay) ||
                      matchedSprintItems[0] ||
                      null;
                    const activeChainDayNumber = matchedSprintItemForActiveDay
                      ? matchedSprintItemForActiveDay.dayNumber
                      : shutdownSprint.activeDay;
                    const activeChainDay = getShutdownSprintDay(activeChainDayNumber);
                    const activeChainStageId = matchedSprintItemForActiveDay
                      ? resolveStageIdForSlot(matchedSprintItemForActiveDay.slotType)
                      : null;
                    const nextLoopTarget = (() => {
                      if (matchedSprintItemForActiveDay) {
                        const idxInDay = activeChainDay.items.findIndex(
                          (it) => it.id === matchedSprintItemForActiveDay.id
                        );
                        if (idxInDay >= 0 && idxInDay < activeChainDay.items.length - 1) {
                          const nextItem = activeChainDay.items[idxInDay + 1];
                          const nextQ = ALL_QUESTIONS.find((q) => q.id === nextItem.questionId);
                          if (nextQ) {
                            return {
                              dayNumber: activeChainDay.dayNumber,
                              label: nextItem.slotLabel,
                              question: nextQ,
                              title: nextQ.title,
                            };
                          }
                        }
                        if (activeChainDay.dayNumber < SHUTDOWN_SPRINT_DAYS.length) {
                          const nextDay = getShutdownSprintDay(activeChainDay.dayNumber + 1);
                          const firstItem = nextDay.items[0];
                          const nextQ = ALL_QUESTIONS.find((q) => q.id === firstItem.questionId);
                          if (nextQ) {
                            return {
                              dayNumber: nextDay.dayNumber,
                              label: `Day ${String(nextDay.dayNumber).padStart(2, '0')} · ${firstItem.slotLabel}`,
                              question: nextQ,
                              title: nextQ.title,
                            };
                          }
                        }
                        return null;
                      }
                      const firstPending =
                        activeChainDay.items.find(
                          (it) =>
                            !sprintCompletedSet.has(it.id) && !solvedSet.has(it.questionId)
                        ) || activeChainDay.items[0];
                      const nextQ = firstPending
                        ? ALL_QUESTIONS.find((q) => q.id === firstPending.questionId)
                        : null;
                      return firstPending && nextQ
                        ? {
                            dayNumber: activeChainDay.dayNumber,
                            label: `Day ${String(activeChainDay.dayNumber).padStart(2, '0')} · ${firstPending.slotLabel}`,
                            question: nextQ,
                            title: nextQ.title,
                          }
                        : null;
                    })();

                    const isMockLocked = Boolean(
                      timedMockSession?.active && !timedMockSession.finished
                    );

                    const handleSwitchMode = (nextMode: WorkspaceViewMode) => {
                      if (isMockLocked && nextMode !== 'solve') {
                        return;
                      }
                      if (nextMode !== 'learn') {
                        cancelStudyVoice();
                      }
                      setWorkspaceMode(nextMode);
                    };

                    const activeDeConceptGuide =
                      !isMockLocked && matchedSprintItemForActiveDay?.slotType === 'de-concept'
                        ? getDeConceptGuideByQuestionId(activeQuestion.id, activeChainDayNumber)
                        : !isMockLocked
                        ? getDeConceptGuideByQuestionId(activeQuestion.id)
                        : null;
                    const isConceptReaderActive = Boolean(activeDeConceptGuide);
                    const activeConceptSprintItem = activeDeConceptGuide
                      ? getShutdownSprintDay(activeDeConceptGuide.dayNumber).items.find(
                          (it) => it.slotType === 'de-concept'
                        ) || null
                      : null;

                    const switcherItems: Array<{ id: WorkspaceViewMode; label: string }> =
                      isMockLocked
                        ? [{ id: 'solve', label: 'Solve' }]
                        : [
                            { id: 'solve', label: 'Solve' },
                            { id: 'learn', label: 'Learn' },
                            { id: 'solution', label: 'Solution' },
                          ];

                    const backLabel =
                      workspaceReturnTab === 'companywise'
                        ? `Back to CompanyWise · Google (${getGoogleRoleSpec(companyRoleId).shortTitle})`
                        : workspaceReturnTab === 'leetneet'
                        ? 'Back to LeetNeet'
                        : workspaceReturnTab === 'calendar'
                        ? 'Back to Calendar'
                        : workspaceReturnTab === 'study-plan'
                        ? 'Back to Study Plan'
                        : workspaceReturnTab === 'shutdown-sprint'
                        ? 'Back to Shutdown Sprint'
                        : workspaceReturnTab === 'dashboard'
                        ? 'Back to Dashboard'
                        : workspaceReturnTab === 'career-tracks'
                        ? 'Back to Career Tracks'
                        : workspaceReturnTab === 'assessments'
                        ? 'Back to Mock & Revision'
                        : workspaceReturnTab === 'tracker-notes'
                        ? 'Back to Job Tracker & Notes'
                        : `Back to ${
                            TRACKS.find((t) => t.id === activeQuestion.trackId)?.shortName ||
                            'Technical Modules'
                          }`;

                    const compactBackLabel =
                      workspaceReturnTab === 'companywise'
                        ? `Back · ${getGoogleRoleSpec(companyRoleId).shortTitle}`
                        : workspaceReturnTab === 'leetneet'
                        ? 'Back · LeetNeet'
                        : workspaceReturnTab === 'calendar'
                        ? 'Back · Calendar'
                        : workspaceReturnTab === 'study-plan'
                        ? 'Back · Plan'
                        : workspaceReturnTab === 'shutdown-sprint'
                        ? 'Back · Sprint'
                        : workspaceReturnTab === 'dashboard'
                        ? 'Back · Dashboard'
                        : workspaceReturnTab === 'career-tracks'
                        ? 'Back · Tracks'
                        : workspaceReturnTab === 'assessments'
                        ? 'Back · Mocks'
                        : workspaceReturnTab === 'tracker-notes'
                        ? 'Back · Tracker'
                        : `Back · ${
                            TRACKS.find((t) => t.id === activeQuestion.trackId)?.shortName ||
                            'Modules'
                          }`;

                    const triggerQuestionMentorPrompt = (
                      mode: QuestionMentorMode,
                      prompt: string
                    ) => {
                      setQuestionMentorOpen(true);
                      setQuestionMentorTrigger({
                        mode,
                        prompt,
                        seq: Date.now(),
                      });
                      window.setTimeout(() => {
                        questionMentorSectionRef.current?.scrollIntoView({
                          behavior: 'smooth',
                          block: 'nearest',
                        });
                      }, 80);
                    };

                    const isLockedSolve =
                      workspaceMode === 'solve' && activeQuestion.workspaceType === 'ide';

                    return (
                      <div
                        className={
                          isLockedSolve
                            ? 'flex flex-col flex-1 min-h-0 h-full gap-0 lg:overflow-hidden'
                            : 'flex flex-col min-h-[100dvh] gap-0'
                        }
                      >
                        {/* Single Compact Edge-to-Edge 2-Row Focus Header */}
                        <div
                          className="shrink-0 w-full border-b relative z-30"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-hairline)',
                          }}
                        >
                          {/* Row 1: Drawer Toggle · Back · Mode Switcher | Timed Mock · AI Mentor · Status · Bookmark · Prev/Next */}
                          <div
                            className="px-3 py-1.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2 border-b"
                            style={{ borderColor: 'var(--border-hairline)' }}
                          >
                            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                              <button
                                type="button"
                                onClick={() => setMobileSidebarOpen(true)}
                                title="Open navigation drawer"
                                aria-label="Open navigation drawer"
                                className="clay-pill p-1.5 text-primary hover:text-accent shrink-0 cursor-pointer"
                              >
                                <Menu className="w-3.5 h-3.5" />
                              </button>

                              {activeQuestContext && (
                                <button
                                  type="button"
                                  onClick={() => navigateTab('quests')}
                                  className="clay-pill px-2.5 py-1 text-[11px] font-semibold text-primary flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  <ArrowLeft className="w-3 h-3 text-accent" />
                                  <span>Quest</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={handleReturnFromWorkspace}
                                title={backLabel}
                                className="clay-pill px-2.5 py-1 text-[11px] font-semibold text-primary flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer max-w-[160px]"
                              >
                                <ArrowLeft className="w-3 h-3 text-accent shrink-0" />
                                <span className="truncate">{compactBackLabel}</span>
                              </button>

                              {isConceptReaderActive ? (
                                <span
                                  className="px-3 py-1 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 ml-1 whitespace-nowrap shrink-0 border"
                                  style={{
                                    backgroundColor: 'var(--accent-soft-bg)',
                                    borderColor: 'var(--accent-soft-border)',
                                    color: 'var(--accent-ink)',
                                  }}
                                >
                                  <BookOpen className="w-3.5 h-3.5" />
                                  <span>Study Reader</span>
                                </span>
                              ) : (
                                <div
                                  role="tablist"
                                  aria-label="Opened Question Mode Switcher"
                                  className="flex items-center gap-1 text-xs font-bold ml-1"
                                >
                                  {switcherItems.map((item) => {
                                    const active = workspaceMode === item.id;
                                    return (
                                      <button
                                        key={item.id}
                                        type="button"
                                        role="tab"
                                        aria-selected={active}
                                        onClick={() => handleSwitchMode(item.id)}
                                        className={`px-3 py-1 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                                          active
                                            ? 'clay-btn-coral font-bold'
                                            : 'clay-pill hover:text-primary'
                                        }`}
                                      >
                                        {item.label}
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              {!isMockLocked && (
                                <button
                                  type="button"
                                  onClick={startFortyFiveMinMock}
                                  title="Start a locked 45-minute 2-question timed mock (1 SQL + 1 Python/Modeling)"
                                  className="clay-btn-teal px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                                >
                                  <Timer className="w-3.5 h-3.5" />
                                  <span>45-Min Timed Mock</span>
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => {
                                  setQuestionMentorOpen((v) => !v);
                                  if (!questionMentorOpen) {
                                    window.setTimeout(() => {
                                      questionMentorSectionRef.current?.scrollIntoView({
                                        behavior: 'smooth',
                                        block: 'nearest',
                                      });
                                    }, 80);
                                  }
                                }}
                                className={`px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                                  questionMentorOpen
                                    ? 'clay-btn-teal'
                                    : 'clay-pill text-primary hover:text-accent'
                                }`}
                              >
                                <Bot className="w-3.5 h-3.5" />
                                <span>AI Mentor</span>
                              </button>

                              <select
                                aria-label="Question Progress Status"
                                value={resolvedStatus}
                                onChange={(e) =>
                                  setProgress((prev) =>
                                    setQuestionStatus(
                                      prev,
                                      activeQuestion.id,
                                      e.target.value as QuestionStatus,
                                      { title: activeQuestion.title, trackId: activeQuestion.trackId }
                                    )
                                  )
                                }
                                className="clay-pill px-2.5 py-1 text-[11px] font-bold text-primary focus:outline-none cursor-pointer"
                              >
                                {QUESTION_STATUS_OPTIONS.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>

                              <button
                                type="button"
                                onClick={() =>
                                  setProgress((prev) =>
                                    toggleKnowledgeBookmark(prev, {
                                      id: `bm-${activeQuestion.id}`,
                                      itemType: 'question',
                                      refId: activeQuestion.id,
                                      title: activeQuestion.title,
                                      technology: activeQuestion.trackId.toUpperCase(),
                                      company: activeQuestion.company || 'Core DE',
                                      summary: `${activeQuestion.concept} · ${activeQuestion.difficulty}`,
                                      createdAt: new Date().toISOString(),
                                    })
                                  )
                                }
                                aria-pressed={isBookmarked}
                                title={isBookmarked ? 'Bookmarked' : 'Bookmark question'}
                                className={`clay-pill px-2.5 py-1 text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                                  isBookmarked ? 'text-amber-700 dark:text-amber-400 border-amber-500/50' : ''
                                }`}
                              >
                                <Bookmark
                                  className={`w-3 h-3 ${isBookmarked ? 'fill-current' : ''}`}
                                />
                                <span className="hidden sm:inline">
                                  {isBookmarked ? 'Saved' : 'Bookmark'}
                                </span>
                              </button>

                              <div className="flex items-center gap-1 text-[11px]">
                                <button
                                  type="button"
                                  disabled={isMockLocked || activeIndex <= 0}
                                  onClick={() => goNeighborQuestion(-1)}
                                  aria-label="Previous question"
                                  className="clay-pill p-1.5 font-semibold disabled:opacity-40 cursor-pointer"
                                >
                                  <ChevronLeft className="w-3.5 h-3.5" />
                                </button>
                                <span className="font-mono font-bold text-muted tabular-nums whitespace-nowrap px-1">
                                  {activeIndex + 1}/{trackQuestions.length}
                                </span>
                                <button
                                  type="button"
                                  disabled={isMockLocked || activeIndex >= trackQuestions.length - 1}
                                  onClick={() => goNeighborQuestion(1)}
                                  aria-label="Next question"
                                  className="clay-pill p-1.5 font-semibold disabled:opacity-40 cursor-pointer"
                                >
                                  <ChevronRight className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Row 2: Day XX Loop 8-Stage Stepper + Next in Loop Action + Speak-Aloud Timer */}
                          <div className="px-3 py-1.5 flex items-center justify-between gap-2.5 flex-nowrap relative z-20">
                            <div className="flex items-center gap-1.5 flex-nowrap min-w-0 flex-1 overflow-x-auto whitespace-nowrap">
                              <span
                                className="text-[11px] font-extrabold whitespace-nowrap shrink-0 mr-0.5"
                                style={{ color: 'var(--accent-ink)' }}
                                title={`Day ${String(activeChainDayNumber).padStart(2, '0')}: ${activeChainDay.conceptTitle}`}
                              >
                                Day {String(activeChainDayNumber).padStart(2, '0')} Loop:
                              </span>
                              {SHUTDOWN_SPRINT_CHAIN_STAGES.map((stage, sIdx) => {
                                const stageItems = activeChainDay.items.filter((it) =>
                                  stage.slotTypes.includes(it.slotType)
                                );
                                const isCurrent = stage.id === activeChainStageId;
                                const isStageDone =
                                  stageItems.length > 0 &&
                                  stageItems.every(
                                    (it) =>
                                      sprintCompletedSet.has(it.id) ||
                                      solvedSet.has(it.questionId)
                                  );
                                const targetItem =
                                  stageItems.find(
                                    (it) =>
                                      !sprintCompletedSet.has(it.id) &&
                                      !solvedSet.has(it.questionId)
                                  ) || stageItems[0];
                                const targetQuestion = targetItem
                                  ? ALL_QUESTIONS.find((q) => q.id === targetItem.questionId)
                                  : null;

                                return (
                                  <React.Fragment key={`sprint-chain-stage-${stage.id}`}>
                                    {sIdx > 0 && (
                                      <span
                                        className="text-muted text-[11px] font-bold shrink-0 select-none"
                                        aria-hidden="true"
                                      >
                                        →
                                      </span>
                                    )}
                                    <button
                                      type="button"
                                      disabled={isMockLocked || !targetQuestion}
                                      onClick={() => {
                                        if (!targetQuestion) return;
                                        setShutdownSprint((prev) =>
                                          setShutdownSprintActiveDay(prev, activeChainDayNumber)
                                        );
                                        openQuestionInWorkspace(targetQuestion, {
                                          preserveBankScroll: true,
                                          sourceTab: workspaceReturnTab,
                                        });
                                      }}
                                      title={
                                        targetQuestion
                                          ? `${stage.label} (Day ${String(activeChainDayNumber).padStart(2, '0')}): ${targetQuestion.title}`
                                          : stage.label
                                      }
                                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1 transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                                        isCurrent ? 'btn-submit-primary' : 'clay-pill text-primary'
                                      }`}
                                    >
                                      <span>{stage.label}</span>
                                      {isStageDone && (
                                        <CheckCircle2
                                          className={`w-3 h-3 shrink-0 ${
                                            isCurrent
                                              ? 'opacity-90'
                                              : 'text-emerald-600 dark:text-emerald-400'
                                          }`}
                                        />
                                      )}
                                    </button>
                                  </React.Fragment>
                                );
                              })}
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {nextLoopTarget && !isMockLocked && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setShutdownSprint((prev) =>
                                      setShutdownSprintActiveDay(prev, nextLoopTarget.dayNumber)
                                    );
                                    openQuestionInWorkspace(nextLoopTarget.question, {
                                      preserveBankScroll: true,
                                      sourceTab: workspaceReturnTab,
                                    });
                                  }}
                                  title={`Next in Day ${String(nextLoopTarget.dayNumber).padStart(2, '0')} Loop: ${nextLoopTarget.title}`}
                                  className="px-2.5 py-1 rounded-full text-[11px] font-extrabold border inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-opacity hover:opacity-85"
                                  style={{
                                    backgroundColor: 'var(--accent-soft-bg)',
                                    borderColor: 'var(--accent-soft-border)',
                                    color: 'var(--accent-ink)',
                                  }}
                                >
                                  <span>Next: {nextLoopTarget.label} →</span>
                                </button>
                              )}

                              <SpeakAloudMiniChecklist
                                compactCollapsible
                                questionId={activeQuestion.id}
                                checkState={shutdownSprint.speakAloudByKey[activeQuestion.id]}
                                matchedSprintItem={matchedSprintItemForActiveDay}
                                onToggleCheck={(field) =>
                                  setShutdownSprint((prev) =>
                                    toggleShutdownSprintSpeakAloud(prev, activeQuestion.id, field)
                                  )
                                }
                              />
                            </div>
                          </div>
                        </div>

                        {/* 45-Min Timed Mock Live Control Bar / Post-Mock Scorecard */}
                        {timedMockSession?.active && !timedMockSession.finished && (
                          <div className="clay-card px-4 py-3 border border-accent/35 flex flex-wrap items-center justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-2.5">
                              <span
                                className={`px-3 py-1 rounded-full font-mono text-xs font-extrabold inline-flex items-center gap-1.5 ${
                                  timedMockSession.remainingSec <= 180
                                    ? 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/40'
                                    : timedMockSession.remainingSec <= 600
                                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/40'
                                    : 'bg-accent/15 text-accent border border-accent/35'
                                }`}
                              >
                                <Timer className="w-3.5 h-3.5" />
                                <span>
                                  {String(Math.floor(timedMockSession.remainingSec / 60)).padStart(
                                    2,
                                    '0'
                                  )}
                                  :
                                  {String(timedMockSession.remainingSec % 60).padStart(2, '0')}
                                </span>
                              </span>

                              <div className="flex flex-wrap items-center gap-1.5">
                                {timedMockSession.questionIds.map((qid, slotIdx) => {
                                  const qObj = ALL_QUESTIONS.find((item) => item.id === qid);
                                  const isSlotActive = timedMockSession.activeSlotIdx === slotIdx;
                                  const isSubmitted = timedMockSession.submittedIds.includes(qid);
                                  const isPassed = timedMockSession.passedIds.includes(qid);
                                  return (
                                    <button
                                      key={qid}
                                      type="button"
                                      onClick={() => switchTimedMockSlot(slotIdx as 0 | 1)}
                                      className={`px-3 py-1 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                                        isSlotActive
                                          ? 'clay-btn-coral'
                                          : 'clay-pill text-primary hover:text-accent'
                                      }`}
                                    >
                                      <span>
                                        {slotIdx === 0 ? 'Q1 · SQL' : 'Q2 · Python / Modeling'}
                                      </span>
                                      {qObj && (
                                        <span className="hidden md:inline opacity-80 truncate max-w-[140px]">
                                          ({qObj.title})
                                        </span>
                                      )}
                                      {isPassed ? (
                                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                                      ) : isSubmitted ? (
                                        <Check className="w-3.5 h-3.5 text-amber-500" />
                                      ) : null}
                                    </button>
                                  );
                                })}
                              </div>

                              <span className="text-[11px] text-muted hidden xl:inline">
                                Learn &amp; Solution tabs locked during timed round
                              </span>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setTimedMockSession((prev) =>
                                    prev ? buildCompletedTimedMock(prev) : null
                                  )
                                }
                                className="clay-btn-coral px-3 py-1 text-[11px] font-bold cursor-pointer"
                              >
                                Finish &amp; Grade Mock
                              </button>
                              <button
                                type="button"
                                onClick={() => setTimedMockSession(null)}
                                className="clay-pill px-2.5 py-1 text-[11px] font-bold text-muted hover:text-primary cursor-pointer"
                              >
                                Exit Mock
                              </button>
                            </div>
                          </div>
                        )}

                        {timedMockSession?.active &&
                          timedMockSession.finished &&
                          timedMockSession.scoreSummary && (
                            <section
                              aria-label="Post-Mock Scorecard"
                              className="clay-card p-5 border border-accent/35 space-y-4 text-xs"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-subtle">
                                <div className="space-y-1">
                                  <div className="flex items-center gap-2">
                                    <span className="px-2.5 py-0.5 rounded-full bg-accent/15 text-accent text-[10px] font-extrabold uppercase tracking-wide">
                                      45-Min Mock Complete
                                    </span>
                                    <span className="font-mono text-[11px] text-muted">
                                      Time Used:{' '}
                                      {String(
                                        Math.floor(
                                          timedMockSession.scoreSummary.elapsedSec / 60
                                        )
                                      ).padStart(2, '0')}
                                      :
                                      {String(
                                        timedMockSession.scoreSummary.elapsedSec % 60
                                      ).padStart(2, '0')}{' '}
                                      / 45:00
                                    </span>
                                  </div>
                                  <h3 className="font-display text-base font-extrabold text-primary">
                                    Post-Mock Scorecard —{' '}
                                    {timedMockSession.scoreSummary.passedCount}/2 Passed ·{' '}
                                    {timedMockSession.scoreSummary.completedCount}/2 Submitted
                                  </h3>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      timedMockSession.questionIds.forEach((qid) => {
                                        const qObj = ALL_QUESTIONS.find((item) => item.id === qid);
                                        if (!qObj) return;
                                        const anatomy = buildFivePartQuestionAnatomy(qObj);
                                        handleScheduleRevisionReminder({
                                          questionId: qObj.id,
                                          title: qObj.title,
                                          trackId: qObj.trackId,
                                          summary:
                                            anatomy.dataModellingBlueprint.edgeCases[0] ||
                                            'Mock edge-case revision',
                                        });
                                      });
                                      setTimedMockSession((prev) =>
                                        prev ? { ...prev, revisionScheduled: true } : prev
                                      );
                                    }}
                                    className={`px-3.5 py-1.5 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                                      timedMockSession.revisionScheduled
                                        ? 'clay-pill text-emerald-700 dark:text-emerald-400 border-emerald-500/40'
                                        : 'clay-btn-teal'
                                    }`}
                                  >
                                    {timedMockSession.revisionScheduled ? (
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                    ) : (
                                      <CalendarPlus className="w-3.5 h-3.5" />
                                    )}
                                    <span>
                                      {timedMockSession.revisionScheduled
                                        ? 'Scheduled on Master Calendar ✓'
                                        : 'Schedule Edge-Case Revision'}
                                    </span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => setTimedMockSession(null)}
                                    className="clay-pill px-3 py-1.5 text-[11px] font-bold text-primary cursor-pointer"
                                  >
                                    Close Scorecard
                                  </button>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {timedMockSession.questionIds.map((qid, slotIdx) => {
                                  const qObj = ALL_QUESTIONS.find((item) => item.id === qid);
                                  if (!qObj) return null;
                                  const passed = timedMockSession.passedIds.includes(qid);
                                  const submitted = timedMockSession.submittedIds.includes(qid);
                                  return (
                                    <div
                                      key={qid}
                                      className="clay-inset p-3.5 flex flex-wrap items-center justify-between gap-2"
                                    >
                                      <div className="space-y-0.5">
                                        <div className="font-bold text-primary">
                                          {slotIdx === 0 ? 'Q1 (SQL)' : 'Q2 (Python / Modeling)'}:{' '}
                                          {qObj.title}
                                        </div>
                                        <div
                                          className={`text-[11px] font-bold ${
                                            passed
                                              ? 'text-emerald-700 dark:text-emerald-400'
                                              : submitted
                                              ? 'text-amber-700 dark:text-amber-400'
                                              : 'text-rose-700 dark:text-rose-400'
                                          }`}
                                        >
                                          {passed
                                            ? 'Passed All Core Cases ✓'
                                            : submitted
                                            ? 'Submitted (Needs Edge-Case Review)'
                                            : 'Not Submitted Before Finish'}
                                        </div>
                                      </div>

                                      <button
                                        type="button"
                                        onClick={() => {
                                          switchTimedMockSlot(slotIdx as 0 | 1);
                                          setWorkspaceMode('solution');
                                        }}
                                        className="clay-pill px-3 py-1 text-[11px] font-bold text-accent cursor-pointer"
                                      >
                                        Review Solution
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>

                              <div className="clay-inset p-3.5 space-y-2">
                                <div className="font-bold text-primary">
                                  Highlighted Edge Cases &amp; Verification Checklist
                                </div>
                                <ul className="space-y-1.5 text-[11px] text-muted">
                                  {timedMockSession.scoreSummary.missedEdgeCases.map((item, idx) => (
                                    <li key={idx} className="leading-relaxed">
                                      <strong className="text-primary">{item.title}:</strong>{' '}
                                      {item.edgeCase}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            </section>
                          )}

                        <div
                          className={
                            isLockedSolve
                              ? 'flex-1 min-h-0 flex flex-col'
                              : isConceptReaderActive
                              ? 'flex-1 min-h-0'
                              : 'p-4 sm:p-5 space-y-4'
                          }
                        >
                          {isConceptReaderActive && activeDeConceptGuide ? (
                            <DeConceptReader
                              guide={activeDeConceptGuide}
                              isCompleted={
                                (activeConceptSprintItem
                                  ? sprintCompletedSet.has(activeConceptSprintItem.id)
                                  : false) || solvedSet.has(activeQuestion.id)
                              }
                              savedNote={
                                shutdownSprint.notesByDay[activeDeConceptGuide.dayNumber] || ''
                              }
                              savedHighlights={
                                shutdownSprint.conceptHighlightsByDay?.[
                                  activeDeConceptGuide.dayNumber
                                ] || []
                              }
                              savedReadPct={
                                shutdownSprint.conceptReadProgressByDay?.[
                                  activeDeConceptGuide.dayNumber
                                ] || 0
                              }
                              onSaveNote={(note) =>
                                setShutdownSprint((prev) =>
                                  saveShutdownSprintDayNote(
                                    prev,
                                    activeDeConceptGuide.dayNumber,
                                    note
                                  )
                                )
                              }
                              onAddHighlight={(text) =>
                                setShutdownSprint((prev) =>
                                  saveShutdownSprintDayHighlight(
                                    prev,
                                    activeDeConceptGuide.dayNumber,
                                    text
                                  )
                                )
                              }
                              onDeleteHighlight={(idx) =>
                                setShutdownSprint((prev) =>
                                  deleteShutdownSprintDayHighlight(
                                    prev,
                                    activeDeConceptGuide.dayNumber,
                                    idx
                                  )
                                )
                              }
                              onUpdateReadProgress={(pct) =>
                                setShutdownSprint((prev) =>
                                  saveShutdownSprintReadProgress(
                                    prev,
                                    activeDeConceptGuide.dayNumber,
                                    pct
                                  )
                                )
                              }
                              onOpenQuestion={(targetQ) => {
                                setShutdownSprint((prev) =>
                                  setShutdownSprintActiveDay(prev, activeDeConceptGuide.dayNumber)
                                );
                                openQuestionInWorkspace(targetQ, {
                                  preserveBankScroll: true,
                                  sourceTab: workspaceReturnTab,
                                });
                              }}
                              onMarkReadAndStartSql={() => {
                                if (activeConceptSprintItem) {
                                  setShutdownSprint((prev) =>
                                    toggleShutdownSprintItem(prev, activeConceptSprintItem.id, true)
                                  );
                                }
                                setProgress((prev) =>
                                  setQuestionStatus(prev, activeQuestion.id, 'Solved', {
                                    title: activeQuestion.title,
                                    trackId: activeQuestion.trackId,
                                  })
                                );
                                const daySpec = getShutdownSprintDay(
                                  activeDeConceptGuide.dayNumber
                                );
                                const sql1Slot = daySpec.items.find(
                                  (it) => it.slotType === 'sql-1'
                                );
                                const sql1Q = sql1Slot
                                  ? ALL_QUESTIONS.find((q) => q.id === sql1Slot.questionId)
                                  : null;
                                if (sql1Q) {
                                  setShutdownSprint((prev) =>
                                    setShutdownSprintActiveDay(
                                      prev,
                                      activeDeConceptGuide.dayNumber
                                    )
                                  );
                                  openQuestionInWorkspace(sql1Q, {
                                    preserveBankScroll: true,
                                    sourceTab: workspaceReturnTab,
                                  });
                                }
                              }}
                            />
                          ) : (
                          <>
                          {workspaceMode === 'solve' && (
                            <>
                              {activeQuestion.workspaceType === 'ide' && (
                                <IdeWorkspace
                                  question={activeQuestion}
                                  code={codeBuffer}
                                  onChangeCode={setCodeBuffer}
                                  onOpenConcept={(c) => setActiveConceptDrawer(c)}
                                  onOpenPattern={(pat) => setActivePatternDrawer(pat)}
                                  onAskCopilot={(p) => triggerCopilotPrompt(p)}
                                  onExecutionSnapshot={setLastIdeExecutionSummary}
                                  onAskQuestionMentor={(mode, prompt) =>
                                    triggerQuestionMentorPrompt(mode, prompt)
                                  }
                                  onRecordSubmission={(passed, meta) =>
                                    handleRecordSubmission(activeQuestion, passed, meta)
                                  }
                                  onSaveToMistakeVault={({ rootCause, fixTakeaway }) => {
                                    setProgress((prev) =>
                                      addMistakeLog(prev, {
                                        id: `mistake-${Date.now()}-${activeQuestion.id}`,
                                        questionId: activeQuestion.id,
                                        title: activeQuestion.title,
                                        technology: activeQuestion.trackId.toUpperCase(),
                                        company: activeQuestion.company || 'Core DE',
                                        rootCause,
                                        fixTakeaway,
                                        createdAt: new Date().toISOString(),
                                      })
                                    );
                                  }}
                                  isSolved={solvedSet.has(activeQuestion.id)}
                                  initialPlainTextDocMode={launchPlainTextDocMode}
                                  focusEditorMode={studyFocusMode}
                                  disableEditorialAndSolutions={isMockLocked}
                                />
                              )}

                              {activeQuestion.workspaceType === 'architecture' && (
                                <ArchitectureWorkspace
                                  question={activeQuestion}
                                  nodes={archNodes}
                                  edges={archEdges}
                                  onChangeNodes={setArchNodes}
                                  onChangeEdges={setArchEdges}
                                  onOpenConcept={(c) => setActiveConceptDrawer(c)}
                                  onAskCopilot={(p) => triggerCopilotPrompt(p)}
                                  onRecordSubmission={(passed) =>
                                    handleRecordSubmission(activeQuestion, passed)
                                  }
                                />
                              )}

                              {activeQuestion.workspaceType === 'modeling' && (
                                <ModelingWorkspace
                                  question={activeQuestion}
                                  tables={schemaTables}
                                  relations={schemaRelations}
                                  onChangeTables={setSchemaTables}
                                  onChangeRelations={setSchemaRelations}
                                  onOpenConcept={(c) => setActiveConceptDrawer(c)}
                                  onAskCopilot={(p) => triggerCopilotPrompt(p)}
                                  onRecordSubmission={(passed) =>
                                    handleRecordSubmission(activeQuestion, passed)
                                  }
                                />
                              )}

                              {activeQuestion.workspaceType === 'conceptual' && (
                                <ConceptualWorkspace
                                  question={activeQuestion}
                                  answerDraft={conceptualBuffer}
                                  onChangeAnswer={setConceptualBuffer}
                                  onOpenConcept={(c) => setActiveConceptDrawer(c)}
                                  onAskCopilot={(p) => triggerCopilotPrompt(p)}
                                  onRecordSubmission={(passed) =>
                                    handleRecordSubmission(activeQuestion, passed)
                                  }
                                  isSolved={solvedSet.has(activeQuestion.id)}
                                />
                              )}
                            </>
                          )}

                          {workspaceMode === 'learn' && (
                            <IntegratedStudyPanel
                              key={`integrated-study-${activeQuestion.id}`}
                              question={activeQuestion}
                              session={studySession}
                              isRead={(progress.readProblemGuideIds || []).includes(
                                activeQuestion.id
                              )}
                              onToggleRead={(read) =>
                                setProgress((prev) =>
                                  markProblemGuideRead(prev, activeQuestion.id, read)
                                )
                              }
                              confidence={activeConfidence}
                              onSetConfidence={(tag) =>
                                setProgress((prev) =>
                                  setQuestionConfidence(prev, activeQuestion.id, tag)
                                )
                              }
                              onJumpToMode={() => handleSwitchMode('solve')}
                              onSelectSiblingQuestion={(sib) =>
                                openQuestionInWorkspace(sib, { preserveBankScroll: true })
                              }
                            />
                          )}

                          {workspaceMode === 'solution' && (
                            <div className="space-y-4">
                              <div className="clay-card p-5 space-y-4 text-xs">
                                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-subtle">
                                  <div className="min-w-0 flex-1 space-y-1">
                                    <h2 className="font-display text-base font-extrabold text-primary">
                                      Reference Approaches &amp; Trade-Offs — {activeQuestion.title}
                                    </h2>
                                    {combinedAlternateNames.length > 0 && (
                                      <p className="text-[11px] text-muted leading-relaxed">
                                        <span className="font-bold text-primary">
                                          Also known as:{' '}
                                        </span>
                                        {renderCleanText(combinedAlternateNames.join(' · '))}
                                      </p>
                                    )}
                                    {studySession.alternativePhrasings &&
                                      studySession.alternativePhrasings.length > 0 && (
                                        <p className="text-[11px] text-muted leading-relaxed">
                                          <span className="font-bold text-primary">
                                            Common Interviewer Phrasings:{' '}
                                          </span>
                                          {renderCleanText(studySession.alternativePhrasings.join(' · '))}
                                        </p>
                                      )}
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                                    <div className="flex items-center gap-1 p-1 rounded-full clay-inset">
                                      {(
                                        [
                                          'Confident',
                                          'Edge-Case Trap',
                                          'Needs Revisit',
                                        ] as StudyConfidenceTag[]
                                      ).map((tag) => {
                                        const selected = activeConfidence === tag;
                                        return (
                                          <button
                                            key={tag}
                                            type="button"
                                            onClick={() =>
                                              setProgress((prev) =>
                                                setQuestionConfidence(
                                                  prev,
                                                  activeQuestion.id,
                                                  selected ? null : tag
                                                )
                                              )
                                            }
                                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
                                              selected
                                                ? 'bg-accent text-accent-contrast'
                                                : 'text-muted hover:text-primary'
                                            }`}
                                          >
                                            {tag}
                                          </button>
                                        );
                                      })}
                                    </div>

                                    <button
                                      type="button"
                                      onClick={() => handleSwitchMode('solve')}
                                      className="clay-btn-coral px-3.5 py-1.5 font-bold cursor-pointer"
                                    >
                                      Back to Solve
                                    </button>
                                  </div>
                                </div>

                                {(activeQuestion.approachType || siblingQuestions.length > 0) && (
                                  <div className="clay-inset p-3.5 space-y-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="font-bold text-primary">
                                        Alternate Approaches &amp; Related Variants
                                      </span>
                                      {activeQuestion.approachType && (
                                        <span className="px-2.5 py-0.5 rounded-full badge-easy text-[11px] font-bold">
                                          Current: {activeQuestion.approachType}
                                        </span>
                                      )}
                                    </div>
                                    {siblingQuestions.length > 0 && (
                                      <div className="flex flex-wrap items-center gap-2 pt-1">
                                        {siblingQuestions.map((sib) => (
                                          <button
                                            key={sib.id}
                                            type="button"
                                            onClick={() =>
                                              openQuestionInWorkspace(sib, {
                                                preserveBankScroll: true,
                                              })
                                            }
                                            className="clay-pill px-3 py-1.5 text-left flex items-center gap-2 cursor-pointer"
                                          >
                                            <span className="font-bold text-accent">
                                              {sib.approachType ||
                                                (sib.variantOfId ? 'Variant' : 'Base Approach')}
                                            </span>
                                            <span className="text-muted">·</span>
                                            <span className="text-primary font-semibold">
                                              {sib.title}
                                            </span>
                                          </button>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                )}

                                {activeQuestion.workspaceType === 'ide' ? (
                                  <div className="space-y-4">
                                    <AnimatedConceptDiagram conceptName={activeQuestion.concept} />

                                    {approaches.length > 0 && (
                                      <div className="space-y-3">
                                        <div className="clay-inset overflow-hidden">
                                          <div className="px-3.5 py-2.5 bg-card/60 font-bold text-primary border-b border-subtle">
                                            Trade-Off Comparison
                                          </div>
                                          <div className="overflow-x-auto">
                                            <table className="w-full text-left text-[11px] leading-snug">
                                              <thead>
                                                <tr className="border-b border-subtle text-muted">
                                                  <th className="px-3 py-1.5 whitespace-nowrap">
                                                    Approach
                                                  </th>
                                                  <th className="px-3 py-1.5 whitespace-nowrap">
                                                    Complexity
                                                  </th>
                                                  <th className="px-3 py-1.5 whitespace-nowrap">
                                                    Warehouse / System Cost
                                                  </th>
                                                </tr>
                                              </thead>
                                              <tbody className="divide-y divide-subtle">
                                                {approaches.map((ap, i) => (
                                                  <tr
                                                    key={i}
                                                    onClick={() => setSolutionApproachIdx(i)}
                                                    className={`cursor-pointer ${
                                                      solutionApproachIdx === i
                                                        ? 'bg-accent/15 font-bold'
                                                        : 'hover:bg-card/50'
                                                    }`}
                                                  >
                                                    <td className="px-3 py-1.5 text-accent whitespace-nowrap">
                                                      {ap.tier}
                                                    </td>
                                                    <td className="px-3 py-1.5 font-mono text-primary whitespace-nowrap">
                                                      {ap.complexity}
                                                    </td>
                                                    <td className="px-3 py-1.5 text-muted">
                                                      {ap.costProfile}
                                                    </td>
                                                  </tr>
                                                ))}
                                              </tbody>
                                            </table>
                                          </div>
                                        </div>

                                        <div className="flex flex-wrap gap-1.5">
                                          {approaches.map((ap, i) => (
                                            <button
                                              key={i}
                                              type="button"
                                              onClick={() => setSolutionApproachIdx(i)}
                                              className={`px-3.5 py-1.5 font-bold cursor-pointer ${
                                                solutionApproachIdx === i
                                                  ? 'clay-btn-teal'
                                                  : 'clay-pill text-primary'
                                              }`}
                                            >
                                              {ap.tier}
                                            </button>
                                          ))}
                                        </div>

                                        {activeApproach && (
                                          <div className="space-y-3 clay-inset p-4">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                              <span className="font-display text-sm font-extrabold text-primary">
                                                {activeApproach.name}
                                              </span>
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setCodeBuffer(activeApproach.code);
                                                  handleSwitchMode('solve');
                                                }}
                                                className="clay-pill px-3 py-1 text-accent font-bold shrink-0 cursor-pointer"
                                              >
                                                Load Into Editor
                                              </button>
                                            </div>
                                            <p className="text-primary leading-relaxed">
                                              {renderCleanText(activeApproach.intuition)}
                                            </p>
                                            <ul className="space-y-1 text-muted">
                                              {activeApproach.walkthrough.map((w, wi) => (
                                                <li key={wi}>• {renderCleanText(w)}</li>
                                              ))}
                                            </ul>
                                            <pre className="p-3.5 rounded-2xl bg-editor text-primary border border-subtle font-mono text-[11px] overflow-x-auto leading-[1.6]">
                                              {activeApproach.code}
                                            </pre>
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <div className="space-y-4">
                                    <ol className="space-y-2">
                                      {studySession.guide.stepByStep.steps.map((st, idx) => (
                                        <li
                                          key={idx}
                                          className="clay-inset p-3 flex items-start gap-2.5"
                                        >
                                          <span className="font-mono font-bold text-accent shrink-0">
                                            {idx + 1}.
                                          </span>
                                          <div>
                                            <div className="font-bold text-primary">
                                              {renderCleanText(st.title)}
                                            </div>
                                            <p className="text-muted mt-0.5 leading-relaxed">
                                              {renderCleanText(st.detail)}
                                            </p>
                                          </div>
                                        </li>
                                      ))}
                                    </ol>

                                    <pre className="p-3.5 rounded-2xl bg-editor border border-subtle font-mono text-[11px] text-primary whitespace-pre-wrap overflow-x-auto leading-relaxed">
                                      {studySession.guide.stepByStep.patternCode}
                                    </pre>
                                  </div>
                                )}
                              </div>

                              {/* Collapsible Submissions & Personal Notes */}
                              <div className="clay-card overflow-hidden text-xs">
                                <button
                                  type="button"
                                  onClick={() => setShowSubmissionsAndNotes((v) => !v)}
                                  aria-expanded={showSubmissionsAndNotes}
                                  className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-secondary/60 transition-colors cursor-pointer"
                                >
                                  <span className="font-bold text-primary">
                                    Submissions &amp; Personal Notes ({activeSubmissions.length}{' '}
                                    runs · {activeDiscussions.length} notes)
                                  </span>
                                  {showSubmissionsAndNotes ? (
                                    <ChevronUp className="w-4 h-4 text-muted" />
                                  ) : (
                                    <ChevronDown className="w-4 h-4 text-muted" />
                                  )}
                                </button>

                                {showSubmissionsAndNotes && (
                                  <div className="p-4 border-t border-subtle space-y-4">
                                    <div className="space-y-2">
                                      <div className="font-bold text-primary">
                                        Submission History ({activeSubmissions.length})
                                      </div>
                                      {activeSubmissions.length === 0 ? (
                                        <p className="text-muted py-2">
                                          No submissions recorded yet. Run Submit inside the Solve view to save a snapshot.
                                        </p>
                                      ) : (
                                        <div className="space-y-2">
                                          {activeSubmissions.map((sub) => (
                                            <div
                                              key={sub.id}
                                              className="clay-inset p-3 flex items-center justify-between gap-2"
                                            >
                                              <div>
                                                <div
                                                  className={`font-bold ${
                                                    sub.passed ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
                                                  }`}
                                                >
                                                  {sub.passed ? 'Accepted' : 'Needs Review'} ·{' '}
                                                  {sub.language.toUpperCase()}
                                                </div>
                                                <div className="text-[11px] text-muted font-mono mt-0.5 flex items-center gap-2">
                                                  <Clock className="w-3 h-3" /> {sub.runtimeMs} ms ·{' '}
                                                  {new Date(sub.timestamp).toLocaleString()}
                                                </div>
                                              </div>
                                              {activeQuestion.workspaceType === 'ide' &&
                                                sub.codeSnapshot && (
                                                  <button
                                                    type="button"
                                                    onClick={() => {
                                                      setCodeBuffer(sub.codeSnapshot);
                                                      handleSwitchMode('solve');
                                                    }}
                                                    className="clay-pill px-3 py-1 text-accent font-bold cursor-pointer"
                                                  >
                                                    Restore
                                                  </button>
                                                )}
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </div>

                                    <div className="pt-3 border-t border-subtle space-y-2.5">
                                      <div className="font-bold text-primary">
                                        Personal Notes &amp; Edge-Case Reminders (
                                        {activeDiscussions.length})
                                      </div>
                                      <form
                                        onSubmit={(e) => {
                                          e.preventDefault();
                                          const trimmed = discussionInput.trim();
                                          if (!trimmed) return;
                                          handleAddDiscussion(activeQuestion.id, trimmed);
                                          setDiscussionInput('');
                                        }}
                                        className="flex gap-2"
                                      >
                                        <input
                                          type="text"
                                          value={discussionInput}
                                          onChange={(e) => setDiscussionInput(e.target.value)}
                                          placeholder="Add an edge-case takeaway, SLA constraint, or reminder..."
                                          className="flex-1 px-3 py-2 rounded-xl clay-inset text-primary focus:outline-none"
                                        />
                                        <button
                                          type="submit"
                                          className="clay-btn-coral px-4 py-2 font-bold cursor-pointer"
                                        >
                                          Save Note
                                        </button>
                                      </form>
                                      {activeDiscussions.length > 0 && (
                                        <div className="space-y-2">
                                          {activeDiscussions.map((d) => (
                                            <div key={d.id} className="clay-inset p-3">
                                              <div className="flex items-center justify-between text-[11px] text-accent font-bold">
                                                <span>{d.author}</span>
                                                <span className="text-muted">
                                                  {new Date(d.createdAt).toLocaleDateString()}
                                                </span>
                                              </div>
                                              <p className="mt-1 text-primary">{d.text}</p>
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                          </>
                          )}
                          {/* Per-Question AI Mentor Quick Bar & Context-Aware Panel */}
                          {isLockedSolve || isConceptReaderActive ? (
                            questionMentorOpen && (
                              <div
                                ref={questionMentorSectionRef}
                                className="fixed right-3 bottom-3 z-40 w-[440px] max-w-[calc(100vw-1.5rem)] max-h-[76vh] overflow-y-auto shadow-2xl rounded-2xl"
                              >
                                <QuestionMentorPanel
                                  isOpen={questionMentorOpen}
                                  onClose={() => setQuestionMentorOpen(false)}
                                  context={questionMentorContext}
                                  pendingTrigger={questionMentorTrigger}
                                  onConsumeTrigger={() => setQuestionMentorTrigger(null)}
                                  onSavePersonalNote={handlePinNote}
                                  onScheduleRevisionReminder={handleScheduleRevisionReminder}
                                />
                              </div>
                            )
                          ) : (
                            <div ref={questionMentorSectionRef} className="space-y-3">
                              <div className="clay-card px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
                                <QuestionMentorQuickBar
                                  compact
                                  activeMode={questionMentorTrigger?.mode || null}
                                  onSelectChip={(mode, prompt) =>
                                    triggerQuestionMentorPrompt(mode, prompt)
                                  }
                                />
                                <button
                                  type="button"
                                  onClick={() => setQuestionMentorOpen((v) => !v)}
                                  className="clay-pill px-3 py-1 text-[11px] font-bold text-primary hover:text-accent cursor-pointer shrink-0"
                                >
                                  {questionMentorOpen ? 'Collapse AI Mentor' : 'Open AI Mentor'}
                                </button>
                              </div>

                              <QuestionMentorPanel
                                isOpen={questionMentorOpen}
                                onClose={() => setQuestionMentorOpen(false)}
                                context={questionMentorContext}
                                pendingTrigger={questionMentorTrigger}
                                onConsumeTrigger={() => setQuestionMentorTrigger(null)}
                                onSavePersonalNote={handlePinNote}
                                onScheduleRevisionReminder={handleScheduleRevisionReminder}
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </div>

      {/* Appearance & Local Backup Studio Modal (20 Themes, 20 Fonts, Export/Import JSON) */}
      <ThemeStudioModal
        isOpen={showThemeMenu}
        onClose={() => setShowThemeMenu(false)}
        initialTab={studioInitialTab}
        activeTheme={theme}
        previewTheme={previewTheme}
        onPreviewTheme={setPreviewTheme}
        onApplyTheme={(id) => {
          setTheme(id);
          setPreviewTheme(null);
        }}
        activeBackdrop={canvasBackdrop}
        onApplyBackdrop={handleSelectCanvasBackdrop}
        activeFont={fontPreset}
        onApplyFont={setFontPreset}
        schedulerConfig={schedulerConfig}
        onUpdateScheduler={setSchedulerConfig}
        progress={progress}
        onImportSuccess={(
          nextProgress,
          nextTheme,
          nextFont,
          nextBackdrop,
          nextShutdownSprint
        ) => {
          setProgress(nextProgress);
          if (nextShutdownSprint) setShutdownSprint(nextShutdownSprint);
          if (nextTheme) setTheme(nextTheme);
          if (nextFont) setFontPreset(nextFont);
          if (nextBackdrop) handleSelectCanvasBackdrop(nextBackdrop);
        }}
        onResetProgress={() => {
          setProgress(resetAllProgress());
          setShutdownSprint(loadShutdownSprintState());
        }}
      />

      {/* Sleek Floating Bottom Confirmation Bar for Live Theme Preview */}
      <AnimatePresence>
        {previewThemeMeta && previewThemeMeta.id !== theme && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[70] max-w-[calc(100vw-24px)] clay-card px-4 py-2.5 flex flex-wrap items-center gap-3 text-xs"
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex items-center -space-x-1 shrink-0">
                {previewThemeMeta.palette.slice(0, 3).map((hex, i) => (
                  <span
                    key={`bar-dot-${i}`}
                    className="w-3 h-3 rounded-full border border-white/20"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
              <span className="text-muted whitespace-nowrap">Live Preview:</span>
              <span className="font-bold text-primary truncate max-w-[180px]">
                {previewThemeMeta.name}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setTheme(previewThemeMeta.id);
                  setPreviewTheme(null);
                  setShowThemeMenu(false);
                }}
                className="clay-btn-coral px-3.5 py-1.5 font-bold flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                Apply Theme
              </button>
              <button
                type="button"
                onClick={() => setPreviewTheme(null)}
                className="clay-pill px-3 py-1.5 text-primary font-bold flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Cancel
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* DE Syntax Cheat Sheet Slide-Over Drawer */}
      <DeCheatSheetDrawer
        isOpen={cheatSheetOpen}
        onClose={() => setCheatSheetOpen(false)}
        onAskAgent={(prompt) => triggerCopilotPrompt(prompt)}
      />

      {/* Quick Keyboard Shortcuts Reference Modal */}
      <KeyboardShortcutsModal
        isOpen={shortcutsModalOpen}
        onClose={() => setShortcutsModalOpen(false)}
        onOpenFullPage={() => {
          setShortcutsModalOpen(false);
          navigateTab('shortcuts');
        }}
      />

      {/* Concept Deep-Dive Study Drawer */}
      <ConceptDrawer
        conceptName={activeConceptDrawer}
        onClose={() => setActiveConceptDrawer(null)}
        onAskCopilot={(prompt, concept) => triggerCopilotPrompt(prompt, concept)}
      />

      {/* NeetCode Pattern Masterclass Drawer */}
      <PatternMasterclassDrawer
        patternName={activePatternDrawer}
        allDsaQuestions={allDsaQuestions}
        solvedQuestionIds={progress.solvedQuestionIds}
        onClose={() => setActivePatternDrawer(null)}
        onOpenQuestion={openQuestionInWorkspace}
        onAskCopilot={(prompt) => triggerCopilotPrompt(prompt)}
      />

      {/* Floating Bottom-Right Quick Dock & AI Copilot ⌘J Pill (hidden in full-screen workspace) */}
      {!globalAgentOpen && !isWorkspaceOpen && (
        <div className="fixed bottom-4 right-4 z-40 flex items-center gap-2 max-w-[calc(100vw-24px)]">
          <div className="clay-card px-2 py-1.5 flex items-center gap-1 rounded-full">
            <button
              type="button"
              onClick={() => navigateTab('dashboard')}
              title="Dashboard Bento"
              aria-label="Go to Dashboard Bento"
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                activeTab === 'dashboard'
                  ? 'bg-accent/15 text-accent'
                  : 'text-muted hover:text-primary hover:bg-secondary'
              }`}
            >
              <LayoutDashboard className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleVoiceAssist}
              title={voiceActive ? 'Stop Voice Assist' : 'Read Aloud / Voice Assist'}
              aria-label="Toggle Voice Assist"
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                voiceActive
                  ? 'bg-accent text-accent-contrast'
                  : 'text-muted hover:text-primary hover:bg-secondary'
              }`}
            >
              <Volume2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => navigateTab('calendar')}
              title="Master Calendar"
              aria-label="Open Master Calendar"
              className={`relative w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                activeTab === 'calendar'
                  ? 'bg-accent/15 text-accent'
                  : 'text-muted hover:text-primary hover:bg-secondary'
              }`}
            >
              <CalendarDays className="w-4 h-4" />
              {dueSm2Items.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-accent text-accent-contrast text-[9px] font-mono font-bold flex items-center justify-center tabular-nums">
                  {dueSm2Items.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setCareerSubTab('google-de');
                navigateTab('career-tracks');
              }}
              title="Explore Career Tracks"
              aria-label="Explore Career Tracks"
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                activeTab === 'career-tracks'
                  ? 'bg-accent/15 text-accent'
                  : 'text-muted hover:text-primary hover:bg-secondary'
              }`}
            >
              <Compass className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (activeTab === 'shortcuts') {
                  navigateTab(lastNonShortcutsTabRef.current || 'dashboard');
                } else {
                  navigateTab('shortcuts');
                }
              }}
              title="Keyboard Shortcuts (?)"
              aria-label="Open Keyboard Shortcuts Page"
              className={`w-8 h-8 rounded-full font-mono text-xs font-extrabold flex items-center justify-center transition-colors cursor-pointer ${
                activeTab === 'shortcuts'
                  ? 'bg-accent/15 text-accent'
                  : 'text-muted hover:text-primary hover:bg-secondary'
              }`}
            >
              ?
            </button>
          </div>

          <button
            type="button"
            onClick={() => setGlobalAgentOpen(true)}
            aria-label="Open AI Copilot Global Agent"
            className="clay-btn-coral px-4 py-2.5 text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Copilot</span>
            <span className="px-1.5 py-0.5 rounded border border-current/25 bg-black/10 font-mono text-[10px] leading-none">
              ⌘J
            </span>
          </button>
        </div>
      )}

      {/* Right Slide-Over Global Workspace AI Agent Drawer */}
      <AnimatePresence>
        {globalAgentOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px]"
            onClick={() => setGlobalAgentOpen(false)}
          >
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl h-full bg-canvas border-l border-subtle p-4 sm:p-5 shadow-2xl flex flex-col"
            >
              <WorkspaceAgentView
                variant="drawer"
                progress={progress}
                queuedPrompt={queuedGlobalAgentPrompt}
                onConsumeQueuedPrompt={() => setQueuedGlobalAgentPrompt(null)}
                onCloseDrawer={() => setGlobalAgentOpen(false)}
                onExecuteAction={handleExecuteWorkspaceAgentAction}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
