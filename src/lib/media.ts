import { nanoid } from 'nanoid';
import type { MediaItem, MediaKind } from '../types';
import { saveMediaBlob } from './storage';

function kindOf(file: File): MediaKind | null {
  if (file.type.startsWith('video/')) return 'video';
  if (file.type.startsWith('audio/')) return 'audio';
  if (file.type.startsWith('image/')) return 'image';
  return null;
}

function thumbFrom(src: CanvasImageSource, w: number, h: number) {
  const c = document.createElement('canvas');
  const s = 160 / Math.max(w, h);
  c.width = Math.round(w * s);
  c.height = Math.round(h * s);
  c.getContext('2d')!.drawImage(src, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.7);
}

export async function importFile(file: File): Promise<MediaItem | null> {
  const kind = kindOf(file);
  if (!kind) return null;
  const id = nanoid(10);
  const url = URL.createObjectURL(file);
  const item: MediaItem = { id, name: file.name, kind, duration: 5 };

  if (kind === 'image') {
    const img = new Image();
    img.src = url;
    await img.decode();
    item.width = img.naturalWidth;
    item.height = img.naturalHeight;
    item.thumb = thumbFrom(img, img.naturalWidth, img.naturalHeight);
  } else {
    const el = document.createElement(kind === 'video' ? 'video' : 'audio');
    el.preload = 'metadata';
    el.muted = true;
    el.src = url;
    await new Promise<void>((res, rej) => {
      el.onloadedmetadata = () => res();
      el.onerror = () => rej(new Error('Cannot read ' + file.name));
    });
    if (!isFinite(el.duration)) {
      // some WebM files report Infinity until seeked to the end
      el.currentTime = 1e7;
      await new Promise((r) => (el.ondurationchange = r));
      el.currentTime = 0;
    }
    item.duration = el.duration;
    if (el instanceof HTMLVideoElement) {
      item.width = el.videoWidth;
      item.height = el.videoHeight;
      el.currentTime = Math.min(1, el.duration / 2);
      await new Promise((r) => (el.onseeked = r));
      item.thumb = thumbFrom(el, el.videoWidth, el.videoHeight);
    }
  }
  URL.revokeObjectURL(url);
  await saveMediaBlob(id, file);
  return item;
}
