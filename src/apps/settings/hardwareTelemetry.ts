export interface HardwareSpecs {
  cpuThreads: string;
  ramSummary: string;
  gpuRenderer: string;
  displaySummary: string;
  viewportSummary: string;
  platformSummary: string;
  browserEngine: string;
  language: string;
  timeZone: string;
}

export interface BrowserStorageEstimate {
  usageBytes: number;
  quotaBytes: number;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function detectGpuRenderer(): string {
  if (typeof document === 'undefined') return 'WebGL Virtual Adapter';
  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) return 'Software 2D Renderer';
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    if (debugInfo) {
      const renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
      if (typeof renderer === 'string' && renderer.trim().length > 0) {
        return renderer.trim();
      }
    }
    const basic = gl.getParameter(gl.RENDERER);
    return typeof basic === 'string' && basic.trim() ? basic.trim() : 'WebGL Accelerated GPU';
  } catch {
    return 'WebGL Hardware Renderer';
  }
}

function detectBrowserEngine(): string {
  if (typeof navigator === 'undefined') return 'Modern Web Engine';
  const ua = navigator.userAgent;
  if (ua.includes('Edg/')) return 'Chromium (Microsoft Edge)';
  if (ua.includes('OPR/') || ua.includes('Opera')) return 'Chromium (Opera)';
  if (ua.includes('Firefox/')) return 'Gecko (Mozilla Firefox)';
  if (ua.includes('Chrome/')) return 'Chromium / Blink (Chrome)';
  if (ua.includes('Safari/') && !ua.includes('Chrome')) return 'WebKit (Safari)';
  return 'Standards Web Runtime';
}

export function probeHardwareSpecs(): HardwareSpecs {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      cpuThreads: 'Multi-Core Browser Runtime',
      ramSummary: 'Browser Managed',
      gpuRenderer: 'WebGL Accelerated GPU',
      displaySummary: '1440 x 900 @ 1x DPR',
      viewportSummary: '1440 x 900 px',
      platformSummary: 'Web Desktop',
      browserEngine: 'Modern Web Engine',
      language: 'en-US',
      timeZone: 'UTC',
    };
  }

  const cores = navigator.hardwareConcurrency;
  const navAny = navigator as Navigator & {
    deviceMemory?: number;
    userAgentData?: { platform?: string };
  };
  const memGb = navAny.deviceMemory;
  const dpr = Number((window.devicePixelRatio || 1).toFixed(2));
  const platform =
    navAny.userAgentData?.platform ||
    navigator.platform ||
    'Browser Host OS';

  let timeZone = 'Local Time';
  try {
    timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local Time';
  } catch {
    // Ignore Intl errors in restricted runtimes.
  }

  return {
    cpuThreads: typeof cores === 'number' && cores > 0 ? `${cores} Logical Processors` : 'Multi-Core Runtime',
    ramSummary:
      typeof memGb === 'number' && memGb > 0
        ? `${memGb} GB (Browser Reported)`
        : 'Managed by Browser Sandbox',
    gpuRenderer: detectGpuRenderer(),
    displaySummary: `${window.screen.width} x ${window.screen.height} @ ${dpr}x DPR`,
    viewportSummary: `${window.innerWidth} x ${window.innerHeight} px`,
    platformSummary: platform,
    browserEngine: detectBrowserEngine(),
    language: navigator.language || 'en-US',
    timeZone,
  };
}

export async function estimateBrowserStorage(): Promise<BrowserStorageEstimate | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) {
    return null;
  }
  try {
    const est = await navigator.storage.estimate();
    return {
      usageBytes: est.usage ?? 0,
      quotaBytes: est.quota ?? 0,
    };
  } catch {
    return null;
  }
}

export function buildDeviceSpecsClipboardText(
  computerName: string,
  ownerName: string,
  specs: HardwareSpecs,
  appCount: number,
): string {
  return [
    '=== Windows XP Professional - Portfolio Edition ===',
    `Device name:      ${computerName}`,
    `Registered owner: ${ownerName}`,
    `Processor:        ${specs.cpuThreads}`,
    `Installed RAM:    ${specs.ramSummary}`,
    `Graphics:         ${specs.gpuRenderer}`,
    `Display:          ${specs.displaySummary} (Viewport ${specs.viewportSummary})`,
    `Host platform:    ${specs.platformSummary} / ${specs.browserEngine}`,
    `Time zone:        ${specs.timeZone}`,
    `OS Version:       2.4 Luna (Build 2600.xpsp_sp3.2026)`,
    `Installed Apps:   ${appCount} built-in applications`,
  ].join('\n');
}
