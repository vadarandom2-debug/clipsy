import type { Clip, MediaItem } from '../types';
import { cachedMediaUrl, getMediaUrl } from '../lib/storage';

export type AVElement = HTMLVideoElement | HTMLAudioElement;

/** One media element per clip (so cuts of the same file can preroll independently), one image per media item. */
export class MediaPool {
  private av = new Map<string, AVElement>();
  private images = new Map<string, HTMLImageElement>();
  onFrameReady: () => void = () => {};

  /** Resolve object URLs for all media up front; returns once they exist. */
  async preload(media: MediaItem[]) {
    await Promise.all(media.map((m) => getMediaUrl(m.id)));
  }

  element(clip: Clip, media: MediaItem): AVElement | null {
    let el = this.av.get(clip.id);
    if (el) return el;
    const url = cachedMediaUrl(media.id);
    if (!url) return null;
    el = document.createElement(media.kind === 'audio' ? 'audio' : 'video');
    el.preload = 'auto';
    el.crossOrigin = 'anonymous';
    if (el instanceof HTMLVideoElement) el.playsInline = true;
    el.src = url;
    el.addEventListener('seeked', () => this.onFrameReady());
    el.addEventListener('loadeddata', () => this.onFrameReady());
    this.av.set(clip.id, el);
    return el;
  }

  existing(clipId: string) {
    return this.av.get(clipId);
  }

  image(media: MediaItem): HTMLImageElement | null {
    let img = this.images.get(media.id);
    if (img) return img.complete && img.naturalWidth ? img : null;
    const url = cachedMediaUrl(media.id);
    if (!url) return null;
    img = new Image();
    img.onload = () => this.onFrameReady();
    img.src = url;
    this.images.set(media.id, img);
    return null;
  }

  /** Drop elements for clips that no longer exist. */
  gc(liveClipIds: Set<string>, onRemove: (el: AVElement) => void) {
    for (const [id, el] of this.av) {
      if (liveClipIds.has(id)) continue;
      el.pause();
      onRemove(el);
      el.removeAttribute('src');
      el.load();
      this.av.delete(id);
    }
  }

  all() {
    return this.av.entries();
  }
}
