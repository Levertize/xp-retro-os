import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import type { FormEvent, MouseEvent as ReactMouseEvent } from 'react';
import type { AppComponentProps } from '@/apps/registryComponents';
import { XpIcon } from '@/components/icons/XpIcons';
import { AppMenuBar } from '@/components/window/AppMenuBar';
import { retroAudio } from '@/core/audio/retroAudio';
import {
  extractRepoSlugFromUrl,
  formatRelativeDate,
  useGithubStatsStore,
} from '@/core/github/githubSync';
import { PORTFOLIO } from '@/data/portfolio';
import type { ProjectItem } from '@/data/portfolio';
import { useContextMenuStore } from '@/stores/useContextMenuStore';
import { useWindowStore } from '@/stores/useWindowStore';
import type { ContextMenuEntry } from '@/types/os';

const GUESTBOOK_STORAGE_KEY = 'xp-retro-os:guestbook-entries';
const HISTORY_STORAGE_KEY = 'xp-retro-os:ie6-history';
const FAVORITES_STORAGE_KEY = 'xp-retro-os:ie6-favorites';
const MAX_HISTORY_ENTRIES = 100;
const HOME_URL = 'http://portfolio.local/home';

type SidebarPanel = null | 'favorites' | 'history';

interface HistoryEntry {
  id: string;
  url: string;
  title: string;
  visitedAt: string;
}

interface FavoriteItem {
  id: string;
  title: string;
  url: string;
}

interface NavState {
  stack: string[];
  index: number;
}

interface GuestbookEntry {
  id: string;
  author: string;
  role: string;
  message: string;
  createdAt: string;
}

type ParsedRoute =
  | { kind: 'home' }
  | { kind: 'projects' }
  | { kind: 'project'; project: ProjectItem }
  | { kind: 'guestbook' }
  | { kind: 'contact' }
  | { kind: 'not-found'; requestedUrl: string };

function normalizeIe6Url(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return HOME_URL;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/')) return `http://portfolio.local${trimmed}`;
  return `http://${trimmed}`;
}

function parseRoute(rawUrl: string): ParsedRoute {
  const normalized = normalizeIe6Url(rawUrl).toLowerCase().replace(/\/+$/, '');

  if (
    normalized === 'http://portfolio.local' ||
    normalized === 'http://portfolio.local/home' ||
    normalized === 'http://projects.local'
  ) {
    return { kind: 'home' };
  }

  if (
    normalized === 'http://portfolio.local/projects' ||
    normalized === 'http://projects.local/projects'
  ) {
    return { kind: 'projects' };
  }

  if (normalized === 'http://portfolio.local/guestbook') {
    return { kind: 'guestbook' };
  }

  if (normalized === 'http://portfolio.local/contact') {
    return { kind: 'contact' };
  }

  const portfolioProjectPrefix = 'http://portfolio.local/project/';
  const projectsLocalPrefix = 'http://projects.local/';

  let identifier: string | null = null;
  if (normalized.startsWith(portfolioProjectPrefix)) {
    identifier = normalized.slice(portfolioProjectPrefix.length);
  } else if (normalized.startsWith(projectsLocalPrefix)) {
    identifier = normalized.slice(projectsLocalPrefix.length);
  }

  if (identifier) {
    const matched = PORTFOLIO.projects.find(
      (p) => p.id.toLowerCase() === identifier || p.slug.toLowerCase() === identifier,
    );
    if (matched) {
      return { kind: 'project', project: matched };
    }
  }

  return { kind: 'not-found', requestedUrl: rawUrl };
}

function readGuestbookEntries(): GuestbookEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(GUESTBOOK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (item): item is GuestbookEntry =>
          typeof item?.id === 'string' &&
          typeof item?.author === 'string' &&
          typeof item?.message === 'string',
      );
    }
  } catch {
    // Ignore malformed localStorage payloads.
  }
  return [];
}

function saveGuestbookEntries(entries: GuestbookEntry[]): void {
  try {
    window.localStorage.setItem(GUESTBOOK_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors.
  }
}

function resolvePageTitle(url: string): string {
  const parsed = parseRoute(url);
  if (parsed.kind === 'projects') return 'Projects Directory';
  if (parsed.kind === 'project') return parsed.project.name;
  if (parsed.kind === 'guestbook') return 'Visitor Guestbook';
  if (parsed.kind === 'contact') return 'Contact';
  if (parsed.kind === 'not-found') return 'Cannot find server';
  return 'Portfolio Home';
}

function createDefaultFavorites(): FavoriteItem[] {
  return [
    { id: 'fav-home', title: 'Portfolio Home', url: HOME_URL },
    { id: 'fav-projects', title: 'Projects Directory', url: 'http://portfolio.local/projects' },
    ...PORTFOLIO.projects.map((p) => ({
      id: `fav-proj-${p.slug}`,
      title: p.name,
      url: `http://portfolio.local/project/${p.slug}`,
    })),
    { id: 'fav-guestbook', title: 'Visitor Guestbook', url: 'http://portfolio.local/guestbook' },
    { id: 'fav-contact', title: 'Contact Info', url: 'http://portfolio.local/contact' },
  ];
}

function readPersistedFavorites(): FavoriteItem[] {
  if (typeof window === 'undefined') return createDefaultFavorites();
  try {
    const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return createDefaultFavorites();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (item): item is FavoriteItem =>
          typeof item?.id === 'string' &&
          typeof item?.title === 'string' &&
          typeof item?.url === 'string',
      );
    }
  } catch {
    // Ignore malformed favorites storage.
  }
  return createDefaultFavorites();
}

function savePersistedFavorites(items: FavoriteItem[]): void {
  try {
    window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors.
  }
}

function readPersistedHistory(): HistoryEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed
        .filter(
          (item): item is HistoryEntry =>
            typeof item?.id === 'string' &&
            typeof item?.url === 'string' &&
            typeof item?.title === 'string' &&
            typeof item?.visitedAt === 'string',
        )
        .slice(0, MAX_HISTORY_ENTRIES);
    }
  } catch {
    // Ignore malformed history storage.
  }
  return [];
}

function savePersistedHistory(entries: HistoryEntry[]): void {
  try {
    window.localStorage.setItem(
      HISTORY_STORAGE_KEY,
      JSON.stringify(entries.slice(0, MAX_HISTORY_ENTRIES)),
    );
  } catch {
    // Ignore storage quota errors.
  }
}

function formatVisitStamp(): string {
  return new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function Ie6App({ window: win }: AppComponentProps) {
  const initialUrl = win.params?.url
    ? normalizeIe6Url(win.params.url)
    : win.params?.projectId
      ? `http://portfolio.local/project/${win.params.projectId}`
      : HOME_URL;

  const historyListId = useId();

  const [nav, setNav] = useState<NavState>({ stack: [initialUrl], index: 0 });
  const [addressInput, setAddressInput] = useState<string>(initialUrl);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [sidebarPanel, setSidebarPanel] = useState<SidebarPanel>(null);

  const [browsingHistory, setBrowsingHistory] = useState<HistoryEntry[]>(() => {
    const existing = readPersistedHistory();
    if (existing.length > 0 && existing[0].url === initialUrl) {
      return existing;
    }
    const seeded: HistoryEntry[] = [
      {
        id: `hist-${Date.now()}`,
        url: initialUrl,
        title: resolvePageTitle(initialUrl),
        visitedAt: formatVisitStamp(),
      },
      ...existing,
    ].slice(0, MAX_HISTORY_ENTRIES);
    savePersistedHistory(seeded);
    return seeded;
  });

  const [favorites, setFavorites] = useState<FavoriteItem[]>(() => readPersistedFavorites());
  const [addingFavorite, setAddingFavorite] = useState<boolean>(false);
  const [newFavTitle, setNewFavTitle] = useState<string>('');
  const [newFavUrl, setNewFavUrl] = useState<string>('');
  const [editingFavId, setEditingFavId] = useState<string | null>(null);
  const [editingFavTitle, setEditingFavTitle] = useState<string>('');

  const [guestbookEntries, setGuestbookEntries] = useState<GuestbookEntry[]>(() =>
    readGuestbookEntries(),
  );
  const [gbAuthor, setGbAuthor] = useState<string>('');
  const [gbRole, setGbRole] = useState<string>('');
  const [gbMessage, setGbMessage] = useState<string>('');
  const [copiedEmail, setCopiedEmail] = useState<boolean>(false);

  const ghStatus = useGithubStatsStore((s) => s.status);
  const ghUser = useGithubStatsStore((s) => s.user);
  const ghRepos = useGithubStatsStore((s) => s.repos);
  const syncGithubStats = useGithubStatsStore((s) => s.syncGithubStats);

  useEffect(() => {
    void syncGithubStats();
  }, [syncGithubStats]);

  const openApp = useWindowStore((s) => s.openApp);
  const closeWindow = useWindowStore((s) => s.closeWindow);
  const updateWindowTitle = useWindowStore((s) => s.updateWindowTitle);
  const openMenu = useContextMenuStore((s) => s.openMenu);

  const currentUrl = nav.stack[nav.index] ?? HOME_URL;
  const route = useMemo(() => parseRoute(currentUrl), [currentUrl]);

  const pageTitle = useMemo(() => resolvePageTitle(currentUrl), [currentUrl]);

  const addressSuggestions = useMemo(() => {
    const unique = new Set<string>([
      HOME_URL,
      'http://portfolio.local/projects',
      'http://portfolio.local/guestbook',
      'http://portfolio.local/contact',
    ]);
    for (const entry of browsingHistory) {
      unique.add(entry.url);
    }
    for (const fav of favorites) {
      unique.add(fav.url);
    }
    return Array.from(unique);
  }, [browsingHistory, favorites]);

  const triggerLoadFlash = useCallback(() => {
    setIsLoading(true);
    window.setTimeout(() => setIsLoading(false), 200);
  }, []);

  const recordHistoryVisit = useCallback((url: string) => {
    const entry: HistoryEntry = {
      id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      url,
      title: resolvePageTitle(url),
      visitedAt: formatVisitStamp(),
    };
    setBrowsingHistory((prev) => {
      const next = [entry, ...prev].slice(0, MAX_HISTORY_ENTRIES);
      savePersistedHistory(next);
      return next;
    });
  }, []);

  const navigate = useCallback(
    (targetUrl: string) => {
      const normalized = normalizeIe6Url(targetUrl);
      retroAudio.playClick();
      setNav((prev) => {
        const sliced = prev.stack.slice(0, prev.index + 1);
        if (sliced[sliced.length - 1] === normalized) {
          return { stack: sliced, index: sliced.length - 1 };
        }
        const nextStack = [...sliced, normalized];
        return { stack: nextStack, index: nextStack.length - 1 };
      });
      setAddressInput(normalized);
      recordHistoryVisit(normalized);
      triggerLoadFlash();
    },
    [recordHistoryVisit, triggerLoadFlash],
  );

  useEffect(() => {
    if (!win.params?.url && !win.params?.projectId) return;
    const incoming = win.params.url
      ? normalizeIe6Url(win.params.url)
      : `http://portfolio.local/project/${win.params.projectId}`;
    if (incoming !== currentUrl) {
      navigate(incoming);
    }
    // Only react when external params explicitly change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [win.params?.url, win.params?.projectId]);

  useEffect(() => {
    updateWindowTitle(win.id, `${pageTitle} - Microsoft Internet Explorer`);
  }, [pageTitle, updateWindowTitle, win.id]);

  const canGoBack = nav.index > 0;
  const canGoForward = nav.index < nav.stack.length - 1;

  const handleBack = useCallback(() => {
    setNav((prev) => {
      if (prev.index <= 0) return prev;
      const nextIdx = prev.index - 1;
      setAddressInput(prev.stack[nextIdx]);
      return { ...prev, index: nextIdx };
    });
    retroAudio.playClick();
    triggerLoadFlash();
  }, [triggerLoadFlash]);

  const handleForward = useCallback(() => {
    setNav((prev) => {
      if (prev.index >= prev.stack.length - 1) return prev;
      const nextIdx = prev.index + 1;
      setAddressInput(prev.stack[nextIdx]);
      return { ...prev, index: nextIdx };
    });
    retroAudio.playClick();
    triggerLoadFlash();
  }, [triggerLoadFlash]);

  const openAddFavoriteForm = useCallback(() => {
    setSidebarPanel('favorites');
    setAddingFavorite(true);
    setNewFavTitle(pageTitle);
    setNewFavUrl(currentUrl);
  }, [currentUrl, pageTitle]);

  const handleAddFavoriteSubmit = (e: FormEvent) => {
    e.preventDefault();
    const title = newFavTitle.trim() || resolvePageTitle(newFavUrl);
    const url = normalizeIe6Url(newFavUrl || currentUrl);
    const item: FavoriteItem = {
      id: `fav-${Date.now()}`,
      title,
      url,
    };
    const next = [item, ...favorites];
    setFavorites(next);
    savePersistedFavorites(next);
    setAddingFavorite(false);
    retroAudio.playClick();
  };

  const handleDeleteFavorite = (id: string) => {
    const next = favorites.filter((fav) => fav.id !== id);
    setFavorites(next);
    savePersistedFavorites(next);
    if (editingFavId === id) setEditingFavId(null);
    retroAudio.playClick();
  };

  const handleRenameFavoriteSubmit = (id: string) => {
    const trimmed = editingFavTitle.trim();
    if (!trimmed) {
      setEditingFavId(null);
      return;
    }
    const next = favorites.map((fav) => (fav.id === id ? { ...fav, title: trimmed } : fav));
    setFavorites(next);
    savePersistedFavorites(next);
    setEditingFavId(null);
    retroAudio.playClick();
  };

  const handleResetFavorites = () => {
    const defaults = createDefaultFavorites();
    setFavorites(defaults);
    savePersistedFavorites(defaults);
    setEditingFavId(null);
    setAddingFavorite(false);
    retroAudio.playClick();
  };

  const handleDeleteHistoryEntry = (id: string) => {
    const next = browsingHistory.filter((item) => item.id !== id);
    setBrowsingHistory(next);
    savePersistedHistory(next);
    retroAudio.playClick();
  };

  const handleClearHistory = () => {
    setBrowsingHistory([]);
    savePersistedHistory([]);
    retroAudio.playClick();
  };

  const handleViewportContextMenu = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (event.shiftKey) return;
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.closest('input, textarea'))
    ) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    const viewportEl = event.currentTarget;

    const items: ContextMenuEntry[] = [
      {
        id: 'ie6-ctx-back',
        label: 'Back',
        disabled: !canGoBack,
        onSelect: handleBack,
      },
      {
        id: 'ie6-ctx-forward',
        label: 'Forward',
        disabled: !canGoForward,
        onSelect: handleForward,
      },
      {
        id: 'ie6-ctx-refresh',
        label: 'Refresh',
        shortcut: 'F5',
        onSelect: triggerLoadFlash,
      },
      { type: 'separator', id: 'ie6-ctx-sep-1' },
      {
        id: 'ie6-ctx-fav',
        label: 'Add to Favorites...',
        onSelect: openAddFavoriteForm,
      },
      {
        id: 'ie6-ctx-copy-url',
        label: 'Copy Address',
        onSelect: () => {
          void navigator.clipboard?.writeText(currentUrl);
        },
      },
      {
        id: 'ie6-ctx-select-all',
        label: 'Select All',
        shortcut: 'Ctrl+A',
        onSelect: () => {
          const selection = window.getSelection();
          if (selection && viewportEl) {
            const range = document.createRange();
            range.selectNodeContents(viewportEl);
            selection.removeAllRanges();
            selection.addRange(range);
          }
        },
      },
    ];

    openMenu(event.clientX, event.clientY, items);
  };

  const handleAddressSubmit = (e: FormEvent) => {
    e.preventDefault();
    navigate(addressInput);
  };

  const handleGuestbookSubmit = (e: FormEvent) => {
    e.preventDefault();
    const author = gbAuthor.trim();
    const message = gbMessage.trim();
    if (!author || !message) return;

    const entry: GuestbookEntry = {
      id: `gb-${Date.now()}`,
      author,
      role: gbRole.trim() || 'Visitor',
      message,
      createdAt: new Date().toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    const next = [entry, ...guestbookEntries];
    setGuestbookEntries(next);
    saveGuestbookEntries(next);
    setGbAuthor('');
    setGbRole('');
    setGbMessage('');
    retroAudio.playClick();
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(PORTFOLIO.profile.email);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts.
    }
  };

  return (
    <div className="flex h-full flex-col bg-[var(--xp-surface)] text-[var(--xp-ink)]">
      {/* Menu Bar */}
      <AppMenuBar
        menus={[
          {
            label: 'File',
            items: [
              { label: 'New Window', onSelect: () => openApp('ie6', { url: currentUrl }) },
              { type: 'separator' },
              { label: 'Close', onSelect: () => closeWindow(win.id) },
            ],
          },
          {
            label: 'Edit',
            items: [{ label: 'Copy Address', onSelect: () => navigator.clipboard?.writeText(currentUrl) }],
          },
          {
            label: 'View',
            items: [
              { label: 'Refresh', shortcut: 'F5', onSelect: triggerLoadFlash },
              { type: 'separator' },
              {
                label: 'Favorites Bar',
                checked: sidebarPanel === 'favorites',
                onSelect: () =>
                  setSidebarPanel((prev) => (prev === 'favorites' ? null : 'favorites')),
              },
              {
                label: 'History Bar',
                checked: sidebarPanel === 'history',
                onSelect: () =>
                  setSidebarPanel((prev) => (prev === 'history' ? null : 'history')),
              },
            ],
          },
          {
            label: 'Favorites',
            items: [
              { label: 'Add to Favorites...', onSelect: openAddFavoriteForm },
              {
                label: 'Organize Favorites...',
                onSelect: () => setSidebarPanel('favorites'),
              },
              { type: 'separator' },
              ...favorites.map((fav) => ({
                id: fav.id,
                label: fav.title,
                onSelect: () => navigate(fav.url),
              })),
            ],
          },
          {
            label: 'Tools',
            items: [{ label: 'Display Properties...', onSelect: () => openApp('display-properties') }],
          },
          {
            label: 'Help',
            items: [{ label: 'About Me', onSelect: () => openApp('about-me') }],
          },
        ]}
      />

      {/* Standard Buttons Toolbar */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--xp-bevel-shadow)] bg-[var(--xp-surface)] px-2 py-1">
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={!canGoBack}
            onClick={handleBack}
            className="xp-button px-2 py-0.5 text-[12px]"
            aria-label="Back"
          >
            <XpIcon name="back" size={14} />
            <span>Back</span>
          </button>
          <button
            type="button"
            disabled={!canGoForward}
            onClick={handleForward}
            className="xp-button px-2 py-0.5 text-[12px]"
            aria-label="Forward"
          >
            <XpIcon name="forward" size={14} />
          </button>
          <button
            type="button"
            onClick={() => setIsLoading(false)}
            className="xp-button px-2 py-0.5 text-[12px]"
          >
            Stop
          </button>
          <button
            type="button"
            onClick={triggerLoadFlash}
            className="xp-button px-2 py-0.5 text-[12px]"
          >
            Refresh
          </button>
          <button
            type="button"
            onClick={() => navigate(HOME_URL)}
            className="xp-button px-2 py-0.5 text-[12px]"
          >
            Home
          </button>
          <button
            type="button"
            aria-expanded={sidebarPanel === 'favorites'}
            onClick={() =>
              setSidebarPanel((prev) => (prev === 'favorites' ? null : 'favorites'))
            }
            className={`xp-button px-2 py-0.5 text-[12px] ${
              sidebarPanel === 'favorites' ? 'xp-button--primary' : ''
            }`}
          >
            <XpIcon name="favorites" size={14} />
            <span>Favorites</span>
          </button>
          <button
            type="button"
            aria-expanded={sidebarPanel === 'history'}
            onClick={() =>
              setSidebarPanel((prev) => (prev === 'history' ? null : 'history'))
            }
            className={`xp-button px-2 py-0.5 text-[12px] ${
              sidebarPanel === 'history' ? 'xp-button--primary' : ''
            }`}
          >
            <XpIcon name="history" size={14} />
            <span>History</span>
          </button>
        </div>

        <div
          aria-label={isLoading ? 'Loading page' : 'Page idle'}
          className="xp-bevel-inset flex h-7 w-9 items-center justify-center bg-[#FFFFFF]"
        >
          <XpIcon
            name="xp-flag"
            size={20}
            className={isLoading ? 'animate-pulse' : ''}
          />
        </div>
      </div>

      {/* Address Bar */}
      <form
        onSubmit={handleAddressSubmit}
        className="flex items-center gap-2 border-b border-[var(--xp-bevel-shadow)] bg-[var(--xp-surface)] px-2 py-1 text-[12px]"
      >
        <label htmlFor={`ie6-addr-${win.id}`} className="font-normal text-[var(--xp-ink-muted)]">
          Address
        </label>
        <div className="flex flex-1 items-center border border-[var(--xp-input-border)] bg-white px-1.5">
          <XpIcon name="ie6" size={14} className="mr-1.5 shrink-0" />
          <input
            id={`ie6-addr-${win.id}`}
            type="text"
            list={historyListId}
            value={addressInput}
            onChange={(e) => setAddressInput(e.target.value)}
            className="w-full border-0 bg-transparent py-0.5 text-[12px] text-[var(--xp-ink)] focus:outline-none"
          />
          <datalist id={historyListId}>
            {addressSuggestions.map((url) => (
              <option key={url} value={url} />
            ))}
          </datalist>
        </div>
        <button
          type="submit"
          className="xp-button px-2.5 py-0.5 font-bold text-[#1D6B14]"
        >
          Go
        </button>
      </form>

      {/* Links Bar */}
      <div className="flex flex-wrap items-center gap-1 border-b border-[var(--xp-bevel-shadow)] bg-[var(--xp-surface)] px-2 py-0.5 text-[11px]">
        <span className="mr-1 text-[var(--xp-ink-muted)]">Links:</span>
        <button
          type="button"
          onClick={() => navigate(HOME_URL)}
          className="rounded-[2px] px-1.5 py-0.5 hover:bg-[var(--xp-selection-bg)] hover:text-white"
        >
          Home
        </button>
        <button
          type="button"
          onClick={() => navigate('http://portfolio.local/projects')}
          className="rounded-[2px] px-1.5 py-0.5 hover:bg-[var(--xp-selection-bg)] hover:text-white"
        >
          My Projects
        </button>
        <a
          href={PORTFOLIO.profile.githubUrl}
          target="_blank"
          rel="noreferrer"
          className="rounded-[2px] px-1.5 py-0.5 text-[var(--xp-ink)] no-underline hover:bg-[var(--xp-selection-bg)] hover:text-white"
        >
          GitHub
        </a>
        <button
          type="button"
          onClick={() => navigate('http://portfolio.local/guestbook')}
          className="rounded-[2px] px-1.5 py-0.5 hover:bg-[var(--xp-selection-bg)] hover:text-white"
        >
          Guestbook
        </button>
        <button
          type="button"
          onClick={() => navigate('http://portfolio.local/contact')}
          className="rounded-[2px] px-1.5 py-0.5 hover:bg-[var(--xp-selection-bg)] hover:text-white"
        >
          Contact
        </button>
      </div>

      {/* Main Browser Body (Optional Favorites/History Sidebar + Retro HTML Viewport) */}
      <div className="flex min-h-0 flex-1 overflow-hidden bg-white">
        {sidebarPanel === 'favorites' && (
          <aside
            aria-label="Favorites Sidebar"
            className="xp-scrollbar flex w-[212px] shrink-0 flex-col overflow-y-auto border-r border-[var(--xp-bevel-shadow)] bg-[#F7F6F0] p-2 text-[12px]"
          >
            <div className="mb-2 flex items-center justify-between border-b border-[var(--xp-surface-dim)] pb-1 font-bold">
              <span className="flex items-center gap-1.5">
                <XpIcon name="favorites" size={14} />
                <span>Favorites</span>
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={openAddFavoriteForm}
                  className="xp-button min-h-[20px] px-1.5 py-0 text-[10px]"
                >
                  Add...
                </button>
                <button
                  type="button"
                  aria-label="Close Favorites"
                  onClick={() => setSidebarPanel(null)}
                  className="px-1 text-[11px] hover:bg-[var(--xp-surface-dim)]"
                >
                  X
                </button>
              </div>
            </div>

            {addingFavorite && (
              <form
                onSubmit={handleAddFavoriteSubmit}
                className="mb-2 space-y-1.5 border border-[var(--xp-input-border)] bg-white p-2 text-[11px]"
              >
                <div className="font-bold text-[#003399]">Add to Favorites</div>
                <input
                  type="text"
                  value={newFavTitle}
                  onChange={(e) => setNewFavTitle(e.target.value)}
                  placeholder="Bookmark title"
                  aria-label="Favorite title"
                  className="xp-input w-full text-[11px]"
                  autoFocus
                />
                <input
                  type="text"
                  value={newFavUrl}
                  onChange={(e) => setNewFavUrl(e.target.value)}
                  placeholder="http://portfolio.local/..."
                  aria-label="Favorite URL"
                  className="xp-input w-full text-[11px]"
                />
                <div className="flex justify-end gap-1">
                  <button type="submit" className="xp-button xp-button--primary min-h-[20px] px-2 py-0 text-[10px]">
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setAddingFavorite(false)}
                    className="xp-button min-h-[20px] px-2 py-0 text-[10px]"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            <ul className="m-0 flex-1 list-none space-y-1 p-0">
              {favorites.length === 0 ? (
                <li className="py-2 text-[11px] text-[var(--xp-ink-muted)]">
                  No bookmarks saved. Click Add... or Reset Defaults below.
                </li>
              ) : (
                favorites.map((fav) => (
                  <li key={fav.id} className="group border-b border-[#EAE6D8] pb-1">
                    {editingFavId === fav.id ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleRenameFavoriteSubmit(fav.id);
                        }}
                        className="flex items-center gap-1"
                      >
                        <input
                          type="text"
                          value={editingFavTitle}
                          onChange={(e) => setEditingFavTitle(e.target.value)}
                          aria-label="Rename bookmark"
                          className="xp-input min-w-0 flex-1 py-0 text-[11px]"
                          autoFocus
                        />
                        <button
                          type="submit"
                          className="xp-button min-h-[20px] px-1.5 py-0 text-[10px]"
                        >
                          OK
                        </button>
                      </form>
                    ) : (
                      <div className="flex items-center justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => navigate(fav.url)}
                          title={fav.url}
                          className="min-w-0 flex-1 truncate px-1 py-0.5 text-left text-[#003399] underline hover:bg-[#D9E7FB]"
                        >
                          {fav.title}
                        </button>
                        <button
                          type="button"
                          aria-label={`Rename ${fav.title}`}
                          title="Rename bookmark"
                          onClick={() => {
                            setEditingFavId(fav.id);
                            setEditingFavTitle(fav.title);
                          }}
                          className="shrink-0 px-1 text-[10px] text-[var(--xp-ink-muted)] hover:bg-[var(--xp-surface-dim)] hover:text-[var(--xp-ink)]"
                        >
                          Ren
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${fav.title}`}
                          title="Delete bookmark"
                          onClick={() => handleDeleteFavorite(fav.id)}
                          className="shrink-0 px-1 text-[10px] text-[#BA1A1A] hover:bg-[#FCE8E6]"
                        >
                          X
                        </button>
                      </div>
                    )}
                  </li>
                ))
              )}
            </ul>

            <div className="mt-2 border-t border-[var(--xp-surface-dim)] pt-2">
              <button
                type="button"
                onClick={handleResetFavorites}
                className="xp-button w-full text-[11px]"
              >
                Reset Defaults
              </button>
            </div>
          </aside>
        )}

        {sidebarPanel === 'history' && (
          <aside
            aria-label="History Sidebar"
            className="xp-scrollbar flex w-[212px] shrink-0 flex-col overflow-y-auto border-r border-[var(--xp-bevel-shadow)] bg-[#F7F6F0] p-2 text-[12px]"
          >
            <div className="mb-2 flex items-center justify-between border-b border-[var(--xp-surface-dim)] pb-1 font-bold">
              <span className="flex items-center gap-1.5">
                <XpIcon name="history" size={14} />
                <span>History</span>
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={browsingHistory.length === 0}
                  onClick={handleClearHistory}
                  className="xp-button min-h-[20px] px-1.5 py-0 text-[10px]"
                >
                  Clear
                </button>
                <button
                  type="button"
                  aria-label="Close History"
                  onClick={() => setSidebarPanel(null)}
                  className="px-1 text-[11px] hover:bg-[var(--xp-surface-dim)]"
                >
                  X
                </button>
              </div>
            </div>

            <ul className="m-0 flex-1 list-none space-y-1 p-0">
              {browsingHistory.length === 0 ? (
                <li className="py-2 text-[11px] text-[var(--xp-ink-muted)]">
                  Browsing history is empty.
                </li>
              ) : (
                browsingHistory.map((entry) => (
                  <li key={entry.id} className="border-b border-[#EAE6D8] pb-1">
                    <div className="flex items-start justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => navigate(entry.url)}
                        title={entry.url}
                        className="min-w-0 flex-1 px-1 py-0.5 text-left hover:bg-[#D9E7FB]"
                      >
                        <div className="truncate text-[11px] font-bold text-[#003399] underline">
                          {entry.title}
                        </div>
                        <div className="truncate text-[10px] text-[var(--xp-ink-muted)]">
                          {entry.url} ({entry.visitedAt})
                        </div>
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${entry.title} from history`}
                        title="Remove history entry"
                        onClick={() => handleDeleteHistoryEntry(entry.id)}
                        className="shrink-0 px-1 py-0.5 text-[10px] text-[#BA1A1A] hover:bg-[#FCE8E6]"
                      >
                        X
                      </button>
                    </div>
                  </li>
                ))
              )}
            </ul>
          </aside>
        )}

        <div
          onContextMenu={handleViewportContextMenu}
          className="xp-scrollbar min-h-0 flex-1 overflow-y-auto bg-white"
        >
          {/* Classic Early-2000s Intranet Site Header */}
          <div className="border-b-2 border-[#003399] bg-gradient-to-r from-[#003399] via-[#1B57B8] to-[#3B7CE0] px-5 py-3 text-white">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <div className="text-[11px] tracking-wide uppercase opacity-85">
                  portfolio.local intranet portal
                </div>
                <h1
                  className="m-0 text-[20px] font-bold text-white"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {PORTFOLIO.profile.fullName}
                </h1>
              </div>
              <div className="text-[12px] text-[#DCE9FF]">
                {PORTFOLIO.profile.role} | {PORTFOLIO.profile.location}
              </div>
            </div>
          </div>

          <div className="grid min-h-[340px] grid-cols-[164px_1fr]">
            {/* Classic Left Table-Style Sidebar */}
            <nav
              aria-label="Portal Navigation"
              className="border-r border-[#C4D3E8] bg-[#EEF4FC] p-3 text-[12px]"
            >
              <div className="mb-2 border-b border-[#B5C7DE] pb-1 font-bold text-[#003399]">
                Site Directory
              </div>
              <ul className="m-0 list-none space-y-1.5 p-0">
                {[
                  { label: 'Home', url: HOME_URL, active: route.kind === 'home' },
                  {
                    label: 'Projects',
                    url: 'http://portfolio.local/projects',
                    active: route.kind === 'projects' || route.kind === 'project',
                  },
                  {
                    label: 'Guestbook',
                    url: 'http://portfolio.local/guestbook',
                    active: route.kind === 'guestbook',
                  },
                  {
                    label: 'Contact',
                    url: 'http://portfolio.local/contact',
                    active: route.kind === 'contact',
                  },
                ].map((navItem) => (
                  <li key={navItem.url}>
                    <button
                      type="button"
                      onClick={() => navigate(navItem.url)}
                      className={[
                        'w-full px-1.5 py-0.5 text-left',
                        navItem.active
                          ? 'bg-[#003399] font-bold text-white'
                          : 'text-[#003399] underline hover:bg-[#D9E7FB]',
                      ].join(' ')}
                    >
                      {navItem.label}
                    </button>
                  </li>
                ))}
              </ul>

              <div className="mt-5 mb-2 border-b border-[#B5C7DE] pb-1 font-bold text-[#003399]">
                Desktop Tools
              </div>
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => openApp('wordpad')}
                  className="xp-button xp-button--primary w-full text-[11px]"
                >
                  Formatted CV (PDF)
                </button>
                <button
                  type="button"
                  onClick={() => openApp('explorer', { folderPath: 'C:/Projects' })}
                  className="xp-button w-full text-[11px]"
                >
                  Open in Explorer
                </button>
                <button
                  type="button"
                  onClick={() => openApp('notepad', { filePath: 'C:/Desktop/README_CV.txt' })}
                  className="xp-button w-full text-[11px]"
                >
                  View README
                </button>
              </div>
            </nav>

            {/* Route Content Area */}
            <div className="p-5 text-[13px] leading-[19px] text-[#191B24]">
              {route.kind === 'home' && (
                <div className="space-y-5">
                  <section className="border border-[#C4D3E8] bg-[#F7FAFE] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="m-0 text-[16px] font-bold text-[#003399]">
                        Welcome to the Engineering Portfolio
                      </h2>
                      <div className="flex items-center gap-2 text-[11px]">
                        <span className="border border-[#B5C7DE] bg-white px-2 py-0.5 tabular-nums text-[#2A7B1C]">
                          {ghUser
                            ? `GitHub Live (@${ghUser.login}): ${ghUser.publicRepos} repos`
                            : ghStatus === 'loading'
                              ? 'Syncing GitHub...'
                              : 'Offline Snapshot'}
                        </span>
                        <button
                          type="button"
                          onClick={() => void syncGithubStats(true)}
                          className="xp-button px-2 py-0 text-[11px]"
                        >
                          Sync
                        </button>
                      </div>
                    </div>
                    <p className="mt-1.5 mb-0">{PORTFOLIO.profile.summary}</p>
                    <p className="mt-2 mb-0 text-[12px] text-[#434655]">
                      Status: <strong>{PORTFOLIO.profile.availability}</strong>
                    </p>
                  </section>

                  <section>
                    <div className="mb-2 flex items-center justify-between border-b border-[#C4D3E8] pb-1">
                      <h3 className="m-0 text-[14px] font-bold text-[#003399]">Featured Projects</h3>
                      <button
                        type="button"
                        onClick={() => navigate('http://portfolio.local/projects')}
                        className="text-[12px] text-[#003399] underline"
                      >
                        View all projects
                      </button>
                    </div>
                    <div className="space-y-3">
                      {PORTFOLIO.projects.map((project) => {
                        const slug = extractRepoSlugFromUrl(project.repoUrl);
                        const liveRepo = slug ? ghRepos[slug] : null;
                        return (
                          <article
                            key={project.id}
                            className="border border-[#D4D0C8] bg-[#FFFFFF] p-3"
                          >
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  navigate(`http://portfolio.local/project/${project.slug}`)
                                }
                                className="text-left text-[14px] font-bold text-[#003399] underline"
                              >
                                {project.name}
                              </button>
                              <span className="text-[11px] text-[#434655] tabular-nums">
                                {liveRepo
                                  ? `${liveRepo.language ?? project.stack[0]} | ${liveRepo.stars} stars | Updated ${formatRelativeDate(liveRepo.pushedAt)}`
                                  : project.year}
                              </span>
                            </div>
                            <p className="mt-1 mb-2 text-[12px] text-[#434655]">{project.tagline}</p>
                            <div className="flex flex-wrap gap-1.5">
                              {project.stack.map((tech) => (
                                <span
                                  key={tech}
                                  className="border border-[#B5C7DE] bg-[#EEF4FC] px-1.5 py-0.5 text-[11px] text-[#003399]"
                                >
                                  {tech}
                                </span>
                              ))}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                </div>
              )}

              {route.kind === 'projects' && (
                <div className="space-y-4">
                  <div className="border-b border-[#C4D3E8] pb-2">
                    <h2 className="m-0 text-[16px] font-bold text-[#003399]">
                      Projects Directory
                    </h2>
                    <p className="mt-1 mb-0 text-[12px] text-[#434655]">
                      Select any case study below for architecture notes, links, and local VFS docs.
                    </p>
                  </div>

                  {PORTFOLIO.projects.map((project) => (
                    <article
                      key={project.id}
                      className="border border-[#B5C7DE] bg-[#FAFBFD] p-4"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="m-0 text-[15px] font-bold text-[#003399]">
                          {project.name}
                        </h3>
                        <span className="text-[12px] text-[#434655] tabular-nums">
                          {project.year}
                        </span>
                      </div>
                      <p className="mt-1 mb-2 font-bold text-[12px]">{project.tagline}</p>
                      <p className="mt-0 mb-2.5 text-[12px] text-[#434655]">{project.summary}</p>
                      <div className="mb-3 flex flex-wrap gap-1.5">
                        {project.stack.map((tech) => (
                          <span
                            key={tech}
                            className="border border-[#B5C7DE] bg-white px-2 py-0.5 text-[11px]"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            navigate(`http://portfolio.local/project/${project.slug}`)
                          }
                          className="xp-button xp-button--primary"
                        >
                          Read Case Study
                        </button>
                        <a
                          href={project.repoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="xp-button no-underline"
                        >
                          GitHub Repo
                        </a>
                        <button
                          type="button"
                          onClick={() => openApp('explorer', { folderPath: 'C:/Projects' })}
                          className="xp-button"
                        >
                          Open in Explorer
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {route.kind === 'project' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-[#C4D3E8] pb-2">
                    <div>
                      <button
                        type="button"
                        onClick={() => navigate('http://portfolio.local/projects')}
                        className="mb-1 text-[11px] text-[#003399] underline"
                      >
                        Back to Projects
                      </button>
                      <h2 className="m-0 text-[18px] font-bold text-[#003399]">
                        {route.project.name} ({route.project.year})
                      </h2>
                    </div>
                  </div>

                  <p className="m-0 font-bold">{route.project.tagline}</p>
                  <p className="m-0 text-[#434655]">{route.project.summary}</p>

                  <div className="border border-[#C4D3E8] bg-[#F7FAFE] p-3">
                    <h3 className="m-0 mb-1.5 text-[13px] font-bold text-[#003399]">
                      Key Implementation Details
                    </h3>
                    <ul className="m-0 list-disc space-y-1 pl-5 text-[12px]">
                      {route.project.highlights.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="border border-[#D4D0C8] bg-[#FFFDF5] p-3">
                    <h3 className="m-0 mb-1 text-[13px] font-bold text-[#003399]">
                      Architecture Notes
                    </h3>
                    <p className="m-0 text-[12px] text-[#434655]">
                      {route.project.architectureNotes}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {route.project.stack.map((tech) => (
                      <span
                        key={tech}
                        className="border border-[#B5C7DE] bg-[#EEF4FC] px-2 py-0.5 text-[11px] text-[#003399]"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-2 border-t border-[#C4D3E8] pt-3">
                    <a
                      href={route.project.repoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="xp-button xp-button--primary no-underline"
                    >
                      Source Code (GitHub)
                    </a>
                    <a
                      href={route.project.demoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="xp-button no-underline"
                    >
                      Live Demo Link
                    </a>
                    <button
                      type="button"
                      onClick={() => openApp('explorer', { folderPath: 'C:/Projects' })}
                      className="xp-button"
                    >
                      Open in Explorer
                    </button>
                    <button
                      type="button"
                      onClick={() => openApp('notepad', { filePath: 'C:/Desktop/README_CV.txt' })}
                      className="xp-button"
                    >
                      View README
                    </button>
                  </div>
                </div>
              )}

              {route.kind === 'guestbook' && (
                <div className="space-y-4">
                  <div className="border-b border-[#C4D3E8] pb-2">
                    <h2 className="m-0 text-[16px] font-bold text-[#003399]">
                      Visitor Guestbook
                    </h2>
                    <p className="mt-1 mb-0 text-[12px] text-[#434655]">
                      Sign the local guestbook. Entries are stored in your browser via localStorage.
                    </p>
                  </div>

                  <form
                    onSubmit={handleGuestbookSubmit}
                    className="space-y-2.5 border border-[#C4D3E8] bg-[#F7FAFE] p-3 text-[12px]"
                  >
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block space-y-1">
                        <span className="font-bold">Your Name *</span>
                        <input
                          type="text"
                          required
                          maxLength={60}
                          value={gbAuthor}
                          onChange={(e) => setGbAuthor(e.target.value)}
                          placeholder="e.g. Jordan Lee"
                          className="xp-input w-full"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="font-bold">Role or Team</span>
                        <input
                          type="text"
                          maxLength={60}
                          value={gbRole}
                          onChange={(e) => setGbRole(e.target.value)}
                          placeholder="e.g. Recruiter, Engineer"
                          className="xp-input w-full"
                        />
                      </label>
                    </div>
                    <label className="block space-y-1">
                      <span className="font-bold">Message *</span>
                      <textarea
                        required
                        rows={3}
                        maxLength={400}
                        value={gbMessage}
                        onChange={(e) => setGbMessage(e.target.value)}
                        placeholder="Leave a note for the site owner..."
                        className="xp-textarea w-full resize-y"
                      />
                    </label>
                    <div className="flex justify-end">
                      <button type="submit" className="xp-button xp-button--primary">
                        Sign Guestbook
                      </button>
                    </div>
                  </form>

                  <div className="space-y-2.5">
                    {guestbookEntries.length === 0 ? (
                      <div className="border border-[#D4D0C8] bg-[#FFFDF5] p-3 text-[12px] text-[#434655]">
                        <strong>Owner Note ({PORTFOLIO.profile.fullName}):</strong> Welcome! No visitor messages have been saved in this browser yet. Use the form above to add the first entry.
                      </div>
                    ) : (
                      guestbookEntries.map((entry) => (
                        <article
                          key={entry.id}
                          className="border border-[#D4D0C8] bg-white p-3 text-[12px]"
                        >
                          <div className="flex items-baseline justify-between gap-2 border-b border-[#ECE9D8] pb-1">
                            <strong>
                              {entry.author}{' '}
                              <span className="font-normal text-[#434655]">({entry.role})</span>
                            </strong>
                            <span className="text-[11px] text-[#434655] tabular-nums">
                              {entry.createdAt}
                            </span>
                          </div>
                          <p className="mt-1.5 mb-0 whitespace-pre-wrap">{entry.message}</p>
                        </article>
                      ))
                    )}
                  </div>
                </div>
              )}

              {route.kind === 'contact' && (
                <div className="space-y-4">
                  <div className="border-b border-[#C4D3E8] pb-2">
                    <h2 className="m-0 text-[16px] font-bold text-[#003399]">
                      Contact Information
                    </h2>
                    <p className="mt-1 mb-0 text-[12px] text-[#434655]">
                      Direct links and contact channels for {PORTFOLIO.profile.fullName}.
                    </p>
                  </div>

                  <table className="w-full border-collapse border border-[#B5C7DE] text-[12px]">
                    <tbody>
                      <tr className="border-b border-[#D4D0C8]">
                        <th className="w-[120px] bg-[#EEF4FC] px-3 py-2 text-left font-bold text-[#003399]">
                          Email
                        </th>
                        <td className="px-3 py-2">
                          <a
                            href={`mailto:${PORTFOLIO.profile.email}`}
                            className="text-[#003399] underline"
                          >
                            {PORTFOLIO.profile.email}
                          </a>
                          <button
                            type="button"
                            onClick={handleCopyEmail}
                            className="xp-button ml-3 px-2 py-0 text-[11px]"
                          >
                            {copiedEmail ? 'Copied' : 'Copy'}
                          </button>
                        </td>
                      </tr>
                      <tr className="border-b border-[#D4D0C8]">
                        <th className="bg-[#EEF4FC] px-3 py-2 text-left font-bold text-[#003399]">
                          GitHub
                        </th>
                        <td className="px-3 py-2">
                          <a
                            href={PORTFOLIO.profile.githubUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#003399] underline"
                          >
                            {PORTFOLIO.profile.githubUrl}
                          </a>
                        </td>
                      </tr>
                      <tr className="border-b border-[#D4D0C8]">
                        <th className="bg-[#EEF4FC] px-3 py-2 text-left font-bold text-[#003399]">
                          LinkedIn
                        </th>
                        <td className="px-3 py-2">
                          <a
                            href={PORTFOLIO.profile.linkedinUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#003399] underline"
                          >
                            {PORTFOLIO.profile.linkedinUrl}
                          </a>
                        </td>
                      </tr>
                      <tr>
                        <th className="bg-[#EEF4FC] px-3 py-2 text-left font-bold text-[#003399]">
                          Location
                        </th>
                        <td className="px-3 py-2">
                          {PORTFOLIO.profile.location} ({PORTFOLIO.profile.availability})
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => openApp('about-me')}
                      className="xp-button xp-button--primary"
                    >
                      Open About Me
                    </button>
                    <button
                      type="button"
                      onClick={() => openApp('notepad', { filePath: 'C:/Desktop/README_CV.txt' })}
                      className="xp-button"
                    >
                      Open README_CV.txt
                    </button>
                  </div>
                </div>
              )}

              {route.kind === 'not-found' && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <XpIcon name="info" size={24} />
                    <h2 className="m-0 text-[16px] font-bold text-[#191B24]">
                      The page cannot be displayed
                    </h2>
                  </div>
                  <p className="m-0 text-[12px] text-[#434655]">
                    The page at <code className="font-mono">{route.requestedUrl}</code> is not available on this local intranet.
                  </p>
                  <hr className="border-[#D4D0C8]" />
                  <p className="m-0 text-[12px]">Try one of these local portfolio pages:</p>
                  <ul className="m-0 list-disc space-y-1 pl-5 text-[12px]">
                    <li>
                      <button
                        type="button"
                        onClick={() => navigate(HOME_URL)}
                        className="text-[#003399] underline"
                      >
                        http://portfolio.local/home
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => navigate('http://portfolio.local/projects')}
                        className="text-[#003399] underline"
                      >
                        http://portfolio.local/projects
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => navigate('http://portfolio.local/guestbook')}
                        className="text-[#003399] underline"
                      >
                        http://portfolio.local/guestbook
                      </button>
                    </li>
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* IE6 Status Bar */}
      <div className="xp-statusbar justify-between">
        <span className="xp-statusbar-pane flex-1 truncate">
          {isLoading ? `Opening page ${currentUrl}...` : 'Done'}
        </span>
        <span className="xp-statusbar-pane flex items-center gap-1.5">
          <XpIcon name="network" size={13} />
          <span>Local intranet</span>
        </span>
      </div>
    </div>
  );
}
