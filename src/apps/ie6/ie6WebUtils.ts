import { PORTFOLIO } from '@/data/portfolio';
import type { ProjectItem } from '@/data/portfolio';

export const HOME_URL = 'http://portfolio.local/home';
export const YOUTUBE_RETRO_URL = 'http://youtube.local/';
export const SEARCH_RETRO_URL = 'http://search.local/';
export const LIVE_SERVER_DEFAULT_URL = 'http://localhost:5500/hello-portfolio/';
export const DEFAULT_YOUTUBE_VIDEO_ID = '4xDzrJKXOOY';

export interface YouTubePreset {
  id: string;
  title: string;
  channel: string;
  tag: string;
}

// All video IDs verified live & embeddable via YouTube oEmbed
export const YOUTUBE_PRESETS: ReadonlyArray<YouTubePreset> = [
  {
    id: '4xDzrJKXOOY',
    title: 'Synthwave Radio - Beats to Chill / Game To',
    channel: 'Lofi Girl',
    tag: 'LIVE 24/7',
  },
  {
    id: 'jfKfPfyJRdk',
    title: 'Lofi Hip Hop Radio - Beats to Relax / Study To',
    channel: 'Lofi Girl',
    tag: 'LIVE 24/7',
  },
  {
    id: 'lTRiuFIWV54',
    title: '1 A.M Study Session (Lofi Hip Hop)',
    channel: 'Lofi Girl',
    tag: 'SESSION',
  },
  {
    id: '7NOSDKb0HlU',
    title: 'Lofi Hip Hop Radio - Beats to Study / Relax To',
    channel: 'Chillhop Music',
    tag: 'LIVE 24/7',
  },
  {
    id: '5yx6BWlEVcY',
    title: 'Chillhop Radio - Jazzy & Lofi Hip Hop Beats',
    channel: 'Chillhop Music',
    tag: 'LIVE 24/7',
  },
  {
    id: 'S_MOd40zlYU',
    title: 'Dark Ambient Radio - Music to Escape / Dream To',
    channel: 'Lofi Girl',
    tag: 'LIVE 24/7',
  },
];

export const YOUTUBE_QUICK_SEARCHES: ReadonlyArray<{ label: string; query: string }> = [
  { label: 'K-ON! Fuwa Fuwa Time', query: 'K-ON Fuwa Fuwa Time' },
  { label: "K-ON! Don't Say Lazy", query: 'K-ON Dont Say Lazy' },
  { label: 'K-ON! Cagayake! GIRLS', query: 'K-ON Cagayake GIRLS' },
  { label: 'K-ON! U&I', query: 'K-ON U and I' },
  { label: 'Windows XP Nostalgia', query: 'Windows XP nostalgia tour' },
];

export type ParsedIe6Route =
  | { kind: 'home' }
  | { kind: 'projects' }
  | { kind: 'project'; project: ProjectItem }
  | { kind: 'guestbook' }
  | { kind: 'contact' }
  | {
      kind: 'youtube';
      videoId: string;
      playlistId?: string;
      sourceUrl: string;
    }
  | {
      kind: 'search';
      query: string;
    }
  | {
      kind: 'live-server';
      projectSlug: string;
      entryFile: string;
      url: string;
    }
  | {
      kind: 'external';
      url: string;
      embedUrl: string;
      hostname: string;
      providerLabel: string;
    }
  | {
      kind: 'blocked-external';
      url: string;
      hostname: string;
      reason: string;
    }
  | { kind: 'not-found'; requestedUrl: string };

const BLOCKED_IFRAME_DOMAINS: ReadonlyArray<string> = [
  'google.com',
  'bing.com',
  'github.com',
  'instagram.com',
  'facebook.com',
  'x.com',
  'twitter.com',
  'linkedin.com',
  'tiktok.com',
  'reddit.com',
  'discord.com',
  'whatsapp.com',
  'notion.so',
  'figma.com',
  'netflix.com',
  'twitch.tv',
];

const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

function isBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return BLOCKED_IFRAME_DOMAINS.some(
    (domain) => lower === domain || lower.endsWith(`.${domain}`),
  );
}

export function extractYouTubeTarget(
  raw: string,
): { videoId: string; playlistId?: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (VIDEO_ID_PATTERN.test(trimmed)) {
    return { videoId: trimmed };
  }

  let parsed: URL;
  try {
    parsed = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  const playlistId = parsed.searchParams.get('list') || undefined;

  if (host === 'youtu.be') {
    const id = parsed.pathname.split('/').filter(Boolean)[0] ?? '';
    if (VIDEO_ID_PATTERN.test(id)) {
      return { videoId: id, playlistId };
    }
    return null;
  }

  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com' || host === 'youtube-nocookie.com') {
    const vParam = parsed.searchParams.get('v');
    if (vParam && VIDEO_ID_PATTERN.test(vParam)) {
      return { videoId: vParam, playlistId };
    }

    const segments = parsed.pathname.split('/').filter(Boolean);
    if (
      segments.length >= 2 &&
      (segments[0] === 'embed' || segments[0] === 'shorts' || segments[0] === 'live') &&
      VIDEO_ID_PATTERN.test(segments[1])
    ) {
      return { videoId: segments[1], playlistId };
    }
  }

  return null;
}

function isBareYouTubeHost(url: URL): boolean {
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  return host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com';
}

function extractSpotifyEmbedUrl(url: URL): string | null {
  const host = url.hostname.toLowerCase();
  if (host !== 'open.spotify.com') return null;
  if (url.pathname.startsWith('/embed/')) return url.toString();
  const match = url.pathname.match(/^\/(track|album|playlist|episode|show)\/([A-Za-z0-9]+)/);
  if (!match) return null;
  return `https://open.spotify.com/embed/${match[1]}/${match[2]}`;
}

export function looksLikeDomainOrUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (trimmed.startsWith('/')) return true;
  if (/\s/.test(trimmed)) return false;
  // Matches localhost[:port], local domains, or domain.tld(/...)
  return /^(localhost(:\d+)?|[a-z0-9-]+(\.[a-z0-9-]+)+)(:\d+)?(\/.*)?$/i.test(trimmed);
}

export function normalizeIe6Url(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return HOME_URL;

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  if (trimmed.startsWith('/')) {
    return `http://portfolio.local${trimmed}`;
  }

  if (/^(portfolio|projects|youtube|search)\.local(\/.*|\?.*)?$/i.test(trimmed)) {
    return `http://${trimmed}`;
  }

  if (/^(localhost|127\.0\.0\.1)(:\d+)?(\/.*|\?.*)?$/i.test(trimmed)) {
    return `http://${trimmed}`;
  }

  if (looksLikeDomainOrUrl(trimmed)) {
    return `https://${trimmed}`;
  }

  // Plain keywords -> live IE6 Retro Search portal (Wikipedia API + external links, zero X-Frame errors)
  return `http://search.local/?q=${encodeURIComponent(trimmed)}`;
}

export function parseIe6Route(rawUrl: string): ParsedIe6Route {
  const normalized = normalizeIe6Url(rawUrl);
  const lowerTrimmed = normalized.toLowerCase().replace(/\/+$/, '');

  // 1. Local Portfolio Intranet Routes
  if (
    lowerTrimmed === 'http://portfolio.local' ||
    lowerTrimmed === 'http://portfolio.local/home' ||
    lowerTrimmed === 'http://projects.local'
  ) {
    return { kind: 'home' };
  }

  if (
    lowerTrimmed === 'http://portfolio.local/projects' ||
    lowerTrimmed === 'http://projects.local/projects'
  ) {
    return { kind: 'projects' };
  }

  if (lowerTrimmed === 'http://portfolio.local/guestbook') {
    return { kind: 'guestbook' };
  }

  if (lowerTrimmed === 'http://portfolio.local/contact') {
    return { kind: 'contact' };
  }

  const portfolioProjectPrefix = 'http://portfolio.local/project/';
  const projectsLocalPrefix = 'http://projects.local/';
  let projectIdentifier: string | null = null;
  if (lowerTrimmed.startsWith(portfolioProjectPrefix)) {
    projectIdentifier = lowerTrimmed.slice(portfolioProjectPrefix.length);
  } else if (lowerTrimmed.startsWith(projectsLocalPrefix)) {
    projectIdentifier = lowerTrimmed.slice(projectsLocalPrefix.length);
  }

  if (projectIdentifier) {
    const matched = PORTFOLIO.projects.find(
      (p) =>
        p.id.toLowerCase() === projectIdentifier || p.slug.toLowerCase() === projectIdentifier,
    );
    if (matched) {
      return { kind: 'project', project: matched };
    }
    return { kind: 'not-found', requestedUrl: normalized };
  }

  // 2. Local Retro YouTube Portal (`http://youtube.local/...`)
  if (lowerTrimmed === 'http://youtube.local' || lowerTrimmed.startsWith('http://youtube.local/')) {
    try {
      const parsed = new URL(normalized);
      const v = parsed.searchParams.get('v');
      const list = parsed.searchParams.get('list') || undefined;
      const videoId = v && VIDEO_ID_PATTERN.test(v) ? v : DEFAULT_YOUTUBE_VIDEO_ID;
      return {
        kind: 'youtube',
        videoId,
        playlistId: list,
        sourceUrl: normalized,
      };
    } catch {
      return {
        kind: 'youtube',
        videoId: DEFAULT_YOUTUBE_VIDEO_ID,
        sourceUrl: YOUTUBE_RETRO_URL,
      };
    }
  }

  // 2b. Local Retro Search Portal (`http://search.local/?q=...`)
  if (
    lowerTrimmed === 'http://search.local' ||
    lowerTrimmed.startsWith('http://search.local/') ||
    lowerTrimmed.startsWith('http://search.local?')
  ) {
    try {
      const parsed = new URL(normalized);
      return {
        kind: 'search',
        query: parsed.searchParams.get('q') ?? '',
      };
    } catch {
      return { kind: 'search', query: '' };
    }
  }

  // 2c. Local VS Code Live Server (`http://localhost:5500/<projectSlug>/[entryFile]`)
  try {
    const parsedLive = new URL(normalized);
    const liveHost = parsedLive.hostname.toLowerCase();
    if ((liveHost === 'localhost' || liveHost === '127.0.0.1') && parsedLive.port === '5500') {
      const segments = parsedLive.pathname
        .split('/')
        .filter(Boolean)
        .map((segment) => {
          try {
            return decodeURIComponent(segment);
          } catch {
            return segment;
          }
        });
      const projectSlug = segments[0] || 'hello-portfolio';
      const entryFile = segments.length > 1 ? segments.slice(1).join('/') : 'index.html';
      const canonicalUrl =
        segments.length > 1
          ? `http://localhost:5500/${projectSlug}/${entryFile}`
          : `http://localhost:5500/${projectSlug}/`;
      return {
        kind: 'live-server',
        projectSlug,
        entryFile,
        url: canonicalUrl,
      };
    }
  } catch {
    // Fall through to standard route parsing.
  }

  // Unknown portfolio.local/projects.local paths stay local 404
  if (
    lowerTrimmed.startsWith('http://portfolio.local/') ||
    lowerTrimmed.startsWith('http://projects.local/')
  ) {
    return { kind: 'not-found', requestedUrl: normalized };
  }

  // 3. Real YouTube Links -> Embedded YouTube Retro Player
  const ytTarget = extractYouTubeTarget(normalized);
  if (ytTarget) {
    return {
      kind: 'youtube',
      videoId: ytTarget.videoId,
      playlistId: ytTarget.playlistId,
      sourceUrl: normalized,
    };
  }

  // 4. Parse General External URLs
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(normalized);
  } catch {
    return { kind: 'not-found', requestedUrl: rawUrl };
  }

  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    return { kind: 'not-found', requestedUrl: rawUrl };
  }

  // Bare youtube.com -> open YouTube Retro Hub so user can watch/paste immediately
  if (isBareYouTubeHost(parsedUrl)) {
    return {
      kind: 'youtube',
      videoId: DEFAULT_YOUTUBE_VIDEO_ID,
      sourceUrl: normalized,
    };
  }

  // Google / Bing Search URL -> smoothly route query into IE6 Retro Search (avoids X-Frame block)
  const host = parsedUrl.hostname.toLowerCase();
  if (
    (host === 'google.com' ||
      host.endsWith('.google.com') ||
      host === 'bing.com' ||
      host.endsWith('.bing.com')) &&
    parsedUrl.pathname === '/search'
  ) {
    const q = parsedUrl.searchParams.get('q')?.trim() ?? '';
    return {
      kind: 'search',
      query: q,
    };
  }

  // Spotify Track/Album/Playlist -> automatic embeddable player
  const spotifyEmbed = extractSpotifyEmbedUrl(parsedUrl);
  if (spotifyEmbed) {
    return {
      kind: 'external',
      url: parsedUrl.toString(),
      embedUrl: spotifyEmbed,
      hostname: parsedUrl.hostname,
      providerLabel: 'Spotify Web Player',
    };
  }

  // Known strict X-Frame-Options / CSP frame-ancestors blocked hosts
  if (isBlockedHostname(host)) {
    return {
      kind: 'blocked-external',
      url: parsedUrl.toString(),
      hostname: parsedUrl.hostname,
      reason:
        'This modern website sends X-Frame-Options / Content-Security-Policy headers that prevent browsers from rendering it inside an embedded frame.',
    };
  }

  // Live embeddable external web page (Wikipedia, Archive.org, portfolios, docs, etc.)
  return {
    kind: 'external',
    url: parsedUrl.toString(),
    embedUrl: parsedUrl.toString(),
    hostname: parsedUrl.hostname,
    providerLabel: parsedUrl.hostname,
  };
}

export function resolveIe6PageTitle(url: string): string {
  const parsed = parseIe6Route(url);
  switch (parsed.kind) {
    case 'projects':
      return 'Projects Directory';
    case 'project':
      return parsed.project.name;
    case 'guestbook':
      return 'Visitor Guestbook';
    case 'contact':
      return 'Contact';
    case 'youtube': {
      const preset = YOUTUBE_PRESETS.find((item) => item.id === parsed.videoId);
      return preset ? `YouTube - ${preset.title}` : `YouTube (${parsed.videoId})`;
    }
    case 'search':
      return parsed.query ? `Web Search - ${parsed.query}` : 'XP Web Search';
    case 'live-server':
      return `Live Server - ${parsed.projectSlug}`;
    case 'external':
      return parsed.providerLabel;
    case 'blocked-external':
      return `${parsed.hostname} (External)`;
    case 'not-found':
      return 'Cannot find server';
    case 'home':
    default:
      return 'Portfolio Home';
  }
}

export function buildYouTubeEmbedUrl(videoId: string, playlistId?: string): string {
  const params = new URLSearchParams({ rel: '0', modestbranding: '1' });
  if (playlistId) {
    params.set('list', playlistId);
  }
  return `https://www.youtube-nocookie.com/embed/${videoId}?${params.toString()}`;
}
