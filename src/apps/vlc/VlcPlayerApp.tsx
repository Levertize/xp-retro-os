import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as ContextMenu from '@radix-ui/react-context-menu';
import * as Menubar from '@radix-ui/react-menubar';
import { AnimatePresence, motion } from 'motion/react';
import type { AppComponentProps } from '@/apps/registryComponents';
import { useSystemStore } from '@/stores/useSystemStore';
import { normalizeVfsPath, useVfsStore } from '@/stores/useVfsStore';
import { useWindowStore } from '@/stores/useWindowStore';
import { VlcAudioEngine } from './vlcAudioEngine';
import {
  DEFAULT_VIDEO_EFFECTS,
  VLC_BUILTIN_VIDEOS,
  VLC_EQ_PRESETS,
  VLC_SPEED_OPTIONS,
  VLC_STUDIO_TOKENS as T,
  createSubtitleObjectUrl,
  formatBytes,
  formatTimecode,
  parseSrtToVttText,
  parseVttCues,
  type VlcAspectRatio,
  type VlcEqPresetId,
  type VlcSubtitleCue,
  type VlcVideoEffects,
  type VlcVideoItem,
  type VlcZoomMode,
} from './vlcData';
import {
  VlcDrawers,
  type VlcActiveDrawer,
  type VlcSubtitleState,
} from './VlcDrawers';
import {
  VlcLibraryRail,
  type VlcLibraryFilter,
} from './VlcLibraryRail';
import {
  clearAllUploadedVideos,
  deleteUploadedVideo,
  loadUploadedVideos,
  loadVlcFavorites,
  saveUploadedVideo,
  saveVlcFavorites,
} from './vlcVideoDb';

type LoopMode = 'off' | 'all' | 'one';

const INITIAL_SUBTITLE_STATE: VlcSubtitleState = {
  name: null,
  url: null,
  enabled: false,
  fontSize: 'md',
  delaySec: 0,
  cueCount: 0,
};

const ASPECT_RATIO_OPTIONS: ReadonlyArray<{ id: VlcAspectRatio; label: string }> = [
  { id: 'default', label: 'Default (Source)' },
  { id: '16:9', label: '16:9 Widescreen' },
  { id: '4:3', label: '4:3 Classic' },
  { id: '21:9', label: '21:9 Cinema' },
  { id: 'fill', label: 'Fill Stage' },
];

const ZOOM_OPTIONS: ReadonlyArray<{ id: VlcZoomMode; label: string }> = [
  { id: 'fit', label: 'Fit to Stage' },
  { id: '1:1', label: '1:1 Original' },
  { id: '1.25x', label: '1.25x Zoom' },
  { id: '1.5x', label: '1.5x Zoom' },
];

const MENU_CONTENT_CLASS =
  'z-[9550] min-w-[210px] rounded-md border border-[#E6E7EB] bg-[#FFFFFF] p-1 text-[12px] text-[#14151A] shadow-[0_8px_24px_rgba(20,21,26,0.14)] select-none';
const MENU_ITEM_CLASS =
  'flex items-center justify-between gap-4 rounded px-2.5 py-1.5 text-[12px] text-[#14151A] outline-none cursor-pointer data-[highlighted]:bg-[#14151A] data-[highlighted]:text-[#FFFFFF] data-[disabled]:opacity-40 data-[disabled]:pointer-events-none';
const MENU_SEP_CLASS = 'my-1 h-px bg-[#E6E7EB]';
const MENU_SHORTCUT_CLASS =
  'text-[10px] opacity-65 tabular-nums';

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function slugifyTitle(title: string): string {
  const cleaned = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'clip';
}

function isSubtitleFile(file: File): boolean {
  return /\.(srt|vtt)$/i.test(file.name);
}

function isVideoFile(file: File): boolean {
  if (file.type.startsWith('video/')) return true;
  return /\.(mp4|webm|mov|mkv|m4v|ogv)$/i.test(file.name);
}

function buildCssFilter(effects: VlcVideoEffects, includeGammaUrl: boolean): string {
  const parts: string[] = [];
  if (effects.brightness !== 100) parts.push(`brightness(${effects.brightness}%)`);
  if (effects.contrast !== 100) parts.push(`contrast(${effects.contrast}%)`);
  if (effects.saturation !== 100) parts.push(`saturate(${effects.saturation}%)`);
  if (effects.hue !== 0) parts.push(`hue-rotate(${effects.hue}deg)`);
  if (effects.grayscale) parts.push('grayscale(1)');
  if (effects.invert) parts.push('invert(1)');
  if (includeGammaUrl && Math.abs(effects.gamma - 1) > 0.01) {
    parts.push('url(#vlc-gamma-filter)');
  }
  return parts.length > 0 ? parts.join(' ') : 'none';
}

function buildVideoTransform(effects: VlcVideoEffects): string {
  const ops: string[] = [];
  if (effects.rotate !== 0) {
    ops.push(`rotate(${effects.rotate}deg)`);
  }
  if (effects.flipH) ops.push('scaleX(-1)');
  if (effects.flipV) ops.push('scaleY(-1)');

  let scale = 1;
  if (effects.zoom === '1.25x') scale = 1.25;
  else if (effects.zoom === '1.5x') scale = 1.5;

  if (effects.rotate === 90 || effects.rotate === 270) {
    scale *= 0.62;
  }
  if (scale !== 1) {
    ops.push(`scale(${scale})`);
  }
  return ops.length > 0 ? ops.join(' ') : 'none';
}

function normalizeVideoMatchKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-z0-9]+/g, '');
}

function matchBuiltinVideoByParams(params?: Record<string, unknown>): VlcVideoItem | null {
  if (!params) return null;
  const rawId = typeof params.videoId === 'string' ? params.videoId.trim() : '';
  if (rawId) {
    const byId = VLC_BUILTIN_VIDEOS.find((v) => v.id === rawId);
    if (byId) return byId;
  }
  const rawPath = typeof params.filePath === 'string' ? params.filePath.trim() : '';
  if (rawPath) {
    const normalized = normalizeVfsPath(rawPath);
    const node = useVfsStore.getState().getNode(normalized);
    const nodeVideoId =
      typeof node?.targetParams?.videoId === 'string' ? node.targetParams.videoId : '';
    if (nodeVideoId) {
      const byNodeId = VLC_BUILTIN_VIDEOS.find((v) => v.id === nodeVideoId);
      if (byNodeId) return byNodeId;
    }

    const baseName = normalized.split('/').pop() ?? normalized;
    const lowerPath = normalized.toLowerCase();
    const targetKey = normalizeVideoMatchKey(baseName);

    const matched = VLC_BUILTIN_VIDEOS.find((v) => {
      const srcBase = v.src.split('/').pop() ?? '';
      return (
        lowerPath.includes(v.id.toLowerCase()) ||
        lowerPath.endsWith(`${v.id.toLowerCase()}.mp4`) ||
        (targetKey.length > 0 &&
          (normalizeVideoMatchKey(v.id) === targetKey ||
            normalizeVideoMatchKey(srcBase) === targetKey ||
            normalizeVideoMatchKey(v.title) === targetKey))
      );
    });
    if (matched) return matched;
  }
  return null;
}

function isPlayableVideoSrc(content?: string): content is string {
  if (!content) return false;
  const trimmed = content.trim();
  return (
    trimmed.startsWith('data:video/') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('./')
  );
}

function buildVfsVideoItem(filePath: string): VlcVideoItem | null {
  const normalized = normalizeVfsPath(filePath);
  const node = useVfsStore.getState().getNode(normalized);
  if (!node || node.type !== 'file') return null;
  if (!isPlayableVideoSrc(node.content)) return null;

  const title =
    node.name
      .replace(/\.[^.]+$/, '')
      .replace(/[_-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim() || node.name;
  const parentLabel = (node.parentPath ?? 'C:').replace(/\//g, '\\');

  return {
    id: `vfs:${normalized}`,
    title,
    subtitle: `${parentLabel}, ${formatBytes(node.size)}`,
    collection: 'Uploads',
    src: node.content,
    sizeBytes: node.size,
    mimeType: node.mimeType ?? 'video/mp4',
    source: 'upload',
    masonryAspect: '16/10',
    tags: ['VFS', 'Video'],
    addedAt: node.updatedAt,
  };
}

function resolveInitialVideoState(params?: Record<string, unknown>): {
  initialVideos: VlcVideoItem[];
  initialActiveId: string;
  shouldAutoPlay: boolean;
} {
  const fallback = VLC_BUILTIN_VIDEOS[0]?.id ?? 'ill-sing-miracle';
  const builtinMatch = matchBuiltinVideoByParams(params);
  if (builtinMatch) {
    return {
      initialVideos: [...VLC_BUILTIN_VIDEOS],
      initialActiveId: builtinMatch.id,
      shouldAutoPlay: true,
    };
  }
  const rawPath = typeof params?.filePath === 'string' ? params.filePath.trim() : '';
  if (rawPath) {
    const vfsItem = buildVfsVideoItem(rawPath);
    if (vfsItem) {
      return {
        initialVideos: [...VLC_BUILTIN_VIDEOS, vfsItem],
        initialActiveId: vfsItem.id,
        shouldAutoPlay: true,
      };
    }
  }
  return {
    initialVideos: [...VLC_BUILTIN_VIDEOS],
    initialActiveId: fallback,
    shouldAutoPlay: false,
  };
}

function probeVideoDurationOnly(src: string): Promise<{ durationSec: number; width: number; height: number } | null> {
  if (typeof document === 'undefined' || !src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const el = document.createElement('video');
    el.preload = 'metadata';
    el.muted = true;
    let settled = false;

    const finish = (result: { durationSec: number; width: number; height: number } | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      el.onloadedmetadata = null;
      el.onerror = null;
      try {
        el.removeAttribute('src');
        el.load();
      } catch {
        // Ignore media teardown issues
      }
      resolve(result);
    };

    const timer = window.setTimeout(() => finish(null), 5000);
    el.onloadedmetadata = () => {
      const durationSec = Number.isFinite(el.duration) ? el.duration : 0;
      finish(
        durationSec > 0
          ? { durationSec, width: el.videoWidth || 0, height: el.videoHeight || 0 }
          : null,
      );
    };
    el.onerror = () => finish(null);
    el.src = src;
  });
}

const VlcConeIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M8 1.5L12.2 13H3.8L8 1.5Z" fill={T.orangeBright} stroke={T.coneStroke} strokeWidth="0.9" />
    <path d="M6 6.4H10L10.7 8.4H5.3L6 6.4Z" fill="#FFFFFF" />
    <path d="M4.8 10H11.2L11.7 11.4H4.3L4.8 10Z" fill="#FFFFFF" />
    <rect x="2.2" y="13" width="11.6" height="1.8" rx="0.5" fill={T.orange} />
  </svg>
);

export function VlcPlayerApp({ window: win }: AppComponentProps): React.ReactElement {
  const activeWindowId = useWindowStore((s) => s.activeWindowId);
  const closeWindow = useWindowStore((s) => s.closeWindow);
  const osMasterVolume = useSystemStore((s) => s.volume);
  const osMuted = useSystemStore((s) => s.muted);

  const isActiveWindow = activeWindowId === win.id;

  const initialVideoState = useMemo(() => resolveInitialVideoState(win.params), []);

  // Library & selection state
  const [videos, setVideos] = useState<VlcVideoItem[]>(() => initialVideoState.initialVideos);
  const [activeVideoId, setActiveVideoId] = useState<string>(
    () => initialVideoState.initialActiveId,
  );
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => loadVlcFavorites());
  const [filter, setFilter] = useState<VlcLibraryFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [uploading, setUploading] = useState<boolean>(false);
  const [showGallery, setShowGallery] = useState<boolean>(true);
  const [activeDrawer, setActiveDrawer] = useState<VlcActiveDrawer>(null);

  // Playback state
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isBuffering, setIsBuffering] = useState<boolean>(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [bufferedEnd, setBufferedEnd] = useState<number>(0);
  const [liveMeta, setLiveMeta] = useState<{ width: number; height: number; durationSec: number }>({
    width: 0,
    height: 0,
    durationSec: 0,
  });
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [loopMode, setLoopMode] = useState<LoopMode>('off');
  const [shuffle, setShuffle] = useState<boolean>(false);
  const [loopA, setLoopA] = useState<number | null>(null);
  const [loopB, setLoopB] = useState<number | null>(null);

  // Audio & EQ state (0-200% VLC overdrive)
  const [volumePercent, setVolumePercent] = useState<number>(100);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [eqEnabled, setEqEnabled] = useState<boolean>(false);
  const [eqPreset, setEqPreset] = useState<string>('flat');
  const [eqPreamp, setEqPreamp] = useState<number>(0);
  const [eqBands, setEqBands] = useState<number[]>(() => [...VLC_EQ_PRESETS.flat.bands]);

  // Video effects & subtitle state
  const [effects, setEffects] = useState<VlcVideoEffects>({ ...DEFAULT_VIDEO_EFFECTS });
  const [subtitle, setSubtitle] = useState<VlcSubtitleState>({ ...INITIAL_SUBTITLE_STATE });
  const [subtitleCues, setSubtitleCues] = useState<VlcSubtitleCue[]>([]);

  // Stage interaction & OSD state
  const [osdMessage, setOsdMessage] = useState<string | null>(null);
  const [isDraggingOverStage, setIsDraggingOverStage] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isPipActive, setIsPipActive] = useState<boolean>(false);

  // Precision scrubber hover preview state
  const [isScrubbing, setIsScrubbing] = useState<boolean>(false);
  const [hoverPreview, setHoverPreview] = useState<{
    visible: boolean;
    percent: number;
    timeSec: number;
  }>({ visible: false, percent: 0, timeSec: 0 });
  const [previewFrameReady, setPreviewFrameReady] = useState<boolean>(false);

  // Refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stageWrapperRef = useRef<HTMLDivElement | null>(null);
  const scrubberRef = useRef<HTMLDivElement | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewLoadedSrcRef = useRef<string>('');
  const previewSeekTimerRef = useRef<number | null>(null);
  const osdTimerRef = useRef<number | null>(null);
  const singleFileInputRef = useRef<HTMLInputElement | null>(null);
  const multiFileInputRef = useRef<HTMLInputElement | null>(null);
  const subtitleInputRef = useRef<HTMLInputElement | null>(null);
  const audioEngineRef = useRef<VlcAudioEngine | null>(null);
  const audioAttachedRef = useRef<boolean>(false);
  const autoPlayNextRef = useRef<boolean>(initialVideoState.shouldAutoPlay);
  const lastHandledOpenKeyRef = useRef<string>(
    `${typeof win.params?._openSeq === 'number' ? win.params._openSeq : 0}|${
      typeof win.params?.videoId === 'string' ? win.params.videoId : ''
    }|${typeof win.params?.filePath === 'string' ? win.params.filePath : ''}`,
  );
  const dragCounterRef = useRef<number>(0);
  const subtitleUrlRef = useRef<string | null>(null);

  const activeVideo = useMemo(
    () => videos.find((v) => v.id === activeVideoId) ?? videos[0] ?? null,
    [videos, activeVideoId],
  );

  // Flash crisp OSD badge top-right for 1.1s
  const showOsd = useCallback((message: string) => {
    setOsdMessage(message);
    if (osdTimerRef.current !== null) {
      window.clearTimeout(osdTimerRef.current);
    }
    osdTimerRef.current = window.setTimeout(() => {
      setOsdMessage(null);
      osdTimerRef.current = null;
    }, 1100);
  }, []);

  // Ensure Web Audio engine is attached on first user audio/play interaction
  const ensureAudioEngine = useCallback(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    if (!audioEngineRef.current) {
      audioEngineRef.current = new VlcAudioEngine();
    }
    if (!audioAttachedRef.current) {
      audioEngineRef.current.attach(videoEl);
      audioAttachedRef.current = true;
      audioEngineRef.current.setEqualizer(eqEnabled, eqPreamp, eqBands);
      audioEngineRef.current.setVolumePercent(
        volumePercent,
        osMasterVolume,
        isMuted || osMuted,
      );
    }
    void audioEngineRef.current.resume();
  }, [eqBands, eqEnabled, eqPreamp, isMuted, osMasterVolume, osMuted, volumePercent]);

  // Dispose audio engine, timers, and subtitle URLs on unmount
  useEffect(() => {
    return () => {
      if (osdTimerRef.current !== null) {
        window.clearTimeout(osdTimerRef.current);
      }
      if (previewSeekTimerRef.current !== null) {
        window.clearTimeout(previewSeekTimerRef.current);
      }
      if (subtitleUrlRef.current) {
        URL.revokeObjectURL(subtitleUrlRef.current);
        subtitleUrlRef.current = null;
      }
      if (audioEngineRef.current) {
        audioEngineRef.current.dispose();
        audioEngineRef.current = null;
        audioAttachedRef.current = false;
      }
    };
  }, []);

  // Hydrate uploaded videos from IndexedDB on mount
  useEffect(() => {
    let cancelled = false;
    void loadUploadedVideos().then((uploaded) => {
      if (cancelled || uploaded.length === 0) return;
      setVideos((prev) => {
        const existingIds = new Set(prev.map((item) => item.id));
        const additions = uploaded.filter((item) => !existingIds.has(item.id));
        return additions.length > 0 ? [...prev, ...additions] : prev;
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Lightly probe metadata duration for built-in clips sequentially so Pinterest badges display real durations
  useEffect(() => {
    let cancelled = false;
    const runProbe = async () => {
      for (const item of VLC_BUILTIN_VIDEOS) {
        if (cancelled) return;
        const meta = await probeVideoDurationOnly(item.src);
        if (cancelled || !meta) continue;
        setVideos((prev) =>
          prev.map((v) =>
            v.id === item.id && (!v.durationSec || v.durationSec <= 0)
              ? {
                  ...v,
                  durationSec: meta.durationSec,
                  width: v.width || meta.width || undefined,
                  height: v.height || meta.height || undefined,
                }
              : v,
          ),
        );
      }
    };
    const timer = window.setTimeout(() => {
      void runProbe();
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  // Sync incoming deep-link / Explorer filePath or videoId parameter changes (including singleton re-open)
  const incomingOpenSeq = typeof win.params?._openSeq === 'number' ? win.params._openSeq : 0;
  const incomingVideoId = typeof win.params?.videoId === 'string' ? win.params.videoId : '';
  const incomingFilePath = typeof win.params?.filePath === 'string' ? win.params.filePath : '';

  useEffect(() => {
    if (!incomingVideoId && !incomingFilePath) return;
    const openKey = `${incomingOpenSeq}|${incomingVideoId}|${incomingFilePath}`;
    if (lastHandledOpenKeyRef.current === openKey) return;
    lastHandledOpenKeyRef.current = openKey;

    const builtinMatch = matchBuiltinVideoByParams(win.params);
    if (builtinMatch) {
      autoPlayNextRef.current = true;
      setActiveVideoId(builtinMatch.id);
      setCurrentTime(0);
      setBufferedEnd(0);
      setLoopA(null);
      setLoopB(null);
      setVideoError(null);
      setPreviewFrameReady(false);
      previewLoadedSrcRef.current = '';
      showOsd(builtinMatch.title);
      const el = videoRef.current;
      if (el && activeVideo?.id === builtinMatch.id) {
        ensureAudioEngine();
        el.currentTime = 0;
        void el.play().catch(() => setIsPlaying(false));
      }
      return;
    }

    if (incomingFilePath) {
      const vfsItem = buildVfsVideoItem(incomingFilePath);
      if (vfsItem) {
        setVideos((prev) => {
          const exists = prev.some((v) => v.id === vfsItem.id);
          return exists
            ? prev.map((v) => (v.id === vfsItem.id ? vfsItem : v))
            : [...prev, vfsItem];
        });
        autoPlayNextRef.current = true;
        setActiveVideoId(vfsItem.id);
        setCurrentTime(0);
        setBufferedEnd(0);
        setLoopA(null);
        setLoopB(null);
        setVideoError(null);
        setPreviewFrameReady(false);
        previewLoadedSrcRef.current = '';
        showOsd(vfsItem.title);
        const el = videoRef.current;
        if (el && activeVideo?.id === vfsItem.id) {
          ensureAudioEngine();
          el.currentTime = 0;
          void el.play().catch(() => setIsPlaying(false));
        }
        return;
      }
    }

    if (incomingVideoId) {
      const existingMatch = videos.find((v) => v.id === incomingVideoId);
      if (existingMatch) {
        autoPlayNextRef.current = true;
        setActiveVideoId(existingMatch.id);
        setCurrentTime(0);
        setBufferedEnd(0);
        setLoopA(null);
        setLoopB(null);
        setVideoError(null);
        showOsd(existingMatch.title);
      }
    }
  }, [
    activeVideo?.id,
    ensureAudioEngine,
    incomingFilePath,
    incomingOpenSeq,
    incomingVideoId,
    showOsd,
    videos,
    win.params,
  ]);

  // Sync audio volume & OS Master/Mute changes cleanly
  useEffect(() => {
    const effectiveMuted = isMuted || osMuted;
    if (audioEngineRef.current && audioAttachedRef.current) {
      audioEngineRef.current.setVolumePercent(volumePercent, osMasterVolume, effectiveMuted);
    } else if (videoRef.current) {
      videoRef.current.muted = effectiveMuted;
      videoRef.current.volume = clamp((volumePercent / 100) * osMasterVolume, 0, 1);
    }
  }, [volumePercent, isMuted, osMasterVolume, osMuted]);

  // Sync EQ settings to Web Audio engine
  useEffect(() => {
    if (audioEngineRef.current && audioAttachedRef.current) {
      audioEngineRef.current.setEqualizer(eqEnabled, eqPreamp, eqBands);
    }
  }, [eqEnabled, eqPreamp, eqBands]);

  // Sync playbackRate onto `<video>`
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, activeVideo?.id]);

  // Fullscreen & PiP listeners
  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    const onEnterPip = () => setIsPipActive(true);
    const onLeavePip = () => setIsPipActive(false);
    el.addEventListener('enterpictureinpicture', onEnterPip);
    el.addEventListener('leavepictureinpicture', onLeavePip);
    return () => {
      el.removeEventListener('enterpictureinpicture', onEnterPip);
      el.removeEventListener('leavepictureinpicture', onLeavePip);
    };
  }, [activeVideo?.id]);

  // Playback control helpers
  const selectVideo = useCallback((video: VlcVideoItem, autoPlay = true) => {
    autoPlayNextRef.current = autoPlay;
    setActiveVideoId(video.id);
    setCurrentTime(0);
    setBufferedEnd(0);
    setDuration(video.durationSec ?? 0);
    setLoopA(null);
    setLoopB(null);
    setVideoError(null);
    setPreviewFrameReady(false);
    previewLoadedSrcRef.current = '';
  }, []);

  const handleTogglePlay = useCallback(() => {
    const el = videoRef.current;
    if (!el || !activeVideo) return;
    ensureAudioEngine();
    if (el.paused || el.ended) {
      setVideoError(null);
      void el.play().catch(() => {
        setIsPlaying(false);
      });
    } else {
      el.pause();
    }
  }, [activeVideo, ensureAudioEngine]);

  const handleStop = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    el.pause();
    el.currentTime = 0;
    setCurrentTime(0);
    setIsPlaying(false);
    showOsd('Stopped');
  }, [showOsd]);

  const handleSeekTo = useCallback(
    (sec: number, showToast = false) => {
      const el = videoRef.current;
      if (!el) return;
      const maxDur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : duration;
      const target = clamp(sec, 0, maxDur > 0 ? maxDur : 0);
      el.currentTime = target;
      setCurrentTime(target);
      if (showToast) {
        showOsd(`Seek ${formatTimecode(target)}`);
      }
    },
    [duration, showOsd],
  );

  const handleSeekDelta = useCallback(
    (deltaSec: number) => {
      const el = videoRef.current;
      if (!el) return;
      const next = el.currentTime + deltaSec;
      handleSeekTo(next, false);
      const sign = deltaSec >= 0 ? '+' : '';
      showOsd(`${sign}${deltaSec}s (${formatTimecode(clamp(next, 0, duration || 0))})`);
    },
    [duration, handleSeekTo, showOsd],
  );

  const handleFrameStep = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    el.pause();
    const maxDur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : duration;
    const next = clamp(el.currentTime + 1 / 30, 0, maxDur > 0 ? maxDur : 0);
    el.currentTime = next;
    setCurrentTime(next);
    showOsd(`Frame +1 (${formatTimecode(next)})`);
  }, [duration, showOsd]);

  const handleStepPlaylist = useCallback(
    (dir: 1 | -1) => {
      if (videos.length === 0) return;
      if (videos.length === 1) {
        handleSeekTo(0, true);
        return;
      }
      const currentIdx = videos.findIndex((v) => v.id === activeVideoId);
      let nextIdx = currentIdx === -1 ? 0 : (currentIdx + dir + videos.length) % videos.length;
      if (shuffle && videos.length > 1) {
        let candidate = currentIdx;
        let guard = 0;
        while (candidate === currentIdx && guard < 8) {
          candidate = Math.floor(Math.random() * videos.length);
          guard += 1;
        }
        nextIdx = candidate;
      }
      const target = videos[nextIdx];
      if (target) {
        selectVideo(target, true);
        showOsd(target.title);
      }
    },
    [activeVideoId, handleSeekTo, selectVideo, showOsd, shuffle, videos],
  );

  const handleCycleAbLoop = useCallback(() => {
    if (loopA === null) {
      setLoopA(currentTime);
      setLoopB(null);
      showOsd(`A-B Loop: A = ${formatTimecode(currentTime)}`);
      return;
    }
    if (loopB === null) {
      if (currentTime <= loopA + 0.15) {
        const fallbackB = duration > loopA + 2 ? loopA + 2 : duration;
        setLoopB(fallbackB);
        showOsd(`A-B Loop: ${formatTimecode(loopA)} - ${formatTimecode(fallbackB)}`);
      } else {
        setLoopB(currentTime);
        showOsd(`A-B Loop: ${formatTimecode(loopA)} - ${formatTimecode(currentTime)}`);
      }
      return;
    }
    setLoopA(null);
    setLoopB(null);
    showOsd('A-B Loop: Off');
  }, [currentTime, duration, loopA, loopB, showOsd]);

  const handleSetSpeed = useCallback(
    (nextSpeed: number) => {
      setPlaybackRate(nextSpeed);
      showOsd(`Speed ${nextSpeed.toFixed(2).replace(/\.00$/, '.0').replace(/(\.\d)0$/, '$1')}x`);
    },
    [showOsd],
  );

  const handleStepSpeed = useCallback(
    (dir: 1 | -1) => {
      const idx = VLC_SPEED_OPTIONS.findIndex((s) => Math.abs(s - playbackRate) < 0.01);
      const safeIdx = idx === -1 ? 3 : idx;
      const nextIdx = clamp(safeIdx + dir, 0, VLC_SPEED_OPTIONS.length - 1);
      handleSetSpeed(VLC_SPEED_OPTIONS[nextIdx]);
    },
    [handleSetSpeed, playbackRate],
  );

  const handleCycleSpeed = useCallback(() => {
    const idx = VLC_SPEED_OPTIONS.findIndex((s) => Math.abs(s - playbackRate) < 0.01);
    const nextIdx = idx === -1 ? 3 : (idx + 1) % VLC_SPEED_OPTIONS.length;
    handleSetSpeed(VLC_SPEED_OPTIONS[nextIdx]);
  }, [handleSetSpeed, playbackRate]);

  const handleCycleLoopMode = useCallback(() => {
    setLoopMode((prev) => {
      const next: LoopMode = prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off';
      const label = next === 'off' ? 'Off' : next === 'all' ? 'Repeat All' : 'Repeat One';
      showOsd(`Loop: ${label}`);
      return next;
    });
  }, [showOsd]);

  const handleVolumeChange = useCallback(
    (nextPercent: number) => {
      ensureAudioEngine();
      const clamped = Math.round(clamp(nextPercent, 0, 200));
      setVolumePercent(clamped);
      if (clamped > 0 && isMuted) {
        setIsMuted(false);
      }
      showOsd(clamped > 100 ? `Volume ${clamped}% (Boost)` : `Volume ${clamped}%`);
    },
    [ensureAudioEngine, isMuted, showOsd],
  );

  const handleToggleMute = useCallback(() => {
    ensureAudioEngine();
    setIsMuted((prev) => {
      const next = !prev;
      showOsd(next ? 'Muted' : `Volume ${volumePercent}%`);
      return next;
    });
  }, [ensureAudioEngine, showOsd, volumePercent]);

  const handleEqChange = useCallback(
    (next: { enabled?: boolean; preset?: string; preamp?: number; bands?: number[] }) => {
      ensureAudioEngine();
      if (typeof next.enabled === 'boolean') {
        setEqEnabled(next.enabled);
      }
      if (typeof next.preset === 'string') {
        setEqPreset(next.preset);
        const presetDef = VLC_EQ_PRESETS[next.preset as VlcEqPresetId];
        if (presetDef && !next.bands) {
          setEqBands([...presetDef.bands]);
        }
        if (presetDef && typeof next.preamp !== 'number') {
          setEqPreamp(presetDef.preamp);
        }
      }
      if (typeof next.preamp === 'number') {
        setEqPreamp(next.preamp);
      }
      if (Array.isArray(next.bands)) {
        setEqBands([...next.bands]);
      }
    },
    [ensureAudioEngine],
  );

  const handleEffectsChange = useCallback((patch: Partial<VlcVideoEffects>) => {
    setEffects((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleResetEffects = useCallback(() => {
    setEffects({ ...DEFAULT_VIDEO_EFFECTS });
    showOsd('Video Adjustments Reset');
  }, [showOsd]);

  const handleRotate90 = useCallback(() => {
    setEffects((prev) => {
      const nextRotate = ((prev.rotate + 90) % 360) as 0 | 90 | 180 | 270;
      showOsd(`Rotate ${nextRotate} deg`);
      return { ...prev, rotate: nextRotate };
    });
  }, [showOsd]);

  // Subtitle loading & controls
  const handleLoadSubtitleFile = useCallback(
    async (file: File) => {
      try {
        const rawText = await file.text();
        const vttText = parseSrtToVttText(rawText);
        const parsedCues = parseVttCues(vttText);
        const created = await createSubtitleObjectUrl(file);
        if (subtitleUrlRef.current) {
          URL.revokeObjectURL(subtitleUrlRef.current);
        }
        subtitleUrlRef.current = created.url;
        setSubtitleCues(parsedCues);
        setSubtitle((prev) => ({
          ...prev,
          name: created.name,
          url: created.url,
          enabled: true,
          cueCount: parsedCues.length,
          delaySec: 0,
        }));
        showOsd(`Subtitle: ${created.name} (${parsedCues.length})`);
      } catch {
        showOsd('Subtitle load failed');
      }
    },
    [showOsd],
  );

  const handleSubtitleChange = useCallback((patch: Partial<VlcSubtitleState>) => {
    setSubtitle((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleClearSubtitle = useCallback(() => {
    if (subtitleUrlRef.current) {
      URL.revokeObjectURL(subtitleUrlRef.current);
      subtitleUrlRef.current = null;
    }
    setSubtitleCues([]);
    setSubtitle({ ...INITIAL_SUBTITLE_STATE });
    showOsd('Subtitle Cleared');
  }, [showOsd]);

  const handleAdjustSubtitleDelay = useCallback(
    (delta: number) => {
      setSubtitle((prev) => {
        const nextDelay = Math.round((prev.delaySec + delta) * 10) / 10;
        const sign = nextDelay >= 0 ? '+' : '';
        showOsd(`Subtitle Delay ${sign}${nextDelay.toFixed(1)}s`);
        return { ...prev, delaySec: nextDelay };
      });
    },
    [showOsd],
  );

  // Fullscreen & PiP
  const handleToggleFullscreen = useCallback(async () => {
    const target = stageWrapperRef.current ?? videoRef.current;
    if (!target) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        showOsd('Exit Fullscreen');
      } else if (target.requestFullscreen) {
        await target.requestFullscreen();
        showOsd('Fullscreen');
      }
    } catch {
      showOsd('Fullscreen unavailable');
    }
  }, [showOsd]);

  const handleTogglePip = useCallback(async () => {
    const el = videoRef.current;
    if (!el) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
        showOsd('PiP Off');
      } else if (document.pictureInPictureEnabled && el.requestPictureInPicture) {
        await el.requestPictureInPicture();
        showOsd('Picture-in-Picture');
      } else {
        showOsd('PiP unavailable');
      }
    } catch {
      showOsd('PiP unavailable');
    }
  }, [showOsd]);

  // Snapshot PNG with active CSS filters & rotation/flip
  const handleTakeSnapshot = useCallback(() => {
    const el = videoRef.current;
    if (!el || el.videoWidth <= 0 || el.videoHeight <= 0) {
      showOsd('No video frame ready');
      return;
    }
    try {
      const vw = el.videoWidth;
      const vh = el.videoHeight;
      const swapped = effects.rotate === 90 || effects.rotate === 270;
      const canvas = document.createElement('canvas');
      canvas.width = swapped ? vh : vw;
      canvas.height = swapped ? vw : vh;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        showOsd('Snapshot unavailable');
        return;
      }

      ctx.save();
      ctx.filter = buildCssFilter(effects, false);
      ctx.translate(canvas.width / 2, canvas.height / 2);
      if (effects.rotate !== 0) {
        ctx.rotate((effects.rotate * Math.PI) / 180);
      }
      ctx.scale(effects.flipH ? -1 : 1, effects.flipV ? -1 : 1);
      ctx.drawImage(el, -vw / 2, -vh / 2, vw, vh);
      ctx.restore();

      const dataUrl = canvas.toDataURL('image/png');
      const stamp = formatTimecode(el.currentTime).replace(/:/g, '-');
      const slug = slugifyTitle(activeVideo?.title ?? 'video');
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `VLC_Snapshot_${slug}_${stamp}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showOsd('Snapshot saved');
    } catch {
      showOsd('Snapshot failed');
    }
  }, [activeVideo?.title, effects, showOsd]);

  // Upload & library operations
  const handleUploadFiles = useCallback(
    async (fileInput: FileList | File[]) => {
      const files = Array.from(fileInput);
      if (files.length === 0) return;

      const subFiles = files.filter(isSubtitleFile);
      const vidFiles = files.filter(isVideoFile);

      if (subFiles.length > 0) {
        await handleLoadSubtitleFile(subFiles[0]);
      }

      if (vidFiles.length === 0) return;

      setUploading(true);
      try {
        const added: VlcVideoItem[] = [];
        for (const file of vidFiles) {
          const item = await saveUploadedVideo(file);
          added.push(item);
        }
        if (added.length > 0) {
          setVideos((prev) => [...prev, ...added]);
          selectVideo(added[0], true);
          showOsd(
            added.length === 1
              ? `Added: ${added[0].title}`
              : `Added ${added.length} videos`,
          );
        }
      } finally {
        setUploading(false);
      }
    },
    [handleLoadSubtitleFile, selectVideo, showOsd],
  );

  const handleDeleteUpload = useCallback(
    async (id: string) => {
      await deleteUploadedVideo(id);
      setVideos((prev) => {
        const remaining = prev.filter((item) => item.id !== id);
        if (activeVideoId === id) {
          const fallback = remaining[0];
          if (fallback) {
            setActiveVideoId(fallback.id);
            setCurrentTime(0);
            setLoopA(null);
            setLoopB(null);
          }
        }
        return remaining;
      });
      setFavoriteIds((prev) => {
        const next = prev.filter((fid) => fid !== id);
        saveVlcFavorites(next);
        return next;
      });
      showOsd('Upload removed');
    },
    [activeVideoId, showOsd],
  );

  const handleClearUploadedVideos = useCallback(async () => {
    await clearAllUploadedVideos();
    setVideos((prev) => {
      const builtins = prev.filter((v) => v.source === 'builtin');
      if (!builtins.some((v) => v.id === activeVideoId) && builtins[0]) {
        setActiveVideoId(builtins[0].id);
        setCurrentTime(0);
      }
      return builtins;
    });
    showOsd('Uploaded videos cleared');
  }, [activeVideoId, showOsd]);

  const handleToggleFavorite = useCallback((id: string) => {
    setFavoriteIds((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((item) => item !== id) : [...prev, id];
      saveVlcFavorites(next);
      return next;
    });
  }, []);

  // Video element event handlers
  const handleLoadedMetadata = useCallback(() => {
    const el = videoRef.current;
    if (!el || !activeVideo) return;
    const dur = Number.isFinite(el.duration) ? el.duration : 0;
    const w = el.videoWidth || 0;
    const h = el.videoHeight || 0;
    el.playbackRate = playbackRate;
    setDuration(dur);
    setLiveMeta({ width: w, height: h, durationSec: dur });
    setVideoError(null);
    setIsBuffering(false);

    setVideos((prev) =>
      prev.map((v) =>
        v.id === activeVideo.id
          ? {
              ...v,
              durationSec: dur > 0 ? dur : v.durationSec,
              width: w > 0 ? w : v.width,
              height: h > 0 ? h : v.height,
            }
          : v,
      ),
    );

    if (autoPlayNextRef.current) {
      autoPlayNextRef.current = false;
      ensureAudioEngine();
      void el.play().catch(() => {
        setIsPlaying(false);
      });
    }
  }, [activeVideo, ensureAudioEngine, playbackRate]);

  const handleTimeUpdate = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    const t = el.currentTime;
    if (loopA !== null && loopB !== null && t >= loopB) {
      el.currentTime = loopA;
      setCurrentTime(loopA);
      return;
    }
    if (!isScrubbing) {
      setCurrentTime(t);
    }
  }, [isScrubbing, loopA, loopB]);

  const handleProgress = useCallback(() => {
    const el = videoRef.current;
    if (!el || el.buffered.length === 0) return;
    const end = el.buffered.end(el.buffered.length - 1);
    if (Number.isFinite(end)) {
      setBufferedEnd(end);
    }
  }, []);

  const handleEnded = useCallback(() => {
    if (loopMode === 'one') {
      const el = videoRef.current;
      if (el) {
        el.currentTime = 0;
        void el.play().catch(() => setIsPlaying(false));
      }
      return;
    }
    if (loopMode === 'all' || shuffle) {
      handleStepPlaylist(1);
      return;
    }
    setIsPlaying(false);
  }, [handleStepPlaylist, loopMode, shuffle]);

  // Hover preview frame rendering onto 128x72 canvas
  const drawPreviewFrame = useCallback(() => {
    const pVid = previewVideoRef.current;
    const canvas = previewCanvasRef.current;
    if (!pVid || !canvas || pVid.videoWidth <= 0 || pVid.videoHeight <= 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#0F1014';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const ratio = Math.min(canvas.width / pVid.videoWidth, canvas.height / pVid.videoHeight);
    const drawW = pVid.videoWidth * ratio;
    const drawH = pVid.videoHeight * ratio;
    const dx = (canvas.width - drawW) / 2;
    const dy = (canvas.height - drawH) / 2;
    ctx.drawImage(pVid, dx, dy, drawW, drawH);
    setPreviewFrameReady(true);
  }, []);

  const requestHoverPreviewFrame = useCallback(
    (timeSec: number) => {
      const pVid = previewVideoRef.current;
      if (!pVid || !activeVideo?.src) return;
      if (previewLoadedSrcRef.current !== activeVideo.src) {
        previewLoadedSrcRef.current = activeVideo.src;
        setPreviewFrameReady(false);
        pVid.src = activeVideo.src;
      }
      if (previewSeekTimerRef.current !== null) {
        window.clearTimeout(previewSeekTimerRef.current);
      }
      previewSeekTimerRef.current = window.setTimeout(() => {
        if (!previewVideoRef.current) return;
        if (previewVideoRef.current.readyState >= 1) {
          try {
            previewVideoRef.current.currentTime = clamp(
              timeSec,
              0,
              Math.max(0, (previewVideoRef.current.duration || duration) - 0.05),
            );
          } catch {
            // Ignore seek before metadata ready
          }
        }
      }, 65);
    },
    [activeVideo?.src, duration],
  );

  // Scrubber pointer interaction
  const computeScrubberTime = useCallback(
    (clientX: number): { percent: number; sec: number } => {
      const track = scrubberRef.current;
      if (!track || duration <= 0) return { percent: 0, sec: 0 };
      const rect = track.getBoundingClientRect();
      const ratio = clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1);
      return { percent: ratio * 100, sec: ratio * duration };
    },
    [duration],
  );

  const handleScrubberPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (duration <= 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      setIsScrubbing(true);
      const { percent, sec } = computeScrubberTime(e.clientX);
      setCurrentTime(sec);
      handleSeekTo(sec, false);
      setHoverPreview({ visible: true, percent, timeSec: sec });
      requestHoverPreviewFrame(sec);
    },
    [computeScrubberTime, duration, handleSeekTo, requestHoverPreviewFrame],
  );

  const handleScrubberPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (duration <= 0) return;
      const { percent, sec } = computeScrubberTime(e.clientX);
      setHoverPreview({ visible: true, percent, timeSec: sec });
      requestHoverPreviewFrame(sec);
      if (isScrubbing) {
        setCurrentTime(sec);
        handleSeekTo(sec, false);
      }
    },
    [computeScrubberTime, duration, handleSeekTo, isScrubbing, requestHoverPreviewFrame],
  );

  const handleScrubberPointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (isScrubbing) {
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // Ignore if already released
        }
        setIsScrubbing(false);
      }
    },
    [isScrubbing],
  );

  const handleScrubberPointerLeave = useCallback(() => {
    if (previewSeekTimerRef.current !== null) {
      window.clearTimeout(previewSeekTimerRef.current);
      previewSeekTimerRef.current = null;
    }
    if (!isScrubbing) {
      setHoverPreview((prev) => ({ ...prev, visible: false }));
    }
  }, [isScrubbing]);

  // Stage drag-and-drop for videos & subtitles
  const handleStageDragEnter = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current += 1;
    setIsDraggingOverStage(true);
  }, []);

  const handleStageDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleStageDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
    if (dragCounterRef.current === 0) {
      setIsDraggingOverStage(false);
    }
  }, []);

  const handleStageDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      dragCounterRef.current = 0;
      setIsDraggingOverStage(false);
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        void handleUploadFiles(e.dataTransfer.files);
      }
    },
    [handleUploadFiles],
  );

  // Keyboard shortcuts when VLC window is active and no input/menu is focused
  useEffect(() => {
    if (!isActiveWindow) return;

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        if (event.key === 'Escape' && activeDrawer !== null) {
          event.preventDefault();
          setActiveDrawer(null);
        }
        return;
      }

      if (
        target &&
        target.closest(
          '[role="menu"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]',
        )
      ) {
        return;
      }

      const key = event.key;
      const lower = key.toLowerCase();
      const hasCtrlOrMeta = event.ctrlKey || event.metaKey;

      if (key === 'Escape') {
        if (activeDrawer !== null) {
          event.preventDefault();
          setActiveDrawer(null);
        }
        return;
      }

      if (hasCtrlOrMeta && lower === 'e') {
        event.preventDefault();
        setActiveDrawer((prev) => (prev === 'effects' || prev === 'equalizer' ? null : 'effects'));
        return;
      }
      if (hasCtrlOrMeta && lower === 'j') {
        event.preventDefault();
        setActiveDrawer((prev) => (prev === 'media-info' ? null : 'media-info'));
        return;
      }
      if (hasCtrlOrMeta && lower === 't') {
        event.preventDefault();
        setActiveDrawer((prev) => (prev === 'jump-time' ? null : 'jump-time'));
        return;
      }

      if (hasCtrlOrMeta || event.altKey) return;

      if (event.shiftKey && lower === 's') {
        event.preventDefault();
        handleTakeSnapshot();
        return;
      }

      if (event.code === 'Space' || key === ' ') {
        event.preventDefault();
        handleTogglePlay();
      } else if (lower === 'f') {
        event.preventDefault();
        void handleToggleFullscreen();
      } else if (lower === 'm') {
        event.preventDefault();
        handleToggleMute();
      } else if (key === 'ArrowLeft') {
        event.preventDefault();
        handleSeekDelta(-5);
      } else if (key === 'ArrowRight') {
        event.preventDefault();
        handleSeekDelta(5);
      } else if (key === 'ArrowUp') {
        event.preventDefault();
        handleVolumeChange(volumePercent + 10);
      } else if (key === 'ArrowDown') {
        event.preventDefault();
        handleVolumeChange(volumePercent - 10);
      } else if (key === '[') {
        event.preventDefault();
        handleStepSpeed(-1);
      } else if (key === ']') {
        event.preventDefault();
        handleStepSpeed(1);
      } else if (lower === 'e') {
        event.preventDefault();
        handleFrameStep();
      } else if (lower === 'l') {
        event.preventDefault();
        handleCycleLoopMode();
      } else if (lower === 'g') {
        event.preventDefault();
        handleAdjustSubtitleDelay(-0.1);
      } else if (lower === 'h') {
        event.preventDefault();
        handleAdjustSubtitleDelay(0.1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeDrawer,
    handleAdjustSubtitleDelay,
    handleCycleLoopMode,
    handleFrameStep,
    handleSeekDelta,
    handleStepSpeed,
    handleTakeSnapshot,
    handleToggleFullscreen,
    handleToggleMute,
    handleTogglePlay,
    handleVolumeChange,
    isActiveWindow,
    volumePercent,
  ]);

  // Compute active subtitle cue text with delaySec offset
  const activeSubtitleText = useMemo(() => {
    if (!subtitle.enabled || subtitleCues.length === 0) return null;
    const effectiveSec = currentTime - subtitle.delaySec;
    const match = subtitleCues.find(
      (cue) => effectiveSec >= cue.startSec && effectiveSec <= cue.endSec,
    );
    return match ? match.text : null;
  }, [currentTime, subtitle.delaySec, subtitle.enabled, subtitleCues]);

  // Derived visual metrics
  const progressPercent = duration > 0 ? clamp((currentTime / duration) * 100, 0, 100) : 0;
  const bufferedPercent = duration > 0 ? clamp((bufferedEnd / duration) * 100, 0, 100) : 0;
  const loopAPercent =
    loopA !== null && duration > 0 ? clamp((loopA / duration) * 100, 0, 100) : null;
  const loopBPercent =
    loopB !== null && duration > 0 ? clamp((loopB / duration) * 100, 0, 100) : null;
  const isAbActive = loopA !== null;
  const effectiveMuted = isMuted || osMuted;
  const isOverdrive = !effectiveMuted && volumePercent > 100;
  const hasUploadedVideos = useMemo(() => videos.some((v) => v.source === 'upload'), [videos]);
  const videoFilterCss = useMemo(() => buildCssFilter(effects, true), [effects]);
  const videoTransformCss = useMemo(() => buildVideoTransform(effects), [effects]);
  const gammaExponent = useMemo(() => 1 / clamp(effects.gamma, 0.5, 2.0), [effects.gamma]);

  const videoAspectClass = useMemo(() => {
    if (effects.zoom === '1:1') return 'object-none';
    if (effects.aspectRatio === 'fill') return 'w-full h-full object-cover';
    if (effects.aspectRatio === '16:9') return 'aspect-video max-h-full max-w-full object-fill';
    if (effects.aspectRatio === '4:3') return 'aspect-[4/3] max-h-full max-w-full object-fill';
    if (effects.aspectRatio === '21:9') return 'aspect-[21/9] max-h-full max-w-full object-fill';
    return 'w-full h-full object-contain';
  }, [effects.aspectRatio, effects.zoom]);

  const subtitleFontClass =
    subtitle.fontSize === 'sm'
      ? 'text-[12px] leading-snug'
      : subtitle.fontSize === 'lg'
        ? 'text-[18px] leading-snug'
        : 'text-[14px] leading-snug';

  const statusText = videoError
    ? 'ERROR'
    : isBuffering
      ? 'LOADING'
      : isPlaying
        ? 'PLAYING'
        : 'PAUSED';

  const getAudioLevel = useCallback(() => {
    return audioEngineRef.current ? audioEngineRef.current.getLevelNormalized() : 0;
  }, []);

  return (
    <div
      className="@container/vlc relative flex h-full w-full flex-col overflow-hidden select-none"
      style={{ backgroundColor: T.surface, color: T.ink, fontFamily: 'var(--font-ui)' }}
    >
      {/* Hidden SVG filter for real-time Gamma video adjustment */}
      <svg className="pointer-events-none absolute h-0 w-0" aria-hidden="true">
        <defs>
          <filter id="vlc-gamma-filter">
            <feComponentTransfer>
              <feFuncR type="gamma" amplitude="1" exponent={gammaExponent} offset="0" />
              <feFuncG type="gamma" amplitude="1" exponent={gammaExponent} offset="0" />
              <feFuncB type="gamma" amplitude="1" exponent={gammaExponent} offset="0" />
            </feComponentTransfer>
          </filter>
        </defs>
      </svg>

      {/* Hidden file inputs for Media Open / Upload / Subtitle */}
      <input
        ref={singleFileInputRef}
        type="file"
        accept=".mp4,.webm,.mov,.mkv,video/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) void handleUploadFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={multiFileInputRef}
        type="file"
        multiple
        accept=".mp4,.webm,.mov,.mkv,video/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) void handleUploadFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={subtitleInputRef}
        type="file"
        accept=".srt,.vtt,text/vtt"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleLoadSubtitleFile(f);
          e.target.value = '';
        }}
      />

      {/* Hidden helper video for debounced scrubber hover frame thumbnails */}
      <video
        ref={previewVideoRef}
        muted
        playsInline
        preload="metadata"
        aria-hidden="true"
        className="hidden"
        onSeeked={drawPreviewFrame}
        onLoadedData={drawPreviewFrame}
      />

      {/* Quiet Single-Line VLC Menu Strip */}
      <header
        className="flex h-9 shrink-0 items-center justify-between gap-2 border-b px-3"
        style={{ backgroundColor: T.surface, borderColor: T.hairline }}
      >
        <div
          className="flex min-w-0 items-center gap-1.5 overflow-x-auto"
          style={{ scrollbarWidth: 'none' }}
        >
          <VlcConeIcon className="h-4 w-4 shrink-0" />
          <Menubar.Root className="flex items-center gap-0.5 text-[12px]">
            {/* Media Menu */}
            <Menubar.Menu>
              <Menubar.Trigger className="rounded px-2 py-1 font-semibold text-[#14151A] outline-none transition-colors hover:bg-[#F7F7F5] data-[state=open]:bg-[#14151A] data-[state=open]:text-[#FFFFFF]">
                Media
              </Menubar.Trigger>
              <Menubar.Portal>
                <Menubar.Content className={MENU_CONTENT_CLASS} align="start" sideOffset={4}>
                  <Menubar.Item
                    className={MENU_ITEM_CLASS}
                    onSelect={() => singleFileInputRef.current?.click()}
                  >
                    <span>Open Video File...</span>
                  </Menubar.Item>
                  <Menubar.Item
                    className={MENU_ITEM_CLASS}
                    onSelect={() => multiFileInputRef.current?.click()}
                  >
                    <span>Open Multiple...</span>
                  </Menubar.Item>
                  <Menubar.Item className={MENU_ITEM_CLASS} onSelect={handleTakeSnapshot}>
                    <span>Take Snapshot PNG</span>
                    <span className={MENU_SHORTCUT_CLASS} style={{ fontFamily: 'var(--font-mono)' }}>
                      Shift+S
                    </span>
                  </Menubar.Item>
                  <Menubar.Separator className={MENU_SEP_CLASS} />
                  <Menubar.Item
                    className={MENU_ITEM_CLASS}
                    onSelect={() => closeWindow(win.id)}
                  >
                    <span>Close Window</span>
                  </Menubar.Item>
                </Menubar.Content>
              </Menubar.Portal>
            </Menubar.Menu>

            {/* Playback Menu */}
            <Menubar.Menu>
              <Menubar.Trigger className="rounded px-2 py-1 text-[#545866] outline-none transition-colors hover:bg-[#F7F7F5] hover:text-[#14151A] data-[state=open]:bg-[#14151A] data-[state=open]:text-[#FFFFFF]">
                Playback
              </Menubar.Trigger>
              <Menubar.Portal>
                <Menubar.Content className={MENU_CONTENT_CLASS} align="start" sideOffset={4}>
                  <Menubar.Item className={MENU_ITEM_CLASS} onSelect={handleTogglePlay}>
                    <span>{isPlaying ? 'Pause' : 'Play'}</span>
                    <span className={MENU_SHORTCUT_CLASS} style={{ fontFamily: 'var(--font-mono)' }}>
                      Space
                    </span>
                  </Menubar.Item>
                  <Menubar.Item className={MENU_ITEM_CLASS} onSelect={handleStop}>
                    <span>Stop</span>
                  </Menubar.Item>
                  <Menubar.Item
                    className={MENU_ITEM_CLASS}
                    onSelect={() => handleStepPlaylist(-1)}
                  >
                    <span>Previous</span>
                  </Menubar.Item>
                  <Menubar.Item
                    className={MENU_ITEM_CLASS}
                    onSelect={() => handleStepPlaylist(1)}
                  >
                    <span>Next</span>
                  </Menubar.Item>
                  <Menubar.Separator className={MENU_SEP_CLASS} />
                  <Menubar.Item className={MENU_ITEM_CLASS} onSelect={handleFrameStep}>
                    <span>Frame Step (+1f)</span>
                    <span className={MENU_SHORTCUT_CLASS} style={{ fontFamily: 'var(--font-mono)' }}>
                      E
                    </span>
                  </Menubar.Item>
                  <Menubar.Item className={MENU_ITEM_CLASS} onSelect={handleCycleAbLoop}>
                    <span>
                      {loopA === null
                        ? 'A-B Loop: Set Point A'
                        : loopB === null
                          ? 'A-B Loop: Set Point B'
                          : 'A-B Loop: Clear'}
                    </span>
                  </Menubar.Item>

                  {/* Speed Submenu */}
                  <Menubar.Sub>
                    <Menubar.SubTrigger className={MENU_ITEM_CLASS}>
                      <span>Speed ({playbackRate}x)</span>
                      <span className="text-[10px]">&#9656;</span>
                    </Menubar.SubTrigger>
                    <Menubar.Portal>
                      <Menubar.SubContent className={`${MENU_CONTENT_CLASS} z-[9560]`} sideOffset={4}>
                        <Menubar.RadioGroup
                          value={String(playbackRate)}
                          onValueChange={(val) => handleSetSpeed(Number(val))}
                        >
                          {VLC_SPEED_OPTIONS.map((sp) => (
                            <Menubar.RadioItem
                              key={sp}
                              value={String(sp)}
                              className={MENU_ITEM_CLASS}
                            >
                              <span>{sp === 1 ? '1.0x (Normal)' : `${sp}x`}</span>
                              <Menubar.ItemIndicator>
                                <span className="font-bold text-[#C94A00]">&#10003;</span>
                              </Menubar.ItemIndicator>
                            </Menubar.RadioItem>
                          ))}
                        </Menubar.RadioGroup>
                      </Menubar.SubContent>
                    </Menubar.Portal>
                  </Menubar.Sub>

                  {/* Loop Mode Submenu */}
                  <Menubar.Sub>
                    <Menubar.SubTrigger className={MENU_ITEM_CLASS}>
                      <span>Loop Mode ({loopMode})</span>
                      <span className="text-[10px]">&#9656;</span>
                    </Menubar.SubTrigger>
                    <Menubar.Portal>
                      <Menubar.SubContent className={`${MENU_CONTENT_CLASS} z-[9560]`} sideOffset={4}>
                        <Menubar.RadioGroup
                          value={loopMode}
                          onValueChange={(val) => {
                            const next = val as LoopMode;
                            setLoopMode(next);
                            showOsd(`Loop: ${next}`);
                          }}
                        >
                          {(['off', 'all', 'one'] as const).map((mode) => (
                            <Menubar.RadioItem key={mode} value={mode} className={MENU_ITEM_CLASS}>
                              <span className="capitalize">{mode}</span>
                              <Menubar.ItemIndicator>
                                <span className="font-bold text-[#C94A00]">&#10003;</span>
                              </Menubar.ItemIndicator>
                            </Menubar.RadioItem>
                          ))}
                        </Menubar.RadioGroup>
                      </Menubar.SubContent>
                    </Menubar.Portal>
                  </Menubar.Sub>

                  <Menubar.CheckboxItem
                    className={MENU_ITEM_CLASS}
                    checked={shuffle}
                    onCheckedChange={(checked) => {
                      const next = Boolean(checked);
                      setShuffle(next);
                      showOsd(next ? 'Shuffle: On' : 'Shuffle: Off');
                    }}
                  >
                    <span>Shuffle</span>
                    <Menubar.ItemIndicator>
                      <span className="font-bold text-[#C94A00]">&#10003;</span>
                    </Menubar.ItemIndicator>
                  </Menubar.CheckboxItem>

                  <Menubar.Separator className={MENU_SEP_CLASS} />
                  <Menubar.Item
                    className={MENU_ITEM_CLASS}
                    onSelect={() => setActiveDrawer('jump-time')}
                  >
                    <span>Jump to Time...</span>
                    <span className={MENU_SHORTCUT_CLASS} style={{ fontFamily: 'var(--font-mono)' }}>
                      Ctrl+T
                    </span>
                  </Menubar.Item>
                </Menubar.Content>
              </Menubar.Portal>
            </Menubar.Menu>

            {/* Audio Menu */}
            <Menubar.Menu>
              <Menubar.Trigger className="rounded px-2 py-1 text-[#545866] outline-none transition-colors hover:bg-[#F7F7F5] hover:text-[#14151A] data-[state=open]:bg-[#14151A] data-[state=open]:text-[#FFFFFF]">
                Audio
              </Menubar.Trigger>
              <Menubar.Portal>
                <Menubar.Content className={MENU_CONTENT_CLASS} align="start" sideOffset={4}>
                  <Menubar.Item className={MENU_ITEM_CLASS} onSelect={handleToggleMute}>
                    <span>{isMuted ? 'Unmute' : 'Mute'}</span>
                    <span className={MENU_SHORTCUT_CLASS} style={{ fontFamily: 'var(--font-mono)' }}>
                      M
                    </span>
                  </Menubar.Item>
                  <Menubar.Item
                    className={MENU_ITEM_CLASS}
                    onSelect={() => handleVolumeChange(volumePercent + 10)}
                  >
                    <span>Volume +10%</span>
                    <span className={MENU_SHORTCUT_CLASS} style={{ fontFamily: 'var(--font-mono)' }}>
                      Up
                    </span>
                  </Menubar.Item>
                  <Menubar.Item
                    className={MENU_ITEM_CLASS}
                    onSelect={() => handleVolumeChange(volumePercent - 10)}
                  >
                    <span>Volume -10%</span>
                    <span className={MENU_SHORTCUT_CLASS} style={{ fontFamily: 'var(--font-mono)' }}>
                      Down
                    </span>
                  </Menubar.Item>
                  <Menubar.Item
                    className={MENU_ITEM_CLASS}
                    onSelect={() => handleVolumeChange(100)}
                  >
                    <span>Reset Volume 100%</span>
                  </Menubar.Item>
                  <Menubar.Separator className={MENU_SEP_CLASS} />
                  <Menubar.Item
                    className={MENU_ITEM_CLASS}
                    onSelect={() => {
                      ensureAudioEngine();
                      setActiveDrawer('equalizer');
                    }}
                  >
                    <span>10-Band Equalizer...</span>
                  </Menubar.Item>
                </Menubar.Content>
              </Menubar.Portal>
            </Menubar.Menu>

            {/* Video Menu */}
            <Menubar.Menu>
              <Menubar.Trigger className="rounded px-2 py-1 text-[#545866] outline-none transition-colors hover:bg-[#F7F7F5] hover:text-[#14151A] data-[state=open]:bg-[#14151A] data-[state=open]:text-[#FFFFFF]">
                Video
              </Menubar.Trigger>
              <Menubar.Portal>
                <Menubar.Content className={MENU_CONTENT_CLASS} align="start" sideOffset={4}>
                  <Menubar.Item
                    className={MENU_ITEM_CLASS}
                    onSelect={() => void handleToggleFullscreen()}
                  >
                    <span>{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</span>
                    <span className={MENU_SHORTCUT_CLASS} style={{ fontFamily: 'var(--font-mono)' }}>
                      F
                    </span>
                  </Menubar.Item>
                  <Menubar.Item
                    className={MENU_ITEM_CLASS}
                    onSelect={() => void handleTogglePip()}
                  >
                    <span>{isPipActive ? 'Exit Picture-in-Picture' : 'Picture-in-Picture'}</span>
                  </Menubar.Item>
                  <Menubar.Separator className={MENU_SEP_CLASS} />

                  {/* Aspect Ratio Submenu */}
                  <Menubar.Sub>
                    <Menubar.SubTrigger className={MENU_ITEM_CLASS}>
                      <span>Aspect Ratio</span>
                      <span className="text-[10px]">&#9656;</span>
                    </Menubar.SubTrigger>
                    <Menubar.Portal>
                      <Menubar.SubContent className={`${MENU_CONTENT_CLASS} z-[9560]`} sideOffset={4}>
                        <Menubar.RadioGroup
                          value={effects.aspectRatio}
                          onValueChange={(val) => {
                            const next = val as VlcAspectRatio;
                            handleEffectsChange({ aspectRatio: next });
                            showOsd(`Aspect: ${next}`);
                          }}
                        >
                          {ASPECT_RATIO_OPTIONS.map((opt) => (
                            <Menubar.RadioItem
                              key={opt.id}
                              value={opt.id}
                              className={MENU_ITEM_CLASS}
                            >
                              <span>{opt.label}</span>
                              <Menubar.ItemIndicator>
                                <span className="font-bold text-[#C94A00]">&#10003;</span>
                              </Menubar.ItemIndicator>
                            </Menubar.RadioItem>
                          ))}
                        </Menubar.RadioGroup>
                      </Menubar.SubContent>
                    </Menubar.Portal>
                  </Menubar.Sub>

                  {/* Zoom Submenu */}
                  <Menubar.Sub>
                    <Menubar.SubTrigger className={MENU_ITEM_CLASS}>
                      <span>Zoom</span>
                      <span className="text-[10px]">&#9656;</span>
                    </Menubar.SubTrigger>
                    <Menubar.Portal>
                      <Menubar.SubContent className={`${MENU_CONTENT_CLASS} z-[9560]`} sideOffset={4}>
                        <Menubar.RadioGroup
                          value={effects.zoom}
                          onValueChange={(val) => {
                            const next = val as VlcZoomMode;
                            handleEffectsChange({ zoom: next });
                            showOsd(`Zoom: ${next}`);
                          }}
                        >
                          {ZOOM_OPTIONS.map((opt) => (
                            <Menubar.RadioItem
                              key={opt.id}
                              value={opt.id}
                              className={MENU_ITEM_CLASS}
                            >
                              <span>{opt.label}</span>
                              <Menubar.ItemIndicator>
                                <span className="font-bold text-[#C94A00]">&#10003;</span>
                              </Menubar.ItemIndicator>
                            </Menubar.RadioItem>
                          ))}
                        </Menubar.RadioGroup>
                      </Menubar.SubContent>
                    </Menubar.Portal>
                  </Menubar.Sub>

                  <Menubar.Item className={MENU_ITEM_CLASS} onSelect={handleRotate90}>
                    <span>Rotate 90 deg</span>
                  </Menubar.Item>
                  <Menubar.Item
                    className={MENU_ITEM_CLASS}
                    onSelect={() => setActiveDrawer('effects')}
                  >
                    <span>Video Adjustments...</span>
                    <span className={MENU_SHORTCUT_CLASS} style={{ fontFamily: 'var(--font-mono)' }}>
                      Ctrl+E
                    </span>
                  </Menubar.Item>
                  <Menubar.Item className={MENU_ITEM_CLASS} onSelect={handleTakeSnapshot}>
                    <span>Take Snapshot</span>
                    <span className={MENU_SHORTCUT_CLASS} style={{ fontFamily: 'var(--font-mono)' }}>
                      Shift+S
                    </span>
                  </Menubar.Item>
                </Menubar.Content>
              </Menubar.Portal>
            </Menubar.Menu>

            {/* Subtitle Menu */}
            <Menubar.Menu>
              <Menubar.Trigger className="rounded px-2 py-1 text-[#545866] outline-none transition-colors hover:bg-[#F7F7F5] hover:text-[#14151A] data-[state=open]:bg-[#14151A] data-[state=open]:text-[#FFFFFF]">
                Subtitle
              </Menubar.Trigger>
              <Menubar.Portal>
                <Menubar.Content className={MENU_CONTENT_CLASS} align="start" sideOffset={4}>
                  <Menubar.Item
                    className={MENU_ITEM_CLASS}
                    onSelect={() => subtitleInputRef.current?.click()}
                  >
                    <span>Load .srt / .vtt...</span>
                  </Menubar.Item>
                  <Menubar.Item
                    className={MENU_ITEM_CLASS}
                    disabled={!subtitle.name}
                    onSelect={() => {
                      const next = !subtitle.enabled;
                      handleSubtitleChange({ enabled: next });
                      showOsd(next ? 'Subtitles: On' : 'Subtitles: Off');
                    }}
                  >
                    <span>{subtitle.enabled ? 'Disable Subtitle' : 'Enable Subtitle'}</span>
                  </Menubar.Item>
                  <Menubar.Item
                    className={MENU_ITEM_CLASS}
                    onSelect={() => handleAdjustSubtitleDelay(0.1)}
                  >
                    <span>Delay +0.1s</span>
                    <span className={MENU_SHORTCUT_CLASS} style={{ fontFamily: 'var(--font-mono)' }}>
                      H
                    </span>
                  </Menubar.Item>
                  <Menubar.Item
                    className={MENU_ITEM_CLASS}
                    onSelect={() => handleAdjustSubtitleDelay(-0.1)}
                  >
                    <span>Delay -0.1s</span>
                    <span className={MENU_SHORTCUT_CLASS} style={{ fontFamily: 'var(--font-mono)' }}>
                      G
                    </span>
                  </Menubar.Item>
                  <Menubar.Separator className={MENU_SEP_CLASS} />
                  <Menubar.Item
                    className={MENU_ITEM_CLASS}
                    onSelect={() => setActiveDrawer('subtitle')}
                  >
                    <span>Subtitle Settings...</span>
                  </Menubar.Item>
                </Menubar.Content>
              </Menubar.Portal>
            </Menubar.Menu>

            {/* Tools Menu */}
            <Menubar.Menu>
              <Menubar.Trigger className="rounded px-2 py-1 text-[#545866] outline-none transition-colors hover:bg-[#F7F7F5] hover:text-[#14151A] data-[state=open]:bg-[#14151A] data-[state=open]:text-[#FFFFFF]">
                Tools
              </Menubar.Trigger>
              <Menubar.Portal>
                <Menubar.Content className={MENU_CONTENT_CLASS} align="start" sideOffset={4}>
                  <Menubar.Item
                    className={MENU_ITEM_CLASS}
                    onSelect={() => setActiveDrawer('media-info')}
                  >
                    <span>Media Information</span>
                    <span className={MENU_SHORTCUT_CLASS} style={{ fontFamily: 'var(--font-mono)' }}>
                      Ctrl+J
                    </span>
                  </Menubar.Item>
                  <Menubar.Separator className={MENU_SEP_CLASS} />
                  <Menubar.Item
                    className={MENU_ITEM_CLASS}
                    disabled={!hasUploadedVideos}
                    onSelect={() => void handleClearUploadedVideos()}
                  >
                    <span>Clear Uploaded Videos</span>
                  </Menubar.Item>
                </Menubar.Content>
              </Menubar.Portal>
            </Menubar.Menu>

            {/* View Menu */}
            <Menubar.Menu>
              <Menubar.Trigger className="rounded px-2 py-1 text-[#545866] outline-none transition-colors hover:bg-[#F7F7F5] hover:text-[#14151A] data-[state=open]:bg-[#14151A] data-[state=open]:text-[#FFFFFF]">
                View
              </Menubar.Trigger>
              <Menubar.Portal>
                <Menubar.Content className={MENU_CONTENT_CLASS} align="start" sideOffset={4}>
                  <Menubar.CheckboxItem
                    className={MENU_ITEM_CLASS}
                    checked={showGallery}
                    onCheckedChange={(checked) => {
                      const next = Boolean(checked);
                      setShowGallery(next);
                      showOsd(next ? 'Gallery Split View' : 'Theater Mode');
                    }}
                  >
                    <span>Pinterest Gallery Rail</span>
                    <Menubar.ItemIndicator>
                      <span className="font-bold text-[#C94A00]">&#10003;</span>
                    </Menubar.ItemIndicator>
                  </Menubar.CheckboxItem>
                  <Menubar.Separator className={MENU_SEP_CLASS} />
                  <Menubar.Item
                    className={MENU_ITEM_CLASS}
                    onSelect={() => {
                      ensureAudioEngine();
                      setActiveDrawer('equalizer');
                    }}
                  >
                    <span>10-Band Equalizer</span>
                  </Menubar.Item>
                  <Menubar.Item
                    className={MENU_ITEM_CLASS}
                    onSelect={() => setActiveDrawer('effects')}
                  >
                    <span>Video Adjustments</span>
                  </Menubar.Item>
                  <Menubar.Item
                    className={MENU_ITEM_CLASS}
                    onSelect={() => setActiveDrawer('media-info')}
                  >
                    <span>Media Information</span>
                  </Menubar.Item>
                </Menubar.Content>
              </Menubar.Portal>
            </Menubar.Menu>
          </Menubar.Root>
        </div>

        {/* Right Side Menu Strip Actions */}
        <div className="flex shrink-0 items-center gap-1.5">
          {activeVideo && (
            <span
              className="hidden text-[11px] tabular-nums @[900px]/vlc:inline"
              style={{ color: T.muted, fontFamily: 'var(--font-mono)' }}
            >
              {activeVideo.isFeatured ? 'Featured, ' : ''}
              {formatBytes(activeVideo.sizeBytes)}
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              setShowGallery((prev) => {
                const next = !prev;
                showOsd(next ? 'Gallery View' : 'Theater Mode');
                return next;
              });
            }}
            aria-pressed={!showGallery}
            aria-label={showGallery ? 'Switch to Theater Mode' : 'Show Pinterest Gallery Rail'}
            className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors"
            style={{
              backgroundColor: showGallery ? T.surface : T.ink,
              color: showGallery ? T.ink : '#FFFFFF',
              borderColor: showGallery ? T.hairline : T.ink,
            }}
          >
            {showGallery ? 'Theater' : 'Gallery'}
          </button>
          <button
            type="button"
            onClick={() => multiFileInputRef.current?.click()}
            disabled={uploading}
            aria-label="Upload Video"
            className="rounded-full px-2.5 py-0.5 text-[11px] font-bold transition-colors"
            style={{
              backgroundColor: T.orange,
              color: '#FFFFFF',
            }}
          >
            {uploading ? 'Adding...' : '+ Upload'}
          </button>
        </div>
      </header>

      {/* Main Pure Modern Split Studio Workspace */}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div className="flex h-full w-full flex-col overflow-y-auto @[780px]/vlc:flex-row @[780px]/vlc:overflow-hidden">
          {/* Left Cinema Stage + Hairline Transport Bar (~65% when Gallery open; 100% in Theater Mode) */}
          <section
            aria-label="Video Cinema Stage"
            className={`flex min-w-0 flex-none flex-col justify-between gap-2.5 p-3 @[640px]/vlc:gap-3 @[640px]/vlc:p-4 @[780px]/vlc:min-h-0 @[780px]/vlc:flex-1 @[780px]/vlc:overflow-hidden @[780px]/vlc:p-5 ${
              showGallery ? '@[780px]/vlc:border-r @[780px]/vlc:border-[#E6E7EB]' : ''
            }`}
            style={{
              backgroundColor: T.surface,
            }}
          >
          {/* Stage Title & Status Row */}
          <div className="flex shrink-0 items-baseline justify-between gap-3">
            <div className="min-w-0">
              <h2
                className="truncate py-0.5 text-[16px] leading-snug font-bold tracking-tight @[640px]/vlc:text-[19px]"
                style={{ fontFamily: 'var(--font-display)', color: T.ink }}
              >
                {activeVideo
                  ? `${activeVideo.collection === 'K-ON!' ? 'K-ON! - ' : ''}${activeVideo.title}`
                  : 'No Video Selected'}
              </h2>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {isAbActive && (
                <span
                  className="rounded px-1.5 py-0.5 text-[10px] font-bold tabular-nums"
                  style={{
                    backgroundColor: T.orange,
                    color: '#FFFFFF',
                    fontFamily: 'var(--font-mono)',
                  }}
                >
                  {loopB !== null ? 'A-B LOOP' : 'A SET'}
                </span>
              )}
              <span
                className="text-[11px] font-bold tracking-wide"
                style={{
                  color: isPlaying ? T.orangeText : T.muted,
                  fontFamily: 'var(--font-mono)',
                }}
              >
                {statusText}
              </span>
            </div>
          </div>

          {/* 16:9 Cinema Frame with Right-Click Context Menu */}
          <ContextMenu.Root>
            <ContextMenu.Trigger asChild>
              <div
                ref={stageWrapperRef}
                onDragEnter={handleStageDragEnter}
                onDragOver={handleStageDragOver}
                onDragLeave={handleStageDragLeave}
                onDrop={handleStageDrop}
                onClick={handleTogglePlay}
                onDoubleClick={() => void handleToggleFullscreen()}
                className="relative flex aspect-video max-h-[215px] w-full shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#0F1014] @[500px]/vlc:max-h-[185px] @[640px]/vlc:max-h-[245px] @[780px]/vlc:min-h-0 @[780px]/vlc:max-h-none @[780px]/vlc:flex-1 @[780px]/vlc:aspect-auto"
              >
                {activeVideo && !videoError && (
                  <video
                    key={activeVideo.id}
                    ref={videoRef}
                    src={activeVideo.src}
                    poster={activeVideo.posterUrl}
                    preload="metadata"
                    playsInline
                    className={`${videoAspectClass} transition-transform duration-150`}
                    style={{
                      filter: videoFilterCss,
                      transform: videoTransformCss,
                    }}
                    onLoadedMetadata={handleLoadedMetadata}
                    onTimeUpdate={handleTimeUpdate}
                    onProgress={handleProgress}
                    onPlay={() => {
                      setIsPlaying(true);
                      setIsBuffering(false);
                    }}
                    onPause={() => setIsPlaying(false)}
                    onWaiting={() => setIsBuffering(true)}
                    onCanPlay={() => setIsBuffering(false)}
                    onEnded={handleEnded}
                    onError={() => {
                      setIsPlaying(false);
                      setIsBuffering(false);
                      setVideoError('Unable to decode or load this media file.');
                    }}
                  />
                )}

                {/* Crisp Center Play Cue when Paused (non-intrusive solid ink disc) */}
                {!isPlaying && !videoError && !isBuffering && activeVideo && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div
                      className="flex h-12 w-12 items-center justify-center rounded-full border border-[#FFFFFF]/20 text-white shadow-md"
                      style={{ backgroundColor: 'rgba(20, 21, 26, 0.86)' }}
                    >
                      <svg className="ml-0.5 h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                        <path d="M6 4.5L16 10L6 15.5V4.5Z" />
                      </svg>
                    </div>
                  </div>
                )}

                {/* Buffering / Loading Indicator */}
                {isBuffering && !videoError && (
                  <div
                    className="pointer-events-none absolute top-3 left-3 rounded px-2.5 py-1 text-[11px] font-semibold text-white"
                    style={{ backgroundColor: T.ink, fontFamily: 'var(--font-mono)' }}
                  >
                    Loading stream...
                  </div>
                )}

                {/* Error State Card (R-27) */}
                {videoError && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="z-10 flex max-w-xs flex-col items-center gap-2.5 rounded-lg border border-[#2C2E38] bg-[#14151A] p-4 text-center text-white"
                  >
                    <p
                      className="text-[13px] font-bold"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      Playback Error
                    </p>
                    <p className="text-[12px] text-[#C5C8D4]">{videoError}</p>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setVideoError(null);
                          if (videoRef.current) {
                            videoRef.current.load();
                          }
                        }}
                        className="rounded-full bg-[#FFFFFF] px-3 py-1 text-[11px] font-bold text-[#14151A]"
                      >
                        Retry
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStepPlaylist(1)}
                        className="rounded-full border border-[#545866] px-3 py-1 text-[11px] font-semibold text-white"
                      >
                        Next Video
                      </button>
                    </div>
                  </div>
                )}

                {/* Custom Crisp Subtitle Overlay */}
                {activeSubtitleText && (
                  <div className="pointer-events-none absolute right-4 bottom-4 left-4 flex justify-center">
                    <div
                      className={`max-w-[90%] rounded px-3 py-1.5 text-center font-semibold whitespace-pre-line text-white ${subtitleFontClass}`}
                      style={{ backgroundColor: 'rgba(15, 16, 20, 0.88)' }}
                    >
                      {activeSubtitleText}
                    </div>
                  </div>
                )}

                {/* Crisp Solid VLC OSD Badge (Top-Right, 0 blur, auto-fade) */}
                <AnimatePresence>
                  {osdMessage && (
                    <motion.div
                      key={osdMessage}
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.14 }}
                      className="pointer-events-none absolute top-3 right-3 z-20 rounded px-2.5 py-1 text-[11px] font-semibold tracking-tight text-white shadow-sm"
                      style={{ backgroundColor: T.ink, fontFamily: 'var(--font-mono)' }}
                    >
                      {osdMessage}
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Stage Drag-and-Drop Overlay */}
                {isDraggingOverStage && (
                  <div
                    className="pointer-events-none absolute inset-2 z-30 flex flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed text-center text-white"
                    style={{
                      borderColor: T.orangeBright,
                      backgroundColor: 'rgba(20, 21, 26, 0.9)',
                    }}
                  >
                    <span
                      className="text-[14px] font-bold"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      Drop Video or Subtitle File
                    </span>
                    <span
                      className="text-[11px] text-[#D8DCE3]"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      MP4 / WebM / MOV / SRT / VTT
                    </span>
                  </div>
                )}
              </div>
            </ContextMenu.Trigger>

            {/* Right-Click Stage Context Menu */}
            <ContextMenu.Portal>
              <ContextMenu.Content className={MENU_CONTENT_CLASS}>
                <ContextMenu.Item className={MENU_ITEM_CLASS} onSelect={handleTogglePlay}>
                  <span>{isPlaying ? 'Pause' : 'Play'}</span>
                  <span className={MENU_SHORTCUT_CLASS} style={{ fontFamily: 'var(--font-mono)' }}>
                    Space
                  </span>
                </ContextMenu.Item>
                <ContextMenu.Item className={MENU_ITEM_CLASS} onSelect={handleStop}>
                  <span>Stop</span>
                </ContextMenu.Item>
                <ContextMenu.Item className={MENU_ITEM_CLASS} onSelect={handleFrameStep}>
                  <span>Frame Step (+1f)</span>
                  <span className={MENU_SHORTCUT_CLASS} style={{ fontFamily: 'var(--font-mono)' }}>
                    E
                  </span>
                </ContextMenu.Item>
                <ContextMenu.Item className={MENU_ITEM_CLASS} onSelect={handleCycleAbLoop}>
                  <span>
                    {loopA === null
                      ? 'Set A-B Loop Point A'
                      : loopB === null
                        ? 'Set A-B Loop Point B'
                        : 'Clear A-B Loop'}
                  </span>
                </ContextMenu.Item>
                <ContextMenu.Separator className={MENU_SEP_CLASS} />
                <ContextMenu.Item className={MENU_ITEM_CLASS} onSelect={handleTakeSnapshot}>
                  <span>Take Snapshot PNG</span>
                  <span className={MENU_SHORTCUT_CLASS} style={{ fontFamily: 'var(--font-mono)' }}>
                    Shift+S
                  </span>
                </ContextMenu.Item>
                <ContextMenu.Item
                  className={MENU_ITEM_CLASS}
                  onSelect={() => {
                    ensureAudioEngine();
                    setActiveDrawer('equalizer');
                  }}
                >
                  <span>10-Band Equalizer</span>
                </ContextMenu.Item>
                <ContextMenu.Item
                  className={MENU_ITEM_CLASS}
                  onSelect={() => setActiveDrawer('effects')}
                >
                  <span>Video Effects</span>
                  <span className={MENU_SHORTCUT_CLASS} style={{ fontFamily: 'var(--font-mono)' }}>
                    Ctrl+E
                  </span>
                </ContextMenu.Item>
                <ContextMenu.Item
                  className={MENU_ITEM_CLASS}
                  onSelect={() => setActiveDrawer('subtitle')}
                >
                  <span>Subtitle</span>
                </ContextMenu.Item>
                <ContextMenu.Item
                  className={MENU_ITEM_CLASS}
                  onSelect={() => setActiveDrawer('media-info')}
                >
                  <span>Media Information</span>
                  <span className={MENU_SHORTCUT_CLASS} style={{ fontFamily: 'var(--font-mono)' }}>
                    Ctrl+J
                  </span>
                </ContextMenu.Item>
                <ContextMenu.Separator className={MENU_SEP_CLASS} />
                <ContextMenu.Item
                  className={MENU_ITEM_CLASS}
                  onSelect={() => setShowGallery((prev) => !prev)}
                >
                  <span>{showGallery ? 'Enter Theater Mode' : 'Show Gallery Rail'}</span>
                </ContextMenu.Item>
                <ContextMenu.Item
                  className={MENU_ITEM_CLASS}
                  onSelect={() => void handleToggleFullscreen()}
                >
                  <span>{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</span>
                  <span className={MENU_SHORTCUT_CLASS} style={{ fontFamily: 'var(--font-mono)' }}>
                    F
                  </span>
                </ContextMenu.Item>
              </ContextMenu.Content>
            </ContextMenu.Portal>
          </ContextMenu.Root>

          {/* Razor-Clean Hairline Bottom Transport Bar */}
          <div
            className="flex shrink-0 flex-col gap-2.5 border-t pt-3"
            style={{ borderColor: T.hairline }}
          >
            {/* Precision Scrubber + Hover Frame Preview */}
            <div className="relative">
              {/* Hover Frame Preview Popover */}
              {hoverPreview.visible && duration > 0 && (
                <div
                  className="pointer-events-none absolute bottom-6 z-20 flex flex-col items-center gap-1 rounded-md border border-[#2C2E38] bg-[#14151A] p-1 shadow-md"
                  style={{
                    left: `${clamp(hoverPreview.percent, 10, 90)}%`,
                    transform: 'translateX(-50%)',
                  }}
                >
                  <canvas
                    ref={previewCanvasRef}
                    width={128}
                    height={72}
                    className={`block h-[72px] w-[128px] rounded-sm bg-[#0F1014] ${
                      previewFrameReady ? 'opacity-100' : 'opacity-60'
                    }`}
                  />
                  <span
                    className="text-[10px] font-semibold text-white tabular-nums"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {formatTimecode(hoverPreview.timeSec)}
                  </span>
                </div>
              )}

              <div
                ref={scrubberRef}
                role="slider"
                tabIndex={0}
                aria-label="Seek timeline"
                aria-valuemin={0}
                aria-valuemax={Math.round(duration)}
                aria-valuenow={Math.round(currentTime)}
                aria-valuetext={`${formatTimecode(currentTime)} of ${formatTimecode(duration)}`}
                onPointerDown={handleScrubberPointerDown}
                onPointerMove={handleScrubberPointerMove}
                onPointerUp={handleScrubberPointerUp}
                onPointerLeave={handleScrubberPointerLeave}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowRight') {
                    e.preventDefault();
                    handleSeekDelta(5);
                  } else if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    handleSeekDelta(-5);
                  }
                }}
                className="group relative flex h-5 w-full cursor-pointer items-center touch-none"
              >
                {/* Base track */}
                <div
                  className="relative h-1.5 w-full overflow-hidden rounded-full transition-all group-hover:h-2"
                  style={{ backgroundColor: T.hairline }}
                >
                  {/* Buffered progress */}
                  <div
                    className="absolute inset-y-0 left-0 rounded-full"
                    style={{
                      width: `${bufferedPercent}%`,
                      backgroundColor: '#D8DCE3',
                    }}
                  />
                  {/* A-B Loop highlight range */}
                  {loopAPercent !== null && loopBPercent !== null && (
                    <div
                      className="absolute inset-y-0"
                      style={{
                        left: `${Math.min(loopAPercent, loopBPercent)}%`,
                        width: `${Math.abs(loopBPercent - loopAPercent)}%`,
                        backgroundColor: 'rgba(255, 122, 26, 0.35)',
                      }}
                    />
                  )}
                  {/* Played progress */}
                  <div
                    className="absolute inset-y-0 left-0 rounded-full"
                    style={{
                      width: `${progressPercent}%`,
                      backgroundColor: isAbActive ? T.orange : T.ink,
                    }}
                  />
                </div>

                {/* A-B Loop Markers */}
                {loopAPercent !== null && (
                  <span
                    className="pointer-events-none absolute -top-1.5 -translate-x-1/2 rounded-sm px-1 text-[9px] font-bold text-white"
                    style={{
                      left: `${loopAPercent}%`,
                      backgroundColor: T.ink,
                      fontFamily: 'var(--font-mono)',
                    }}
                  >
                    A
                  </span>
                )}
                {loopBPercent !== null && (
                  <span
                    className="pointer-events-none absolute -top-1.5 -translate-x-1/2 rounded-sm px-1 text-[9px] font-bold text-white"
                    style={{
                      left: `${loopBPercent}%`,
                      backgroundColor: T.orange,
                      fontFamily: 'var(--font-mono)',
                    }}
                  >
                    B
                  </span>
                )}

                {/* Playhead thumb */}
                <div
                  className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 rounded-full border-2 border-[#FFFFFF] shadow-sm transition-transform group-hover:scale-110"
                  style={{
                    left: `${progressPercent}%`,
                    backgroundColor: isAbActive ? T.orange : T.ink,
                  }}
                />
              </div>
            </div>

            {/* Essential Controls Row (Responsive wrap on narrow container) */}
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 text-[12px]">
              {/* Left: Primary Transport + Timecode */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleStepPlaylist(-1)}
                  aria-label="Previous video"
                  title="Previous video"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[#545866] transition-colors hover:bg-[#F7F7F5] hover:text-[#14151A]"
                >
                  <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                    <rect x="2.5" y="3" width="1.8" height="10" rx="0.4" />
                    <path d="M13 3.2L5.5 8L13 12.8V3.2Z" />
                  </svg>
                </button>

                <button
                  type="button"
                  onClick={handleTogglePlay}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
                  className="flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-bold text-white transition-opacity hover:opacity-90"
                  style={{ backgroundColor: T.ink }}
                >
                  {isPlaying ? (
                    <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                      <rect x="3.5" y="3" width="3" height="10" rx="0.6" />
                      <rect x="9.5" y="3" width="3" height="10" rx="0.6" />
                    </svg>
                  ) : (
                    <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                      <path d="M4.2 3L13.2 8L4.2 13V3Z" />
                    </svg>
                  )}
                  <span className="hidden @[600px]/vlc:inline">
                    {isPlaying ? 'Pause' : 'Play'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleStepPlaylist(1)}
                  aria-label="Next video"
                  title="Next video"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[#545866] transition-colors hover:bg-[#F7F7F5] hover:text-[#14151A]"
                >
                  <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                    <path d="M3 3.2L10.5 8L3 12.8V3.2Z" />
                    <rect x="11.7" y="3" width="1.8" height="10" rx="0.4" />
                  </svg>
                </button>

                <button
                  type="button"
                  onClick={handleStop}
                  aria-label="Stop"
                  title="Stop"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[#545866] transition-colors hover:bg-[#F7F7F5] hover:text-[#14151A]"
                >
                  <svg className="h-3 w-3" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
                    <rect x="2" y="2" width="8" height="8" rx="1" />
                  </svg>
                </button>

                <span
                  className="ml-1 text-[11px] tabular-nums"
                  style={{ color: T.muted, fontFamily: 'var(--font-mono)' }}
                >
                  {formatTimecode(currentTime)} / {formatTimecode(duration)}
                </span>
              </div>

              {/* Center: Precision VLC Controls + 0-200% Overdrive Volume */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleFrameStep}
                  aria-label="Frame step forward"
                  title="Frame Step +1f (E)"
                  className="rounded border px-1.5 py-0.5 text-[11px] font-semibold transition-colors hover:bg-[#F7F7F5]"
                  style={{
                    borderColor: T.hairline,
                    color: T.muted,
                    fontFamily: 'var(--font-mono)',
                  }}
                >
                  +1f
                </button>

                <button
                  type="button"
                  onClick={handleCycleAbLoop}
                  aria-pressed={isAbActive}
                  aria-label="Toggle A-B loop"
                  title="A-B Loop (Set A -> Set B -> Clear)"
                  className="rounded border px-1.5 py-0.5 text-[11px] font-bold transition-colors"
                  style={{
                    borderColor: isAbActive ? T.orange : T.hairline,
                    backgroundColor: isAbActive ? T.orange : T.surface,
                    color: isAbActive ? '#FFFFFF' : T.muted,
                    fontFamily: 'var(--font-mono)',
                  }}
                >
                  A-B
                </button>

                <button
                  type="button"
                  onClick={handleCycleSpeed}
                  aria-label={`Playback speed ${playbackRate}x`}
                  title="Cycle playback speed ([ / ])"
                  className="rounded border px-1.5 py-0.5 text-[11px] font-bold tabular-nums transition-colors hover:bg-[#F7F7F5]"
                  style={{
                    borderColor: playbackRate !== 1 ? T.orange : T.hairline,
                    color: playbackRate !== 1 ? T.orangeText : T.muted,
                    fontFamily: 'var(--font-mono)',
                  }}
                >
                  {playbackRate.toFixed(2).replace(/\.00$/, '.0').replace(/(\.\d)0$/, '$1')}x
                </button>

                {/* 0% to 200% VLC Overdrive Volume Slider */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    aria-label={effectiveMuted ? 'Unmute audio' : 'Mute audio'}
                    title={effectiveMuted ? 'Unmute (M)' : 'Mute (M)'}
                    className="flex h-6 w-6 items-center justify-center rounded text-[#545866] hover:bg-[#F7F7F5] hover:text-[#14151A]"
                  >
                    {effectiveMuted || volumePercent === 0 ? (
                      <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                        <path d="M2.5 6H5.5L9 3V13L5.5 10H2.5V6Z" fill="currentColor" stroke="none" />
                        <path d="M11 6L14 10M14 6L11 10" strokeLinecap="round" />
                      </svg>
                    ) : (
                      <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                        <path d="M2.5 6H5.5L9 3V13L5.5 10H2.5V6Z" fill="currentColor" stroke="none" />
                        <path d="M11 5.5C12.2 6.8 12.2 9.2 11 10.5" strokeLinecap="round" />
                        {volumePercent > 100 && (
                          <path
                            d="M13 4C14.7 6 14.7 10 13 12"
                            stroke={T.orange}
                            strokeLinecap="round"
                          />
                        )}
                      </svg>
                    )}
                  </button>

                  <div className="relative flex w-20 items-center @[680px]/vlc:w-24">
                    {/* Visual dual-tone track (0-100% ink, 101-200% VLC orange) */}
                    <div
                      className="pointer-events-none relative h-1.5 w-full overflow-hidden rounded-full"
                      style={{ backgroundColor: T.hairline }}
                    >
                      <div
                        className="absolute inset-y-0 left-0"
                        style={{
                          width: `${effectiveMuted ? 0 : Math.min(volumePercent, 100) / 2}%`,
                          backgroundColor: T.ink,
                        }}
                      />
                      {!effectiveMuted && volumePercent > 100 && (
                        <div
                          className="absolute inset-y-0"
                          style={{
                            left: '50%',
                            width: `${(volumePercent - 100) / 2}%`,
                            backgroundColor: T.orange,
                          }}
                        />
                      )}
                      {/* 100% unity notch */}
                      <div
                        className="absolute inset-y-0 left-1/2 w-[1px]"
                        style={{ backgroundColor: '#FFFFFF' }}
                      />
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={200}
                      step={5}
                      value={effectiveMuted ? 0 : volumePercent}
                      onChange={(e) => handleVolumeChange(Number(e.target.value))}
                      aria-label="Volume 0 to 200 percent"
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    />
                  </div>

                  <span
                    className="w-10 text-right text-[11px] font-bold tabular-nums"
                    style={{
                      color: isOverdrive ? T.orangeText : T.muted,
                      fontFamily: 'var(--font-mono)',
                    }}
                  >
                    {effectiveMuted ? 'MUTE' : `${volumePercent}%`}
                  </span>
                </div>
              </div>

              {/* Right: Quiet Utility Buttons */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    ensureAudioEngine();
                    setActiveDrawer((prev) =>
                      prev === 'equalizer'
                        ? 'effects'
                        : prev === 'effects'
                          ? null
                          : 'equalizer',
                    );
                  }}
                  aria-pressed={activeDrawer === 'equalizer' || activeDrawer === 'effects'}
                  title="Equalizer & Video Effects (Ctrl+E)"
                  className="rounded px-2 py-1 text-[11px] font-semibold transition-colors"
                  style={{
                    backgroundColor:
                      activeDrawer === 'equalizer' || activeDrawer === 'effects'
                        ? T.ink
                        : 'transparent',
                    color:
                      activeDrawer === 'equalizer' || activeDrawer === 'effects'
                        ? '#FFFFFF'
                        : eqEnabled
                          ? T.orangeText
                          : T.muted,
                  }}
                >
                  EQ/FX
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setActiveDrawer((prev) => (prev === 'subtitle' ? null : 'subtitle'))
                  }
                  aria-pressed={activeDrawer === 'subtitle'}
                  title="Subtitles (G/H delay)"
                  className="rounded px-2 py-1 text-[11px] font-semibold transition-colors"
                  style={{
                    backgroundColor: activeDrawer === 'subtitle' ? T.ink : 'transparent',
                    color:
                      activeDrawer === 'subtitle'
                        ? '#FFFFFF'
                        : subtitle.enabled
                          ? T.orangeText
                          : T.muted,
                  }}
                >
                  Sub
                </button>

                <button
                  type="button"
                  onClick={handleTakeSnapshot}
                  aria-label="Take snapshot PNG"
                  title="Take Snapshot PNG (Shift+S)"
                  className="rounded px-2 py-1 text-[11px] font-semibold text-[#545866] transition-colors hover:bg-[#F7F7F5] hover:text-[#14151A]"
                >
                  Snap
                </button>

                <button
                  type="button"
                  onClick={() => void handleTogglePip()}
                  aria-pressed={isPipActive}
                  aria-label="Picture in Picture"
                  title="Picture-in-Picture"
                  className="rounded px-2 py-1 text-[11px] font-semibold transition-colors hover:bg-[#F7F7F5]"
                  style={{ color: isPipActive ? T.orangeText : T.muted }}
                >
                  PiP
                </button>

                <button
                  type="button"
                  onClick={() => void handleToggleFullscreen()}
                  aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                  title="Fullscreen (F)"
                  className="flex h-7 w-7 items-center justify-center rounded text-[#545866] transition-colors hover:bg-[#F7F7F5] hover:text-[#14151A]"
                >
                  <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                    <path d="M2.5 6V2.5H6M10 2.5H13.5V6M13.5 10V13.5H10M6 13.5H2.5V10" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Right Pinterest-Style Aesthetic Masonry Rail (~35% on wide, stacks below on narrow) */}
        {showGallery && (
          <aside
            aria-label="Video Library Rail"
            className="w-full shrink-0 border-t @[780px]/vlc:h-full @[780px]/vlc:w-[310px] @[780px]/vlc:border-t-0 @[960px]/vlc:w-[348px]"
            style={{ backgroundColor: T.rail, borderColor: T.hairline }}
          >
            <VlcLibraryRail
              videos={videos}
              activeVideoId={activeVideo?.id ?? ''}
              isPlaying={isPlaying}
              favoriteIds={favoriteIds}
              filter={filter}
              searchQuery={searchQuery}
              uploading={uploading}
              onFilterChange={setFilter}
              onSearchChange={setSearchQuery}
              onSelectVideo={(vid) => selectVideo(vid, true)}
              onToggleFavorite={handleToggleFavorite}
              onUploadFiles={handleUploadFiles}
              onDeleteUpload={(id) => void handleDeleteUpload(id)}
              onCloseRail={() => setShowGallery(false)}
            />
          </aside>
        )}
        </div>

        {/* On-Demand Slide-Over Pro Drawers (Equalizer, Effects, Subtitle, Media Info, Jump Time) */}
        <VlcDrawers
          activeDrawer={activeDrawer}
          onClose={() => setActiveDrawer(null)}
          eqEnabled={eqEnabled}
          eqPreset={eqPreset}
          eqPreamp={eqPreamp}
          eqBands={eqBands}
          onEqChange={handleEqChange}
          getAudioLevel={getAudioLevel}
          effects={effects}
          onEffectsChange={handleEffectsChange}
          onResetEffects={handleResetEffects}
          subtitle={subtitle}
          onLoadSubtitleFile={(file) => void handleLoadSubtitleFile(file)}
          onSubtitleChange={handleSubtitleChange}
          onClearSubtitle={handleClearSubtitle}
          currentVideo={activeVideo}
          liveMeta={liveMeta}
          currentTime={currentTime}
          onJumpToTime={(sec) => {
            handleSeekTo(sec, true);
            setActiveDrawer(null);
          }}
        />
      </div>
    </div>
  );
}
