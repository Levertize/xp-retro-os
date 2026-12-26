export interface StoredRawWallpaper {
  id: 'active';
  blob?: Blob;
  dataUrl?: string;
  name?: string;
  width?: number;
  height?: number;
  sizeBytes?: number;
  updatedAt: number;
}

const WALLPAPER_DB_NAME = 'xp-retro-os-wallpaper';
const WALLPAPER_DB_VERSION = 1;
const WALLPAPER_STORE_NAME = 'wallpaper';

function openWallpaperDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(WALLPAPER_DB_NAME, WALLPAPER_DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(WALLPAPER_STORE_NAME)) {
          db.createObjectStore(WALLPAPER_STORE_NAME, { keyPath: 'id' });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadRawWallpaper(): Promise<StoredRawWallpaper | null> {
  const db = await openWallpaperDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(WALLPAPER_STORE_NAME, 'readonly');
      const store = tx.objectStore(WALLPAPER_STORE_NAME);
      const req = store.get('active');

      req.onsuccess = () => {
        db.close();
        resolve((req.result as StoredRawWallpaper | undefined) ?? null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function saveRawWallpaper(entry: Omit<StoredRawWallpaper, 'id' | 'updatedAt'>): Promise<void> {
  const db = await openWallpaperDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(WALLPAPER_STORE_NAME, 'readwrite');
      const store = tx.objectStore(WALLPAPER_STORE_NAME);
      const record: StoredRawWallpaper = {
        id: 'active',
        ...entry,
        updatedAt: Date.now(),
      };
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

export async function clearRawWallpaper(): Promise<void> {
  const db = await openWallpaperDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(WALLPAPER_STORE_NAME, 'readwrite');
      const store = tx.objectStore(WALLPAPER_STORE_NAME);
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

export function probeImageDimensions(url: string): Promise<{ width: number; height: number } | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}
