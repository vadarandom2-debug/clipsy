import type { Clip, MediaItem } from '../types';

export const speedOf = (c: Clip) => c.speed ?? 1;

/** Source time (seconds into the media file) at timeline time t. */
export const sourceTime = (c: Clip, t: number) => c.in + (t - c.start) * speedOf(c);

/** Clips with no fixed source length (images, text) can be stretched freely. */
export const isStill = (c: Clip, m?: MediaItem) => !!c.text || !m || m.kind === 'image';

/** Longest timeline duration this clip may have from its current in-point. */
export const maxDuration = (c: Clip, m?: MediaItem) => (isStill(c, m) ? 3600 : (m!.duration - c.in) / speedOf(c));

/** Fade multiplier 0..1 at timeline time t. */
export function fadeAt(c: Clip, t: number) {
  let f = 1;
  if (c.fadeIn) f = Math.min(f, (t - c.start) / c.fadeIn);
  if (c.fadeOut) f = Math.min(f, (c.start + c.duration - t) / c.fadeOut);
  return Math.max(0, Math.min(1, f));
}
