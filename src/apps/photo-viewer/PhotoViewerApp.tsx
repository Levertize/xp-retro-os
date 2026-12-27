import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AppComponentProps } from '@/apps/registryComponents';
import { AppMenuBar, type MenuConfig } from '@/components/window/AppMenuBar';
import { XpIcon } from '@/components/icons/XpIcons';
import { retroAudio } from '@/core/audio/retroAudio';
import { useSystemStore } from '@/stores/useSystemStore';
import {
  joinVfsPath,
  normalizeVfsPath,
  useVfsStore,
  VFS_PICTURES_PATH,
} from '@/stores/useVfsStore';
import { useWindowStore } from '@/stores/useWindowStore';
import type { VfsNode } from '@/types/os';

interface PhotoItem {
  id: string;
  name: string;
  src: string;
  sourceLabel: string;
  vfsPath?: string;
  isPixelArt?: boolean;
}

type FilterPresetId = 'original' | 'grayscale' | 'sepia' | 'vivid' | 'crt-warm' | 'invert';
type StageBgMode = 'xp-light' | 'checker' | 'dark';

const IMAGE_EXT_REGEX = /\.(png|jpe?g|bmp|gif|webp|avif|svg|ico)$/i;

const FILTER_PRESETS: ReadonlyArray<{
  id: FilterPresetId;
  label: string;
  brightness: number;
  contrast: number;
  saturate: number;
  extraCss: string;
}> = [
  { id: 'original', label: 'Original', brightness: 100, contrast: 100, saturate: 100, extraCss: '' },
  { id: 'grayscale', label: 'Grayscale', brightness: 100, contrast: 108, saturate: 0, extraCss: '' },
  { id: 'sepia', label: 'Sepia 2004', brightness: 102, contrast: 98, saturate: 95, extraCss: 'sepia(78%)' },
  { id: 'vivid', label: 'Vivid', brightness: 105, contrast: 114, saturate: 145, extraCss: '' },
  { id: 'crt-warm', label: 'Warm CRT', brightness: 103, contrast: 108, saturate: 118, extraCss: 'sepia(24%) hue-rotate(-6deg)' },
  { id: 'invert', label: 'Invert', brightness: 100, contrast: 100, saturate: 100, extraCss: 'invert(100%)' },
];

function isImageVfsNode(node: VfsNode): boolean {
  if (node.type !== 'file') return false;
  if (node.mimeType?.startsWith('image/')) return true;
  if (IMAGE_EXT_REGEX.test(node.name)) return true;
  return Boolean(node.content?.startsWith('data:image/'));
}

function buildBuiltinGallery(): PhotoItem[] {
  const base = import.meta.env.BASE_URL;
  return [
    {
      id: 'builtin-og-preview',
      name: 'Windows_XP_Desktop_Capture.png',
      src: `${base}og-preview.png`,
      sourceLabel: 'Built-in Gallery',
    },
    {
      id: 'builtin-kon-yui',
      name: 'K-ON_Yui_Hirasawa.png',
      src: `${base}sprites/kon/yui-1.png`,
      sourceLabel: 'K-ON! Pixel Art',
      isPixelArt: true,
    },
    {
      id: 'builtin-kon-mio',
      name: 'K-ON_Mio_Akiyama.png',
      src: `${base}sprites/kon/mio-1.png`,
      sourceLabel: 'K-ON! Pixel Art',
      isPixelArt: true,
    },
    {
      id: 'builtin-kon-ritsu',
      name: 'K-ON_Ritsu_Tainaka.png',
      src: `${base}sprites/kon/ritsu-1.png`,
      sourceLabel: 'K-ON! Pixel Art',
      isPixelArt: true,
    },
    {
      id: 'builtin-kon-mugi',
      name: 'K-ON_Tsumugi_Kotobuki.png',
      src: `${base}sprites/kon/mugi-1.png`,
      sourceLabel: 'K-ON! Pixel Art',
      isPixelArt: true,
    },
    {
      id: 'builtin-kon-azusa',
      name: 'K-ON_Azusa_Nakano.png',
      src: `${base}sprites/kon/azusa-1.png`,
      sourceLabel: 'K-ON! Pixel Art',
      isPixelArt: true,
    },
  ];
}

export function PhotoViewerApp({ window: win }: AppComponentProps): React.ReactElement {
  const nodes = useVfsStore((s) => s.nodes);
  const createFile = useVfsStore((s) => s.createFile);
  const setRawWallpaperFile = useSystemStore((s) => s.setRawWallpaperFile);
  const openApp = useWindowStore((s) => s.openApp);
  const closeWindow = useWindowStore((s) => s.closeWindow);
  const updateWindowTitle = useWindowStore((s) => s.updateWindowTitle);

  const [sessionUploads, setSessionUploads] = useState<PhotoItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Transform & exploration state
  const [zoomMode, setZoomMode] = useState<'fit' | 'manual'>('fit');
  const [zoomPercent, setZoomPercent] = useState<number>(100);
  const [rotation, setRotation] = useState<number>(0);
  const [flipH, setFlipH] = useState<boolean>(false);
  const [flipV, setFlipV] = useState<boolean>(false);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState<boolean>(false);

  // Filters & UI toggles
  const [filterPreset, setFilterPreset] = useState<FilterPresetId>('original');
  const [brightness, setBrightness] = useState<number>(100);
  const [contrast, setContrast] = useState<number>(100);
  const [saturate, setSaturate] = useState<number>(100);
  const [pixelSharp, setPixelSharp] = useState<boolean>(false);
  const [showFiltersPanel, setShowFiltersPanel] = useState<boolean>(false);
  const [showFilmstrip, setShowFilmstrip] = useState<boolean>(true);
  const [stageBg, setStageBg] = useState<StageBgMode>('xp-light');
  const [slideshowPlaying, setSlideshowPlaying] = useState<boolean>(false);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [naturalDims, setNaturalDims] = useState<{ w: number; h: number } | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const panStartRef = useRef<{ x: number; y: number; origX: number; origY: number } | null>(null);
  const lastHandledOpenKeyRef = useRef<string | null>(null);

  const showNotice = useCallback((msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => {
      setStatusNotice((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  const builtinGallery = useMemo(() => buildBuiltinGallery(), []);

  // Merge live VFS images + session PC uploads + built-in gallery
  const photos = useMemo<PhotoItem[]>(() => {
    const vfsItems: PhotoItem[] = Object.values(nodes)
      .filter((node) => isImageVfsNode(node) && Boolean(node.content))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((node) => ({
        id: `vfs:${normalizeVfsPath(node.path)}`,
        name: node.name,
        src: node.content ?? '',
        sourceLabel: (node.parentPath ?? 'C:').replace(/\//g, '\\'),
        vfsPath: node.path,
      }));

    return [...sessionUploads, ...vfsItems, ...builtinGallery];
  }, [builtinGallery, nodes, sessionUploads]);

  // Sync incoming filePath param (e.g. double-clicking an image on Desktop or Explorer, including singleton re-open)
  const incomingFilePath =
    typeof win.params?.filePath === 'string' ? normalizeVfsPath(win.params.filePath) : null;
  const incomingOpenSeq = typeof win.params?._openSeq === 'number' ? win.params._openSeq : 0;

  useEffect(() => {
    if (!incomingFilePath) return;
    const openKey = `${incomingOpenSeq}|${incomingFilePath}`;
    if (lastHandledOpenKeyRef.current === openKey) return;

    const targetId = `vfs:${incomingFilePath}`;
    if (photos.some((p) => p.id === targetId)) {
      lastHandledOpenKeyRef.current = openKey;
      setSelectedId(targetId);
    }
  }, [incomingFilePath, incomingOpenSeq, photos]);

  const activeIndex = useMemo(() => {
    if (photos.length === 0) return -1;
    if (!selectedId) return 0;
    const idx = photos.findIndex((p) => p.id === selectedId);
    return idx >= 0 ? idx : 0;
  }, [photos, selectedId]);

  const activePhoto = activeIndex >= 0 ? photos[activeIndex] : null;

  // Reset transform when switching photos
  useEffect(() => {
    setZoomMode('fit');
    setZoomPercent(100);
    setRotation(0);
    setFlipH(false);
    setFlipV(false);
    setPan({ x: 0, y: 0 });
    setNaturalDims(null);
    setPixelSharp(Boolean(activePhoto?.isPixelArt));
  }, [activePhoto?.id, activePhoto?.isPixelArt]);

  useEffect(() => {
    const title = activePhoto
      ? `${activePhoto.name} - Windows Picture and Fax Viewer`
      : 'Windows Picture and Fax Viewer';
    updateWindowTitle(win.id, title);
  }, [activePhoto, updateWindowTitle, win.id]);

  const goPrev = useCallback(() => {
    if (photos.length <= 1) return;
    retroAudio.playClick();
    const prevIdx = (activeIndex - 1 + photos.length) % photos.length;
    setSelectedId(photos[prevIdx].id);
  }, [activeIndex, photos]);

  const goNext = useCallback(() => {
    if (photos.length <= 1) return;
    retroAudio.playClick();
    const nextIdx = (activeIndex + 1) % photos.length;
    setSelectedId(photos[nextIdx].id);
  }, [activeIndex, photos]);

  // Auto-advance slideshow
  useEffect(() => {
    if (!slideshowPlaying || photos.length <= 1) return;
    const timer = window.setInterval(() => {
      setSelectedId((prevId) => {
        const idx = prevId ? photos.findIndex((p) => p.id === prevId) : 0;
        const safeIdx = idx >= 0 ? idx : 0;
        return photos[(safeIdx + 1) % photos.length].id;
      });
    }, 3000);
    return () => window.clearInterval(timer);
  }, [photos, slideshowPlaying]);

  const handleZoomBy = useCallback((delta: number) => {
    setZoomMode('manual');
    setZoomPercent((prev) => Math.max(25, Math.min(400, prev + delta)));
  }, []);

  const handleFitToWindow = useCallback(() => {
    retroAudio.playClick();
    setZoomMode('fit');
    setZoomPercent(100);
    setPan({ x: 0, y: 0 });
  }, []);

  const handleActualSize = useCallback(() => {
    retroAudio.playClick();
    setZoomMode('manual');
    setZoomPercent(100);
    setPan({ x: 0, y: 0 });
  }, []);

  const handleApplyFilterPreset = useCallback((presetId: FilterPresetId) => {
    const found = FILTER_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    retroAudio.playClick();
    setFilterPreset(found.id);
    setBrightness(found.brightness);
    setContrast(found.contrast);
    setSaturate(found.saturate);
  }, []);

  const handleResetAdjustments = useCallback(() => {
    retroAudio.playClick();
    setFilterPreset('original');
    setBrightness(100);
    setContrast(100);
    setSaturate(100);
    setRotation(0);
    setFlipH(false);
    setFlipV(false);
    setPan({ x: 0, y: 0 });
    setZoomMode('fit');
    setZoomPercent(100);
  }, []);

  const importLocalImageFiles = useCallback(
    (fileList: FileList | null) => {
      if (!fileList || fileList.length === 0) return;
      const imageFiles = Array.from(fileList).filter(
        (file) => file.type.startsWith('image/') || IMAGE_EXT_REGEX.test(file.name),
      );
      if (imageFiles.length === 0) {
        retroAudio.playError();
        showNotice('Please pick an image file (.png, .jpg, .webp, .gif, .svg)');
        return;
      }

      imageFiles.forEach((file, idx) => {
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
          if (!dataUrl) return;
          const id = `upload-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
          const newItem: PhotoItem = {
            id,
            name: file.name,
            src: dataUrl,
            sourceLabel: 'Host PC Upload',
          };
          setSessionUploads((prev) => [newItem, ...prev]);
          if (idx === 0) {
            setSelectedId(id);
            retroAudio.playClick();
            showNotice(`Opened ${file.name}`);
          }
        };
        reader.readAsDataURL(file);
      });
    },
    [showNotice],
  );

  const handleSaveToVfs = useCallback(async () => {
    if (!activePhoto) return;
    try {
      let dataUrl = activePhoto.src;
      if (!dataUrl.startsWith('data:')) {
        const res = await fetch(activePhoto.src);
        const blob = await res.blob();
        dataUrl = await new Promise<string>((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(typeof r.result === 'string' ? r.result : '');
          r.onerror = () => reject(new Error('Failed to encode image'));
          r.readAsDataURL(blob);
        });
      }
      const created = createFile(VFS_PICTURES_PATH, activePhoto.name, dataUrl, 'image/png');
      retroAudio.playClick();
      showNotice(`Saved to ${created.path || joinVfsPath(VFS_PICTURES_PATH, activePhoto.name)}`);
    } catch {
      retroAudio.playError();
      showNotice('Could not save image to C:\\My Pictures');
    }
  }, [activePhoto, createFile, showNotice]);

  const handleSetAsWallpaper = useCallback(async () => {
    if (!activePhoto) return;
    try {
      const res = await fetch(activePhoto.src);
      const blob = await res.blob();
      await setRawWallpaperFile(blob, activePhoto.name);
      retroAudio.playClick();
      showNotice(`Set "${activePhoto.name}" as Desktop Wallpaper`);
    } catch {
      retroAudio.playError();
      showNotice('Failed to set Desktop Wallpaper');
    }
  }, [activePhoto, setRawWallpaperFile, showNotice]);

  const handleEditInPaint = useCallback(async () => {
    if (!activePhoto) return;
    retroAudio.playClick();
    if (activePhoto.vfsPath) {
      openApp('paint', { filePath: activePhoto.vfsPath });
      return;
    }
    try {
      let dataUrl = activePhoto.src;
      if (!dataUrl.startsWith('data:')) {
        const res = await fetch(activePhoto.src);
        const blob = await res.blob();
        dataUrl = await new Promise<string>((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(typeof r.result === 'string' ? r.result : '');
          r.onerror = () => reject(new Error('Failed'));
          r.readAsDataURL(blob);
        });
      }
      const created = createFile(VFS_PICTURES_PATH, activePhoto.name, dataUrl, 'image/png');
      openApp('paint', { filePath: created.path });
    } catch {
      openApp('paint');
    }
  }, [activePhoto, createFile, openApp]);

  const handleDownload = useCallback(() => {
    if (!activePhoto) return;
    retroAudio.playClick();
    const link = document.createElement('a');
    link.href = activePhoto.src;
    link.download = activePhoto.name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showNotice(`Downloaded ${activePhoto.name}`);
  }, [activePhoto, showNotice]);

  const handleStagePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !activePhoto) return;
    panStartRef.current = {
      x: event.clientX,
      y: event.clientY,
      origX: pan.x,
      origY: pan.y,
    };
    setIsPanning(true);

    const onMove = (moveEvent: PointerEvent) => {
      if (!panStartRef.current) return;
      const dx = moveEvent.clientX - panStartRef.current.x;
      const dy = moveEvent.clientY - panStartRef.current.y;
      setPan({
        x: panStartRef.current.origX + dx,
        y: panStartRef.current.origY + dy,
      });
    };

    const onUp = () => {
      panStartRef.current = null;
      setIsPanning(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handleStageWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    event.preventDefault();
    const delta = event.deltaY < 0 ? 15 : -15;
    handleZoomBy(delta);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goPrev();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      goNext();
    } else if (event.key === '+' || event.key === '=') {
      event.preventDefault();
      handleZoomBy(20);
    } else if (event.key === '-') {
      event.preventDefault();
      handleZoomBy(-20);
    } else if (event.key === '0') {
      event.preventDefault();
      handleFitToWindow();
    } else if (event.key.toLowerCase() === 'r') {
      event.preventDefault();
      setRotation((prev) => (prev + 90) % 360);
    } else if (event.key === ' ') {
      event.preventDefault();
      setSlideshowPlaying((prev) => !prev);
    }
  };

  const activePresetMeta = FILTER_PRESETS.find((p) => p.id === filterPreset) ?? FILTER_PRESETS[0];
  const combinedFilterCss = [
    `brightness(${brightness}%)`,
    `contrast(${contrast}%)`,
    `saturate(${saturate}%)`,
    activePresetMeta.extraCss,
  ]
    .filter(Boolean)
    .join(' ');

  const stageBgStyle: React.CSSProperties =
    stageBg === 'dark'
      ? { backgroundColor: '#161922' }
      : stageBg === 'checker'
        ? {
            backgroundColor: '#E5E7EB',
            backgroundImage:
              'linear-gradient(45deg, #CBD5E1 25%, transparent 25%), linear-gradient(-45deg, #CBD5E1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #CBD5E1 75%), linear-gradient(-45deg, transparent 75%, #CBD5E1 75%)',
            backgroundSize: '16px 16px',
            backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
          }
        : { backgroundColor: '#EEF3FA' };

  const menus: MenuConfig[] = useMemo(
    () => [
      {
        label: 'File',
        items: [
          { label: 'Open Image from PC...', onSelect: () => fileInputRef.current?.click() },
          { label: 'Save Copy to C:\\My Pictures', onSelect: () => void handleSaveToVfs() },
          { label: 'Download Image', onSelect: handleDownload },
          { type: 'separator' },
          { label: 'Set as Desktop Wallpaper', onSelect: () => void handleSetAsWallpaper() },
          { label: 'Edit in MS Paint', onSelect: () => void handleEditInPaint() },
          { type: 'separator' },
          { label: 'Exit', onSelect: () => closeWindow(win.id) },
        ],
      },
      {
        label: 'View',
        items: [
          { label: 'Best Fit', shortcut: '0', onSelect: handleFitToWindow },
          { label: 'Actual Size (1:1)', onSelect: handleActualSize },
          { label: 'Zoom In', shortcut: '+', onSelect: () => handleZoomBy(25) },
          { label: 'Zoom Out', shortcut: '-', onSelect: () => handleZoomBy(-25) },
          { type: 'separator' },
          {
            label: slideshowPlaying ? 'Stop Slideshow' : 'Start Slideshow',
            shortcut: 'Space',
            onSelect: () => setSlideshowPlaying((prev) => !prev),
          },
          {
            label: 'Filmstrip Thumbnails',
            checked: showFilmstrip,
            onSelect: () => setShowFilmstrip((prev) => !prev),
          },
          {
            label: 'Adjust & Filters Panel',
            checked: showFiltersPanel,
            onSelect: () => setShowFiltersPanel((prev) => !prev),
          },
          {
            label: 'Pixel-Art Crisp Scaling',
            checked: pixelSharp,
            onSelect: () => setPixelSharp((prev) => !prev),
          },
        ],
      },
      {
        label: 'Image',
        items: [
          { label: 'Rotate Clockwise 90 deg', shortcut: 'R', onSelect: () => setRotation((r) => (r + 90) % 360) },
          { label: 'Rotate Counter-Clockwise', onSelect: () => setRotation((r) => (r + 270) % 360) },
          { label: 'Flip Horizontal', onSelect: () => setFlipH((prev) => !prev) },
          { label: 'Flip Vertical', onSelect: () => setFlipV((prev) => !prev) },
          { type: 'separator' },
          { label: 'Reset All Adjustments', onSelect: handleResetAdjustments },
        ],
      },
      {
        label: 'Background',
        items: [
          { label: 'XP Classic Light', checked: stageBg === 'xp-light', onSelect: () => setStageBg('xp-light') },
          { label: 'Transparency Checkerboard', checked: stageBg === 'checker', onSelect: () => setStageBg('checker') },
          { label: 'Dark Studio', checked: stageBg === 'dark', onSelect: () => setStageBg('dark') },
        ],
      },
    ],
    [
      closeWindow,
      handleActualSize,
      handleDownload,
      handleEditInPaint,
      handleFitToWindow,
      handleResetAdjustments,
      handleSaveToVfs,
      handleSetAsWallpaper,
      handleZoomBy,
      pixelSharp,
      showFilmstrip,
      showFiltersPanel,
      slideshowPlaying,
      stageBg,
      win.id,
    ],
  );

  return (
    <div
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        importLocalImageFiles(e.dataTransfer.files);
      }}
      className="relative flex h-full w-full flex-col bg-[var(--xp-surface)] text-[var(--xp-ink)] outline-none select-none"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          importLocalImageFiles(e.target.files);
          e.target.value = '';
        }}
      />

      <AppMenuBar menus={menus} />

      {/* Main Viewer Canvas + Optional Side Adjust Panel */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Interactive Canvas Viewport */}
        <div
          onPointerDown={handleStagePointerDown}
          onWheel={handleStageWheel}
          style={stageBgStyle}
          className={`relative flex min-h-0 min-w-0 flex-1 items-center justify-center overflow-hidden border-b border-[var(--xp-bevel-shadow)] ${
            isPanning ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          {activePhoto ? (
            <img
              key={activePhoto.id}
              src={activePhoto.src}
              alt={activePhoto.name}
              draggable={false}
              onLoad={(e) => {
                const img = e.currentTarget;
                setNaturalDims({ w: img.naturalWidth, h: img.naturalHeight });
              }}
              className="pointer-events-none select-none transition-[filter] duration-100"
              style={{
                maxWidth: zoomMode === 'fit' ? '92%' : 'none',
                maxHeight: zoomMode === 'fit' ? '92%' : 'none',
                width:
                  zoomMode === 'manual' && naturalDims
                    ? `${Math.round((naturalDims.w * zoomPercent) / 100)}px`
                    : activePhoto.isPixelArt && zoomMode === 'fit'
                      ? '256px'
                      : undefined,
                height:
                  zoomMode === 'manual' && naturalDims
                    ? `${Math.round((naturalDims.h * zoomPercent) / 100)}px`
                    : activePhoto.isPixelArt && zoomMode === 'fit'
                      ? '256px'
                      : undefined,
                imageRendering: pixelSharp ? 'pixelated' : 'auto',
                filter: combinedFilterCss,
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0) rotate(${rotation}deg) scaleX(${
                  flipH ? -1 : 1
                }) scaleY(${flipV ? -1 : 1})`,
              }}
            />
          ) : (
            <div className="p-6 text-center text-[13px] text-[var(--xp-ink-muted)]">
              No image selected. Drop any image here or click Open from PC.
            </div>
          )}

          {/* Slideshow badge */}
          {slideshowPlaying && (
            <div className="absolute top-2.5 right-2.5 flex items-center gap-2 rounded-[2px] border border-[#003399] bg-[#FFFFE1] px-2.5 py-1 text-[11px] font-bold text-[#191B24] shadow-sm">
              <span>Slideshow Playing (3s)</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSlideshowPlaying(false);
                }}
                className="xp-button min-h-[20px] px-1.5 py-0 text-[10px]"
              >
                Pause
              </button>
            </div>
          )}

          {/* Drag-over Drop Overlay */}
          {isDragOver && (
            <div className="pointer-events-none absolute inset-2 flex items-center justify-center border-2 border-dashed border-[#0054E3] bg-[#D9E7FB]/85 text-[14px] font-bold text-[#003399]">
              Drop image files here to view in Photo Viewer
            </div>
          )}
        </div>

        {/* Optional Live Adjust & Filter Side Panel */}
        {showFiltersPanel && (
          <aside
            aria-label="Image Adjustments and Filters"
            className="xp-scrollbar flex w-[210px] shrink-0 flex-col gap-3 overflow-y-auto border-l border-[var(--xp-bevel-shadow)] bg-[#F5F4EA] p-2.5 text-[11px]"
          >
            <div className="flex items-center justify-between border-b border-[#D4D0C8] pb-1 font-bold text-[#003399]">
              <span>Adjust &amp; Filters</span>
              <button
                type="button"
                onClick={() => setShowFiltersPanel(false)}
                className="cursor-pointer px-1 text-[11px] hover:bg-[#DFDCCB]"
              >
                X
              </button>
            </div>

            <div className="space-y-1">
              <div className="font-bold text-[#434655]">Filter Presets</div>
              <div className="grid grid-cols-2 gap-1">
                {FILTER_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleApplyFilterPreset(preset.id)}
                    className={`xp-button min-h-[22px] px-1.5 py-0 text-[10px] ${
                      filterPreset === preset.id ? 'xp-button--primary font-bold' : ''
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 border-t border-[#D4D0C8] pt-2">
              <label className="block space-y-0.5">
                <div className="flex justify-between">
                  <span>Brightness</span>
                  <span className="tabular-nums">{brightness}%</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={160}
                  value={brightness}
                  onChange={(e) => setBrightness(Number(e.target.value))}
                  className="w-full"
                />
              </label>

              <label className="block space-y-0.5">
                <div className="flex justify-between">
                  <span>Contrast</span>
                  <span className="tabular-nums">{contrast}%</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={160}
                  value={contrast}
                  onChange={(e) => setContrast(Number(e.target.value))}
                  className="w-full"
                />
              </label>

              <label className="block space-y-0.5">
                <div className="flex justify-between">
                  <span>Saturation</span>
                  <span className="tabular-nums">{saturate}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={200}
                  value={saturate}
                  onChange={(e) => setSaturate(Number(e.target.value))}
                  className="w-full"
                />
              </label>
            </div>

            <div className="space-y-1.5 border-t border-[#D4D0C8] pt-2">
              <div className="font-bold text-[#434655]">Canvas Backdrop</div>
              <div className="flex gap-1">
                {(
                  [
                    { id: 'xp-light', label: 'Light' },
                    { id: 'checker', label: 'Grid' },
                    { id: 'dark', label: 'Dark' },
                  ] as const
                ).map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() => setStageBg(bg.id)}
                    className={`xp-button min-h-[22px] flex-1 px-1 py-0 text-[10px] ${
                      stageBg === bg.id ? 'xp-button--primary font-bold' : ''
                    }`}
                  >
                    {bg.label}
                  </button>
                ))}
              </div>
              <label className="flex cursor-pointer items-center gap-1.5 pt-1">
                <input
                  type="checkbox"
                  checked={pixelSharp}
                  onChange={(e) => setPixelSharp(e.target.checked)}
                />
                <span>Pixel-Art Sharpness</span>
              </label>
            </div>

            <button
              type="button"
              onClick={handleResetAdjustments}
              className="xp-button mt-auto w-full text-[11px]"
            >
              Reset All
            </button>
          </aside>
        )}
      </div>

      {/* Classic XP Picture & Fax Viewer Bottom Control Toolbar */}
      <div
        role="toolbar"
        aria-label="Photo Viewer controls"
        className="flex flex-wrap items-center justify-center gap-1 border-b border-[var(--xp-bevel-shadow)] bg-[#ECE9D8] px-2 py-1.5 text-[11px]"
      >
        <button type="button" onClick={goPrev} title="Previous Image (Left Arrow)" className="xp-button min-h-[24px] px-2 py-0">
          Prev
        </button>
        <button type="button" onClick={goNext} title="Next Image (Right Arrow)" className="xp-button min-h-[24px] px-2 py-0">
          Next
        </button>

        <span aria-hidden="true" className="mx-0.5 h-4 w-px bg-[#ACA899]" />

        <button
          type="button"
          onClick={handleFitToWindow}
          className={`xp-button min-h-[24px] px-2 py-0 ${zoomMode === 'fit' ? 'xp-button--primary' : ''}`}
        >
          Best Fit
        </button>
        <button
          type="button"
          onClick={handleActualSize}
          className={`xp-button min-h-[24px] px-2 py-0 ${
            zoomMode === 'manual' && zoomPercent === 100 ? 'xp-button--primary' : ''
          }`}
        >
          1:1
        </button>
        <button type="button" onClick={() => handleZoomBy(-25)} title="Zoom Out (-)" className="xp-button min-h-[24px] px-2 py-0">
          -
        </button>
        <button type="button" onClick={() => handleZoomBy(25)} title="Zoom In (+)" className="xp-button min-h-[24px] px-2 py-0">
          +
        </button>

        <span aria-hidden="true" className="mx-0.5 h-4 w-px bg-[#ACA899]" />

        <button
          type="button"
          onClick={() => {
            retroAudio.playClick();
            setRotation((r) => (r + 270) % 360);
          }}
          title="Rotate Left 90 deg"
          className="xp-button min-h-[24px] px-2 py-0"
        >
          Rot L
        </button>
        <button
          type="button"
          onClick={() => {
            retroAudio.playClick();
            setRotation((r) => (r + 90) % 360);
          }}
          title="Rotate Right 90 deg (R)"
          className="xp-button min-h-[24px] px-2 py-0"
        >
          Rot R
        </button>
        <button
          type="button"
          aria-pressed={flipH}
          onClick={() => {
            retroAudio.playClick();
            setFlipH((prev) => !prev);
          }}
          title="Flip Horizontal"
          className={`xp-button min-h-[24px] px-2 py-0 ${flipH ? 'xp-button--primary' : ''}`}
        >
          Flip H
        </button>

        <span aria-hidden="true" className="mx-0.5 h-4 w-px bg-[#ACA899]" />

        <button
          type="button"
          aria-pressed={slideshowPlaying}
          onClick={() => {
            retroAudio.playClick();
            setSlideshowPlaying((prev) => !prev);
          }}
          className={`xp-button min-h-[24px] px-2 py-0 ${slideshowPlaying ? 'xp-button--primary font-bold' : ''}`}
        >
          {slideshowPlaying ? 'Stop Slide' : 'Slideshow'}
        </button>
        <button
          type="button"
          aria-pressed={showFiltersPanel}
          onClick={() => {
            retroAudio.playClick();
            setShowFiltersPanel((prev) => !prev);
          }}
          className={`xp-button min-h-[24px] px-2 py-0 ${showFiltersPanel ? 'xp-button--primary font-bold' : ''}`}
        >
          Filters
        </button>

        <span aria-hidden="true" className="mx-0.5 h-4 w-px bg-[#ACA899]" />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="xp-button min-h-[24px] px-2 py-0"
        >
          Open PC
        </button>
        <button
          type="button"
          onClick={() => void handleSetAsWallpaper()}
          className="xp-button min-h-[24px] px-2 py-0"
        >
          Set Wallpaper
        </button>
        <button
          type="button"
          onClick={() => void handleEditInPaint()}
          className="xp-button min-h-[24px] px-2 py-0"
        >
          Edit in Paint
        </button>
      </div>

      {/* Toggleable Filmstrip Thumbnail Bar */}
      {showFilmstrip && photos.length > 0 && (
        <div
          aria-label="Photo gallery filmstrip"
          className="xp-scrollbar flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-[var(--xp-bevel-shadow)] bg-[#F7F6F0] px-2 py-1.5"
        >
          {photos.map((item) => {
            const isActive = item.id === activePhoto?.id;
            return (
              <button
                key={item.id}
                type="button"
                title={`${item.name} (${item.sourceLabel})`}
                onClick={() => {
                  retroAudio.playClick();
                  setSelectedId(item.id);
                }}
                className={`flex w-[76px] shrink-0 cursor-pointer flex-col items-center gap-0.5 rounded-[2px] border p-1 text-center ${
                  isActive
                    ? 'border-[#0054E3] bg-[#D9E7FB] font-bold text-[#003399]'
                    : 'border-[#D4D0C8] bg-white text-[#434655] hover:bg-[#EEF4FC]'
                }`}
              >
                <div className="flex h-[38px] w-[62px] items-center justify-center overflow-hidden bg-[#EEF3FA]">
                  <img
                    src={item.src}
                    alt={item.name}
                    className="max-h-full max-w-full object-contain"
                    style={{ imageRendering: item.isPixelArt ? 'pixelated' : 'auto' }}
                  />
                </div>
                <span className="w-full truncate text-[9px] leading-tight">{item.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Classic XP Status Bar */}
      <div className="xp-statusbar justify-between">
        <span className="xp-statusbar-pane flex-1 truncate">
          {statusNotice
            ? statusNotice
            : activePhoto
              ? `${activePhoto.name} (${activePhoto.sourceLabel})`
              : 'Ready'}
        </span>
        <span className="xp-statusbar-pane tabular-nums">
          {photos.length > 0 ? `${activeIndex + 1} / ${photos.length}` : '0 / 0'}
        </span>
        {naturalDims && (
          <span className="xp-statusbar-pane hidden tabular-nums sm:block">
            {naturalDims.w} x {naturalDims.h} px
          </span>
        )}
        <span className="xp-statusbar-pane tabular-nums">
          {zoomMode === 'fit' ? 'Fit' : `${zoomPercent}%`} | {rotation} deg
        </span>
        <span className="xp-statusbar-pane hidden items-center gap-1 md:flex">
          <XpIcon name="photo-viewer" size={12} />
          <span>{activePresetMeta.label}</span>
        </span>
      </div>
    </div>
  );
}

export default PhotoViewerApp;
