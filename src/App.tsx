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
  AiProviderSettings,
  ArchEdge,
  ArchNode,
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
  Sm2ReviewItem,
  StudyConfidenceTag,
  StudyNote,
  ThemeId,
  ThemeSchedulerConfig,
  TrackId,
  UserProgressState,
} from './types/platform';
import {
  addDiscussionComment,
  addGeneratedDsaQuestion,
  addMistakeLog,
  addStudyNote,
  DEFAULT_DARK_THEME_ID,
  DEFAULT_THEME_ID,
  deleteCarlStory,
  deleteJobApplication,
  deleteMistakeLog,
  deleteStudyNote,
  exportProgressJson,
  FEATURED_CLAY_THEME_IDS,
  FONT_PRESETS,
  getDefaultTargetInterviewDate,
  getResolvedQuestionStatus,
  getScheduledThemeForHour,
  loadFontPreset,
  loadProgress,
  loadProviderSettings,
  loadTheme,
  loadThemeScheduler,
  markMcqBriefingRead,
  markProblemGuideRead,
  markQuestBriefingRead,
  recordMcqAnswer,
  recordMockAttempt,
  recordQuestionSubmission,
  resetAllProgress,
  resetMcqSetProgress,
  saveCarlStory,
  saveCloudStagesConfig,
  saveFontPreset,
  saveLastActiveContext,
  saveProviderSettings,
  saveTheme,
  saveThemeScheduler,
  setQuestionConfidence,
  setQuestionStatus,
  setStudyPlanHorizon,
  THEME_OPTIONS,
  toggleCareerStage,
  toggleKnowledgeBookmark,
  toggleStudyPlanTask,
  updateDailyTarget,
  upsertJobApplication,
} from './utils/storage';
import { QuestLevelContext } from './data/questBriefings';
import { getProblemStudySession } from './data/problemStudySessions';
import { DashboardView } from './components/DashboardView';
import { StudyPlanView } from './components/StudyPlanView';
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
import { StudyCopilotDrawer, CopilotContextSnapshot } from './components/StudyCopilotDrawer';
import { ThemeStudioModal } from './components/ThemeStudioModal';
import { ThemeSwitcherPopover } from './components/ThemeSwitcherPopover';
import { IdeWorkspace } from './components/workspaces/IdeWorkspace';
import { ArchitectureWorkspace } from './components/workspaces/ArchitectureWorkspace';
import { ModelingWorkspace } from './components/workspaces/ModelingWorkspace';
import { ConceptualWorkspace } from './components/workspaces/ConceptualWorkspace';
import { AnimatedConceptDiagram } from './components/visuals/AnimatedConceptDiagram';
import {
  ArrowLeft,
  Bell,
  Bookmark,
  BookOpen,
  Boxes,
  Briefcase,
  Building2,
  CalendarClock,
  Check,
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
  HardDrive,
  Layers,
  LayoutDashboard,
  Lightbulb,
  Menu,
  Moon,
  Palette,
  Search,
  Snowflake,
  Sparkles,
  Sun,
  Terminal,
  Trophy,
  Type,
  User,
  Workflow,
  X,
} from 'lucide-react';

type AppTab =
  | 'dashboard'
  | 'study-plan'
  | 'career-tracks'
  | 'bank'
  | 'leetneet'
  | 'companywise'
  | 'role-mcqs'
  | 'assessments'
  | 'tracker-notes'
  | 'quests'
  | 'mcq'
  | 'workspace';

type WorkspaceReturnTab =
  | 'dashboard'
  | 'study-plan'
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
  'study-plan': 'Study Plan (30 / 60 / 90 Days)',
  'career-tracks': 'Career Tracks & Role Maps',
  bank: 'Technical Modules',
  leetneet: 'LeetNeet (53) Coding Set',
  companywise: 'CompanyWise Interview Banks',
  'role-mcqs': '100 Role MCQs & Drills',
  assessments: 'Mock Interviews & Revision',
  'tracker-notes': 'Job Tracker, JD Analyzer & Notes',
  quests: 'Google Cloud DE Quest Roadmap',
  mcq: 'Topic MCQ Bank',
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
    color: '#38BDF8',
    icon: Database,
  },
  {
    id: 'mod-python',
    trackId: 'python',
    title: 'Python',
    subtitle: 'Coding Practice',
    color: '#34D399',
    icon: Terminal,
  },
  {
    id: 'mod-dsa',
    trackId: 'leetneet',
    title: 'DSA',
    subtitle: 'Problems & Patterns',
    color: '#A78BFA',
    icon: Code2,
  },
  {
    id: 'mod-modeling',
    trackId: 'modeling',
    title: 'Data Modelling',
    subtitle: 'Design & Model',
    color: '#EC4899',
    icon: Boxes,
  },
  {
    id: 'mod-sysdesign',
    trackId: 'sysdesign',
    title: 'System Design',
    subtitle: 'Build Big',
    color: '#F59E0B',
    icon: Layers,
  },
  {
    id: 'mod-concepts',
    trackId: 'concepts',
    title: 'DE Concepts',
    subtitle: 'Core Concepts',
    color: '#8B5CF6',
    icon: Lightbulb,
  },
  {
    id: 'mod-cloud',
    trackId: 'cloud',
    title: 'Cloud',
    subtitle: 'AWS · GCP · Azure',
    color: '#22D3EE',
    icon: Cloud,
  },
  {
    id: 'mod-snowflake',
    trackId: 'snowflake',
    title: 'Snowflake',
    subtitle: 'Hands-on & Concepts',
    color: '#60A5FA',
    icon: Snowflake,
  },
  {
    id: 'mod-databricks',
    trackId: 'databricks',
    title: 'Databricks',
    subtitle: 'Spark & Lakehouse',
    color: '#FB923C',
    icon: Cpu,
  },
  {
    id: 'mod-more',
    trackId: 'dataops',
    title: 'More Topics',
    subtitle: '(Airflow, dbt, etc.)',
    color: '#F472B6',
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
  if (clean.length !== 6) return '224, 109, 83';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `${r}, ${g}, ${b}`;
}

function srgbToLinear(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function getRelativeLum(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 0.2;
  const r = srgbToLinear(parseInt(clean.slice(0, 2), 16));
  const g = srgbToLinear(parseInt(clean.slice(2, 4), 16));
  const b = srgbToLinear(parseInt(clean.slice(4, 6), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function getAccentContrast(hex: string): string {
  const lum = getRelativeLum(hex);
  const whiteContrast = 1.05 / (lum + 0.05);
  const darkContrast = (lum + 0.05) / 0.065;
  return darkContrast > whiteContrast ? '#1E1216' : '#FFFFFF';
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

export default function App() {
  const [schedulerConfig, setSchedulerConfig] = useState<ThemeSchedulerConfig>(() =>
    loadThemeScheduler()
  );
  const [theme, setTheme] = useState<ThemeId>(() => {
    const cfg = loadThemeScheduler();
    if (cfg.enabled) {
      return getScheduledThemeForHour(new Date().getHours(), cfg);
    }
    return loadTheme();
  });
  const [previewTheme, setPreviewTheme] = useState<ThemeId | null>(null);
  const [showThemeMenu, setShowThemeMenu] = useState(false);
  const [showThemePopover, setShowThemePopover] = useState(false);
  const [studioInitialTab, setStudioInitialTab] = useState<'themes' | 'fonts' | 'backup'>('themes');
  const [showProgressPopover, setShowProgressPopover] = useState(false);
  const [showNotificationsPopover, setShowNotificationsPopover] = useState(false);
  const [showMoreTopics, setShowMoreTopics] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [avatarImgFailed, setAvatarImgFailed] = useState(false);
  const [fontPreset, setFontPreset] = useState<FontPreset>(() => loadFontPreset());

  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [careerSubTab, setCareerSubTab] = useState<'tier1' | 'google-de' | 'google-ce'>('tier1');
  const [roleMcqInitialMode, setRoleMcqInitialMode] = useState<'de-100' | 'ce-100' | 'track-mcqs'>(
    'de-100'
  );
  const [selectedTrackId, setSelectedTrackId] = useState<TrackId>('sql');

  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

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
  const [providerSettings, setProviderSettings] = useState<AiProviderSettings>(() =>
    loadProviderSettings()
  );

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
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [queuedCopilotPrompt, setQueuedCopilotPrompt] = useState<string | null>(null);

  const effectiveTheme = previewTheme || theme;
  const previewThemeMeta = useMemo(
    () => (previewTheme ? THEME_OPTIONS.find((t) => t.id === previewTheme) || null : null),
    [previewTheme]
  );

  const activeFontMeta = useMemo(
    () => FONT_PRESETS.find((f) => f.id === fontPreset) || FONT_PRESETS[0],
    [fontPreset]
  );

  // Sync active theme live into CSS custom properties + html.dark
  useEffect(() => {
    const root = document.documentElement;
    const meta = THEME_OPTIONS.find((t) => t.id === effectiveTheme) || THEME_OPTIONS[0];
    root.classList.toggle('dark', meta.isDark);
    root.setAttribute('data-theme', effectiveTheme);

    const accentRgb = hexToRgbString(meta.accent);
    const rimHighlight = meta.isDark
      ? 'rgba(255, 255, 255, 0.08)'
      : 'rgba(255, 255, 255, 0.78)';
    const rimOuter = meta.isDark
      ? 'rgba(0, 0, 0, 0.38)'
      : 'rgba(155, 132, 106, 0.12)';
    const outerFrame =
      meta.outerFrame || shiftHexBrightness(meta.surface, meta.isDark ? -6 : -8);
    const stripBg = meta.stripBg || meta.sidebar;

    // Core 5 Theme Tokens Requested (--bg-canvas, --color-primary, --color-secondary, --color-text, --color-accent)
    root.style.setProperty('--bg-canvas', meta.canvas);
    root.style.setProperty('--color-primary', meta.primaryColor);
    root.style.setProperty('--color-secondary', meta.secondaryColor);
    root.style.setProperty('--color-text', meta.text);
    root.style.setProperty('--color-accent', meta.accent);

    // Exact Reference & Clay Custom Properties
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
    root.style.setProperty('--explore-contrast', getAccentContrast(meta.secondaryAccent));
    root.style.setProperty('--ink', meta.text);
    root.style.setProperty('--muted', meta.textSecondary);
    root.style.setProperty('--shadow', meta.shadow);
    root.style.setProperty('--rim-highlight', rimHighlight);
    root.style.setProperty('--rim-outer', rimOuter);

    // Semantic Mirror Tokens for Shared Sub-Components
    root.style.setProperty('--bg-frame', meta.frame);
    root.style.setProperty('--bg-surface', meta.surface);
    root.style.setProperty('--bg-elevated', meta.elevated);
    root.style.setProperty('--bg-sidebar', meta.sidebar);
    root.style.setProperty('--bg-secondary', meta.secondary);
    root.style.setProperty(
      '--bg-editor',
      meta.isDark
        ? shiftHexBrightness(meta.frame, -4)
        : shiftHexBrightness(meta.chartBg, 2)
    );
    root.style.setProperty('--bg-hero', meta.heroBg);
    root.style.setProperty('--bg-kpi-1', meta.kpi1);
    root.style.setProperty('--bg-kpi-2', meta.kpi2);
    root.style.setProperty('--bg-kpi-3', meta.kpi3);
    root.style.setProperty('--bg-kpi-4', meta.kpi4);
    root.style.setProperty('--border-subtle', meta.border);
    root.style.setProperty('--text-primary', meta.text);
    root.style.setProperty('--text-secondary', meta.textSecondary);
    root.style.setProperty('--text-muted', meta.textSecondary);
    root.style.setProperty('--accent-primary', meta.accent);
    root.style.setProperty(
      '--accent-hover',
      shiftHexBrightness(meta.accent, meta.isDark ? 12 : -14)
    );
    const accentLum = getRelativeLum(meta.accent);
    const accentInk = meta.isDark
      ? accentLum < 0.25
        ? shiftHexBrightness(meta.accent, 34)
        : meta.accent
      : accentLum > 0.26
      ? shiftHexBrightness(meta.accent, -52)
      : meta.accent;
    root.style.setProperty('--accent-ink', accentInk);
    root.style.setProperty('--accent-secondary', meta.secondaryAccent);
    root.style.setProperty('--accent-contrast', getAccentContrast(meta.accent));
    root.style.setProperty('--accent-rgb', accentRgb);
    root.style.setProperty(
      '--accent-glow',
      `rgba(${accentRgb}, ${meta.isDark ? 0.34 : 0.26})`
    );
  }, [effectiveTheme]);

  useEffect(() => {
    saveTheme(theme);
  }, [theme]);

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
      setTheme((prev) => (prev === target ? prev : target));
    };
    const timer = window.setInterval(checkSchedule, 60000);
    return () => window.clearInterval(timer);
  }, [schedulerConfig]);

  const cancelStudyVoice = useCallback(() => {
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
      setShowNotificationsPopover(false);
      setShowThemePopover(false);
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
      sourceTab?: WorkspaceReturnTab;
    }
  ) => {
    cancelStudyVoice();
    const resolvedSourceTab: WorkspaceReturnTab =
      options?.sourceTab ||
      (activeTab === 'companywise'
        ? 'companywise'
        : activeTab === 'leetneet'
        ? 'leetneet'
        : activeTab === 'study-plan'
        ? 'study-plan'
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
    setWorkspaceMode('solve');
    setSolutionApproachIdx(0);
    setShowSubmissionsAndNotes(false);
    setDiscussionInput('');
    setActiveQuestion(q);
    setCodeBuffer(q.starterCode || '');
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
    setQueuedCopilotPrompt(prompt);
    setCopilotOpen(true);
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

  const copilotContext: CopilotContextSnapshot = useMemo(() => {
    const effectiveTrackId =
      activeTab === 'mcq' || activeTab === 'role-mcqs'
        ? mcqTrackId
        : activeTab === 'leetneet'
        ? 'leetneet'
        : selectedTrackId;
    const trackMeta = TRACKS.find((t) => t.id === effectiveTrackId);
    const dataset = activeQuestion.datasetId ? DATASETS[activeQuestion.datasetId] : undefined;
    const isWorkspace = activeTab === 'workspace';
    const isMcq = (activeTab === 'mcq' || activeTab === 'role-mcqs') && activeMcqQuestion && activeMcqSet;

    return {
      view:
        ROUTE_TITLES[activeTab] ||
        `${activeQuestion.workspaceType.toUpperCase()} Practice Workspace`,
      trackName: trackMeta?.name,
      questionTitle: isWorkspace
        ? activeQuestion.title
        : isMcq
        ? `Set #${String(activeMcqSet.setNumber).padStart(2, '0')} Q${String(
            activeMcqQuestion.numberInSet
          ).padStart(2, '0')}: ${activeMcqSet.title}`
        : undefined,
      questionPrompt: isWorkspace
        ? activeQuestion.prompt
        : isMcq
        ? activeMcqQuestion.scenarioPrompt
        : undefined,
      concept:
        activeConceptDrawer ||
        (isWorkspace
          ? activeQuestion.concept
          : isMcq
          ? activeMcqQuestion.conceptTag
          : undefined),
      tableSchemas: dataset ? dataset.ddl : undefined,
      codeBuffer:
        isWorkspace && activeQuestion.workspaceType === 'ide'
          ? codeBuffer
          : isWorkspace && activeQuestion.workspaceType === 'conceptual'
          ? conceptualBuffer
          : isMcq && activeMcqQuestion.codeSnippet
          ? activeMcqQuestion.codeSnippet
          : undefined,
      diagramSummary:
        isWorkspace && activeQuestion.workspaceType === 'architecture'
          ? `Nodes: ${archNodes.map((n) => n.label).join(', ') || 'None'} | Flows: ${archEdges.length}`
          : isWorkspace && activeQuestion.workspaceType === 'modeling'
          ? `Tables: ${schemaTables.map((t) => `${t.tableType} ${t.name}`).join(', ')}`
          : undefined,
    };
  }, [
    activeTab,
    selectedTrackId,
    mcqTrackId,
    activeQuestion,
    activeMcqQuestion,
    activeMcqSet,
    activeConceptDrawer,
    codeBuffer,
    conceptualBuffer,
    archNodes,
    archEdges,
    schemaTables,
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

  const renderSidebarBody = () => (
    <div className="flex flex-col h-full justify-between gap-4">
      <div className="space-y-4">
        {/* Top Centered Circular Avatar + Greeting (image_35cea2.jpg Reference) */}
        <div className="pt-2 pb-1 flex flex-col items-center text-center">
          <div
            className="w-[68px] h-[68px] rounded-full p-1 overflow-hidden shrink-0 border border-[var(--rim-highlight)]"
            style={{
              backgroundColor: 'var(--bg-hero)',
              boxShadow: 'var(--clay-shadow-pill)',
            }}
          >
            {!avatarImgFailed ? (
              <img
                src="/src/assets/images/avatar_divya_3d_1796571379183.jpg"
                alt="Divya 3D clay avatar"
                referrerPolicy="no-referrer"
                onError={() => setAvatarImgFailed(true)}
                className="w-full h-full object-cover rounded-full"
              />
            ) : (
              <div className="w-full h-full rounded-full flex items-center justify-center bg-accent text-accent-contrast font-display font-extrabold text-lg">
                D
              </div>
            )}
          </div>
          <div className="mt-2.5 font-display text-[13.5px] font-extrabold text-primary">
            Hi, Divya! 👋
          </div>
        </div>

        {/* Clean Vertical Stack of Navigation Items (12px–13px, Raised #FFFDF9 Pill) */}
        <nav aria-label="Workspace Views" className="space-y-1">
          {[
            {
              id: 'dashboard' as AppTab,
              label: 'Dashboard',
              icon: LayoutDashboard,
              active: activeTab === 'dashboard',
            },
            {
              id: 'study-plan' as AppTab,
              label: 'Study Plan',
              icon: CalendarClock,
              active: activeTab === 'study-plan',
            },
            {
              id: 'career-tracks' as AppTab,
              label: 'Career Tracks',
              icon: Compass,
              active: activeTab === 'career-tracks',
            },
            {
              id: 'companywise' as AppTab,
              label: 'CompanyWise',
              icon: Building2,
              active:
                activeTab === 'companywise' ||
                (activeTab === 'workspace' && workspaceReturnTab === 'companywise'),
            },
            {
              id: 'role-mcqs' as AppTab,
              label: '100 Role MCQs',
              icon: BookOpen,
              active: activeTab === 'role-mcqs' || activeTab === 'mcq',
            },
            {
              id: 'assessments' as AppTab,
              label: 'Mocks & SM-2',
              icon: Trophy,
              active: activeTab === 'assessments',
            },
            {
              id: 'tracker-notes' as AppTab,
              label: 'Jobs & Notes',
              icon: Briefcase,
              active: activeTab === 'tracker-notes',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTab(item.id)}
                className={`w-full px-3 py-2 text-left text-[12.5px] flex items-center gap-2.5 transition-all cursor-pointer ${
                  item.active
                    ? 'clay-nav-active font-bold text-primary'
                    : 'rounded-full border border-transparent text-muted hover:bg-elevated/45 hover:text-primary font-semibold'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    item.active ? 'text-accent' : 'text-muted'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Practice Modules — Compact Core Modules */}
        <div className="pt-2.5 border-t border-black/5 dark:border-white/10 space-y-1">
          <div className="px-2.5 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-muted">
            Modules
          </div>

          <div className="space-y-0.5">
            {SIDEBAR_CORE_MODULES.map((mod) => {
              const Icon = mod.icon;
              const isMoreActive =
                mod.isMoreTopics &&
                activeTab === 'bank' &&
                MORE_TOPIC_ITEMS.some((m) => m.trackId === selectedTrackId);
              const isSelected = mod.isMoreTopics
                ? showMoreTopics || isMoreActive
                : (mod.trackId === 'leetneet' &&
                    (activeTab === 'leetneet' ||
                      (activeTab === 'workspace' && workspaceReturnTab === 'leetneet'))) ||
                  (activeTab === 'bank' && selectedTrackId === mod.trackId) ||
                  (activeTab === 'workspace' &&
                    workspaceReturnTab === 'bank' &&
                    activeQuestion.trackId === mod.trackId);

              return (
                <div key={mod.id}>
                  <button
                    type="button"
                    onClick={() => {
                      if (mod.isMoreTopics) {
                        setShowMoreTopics((v) => !v);
                      } else {
                        handleSelectTrack(mod.trackId);
                      }
                    }}
                    className={`w-full px-2.5 py-1.5 text-left flex items-center justify-between gap-2 transition-all cursor-pointer ${
                      isSelected
                        ? 'clay-nav-active font-bold text-primary'
                        : 'rounded-full border border-transparent text-muted hover:bg-elevated/45 hover:text-primary font-semibold'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-5 h-5 rounded-md flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: `${mod.color}24`,
                          color: mod.color,
                        }}
                      >
                        <Icon className="w-3 h-3" />
                      </span>
                      <span className="text-[12px] truncate">{mod.title}</span>
                    </span>
                    {mod.isMoreTopics ? (
                      showMoreTopics ? (
                        <ChevronUp className="w-3 h-3 text-muted shrink-0" />
                      ) : (
                        <ChevronDown className="w-3 h-3 text-muted shrink-0" />
                      )
                    ) : null}
                  </button>

                  {mod.isMoreTopics && showMoreTopics && (
                    <div className="mt-1 ml-2.5 pl-2 border-l border-subtle space-y-0.5">
                      {MORE_TOPIC_ITEMS.map((sub) => {
                        const subActive = activeTab === 'bank' && selectedTrackId === sub.trackId;
                        return (
                          <button
                            key={sub.trackId}
                            type="button"
                            onClick={() => handleSelectTrack(sub.trackId)}
                            className={`w-full px-2 py-1 rounded-full text-left text-[11px] flex items-center justify-between gap-1.5 cursor-pointer ${
                              subActive
                                ? 'bg-elevated text-accent font-bold'
                                : 'text-muted hover:text-primary hover:bg-elevated/40'
                            }`}
                          >
                            <span className="truncate">{sub.label}</span>
                            <span className="text-[9px] font-mono text-muted shrink-0">
                              {sub.badge}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Pastel Peach Card (#F9D5BD) with 3D Gold Crown at Top Center */}
      <div className="clay-banner px-3.5 py-4 text-center space-y-2">
        <GoldCrown3DSvg />
        <div className="font-display text-[13px] font-extrabold text-primary pt-0.5">
          Google Ready Sprint
        </div>
        <p className="text-[10.5px] font-medium text-muted leading-snug tabular-nums">
          {sprintDaysLeft}d to target · {progress.solvedQuestionIds.length} solved
        </p>
        <button
          type="button"
          onClick={() => navigateTab('study-plan')}
          className="clay-btn-coral w-full py-2 px-3 text-[11.5px] font-bold flex items-center justify-center gap-1.5 cursor-pointer mt-1"
        >
          <span>{studyHorizon}-Day Plan</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="app-viewport text-primary transition-colors duration-200">
      {(showProgressPopover || showNotificationsPopover || showThemePopover) && (
        <div
          aria-hidden="true"
          onClick={() => {
            setShowProgressPopover(false);
            setShowNotificationsPopover(false);
            setShowThemePopover(false);
          }}
          className="fixed inset-0 z-20"
        />
      )}

      {/* Mobile Slide-Out Sidebar Drawer */}
      <AnimatePresence>
        {mobileSidebarOpen && (
          <div className="fixed inset-0 z-50 min-[761px]:hidden flex">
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
              className="relative z-10 w-[236px] max-w-[85vw] h-full p-3.5 clay-sidebar rounded-none rounded-r-[36px] overflow-y-auto"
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
              {renderSidebarBody()}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <div className="app-shell">
        {/* Desktop Persistent Left Sidebar (204px, 28px radius, #DCE7E0) */}
        <aside className="app-aside-desktop clay-sidebar p-3.5 flex flex-col">
          {renderSidebarBody()}
        </aside>

        {/* Right Main Column */}
        <div className="app-main">
          {/* Top Header Row (Exact image_35cea2.jpg: Left Title + Search Pill + 2 Mint-Sage Circle Buttons) */}
          <header className="px-0.5 py-0.5 flex flex-wrap items-center justify-between gap-3 z-30">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Open navigation menu"
                className="min-[761px]:hidden clay-icon-btn shrink-0 cursor-pointer"
              >
                <Menu className="w-4 h-4" />
              </button>
              <h1 className="font-display text-xl sm:text-[22px] font-extrabold text-primary tracking-tight truncate">
                {activeTab === 'workspace' ? activeQuestion.title : ROUTE_TITLES[activeTab]}
              </h1>
            </div>

            <div className="flex items-center gap-2.5 flex-1 justify-end min-w-[220px]">
              {/* Search Pill (#FFFDF9) */}
              <div className="relative flex-1 max-w-[270px] min-w-[150px]">
                <div className="clay-search-pill flex items-center gap-2 px-3.5 py-2">
                  <Search className="w-3.5 h-3.5 text-muted shrink-0" />
                  <input
                    type="text"
                    value={globalSearchQuery}
                    onFocus={() => setSearchFocused(true)}
                    onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
                    onChange={(e) => setGlobalSearchQuery(e.target.value)}
                    placeholder="Search SQL, Python, #..."
                    className="w-full bg-transparent text-xs text-primary placeholder:text-muted focus:outline-none"
                  />
                  {globalSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setGlobalSearchQuery('')}
                      aria-label="Clear search"
                      className="text-muted hover:text-primary"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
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

              {/* Header Controls: Live Pink Light/Dark Toggle + 22-Theme Selector + Notifications + Profile */}
              <div className="flex items-center gap-2 shrink-0">
                <ThemeSwitcherPopover
                  isOpen={showThemePopover}
                  onToggle={() => {
                    setShowThemePopover((v) => !v);
                    setShowNotificationsPopover(false);
                    setShowProgressPopover(false);
                  }}
                  onClose={() => setShowThemePopover(false)}
                  activeTheme={theme}
                  previewTheme={previewTheme}
                  onSelectTheme={(tid) => {
                    setPreviewTheme(null);
                    setTheme(tid);
                  }}
                  onOpenStudio={openAppearanceStudio}
                />

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setShowNotificationsPopover((v) => !v);
                      setShowProgressPopover(false);
                      setShowThemePopover(false);
                    }}
                    aria-label="Study Reminders and Revisions"
                    className="clay-icon-btn relative cursor-pointer"
                  >
                    <Bell className="w-4 h-4 text-primary" />
                    {totalNotificationsCount > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-accent text-white text-[9.5px] font-mono font-bold flex items-center justify-center tabular-nums shadow-xs">
                        {totalNotificationsCount}
                      </span>
                    )}
                  </button>

                  {showNotificationsPopover && (
                    <div className="absolute right-0 mt-2.5 w-80 max-h-[75vh] overflow-y-auto clay-card z-40 p-4 space-y-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-display font-extrabold text-sm text-primary">
                          Due Revisions &amp; Reminders
                        </span>
                        <button
                          type="button"
                          onClick={() => navigateTab('assessments')}
                          className="text-[11px] font-bold text-accent hover:underline cursor-pointer"
                        >
                          Open Queue
                        </button>
                      </div>

                      {dueSm2Items.length === 0 && statusSummary.revisitQuestions.length === 0 ? (
                        <div className="clay-inset p-3 text-center text-muted">
                          All caught up! Zero overdue spaced-repetition reviews right now.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {dueSm2Items.slice(0, 4).map((item) => (
                            <button
                              key={item.itemId}
                              type="button"
                              onClick={() => {
                                setShowNotificationsPopover(false);
                                handleStartSm2Review(item);
                              }}
                              className="w-full text-left clay-inset p-2.5 hover:border-accent/60 transition-colors cursor-pointer"
                            >
                              <div className="font-bold text-primary truncate">{item.title}</div>
                              <div className="text-[10px] font-semibold text-accent mt-0.5">
                                Due {item.nextReviewDate} · {item.reason}
                              </div>
                            </button>
                          ))}
                          {statusSummary.revisitQuestions.slice(0, 3).map((q) => (
                            <button
                              key={q.id}
                              type="button"
                              onClick={() => {
                                setShowNotificationsPopover(false);
                                openQuestionInWorkspace(q);
                              }}
                              className="w-full text-left clay-inset p-2.5 hover:border-accent/60 transition-colors cursor-pointer"
                            >
                              <div className="font-bold text-primary truncate">{q.title}</div>
                              <div className="text-[10px] font-semibold text-accent mt-0.5">
                                Status: Needs Revision · Jump to Solve
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* User Profile Circle Button (Opens Progress, 20 Themes, 20 Fonts, & Local Backup) */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setShowProgressPopover((v) => !v);
                      setShowNotificationsPopover(false);
                      setShowThemePopover(false);
                    }}
                    aria-label="Profile, Themes & Progress Menu"
                    aria-expanded={showProgressPopover}
                    className="clay-icon-btn relative cursor-pointer"
                  >
                    <User className="w-4 h-4 text-primary" />
                  </button>

                  {showProgressPopover && (
                    <div className="absolute right-0 mt-2.5 w-80 max-h-[82vh] overflow-y-auto clay-card z-40 p-4 space-y-3 text-xs">
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-subtle">
                        <div>
                          <div className="font-display font-extrabold text-sm text-primary">
                            Divya · Progress &amp; Studio
                          </div>
                          <div className="text-[10.5px] text-muted tabular-nums">
                            {progress.streakDays}d streak ·{' '}
                            {activeThemeMeta.name
                              .replace(' (Default Light)', '')
                              .replace(' (Default Dark)', '')}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setPreviewTheme(null);
                            setTheme(
                              activeThemeMeta.isDark ? DEFAULT_THEME_ID : DEFAULT_DARK_THEME_ID
                            );
                          }}
                          title={
                            activeThemeMeta.isDark
                              ? 'Switch to Pink Light (Soft Blush Pink)'
                              : 'Switch to Pink Dark (Pink & Midnight)'
                          }
                          className="clay-pill px-2.5 py-1 text-[10.5px] font-bold text-primary inline-flex items-center gap-1 cursor-pointer"
                        >
                          {activeThemeMeta.isDark ? (
                            <>
                              <Sun className="w-3 h-3 text-amber-400" />
                              <span>Pink Light</span>
                            </>
                          ) : (
                            <>
                              <Moon className="w-3 h-3 text-accent" />
                              <span>Pink Dark</span>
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
                          <div className="text-[10px] font-semibold text-muted mt-0.5">
                            Revisit
                          </div>
                        </div>
                        <div className="clay-inset p-2">
                          <div className="font-mono font-extrabold text-sm text-sky-700 dark:text-sky-400">
                            {statusSummary.mastered}
                          </div>
                          <div className="text-[10px] font-semibold text-muted mt-0.5">
                            Mastered
                          </div>
                        </div>
                      </div>

                      {/* Study Tools */}
                      <div className="space-y-1.5">
                        <div className="px-1 text-[10px] font-bold uppercase tracking-wider text-muted">
                          Study Tools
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
                              setCopilotOpen(true);
                            }}
                            className="clay-inset text-left px-2.5 py-2 hover:border-accent/60 text-primary font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <Sparkles className="w-3 h-3 text-accent" />
                            <span>Study Copilot</span>
                          </button>
                        </div>
                      </div>

                      {/* Appearance & Typography (20 Themes & 20 Fonts) */}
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
                                  background: `linear-gradient(135deg, ${meta.sidebar} 0%, ${meta.heroBg} 55%, ${meta.accent} 100%)`,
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

                      {/* 100% Local Persistence & JSON Backup */}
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
            </div>
          </header>

          {/* Main Content Container */}
          <main className="flex-1 w-full pb-6">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              >
                {activeTab === 'dashboard' && (
                  <DashboardView
                    progress={progress}
                    activeTrackId={selectedTrackId}
                    activeBankPage={bankFilters.page}
                    onSelectTrack={handleSelectTrack}
                    onOpenStudyPlan={() => navigateTab('study-plan')}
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
                    onOpenQuestion={(q, sourceTab) =>
                      openQuestionInWorkspace(q, { sourceTab: sourceTab || 'dashboard' })
                    }
                    onOpenAssessments={() => {
                      setCustomMockOverride(null);
                      setActiveMockNumber(null);
                      navigateTab('assessments');
                    }}
                    onLaunchWeakSpotMock={handleLaunchWeakSpotMock}
                    onStartSm2Review={handleStartSm2Review}
                    onOpenTrackerNotes={() => navigateTab('tracker-notes')}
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

                    const handleSwitchMode = (nextMode: WorkspaceViewMode) => {
                      if (nextMode !== 'learn') {
                        cancelStudyVoice();
                      }
                      setWorkspaceMode(nextMode);
                    };

                    const switcherItems: Array<{ id: WorkspaceViewMode; label: string }> = [
                      { id: 'solve', label: 'Solve' },
                      { id: 'learn', label: 'Learn' },
                      { id: 'solution', label: 'Solution' },
                    ];

                    const backLabel =
                      workspaceReturnTab === 'companywise'
                        ? `Back to CompanyWise · Google (${getGoogleRoleSpec(companyRoleId).shortTitle})`
                        : workspaceReturnTab === 'leetneet'
                        ? 'Back to LeetNeet'
                        : workspaceReturnTab === 'study-plan'
                        ? 'Back to Study Plan'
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

                    return (
                      <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-2.5">
                            {activeQuestContext && (
                              <button
                                type="button"
                                onClick={() => navigateTab('quests')}
                                className="clay-pill px-3 py-1.5 text-xs font-semibold text-primary flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <ArrowLeft className="w-3.5 h-3.5 text-accent" />
                                Quest Roadmap
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={handleReturnFromWorkspace}
                              className="clay-pill px-3.5 py-1.5 text-xs font-semibold text-primary flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <ArrowLeft className="w-3.5 h-3.5 text-accent" />
                              <span>{backLabel}</span>
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <button
                              type="button"
                              disabled={activeIndex <= 0}
                              onClick={() => goNeighborQuestion(-1)}
                              className="clay-pill px-3 py-1.5 font-semibold disabled:opacity-40 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <ChevronLeft className="w-3.5 h-3.5" />
                              <span>Previous</span>
                            </button>
                            <span className="font-mono font-bold text-muted tabular-nums whitespace-nowrap px-1">
                              {activeIndex + 1} / {trackQuestions.length}
                            </span>
                            <button
                              type="button"
                              disabled={activeIndex >= trackQuestions.length - 1}
                              onClick={() => goNeighborQuestion(1)}
                              className="clay-pill px-3 py-1.5 font-semibold disabled:opacity-40 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <span>Next</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* 3-Tab Opened Question Header + 5-State Status & Bookmark */}
                        <div className="clay-card px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                          <div
                            role="tablist"
                            aria-label="Opened Question Mode Switcher"
                            className="flex flex-wrap items-center gap-1.5 text-xs font-bold"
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
                                  className={`px-4 py-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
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

                          <div className="flex flex-wrap items-center gap-2">
                            {activeQuestion.approachType && (
                              <span className="clay-pill px-3 py-1 text-[11px] font-bold text-primary whitespace-nowrap">
                                {activeQuestion.variantOfId ? 'Variant · ' : ''}
                                {activeQuestion.approachType}
                              </span>
                            )}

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
                              className="clay-pill px-3 py-1.5 text-[11px] font-bold text-primary focus:outline-none cursor-pointer"
                            >
                              {QUESTION_STATUS_OPTIONS.map((st) => (
                                <option key={st} value={st}>
                                  Status: {st}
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
                              className={`clay-pill px-3 py-1.5 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer ${
                                isBookmarked ? 'text-amber-700 dark:text-amber-400 border-amber-500/50' : ''
                              }`}
                            >
                              <Bookmark
                                className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`}
                              />
                              <span>{isBookmarked ? 'Bookmarked' : 'Bookmark'}</span>
                            </button>
                          </div>
                        </div>

                        <div className="space-y-4">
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
                                  onRecordSubmission={(passed, meta) =>
                                    handleRecordSubmission(activeQuestion, passed, meta)
                                  }
                                  isSolved={solvedSet.has(activeQuestion.id)}
                                  initialPlainTextDocMode={launchPlainTextDocMode}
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
                                        {combinedAlternateNames.join(' · ')}
                                      </p>
                                    )}
                                    {studySession.alternativePhrasings &&
                                      studySession.alternativePhrasings.length > 0 && (
                                        <p className="text-[11px] text-muted leading-relaxed">
                                          <span className="font-bold text-primary">
                                            Common Interviewer Phrasings:{' '}
                                          </span>
                                          {studySession.alternativePhrasings.join(' · ')}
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
                                              {activeApproach.intuition}
                                            </p>
                                            <ul className="space-y-1 text-muted">
                                              {activeApproach.walkthrough.map((w, wi) => (
                                                <li key={wi}>• {w}</li>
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
                                              {st.title}
                                            </div>
                                            <p className="text-muted mt-0.5 leading-relaxed">
                                              {st.detail}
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
        activeFont={fontPreset}
        onApplyFont={setFontPreset}
        schedulerConfig={schedulerConfig}
        onUpdateScheduler={setSchedulerConfig}
        progress={progress}
        onImportSuccess={(nextProgress, nextTheme, nextFont) => {
          setProgress(nextProgress);
          if (nextTheme) setTheme(nextTheme);
          if (nextFont) setFontPreset(nextFont);
        }}
        onResetProgress={() => {
          setProgress(resetAllProgress());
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

      {/* Slide-Over Study AI Copilot Drawer */}
      <StudyCopilotDrawer
        isOpen={copilotOpen}
        onClose={() => setCopilotOpen(false)}
        context={copilotContext}
        queuedPrompt={queuedCopilotPrompt}
        onConsumeQueuedPrompt={() => setQueuedCopilotPrompt(null)}
        savedNotes={progress.savedNotes}
        onPinNote={handlePinNote}
        onDeleteNote={handleDeleteNote}
        providerSettings={providerSettings}
        onSaveProviderSettings={(settings) => {
          const safe = saveProviderSettings(settings);
          setProviderSettings(safe);
        }}
        onOpenAppearanceStudio={() => openAppearanceStudio('themes')}
      />
    </div>
  );
}
