# Windows XP Retro OS Portfolio (v2.0)

An interactive, client-side **Windows XP Luna** desktop operating system built in the browser as a developer portfolio for **Iqbal Dwi Ganjar Saefullah (`@Levertize`)**.

Built with React 19, TypeScript, Vite, Tailwind CSS, Zustand, GSAP, Motion, Radix UI, IndexedDB, and Web Audio API.

## Highlights

- **Interactive Pre-Boot BIOS & Advanced Boot Menu**:
  - Hardware POST sequence with a **manual boot selector** (`Boot Windows XP`, `BIOS Setup`, `F8 Boot Menu`, or `Skip to Desktop`) accompanied by an animated **K-ON! pixel-art chibi stage** (`Yui`, `Mio`, `Ritsu`, `Mugi`, `Azusa` — 10 crisp `64x64` pixel sprites with walking, idle, hop, and click-quote interactions).
  - Full blue-and-yellow **Phoenix - AwardBIOS CMOS Setup Utility (`DEL` / `F2`)** with live browser/VFS specs (`Standard CMOS`), persisted `Quick Boot`, `Boot Audio Chime`, `Default Theme`, `Boot Priority` (`Advanced BIOS`), live `rAF` FPS monitor (`PC Health`), `F9 Load Defaults`, and `F10 Save & Exit`.
  - **Windows Advanced Options Menu (`F8`)** supporting `Start Windows Normally`, `Safe Mode` (4-corner watermarks), and `Safe Mode with Command Prompt`.
- **Global XP Right-Click & Classic Windows XP Cursors**:
  - Suppresses the native browser right-click menu across the entire OS screen (`Shift + Right-Click` reserved for browser DevTools) and renders context-aware Windows XP menus everywhere: Desktop, Desktop Icons, Taskbar, Window Tabs, Title Bars, Quick Launch, Explorer, Notepad/CMD/IE6, and text inputs (`Undo / Cut / Copy / Paste / Select All`), while preserving right-click painting in MS Paint and flagging in Minesweeper.
  - Custom 11-state **Windows XP SVG Cursor Pack** (`default`, `pointer`, `text`, `move`, 8-way resize arrows, `wait`, `not-allowed`, `crosshair`) toggleable back to system defaults in Display Properties.
- **Interactive System Tray & Multi-Edge Dockable Taskbar**:
  - Collapsible tray chevron (`<`), vertical **Volume** popup slider + 3-channel **Volume Control** mixer (`Master`, `System Sounds`, `Winamp Player`), live **Local Area Connection Status** (online/offline detection, duration timer, packet counters, `Repair`, `Disable/Enable`), and **Date & Time Properties** (interactive monthly calendar, live ticking SVG analog clock, `12h`/`24h` format).
  - Drag-to-reorder open Window Tabs, editable **Quick Launch** bar (`Show Desktop` + pinned apps), Taskbar context menu (`Cascade`, `Tile Horizontal/Vertical`, `Lock the Taskbar`, `Auto-hide`), unlockable **4-edge docking (`Bottom` / `Top` / `Left` / `Right`)**, and classic **`Alt+Tab` / `Alt+Q` / `Alt+\``** window switcher.
- **Authentic Luna Chrome, Lossless Raw Wallpapers & Screen Savers**:
  - Live switching across **Luna Blue**, **Olive Green**, and **Silver** themes, 45 custom inline SVG retro icons, and 4 built-in SVG/CSS wallpapers (*Bliss*, *Autumn*, *Starry*, *Teal*).
  - **Lossless Raw Wallpaper Upload (`Browse...`)**: stores uploaded `PNG`, `JPG`, `WebP`, `AVIF`, `GIF`, `BMP`, and `SVG` images verbatim as raw `Blob`s in IndexedDB (zero downscaling, zero recompression, no 5 MB `localStorage` limit) with classic XP `Fill`, `Fit`, `Stretch`, `Center`, and `Tile` modes.
  - **Live Canvas Screen Savers** (`3D Starfield`, `Mystify`, `Marquee`) with CRT preview, fullscreen preview, and desktop idle timer, plus classic **Turn Off Computer** (smooth grayscale desktop fade + `Stand By` / `Turn Off` / `Restart`) and **Log Off** modals.
- **Persistent Virtual File System (IndexedDB)**:
  - Unified `C:\` tree shared across Desktop, Explorer, Notepad, MS Paint, and Command Prompt with cross-folder `Cut / Copy / Paste`, internal drag-to-folder, Recycle Bin per-item `Restore` / `Restore All`, host PC Drag-and-Drop file import, and one-click `Restore Default OS`.

## Included Applications (17)

| Application | Capabilities |
| :--- | :--- |
| **System Properties (About Me)** | Tabbed XP dialog (`General`, `Skills`, `Experience`, `Links`), direct GitHub/LinkedIn/email actions, and plain-text CV download. |
| **Windows Explorer (`My Computer`)** | Classic XP task pane, persistent editable Address History dropdown, multi-select (`Ctrl`/`Shift`), `Cut/Copy/Paste`, internal drag-to-folder, inline rename (`F2`), Recycle Bin restore, and host drag-and-drop. |
| **Notepad** | Menu bar (`File`, `Edit`, `Format`, `View`, `Help`), `Ctrl+F` Find & `Ctrl+H` Replace dialog, unsaved-changes close guard (`Yes / No / Cancel`), VFS save/export, and `Ln/Col` status bar. |
| **Command Prompt (`cmd.exe`)** | VFS-backed shell with history (`help`, `dir`, `cd`, `tree`, `type`, `mkdir`, `copy`, `move`, `ren`, `attrib`, `del`, `neofetch`, `sysinfo`, `color`, `start`, `bios`, `shutdown`, `cls`, `exit`). |
| **MS Paint** | `640x400` HTML5 Canvas with 8 tools (including BFS flood-fill), 20-step Undo/Redo, 28-color XP palette (`Ctrl+N`/`Ctrl+S`), PNG export, VFS save, and **Set as Desktop Wallpaper** (preserves raw original image if unedited). |
| **Minesweeper** | Beginner (`9x9`), Intermediate (`16x16`), and Expert (`30x16`) modes, safe first click, flood-fill, right-click flags, classic chording, LED counters, and 4-state smiley reset. |
| **Winamp 2.91** | Dark charcoal skin, green LCD readout, 4 procedural Web Audio tracks synced with the 3-channel OS Volume Mixer, live `AnalyserNode` spectrum bars, Spacebar Play/Pause, and playlist. |
| **Internet Explorer 6** | Early-2000s retro portfolio browser showcasing 8 real GitHub projects, persistent editable `History` & `Favorites` sidebars (`localStorage`), and a Visitor Guestbook. |
| **Display Properties** | 5 tabs (`Themes`, `Desktop` raw Browse + Position, `Screen Saver` live Canvas + Preview, `Appearance` + Mouse Pointers toggle, `Settings` + System Recovery). |
| **Windows Task Manager** | Live window/process tables (`Switch To`, `End Task`, row right-click menu), `Shut Down` menu, and real-time green-on-black CPU & Memory SVG charts. |
| **Run Dialog (`Alt+R`)** | Quick launcher with persisted MRU history supporting `notepad`, `mspaint`, `cmd`, `calc`, `winmine`, `winamp`, `iexplore`, `explorer`, `taskmgr`, `desk.cpl`, `sndvol32`, `ncpa.cpl`, `timedate.cpl`, `taskbar`, `bios`, `about`, `shutdown`, and `bsod`. |
| **Calculator** | Standard XP calculator with memory registers (`MC`, `MR`, `MS`, `M+`), `Digit Grouping`, display context menu, and keyboard input. |
| **Volume Control (Mixer)** | 3-channel vertical audio mixer (`Master Volume`, `System Sounds`, `Winamp Player`) with per-channel Mute and chime test. |
| **Local Area Connection Status** | Live online/offline network status, ticking duration timer, animated packet counters, `Disable/Enable`, and 3-step `Repair` workflow. |
| **Date and Time Properties** | Interactive monthly calendar, live ticking SVG analog clock face, real time zone readout, and `12-hour` / `24-hour` taskbar clock toggle. |
| **File & Folder Properties** | Live VFS inspection (editable name, path, recursive folder stats, timestamps, `Read-only` and `Hidden` attributes). |
| **Taskbar Properties** | Miniature preview and toggles for `Lock`, `Auto-hide`, `Show Quick Launch`, `Show Clock`, `12h/24h`, and 4-edge screen docking. |

## Tech Stack

- **Core**: React 19, TypeScript 5.7, Vite 6
- **Styling**: Tailwind CSS v4 + custom Windows XP Luna CSS tokens (`tokens.css`, `xp-chrome.css`, `xp-cursors.css`)
- **State & Persistence**: Zustand (`window`, `vfs`, `system`, `desktop`, `contextMenu` stores) + IndexedDB (`vfs` + lossless raw `wallpaper`) + `localStorage`
- **Motion & Accessibility**: GSAP (POST timeline), Motion (`StartMenu` transitions), `@formkit/auto-animate`, Radix UI (`Menubar`)
- **Audio & Graphics**: Native Web Audio API (3-channel synth + Winamp sequencer), HTML5 Canvas 2D, 45 inline SVG icons, pixel-art sprites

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
| `1-4` / `Arrows + Enter` | Select boot option on the BIOS POST screen |
| `DEL` / `F2` | Enter Phoenix - AwardBIOS Setup Utility (`F9` defaults, `F10` save & exit) |
| `F8` | Open Windows Advanced Boot Menu (`Safe Mode` / `Safe Mode with CMD`) |
| `ESC` | Skip boot/loading, dismiss BSOD or Screen Saver, or close active menus/modals |
| `Shift + Right-Click` | Open native browser context menu (DevTools escape hatch) |
| `Alt + R` | Open the Windows XP Run dialog |
| `Alt + Tab` / `Alt + Q` / `Alt + \`` | Open classic Windows XP Window Switcher |
| `Ctrl + C / X / V / A` | Multi-item file Copy, Cut, Paste, Select All in Explorer (and Desktop shortcuts) |
| `Ctrl + F` / `Ctrl + H` | Open Find / Replace dialog inside Notepad |
| `Ctrl + S` / `Ctrl + N` | Save or create file inside Notepad and MS Paint |
| `Ctrl + Z` / `Ctrl + Y` | Undo / Redo canvas stroke inside MS Paint |
| `F2` / `Del` / `Alt + Enter` | Rename, delete, or open Properties for selected Desktop/Explorer item |

## License

MIT License. Built by [Iqbal Dwi Ganjar Saefullah (@Levertize)](https://github.com/Levertize).
