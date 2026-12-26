---
name: "Windows XP Luna"
description: "Authentic 2001–2005 Windows XP Luna Blue design system with tactile 3D beveled controls, glossy multi-stop title bars, Olive Green and Silver theme variants, and mobile adaptive rules."
---

# Windows XP Luna Design System

## Overview

The **Windows XP Luna** design system powers an interactive browser-OS developer portfolio built for recruiters and technical visitors. Rooted in the tactile skeuomorphic craft of 2001–2005 desktop computing, it pairs glossy blue window chrome, crisp 3D beveled controls, and rolling green meadow desktop atmosphere with high-clarity technical content.

- **Target Audience:** Engineering recruiters, hiring managers, and technical peers exploring a developer's background, projects, and interactive retro-OS craft.
- **Design Style:** Authentic **Tactile / Skeuomorphic** desktop UI — multi-stop vertical gradients, 1px–2px beveled inset/outset borders, crisp classic sans-serif typography, and zero modern glassmorphism, backdrop blurs, or SaaS card slop.
- **Iconography Rule:** All desktop, window, taskbar, and tool icons are rendered as **inline `<svg>`** pixel-crisp vector illustrations. Do not use icon fonts or emojis.

## Colors

The system centers on the iconic **Luna Blue** (`#0054E3`) active chrome paired with **Classic XP Beige** (`#ECE9D8`) dialog surfaces, **Start Meadow Green** (`#3C9E28`), and **Crisp Ink** (`#191B24`) on light surfaces. Alternative **Olive Green** (`#6E8243`) and **Silver** (`#7C7F8D`) Luna theme palettes are included as semantic theme tokens for display-property switching.

- **Primary (`#003FAF` / `#0054E3`):** Active window title bars, focused taskbar tabs, primary focus rings, and interactive Luna highlights.
- **Secondary (`#2A7B1C` / `#3C9E28`):** The glossy green Start button and active system confirmations.
- **Surface (`#ECE9D8`):** Classic warm-gray XP dialog and window body surface, paired with `#FFFFFF` (`surface-container-lowest`) for document canvases, list views, and text editors.
- **Bevel & Outline (`#ACA899`, `#7F9DB9`):** 3D shadow/highlight borders and classic XP input outlines.

```yaml
colors:
  luna-blue: "#0054E3"
  luna-blue-dark: "#003FAF"
  luna-blue-light: "#3D95FF"
  start-green: "#2A7B1C"
  start-green-bright: "#3C9E28"
  xp-beige: "#ECE9D8"
  xp-bevel-light: "#FFFFFF"
  xp-bevel-shadow: "#ACA899"
  xp-bevel-dark: "#716F64"
  xp-input-border: "#7F9DB9"
  xp-tray-blue: "#0F8FEF"
  xp-orange-accent: "#FF7A00"
  olive-primary: "#5B6E32"
  olive-accent: "#A5BD68"
  olive-surface: "#ECE9D8"
  silver-primary: "#636675"
  silver-accent: "#B8BAC8"
  silver-surface: "#F1F1F5"
  light:
    primary: "#003FAF"
    on-primary: "#FFFFFF"
    primary-container: "#0054E3"
    on-primary-container: "#FFFFFF"
    secondary: "#2A7B1C"
    on-secondary: "#FFFFFF"
    secondary-container: "#3C9E28"
    on-secondary-container: "#242424"
    tertiary: "#882600"
    on-tertiary: "#FFFFFF"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    background: "#3A6EA5"
    on-background: "#FFFFFF"
    surface: "#ECE9D8"
    surface-dim: "#D4D0C8"
    surface-bright: "#F5F4EA"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F7F6F0"
    surface-container: "#ECE9D8"
    surface-container-high: "#E2DFCD"
    surface-container-highest: "#D4D0C8"
    on-surface: "#191B24"
    on-surface-variant: "#434655"
    outline: "#7F9DB9"
    outline-variant: "#ACA899"
```

### Luna Theme Palettes (Blue, Olive Green, Silver)

| Theme | Title Bar Gradient (Top → Mid → Bottom) | Taskbar Base | System Tray | Window Surface |
| :--- | :--- | :--- | :--- | :--- |
| **Luna Blue (Default)** | `#3D95FF` → `#0054E3` → `#003BB5` | `#245EDC` → `#1941A5` | `#1290E8` → `#0970C6` | `#ECE9D8` |
| **Olive Green** | `#A5BD68` → `#6E8243` → `#566832` | `#748B44` → `#596C32` | `#8EA45B` → `#6B7E40` | `#ECE9D8` |
| **Silver** | `#E4E5EC` → `#B2B5C2` → `#7C7F8D` | `#C7C9D3` → `#8F92A0` | `#D5D7E0` → `#A8ABB8` | `#F1F1F5` |

## Typography

Classic Windows XP pairs **Tahoma** for UI controls, **Trebuchet MS** for window title bars, and **Lucida Console** for Notepad and Command Prompt. Since those proprietary desktop fonts are not hosted on Google Fonts, this system substitutes **PT Sans** (crisp humanist sans-serif matching Tahoma's proportions and legibility), **Plus Jakarta Sans** (clean geometric-humanist title bar display), and **Fragment Mono** (crisp fixed-width monospace for Notepad and terminal views).

- **Desktop Scale:** Compact 11px–14px UI density authentic to 2001–2005 desktop dialogs.
- **Mobile Scale:** Increases touch-target body and label sizes (`13px`–`16px`) for phone readability while preserving crisp hierarchy.

```yaml
typography:
  display-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  display-lg-mobile:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: -0.2px
  headline-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 16px
    fontWeight: 700
    lineHeight: 22px
    letterSpacing: 0px
  title-bar:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 13px
    fontWeight: 700
    lineHeight: 18px
    letterSpacing: 0.1px
  body-md:
    fontFamily: "PT Sans"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  body-sm:
    fontFamily: "PT Sans"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0px
  label-lg:
    fontFamily: "PT Sans"
    fontSize: 13px
    fontWeight: 700
    lineHeight: 18px
    letterSpacing: 0px
  label-sm:
    fontFamily: "PT Sans"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 14px
    letterSpacing: 0px
  mono-md:
    fontFamily: "Fragment Mono"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

The workspace follows a **Desktop Canvas + Floating Window** model on desktop (`1440x900`) and a **Maximized Single-Window** model on mobile (`390x844`). A 4px base unit governs internal dialog padding, tab spacing, and button margins.

- **Desktop Workspace (`1440x900`):**
  - Left desktop icon column: `76px` grid cells with `12px` vertical gap, `16px` outer margin.
  - Bottom Taskbar: `30px` fixed height spanning 100% width; Start button (`96px` wide), task buttons (`150px`–`180px` max), System Tray (`110px`–`140px`).
  - Window Chrome: `30px` title bar height, `3px` outer blue frame border, `10px`–`12px` interior dialog padding.
- **Mobile Adaptive Rules (`390x844`):**
  - Active window maximizes to `100%` width and fills viewport height minus the `44px` touch-friendly bottom XP Taskbar.
  - Desktop icons are hidden behind the **Start** menu drawer on mobile so the primary portfolio dialog ("About Me") is immediately readable without horizontal scrolling.
  - Tab strips wrap or scroll cleanly with `40px` minimum touch targets; footer action buttons stack or span equal width (`44px` height).

```yaml
spacing:
  gutter-2xs: 2px
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 32px
  page-margin: 16px
```

## Elevation & Depth

Windows XP Luna communicates hierarchy through **3D bevel borders**, **glossy title bar gradients**, and **crisp drop shadows**—never modern glassmorphism (`backdrop-blur`), frosted layers, or soft SaaS card shadows.

- **3D Outset Bevel (Buttons, Toolbars, Active Tabs):** `1px solid #FFFFFF` top/left highlight paired with `1px solid #716F64` / `#ACA899` bottom/right shadow.
- **3D Inset Bevel (Text Areas, Status Bars, Sunken Canvases):** `1px solid #7F9DB9` or `#ACA899` top/left shadow paired with `1px solid #FFFFFF` bottom/right highlight.
- **Active vs. Inactive Windows:** Active windows carry the saturated `#0054E3` glossy title bar gradient and `2px 4px 12px rgba(0, 0, 0, 0.35)` drop shadow; inactive windows step back to desaturated `#7A96DF` title bar chrome and `1px 2px 6px rgba(0, 0, 0, 0.2)`.
- **Window Chrome Anatomy:** `8px` top-left/top-right rounded title bar → `2px` inner highlight → `21px × 21px` beveled Minimize / Maximize / Close (`#D94A27` red) caption buttons → `3px` solid `#0054E3` side/bottom frame.

## Shapes

Sharp, mechanical corners define classic XP controls, contrasting with the signature pill-curved right edge of the Start button and the rounded top corners of Luna window frames.

```yaml
rounded:
  none: 0px
  sm: 2px
  DEFAULT: 3px
  md: 6px
  lg: 8px
  full: 9999px
```

## Motion & Micro-interaction

Interactions feel immediate and mechanical—like pressing a physical desktop button or switching a property tab—with zero bouncy spring curves or ambient floating loops.

```yaml
motion:
  button-press:
    duration: 80ms
    delay: 0ms
    timingFunction: linear
  menu-open:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  window-focus:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
```

## Voice & Content Strategy

- **Tone of Voice:** Clear, direct, and technically grounded—combining classic Windows XP system clarity ("System Properties", "Display Properties") with concise, recruiter-ready developer credentials.
- **Capitalisation:** Title Case for window titles, Start menu items, tab labels, and dialog buttons (`Download CV`, `My Projects`, `Restore Default OS`); Sentence case for bio summaries and Notepad README copy.
- **Terminology:** Use authentic XP labels (`My Computer`, `Recycle Bin`, `System Properties`, `start`) alongside clear portfolio destinations (`About Me`, `My Projects`, `README_CV.txt`).
- **Numbers & Timestamps:** Classic 12-hour tray clock format (`08:15 AM`) with `tabular-nums` for clean alignment.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
