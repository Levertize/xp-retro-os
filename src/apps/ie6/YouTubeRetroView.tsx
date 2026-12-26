import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { retroAudio } from '@/core/audio/retroAudio';
import {
  buildYouTubeEmbedUrl,
  extractYouTubeTarget,
  YOUTUBE_PRESETS,
  YOUTUBE_QUICK_SEARCHES,
} from './ie6WebUtils';

const RECENT_YT_STORAGE_KEY = 'xp-retro-os:ie6-recent-youtube';

interface RecentYouTubeVideo {
  id: string;
  label: string;
}

function readRecentVideos(): RecentYouTubeVideo[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_YT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (v): v is RecentYouTubeVideo => typeof v?.id === 'string' && typeof v?.label === 'string',
      );
    }
  } catch {
    // Ignore storage read errors.
  }
  return [];
}

function saveRecentVideos(items: RecentYouTubeVideo[]): void {
  try {
    window.localStorage.setItem(RECENT_YT_STORAGE_KEY, JSON.stringify(items.slice(0, 8)));
  } catch {
    // Ignore storage write errors.
  }
}

export interface YouTubeRetroViewProps {
  videoId: string;
  playlistId?: string;
  reloadKey: number;
  onSelectVideo: (videoId: string, playlistId?: string) => void;
  onOpenSearchInIe6: (query: string) => void;
}

export function YouTubeRetroView({
  videoId,
  playlistId,
  reloadKey,
  onSelectVideo,
  onOpenSearchInIe6,
}: YouTubeRetroViewProps) {
  const [pasteInput, setPasteInput] = useState('');
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [recentVideos, setRecentVideos] = useState<RecentYouTubeVideo[]>(() => readRecentVideos());

  const activePreset = YOUTUBE_PRESETS.find((item) => item.id === videoId);
  const embedSrc = buildYouTubeEmbedUrl(videoId, playlistId);
  const watchUrl = playlistId
    ? `https://www.youtube.com/watch?v=${videoId}&list=${playlistId}`
    : `https://www.youtube.com/watch?v=${videoId}`;

  // Remember custom pasted videos so users can replay them with one click
  useEffect(() => {
    if (YOUTUBE_PRESETS.some((p) => p.id === videoId)) return;
    setRecentVideos((prev) => {
      if (prev[0]?.id === videoId) return prev;
      const next = [
        { id: videoId, label: `Custom Video (${videoId})` },
        ...prev.filter((item) => item.id !== videoId),
      ].slice(0, 8);
      saveRecentVideos(next);
      return next;
    });
  }, [videoId]);

  const handlePasteSubmit = (event: FormEvent) => {
    event.preventDefault();
    const target = extractYouTubeTarget(pasteInput);
    if (!target) {
      setPasteError('Paste a valid YouTube link (youtube.com/watch?v=..., youtu.be/..., Shorts) or an 11-character video ID.');
      retroAudio.playError();
      return;
    }
    setPasteError(null);
    setPasteInput('');
    retroAudio.playClick();
    onSelectVideo(target.videoId, target.playlistId);
  };

  const handleSearchSubmit = (event: FormEvent) => {
    event.preventDefault();
    const q = searchInput.trim();
    if (!q) return;
    retroAudio.playClick();
    onOpenSearchInIe6(q);
  };

  return (
    <div className="min-h-full bg-[#FFFFFF] text-[#191B24]">
      {/* Classic 2006-style YouTube Top Bar */}
      <div className="border-b border-[#CCCCCC] bg-[#F4F4F4] px-4 py-2.5">
        <div className="mx-auto flex max-w-[980px] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span
              className="text-[20px] font-bold tracking-tight text-[#222222]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              You
              <span className="ml-0.5 rounded-[5px] bg-[#CC181E] px-1.5 py-0.5 text-white">
                Tube
              </span>
            </span>
            <span className="border border-[#CCCCCC] bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#555555]">
              IE6 Retro Player
            </span>
          </div>

          <form onSubmit={handlePasteSubmit} className="flex min-w-[260px] flex-1 max-w-[540px] items-center gap-1.5">
            <input
              type="text"
              value={pasteInput}
              onChange={(e) => {
                setPasteInput(e.target.value);
                if (pasteError) setPasteError(null);
              }}
              placeholder="Paste any YouTube URL (watch, youtu.be, shorts) or Video ID..."
              aria-label="Paste YouTube URL or video ID"
              className="xp-input min-w-0 flex-1 text-[12px]"
            />
            <button type="submit" className="xp-button xp-button--primary shrink-0 px-3 text-[12px] font-bold">
              Play Video
            </button>
          </form>
        </div>

        {pasteError && (
          <div className="mx-auto mt-1.5 max-w-[980px] text-[11px] font-bold text-[#BA1A1A]">
            {pasteError}
          </div>
        )}
      </div>

      {/* Main Content Grid */}
      <div className="mx-auto grid max-w-[980px] grid-cols-1 gap-4 p-4 lg:grid-cols-[1fr_270px]">
        {/* Left: Embedded HD YouTube Video Player + Info */}
        <div className="min-w-0 space-y-3">
          <div className="w-full overflow-hidden border-2 border-[#333333] bg-[#000000]">
            <div className="relative aspect-video w-full">
              <iframe
                key={`${videoId}-${playlistId ?? ''}-${reloadKey}`}
                src={embedSrc}
                title={activePreset ? activePreset.title : `YouTube Video ${videoId}`}
                className="absolute inset-0 h-full w-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            </div>
          </div>

          <div className="flex flex-wrap items-start justify-between gap-2 border border-[#D4D0C8] bg-[#FAF9F5] p-3">
            <div className="min-w-0">
              <h2 className="m-0 text-[15px] font-bold text-[#191B24]">
                {activePreset ? activePreset.title : `Playing YouTube Video (${videoId})`}
              </h2>
              <p className="mt-0.5 mb-0 text-[12px] text-[#555555]">
                {activePreset ? `Channel: ${activePreset.channel} | ${activePreset.tag}` : 'Loaded via YouTube Privacy-Enhanced Embed'}
              </p>
            </div>
            <a
              href={watchUrl}
              target="_blank"
              rel="noreferrer"
              className="xp-button shrink-0 text-[11px] no-underline"
            >
              Watch on YouTube.com
            </a>
          </div>

          {/* Find K-ON! / Any Video Helper */}
          <div className="border border-[#C4D3E8] bg-[#F2F7FD] p-3 text-[12px]">
            <div className="mb-2 font-bold text-[#003399]">
              Find Videos to Play in IE6 (K-ON! OST, Music, Tutorials)
            </div>
            <form onSubmit={handleSearchSubmit} className="mb-2.5 flex flex-wrap items-center gap-1.5">
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search topic in XP Search or open YouTube Search..."
                aria-label="Search YouTube videos"
                className="xp-input min-w-[180px] flex-1 text-[12px]"
              />
              <button type="submit" className="xp-button px-2.5 text-[11px]">
                Search in IE6
              </button>
              <a
                href={`https://www.youtube.com/results?search_query=${encodeURIComponent(
                  searchInput.trim() || 'K-ON Fuwa Fuwa Time',
                )}`}
                target="_blank"
                rel="noreferrer"
                className="xp-button px-2.5 text-[11px] no-underline"
              >
                Open YouTube Search
              </a>
            </form>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-[#434655]">Quick Search:</span>
              {YOUTUBE_QUICK_SEARCHES.map((item) => (
                <a
                  key={item.query}
                  href={`https://www.youtube.com/results?search_query=${encodeURIComponent(item.query)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="border border-[#B5C7DE] bg-white px-2 py-0.5 text-[11px] text-[#003399] no-underline hover:bg-[#DCEAFD]"
                >
                  {item.label}
                </a>
              ))}
            </div>
            <p className="mt-2 mb-0 text-[11px] text-[#434655]">
              Tip: Copy any YouTube video URL and paste it directly into the IE6 Address Bar or the box above to watch it inside Windows XP.
            </p>
          </div>
        </div>

        {/* Right: Classic Related Channels / Preset Playlist */}
        <aside className="space-y-3">
          <div className="border border-[#CCCCCC] bg-[#F9F9F9] p-2.5">
            <div className="mb-2 border-b border-[#DDDDDD] pb-1 text-[12px] font-bold text-[#333333]">
              Featured 24/7 Streams &amp; Sessions
            </div>
            <div className="space-y-1.5">
              {YOUTUBE_PRESETS.map((preset) => {
                const isSelected = preset.id === videoId;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      retroAudio.playClick();
                      onSelectVideo(preset.id);
                    }}
                    className={`flex w-full cursor-pointer flex-col gap-0.5 border p-2 text-left text-[11px] transition-colors ${
                      isSelected
                        ? 'border-[#003399] bg-[#DCE9FF] text-[#002570]'
                        : 'border-[#E2E2E2] bg-white text-[#191B24] hover:bg-[#EEF4FC]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-bold leading-snug">{preset.title}</span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-[#555555]">
                      <span>{preset.channel}</span>
                      <span
                        className={`px-1 py-0 font-bold ${
                          preset.tag.includes('LIVE')
                            ? 'bg-[#CC181E] text-white'
                            : 'bg-[#E5E7EB] text-[#333333]'
                        }`}
                      >
                        {preset.tag}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {recentVideos.length > 0 && (
            <div className="border border-[#CCCCCC] bg-[#F9F9F9] p-2.5">
              <div className="mb-1.5 border-b border-[#DDDDDD] pb-1 text-[12px] font-bold text-[#333333]">
                Your Pasted Videos
              </div>
              <div className="space-y-1">
                {recentVideos.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      retroAudio.playClick();
                      onSelectVideo(item.id);
                    }}
                    className={`w-full cursor-pointer truncate border px-2 py-1 text-left text-[11px] ${
                      item.id === videoId
                        ? 'border-[#003399] bg-[#DCE9FF] font-bold text-[#002570]'
                        : 'border-[#E2E2E2] bg-white text-[#003399] hover:bg-[#EEF4FC]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

export default YouTubeRetroView;
