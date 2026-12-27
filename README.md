<div align="center">

<br />

<p>
  <img src="public/sprites/kon/yui-1.png" alt="Yui pixel chibi" width="56" height="56" />
  <img src="public/sprites/kon/mio-1.png" alt="Mio pixel chibi" width="56" height="56" />
  <img src="public/sprites/kon/ritsu-1.png" alt="Ritsu pixel chibi" width="56" height="56" />
  <img src="public/sprites/kon/mugi-1.png" alt="Mugi pixel chibi" width="56" height="56" />
  <img src="public/sprites/kon/azusa-1.png" alt="Azusa pixel chibi" width="56" height="56" />
</p>

<h1>Windows XP Retro OS Portfolio</h1>

<p>
  <strong>A full client-side Windows XP Luna operating system in the browser</strong><br />
  Interactive Phoenix/Award BIOS &amp; F8 Boot Menu · Global XP Right-Click &amp; Cursors · Live GitHub Sync · IndexedDB VFS · 23 Working Applications
</p>

<p>
  <a href="https://levertize.github.io/xp-retro-os/">
    <img src="https://img.shields.io/badge/Live_Demo-Launch_Windows_XP_OS-3C9E28?style=for-the-badge" alt="Launch Live Demo" />
  </a>
  &nbsp;
  <a href="https://levertize.github.io/xp-retro-os/?skip=1&app=about-me">
    <img src="https://img.shields.io/badge/Recruiter_Fast--Link-Skip_to_Profile-0054E3?style=for-the-badge" alt="Recruiter Fast-Link" />
  </a>
  &nbsp;
  <a href="https://levertize.github.io/xp-retro-os/?skip=1&app=wordpad">
    <img src="https://img.shields.io/badge/Formatted_CV-Print_PDF-20232A?style=for-the-badge" alt="Formatted CV Viewer" />
  </a>
</p>

<p>
  <img src="https://img.shields.io/badge/Release-v2.4-0054E3?style=flat-square" alt="Release v2.4" />
  <img src="https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5.7" />
  <img src="https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 6" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/License-MIT-2A7B1C?style=flat-square" alt="MIT License" />
</p>

<p>
  <a href="#architecture">Architecture</a> &nbsp;·&nbsp;
  <a href="#tech-stack">Tech Stack</a> &nbsp;·&nbsp;
  <a href="#os-capabilities">OS Capabilities</a> &nbsp;·&nbsp;
  <a href="#included-applications-23">23 Applications</a> &nbsp;·&nbsp;
  <a href="#recruiter-deep-links">Deep-Links</a> &nbsp;·&nbsp;
  <a href="#getting-started">Getting Started</a> &nbsp;·&nbsp;
  <a href="#keyboard-shortcuts">Shortcuts</a>
</p>

</div>

---

## Overview

<div align="center">
  <img src="public/og-preview.png" alt="Windows XP Luna Retro OS Portfolio Desktop Preview" width="820" />
</div>

<br />

**Windows XP Retro OS Portfolio** is a browser-native desktop operating system crafted as an interactive developer portfolio for **Iqbal Dwi Ganjar Saefullah (`@Levertize`)**.

Instead of a static landing page, visitors boot through an interactive hardware POST screen (with a live animated pixel-art K-ON! chibi stage), enter a working **Phoenix - AwardBIOS** or **F8 Safe Mode**, and explore real projects (with **Live GitHub API Sync** & offline caching), a persistent **IndexedDB Virtual File System**, lossless custom wallpapers, a print-ready **WordPad CV Viewer**, an interactive **Who Am I** Editorial Light developer profile, and **23 classic applications** inside authentic **Luna Blue**, **Olive Green**, and **Silver** chrome.

---

## Tech Stack

<div align="center">

<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://skillicons.dev/icons?i=react,ts,vite,tailwind,html,css,git&theme=dark" />
    <source media="(prefers-color-scheme: light)" srcset="https://skillicons.dev/icons?i=react,ts,vite,tailwind,html,css,git&theme=light" />
    <img src="https://skillicons.dev/icons?i=react,ts,vite,tailwind,html,css,git" alt="Core Tech Stack" height="44" />
  </picture>
</p>

<p>
  <img src="https://img.shields.io/badge/Zustand-5_Stores-443E38?style=flat-square" alt="Zustand" />
  <img src="https://img.shields.io/badge/GSAP-Boot_Timeline-88CE02?style=flat-square&logo=greensock&logoColor=white" alt="GSAP" />
  <img src="https://img.shields.io/badge/Motion-Start_Menu_%26_UI-0055FF?style=flat-square" alt="Motion" />
  <img src="https://img.shields.io/badge/Radix_UI-Accessible_Menus-161618?style=flat-square&logo=radixui&logoColor=white" alt="Radix UI" />
  <img src="https://img.shields.io/badge/AutoAnimate-Taskbar_%26_Explorer-FF7A00?style=flat-square" alt="AutoAnimate" />
  <img src="https://img.shields.io/badge/IndexedDB-VFS_%26_Raw_Wallpapers-003FAF?style=flat-square" alt="IndexedDB" />
  <img src="https://img.shields.io/badge/Web_Audio_API-3ch_Synth_%26_Winamp-1F2937?style=flat-square" alt="Web Audio API" />
  <img src="https://img.shields.io/badge/Canvas_2D-Paint_%26_Screen_Savers-3C9E28?style=flat-square" alt="Canvas 2D" />
</p>

</div>

| Layer | Technologies | Responsibility |
| :--- | :--- | :--- |
| **Runtime & Build** | React 19, TypeScript 5.7, Vite 6 | Fast client-side rendering with strict typed OS contracts |
| **Design System** | Tailwind CSS v4, `tokens.css`, `xp-chrome.css`, `xp-cursors.css` | Authentic Luna Blue / Olive Green / Silver chrome, 3D bevels, 11 SVG cursors, 45 SVG icons |
| **State Management** | Zustand (5 isolated stores) | Zero-thrash 60 FPS dragging across `window`, `vfs`, `system`, `desktop`, and `contextMenu` |
| **Persistence** | IndexedDB + `localStorage` | Persistent `C:\` VFS tree, lossless raw wallpaper `Blob` storage, BIOS/Taskbar/History prefs |
| **Motion & A11y** | GSAP, Motion, Radix UI, AutoAnimate | POST timelines, Start Menu transitions, keyboard-navigable Menubars, fluid list animations |
| **Audio & Graphics** | Web Audio API, HTML5 Canvas 2D | Zero-asset 3-channel retro chimes, 5-track K-ON! Winamp band synth + 10-band EQ + local MP3/WAV, MS Paint, Screen Savers |

---

## Architecture

```mermaid
flowchart TD
    Config["src/data/portfolio.ts<br/>Single Source of Profile & 8 GitHub Projects"] --> VFS
    Config --> Apps

    subgraph PreBoot["Pre-Boot & Session Layer"]
        BIOS["BiosScreen + K-ON! Pixel Chibi Stage"]
        Setup["Phoenix - AwardBIOS Setup (DEL / F2)"]
        F8["F8 Boot Menu (Normal / Safe Mode / Safe CMD)"]
        Login["Welcome Logon (Recruiter / Guest)"]
        BIOS --> Setup
        BIOS --> F8
        BIOS --> Login
    end

    subgraph Shell["Desktop Shell & Input Layer"]
        GlobalCtx["GlobalContextMenu (Blocks Browser Menu) + 11 XP Cursors"]
        Desktop["DesktopCanvas (Free Drag, Grid Snap, Marquee, Host PC Drop)"]
        Taskbar["Multi-Edge Dockable Taskbar + Quick Launch + Interactive System Tray"]
        WM["60 FPS WindowFrame (Drag, 8-Way Resize, Close Guards, Alt+Tab)"]
        Overlays["Canvas ScreenSaver + Grayscale Turn Off / Log Off Modals + BSOD"]
    end

    subgraph Stores["Zustand State & Browser Persistence"]
        SysStore["useSystemStore + localStorage (BIOS, Theme, 3-ch Audio, Taskbar, Network)"]
        WinStore["useWindowStore (zIndex, Reorder, Cascade, Tile, Show Desktop)"]
        VFS["useVfsStore + IndexedDB (Drive C: Tree, Cut/Copy/Paste, Recycle Bin)"]
        WpDB["wallpaperDb + IndexedDB (Lossless Raw Blob Storage)"]
        Audio["retroAudio.ts (3-Channel Web Audio Synth Engine)"]
    end

    subgraph Apps["23 Self-Contained Applications (src/apps/)"]
        Core["Core: Visual Studio Code · Who Am I · Explorer · Notepad · WordPad CV · CMD · About Me · TaskMgr · Run"]
        Retro["Nostalgia: VLC Media Player · Photo Viewer · MS Paint · Minesweeper · Winamp 2.91 · IE6 · Calculator"]
        SysApps["System: Windows Settings · Display Props · Volume Mixer · Network · Date/Time · File Props · Taskbar Props"]
    end

    PreBoot --> Shell
    Shell <--> Stores
    Stores <--> Apps
    WpDB --> Desktop
    Audio --> Taskbar
    Audio --> Retro
```

---

## OS Capabilities

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>Interactive Pre-Boot &amp; K-ON! Chibi Stage</h3>
      <ul>
        <li><strong>Manual Boot Selector</strong>: POST halts for operator input (<code>1-4</code>, Arrows + Enter, <code>DEL/F2</code>, <code>F8</code>, <code>ESC</code>).</li>
        <li><strong>K-ON! Pixel Stage</strong>: 5 animated <code>64x64</code> pixel-art chibis (<code>Yui</code>, <code>Mio</code>, <code>Ritsu</code>, <code>Mugi</code>, <code>Azusa</code>) with walking/idle poses, hops, pause toggle, and interactive speech bubbles.</li>
        <li><strong>AwardBIOS Setup</strong>: Live CPU/resolution/VFS readout, persisted <code>Quick Boot</code>, <code>Boot Sound</code>, default theme, and live FPS health monitor.</li>
        <li><strong>Dual-Persona User Profiles</strong>: <code>Recruiter</code> (Administrator, Luna Blue + Bliss, career desktop &amp; WordPad CV) vs <code>Guest</code> (Limited Sandbox, Olive Green + Autumn Hills, Winamp K-ON! &amp; Minesweeper, curated fun desktop, XP Admin security guards, and 1-click Fast User Switch).</li>
        <li><strong>F8 Safe Mode</strong>: Boots into classic high-contrast Safe Mode (4-corner watermarks) or direct <code>Safe Mode with Command Prompt</code>.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Global Right-Click &amp; XP Cursor Pack</h3>
      <ul>
        <li><strong>Native Context Takeover</strong>: Replaces browser right-click everywhere with XP menus for Desktop, Icons, Taskbar, Tabs, Title Bars, Explorer, and text inputs.</li>
        <li><strong>DevTools Escape Hatch</strong>: Hold <code>Shift + Right-Click</code> whenever native browser inspection is needed.</li>
        <li><strong>App-Safe Guards</strong>: Preserves right-click secondary color in <strong>MS Paint</strong> and mine flagging in <strong>Minesweeper</strong>.</li>
        <li><strong>11-State XP Cursors</strong>: Crisp inline SVG Windows XP cursors with a live toggle back to system defaults in Display Properties.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Interactive System Tray &amp; Dockable Taskbar</h3>
      <ul>
        <li><strong>Live System Tray</strong>: Collapsible <code>&lt;</code> chevron, vertical Volume slider + 3-channel Mixer, live <code>Local Area Connection Status</code> (online detection, packets, <code>Repair</code>), and <code>Date &amp; Time</code> calendar + SVG analog clock.</li>
        <li><strong>Editable Taskbar</strong>: Drag-to-reorder open Window Tabs, pin/unpin/reorder <strong>Quick Launch</strong> shortcuts, <code>Cascade</code> / <code>Tile</code> / <code>Show Desktop</code>.</li>
        <li><strong>4-Edge Docking</strong>: Unlock the taskbar and drag it to <code>Bottom</code>, <code>Top</code>, <code>Left</code>, or <code>Right</code> (plus <code>Auto-hide</code>).</li>
        <li><strong>Start Menu Live Search</strong>: Instant search box at the bottom of the Start Menu across all 23 apps, Settings categories, live <code>C:\</code> VFS files, and IE6 web search with full keyboard navigation.</li>
        <li><strong>Mobile &amp; Touch Ready</strong>: Dynamic <code>100dvh</code> shell, auto-maximized mobile windows, single-tap open + long-press XP menu on touchscreens, and an authentic XP Landscape orientation notice.</li>
        <li><strong>Window Switcher</strong>: Classic center overlay via <code>Alt+Tab</code>, <code>Alt+Q</code>, or <code>Alt+`</code>.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Persistent VFS &amp; Lossless Raw Wallpapers</h3>
      <ul>
        <li><strong>IndexedDB File System</strong>: Shared <code>C:\</code> directory tree with cross-folder <code>Cut / Copy / Paste</code>, drag-to-folder, and per-item Recycle Bin <code>Restore</code>.</li>
        <li><strong>Host PC Drag-and-Drop</strong>: Drop local <code>.txt</code>, <code>.md</code>, <code>.json</code>, <code>.png</code>, <code>.jpg</code>, <code>.webp</code>, <code>.avif</code>, or <code>.gif</code> files straight onto the XP Desktop or Explorer.</li>
        <li><strong>Lossless Raw Wallpapers</strong>: <code>Browse...</code> stores original image <code>Blob</code>s verbatim in IndexedDB (no downscaling or 5 MB <code>localStorage</code> cap) with <code>Fill</code>, <code>Fit</code>, <code>Stretch</code>, <code>Center</code>, and <code>Tile</code> modes.</li>
        <li><strong>Power &amp; Screen Savers</strong>: Grayscale fade <code>Turn Off Computer</code> modal + live Canvas <code>3D Starfield</code>, <code>Mystify</code>, and <code>Marquee</code> screen savers.</li>
      </ul>
    </td>
  </tr>
</table>

---

## Included Applications (23)

### Core & Portfolio Suite

| Application | Run Alias | Key Features |
| :--- | :--- | :--- |
| **Visual Studio Code** | `code`, `vscode` | Lazy-loaded CodeMirror 6 IDE with Dark+ and Light+ themes, `C:\Workspace` starter projects (`hello-portfolio`, `canvas-playground`, `todo-app`), live split HTML/CSS/JS/Markdown preview, integrated console bridge, Command Palette (`Ctrl+Shift+P`), single-file HTML export, and `http://localhost:5500/` IE6 Live Server handoff |
| **Who Am I (Interactive Profile)** | `whoami`, `profile` | 6-chapter Editorial Light minimalist developer profile with custom interactive cursor and spark bursts, clickable and pettable K-ON! pixel chibi hosts, live GitHub telemetry counters, interactive tech stack & project launches, Web Audio BGM, and `1200x675` PNG Profile Card export |
| **About Me (System Properties)** | `about` | Tabbed XP sheet (`General`, `Skills`, `Experience`, `Links`), live GitHub stats, Recruiter Fast-Link copy, `.txt` & WordPad PDF CV |
| **WordPad (Formatted CV / PDF)** | `wordpad`, `cv` | Recruiter-ready 1-page formatted CV sheet with zoom controls and clean `@media print` 1-page PDF export (`Ctrl+P`) |
| **Windows Explorer** | `explorer` | Blue XP task pane, persistent editable Address History, multi-select, `Cut/Copy/Paste`, internal drag-to-folder, Recycle Bin restore |
| **Notepad** | `notepad` | Classic XP **Font Picker** (8 fonts, Bold/Italic, sizes, live preview, persisted), quick Format Bar, `Ctrl+F`/`Ctrl+H` Find & Replace, `Ctrl+G` Go To Line, Zoom (`50%`-`200%`), `Ctrl+P` Print, dirty close guard, VFS save, word/char stats |
| **Command Prompt** | `cmd` | `help`, `dir`, `cd`, `tree`, `type`, `mkdir`, `copy`, `move`, `ren`, `attrib`, `del`, `neofetch`, `sysinfo`, `color`, `start`, `bios`, `shutdown` |
| **Task Manager** | `taskmgr` | Live window/process lists (`Switch To`, `End Task`, row menu), `Shut Down` menu, real-time CPU & Memory SVG charts |
| **Run Dialog** | `Alt + R` | Quick command launcher with persisted `localStorage` MRU history and `bsod` easter egg |

### Classic Nostalgia Suite

| Application | Run Alias | Key Features |
| :--- | :--- | :--- |
| **Windows Picture & Fax Viewer** | `photoviewer` | Default image handler for Desktop & Explorer: VFS + built-in K-ON! & wallpaper gallery, smooth zoom (`25%`-`400%`), drag-pan, rotate/flip, 6 live filters + brightness/contrast/saturation sliders, slideshow, filmstrip, PC drag-drop, lossless Set Wallpaper, Edit in Paint |
| **MS Paint** | `mspaint` | Enhanced XP Studio: 12 tools (Pencil, Brush, Airbrush, Eraser, BFS Fill, Eyedropper, Text, Line, Rect, Rounded Rect, Ellipse, Triangle), Outline/Fill/Both shapes, 1-32px Size & Opacity sliders, 50%-200% Zoom + Pixel Grid, Custom Hex Color Picker + 28 XP swatches, 25-step Undo/Redo, Open PC, Photo Viewer handoff, raw Set Wallpaper |
| **Minesweeper** | `winmine` | Beginner / Intermediate / Expert, safe first click, flood-fill, right-click flags, classic chording, LED counters, 4-state smiley |
| **Winamp 2.91 (K-ON! HTT)** | `winamp` | 5 K-ON! Ho-Kago Tea Time multi-instrument synth tracks + chibi avatars, 10-band Graphic EQ, Preamp/Balance/Speed tuning, 6 EQ presets, Spectrum/Oscilloscope visualizer, local `.mp3`/`.wav` drag-and-drop |
| **VLC Media Player** | `vlc`, `video` | Pure Modern Split Studio Light video player with K-ON! Pinterest masonry library, hover previews, 10-band Graphic EQ, 0-200% overdrive audio, A-B loop, frame step, hover timeline frame preview, `.srt`/`.vtt` subtitles with delay offset, video adjustments, PNG snapshot, and IndexedDB local video uploads |
| **Internet Explorer 6** | `iexplore` | Multi-tab browsing (`+` New Tab, `Alt+T`/`Alt+W`, duplicate/close tab menu) + portfolio intranet: live URLs (`Wikipedia`, `Archive.org`, Spotify embeds), **Live Server (`http://localhost:5500/`)** handoff for VS Code `C:\Workspace` projects, **YouTube Retro Player**, live **XP Web Search**, X-Frame security notice, editable `History`/`Favorites`, Guestbook |
| **Calculator** | `calc` | Standard XP calculator with `MC/MR/MS/M+`, `Digit Grouping`, display context menu, and full keyboard input |

### System Control Panel Dialogs

| Application | Run Alias | Key Features |
| :--- | :--- | :--- |
| **Windows Settings** | `settings`, `control` | Unified 9-category Hybrid XP Settings hub (`System`, `Personalization`, `Apps & Defaults`, `Network`, `Time`, `Accounts`, `Accessibility`, `Privacy & Storage`, `About`): live CPU/GPU/display telemetry, Rename this PC, working Default Apps (`.png`/`.txt`), C:\ storage breakdown, High Contrast & Reduce Motion |
| **Display Properties** | `desk.cpl` | 5 tabs: `Themes`, `Desktop` (raw `Browse...` + 5 Position modes), `Screen Saver` (live CRT + fullscreen Preview), `Appearance` (Mouse Pointers), `Settings` (Restore OS) |
| **Volume Control** | `sndvol32` | 3-channel vertical mixer (`Master`, `System Sounds`, `Winamp Player`) with per-channel Mute and `Test Sound` |
| **Local Area Connection** | `ncpa.cpl` | Live `navigator.onLine` status, ticking duration timer, animated packet counters, `Disable/Enable`, 3-step `Repair` |
| **Date and Time Properties** | `timedate.cpl` | Interactive monthly calendar, live ticking SVG analog clock, real time zone readout, `12h`/`24h` toggle |
| **File & Folder Properties** | `Alt + Enter` | Live VFS metadata inspector, inline rename, recursive folder stats, `Read-only` and `Hidden` attributes |
| **Taskbar Properties** | `taskbar` | Visual edge preview, `Lock`, `Auto-hide`, `Show Quick Launch`, `Show Clock`, `12h/24h`, and 4-edge docking selector |

---

## Recruiter Deep-Links

Share direct links that skip BIOS and open a specific app or Luna theme automatically:

| URL Query | Result |
| :--- | :--- |
| `https://levertize.github.io/xp-retro-os/?skip=1&app=vscode` | Opens **Visual Studio Code** directly on `C:\Workspace\hello-portfolio` with CodeMirror 6, live split preview, and `http://localhost:5500/` IE6 Live Server handoff |
| `https://levertize.github.io/xp-retro-os/?skip=1&app=whoami` | Skips BIOS directly to **Who Am I (Interactive Profile)** 6-chapter Editorial Light showcase |
| `https://levertize.github.io/xp-retro-os/?skip=1&app=about-me` | Skips BIOS directly to **About Me (System Properties)** |
| `https://levertize.github.io/xp-retro-os/?skip=1&app=wordpad` | Skips BIOS directly to the **WordPad Formatted CV / Print PDF** viewer |
| `https://levertize.github.io/xp-retro-os/?skip=1&app=settings&tab=about` | Skips BIOS directly to **Windows Settings -> About This PC** (live CPU/GPU specs) |
| `https://levertize.github.io/xp-retro-os/?skip=1&app=photo-viewer` | Opens **Windows Picture and Fax Viewer** with built-in K-ON! &amp; VFS gallery |
| `https://levertize.github.io/xp-retro-os/?skip=1&app=winamp` | Launches **Winamp 2.91 K-ON! HTT Player** with 10-band EQ &amp; visualizer |
| `https://levertize.github.io/xp-retro-os/?skip=1&app=vlc` | Opens **VLC Media Player** in Split Studio Light with the built-in K-ON! video library |
| `https://levertize.github.io/xp-retro-os/?skip=1&app=ie6` | Skips BIOS directly to **Internet Explorer 6** (Multi-Tab, YouTube Retro, XP Search) |
| `https://levertize.github.io/xp-retro-os/?skip=1&app=paint&theme=olive-green` | Launches **MS Paint Studio** in the **Olive Green** Luna theme |

---

## Getting Started

```bash
# 1. Clone the repository
git clone https://github.com/Levertize/xp-retro-os.git
cd xp-retro-os

# 2. Install dependencies
npm install

# 3. Start local development server
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

### Personalizing Portfolio Content

All developer details, skills, education/experience, featured GitHub projects, and `README_CV.txt` copy live in a single typed file:

```text
src/data/portfolio.ts
```

Updating that file propagates automatically across **About Me**, **Notepad**, **Windows Explorer (`C:\Projects`)**, **Command Prompt (`neofetch`)**, and **Internet Explorer 6**.

---

<details>
<summary><strong>Project Structure</strong></summary>

```text
xp-retro-os/
├── DESIGN.md                         # Windows XP Luna design tokens & component spec
├── public/
│   └── sprites/kon/                  # 10 Sprite-AI 64x64 pixel-art K-ON! chibi PNGs
└── src/
    ├── data/portfolio.ts             # Centralized portfolio profile & 8 real GitHub projects
    ├── styles/                       # tokens.css, xp-chrome.css, xp-cursors.css
    ├── core/
    │   ├── audio/retroAudio.ts       # 3-channel procedural Web Audio synth
    │   ├── vfs/                      # indexedDbAdapter.ts (VFS) & wallpaperDb.ts (raw Blobs)
    │   └── registry.ts               # 17-app registry metadata
    ├── stores/                       # window, vfs, system, desktop, contextMenu Zustand stores
    ├── components/
    │   ├── boot/                     # BiosScreen, BiosChibiStage, BiosSetupScreen, BootMenuScreen, WelcomeLogin, BSOD
    │   ├── context-menu/             # GlobalContextMenu (global XP right-click engine)
    │   ├── desktop/                  # DesktopCanvas, BlissWallpaper, ScreenSaverOverlay
    │   ├── system/                   # PowerModal (grayscale Turn Off / Log Off)
    │   ├── taskbar/                  # Multi-edge Taskbar, TrayVolumePopover, StartMenu
    │   ├── window/                   # 60 FPS WindowFrame, Radix AppMenuBar, AltTabSwitcher
    │   └── icons/XpIcons.tsx         # 45 custom inline SVG Windows XP icons
    └── apps/                         # 12 core/nostalgia apps + 5 system dialogs under apps/system/
```

</details>

<details>
<summary><strong>Keyboard Shortcuts</strong></summary>

| Shortcut | Action |
| :--- | :--- |
| `1-4` / `Arrows + Enter` | Select boot target on BIOS POST screen |
| `DEL` / `F2` | Enter Phoenix - AwardBIOS Setup Utility (`F9` defaults, `F10` save & exit) |
| `F8` | Open Windows Advanced Boot Menu (`Safe Mode` / `Safe Mode with CMD`) |
| `ESC` | Skip boot/loading, dismiss BSOD or Screen Saver, close open menus/modals |
| `Shift + Right-Click` | Open native browser context menu (DevTools escape hatch) |
| `Alt + R` | Launch Windows XP Run dialog |
| `Alt + Tab` / `Alt + Q` / `Alt + \`` | Open classic Windows XP Window Switcher |
| `Ctrl + C / X / V / A` | Copy, Cut, Paste, Select All in Explorer (and Desktop shortcuts) |
| `Ctrl + F` / `Ctrl + H` | Find / Replace dialog in Notepad |
| `Ctrl + S` / `Ctrl + N` | Save or create file in Notepad and MS Paint |
| `Ctrl + Z` / `Ctrl + Y` | Undo / Redo canvas strokes in MS Paint |
| `F2` / `Del` / `Alt + Enter` | Rename, delete, or inspect Properties for selected Desktop/Explorer item |

</details>

---

<div align="center">

Built by **[Iqbal Dwi Ganjar Saefullah (@Levertize)](https://github.com/Levertize)** · [LinkedIn](https://www.linkedin.com/in/iqballdwi/) · [Email](mailto:iqbaldwi163@gmail.com)

MIT License

</div>
