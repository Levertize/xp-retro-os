# Windows XP Retro OS Portfolio

An interactive, client-side **Windows XP Luna** desktop operating system built in the browser as a developer portfolio for **Iqbal Dwi Ganjar Saefullah (`@Levertize`)**.

Built with React 19, TypeScript, Vite, Tailwind CSS, Zustand, GSAP, Motion, Radix UI, and IndexedDB.

## Highlights

- **Authentic Windows XP Luna Chrome**: Classic Luna Blue default theme with live theme switching (**Luna Blue**, **Olive Green**, **Silver**), 3D beveled controls, 34 custom inline SVG retro icons, and 4 built-in SVG/CSS wallpapers (*Bliss*, *Autumn*, *Starry*, *Teal*).
- **Cinematic Boot & Logon Flow**: GSAP-choreographed BIOS POST sequence, Windows XP loading screen, and Welcome Logon screen (`Recruiter` and `Guest` sessions) with an instant `Skip Boot` (`ESC`) shortcut.
- **Interactive Desktop & 60 FPS Window Manager**:
  - Draggable and 8-way resizable windows with viewport clamping, focus stacking, state-preserving minimize, maximize/restore, and Taskbar sync.
  - Freeform or grid-snapped desktop icon drag-and-drop (single and multi-select marquee), `localStorage` position persistence, `Auto Arrange Icons`, `Align to Grid`, and drag-to-Recycle-Bin deletion.
- **Persistent Virtual File System (IndexedDB)**:
  - Unified `C:\` directory tree shared across Desktop, Windows Explorer, Notepad, MS Paint, and Command Prompt.
  - Supports dragging and dropping local `.txt`, `.md`, `.json`, `.png`, `.jpg`, `.webp`, and `.gif` files straight from your host computer onto the XP Desktop or Explorer folders, plus one-click `Restore Default OS`.
- **Zero-Asset Web Audio Synth**: Procedural Web Audio API chimes (startup, click, error, minimize, shutdown) and a 4-track retro chiptune/synth sequencer with a live frequency spectrum visualizer.

## Included Applications (12)

| Application | Capabilities |
| :--- | :--- |
| **System Properties (About Me)** | Tabbed XP dialog (`General`, `Skills`, `Experience`, `Links`), direct GitHub/LinkedIn/email actions, and plain-text CV download. |
| **Windows Explorer (`My Computer`)** | Classic XP task pane, address bar navigation, Icons & Details views, inline rename (`F2`), delete (`Del`), file associations, and host drag-and-drop. |
| **Notepad** | Menu bar (`File`, `Edit`, `Format`, `View`, `Help`), opens/saves VFS files, `.txt` export, word wrap, dirty state indicator, and `Ln/Col` status bar. |
| **Command Prompt (`cmd.exe`)** | Interactive VFS-backed shell with command history (`help`, `dir`, `cd`, `type`, `mkdir`, `echo ... > file`, `del`, `neofetch`, `color`, `start <app>`, `cls`, `exit`). |
| **MS Paint** | `640x400` HTML5 Canvas with 8 tools (including BFS flood-fill), 4 stroke sizes, 20-step Undo/Redo, 28-color XP palette, PNG export, save to VFS Desktop, and live **Set as Desktop Wallpaper**. |
| **Minesweeper** | Beginner (`9x9`), Intermediate (`16x16`), and Expert (`30x16`) modes, guaranteed-safe first click, flood-fill reveal, right-click flags, LED counters, and 4-state smiley reset. |
| **Winamp 2.91** | Classic dark charcoal skin, green LCD readout, 4 procedural Web Audio tracks, live `AnalyserNode` spectrum bars, volume/seek sliders, and interactive playlist. |
| **Internet Explorer 6** | Early-2000s retro portfolio browser with Back/Forward history, address bar, favorites, project case study pages, and a `localStorage`-backed Visitor Guestbook. |
| **Display Properties** | Live miniature CRT monitor preview, Luna Blue / Olive Green / Silver theme switcher, built-in and VFS image wallpaper selector, and OS reset controls. |
| **Windows Task Manager** | Live window/process tables with working `End Task` and `Switch To`, plus real-time green-on-black CPU & Memory SVG charts. |
| **Run Dialog (`Alt+R`)** | Quick launcher supporting `notepad`, `mspaint`, `cmd`, `calc`, `winmine`, `winamp`, `iexplore`, `explorer`, `taskmgr`, `desk.cpl`, `about`, and `bsod`. |
| **Calculator** | Standard XP calculator with memory registers (`MC`, `MR`, `MS`, `M+`), unary operations, and active-window keyboard input. |

## Tech Stack

- **Core**: React 19, TypeScript 5.7, Vite 6
- **Styling**: Tailwind CSS v4 + custom Windows XP Luna CSS tokens (`src/styles/tokens.css`, `src/styles/xp-chrome.css`)
- **State & Persistence**: Zustand (`window`, `vfs`, `system`, `desktop` stores) + IndexedDB + `localStorage`
- **Motion & Accessibility**: GSAP (boot timeline), Motion (`StartMenu` transitions), `@formkit/auto-animate` (taskbar/file lists), Radix UI (`ContextMenu`, `Menubar`)
- **Audio & Graphics**: Native Web Audio API, HTML5 Canvas 2D, inline SVG iconography

## Project Structure

```text
xp-retro-os/
├── DESIGN.md                 # Windows XP Luna design system & token specification
├── src/
│   ├── data/
│   │   └── portfolio.ts      # Centralized portfolio profile, skills, experience & projects
│   ├── styles/               # Theme tokens (Luna Blue, Olive Green, Silver) & XP chrome CSS
│   ├── core/
│   │   ├── audio/            # Procedural Web Audio API retro chimes
│   │   ├── vfs/              # IndexedDB persistence adapter
│   │   └── registry.ts       # App metadata registry
│   ├── stores/               # Zustand stores (window, vfs, system, desktop)
│   ├── components/
│   │   ├── boot/             # BIOS POST, XP Loading, Welcome Login, BSOD overlay
│   │   ├── desktop/          # Draggable DesktopCanvas, marquee, host drop, wallpapers
│   │   ├── taskbar/          # Taskbar, System Tray clock/audio, 2-column StartMenu
│   │   ├── window/           # 60 FPS WindowFrame, Radix AppMenuBar, AppRenderer
│   │   └── icons/            # 34 inline SVG Windows XP icons
│   └── apps/                 # 12 self-contained desktop applications
```

## Getting Started

### Prerequisites

- Node.js 20+
- npm 10+

### Installation & Development

```bash
git clone https://github.com/Levertize/xp-retro-os.git
cd xp-retro-os
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### Production Build

```bash
npm run build
npm run preview
```

## Customization

All personal details, links, experience entries, featured repositories, and `README_CV.txt` content are centralized in a single typed file:

- [`src/data/portfolio.ts`](src/data/portfolio.ts)

Editing that file updates **About Me**, **Notepad (`README_CV.txt`)**, **Windows Explorer (`C:\Projects`)**, **Command Prompt (`neofetch`)**, and **Internet Explorer 6** simultaneously.

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `ESC` | Skip boot/login sequence, dismiss BSOD, or close open Start Menu |
| `Alt + R` | Open the Windows XP Run dialog |
| `Enter` | Launch selected desktop icon |
| `Ctrl + S` / `Ctrl + N` | Save or create file inside Notepad |
| `Ctrl + Z` / `Ctrl + Y` | Undo / Redo canvas stroke inside MS Paint |
| `F2` / `Del` | Rename or delete selected item in Windows Explorer |

## License

MIT License. Built by [Iqbal Dwi Ganjar Saefullah (@Levertize)](https://github.com/Levertize).
