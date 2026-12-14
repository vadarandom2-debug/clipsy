import { useEditor, projectDuration } from '../store';
import { DEFAULT_TRANSFORM, RESOLUTIONS, type Project } from '../types';
import { Compositor, type Layer } from './Compositor';
import { MediaPool } from './MediaPool';
import { AudioMixer } from './AudioMixer';

const PREROLL = 1.5; // seconds: start seeking upcoming clips this early
const DRIFT = 0.15; // seconds of allowed A/V drift before a corrective seek

/**
 * Drives playback: owns the clock, keeps media elements in sync with the
 * playhead, mixes audio and composites the frame every animation frame.
 */
export class Engine {
  readonly compositor: Compositor;
  readonly pool = new MediaPool();
  readonly mixer = new AudioMixer();
  private raf = 0;
  private last = 0;
  private dirty = true;
  private unsub: () => void;
  private preloaded = new Set<string>();
  stats = { fps: 0, frames: 0, since: 0 };

  constructor(canvas: HTMLCanvasElement) {
    this.compositor = new Compositor(canvas);
    this.pool.onFrameReady = () => (this.dirty = true);
    this.unsub = useEditor.subscribe((s, prev) => {
      if (s.project !== prev.project || s.time !== prev.time) this.dirty = true;
      if (s.project.media !== prev.project.media) this.preload(s.project);
      if (s.playing && !prev.playing) {
        this.mixer.start();
        const end = projectDuration(s.project);
        if (s.time >= end - 0.01) useEditor.getState().setTime(0); // replay from the start
      }
    });
    this.preload(useEditor.getState().project);
    this.raf = requestAnimationFrame(this.tick);
  }

  private async preload(p: Project) {
    const missing = p.media.filter((m) => !this.preloaded.has(m.id));
    if (!missing.length) return;
    await this.pool.preload(missing);
    missing.forEach((m) => this.preloaded.add(m.id));
    this.dirty = true;
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.unsub();
    this.pool.gc(new Set(), (el) => this.mixer.remove(el));
  }

  private tick = (now: number) => {
    this.raf = requestAnimationFrame(this.tick);
    const st = useEditor.getState();
    const dt = this.last ? (now - this.last) / 1000 : 0;
    this.last = now;
    let t = st.time;

    if (st.playing) {
      const end = projectDuration(st.project);
      t = Math.min(end, t + Math.min(dt, 0.1));
      if (t >= end) { st.setPlaying(false); }
      st.setTime(t);
    }

    this.sync(st.project, t, st.playing);

    if (st.playing || this.dirty) {
      this.dirty = false;
      this.render(st.project, t);
      this.countFrame(now);
    }
  };

  private countFrame(now: number) {
    const s = this.stats;
    s.frames++;
    if (now - s.since > 1000) { s.fps = Math.round((s.frames * 1000) / (now - s.since)); s.frames = 0; s.since = now; }
  }

  private sync(p: Project, t: number, playing: boolean) {
    const live = new Set<string>();
    for (const track of p.tracks) {
      for (const clip of track.clips) {
        const media = p.media.find((m) => m.id === clip.mediaId);
        if (!media || media.kind === 'image') continue;
        live.add(clip.id);
        const active = t >= clip.start && t < clip.start + clip.duration;
        const ahead = clip.start - t;
        const upcoming = ahead > 0 && ahead <= PREROLL;
        if (!active && !upcoming) {
          const el = this.pool.existing(clip.id);
          if (el && !el.paused) el.pause();
          continue;
        }
        const el = this.pool.element(clip, media);
        if (!el) continue;
        this.mixer.setVolume(el, track.muted ? 0 : clip.volume ?? 1);

        if (upcoming) {
          // preroll: park the element on its first frame so the cut is instant
          if (!el.paused) el.pause();
          if (!el.seeking && Math.abs(el.currentTime - clip.in) > 0.05) el.currentTime = clip.in;
          continue;
        }
        const local = clip.in + (t - clip.start);
        if (playing) {
          if (el.paused) {
            if (Math.abs(el.currentTime - local) > 0.05) el.currentTime = local;
            el.play().catch(() => {});
          } else if (!el.seeking && Math.abs(el.currentTime - local) > DRIFT) {
            el.currentTime = local;
          }
        } else {
          if (!el.paused) el.pause();
          if (!el.seeking && Math.abs(el.currentTime - local) > 1 / 60) el.currentTime = local;
        }
      }
    }
    this.pool.gc(live, (el) => this.mixer.remove(el));
  }

  private render(p: Project, t: number) {
    const [W, H] = RESOLUTIONS[p.aspect];
    this.compositor.resize(W, H);
    const layers: Layer[] = [];
    // tracks[0] is the top layer, so draw from the end
    for (let i = p.tracks.length - 1; i >= 0; i--) {
      const track = p.tracks[i];
      if (track.kind !== 'video' || track.hidden) continue;
      for (const clip of track.clips) {
        if (t < clip.start || t >= clip.start + clip.duration) continue;
        const media = p.media.find((m) => m.id === clip.mediaId);
        if (!media) continue;
        const transform = clip.transform ?? DEFAULT_TRANSFORM;
        if (media.kind === 'image') {
          const img = this.pool.image(media);
          if (img) layers.push({ source: img, key: img, width: img.naturalWidth, height: img.naturalHeight, transform });
        } else {
          const el = this.pool.existing(clip.id) as HTMLVideoElement | undefined;
          if (el && el.readyState >= 2) layers.push({ source: el, key: el, width: el.videoWidth, height: el.videoHeight, transform });
        }
      }
    }
    this.compositor.render(layers);
  }
}
