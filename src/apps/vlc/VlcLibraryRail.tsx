import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import {
  formatBytes,
  formatTimecode,
  type VlcVideoItem,
} from './vlcData';
import { captureVideoPosterFromUrl } from './vlcVideoDb';

export type VlcLibraryFilter = 'all' | 'builtin' | 'upload' | 'favorites';

export interface VlcLibraryRailProps {
  videos: VlcVideoItem[];
  activeVideoId: string;
  isPlaying: boolean;
  favoriteIds: string[];
  filter: VlcLibraryFilter;
  searchQuery: string;
  uploading: boolean;
  onFilterChange: (f: VlcLibraryFilter) => void;
  onSearchChange: (q: string) => void;
  onSelectVideo: (video: VlcVideoItem) => void;
  onToggleFavorite: (id: string) => void;
  onUploadFiles: (files: FileList | File[]) => void;
  onDeleteUpload: (id: string) => void;
  onCloseRail?: () => void;
}

const FILTER_OPTIONS: ReadonlyArray<{ id: VlcLibraryFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'builtin', label: 'K-ON!' },
  { id: 'upload', label: 'Uploads' },
  { id: 'favorites', label: 'Favorites' },
];

const ASPECT_CLASS_MAP: Record<VlcVideoItem['masonryAspect'], string> = {
  '16/10': 'aspect-[16/10]',
  '4/5': 'aspect-[4/5]',
  '3/4': 'aspect-[3/4]',
  '4/3': 'aspect-[4/3]',
  '16/9': 'aspect-video',
};

const HOVER_PREVIEW_DELAY_MS = 180;

function getMonogram(title: string): string {
  const words = title
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'VL';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

interface CapturedMeta {
  posterDataUrl: string;
  durationSec: number;
}

interface MasonryCardProps {
  video: VlcVideoItem;
  isActive: boolean;
  isPlaying: boolean;
  isFavorite: boolean;
  supportsFineHover: boolean;
  capturedMeta?: CapturedMeta;
  onPosterFailed: (video: VlcVideoItem) => void;
  onSelect: (video: VlcVideoItem) => void;
  onToggleFavorite: (id: string) => void;
  onDeleteUpload: (id: string) => void;
}

const MasonryVideoCard: React.FC<MasonryCardProps> = React.memo(
  ({
    video,
    isActive,
    isPlaying,
    isFavorite,
    supportsFineHover,
    capturedMeta,
    onPosterFailed,
    onSelect,
    onToggleFavorite,
    onDeleteUpload,
  }) => {
    const [imgError, setImgError] = useState(false);
    const [previewActive, setPreviewActive] = useState(false);
    const hoverTimerRef = useRef<number | null>(null);

    const resolvedPoster = capturedMeta?.posterDataUrl || (!imgError ? video.posterUrl : undefined);
    const resolvedDuration =
      video.durationSec && video.durationSec > 0
        ? video.durationSec
        : capturedMeta?.durationSec && capturedMeta.durationSec > 0
          ? capturedMeta.durationSec
          : undefined;

    useEffect(() => {
      setImgError(false);
    }, [video.posterUrl, video.id]);

    useEffect(() => {
      if (!video.posterUrl && !capturedMeta) {
        onPosterFailed(video);
      }
    }, [video, capturedMeta, onPosterFailed]);

    useEffect(() => {
      return () => {
        if (hoverTimerRef.current !== null) {
          window.clearTimeout(hoverTimerRef.current);
          hoverTimerRef.current = null;
        }
      };
    }, []);

    const handleMouseEnter = () => {
      if (!supportsFineHover) return;
      if (hoverTimerRef.current !== null) {
        window.clearTimeout(hoverTimerRef.current);
      }
      hoverTimerRef.current = window.setTimeout(() => {
        setPreviewActive(true);
      }, HOVER_PREVIEW_DELAY_MS);
    };

    const handleMouseLeave = () => {
      if (hoverTimerRef.current !== null) {
        window.clearTimeout(hoverTimerRef.current);
        hoverTimerRef.current = null;
      }
      setPreviewActive(false);
    };

    const handleImgError = () => {
      setImgError(true);
      onPosterFailed(video);
    };

    const aspectClass = ASPECT_CLASS_MAP[video.masonryAspect] ?? 'aspect-[16/10]';
    const hasEmbeddedSize = /\b\d+(?:\.\d+)?\s*(?:B|KB|MB|GB)\b/i.test(video.subtitle);
    const metaSubline = video.subtitle
      ? hasEmbeddedSize
        ? video.subtitle
        : `${video.subtitle}, ${formatBytes(video.sizeBytes)}`
      : formatBytes(video.sizeBytes);

    return (
      <article
        className={`group break-inside-avoid mb-3 rounded-md bg-[#FFFFFF] transition-colors duration-150 ${
          isActive
            ? 'border border-[#C94A00] ring-1 ring-[#C94A00]'
            : 'border border-[#E6E7EB] hover:border-[#B5BAC4]'
        }`}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <div className="relative">
          <button
            type="button"
            onClick={() => onSelect(video)}
            aria-label={`Play ${video.title}`}
            aria-current={isActive ? 'true' : undefined}
            className="block w-full text-left rounded-md focus-visible:outline-2 focus-visible:outline-[#14151A] focus-visible:outline-offset-2"
          >
            <div className={`relative w-full overflow-hidden rounded-t-[5px] bg-[#14151A] ${aspectClass}`}>
              {resolvedPoster ? (
                <img
                  src={resolvedPoster}
                  alt={video.title}
                  loading="lazy"
                  decoding="async"
                  onError={handleImgError}
                  className="h-full w-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.03]"
                />
              ) : (
                <div
                  className="flex h-full w-full flex-col items-center justify-center bg-[#14151A] text-[#FFFFFF] select-none"
                  aria-hidden="true"
                >
                  <span
                    className="text-lg font-bold tracking-wider text-[#FFFFFF]"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {getMonogram(video.title)}
                  </span>
                  <span
                    className="mt-1 text-[10px] uppercase tracking-widest text-[#B5BAC4]"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    VIDEO
                  </span>
                </div>
              )}

              {previewActive && (
                <video
                  src={video.src}
                  muted
                  playsInline
                  loop
                  autoPlay
                  preload="metadata"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                />
              )}

              {isActive && (
                <span
                  className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-sm bg-[#C94A00] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#FFFFFF]"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#FFFFFF]" aria-hidden="true" />
                  {isPlaying ? 'Playing' : 'Selected'}
                </span>
              )}

              {resolvedDuration !== undefined && (
                <span
                  className="tabular-nums absolute right-2 bottom-2 rounded-sm bg-[#14151A] px-1.5 py-0.5 text-[10px] leading-tight text-[#FFFFFF]"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {formatTimecode(resolvedDuration)}
                </span>
              )}
            </div>

            <div className="px-2.5 py-2">
              <h3
                className="truncate text-[12.5px] font-bold leading-snug text-[#14151A]"
                style={{ fontFamily: 'var(--font-display)' }}
                title={video.title}
              >
                {video.title}
              </h3>
              <p
                className="mt-0.5 truncate text-[11px] leading-tight text-[#545866]"
                style={{ fontFamily: 'var(--font-ui)' }}
                title={metaSubline}
              >
                {metaSubline}
              </p>
            </div>
          </button>

          <div
            className={`absolute top-2 right-2 flex items-center gap-1 transition-opacity duration-150 ${
              isFavorite ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'
            }`}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite(video.id);
              }}
              aria-label={isFavorite ? `Remove ${video.title} from favorites` : `Add ${video.title} to favorites`}
              aria-pressed={isFavorite}
              title={isFavorite ? 'Remove favorite' : 'Favorite'}
              className={`flex h-6 w-6 items-center justify-center rounded-sm border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#C94A00] focus-visible:outline-offset-1 ${
                isFavorite
                  ? 'border-[#C94A00] bg-[#FFFFFF] text-[#C94A00]'
                  : 'border-[#E6E7EB] bg-[#FFFFFF] text-[#545866] hover:border-[#14151A] hover:text-[#14151A]'
              }`}
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill={isFavorite ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <path d="M8 13.4l-4.6-4.2A2.9 2.9 0 0 1 7.6 5.1L8 5.6l.4-.5a2.9 2.9 0 0 1 4.2 4.1L8 13.4z" strokeLinejoin="round" />
              </svg>
            </button>

            {video.source === 'upload' && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteUpload(video.id);
                }}
                aria-label={`Delete uploaded video ${video.title}`}
                title="Delete upload"
                className="flex h-6 w-6 items-center justify-center rounded-sm border border-[#E6E7EB] bg-[#FFFFFF] text-[#545866] transition-colors duration-150 hover:border-[#BA1A1A] hover:text-[#BA1A1A] focus-visible:outline-2 focus-visible:outline-[#BA1A1A] focus-visible:outline-offset-1"
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <path d="M3 4.5h10M6 4.5V3h4v1.5M5 4.5l.6 8.5h4.8l.6-8.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            )}
          </div>
        </div>
      </article>
    );
  }
);

MasonryVideoCard.displayName = 'MasonryVideoCard';

export const VlcLibraryRail: React.FC<VlcLibraryRailProps> = ({
  videos,
  activeVideoId,
  isPlaying,
  favoriteIds,
  filter,
  searchQuery,
  uploading,
  onFilterChange,
  onSearchChange,
  onSelectVideo,
  onToggleFavorite,
  onUploadFiles,
  onDeleteUpload,
  onCloseRail,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [capturedMap, setCapturedMap] = useState<Record<string, CapturedMeta>>({});
  const attemptedCaptureRef = useRef<Set<string>>(new Set());

  const [supportsFineHover, setSupportsFineHover] = useState(false);
  const [masonryRef] = useAutoAnimate<HTMLDivElement>({
    duration: 180,
    easing: 'ease-out',
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const sync = () => setSupportsFineHover(mq.matches);
    sync();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', sync);
      return () => mq.removeEventListener('change', sync);
    }
    return undefined;
  }, []);

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return videos.filter((video) => {
      if (filter === 'builtin' && video.source !== 'builtin') return false;
      if (filter === 'upload' && video.source !== 'upload') return false;
      if (filter === 'favorites' && !favoriteSet.has(video.id)) return false;

      if (!q) return true;
      const haystack = `${video.title} ${video.subtitle} ${video.collection} ${video.tags.join(' ')}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [videos, filter, searchQuery, favoriteSet]);

  const handlePosterFailed = useCallback((video: VlcVideoItem) => {
    if (attemptedCaptureRef.current.has(video.id)) return;
    attemptedCaptureRef.current.add(video.id);

    void captureVideoPosterFromUrl(video.src)
      .then((captured) => {
        if (!captured) return;
        setCapturedMap((prev) => ({
          ...prev,
          [video.id]: {
            posterDataUrl: captured.posterDataUrl,
            durationSec: captured.durationSec,
          },
        }));
      })
      .catch(() => {
        // Keep monogram fallback cleanly if capture fails
      });
  }, []);

  const openFilePicker = () => {
    if (uploading) return;
    fileInputRef.current?.click();
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      onUploadFiles(files);
    }
    e.target.value = '';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!uploading) {
      setIsDragOver(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (uploading) return;
    const files = e.dataTransfer?.files;
    if (files && files.length > 0) {
      onUploadFiles(files);
    }
  };

  const hasActiveFilterOrSearch = filter !== 'all' || searchQuery.trim().length > 0;

  const emptyHeadline = searchQuery.trim()
    ? `No videos match "${searchQuery.trim()}"`
    : filter === 'favorites'
      ? 'No favorite videos yet'
      : filter === 'upload'
        ? 'No uploaded videos yet'
        : 'Library is empty';

  const emptySubtext = searchQuery.trim()
    ? 'Try a different keyword or reset the active filter.'
    : filter === 'favorites'
      ? 'Click the heart icon on any clip to pin it here.'
      : filter === 'upload'
        ? 'Drop an MP4, WebM, MOV, or MKV file to store it locally in IndexedDB.'
        : 'Upload a local video file to start building your playlist.';

  return (
    <aside
      aria-label="Video Library"
      className="@container/rail flex h-full min-h-0 flex-col border-l border-[#E6E7EB] bg-[#F7F7F5] text-[#14151A]"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".mp4,.webm,.mov,.mkv,video/*"
        multiple
        onChange={handleFileInputChange}
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
      />

      {/* Top Controls: Compact Search + Filter Pills */}
      <div className="shrink-0 border-b border-[#E6E7EB] px-3.5 pt-3 pb-2.5">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <svg
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#545866]"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              aria-hidden="true"
            >
              <circle cx="7" cy="7" r="4.5" />
              <path d="M10.5 10.5L14 14" strokeLinecap="round" />
            </svg>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search videos..."
              aria-label="Search library"
              className="h-8 w-full rounded-md border border-[#E6E7EB] bg-[#FFFFFF] pr-7 pl-8 text-[12px] text-[#14151A] placeholder:text-[#545866] focus:border-[#14151A] focus:outline-none"
              style={{ fontFamily: 'var(--font-ui)' }}
            />
            {searchQuery.length > 0 && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-1.5 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-sm text-[#545866] hover:text-[#14151A] focus-visible:outline-2 focus-visible:outline-[#14151A]"
              >
                <svg className="h-3 w-3" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                  <path d="M3 3l6 6M9 3l-6 6" strokeLinecap="round" />
                </svg>
              </button>
            )}
          </div>

          {onCloseRail && (
            <button
              type="button"
              onClick={onCloseRail}
              aria-label="Close library rail"
              title="Hide gallery"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#E6E7EB] bg-[#FFFFFF] text-[#545866] transition-colors duration-150 hover:border-[#14151A] hover:text-[#14151A] focus-visible:outline-2 focus-visible:outline-[#14151A]"
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <path d="M3.5 3.5l7 7M10.5 3.5l-7 7" strokeLinecap="round" />
              </svg>
            </button>
          )}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-1" role="group" aria-label="Library filters">
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => onFilterChange(opt.id)}
                className={`rounded-full px-2.5 py-1 text-[11.5px] leading-none transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#14151A] focus-visible:outline-offset-1 ${
                  active
                    ? 'bg-[#14151A] font-bold text-[#FFFFFF]'
                    : 'bg-transparent font-normal text-[#545866] hover:bg-[#EAEAE6] hover:text-[#14151A]'
                }`}
                style={{ fontFamily: 'var(--font-ui)' }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Masonry Feed */}
      <div className="min-h-0 flex-1 overflow-y-auto px-3.5 py-3">
        {filteredVideos.length === 0 ? (
          <div className="flex flex-col gap-3">
            <div className="rounded-md border border-[#E6E7EB] bg-[#FFFFFF] p-4 text-center">
              <p
                className="text-[13px] font-bold text-[#14151A]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {emptyHeadline}
              </p>
              <p
                className="mt-1 text-[11.5px] leading-relaxed text-[#545866]"
                style={{ fontFamily: 'var(--font-ui)' }}
              >
                {emptySubtext}
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                {hasActiveFilterOrSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      onSearchChange('');
                      onFilterChange('all');
                    }}
                    className="rounded-full bg-[#14151A] px-3 py-1.5 text-[11.5px] font-bold text-[#FFFFFF] transition-opacity duration-150 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[#C94A00] focus-visible:outline-offset-1"
                  >
                    Reset Filters
                  </button>
                )}
                <button
                  type="button"
                  onClick={openFilePicker}
                  disabled={uploading}
                  className="rounded-full border border-[#14151A] bg-[#FFFFFF] px-3 py-1.5 text-[11.5px] font-bold text-[#14151A] transition-colors duration-150 hover:bg-[#F7F7F5] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#C94A00] focus-visible:outline-offset-1"
                >
                  {uploading ? 'Uploading...' : '+ Upload Video'}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div
            ref={masonryRef}
            className="columns-1 @[280px]/rail:columns-2 gap-3"
          >
            {filteredVideos.map((video) => (
              <MasonryVideoCard
                key={video.id}
                video={video}
                isActive={video.id === activeVideoId}
                isPlaying={isPlaying}
                isFavorite={favoriteSet.has(video.id)}
                supportsFineHover={supportsFineHover}
                capturedMeta={capturedMap[video.id]}
                onPosterFailed={handlePosterFailed}
                onSelect={onSelectVideo}
                onToggleFavorite={onToggleFavorite}
                onDeleteUpload={onDeleteUpload}
              />
            ))}

            {/* Sleek Dashed Upload Tile */}
            <button
              type="button"
              onClick={openFilePicker}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              disabled={uploading}
              aria-busy={uploading}
              aria-label="Upload local video files"
              className={`break-inside-avoid mb-3 flex w-full flex-col items-center justify-center rounded-md border border-dashed px-3 py-5 text-center transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#14151A] focus-visible:outline-offset-1 ${
                isDragOver
                  ? 'border-[#C94A00] bg-[#FFF5EE]'
                  : 'border-[#B5BAC4] bg-[#FFFFFF] hover:border-[#14151A]'
              } disabled:opacity-65`}
            >
              {uploading ? (
                <>
                  <span
                    className="h-4 w-4 animate-spin rounded-full border-2 border-[#E6E7EB] border-t-[#C94A00]"
                    aria-hidden="true"
                  />
                  <span
                    className="mt-2 text-[12px] font-bold text-[#14151A]"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    Saving Video...
                  </span>
                  <span
                    className="mt-0.5 text-[10.5px] text-[#545866]"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    IndexedDB local store
                  </span>
                </>
              ) : (
                <>
                  <span
                    className="text-[12.5px] font-bold text-[#B84200]"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {isDragOver ? 'Drop Video Here' : '+ Upload Video'}
                  </span>
                  <span
                    className="mt-1 text-[10.5px] text-[#545866]"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    MP4 / WebM / MOV / MKV
                  </span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};
