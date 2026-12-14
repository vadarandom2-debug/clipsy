import { DEFAULT_TRANSFORM, type Clip, type MediaItem, type Project } from '../types';
import { fadeAt } from '../lib/clip';
import { animAt } from '../lib/anim';
import type { Layer } from './Compositor';
import type { TextRenderer } from './TextRenderer';

export interface LayerSources {
  video: (clip: Clip, media: MediaItem) => HTMLVideoElement | null | undefined;
  image: (media: MediaItem) => HTMLImageElement | null | undefined;
  text: TextRenderer;
}

/** Everything visible at time t, bottom layer first, in project (logical) pixels W×H. */
export function collectLayers(p: Project, t: number, W: number, H: number, src: LayerSources): Layer[] {
  const layers: Layer[] = [];
  // tracks[0] is the top layer, so draw from the end
  for (let i = p.tracks.length - 1; i >= 0; i--) {
    const track = p.tracks[i];
    if (track.kind !== 'video' || track.hidden) continue;
    for (const clip of track.clips) {
      if (t < clip.start || t >= clip.start + clip.duration) continue;
      const base = clip.transform ?? DEFAULT_TRANSFORM;
      const fx = animAt(clip, t, W, H);
      const transform = { x: base.x + fx.dx, y: base.y + fx.dy, scale: base.scale * fx.scale, rotation: base.rotation + fx.rot, opacity: base.opacity * fadeAt(clip, t) * fx.opacity };
      const common = { transform, fx, filter: clip.filter, chroma: clip.chroma, blend: clip.blend, clipId: clip.id };
      if (clip.text) {
        const cv = src.text.get(clip.id, clip.text, W);
        // text is drawn at its natural pixel size: undo the compositor's fit-to-frame
        const fit = Math.min(W / cv.width, H / cv.height);
        layers.push({ ...common, source: cv, key: cv, width: cv.width, height: cv.height, transform: { ...transform, scale: transform.scale / fit } });
        continue;
      }
      const media = p.media.find((m) => m.id === clip.mediaId);
      if (!media) continue;
      if (media.kind === 'image') {
        const img = src.image(media);
        if (img) layers.push({ ...common, source: img, key: img, width: img.naturalWidth, height: img.naturalHeight });
      } else {
        const el = src.video(clip, media);
        if (el && el.readyState >= 2) layers.push({ ...common, source: el, key: el, width: el.videoWidth, height: el.videoHeight });
      }
    }
  }
  return layers;
}
