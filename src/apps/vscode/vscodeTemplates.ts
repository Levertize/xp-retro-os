export const VSCODE_WORKSPACE_ROOT = 'C:/Workspace';

export type VscodeThemeMode = 'dark' | 'light';

export interface VscodeThemeTokens {
  editor: string;
  sidebar: string;
  activity: string;
  tabActive: string;
  tabIdle: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  accent: string;
  statusBg: string;
  statusText: string;
  consoleBg: string;
  menubar: string;
  fileActive: string;
  fileActiveText: string;
  actionBg: string;
  actionHover: string;
  inputBg: string;
}

export const VSCODE_THEME_TOKENS: Record<VscodeThemeMode, VscodeThemeTokens> = {
  dark: {
    editor: '#1E1E1E',
    sidebar: '#252526',
    activity: '#181818',
    tabActive: '#1E1E1E',
    tabIdle: '#2D2D2D',
    border: '#2B2B2B',
    borderStrong: '#3C3C3C',
    text: '#E0E0E0',
    textMuted: '#858585',
    accent: '#007ACC',
    statusBg: '#0066B8',
    statusText: '#FFFFFF',
    consoleBg: '#181818',
    menubar: '#181818',
    fileActive: '#37373D',
    fileActiveText: '#FFFFFF',
    actionBg: '#2A2D2E',
    actionHover: '#35393B',
    inputBg: '#1E1E1E',
  },
  light: {
    editor: '#FFFFFF',
    sidebar: '#F3F3F3',
    activity: '#E8E8E8',
    tabActive: '#FFFFFF',
    tabIdle: '#ECECEC',
    border: '#E0E0E0',
    borderStrong: '#CCCCCC',
    text: '#1E1E1E',
    textMuted: '#616161',
    accent: '#0066B8',
    statusBg: '#0066B8',
    statusText: '#FFFFFF',
    consoleBg: '#F7F7F7',
    menubar: '#EDEDED',
    fileActive: '#DCEBFA',
    fileActiveText: '#111827',
    actionBg: '#E6E6E6',
    actionHover: '#D8D8D8',
    inputBg: '#FFFFFF',
  },
};

export interface VscodeStarterTemplate {
  id: string;
  folderName: string;
  title: string;
  description: string;
  entryFile: string;
  files: Record<string, string>;
}

const HELLO_PORTFOLIO_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Hello Portfolio - Iqbal Dwi Ganjar Saefullah</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <main class="stage">
    <section class="card" aria-label="Developer showcase card">
      <header class="card-header">
        <span class="badge">XP Retro OS</span>
        <button id="themeBtn" type="button" class="ghost-btn" aria-pressed="false">
          Switch to Dark
        </button>
      </header>

      <div class="identity">
        <h1>Iqbal Dwi Ganjar Saefullah</h1>
        <p class="subtitle">@Levertize - Full-Stack &amp; Mobile Builder</p>
        <p class="bio">
          Building interactive desktop environments, responsive web apps, and practical developer tools in TypeScript.
        </p>
      </div>

      <div class="filters" role="group" aria-label="Filter showcase projects">
        <button type="button" class="pill is-active" data-filter="all">All (4)</button>
        <button type="button" class="pill" data-filter="web">Web</button>
        <button type="button" class="pill" data-filter="mobile">Mobile</button>
        <button type="button" class="pill" data-filter="systems">Systems</button>
      </div>

      <ul id="projectList" class="project-list" aria-live="polite"></ul>

      <footer class="card-footer">
        <button id="pingBtn" type="button" class="primary-btn">Say Hello</button>
        <span id="pingStatus" class="status-note">0 greetings sent</span>
      </footer>
    </section>
  </main>
  <script src="app.js"></script>
</body>
</html>
`;

const HELLO_PORTFOLIO_CSS = `:root {
  --stage-bg: #F4F5F8;
  --card-bg: #FFFFFF;
  --card-border: #E2E5EC;
  --text-main: #14151A;
  --text-muted: #525866;
  --badge-bg: #EEF2FA;
  --badge-text: #0054E3;
  --pill-bg: #F1F3F8;
  --pill-text: #343A46;
  --item-bg: #F9FAFC;
  --accent: #0054E3;
  --accent-hover: #0043B5;
  --accent-text: #FFFFFF;
}

body.theme-dark {
  --stage-bg: #14161B;
  --card-bg: #1E2128;
  --card-border: #313643;
  --text-main: #F2F4F8;
  --text-muted: #A4ACBC;
  --badge-bg: #1B2C4A;
  --badge-text: #7AB8FF;
  --pill-bg: #272B35;
  --pill-text: #D4D9E3;
  --item-bg: #252933;
  --accent: #1A73E8;
  --accent-hover: #2E82F0;
  --accent-text: #FFFFFF;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  min-height: 100vh;
  font-family: "Plus Jakarta Sans", "Segoe UI", system-ui, -apple-system, sans-serif;
  background-color: var(--stage-bg);
  color: var(--text-main);
  transition: background-color 160ms ease, color 160ms ease;
}

.stage {
  min-height: 100vh;
  padding: 24px 16px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.card {
  width: 100%;
  max-width: 440px;
  background-color: var(--card-bg);
  border: 1px solid var(--card-border);
  border-radius: 10px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.badge {
  display: inline-block;
  padding: 4px 10px;
  border-radius: 999px;
  background-color: var(--badge-bg);
  color: var(--badge-text);
  font-family: "Fragment Mono", Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
}

.ghost-btn {
  padding: 5px 10px;
  border-radius: 6px;
  border: 1px solid var(--card-border);
  background-color: var(--pill-bg);
  color: var(--text-main);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.ghost-btn:hover {
  border-color: var(--accent);
}

.identity h1 {
  margin: 0;
  font-size: 20px;
  line-height: 1.25;
}

.subtitle {
  margin: 4px 0 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--accent);
}

.bio {
  margin: 10px 0 0;
  font-size: 13px;
  line-height: 1.55;
  color: var(--text-muted);
}

.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.pill {
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid var(--card-border);
  background-color: var(--pill-bg);
  color: var(--pill-text);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.pill.is-active {
  background-color: var(--accent);
  border-color: var(--accent);
  color: var(--accent-text);
}

.project-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.project-item {
  padding: 10px 12px;
  border-radius: 8px;
  border: 1px solid var(--card-border);
  background-color: var(--item-bg);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.project-name {
  font-size: 13px;
  font-weight: 700;
}

.project-stack {
  font-family: "Fragment Mono", Consolas, monospace;
  font-size: 11px;
  color: var(--text-muted);
}

.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 4px;
}

.primary-btn {
  padding: 9px 16px;
  border: none;
  border-radius: 6px;
  background-color: var(--accent);
  color: var(--accent-text);
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.primary-btn:hover {
  background-color: var(--accent-hover);
}

.status-note {
  font-family: "Fragment Mono", Consolas, monospace;
  font-size: 12px;
  color: var(--text-muted);
}
`;

const HELLO_PORTFOLIO_JS = `const SHOWCASE_PROJECTS = [
  { name: 'XP Retro OS', category: 'web', stack: 'React + TypeScript' },
  { name: 'Campus Shuttle Tracker', category: 'mobile', stack: 'Flutter + Maps' },
  { name: 'Live Preview Bundler', category: 'systems', stack: 'VFS + Sandbox' },
  { name: 'Design Token Inspector', category: 'web', stack: 'Tailwind + Vite' },
];

const projectList = document.getElementById('projectList');
const filterButtons = Array.from(document.querySelectorAll('.pill'));
const themeBtn = document.getElementById('themeBtn');
const pingBtn = document.getElementById('pingBtn');
const pingStatus = document.getElementById('pingStatus');

let activeFilter = 'all';
let pingCount = 0;

function renderProjects(category) {
  const visible = category === 'all'
    ? SHOWCASE_PROJECTS
    : SHOWCASE_PROJECTS.filter((item) => item.category === category);

  projectList.innerHTML = '';

  visible.forEach((item) => {
    const li = document.createElement('li');
    li.className = 'project-item';

    const title = document.createElement('span');
    title.className = 'project-name';
    title.textContent = item.name;

    const stack = document.createElement('span');
    stack.className = 'project-stack';
    stack.textContent = item.stack;

    li.appendChild(title);
    li.appendChild(stack);
    projectList.appendChild(li);
  });
}

filterButtons.forEach((button) => {
  button.addEventListener('click', () => {
    activeFilter = button.dataset.filter || 'all';
    filterButtons.forEach((btn) => {
      btn.classList.toggle('is-active', btn === button);
    });
    renderProjects(activeFilter);
    console.log('[hello-portfolio] Filter changed:', activeFilter);
  });
});

themeBtn.addEventListener('click', () => {
  const isDark = document.body.classList.toggle('theme-dark');
  themeBtn.textContent = isDark ? 'Switch to Light' : 'Switch to Dark';
  themeBtn.setAttribute('aria-pressed', String(isDark));
  console.log('[hello-portfolio] Theme switched to:', isDark ? 'dark' : 'light');
});

pingBtn.addEventListener('click', () => {
  pingCount += 1;
  const label = pingCount === 1 ? '1 greeting sent' : pingCount + ' greetings sent';
  pingStatus.textContent = label;
  console.log('[hello-portfolio] Say Hello clicked:', pingCount);
});

renderProjects(activeFilter);
console.log('[hello-portfolio] Interactive card mounted');
`;

const HELLO_PORTFOLIO_README = `# Hello Portfolio

Starter showcase card for **Iqbal Dwi Ganjar Saefullah** inside Visual Studio Code on XP Retro OS.

## Included Features

- Live theme toggle between Light and Dark surfaces.
- Interactive project category filter pills (` + '`All`' + `, ` + '`Web`' + `, ` + '`Mobile`' + `, ` + '`Systems`' + `).
- Greeting click counter with live console logs.

## Try Editing

1. Open ` + '`app.js`' + ` and add another entry to ` + '`SHOWCASE_PROJECTS`' + `.
2. Adjust ` + '`--accent`' + ` in ` + '`style.css`' + ` to restyle the primary button.
3. Click **Open in IE6** to preview this project at ` + '`http://localhost:5500/hello-portfolio/`' + `.
`;

const CANVAS_PLAYGROUND_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Canvas Playground - Orbital Particles</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <main class="lab">
    <header class="toolbar">
      <div class="title-block">
        <h1>Orbital Particle Lab</h1>
        <p>Click anywhere on the canvas to spawn a burst of orbiting particles.</p>
      </div>
      <div class="controls">
        <button id="toggleBtn" type="button" class="btn btn-primary">Pause</button>
        <button id="burstBtn" type="button" class="btn">Center Burst</button>
        <button id="resetBtn" type="button" class="btn">Reset</button>
        <label class="speed-control" for="speedRange">
          <span>Speed</span>
          <input id="speedRange" type="range" min="0.2" max="2.5" step="0.1" value="1.0">
          <strong id="speedValue">1.0x</strong>
        </label>
      </div>
    </header>

    <div class="canvas-frame">
      <canvas id="orbitCanvas" aria-label="Interactive orbital particle simulation"></canvas>
      <div class="hud">
        <span id="particleCount">Particles: 0</span>
        <span id="simState">Status: Running</span>
      </div>
    </div>
  </main>
  <script src="app.js"></script>
</body>
</html>
`;

const CANVAS_PLAYGROUND_CSS = `* {
  box-sizing: border-box;
}

body {
  margin: 0;
  min-height: 100vh;
  background-color: #11141B;
  color: #E6EAF2;
  font-family: "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif;
}

.lab {
  min-height: 100vh;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.toolbar {
  background-color: #1A1F2B;
  border: 1px solid #2D3548;
  border-radius: 8px;
  padding: 12px 14px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.title-block h1 {
  margin: 0;
  font-size: 16px;
}

.title-block p {
  margin: 2px 0 0;
  font-size: 12px;
  color: #9AA5BC;
}

.controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.btn {
  padding: 6px 12px;
  border-radius: 6px;
  border: 1px solid #3A445C;
  background-color: #252C3D;
  color: #EEF2FA;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.btn:hover {
  border-color: #4EA1FF;
}

.btn-primary {
  background-color: #0066B8;
  border-color: #007ACC;
  color: #FFFFFF;
}

.speed-control {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 6px;
  background-color: #141822;
  border: 1px solid #2D3548;
  font-size: 12px;
  color: #C7D0E2;
}

.speed-control input {
  width: 84px;
  accent-color: #007ACC;
}

.speed-control strong {
  font-family: "Fragment Mono", Consolas, monospace;
  min-width: 34px;
  text-align: right;
  color: #7AB8FF;
}

.canvas-frame {
  position: relative;
  flex: 1;
  min-height: 320px;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid #2D3548;
  background-color: #0C0F16;
}

#orbitCanvas {
  display: block;
  width: 100%;
  height: 100%;
  cursor: crosshair;
}

.hud {
  position: absolute;
  left: 12px;
  bottom: 10px;
  display: flex;
  gap: 12px;
  padding: 4px 10px;
  border-radius: 6px;
  background-color: #161B26;
  border: 1px solid #2D3548;
  font-family: "Fragment Mono", Consolas, monospace;
  font-size: 11px;
  color: #C7D0E2;
  pointer-events: none;
}
`;

const CANVAS_PLAYGROUND_JS = `const canvas = document.getElementById('orbitCanvas');
const ctx = canvas.getContext('2d');
const toggleBtn = document.getElementById('toggleBtn');
const burstBtn = document.getElementById('burstBtn');
const resetBtn = document.getElementById('resetBtn');
const speedRange = document.getElementById('speedRange');
const speedValue = document.getElementById('speedValue');
const particleCountEl = document.getElementById('particleCount');
const simStateEl = document.getElementById('simState');

const PALETTE = ['#39AEFF', '#60D394', '#FFD166', '#FF7B72', '#B392F0'];
const MAX_PARTICLES = 180;

let width = 640;
let height = 360;
let paused = false;
let speed = 1.0;
let lastFrameTime = performance.now();
let particles = [];

function resizeCanvas() {
  const rect = canvas.parentElement.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = Math.max(240, Math.floor(rect.width));
  height = Math.max(240, Math.floor(rect.height));
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function createOrbitalParticle(index, total) {
  const minDim = Math.min(width, height);
  const angle = (index / total) * Math.PI * 2;
  const radius = minDim * (0.14 + (index % 5) * 0.065) + Math.random() * 14;
  return {
    angle,
    radius,
    targetRadius: radius,
    angularVel: (0.45 + Math.random() * 0.75) * (index % 2 === 0 ? 1 : -1),
    size: 2.4 + Math.random() * 2.6,
    color: PALETTE[index % PALETTE.length],
    vx: 0,
    vy: 0,
    x: width / 2 + Math.cos(angle) * radius,
    y: height / 2 + Math.sin(angle) * radius,
    burstFrames: 0,
  };
}

function seedParticles() {
  particles = [];
  const initialCount = 48;
  for (let i = 0; i < initialCount; i += 1) {
    particles.push(createOrbitalParticle(i, initialCount));
  }
  updateHud();
}

function spawnBurst(originX, originY, count) {
  const cx = width / 2;
  const cy = height / 2;
  for (let i = 0; i < count; i += 1) {
    const theta = (Math.PI * 2 * i) / count + Math.random() * 0.25;
    const impulse = 1.8 + Math.random() * 2.6;
    const distFromCenter = Math.hypot(originX - cx, originY - cy);
    const orbitRadius = Math.max(36, Math.min(Math.min(width, height) * 0.44, distFromCenter || 90));
    particles.push({
      angle: Math.atan2(originY - cy, originX - cx),
      radius: orbitRadius,
      targetRadius: 42 + Math.random() * (Math.min(width, height) * 0.36),
      angularVel: (0.6 + Math.random() * 0.9) * (Math.random() > 0.5 ? 1 : -1),
      size: 2.5 + Math.random() * 2.5,
      color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
      vx: Math.cos(theta) * impulse,
      vy: Math.sin(theta) * impulse,
      x: originX,
      y: originY,
      burstFrames: 34,
    });
  }
  if (particles.length > MAX_PARTICLES) {
    particles = particles.slice(particles.length - MAX_PARTICLES);
  }
  updateHud();
  console.log('[canvas-playground] Spawned burst:', count, 'Total particles:', particles.length);
}

function updateHud() {
  particleCountEl.textContent = 'Particles: ' + particles.length;
  simStateEl.textContent = paused ? 'Status: Paused' : 'Status: Running (' + speed.toFixed(1) + 'x)';
}

function drawFrame(now) {
  const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
  lastFrameTime = now;

  ctx.fillStyle = '#0C0F16';
  ctx.fillRect(0, 0, width, height);

  const cx = width / 2;
  const cy = height / 2;
  const minDim = Math.min(width, height);

  ctx.strokeStyle = '#1D2536';
  ctx.lineWidth = 1;
  [0.16, 0.28, 0.4].forEach((ratio) => {
    ctx.beginPath();
    ctx.arc(cx, cy, minDim * ratio, 0, Math.PI * 2);
    ctx.stroke();
  });

  ctx.fillStyle = '#007ACC';
  ctx.beginPath();
  ctx.arc(cx, cy, 7, 0, Math.PI * 2);
  ctx.fill();

  particles.forEach((p) => {
    if (!paused) {
      if (p.burstFrames > 0) {
        p.x += p.vx * speed * 1.6;
        p.y += p.vy * speed * 1.6;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.burstFrames -= 1;
        if (p.burstFrames === 0) {
          p.angle = Math.atan2(p.y - cy, p.x - cx);
          p.radius = Math.max(30, Math.hypot(p.x - cx, p.y - cy));
        }
      } else {
        p.angle += p.angularVel * dt * speed;
        p.radius += (p.targetRadius - p.radius) * Math.min(1, dt * 1.8);
        p.x = cx + Math.cos(p.angle) * p.radius;
        p.y = cy + Math.sin(p.angle) * p.radius;
      }
    }

    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  });

  requestAnimationFrame(drawFrame);
}

canvas.addEventListener('click', (event) => {
  const rect = canvas.getBoundingClientRect();
  spawnBurst(event.clientX - rect.left, event.clientY - rect.top, 14);
});

toggleBtn.addEventListener('click', () => {
  paused = !paused;
  toggleBtn.textContent = paused ? 'Resume' : 'Pause';
  updateHud();
  console.log('[canvas-playground] Simulation state:', paused ? 'paused' : 'running');
});

burstBtn.addEventListener('click', () => {
  spawnBurst(width / 2, height / 2, 18);
});

resetBtn.addEventListener('click', () => {
  seedParticles();
  console.log('[canvas-playground] Reset simulation to 48 particles');
});

speedRange.addEventListener('input', () => {
  speed = Number(speedRange.value);
  speedValue.textContent = speed.toFixed(1) + 'x';
  updateHud();
  console.log('[canvas-playground] Speed set to:', speed.toFixed(1) + 'x');
});

window.addEventListener('resize', resizeCanvas);

resizeCanvas();
seedParticles();
console.log('[canvas-playground] Engine ready with', particles.length, 'orbital particles');
requestAnimationFrame(drawFrame);
`;

const CANVAS_PLAYGROUND_README = `# Canvas Playground

An interactive HTML5 ` + '`<canvas>`' + ` orbital particle simulation built with zero external dependencies.

## Controls

- **Click Canvas**: Spawns a 14-particle radial burst that transitions into stable orbits.
- **Pause / Resume**: Freezes or resumes orbital integration.
- **Speed Slider**: Adjusts angular velocity from ` + '`0.2x`' + ` to ` + '`2.5x`' + `.
- **Reset**: Restores the default 48-particle orbital rings.

## Telemetry

Watch the VS Code **Console** panel for particle burst counts, speed changes, and state updates.
`;

const TODO_APP_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Task Studio - Interactive Todo Manager</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <main class="shell">
    <section class="panel" aria-label="Task Manager">
      <header class="panel-header">
        <div>
          <h1>Task Studio</h1>
          <p class="subtitle">Track sprint deliverables with live state filters.</p>
        </div>
        <span id="counterBadge" class="counter">0 left</span>
      </header>

      <form id="taskForm" class="task-form">
        <input
          id="taskInput"
          type="text"
          placeholder="Add a new task..."
          autocomplete="off"
          aria-label="New task title"
        >
        <button type="submit" class="add-btn">Add Task</button>
      </form>

      <div class="filter-bar">
        <div class="filter-tabs" role="tablist" aria-label="Filter tasks">
          <button type="button" class="tab is-active" data-filter="all">All</button>
          <button type="button" class="tab" data-filter="active">Active</button>
          <button type="button" class="tab" data-filter="done">Done</button>
        </div>
        <button id="clearDoneBtn" type="button" class="clear-btn">Clear Done</button>
      </div>

      <ul id="taskList" class="task-list" aria-live="polite"></ul>
      <p id="emptyState" class="empty-state" hidden>No tasks in this view yet.</p>
    </section>
  </main>
  <script src="app.js"></script>
</body>
</html>
`;

const TODO_APP_CSS = `* {
  box-sizing: border-box;
}

body {
  margin: 0;
  min-height: 100vh;
  background-color: #F4F5F8;
  color: #1A1D24;
  font-family: "Plus Jakarta Sans", "Segoe UI", system-ui, sans-serif;
}

.shell {
  min-height: 100vh;
  padding: 24px 16px;
  display: flex;
  align-items: flex-start;
  justify-content: center;
}

.panel {
  width: 100%;
  max-width: 480px;
  background-color: #FFFFFF;
  border: 1px solid #DDE2EC;
  border-radius: 10px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.panel-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.panel-header h1 {
  margin: 0;
  font-size: 19px;
}

.subtitle {
  margin: 3px 0 0;
  font-size: 12px;
  color: #5C6475;
}

.counter {
  padding: 4px 10px;
  border-radius: 999px;
  background-color: #EBF2FE;
  color: #0054E3;
  font-family: "Fragment Mono", Consolas, monospace;
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
}

.task-form {
  display: flex;
  gap: 8px;
}

.task-form input {
  flex: 1;
  padding: 9px 12px;
  border-radius: 6px;
  border: 1px solid #CBD2DF;
  font-size: 13px;
  color: #1A1D24;
  background-color: #FFFFFF;
}

.task-form input:focus {
  outline: 2px solid #0066B8;
  outline-offset: 1px;
}

.add-btn {
  padding: 9px 14px;
  border: none;
  border-radius: 6px;
  background-color: #0066B8;
  color: #FFFFFF;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.add-btn:hover {
  background-color: #005396;
}

.filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  border-bottom: 1px solid #EAEEF5;
  padding-bottom: 10px;
}

.filter-tabs {
  display: flex;
  gap: 6px;
}

.tab {
  padding: 5px 11px;
  border-radius: 6px;
  border: 1px solid #DDE2EC;
  background-color: #F6F8FB;
  color: #3A4150;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.tab.is-active {
  background-color: #1A1D24;
  border-color: #1A1D24;
  color: #FFFFFF;
}

.clear-btn {
  padding: 5px 10px;
  border: 1px solid #DDE2EC;
  border-radius: 6px;
  background-color: #FFFFFF;
  color: #5C6475;
  font-size: 12px;
  cursor: pointer;
}

.clear-btn:hover {
  border-color: #B42318;
  color: #B42318;
}

.task-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.task-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 8px;
  border: 1px solid #E4E8F0;
  background-color: #FAFBFD;
}

.task-label {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1;
  font-size: 13px;
  cursor: pointer;
}

.task-label input {
  width: 16px;
  height: 16px;
  accent-color: #0066B8;
  cursor: pointer;
}

.task-item.is-done .task-text {
  text-decoration: line-through;
  color: #7A8396;
}

.delete-btn {
  padding: 4px 8px;
  border-radius: 5px;
  border: 1px solid #E4E8F0;
  background-color: #FFFFFF;
  color: #6B7280;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.delete-btn:hover {
  border-color: #B42318;
  color: #B42318;
}

.empty-state {
  margin: 4px 0;
  text-align: center;
  font-size: 13px;
  color: #6B7280;
}
`;

const TODO_APP_JS = `let nextId = 4;
let activeFilter = 'all';

let tasks = [
  { id: 1, title: 'Review XP Retro OS VFS sync', done: true },
  { id: 2, title: 'Test live HTML/CSS/JS preview bundler', done: false },
  { id: 3, title: 'Launch project inside Internet Explorer 6', done: false },
];

const form = document.getElementById('taskForm');
const input = document.getElementById('taskInput');
const taskList = document.getElementById('taskList');
const emptyState = document.getElementById('emptyState');
const counterBadge = document.getElementById('counterBadge');
const clearDoneBtn = document.getElementById('clearDoneBtn');
const filterTabs = Array.from(document.querySelectorAll('.tab'));

function getFilteredTasks() {
  if (activeFilter === 'active') {
    return tasks.filter((item) => !item.done);
  }
  if (activeFilter === 'done') {
    return tasks.filter((item) => item.done);
  }
  return tasks;
}

function render() {
  const remaining = tasks.filter((item) => !item.done).length;
  counterBadge.textContent = remaining + ' left';

  const visible = getFilteredTasks();
  taskList.innerHTML = '';
  emptyState.hidden = visible.length > 0;

  visible.forEach((task) => {
    const li = document.createElement('li');
    li.className = task.done ? 'task-item is-done' : 'task-item';

    const label = document.createElement('label');
    label.className = 'task-label';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = task.done;
    checkbox.addEventListener('change', () => {
      task.done = checkbox.checked;
      console.log('[todo-app] Toggled task:', task.title, '-> done:', task.done);
      render();
    });

    const text = document.createElement('span');
    text.className = 'task-text';
    text.textContent = task.title;

    label.appendChild(checkbox);
    label.appendChild(text);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'delete-btn';
    delBtn.textContent = 'Delete';
    delBtn.addEventListener('click', () => {
      tasks = tasks.filter((item) => item.id !== task.id);
      console.log('[todo-app] Deleted task:', task.title);
      render();
    });

    li.appendChild(label);
    li.appendChild(delBtn);
    taskList.appendChild(li);
  });
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const title = input.value.trim();
  if (!title) {
    return;
  }
  tasks.unshift({ id: nextId, title, done: false });
  nextId += 1;
  input.value = '';
  console.log('[todo-app] Added task:', title, '(total:', tasks.length + ')');
  render();
});

filterTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    activeFilter = tab.dataset.filter || 'all';
    filterTabs.forEach((btn) => {
      btn.classList.toggle('is-active', btn === tab);
    });
    console.log('[todo-app] Filter set to:', activeFilter);
    render();
  });
});

clearDoneBtn.addEventListener('click', () => {
  const before = tasks.length;
  tasks = tasks.filter((item) => !item.done);
  const removed = before - tasks.length;
  console.log('[todo-app] Cleared completed tasks:', removed);
  render();
});

render();
console.log('[todo-app] Task Studio mounted with', tasks.length, 'tasks');
`;

const TODO_APP_README = `# Task Studio

A clean Vanilla JavaScript task manager for testing live DOM state and console logging.

## Features

- Add new tasks using the input form.
- Toggle completion status with checkboxes.
- Delete individual items or clear all completed tasks.
- Filter tasks by **All**, **Active**, or **Done**.

## Console Events

Every add, toggle, filter, delete, and clear action writes a structured summary to the integrated console.
`;

export const VSCODE_STARTER_TEMPLATES: readonly VscodeStarterTemplate[] = [
  {
    id: 'hello-portfolio',
    folderName: 'hello-portfolio',
    title: 'Hello Portfolio',
    description:
      'Interactive developer showcase card with Light/Dark theme switch, project filter pills, and greeting counter.',
    entryFile: 'index.html',
    files: {
      'index.html': HELLO_PORTFOLIO_HTML,
      'style.css': HELLO_PORTFOLIO_CSS,
      'app.js': HELLO_PORTFOLIO_JS,
      'README.md': HELLO_PORTFOLIO_README,
    },
  },
  {
    id: 'canvas-playground',
    folderName: 'canvas-playground',
    title: 'Canvas Playground',
    description:
      'Interactive HTML5 canvas orbital particle simulator with click-to-spawn bursts, pause toggle, and speed control.',
    entryFile: 'index.html',
    files: {
      'index.html': CANVAS_PLAYGROUND_HTML,
      'style.css': CANVAS_PLAYGROUND_CSS,
      'app.js': CANVAS_PLAYGROUND_JS,
      'README.md': CANVAS_PLAYGROUND_README,
    },
  },
  {
    id: 'todo-app',
    folderName: 'todo-app',
    title: 'Task Studio',
    description:
      'Clean Vanilla JS task manager with add, toggle, delete, clear completed, and All/Active/Done state filters.',
    entryFile: 'index.html',
    files: {
      'index.html': TODO_APP_HTML,
      'style.css': TODO_APP_CSS,
      'app.js': TODO_APP_JS,
      'README.md': TODO_APP_README,
    },
  },
];
