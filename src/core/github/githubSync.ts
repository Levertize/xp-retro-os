import { create } from 'zustand';

export interface GitHubUserSummary {
  login: string;
  publicRepos: number;
  followers: number;
  following: number;
  updatedAt: string;
}

export interface GitHubRepoSummary {
  name: string;
  fullName: string;
  stars: number;
  forks: number;
  language: string | null;
  pushedAt: string;
  htmlUrl: string;
  homepage: string | null;
}

interface CachedGitHubPayload {
  fetchedAt: number;
  user: GitHubUserSummary;
  repos: Record<string, GitHubRepoSummary>;
}

export type GitHubSyncStatus = 'idle' | 'loading' | 'live' | 'cached' | 'offline';

const GITHUB_USERNAME = 'Levertize';
const CACHE_KEY = 'xp-retro-os:github-cache-v1';
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

function readCache(): CachedGitHubPayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedGitHubPayload;
    if (!parsed || typeof parsed.fetchedAt !== 'number' || !parsed.user || !parsed.repos) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(payload: CachedGitHubPayload): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function extractRepoSlugFromUrl(repoUrl: string): string | null {
  try {
    const parsed = new URL(repoUrl);
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (parts.length >= 2) {
      return parts[1].toLowerCase();
    }
  } catch {
    // ignore malformed URL
  }
  return null;
}

export function formatRelativeDate(isoDate: string): string {
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return isoDate;
  const diffDays = Math.max(0, Math.floor((Date.now() - ts) / (1000 * 60 * 60 * 24)));
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return '1 day ago';
  if (diffDays < 30) return `${diffDays} days ago`;
  return new Date(ts).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export interface GitHubStatsState {
  status: GitHubSyncStatus;
  fetchedAt: number | null;
  user: GitHubUserSummary | null;
  repos: Record<string, GitHubRepoSummary>;
  syncGithubStats: (force?: boolean) => Promise<void>;
  getRepoByUrl: (repoUrl: string) => GitHubRepoSummary | null;
}

let inFlightPromise: Promise<void> | null = null;

export const useGithubStatsStore = create<GitHubStatsState>((set, get) => ({
  status: 'idle',
  fetchedAt: null,
  user: null,
  repos: {},

  syncGithubStats: async (force = false) => {
    if (typeof window === 'undefined') return;
    if (inFlightPromise && !force) return inFlightPromise;

    const cached = readCache();
    if (cached && !force && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
      set({
        status: 'cached',
        fetchedAt: cached.fetchedAt,
        user: cached.user,
        repos: cached.repos,
      });
      return;
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      if (cached) {
        set({
          status: 'cached',
          fetchedAt: cached.fetchedAt,
          user: cached.user,
          repos: cached.repos,
        });
      } else {
        set({ status: 'offline' });
      }
      return;
    }

    set({ status: 'loading' });

    const run = async () => {
      try {
        const controller = new AbortController();
        const timeoutId = window.setTimeout(() => controller.abort(), 7000);

        const [userRes, reposRes] = await Promise.all([
          fetch(`https://api.github.com/users/${GITHUB_USERNAME}`, {
            headers: { Accept: 'application/vnd.github+json' },
            signal: controller.signal,
          }),
          fetch(
            `https://api.github.com/users/${GITHUB_USERNAME}/repos?per_page=100&sort=pushed`,
            {
              headers: { Accept: 'application/vnd.github+json' },
              signal: controller.signal,
            },
          ),
        ]);

        window.clearTimeout(timeoutId);

        if (!userRes.ok || !reposRes.ok) {
          throw new Error(`GitHub API HTTP ${userRes.status}/${reposRes.status}`);
        }

        const userJson = (await userRes.json()) as {
          login?: string;
          public_repos?: number;
          followers?: number;
          following?: number;
          updated_at?: string;
        };
        const reposJson = (await reposRes.json()) as Array<{
          name?: string;
          full_name?: string;
          stargazers_count?: number;
          forks_count?: number;
          language?: string | null;
          pushed_at?: string;
          html_url?: string;
          homepage?: string | null;
        }>;

        const user: GitHubUserSummary = {
          login: userJson.login ?? GITHUB_USERNAME,
          publicRepos: Number(userJson.public_repos ?? 0),
          followers: Number(userJson.followers ?? 0),
          following: Number(userJson.following ?? 0),
          updatedAt: userJson.updated_at ?? new Date().toISOString(),
        };

        const repos: Record<string, GitHubRepoSummary> = {};
        for (const item of reposJson) {
          if (!item.name) continue;
          repos[item.name.toLowerCase()] = {
            name: item.name,
            fullName: item.full_name ?? `${GITHUB_USERNAME}/${item.name}`,
            stars: Number(item.stargazers_count ?? 0),
            forks: Number(item.forks_count ?? 0),
            language: item.language ?? null,
            pushedAt: item.pushed_at ?? '',
            htmlUrl: item.html_url ?? `https://github.com/${GITHUB_USERNAME}/${item.name}`,
            homepage: item.homepage || null,
          };
        }

        const payload: CachedGitHubPayload = {
          fetchedAt: Date.now(),
          user,
          repos,
        };
        writeCache(payload);

        set({
          status: 'live',
          fetchedAt: payload.fetchedAt,
          user,
          repos,
        });
      } catch {
        if (cached) {
          set({
            status: 'cached',
            fetchedAt: cached.fetchedAt,
            user: cached.user,
            repos: cached.repos,
          });
        } else {
          set({ status: 'offline' });
        }
      } finally {
        inFlightPromise = null;
      }
    };

    inFlightPromise = run();
    return inFlightPromise;
  },

  getRepoByUrl: (repoUrl) => {
    const slug = extractRepoSlugFromUrl(repoUrl);
    if (!slug) return null;
    return get().repos[slug] ?? null;
  },
}));
