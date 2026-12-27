import { PORTFOLIO, type ProjectItem } from '@/data/portfolio';
import type { AppId, WindowParams } from '@/types/os';

export const EDITORIAL_LIGHT_TOKENS = {
  canvas: '#FAF9F5',
  surface: '#F3F1EA',
  surfaceHover: '#E7E4DA',
  ghost: '#F1EFE8',
  white: '#FFFFFF',
  ink: '#14151A',
  muted: '#525560',
  accent: '#003FAF',
  accentHover: '#002F87',
  accentTint: '#E3EDF8',
  hairline: '#E4E0D6',
  border: '#D8D3C6',
} as const;

export type EditorialLightTokens = typeof EDITORIAL_LIGHT_TOKENS;

export type ChibiId = 'yui' | 'mio' | 'ritsu' | 'mugi' | 'azusa';
export type ChibiHostId = ChibiId;
export type ChapterHostId = ChibiId | 'encore';
export type ChapterId = '01' | '02' | '03' | '04' | '05' | '06';
export type RecapChapterId = ChapterId;

export interface ChibiProfile {
  id: ChibiId;
  name: string;
  shortName: string;
  role: string;
  accentHex: string;
  recapSprite: string;
  fallbackSprite: string;
  sprites: {
    recap: string;
    fallback: string;
    frame1: string;
  };
  quotes: readonly [string, string, string];
  dialogues: readonly [string, string, string];
}

export type ChibiHostProfile = ChibiProfile;

export interface RecapChapterPalette {
  surface: string;
  accent: string;
  badgeBg: string;
  badgeText: string;
  border: string;
}

export interface RecapChapter {
  id: ChapterId;
  index: number;
  title: string;
  shortLabel: string;
  eyebrow: string;
  headline: string;
  subtitle: string;
  host: ChapterHostId;
  chibiId: ChibiId;
  durationMs: number;
  palette: RecapChapterPalette;
}

export type RecapChapterMeta = RecapChapter;

export interface RecapTechItem {
  name: string;
  category: 'Languages' | 'Web & Interactive UI' | 'Backend, Mobile & Tooling';
  note: string;
  projectSlug?: string;
}

export interface RecapTechCategory {
  id: 'languages' | 'web-ui' | 'backend-mobile';
  label: 'Languages' | 'Web & Interactive UI' | 'Backend, Mobile & Tooling';
  shortLabel: string;
  items: ReadonlyArray<RecapTechItem>;
}

export type RecapProject = ProjectItem;

export interface RecapTelemetryMetric {
  id: string;
  label: string;
  value: number;
  suffix?: string;
  caption: string;
  isLiveRepoCount?: boolean;
}

export interface RecapOsHighlight {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  action:
    | { kind: 'app'; appId: AppId; params?: WindowParams }
    | { kind: 'bios' };
}

const BASE = import.meta.env.BASE_URL;

function konRecapSpriteUrl(id: ChibiId): string {
  return `${BASE}sprites/kon/${id}-recap.png`;
}

function konFallbackSpriteUrl(id: ChibiId): string {
  return `${BASE}sprites/kon/${id}-1.png`;
}

function createChibiProfile(
  id: ChibiId,
  name: string,
  shortName: string,
  role: string,
  accentHex: string,
  quotes: readonly [string, string, string],
): ChibiProfile {
  const recapSprite = konRecapSpriteUrl(id);
  const fallbackSprite = konFallbackSpriteUrl(id);
  return {
    id,
    name,
    shortName,
    role,
    accentHex,
    recapSprite,
    fallbackSprite,
    sprites: {
      recap: recapSprite,
      fallback: fallbackSprite,
      frame1: fallbackSprite,
    },
    quotes,
    dialogues: quotes,
  };
}

export const CHIBI_PROFILES: Record<ChibiId, ChibiProfile> = {
  yui: createChibiProfile(
    'yui',
    'Yui Hirasawa',
    'Yui',
    'Intro & Opening Host',
    '#B45309',
    [
      "Welcome to Iqbal's Who Am I profile. Click anywhere on the stage or scrub chapters along the top.",
      'Press Space to pause, or click and hold on the open stage whenever something catches your eye.',
      'This interactive profile runs live inside Windows XP Luna with real browser state and zero external video.',
    ],
  ),
  mio: createChibiProfile(
    'mio',
    'Mio Akiyama',
    'Mio',
    'Telemetry & Metrics Host',
    '#003FAF',
    [
      'Every count on screen syncs from real GitHub data for @Levertize and the live OS registry.',
      'Eight featured builds spanning WebGL audio shaders, full-stack commerce, and native Android.',
      'Twenty-one working Windows XP applications are wired directly inside this browser session.',
    ],
  ),
  ritsu: createChibiProfile(
    'ritsu',
    'Ritsu Tainaka',
    'Ritsu',
    'Tech Arsenal Host',
    '#A16207',
    [
      'Select any technology badge to inspect which real build puts that tool to work.',
      'From custom GLSL shaders in AETHER to Jetpack Compose in KomiKu, the stack spans web and mobile.',
      'Switch between Languages, Web UI, and Backend tabs to explore all 25 core tools.',
    ],
  ),
  mugi: createChibiProfile(
    'mugi',
    'Tsumugi Kotobuki',
    'Mugi',
    'Featured Builds Host',
    '#BE185D',
    [
      'Select any featured build to inspect its overview or open its full case study inside IE6.',
      'Highlights range from 3D audio studios to regional sports systems for KONI Kabupaten Banyumas.',
      'Each build links straight to its public repository on GitHub under @Levertize.',
    ],
  ),
  azusa: createChibiProfile(
    'azusa',
    'Azusa Nakano',
    'Azusa',
    'XP OS Architecture Host',
    '#0369A1',
    [
      'Click any OS highlight to launch that real application immediately on the desktop.',
      'The 3-channel audio mixer, IndexedDB virtual drive, and Award BIOS Setup are all wired live.',
      'Drop local images onto the desktop to store lossless wallpapers right in your browser.',
    ],
  ),
};

export const CHIBI_HOSTS = CHIBI_PROFILES;

export const CHIBI_PROFILE_LIST: ReadonlyArray<ChibiProfile> = [
  CHIBI_PROFILES.yui,
  CHIBI_PROFILES.mio,
  CHIBI_PROFILES.ritsu,
  CHIBI_PROFILES.mugi,
  CHIBI_PROFILES.azusa,
];

export const CHIBI_HOST_LIST = CHIBI_PROFILE_LIST;

const EDITORIAL_CHAPTER_PALETTE: RecapChapterPalette = {
  surface: EDITORIAL_LIGHT_TOKENS.canvas,
  accent: EDITORIAL_LIGHT_TOKENS.accent,
  badgeBg: EDITORIAL_LIGHT_TOKENS.accentTint,
  badgeText: EDITORIAL_LIGHT_TOKENS.accent,
  border: EDITORIAL_LIGHT_TOKENS.hairline,
};

export const RECAP_CHAPTERS: ReadonlyArray<RecapChapter> = [
  {
    id: '01',
    index: 0,
    title: 'Intro',
    shortLabel: 'Intro',
    eyebrow: 'CHAPTER 01 / IDENTITY',
    headline: PORTFOLIO.profile.fullName,
    subtitle:
      'Informatics student at Universitas Muhammadiyah Purwokerto, Indonesia. Crafting web systems, database applications, mobile apps, and retro OS experiences.',
    host: 'yui',
    chibiId: 'yui',
    durationMs: 6000,
    palette: EDITORIAL_CHAPTER_PALETTE,
  },
  {
    id: '02',
    index: 1,
    title: 'Builder Telemetry',
    shortLabel: 'Stats',
    eyebrow: 'CHAPTER 02 / LIVE STATS',
    headline: 'Verified Builder Telemetry',
    subtitle:
      'Real counts synchronized from GitHub @Levertize, shipped repositories, core stack, and built-in XP OS modules.',
    host: 'mio',
    chibiId: 'mio',
    durationMs: 6000,
    palette: EDITORIAL_CHAPTER_PALETTE,
  },
  {
    id: '03',
    index: 2,
    title: 'Tech Arsenal',
    shortLabel: 'Stack',
    eyebrow: 'CHAPTER 03 / 25 CORE TOOLS',
    headline: 'Interactive Tech Arsenal',
    subtitle:
      'Inspect where Iqbal applies each language, framework, graphics engine, and backend tool across real builds.',
    host: 'ritsu',
    chibiId: 'ritsu',
    durationMs: 6000,
    palette: EDITORIAL_CHAPTER_PALETTE,
  },
  {
    id: '04',
    index: 3,
    title: 'Featured Builds',
    shortLabel: 'Builds',
    eyebrow: 'CHAPTER 04 / 8 SHIPPED PROJECTS',
    headline: 'Featured Builds Gallery',
    subtitle:
      'Explore all 8 flagship projects and launch any full case study live inside Internet Explorer 6.',
    host: 'mugi',
    chibiId: 'mugi',
    durationMs: 6000,
    palette: EDITORIAL_CHAPTER_PALETTE,
  },
  {
    id: '05',
    index: 4,
    title: 'Behind This XP OS',
    shortLabel: 'XP OS',
    eyebrow: 'CHAPTER 05 / SYSTEM ARCHITECTURE',
    headline: 'Inside Windows XP Portfolio OS',
    subtitle:
      'A client-side 2001-2005 desktop simulation engineered with React 19, TypeScript, Zustand, IndexedDB, and Web Audio.',
    host: 'azusa',
    chibiId: 'azusa',
    durationMs: 6000,
    palette: EDITORIAL_CHAPTER_PALETTE,
  },
  {
    id: '06',
    index: 5,
    title: 'Finale & Encore',
    shortLabel: 'Encore',
    eyebrow: 'CHAPTER 06 / PROFILE ENCORE',
    headline: 'Who Am I / 2026',
    subtitle:
      'Export a crisp 1200x675 Profile Card PNG, open the full CV in WordPad, inspect GitHub, or replay the tour.',
    host: 'encore',
    chibiId: 'yui',
    durationMs: 6000,
    palette: EDITORIAL_CHAPTER_PALETTE,
  },
];

export const RECAP_TECH_ARSENAL: ReadonlyArray<RecapTechItem> = [
  // Languages (8)
  {
    name: 'TypeScript',
    category: 'Languages',
    note: 'Core typed foundation across AETHER Visualizer Studio, Tokoify Monorepo, ZENSPACE, and this XP OS.',
    projectSlug: 'aether-visualizer',
  },
  {
    name: 'JavaScript',
    category: 'Languages',
    note: 'Powers KONI Kabupaten Banyumas interactive sports views and browser utility modules.',
    projectSlug: 'koni-banyumas',
  },
  {
    name: 'Kotlin',
    category: 'Languages',
    note: 'Native Android codebase behind KomiKu Android Reader targeting SDK 34.',
    projectSlug: 'komiku-android',
  },
  {
    name: 'PHP',
    category: 'Languages',
    note: 'Server-side controllers, sessions, and admin workflows in TokoRoti Bakery Store.',
    projectSlug: 'tokoroti',
  },
  {
    name: 'Python',
    category: 'Languages',
    note: 'Used for Informatics coursework, scripting automation, and data processing exercises.',
  },
  {
    name: 'HTML5',
    category: 'Languages',
    note: 'Semantic markup, Canvas 2D drawing engines, and accessible forms across all web apps.',
    projectSlug: 'tokoroti',
  },
  {
    name: 'CSS3',
    category: 'Languages',
    note: 'Custom XP Luna bevel themes, keyframe motion, and responsive grids across web projects.',
  },
  {
    name: 'SQL',
    category: 'Languages',
    note: 'Relational schema design, queries, and migrations in CimoFood, TokoQuu, and TokoRoti.',
    projectSlug: 'cimofood',
  },
  // Web & Interactive UI (9)
  {
    name: 'Next.js',
    category: 'Web & Interactive UI',
    note: 'App Router storefront architecture with Supabase SSR in CimoFood.',
    projectSlug: 'cimofood',
  },
  {
    name: 'React 19',
    category: 'Web & Interactive UI',
    note: 'Drives KONI Kabupaten Banyumas, CimoFood, and this 21-app Windows XP Portfolio OS.',
    projectSlug: 'koni-banyumas',
  },
  {
    name: 'Vite',
    category: 'Web & Interactive UI',
    note: 'Fast bundler and dev workflow for AETHER, ZENSPACE, KONI Banyumas, and TokoQuu.',
    projectSlug: 'aether-visualizer',
  },
  {
    name: 'Tailwind CSS',
    category: 'Web & Interactive UI',
    note: 'Utility styling across CimoFood, KONI Banyumas, ZENSPACE, TokoQuu, and this desktop.',
    projectSlug: 'zenspace',
  },
  {
    name: 'Laravel',
    category: 'Web & Interactive UI',
    note: 'Structured PHP web backend coursework and MVC database applications at UMP.',
    projectSlug: 'tokoroti',
  },
  {
    name: 'Bootstrap',
    category: 'Web & Interactive UI',
    note: 'Rapid responsive UI layout toolkit for classic web dashboards and university assignments.',
  },
  {
    name: 'Three.js & GLSL',
    category: 'Web & Interactive UI',
    note: 'Custom vertex and fragment shaders plus 18,000 GPU particles inside AETHER Visualizer Studio.',
    projectSlug: 'aether-visualizer',
  },
  {
    name: 'Web Audio API',
    category: 'Web & Interactive UI',
    note: 'Real-time FFT analysis in AETHER and ZENSPACE, plus Winamp and Who Am I synthesizers here.',
    projectSlug: 'zenspace',
  },
  {
    name: 'GSAP',
    category: 'Web & Interactive UI',
    note: 'Choreographed boot timelines, rolling telemetry counters, and KONI Kabupaten Banyumas motion.',
    projectSlug: 'koni-banyumas',
  },
  // Backend, Mobile & Tooling (8)
  {
    name: 'Node.js & Express',
    category: 'Backend, Mobile & Tooling',
    note: 'REST API server powering TokoQuu Smart POS inventory, cashier cart, and AI endpoints.',
    projectSlug: 'tokoquu',
  },
  {
    name: 'Supabase & PostgreSQL',
    category: 'Backend, Mobile & Tooling',
    note: 'Authentication, PostgreSQL tables, and PLpgSQL order routines backing CimoFood.',
    projectSlug: 'cimofood',
  },
  {
    name: 'Prisma & SQLite',
    category: 'Backend, Mobile & Tooling',
    note: 'Type-safe ORM migrations in Tokoify Monorepo and local relational storage in TokoQuu.',
    projectSlug: 'tokoify',
  },
  {
    name: 'Jetpack Compose',
    category: 'Backend, Mobile & Tooling',
    note: 'Declarative Material 3 catalog, detail screens, and PDF reader shell in KomiKu.',
    projectSlug: 'komiku-android',
  },
  {
    name: 'Android Studio',
    category: 'Backend, Mobile & Tooling',
    note: 'Gradle builds, emulator testing, and APK packaging for native Kotlin mobile apps.',
    projectSlug: 'komiku-android',
  },
  {
    name: 'Turborepo',
    category: 'Backend, Mobile & Tooling',
    note: 'Monorepo pipeline coordinating @tokoify/web, @tokoify/api, and shared workspace packages.',
    projectSlug: 'tokoify',
  },
  {
    name: 'Git & GitHub',
    category: 'Backend, Mobile & Tooling',
    note: 'Version control, open-source project hosting, and GitHub Pages demos under @Levertize.',
  },
  {
    name: 'Figma',
    category: 'Backend, Mobile & Tooling',
    note: 'Interface wireframing and design-system planning before translating screens into code.',
  },
];

export const RECAP_TECH_CATEGORIES: ReadonlyArray<RecapTechCategory> = [
  {
    id: 'languages',
    label: 'Languages',
    shortLabel: 'Languages',
    items: RECAP_TECH_ARSENAL.filter((item) => item.category === 'Languages'),
  },
  {
    id: 'web-ui',
    label: 'Web & Interactive UI',
    shortLabel: 'Web & UI',
    items: RECAP_TECH_ARSENAL.filter((item) => item.category === 'Web & Interactive UI'),
  },
  {
    id: 'backend-mobile',
    label: 'Backend, Mobile & Tooling',
    shortLabel: 'Backend & Mobile',
    items: RECAP_TECH_ARSENAL.filter((item) => item.category === 'Backend, Mobile & Tooling'),
  },
];

export const RECAP_PROJECTS: ReadonlyArray<RecapProject> = PORTFOLIO.projects;

export const RECAP_TOTAL_TECH_COUNT = RECAP_TECH_ARSENAL.length;
export const RECAP_BUILT_IN_APPS_COUNT = 21;
export const BUILTIN_XP_APP_COUNT = RECAP_BUILT_IN_APPS_COUNT;
export const FALLBACK_GITHUB_REPOS = 38;
export const RECAP_DEFAULT_REPOS_LABEL = `${FALLBACK_GITHUB_REPOS}+`;

export function buildTelemetryMetrics(
  liveRepoCount?: number | null,
): ReadonlyArray<RecapTelemetryMetric> {
  const hasLive =
    typeof liveRepoCount === 'number' && Number.isFinite(liveRepoCount) && liveRepoCount > 0;
  const repoValue = hasLive ? Math.round(liveRepoCount) : FALLBACK_GITHUB_REPOS;

  return [
    {
      id: 'repos',
      label: 'Public GitHub Repos',
      value: repoValue,
      suffix: hasLive ? '' : '+',
      caption: hasLive
        ? 'Synced via GitHub API (@Levertize)'
        : 'Verified snapshot (@Levertize)',
      isLiveRepoCount: true,
    },
    {
      id: 'projects',
      label: 'Featured Projects',
      value: PORTFOLIO.projects.length,
      caption: 'WebGL, Full-Stack, POS & Native Android',
    },
    {
      id: 'tech',
      label: 'Core Technologies',
      value: RECAP_TOTAL_TECH_COUNT,
      caption: 'Languages, Frameworks, DBs & Tooling',
    },
    {
      id: 'apps',
      label: 'Built-in XP Apps',
      value: RECAP_BUILT_IN_APPS_COUNT,
      caption: 'Interactive desktop tools in this OS',
    },
  ];
}

export const RECAP_OS_HIGHLIGHTS: ReadonlyArray<RecapOsHighlight> = [
  {
    id: 'os-bios',
    title: 'Interactive BIOS + K-ON! Stage',
    subtitle:
      'Authentic Phoenix - AwardBIOS Setup utility with persistent settings and pixel chibi hosts.',
    badge: 'Pre-Boot',
    action: { kind: 'bios' },
  },
  {
    id: 'os-winamp',
    title: 'Winamp 2.91 + 10-Band EQ',
    subtitle:
      'Self-contained Web Audio retro synthesizer with spectrum analyzer and 3-channel OS mixer sync.',
    badge: 'Web Audio',
    action: { kind: 'app', appId: 'winamp' },
  },
  {
    id: 'os-ie6',
    title: 'Multi-Tab IE6 + YouTube Retro',
    subtitle:
      'Early-2000s browser with editable History, Bookmarks, project case studies, and YouTube Retro.',
    badge: 'Browser',
    action: { kind: 'app', appId: 'ie6', params: { url: 'http://projects.local/' } },
  },
  {
    id: 'os-settings',
    title: 'Windows Settings 9-Category Hub',
    subtitle:
      'Unified control center for Luna themes, Screen Savers, XP SVG cursors, Network, and Taskbar.',
    badge: 'System Hub',
    action: { kind: 'app', appId: 'settings' },
  },
  {
    id: 'os-vfs',
    title: 'IndexedDB VFS & Lossless Wallpapers',
    subtitle:
      'Persistent C:\\ drive with drag-and-drop host import, Recycle Bin restore, and raw Blob wallpapers.',
    badge: 'Storage',
    action: { kind: 'app', appId: 'explorer', params: { folderPath: 'C:/Projects' } },
  },
];

export const RECAP_PROFILE_SUMMARY = {
  fullName: PORTFOLIO.profile.fullName,
  handle: '@Levertize',
  university: 'Universitas Muhammadiyah Purwokerto',
  role: PORTFOLIO.profile.role,
  location: PORTFOLIO.profile.location,
  availability: PORTFOLIO.profile.availability,
  email: PORTFOLIO.profile.email,
  githubUrl: PORTFOLIO.profile.githubUrl,
  linkedinUrl: PORTFOLIO.profile.linkedinUrl,
  computerName: PORTFOLIO.profile.systemSpecs.computerName,
  topStackPreview: [
    'TypeScript',
    'React 19',
    'Next.js',
    'Three.js & GLSL',
    'Kotlin',
    'Supabase',
    'Laravel',
    'Web Audio API',
  ] as ReadonlyArray<string>,
};
