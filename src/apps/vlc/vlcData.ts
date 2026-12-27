const RAW_BASE = import.meta.env.BASE_URL || './';
const BASE_URL = RAW_BASE.endsWith('/') ? RAW_BASE : `${RAW_BASE}/`;

export const VLC_STUDIO_TOKENS = {
  surface: '#FFFFFF',
  rail: '#F7F7F5',
  ink: '#14151A',
  muted: '#545866',
  hairline: '#E6E7EB',
  orange: '#C94A00',
  orangeBright: '#FF7A1A',
  orangeText: '#B84200',
  coneStroke: '#7A2E00',
  dropzoneBorder: '#B5BAC4',
} as const;

export type VlcVideoSource = 'builtin' | 'upload';

export type VlcMasonryAspect = '16/10' | '4/5' | '3/4' | '4/3' | '16/9';

export interface VlcVideoItem {
  id: string;
  title: string;
  subtitle: string;
  collection: string;
  src: string;
  posterUrl?: string;
  sizeBytes: number;
  durationSec?: number;
  width?: number;
  height?: number;
  mimeType: string;
  source: VlcVideoSource;
  isFeatured?: boolean;
  masonryAspect: VlcMasonryAspect;
  tags: string[];
  addedAt: number;
}

export type VlcAspectRatio = 'default' | '16:9' | '4:3' | '21:9' | 'fill';

export type VlcZoomMode = 'fit' | '1:1' | '1.25x' | '1.5x';

export interface VlcVideoEffects {
  brightness: number;
  contrast: number;
  saturation: number;
  hue: number;
  gamma: number;
  grayscale: boolean;
  invert: boolean;
  rotate: 0 | 90 | 180 | 270;
  flipH: boolean;
  flipV: boolean;
  aspectRatio: VlcAspectRatio;
  zoom: VlcZoomMode;
}

export const DEFAULT_VIDEO_EFFECTS: VlcVideoEffects = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  hue: 0,
  gamma: 1,
  grayscale: false,
  invert: false,
  rotate: 0,
  flipH: false,
  flipV: false,
  aspectRatio: 'default',
  zoom: 'fit',
};

export const VLC_BUILTIN_VIDEOS: VlcVideoItem[] = [
  {
    id: 'ill-sing-miracle',
    title: "I'll Sing! MIRACLE",
    subtitle: 'K-ON! Live Performance',
    collection: 'K-ON!',
    src: `${BASE_URL}videos/kon/ill-sing-miracle.mp4`,
    posterUrl: `${BASE_URL}videos/kon/posters/ill-sing-miracle.jpg`,
    sizeBytes: 62745922,
    mimeType: 'video/mp4',
    source: 'builtin',
    isFeatured: true,
    masonryAspect: '16/10',
    tags: ['K-ON!', 'Music', 'Featured'],
    addedAt: 1704067200000,
  },
  {
    id: 'rainbow-jakkajan',
    title: 'Rainbow JakkaJan',
    subtitle: 'K-ON! 720p Clip',
    collection: 'K-ON!',
    src: `${BASE_URL}videos/kon/rainbow-jakkajan.mp4`,
    posterUrl: `${BASE_URL}videos/kon/posters/rainbow-jakkajan.jpg`,
    sizeBytes: 20841654,
    mimeType: 'video/mp4',
    source: 'builtin',
    masonryAspect: '4/5',
    tags: ['K-ON!', '720p'],
    addedAt: 1704067100000,
  },
  {
    id: 'yui-perfect-pitch',
    title: 'Yui Has Perfect Pitch',
    subtitle: 'K-ON! 1080p Moment',
    collection: 'K-ON!',
    src: `${BASE_URL}videos/kon/yui-perfect-pitch.mp4`,
    posterUrl: `${BASE_URL}videos/kon/posters/yui-perfect-pitch.jpg`,
    sizeBytes: 3216072,
    mimeType: 'video/mp4',
    source: 'builtin',
    masonryAspect: '3/4',
    tags: ['K-ON!', 'Yui', '1080p'],
    addedAt: 1704067000000,
  },
  {
    id: 'yui-sandwiches',
    title: 'Yui Tries to Eat Sandwiches',
    subtitle: 'K-ON! 1080p Moment',
    collection: 'K-ON!',
    src: `${BASE_URL}videos/kon/yui-sandwiches.mp4`,
    posterUrl: `${BASE_URL}videos/kon/posters/yui-sandwiches.jpg`,
    sizeBytes: 2964600,
    mimeType: 'video/mp4',
    source: 'builtin',
    masonryAspect: '4/3',
    tags: ['K-ON!', 'Yui', '1080p'],
    addedAt: 1704066900000,
  },
];

export interface VlcEqBand {
  frequency: number;
  label: string;
}

export const VLC_EQ_BANDS: readonly VlcEqBand[] = [
  { frequency: 60, label: '60' },
  { frequency: 170, label: '170' },
  { frequency: 310, label: '310' },
  { frequency: 600, label: '600' },
  { frequency: 1000, label: '1K' },
  { frequency: 3000, label: '3K' },
  { frequency: 6000, label: '6K' },
  { frequency: 12000, label: '12K' },
  { frequency: 14000, label: '14K' },
  { frequency: 16000, label: '16K' },
] as const;

export type VlcEqPresetId =
  | 'flat'
  | 'rock'
  | 'pop'
  | 'classical'
  | 'anime-live'
  | 'bass-boost'
  | 'vocal';

export interface VlcEqPreset {
  id: VlcEqPresetId;
  label: string;
  preamp: number;
  bands: number[];
}

export const VLC_EQ_PRESETS: Record<VlcEqPresetId, VlcEqPreset> = {
  flat: {
    id: 'flat',
    label: 'Flat',
    preamp: 0,
    bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  rock: {
    id: 'rock',
    label: 'Rock',
    preamp: 0,
    bands: [4.5, 3, -2, -3.5, -1.5, 2.5, 5, 6, 6, 6],
  },
  pop: {
    id: 'pop',
    label: 'Pop',
    preamp: 0,
    bands: [-1.5, 2.5, 4.5, 4.5, 3, 0, -1.5, -1.5, -1, -1],
  },
  classical: {
    id: 'classical',
    label: 'Classical',
    preamp: 0,
    bands: [0, 0, 0, 0, 0, 0, -4, -4, -4, -5.5],
  },
  'anime-live': {
    id: 'anime-live',
    label: 'Anime Live',
    preamp: 1,
    bands: [3.5, 2.5, 1, 0, 1.5, 3.5, 4.5, 5, 4, 3],
  },
  'bass-boost': {
    id: 'bass-boost',
    label: 'Bass Boost',
    preamp: 0,
    bands: [7, 6, 4.5, 2, 0, 0, 0, 0, 0, 0],
  },
  vocal: {
    id: 'vocal',
    label: 'Vocal',
    preamp: 1,
    bands: [-2.5, -2, -1, 2, 4.5, 5, 3.5, 1, -1, -2],
  },
};

export const VLC_SPEED_OPTIONS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2] as const;

export interface VlcSubtitleCue {
  startSec: number;
  endSec: number;
  text: string;
}

export function formatTimecode(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) {
    return '00:00';
  }
  const total = Math.floor(sec);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  if (hours > 0) {
    const hh = String(hours).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '0 B';
  }
  const units = ['B', 'KB', 'MB', 'GB'] as const;
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  if (unitIndex === 0) {
    return `${Math.round(value)} B`;
  }
  const decimals = value >= 100 ? 0 : 1;
  return `${value.toFixed(decimals)} ${units[unitIndex]}`;
}

const SRT_TIMESTAMP_LINE =
  /^(\d{1,2}:)?\d{2}:\d{2}[,.]\d{3}\s*-->\s*(\d{1,2}:)?\d{2}:\d{2}[,.]\d{3}(.*)$/;

export function parseSrtToVttText(raw: string): string {
  const cleaned = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
  if (!cleaned) {
    return 'WEBVTT\n\n';
  }

  if (/^WEBVTT(?:\s|$)/i.test(cleaned)) {
    const lines = cleaned.split('\n').map((line) => {
      if (line.includes('-->')) {
        return line.replace(/(\d{2}:\d{2}),(\d{3})/g, '$1.$2');
      }
      return line;
    });
    return `${lines.join('\n')}\n`;
  }

  const blocks = cleaned.split(/\n{2,}/);
  const outBlocks: string[] = [];

  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trimEnd());
    let timingIdx = -1;
    for (let i = 0; i < lines.length; i += 1) {
      if (SRT_TIMESTAMP_LINE.test(lines[i].trim())) {
        timingIdx = i;
        break;
      }
    }
    if (timingIdx === -1) continue;

    const timingLine = lines[timingIdx]
      .trim()
      .replace(/(\d{2}:\d{2}),(\d{3})/g, '$1.$2');
    const payload = lines.slice(timingIdx + 1).join('\n').trim();
    if (!payload) continue;

    outBlocks.push(`${timingLine}\n${payload}`);
  }

  return `WEBVTT\n\n${outBlocks.join('\n\n')}\n`;
}

function parseVttTimestampToSec(token: string): number {
  const clean = token.trim().replace(',', '.');
  const parts = clean.split(':');
  if (parts.length === 3) {
    const h = Number(parts[0]);
    const m = Number(parts[1]);
    const s = Number(parts[2]);
    return Number.isFinite(h) && Number.isFinite(m) && Number.isFinite(s)
      ? h * 3600 + m * 60 + s
      : 0;
  }
  if (parts.length === 2) {
    const m = Number(parts[0]);
    const s = Number(parts[1]);
    return Number.isFinite(m) && Number.isFinite(s) ? m * 60 + s : 0;
  }
  return 0;
}

export function parseVttCues(vttText: string): VlcSubtitleCue[] {
  const normalized = vttText.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const blocks = normalized.split(/\n{2,}/);
  const cues: VlcSubtitleCue[] = [];

  for (const block of blocks) {
    const lines = block.split('\n');
    const timingIdx = lines.findIndex((line) => line.includes('-->'));
    if (timingIdx === -1) continue;

    const [startRaw, restRaw] = lines[timingIdx].split('-->');
    if (!startRaw || !restRaw) continue;
    const endRaw = restRaw.trim().split(/\s+/)[0] ?? '';

    const startSec = parseVttTimestampToSec(startRaw);
    const endSec = parseVttTimestampToSec(endRaw);
    const text = lines
      .slice(timingIdx + 1)
      .join('\n')
      .replace(/<[^>]+>/g, '')
      .trim();

    if (text && endSec >= startSec) {
      cues.push({ startSec, endSec, text });
    }
  }

  return cues;
}

export async function createSubtitleObjectUrl(
  file: File,
): Promise<{ url: string; cueCount: number; name: string }> {
  const rawText = await file.text();
  const vttText = parseSrtToVttText(rawText);
  const cues = parseVttCues(vttText);
  const blob = new Blob([vttText], { type: 'text/vtt;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  return {
    url,
    cueCount: cues.length,
    name: file.name,
  };
}
