/**
 * Client-side image compression, IndexedDB video blob storage,
 * and offline-capable saved products + low-data settings persistence.
 */

import { ProductClip } from '../types/sophia';

const DB_NAME = 'sophia-media-db';
const VIDEO_STORE = 'clipVideos';
const SAVED_CLIPS_STORAGE_KEY = 'sophia-offline-saved-clips-v1';
const LOW_DATA_STORAGE_KEY = 'sophia-low-data-mode-v1';

export interface OfflineSavedEntry {
  clip: ProductClip;
  vendorName: string;
  vendorNeighborhood: string;
  savedAtMs: number;
}

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(VIDEO_STORE)) {
        db.createObjectStore(VIDEO_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open media DB'));
  });
}

export async function saveClipVideoBlob(clipId: string, blob: Blob): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(VIDEO_STORE, 'readwrite');
      tx.objectStore(VIDEO_STORE).put(blob, clipId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Non-fatal fallback: object URL still plays in active session
  }
}

export async function loadClipVideoUrl(clipId: string): Promise<string | null> {
  try {
    const db = await openMediaDb();
    const blob = await new Promise<Blob | undefined>((resolve, reject) => {
      const tx = db.transaction(VIDEO_STORE, 'readonly');
      const req = tx.objectStore(VIDEO_STORE).get(clipId);
      req.onsuccess = () => resolve(req.result as Blob | undefined);
      req.onerror = () => reject(req.error);
    });
    if (blob instanceof Blob) {
      return URL.createObjectURL(blob);
    }
    return null;
  } catch {
    return null;
  }
}

export async function deleteClipVideoBlob(clipId: string): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(VIDEO_STORE, 'readwrite');
      tx.objectStore(VIDEO_STORE).delete(clipId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export function loadLowDataModePreference(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(LOW_DATA_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveLowDataModePreference(enabled: boolean): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(LOW_DATA_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

export function loadOfflineSavedEntries(): OfflineSavedEntry[] {
  try {
    if (typeof window === 'undefined') return [];
    const raw = window.localStorage.getItem(SAVED_CLIPS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is OfflineSavedEntry =>
        Boolean(entry && entry.clip && typeof entry.clip.id === 'string')
    );
  } catch {
    return [];
  }
}

export function saveOfflineSavedEntries(entries: OfflineSavedEntry[]): void {
  try {
    if (typeof window === 'undefined') return;
    // Strip transient blob: URLs while preserving thumbnails and essential metadata for offline view
    const compact = entries.slice(0, 60).map((entry) => ({
      ...entry,
      clip: {
        ...entry.clip,
        saved: true,
        videoUrl:
          entry.clip.videoUrl && !entry.clip.videoUrl.startsWith('blob:')
            ? entry.clip.videoUrl
            : undefined,
        photoUrls: entry.clip.photoUrls?.slice(0, 1),
      },
    }));
    window.localStorage.setItem(SAVED_CLIPS_STORAGE_KEY, JSON.stringify(compact));
  } catch {
    // ignore quota errors
  }
}

export function compressImageFile(
  file: File,
  maxDimension = 720,
  quality = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (JPG, PNG, or WebP).'));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not process image.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error('Could not read image file.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Could not load image file.'));
    reader.readAsDataURL(file);
  });
}
