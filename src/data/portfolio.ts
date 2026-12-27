import type { DesktopIconItem } from '../types/os';

export interface SkillGroup {
  category: string;
  items: string[];
}

export interface ExperienceItem {
  id: string;
  company: string;
  role: string;
  period: string;
  location: string;
  summary: string;
  highlights: string[];
}

export interface ProjectItem {
  id: string;
  slug: string;
  name: string;
  year: string;
  tagline: string;
  stack: string[];
  summary: string;
  highlights: string[];
  architectureNotes: string;
  ie6Url: string;
  repoUrl: string;
  demoUrl: string;
}

export interface PortfolioConfig {
  profile: {
    fullName: string;
    role: string;
    location: string;
    availability: string;
    email: string;
    githubUrl: string;
    linkedinUrl: string;
    websiteUrl: string;
    summary: string;
    bioParagraphs: string[];
    systemSpecs: {
      osEdition: string;
      servicePack: string;
      computerName: string;
      processor: string;
      memory: string;
      registeredTo: string;
    };
  };
  skills: SkillGroup[];
  experience: ExperienceItem[];
  projects: ProjectItem[];
  readmeCvText: string;
  defaultDesktopIcons: DesktopIconItem[];
  guestDesktopIcons: DesktopIconItem[];
}

export const PORTFOLIO: PortfolioConfig = {
  profile: {
    fullName: 'Iqbal Dwi Ganjar Saefullah',
    role: 'Informatics Student | Web, Database Systems & Mobile Developer',
    location: 'Purwokerto, Indonesia',
    availability: 'Open to internships, freelance web/mobile work, and collaborations',
    email: 'iqbaldwi163@gmail.com',
    githubUrl: 'https://github.com/Levertize',
    linkedinUrl: 'https://www.linkedin.com/in/iqballdwi/',
    websiteUrl: 'https://github.com/Levertize',
    summary:
      'Informatics student at Universitas Muhammadiyah Purwokerto building practical web applications, database systems, and Android apps.',
    bioParagraphs: [
      'Based in Indonesia, I build practical web applications, database-driven systems, interactive browser experiences, and native Android apps in Kotlin.',
      'My recent projects span 3D WebGL audio visualizers with Three.js and GLSL shaders, atmospheric Web Audio workspaces, regional sports management platforms, and Material 3 Android readers.',
      'Outside of coding, I spend my time tweaking PC hardware. This portfolio runs as a client-side Windows XP Luna simulation so visitors can inspect my projects through classic desktop utilities, a live IndexedDB file system, and working retro tools.',
    ],
    systemSpecs: {
      osEdition: 'Microsoft Windows XP Professional',
      servicePack: 'Version 2002, Service Pack 3 (Levertize Portfolio Edition)',
      computerName: 'LEVERTIZE-PC',
      processor: 'TypeScript + React 19 Runtime @ 60 Hz',
      memory: 'Zustand + IndexedDB Virtual Memory',
      registeredTo: 'Iqbal Dwi Ganjar Saefullah (@Levertize)',
    },
  },
  skills: [
    {
      category: 'Languages',
      items: [
        'TypeScript',
        'JavaScript',
        'Kotlin',
        'PHP',
        'Python',
        'HTML5',
        'CSS3',
        'SQL',
      ],
    },
    {
      category: 'Web & Interactive UI',
      items: [
        'Next.js',
        'React 19',
        'Vite',
        'Tailwind CSS',
        'Laravel',
        'Bootstrap',
        'Three.js & GLSL',
        'Web Audio API',
        'GSAP',
      ],
    },
    {
      category: 'Backend, Mobile & Tooling',
      items: [
        'Node.js & Express',
        'Supabase & PostgreSQL',
        'Prisma & SQLite',
        'Jetpack Compose',
        'Android Studio',
        'Turborepo',
        'Git & GitHub',
        'Figma',
      ],
    },
  ],
  experience: [
    {
      id: 'exp-ump',
      company: 'Universitas Muhammadiyah Purwokerto',
      role: 'Informatics Undergraduate Student',
      period: '2024 - Present',
      location: 'Purwokerto, Indonesia',
      summary:
        'Focused on web application engineering, relational database systems, and native Android mobile development.',
      highlights: [
        'Built the KONI Kabupaten Banyumas sports management web platform based on stakeholder interviews to replace manual paper records for athletes, coaches, events, and training attendance.',
        'Co-developed KomiKu, a native Android comic reader built with Kotlin, Jetpack Compose, Material 3, Retrofit, Coil, and Bouquet PDF.',
        'Completed full-stack coursework spanning PHP/Laravel backends, React + Vite frontends, and structured SQL database design.',
      ],
    },
    {
      id: 'exp-levertize',
      company: 'Independent Projects (@Levertize)',
      role: 'Web, Creative Graphics & Mobile Builder',
      period: '2024 - Present',
      location: 'Indonesia',
      summary:
        'Designing and shipping open-source browser studios, interactive UI experiments, and cross-platform utilities on GitHub.',
      highlights: [
        'Built full-stack commerce and POS platforms including CimoFood (Next.js + Supabase), TokoQuu (React + Express + SQLite POS with AI assistant), Tokoify (TypeScript Turborepo + Prisma), and TokoRoti (PHP bakery e-commerce).',
        'Created AETHER, a 100% browser-native 3D audio-reactive visualizer studio powered by Three.js custom GLSL shaders, Web Audio API, and 5 audio input modes.',
        'Built ZENSPACE, a customizable atmospheric sanctuary and focus environment featuring a native Web Audio API engine and dynamic frequency visualizer.',
      ],
    },
  ],
  projects: [
    {
      id: 'proj-aether',
      slug: 'aether-visualizer',
      name: 'AETHER Visualizer Studio',
      year: '2026',
      tagline: 'Browser-native 3D audio-reactive visualizer studio with Three.js, GLSL shaders, and Web Audio API.',
      stack: ['TypeScript', 'Three.js', 'GLSL', 'Web Audio API', 'Liquid Glass UI', 'Vite'],
      summary:
        'AETHER runs 100% in the browser with 5 zero-backend audio input modes (browser tab capture, radio streams, 116 BPM procedural demo beat, live microphone, and local audio files) driving 3 switchable 3D scenes.',
      highlights: [
        'Features 3 real-time 3D scenes: Liquid-Mercury Iridescent Sphere, 18,000 GPU-driven harmonic particles, and a scrolling FFT frequency terrain.',
        'Includes dual architectural studio themes (Obsidian Studio dark mode and Warm Alabaster Gallery light mode) plus an auto-hiding Zen Mode HUD.',
        'Streams live BASS / MID / HIGH tabular telemetry and full keyboard shortcuts without requiring any server backend.',
      ],
      architectureNotes:
        'Pairs a client-side Web Audio AnalyserNode pipeline with custom GLSL vertex/fragment shaders, HDR PMREM studio reflections, and WebGL2 Liquid Glass controls.',
      ie6Url: 'http://projects.local/aether-visualizer',
      repoUrl: 'https://github.com/Levertize/aether-visualizer',
      demoUrl: 'https://levertize.github.io/aether-visualizer/',
    },
    {
      id: 'proj-zenspace',
      slug: 'zenspace',
      name: 'ZENSPACE',
      year: '2026',
      tagline: 'Customizable atmospheric sanctuary and lofi focus environment powered by Web Audio API.',
      stack: ['TypeScript', 'React', 'Tailwind CSS', 'Vite', 'Web Audio API'],
      summary:
        'ZENSPACE is a calm digital focus sanctuary built for deep study and coding sessions, combining curated lofi soundscapes, local MP3 playback, and a rhythmic audio-reactive visualizer.',
      highlights: [
        'Integrates curated lofi YouTube stations and custom track links inside a unified Soundtrack Hub.',
        'Supports uploading local MP3 audio directly in the browser session alongside a custom frequency bar visualizer.',
        'Designed to stay unobtrusive during long flow-state coding or study sessions.',
      ],
      architectureNotes:
        'Built with React, TypeScript, Tailwind CSS, and Vite around a native Web Audio API playback and frequency analysis engine deployed on Vercel.',
      ie6Url: 'http://projects.local/zenspace',
      repoUrl: 'https://github.com/Levertize/zenspace',
      demoUrl: 'https://zenspace-sand.vercel.app/',
    },
    {
      id: 'proj-koni',
      slug: 'koni-banyumas',
      name: 'KONI Kabupaten Banyumas',
      year: '2026',
      tagline: 'Regional sports information system digitizing athlete, coach, event, and attendance management.',
      stack: ['React 19', 'Vite', 'Tailwind CSS', 'React Router', 'GSAP', 'JavaScript'],
      summary:
        'Web information system developed for Komite Olahraga Nasional Indonesia (KONI) Kabupaten Banyumas, Central Java, replacing manual paper workflows with a unified digital platform.',
      highlights: [
        'Connects admins, coaches, athletes, and referees in one centralized system for athlete records, schedules, and training attendance.',
        'Designed from direct requirement interviews with the Vice General Secretary of KONI Kabupaten Banyumas.',
        'Features responsive modern interfaces with smooth GSAP motion and clean multi-route navigation.',
      ],
      architectureNotes:
        'Built with React 19, Vite, Tailwind CSS v4, React Router v7, and GSAP animations, deployed as a live interactive web platform on Vercel.',
      ie6Url: 'http://projects.local/koni-banyumas',
      repoUrl: 'https://github.com/Levertize/koni-app-vite',
      demoUrl: 'https://koni-app-vite.vercel.app',
    },
    {
      id: 'proj-komiku',
      slug: 'komiku-android',
      name: 'KomiKu Android Reader',
      year: '2026',
      tagline: 'Native Android comic reader built with Kotlin, Jetpack Compose, and Material 3.',
      stack: ['Kotlin', 'Jetpack Compose', 'Material 3', 'Retrofit', 'Coil', 'Bouquet PDF'],
      summary:
        'KomiKu is a native Android application for browsing and reading Manga, Manhwa, Manhua, and Webtoon titles with a clean Material 3 interface and built-in PDF chapter reader.',
      highlights: [
        'Includes a responsive comic catalog home screen, rich comic detail views, and structured chapter navigation.',
        'Renders PDF comic chapters smoothly with vertical scrolling and pinch-to-zoom using the Bouquet PDF viewer library.',
        'Built collaboratively in Kotlin with Retrofit + Gson networking and Coil asynchronous image loading.',
      ],
      architectureNotes:
        'Follows declarative Jetpack Compose UI architecture targeting Android SDK 34 with clean separation between network models, image caching, and PDF chapter rendering.',
      ie6Url: 'http://projects.local/komiku-android',
      repoUrl: 'https://github.com/Levertize/komiKu',
      demoUrl: 'https://github.com/Levertize/komiKu',
    },
    {
      id: 'proj-cimofood',
      slug: 'cimofood',
      name: 'CimoFood',
      year: '2026',
      tagline: 'Full-stack culinary storefront and food ordering app built with Next.js 16 and Supabase.',
      stack: ['Next.js 16', 'React 19', 'Supabase', 'PostgreSQL', 'Tailwind CSS v4', 'Motion', 'Vaul'],
      summary:
        'CimoFood is a modern full-stack food storefront powered by Next.js App Router, Supabase SSR authentication and PostgreSQL/PLpgSQL database routines, responsive bottom drawers, and toast notifications.',
      highlights: [
        'Combines server-side Supabase SSR integration with PLpgSQL database logic for reliable order and menu handling.',
        'Delivers smooth client interactions using Motion animations, AutoAnimate lists, Vaul drawers, and Sonner notifications.',
        'Configured for seamless production deployment with Netlify and Tailwind CSS v4.',
      ],
      architectureNotes:
        'Built on Next.js 16 App Router and React 19 backed by Supabase PostgreSQL with dedicated SQL migrations and clean component separation.',
      ie6Url: 'http://projects.local/cimofood',
      repoUrl: 'https://github.com/Levertize/cimofood',
      demoUrl: 'https://github.com/Levertize/cimofood',
    },
    {
      id: 'proj-tokoquu',
      slug: 'tokoquu',
      name: 'TokoQuu Smart POS',
      year: '2026',
      tagline: 'Full-stack Point of Sale, inventory dashboard, and AI business assistant for SMEs (UMKM).',
      stack: ['React 18', 'Vite', 'Tailwind CSS', 'Zustand', 'Node.js', 'Express', 'SQLite', 'Gemini / Ollama'],
      summary:
        'TokoQuu is a full-stack POS and store inventory management dashboard tailored for Indonesian SMEs (UMKM) to handle daily cashier checkout, real-time stock tracking, sales reports, and AI-assisted business insights.',
      highlights: [
        'Separates React 18 + Zustand client state from an Express REST API and SQLite persistence layer.',
        'Includes dedicated modules for Dashboard analytics, POS cashier cart, product inventory, sales history, and AI chat.',
        'Integrates Gemini and local Ollama models to help business owners analyze performance trends.',
      ],
      architectureNotes:
        'Uses a clean client-server architecture with Axios service modules, Zustand cart/settings stores, Express endpoints, and relational SQLite storage.',
      ie6Url: 'http://projects.local/tokoquu',
      repoUrl: 'https://github.com/Levertize/TokoQuu',
      demoUrl: 'https://github.com/Levertize/TokoQuu',
    },
    {
      id: 'proj-tokoify',
      slug: 'tokoify',
      name: 'Tokoify Monorepo',
      year: '2026',
      tagline: 'TypeScript full-stack commerce monorepo powered by Turborepo, pnpm workspaces, and Prisma.',
      stack: ['TypeScript', 'Turborepo', 'pnpm Workspaces', 'Prisma ORM', 'Full-Stack API'],
      summary:
        'Tokoify is a modular TypeScript commerce platform organized as a Turborepo monorepo with independent web and API applications, shared internal packages, authentication, and product catalog management.',
      highlights: [
        'Separates `@tokoify/web` and `@tokoify/api` apps alongside reusable workspace packages under `packages/`.',
        'Automates database schema migrations, seeding, and Prisma Studio inspection via unified workspace scripts.',
        'Follows structured milestone-driven specifications for authentication and product domain modules.',
      ],
      architectureNotes:
        'Orchestrated with Turborepo pipelines and pnpm workspaces for fast parallel builds, type safety across web/API boundaries, and Prisma-managed persistence.',
      ie6Url: 'http://projects.local/tokoify',
      repoUrl: 'https://github.com/Levertize/tokoify',
      demoUrl: 'https://github.com/Levertize/tokoify',
    },
    {
      id: 'proj-tokoroti',
      slug: 'tokoroti',
      name: 'TokoRoti Bakery Store',
      year: '2025',
      tagline: 'End-to-end bakery e-commerce web application built in native PHP with customer & admin flows.',
      stack: ['PHP', 'SQL', 'HTML5', 'CSS3'],
      summary:
        'TokoRoti is a complete bakery online storefront written in PHP supporting account registration/login, product browsing, customer ratings, shopping cart, checkout, order history, and an admin management dashboard.',
      highlights: [
        'Implements complete customer purchase flow: product catalog, detail pages, cart processing, checkout, and order tracking.',
        'Includes customer product rating submissions, profile management, and dedicated `admin/` management views.',
        'Built from scratch without heavy frameworks to master server-side PHP sessions, forms, and relational data workflows.',
      ],
      architectureNotes:
        'Structured around modular PHP page controllers, shared layout partials, configuration helpers, and separate customer and admin directories.',
      ie6Url: 'http://projects.local/tokoroti',
      repoUrl: 'https://github.com/Levertize/tokoroti',
      demoUrl: 'https://github.com/Levertize/tokoroti',
    },
  ],
  readmeCvText: `IQBAL DWI GANJAR SAEFULLAH (@Levertize)
Informatics Student | Web, Database Systems & Mobile Developer
University: Universitas Muhammadiyah Purwokerto
Location: Purwokerto, Indonesia
Email: iqbaldwi163@gmail.com
GitHub: https://github.com/Levertize
LinkedIn: https://www.linkedin.com/in/iqballdwi/
Instagram: https://www.instagram.com/iqbll.xz_/

====================================================================
SUMMARY
====================================================================
Informatics student based in Indonesia, building practical web
applications, database systems, interactive browser graphics, and
Android apps. Outside of coding, I spend my time tweaking PC
hardware.

====================================================================
EDUCATION & EXPERIENCE
====================================================================
Universitas Muhammadiyah Purwokerto | Informatics Student (2024 - Present)
- Focused on web application engineering, relational database systems,
  and native Android development.
- Built the KONI Kabupaten Banyumas regional sports information
  system from real stakeholder interviews to replace manual records.
- Co-developed KomiKu, an Android comic reader using Kotlin, Jetpack
  Compose, Material 3, Retrofit, Coil, and Bouquet PDF.

Independent Projects (@Levertize) | Web & Mobile Builder (2024 - Present)
- Built full-stack commerce & POS systems: CimoFood (Next.js +
  Supabase), TokoQuu (React + Express + SQLite POS + AI), Tokoify
  (TypeScript Turborepo + Prisma), and TokoRoti (PHP bakery store).
- Built AETHER, a 100% browser-native 3D audio-reactive visualizer
  studio with Three.js custom GLSL shaders and Web Audio API.
- Built ZENSPACE, an atmospheric lofi focus environment with Web
  Audio playback and live frequency visualization.

====================================================================
FEATURED PROJECTS
====================================================================
1. CimoFood (2026)
   Full-stack culinary storefront with Next.js 16 & Supabase.
   Repo: https://github.com/Levertize/cimofood

2. TokoQuu Smart POS (2026)
   POS & inventory dashboard for UMKM with React, Express, SQLite & AI.
   Repo: https://github.com/Levertize/TokoQuu

3. Tokoify Monorepo (2026)
   TypeScript full-stack commerce monorepo with Turborepo & Prisma.
   Repo: https://github.com/Levertize/tokoify

4. TokoRoti Bakery Store (2025)
   End-to-end native PHP bakery e-commerce platform & admin panel.
   Repo: https://github.com/Levertize/tokoroti

5. AETHER Visualizer Studio (2026)
   3D audio-reactive studio with Three.js, GLSL shaders & 5 audio modes.
   Demo: https://levertize.github.io/aether-visualizer/
   Repo: https://github.com/Levertize/aether-visualizer

6. ZENSPACE (2026)
   Atmospheric focus sanctuary with Web Audio API and visualizer.
   Demo: https://zenspace-sand.vercel.app/
   Repo: https://github.com/Levertize/zenspace

7. KONI Kabupaten Banyumas (2026)
   Regional sports information system for athletes, coaches & events.
   Demo: https://koni-app-vite.vercel.app
   Repo: https://github.com/Levertize/koni-app-vite

8. KomiKu Android Reader (2026)
   Native Android comic reader with Kotlin, Jetpack Compose & PDF.
   Repo: https://github.com/Levertize/komiKu

====================================================================
TECH STACK
====================================================================
Languages : TypeScript, JavaScript, Kotlin, PHP, Python, HTML, CSS, SQL
Web/UI    : Next.js, React, Vite, Laravel, Tailwind CSS, Three.js, GSAP
Backend   : Node.js, Express, Supabase, PostgreSQL, Prisma, SQLite
Mobile    : Jetpack Compose, Android Studio, Turborepo, Git, Figma

====================================================================
TIP
====================================================================
Edit & save this file in Notepad, browse C:\\Projects in My Computer,
open Internet Explorer 6 for live project links, or run "neofetch"
in Command Prompt.
`,
  defaultDesktopIcons: [
    {
      id: 'icon-about-me',
      label: 'About Me',
      icon: 'about-me',
      appId: 'about-me',
      gridCol: 0,
      gridRow: 0,
    },
    {
      id: 'icon-my-computer',
      label: 'My Computer',
      icon: 'my-computer',
      appId: 'explorer',
      params: { folderPath: 'C:' },
      gridCol: 0,
      gridRow: 1,
    },
    {
      id: 'icon-my-projects',
      label: 'My Projects',
      icon: 'folder',
      appId: 'explorer',
      params: { folderPath: 'C:/Projects' },
      gridCol: 0,
      gridRow: 2,
    },
    {
      id: 'icon-readme-cv',
      label: 'README_CV.txt',
      icon: 'cv-doc',
      appId: 'notepad',
      vfsPath: 'C:/Desktop/README_CV.txt',
      params: { filePath: 'C:/Desktop/README_CV.txt' },
      gridCol: 0,
      gridRow: 3,
    },
    {
      id: 'icon-ie6',
      label: 'Internet Explorer',
      icon: 'ie6',
      appId: 'ie6',
      params: { url: 'http://projects.local/' },
      gridCol: 0,
      gridRow: 4,
    },
    {
      id: 'icon-cmd',
      label: 'Command Prompt',
      icon: 'cmd',
      appId: 'cmd',
      gridCol: 0,
      gridRow: 5,
    },
    {
      id: 'icon-paint',
      label: 'Paint',
      icon: 'paint',
      appId: 'paint',
      gridCol: 1,
      gridRow: 0,
    },
    {
      id: 'icon-minesweeper',
      label: 'Minesweeper',
      icon: 'minesweeper',
      appId: 'minesweeper',
      gridCol: 1,
      gridRow: 1,
    },
    {
      id: 'icon-winamp',
      label: 'Winamp',
      icon: 'winamp',
      appId: 'winamp',
      gridCol: 1,
      gridRow: 2,
    },
    {
      id: 'icon-recycle-bin',
      label: 'Recycle Bin',
      icon: 'recycle-bin',
      appId: 'explorer',
      params: { folderPath: 'C:/Recycle Bin' },
      gridCol: 1,
      gridRow: 3,
    },
    {
      id: 'icon-photo-viewer',
      label: 'Photo Viewer',
      icon: 'photo-viewer',
      appId: 'photo-viewer',
      gridCol: 1,
      gridRow: 4,
    },
    {
      id: 'icon-settings',
      label: 'Settings',
      icon: 'settings',
      appId: 'settings',
      gridCol: 1,
      gridRow: 5,
    },
    {
      id: 'icon-recap',
      label: 'Who Am I',
      icon: 'recap',
      appId: 'recap',
      gridCol: 2,
      gridRow: 0,
    },
    {
      id: 'icon-vlc',
      label: 'VLC Media Player',
      icon: 'vlc',
      appId: 'vlc',
      gridCol: 2,
      gridRow: 1,
    },
    {
      id: 'icon-vscode',
      label: 'VS Code',
      icon: 'vscode',
      appId: 'vscode',
      gridCol: 2,
      gridRow: 2,
    },
  ],
  guestDesktopIcons: [
    {
      id: 'icon-guest-winamp',
      label: 'Winamp',
      icon: 'winamp',
      appId: 'winamp',
      gridCol: 0,
      gridRow: 0,
    },
    {
      id: 'icon-guest-minesweeper',
      label: 'Minesweeper',
      icon: 'minesweeper',
      appId: 'minesweeper',
      gridCol: 0,
      gridRow: 1,
    },
    {
      id: 'icon-guest-paint',
      label: 'Paint Studio',
      icon: 'paint',
      appId: 'paint',
      gridCol: 0,
      gridRow: 2,
    },
    {
      id: 'icon-guest-photo-viewer',
      label: 'Photo Viewer',
      icon: 'photo-viewer',
      appId: 'photo-viewer',
      gridCol: 0,
      gridRow: 3,
    },
    {
      id: 'icon-guest-youtube',
      label: 'YouTube Retro',
      icon: 'ie6',
      appId: 'ie6',
      params: { url: 'http://youtube.local/' },
      gridCol: 0,
      gridRow: 4,
    },
    {
      id: 'icon-guest-calc',
      label: 'Calculator',
      icon: 'calculator',
      appId: 'calculator',
      gridCol: 0,
      gridRow: 5,
    },
    {
      id: 'icon-my-computer',
      label: 'My Computer',
      icon: 'my-computer',
      appId: 'explorer',
      params: { folderPath: 'C:' },
      gridCol: 1,
      gridRow: 0,
    },
    {
      id: 'icon-about-me',
      label: 'About Me',
      icon: 'about-me',
      appId: 'about-me',
      gridCol: 1,
      gridRow: 1,
    },
    {
      id: 'icon-guest-notepad',
      label: 'Notepad',
      icon: 'notepad',
      appId: 'notepad',
      gridCol: 1,
      gridRow: 2,
    },
    {
      id: 'icon-settings',
      label: 'Settings',
      icon: 'settings',
      appId: 'settings',
      gridCol: 1,
      gridRow: 3,
    },
    {
      id: 'icon-recycle-bin',
      label: 'Recycle Bin',
      icon: 'recycle-bin',
      appId: 'explorer',
      params: { folderPath: 'C:/Recycle Bin' },
      gridCol: 1,
      gridRow: 4,
    },
    {
      id: 'icon-recap',
      label: 'Who Am I',
      icon: 'recap',
      appId: 'recap',
      gridCol: 2,
      gridRow: 0,
    },
    {
      id: 'icon-guest-vlc',
      label: 'VLC Media Player',
      icon: 'vlc',
      appId: 'vlc',
      gridCol: 2,
      gridRow: 1,
    },
    {
      id: 'icon-guest-vscode',
      label: 'VS Code',
      icon: 'vscode',
      appId: 'vscode',
      gridCol: 2,
      gridRow: 2,
    },
  ],
};
