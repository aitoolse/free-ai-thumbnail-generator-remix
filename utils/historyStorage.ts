import { HistoryEntry } from '../types';

const HISTORY_STORAGE_KEY = 'free_ai_thumbnail_history_v1';
const MAX_HISTORY_ITEMS = 12;

export function downscaleImageDataUrl(
  dataUrl: string,
  maxWidth: number,
  mimeType: 'image/jpeg' | 'image/png' = 'image/jpeg',
  quality = 0.75
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      if (!w || !h) {
        resolve(dataUrl);
        return;
      }
      const scale = Math.min(1, maxWidth / w);
      const tw = Math.max(1, Math.round(w * scale));
      const th = Math.max(1, Math.round(h * scale));
      const canvas = document.createElement('canvas');
      canvas.width = tw;
      canvas.height = th;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, tw, th);
      resolve(
        mimeType === 'image/png'
          ? canvas.toDataURL('image/png')
          : canvas.toDataURL('image/jpeg', quality)
      );
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export function loadThumbnailHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, MAX_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

export function persistThumbnailHistory(entries: HistoryEntry[]): HistoryEntry[] {
  let trimmed = entries.slice(0, MAX_HISTORY_ITEMS);
  while (trimmed.length >= 0) {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(trimmed));
      return trimmed;
    } catch {
      if (trimmed.length === 0) break;
      trimmed = trimmed.slice(0, trimmed.length - 1);
    }
  }
  return trimmed;
}
