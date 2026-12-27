import { formatBytes, type VlcMasonryAspect, type VlcVideoItem } from './vlcData';

export interface StoredUploadedVideo {
  id: string;
  title: string;
  subtitle: string;
  collection: string;
  blob: Blob;
  posterDataUrl?: string;
  sizeBytes: number;
  durationSec?: number;
  width?: number;
  height?: number;
  mimeType: string;
  masonryAspect: VlcMasonryAspect;
  tags: string[];
  addedAt: number;
}

const VLC_DB_NAME = 'xp-retro-os-vlc-videos';
const VLC_DB_VERSION = 1;
const VLC_STORE_NAME = 'videos';
const VLC_FAVORITES_STORAGE_KEY = 'xp-retro-os-vlc-favorites';

const objectUrlById = new Map<string, string>();

function openVlcVideoDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(VLC_DB_NAME, VLC_DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(VLC_STORE_NAME)) {
          db.createObjectStore(VLC_STORE_NAME, { keyPath: 'id' });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function getOrCreateObjectUrl(id: string, blob: Blob): string {
  const existing = objectUrlById.get(id);
  if (existing) {
    return existing;
  }
  const url = URL.createObjectURL(blob);
  objectUrlById.set(id, url);
  return url;
}

function revokeObjectUrl(id: string): void {
  const existing = objectUrlById.get(id);
  if (existing) {
    URL.revokeObjectURL(existing);
    objectUrlById.delete(id);
  }
}

function toVlcVideoItem(record: StoredUploadedVideo): VlcVideoItem {
  return {
    id: record.id,
    title: record.title,
    subtitle: record.subtitle,
    collection: record.collection,
    src: getOrCreateObjectUrl(record.id, record.blob),
    posterUrl: record.posterDataUrl,
    sizeBytes: record.sizeBytes,
    durationSec: record.durationSec,
    width: record.width,
    height: record.height,
    mimeType: record.mimeType,
    source: 'upload',
    masonryAspect: record.masonryAspect,
    tags: record.tags,
    addedAt: record.addedAt,
  };
}

function deriveTitleFromFilename(filename: string): string {
  const withoutExt = filename.replace(/\.[^.]+$/, '');
  const spaced = withoutExt.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return spaced || 'Uploaded Video';
}

function pickMasonryAspect(width?: number, height?: number): VlcMasonryAspect {
  if (!width || !height || width <= 0 || height <= 0) {
    return '16/10';
  }
  const ratio = width / height;
  if (ratio < 0.78) return '3/4';
  if (ratio < 0.95) return '4/5';
  if (ratio < 1.4) return '4/3';
  if (ratio > 1.7) return '16/9';
  return '16/10';
}

export function captureVideoPosterFromUrl(
  src: string,
  seekSec?: number,
): Promise<{ posterDataUrl: string; durationSec: number; width: number; height: number } | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined' || !src) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';

    let settled = false;
    let seekAttempted = false;

    const cleanup = () => {
      window.clearTimeout(timeoutId);
      video.onloadedmetadata = null;
      video.onloadeddata = null;
      video.onseeked = null;
      video.onerror = null;
      try {
        video.pause();
        video.removeAttribute('src');
        video.load();
      } catch {
        // Ignore teardown issues on detached media element
      }
    };

    const finish = (
      result: { posterDataUrl: string; durationSec: number; width: number; height: number } | null,
    ) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    };

    const captureFrame = () => {
      const width = video.videoWidth || 0;
      const height = video.videoHeight || 0;
      const durationSec = Number.isFinite(video.duration) ? video.duration : 0;

      if (width <= 0 || height <= 0) {
        finish(null);
        return;
      }

      try {
        const maxWidth = 480;
        const scale = width > maxWidth ? maxWidth / width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          finish(null);
          return;
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const posterDataUrl = canvas.toDataURL('image/jpeg', 0.78);
        finish({ posterDataUrl, durationSec, width, height });
      } catch {
        finish(null);
      }
    };

    const timeoutId = window.setTimeout(() => {
      if (video.readyState >= 2 && video.videoWidth > 0) {
        captureFrame();
      } else {
        finish(null);
      }
    }, 8000);

    video.onloadedmetadata = () => {
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      let targetTime = 0;

      if (typeof seekSec === 'number' && Number.isFinite(seekSec) && seekSec >= 0) {
        targetTime = duration > 0 ? Math.min(seekSec, Math.max(0, duration - 0.1)) : seekSec;
      } else if (duration > 1.5) {
        targetTime = Math.min(duration * 0.2, 12);
      } else if (duration > 0.2) {
        targetTime = duration * 0.25;
      }

      if (targetTime > 0.05) {
        seekAttempted = true;
        try {
          video.currentTime = targetTime;
        } catch {
          seekAttempted = false;
        }
      }
    };

    video.onseeked = () => {
      captureFrame();
    };

    video.onloadeddata = () => {
      if (!seekAttempted) {
        captureFrame();
      }
    };

    video.onerror = () => {
      finish(null);
    };

    video.src = src;
  });
}

export async function loadUploadedVideos(): Promise<VlcVideoItem[]> {
  const db = await openVlcVideoDb();
  if (!db) return [];

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(VLC_STORE_NAME, 'readonly');
      const store = tx.objectStore(VLC_STORE_NAME);
      const req = store.getAll();

      req.onsuccess = () => {
        db.close();
        const records = (req.result as StoredUploadedVideo[] | undefined) ?? [];
        const sorted = [...records].sort((a, b) => b.addedAt - a.addedAt);
        resolve(sorted.map(toVlcVideoItem));
      };
      req.onerror = () => {
        db.close();
        resolve([]);
      };
    } catch {
      db.close();
      resolve([]);
    }
  });
}

export async function saveUploadedVideo(file: File): Promise<VlcVideoItem> {
  const id = `upload-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const title = deriveTitleFromFilename(file.name);
  const mimeType = file.type || 'video/mp4';
  const sizeBytes = file.size;
  const addedAt = Date.now();
  const objectUrl = getOrCreateObjectUrl(id, file);

  const probe = await captureVideoPosterFromUrl(objectUrl);
  const width = probe?.width;
  const height = probe?.height;
  const durationSec = probe?.durationSec;
  const posterDataUrl = probe?.posterDataUrl;

  const resolutionTag =
    height && height >= 1080
      ? '1080p'
      : height && height >= 720
        ? '720p'
        : height && height > 0
          ? `${height}p`
          : null;

  const tags = resolutionTag ? ['Upload', resolutionTag] : ['Upload'];
  const subtitle = resolutionTag
    ? `Local ${resolutionTag}, ${formatBytes(sizeBytes)}`
    : `Local Upload, ${formatBytes(sizeBytes)}`;

  const record: StoredUploadedVideo = {
    id,
    title,
    subtitle,
    collection: 'Uploads',
    blob: file,
    posterDataUrl,
    sizeBytes,
    durationSec,
    width,
    height,
    mimeType,
    masonryAspect: pickMasonryAspect(width, height),
    tags,
    addedAt,
  };

  const db = await openVlcVideoDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(VLC_STORE_NAME, 'readwrite');
        const store = tx.objectStore(VLC_STORE_NAME);
        store.put(record);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          resolve();
        };
        tx.onabort = () => {
          db.close();
          resolve();
        };
      } catch {
        db.close();
        resolve();
      }
    });
  }

  return toVlcVideoItem(record);
}

export async function deleteUploadedVideo(id: string): Promise<void> {
  revokeObjectUrl(id);

  const db = await openVlcVideoDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(VLC_STORE_NAME, 'readwrite');
      const store = tx.objectStore(VLC_STORE_NAME);
      store.delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
      tx.onabort = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function clearAllUploadedVideos(): Promise<void> {
  for (const url of objectUrlById.values()) {
    URL.revokeObjectURL(url);
  }
  objectUrlById.clear();

  const db = await openVlcVideoDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(VLC_STORE_NAME, 'readwrite');
      const store = tx.objectStore(VLC_STORE_NAME);
      store.clear();
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
      tx.onabort = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export function loadVlcFavorites(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(VLC_FAVORITES_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(new Set(parsed.filter((item): item is string => typeof item === 'string')));
  } catch {
    return [];
  }
}

export function saveVlcFavorites(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    const unique = Array.from(new Set(ids.filter((item) => typeof item === 'string')));
    window.localStorage.setItem(VLC_FAVORITES_STORAGE_KEY, JSON.stringify(unique));
  } catch {
    // Ignore storage quota or private browsing restrictions
  }
}
