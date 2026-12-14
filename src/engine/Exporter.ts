import {
  Output, Mp4OutputFormat, WebMOutputFormat, BufferTarget, CanvasSource, AudioBufferSource,
  canEncodeVideo, canEncodeAudio, QUALITY_MEDIUM, QUALITY_HIGH, QUALITY_VERY_HIGH,
} from 'mediabunny';
import { RESOLUTIONS, type Clip, type MediaItem, type Project } from '../types';
import { projectDuration } from '../store';
import { sourceTime, speedOf } from '../lib/clip';
import { getMediaBlob, getMediaUrl } from '../lib/storage';
import { Compositor } from './Compositor';
import { TextRenderer } from './TextRenderer';
import { collectLayers } from './layers';

export interface ExportOptions {
  short: 720 | 1080 | 2160; // short side in pixels
  fps: 24 | 30 | 60;
  quality: 'medium' | 'high' | 'very_high';
}

export interface ExportResult { blob: Blob; ext: 'mp4' | 'webm'; width: number; height: number; seconds: number }

export type Progress = (fraction: number, stage: string) => void;

const QUALITY = { medium: QUALITY_MEDIUM, high: QUALITY_HIGH, very_high: QUALITY_VERY_HIGH };
const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

export async function exportProject(p: Project, opts: ExportOptions, onProgress: Progress, signal: AbortSignal): Promise<ExportResult> {
  const t0 = performance.now();
  const duration = projectDuration(p);
  if (duration <= 0) throw new Error('The timeline is empty');
  const [W, H] = RESOLUTIONS[p.aspect];
  const k = opts.short / Math.min(W, H);
  const width = even(W * k), height = even(H * k);

  // Pick container + codecs the browser can actually encode
  const quality = QUALITY[opts.quality];
  const mp4 = await canEncodeVideo('avc', { width, height, quality, frameRate: opts.fps });
  const videoCodec = mp4 ? 'avc' : 'vp9';
  const audioCodec = mp4 ? ((await canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48000 })) ? 'aac' : 'opus') : 'opus';
  if (!mp4 && !(await canEncodeVideo('vp9', { width, height }))) throw new Error('This browser cannot encode video. Try a recent Chrome or Edge.');

  onProgress(0, 'Mixing audio');
  const audio = await mixdown(p, duration);
  if (signal.aborted) throw new DOMException('Cancelled', 'AbortError');

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const compositor = new Compositor(canvas);
  const text = new TextRenderer();
  const sources = new ExportSources(p);
  await sources.loadImages();

  const target = new BufferTarget();
  const output = new Output({ format: mp4 ? new Mp4OutputFormat({ fastStart: 'in-memory' }) : new WebMOutputFormat(), target });
  const video = new CanvasSource(canvas, { codec: videoCodec, quality, keyFrameInterval: 2 });
  output.addVideoTrack(video, { frameRate: opts.fps });
  const audioSrc = audio ? new AudioBufferSource({ codec: audioCodec, quality }) : null;
  if (audioSrc) output.addAudioTrack(audioSrc);
  await output.start();

  try {
    if (audioSrc && audio) await audioSrc.add(audio);
    const frames = Math.ceil(duration * opts.fps);
    for (let i = 0; i < frames; i++) {
      if (signal.aborted) throw new DOMException('Cancelled', 'AbortError');
      const t = i / opts.fps;
      await sources.prepare(t);
      const layers = collectLayers(p, t, W, H, { video: (c) => sources.video(c), image: (m) => sources.image(m), text });
      compositor.render(layers, W, H);
      await video.add(t, 1 / opts.fps);
      if (i % 3 === 0) onProgress(i / frames, `Rendering frame ${i + 1} of ${frames}`);
    }
    onProgress(1, 'Finishing file');
    await output.finalize();
  } catch (e) {
    await output.cancel().catch(() => {});
    throw e;
  } finally {
    sources.dispose();
  }
  const blob = new Blob([target.buffer!], { type: mp4 ? 'video/mp4' : 'video/webm' });
  return { blob, ext: mp4 ? 'mp4' : 'webm', width, height, seconds: (performance.now() - t0) / 1000 };
}

/** Hidden media elements that are seeked to the exact frame for each output frame. */
class ExportSources {
  private videos = new Map<string, HTMLVideoElement>();
  private images = new Map<string, HTMLImageElement>();
  private p: Project;
  constructor(p: Project) { this.p = p; }

  async loadImages() {
    for (const m of this.p.media.filter((m) => m.kind === 'image')) {
      const img = new Image();
      img.src = (await getMediaUrl(m.id))!;
      await img.decode();
      this.images.set(m.id, img);
    }
  }

  private async element(clip: Clip): Promise<HTMLVideoElement> {
    let el = this.videos.get(clip.id);
    if (el) return el;
    el = document.createElement('video');
    el.muted = true;
    el.preload = 'auto';
    el.playsInline = true;
    el.src = (await getMediaUrl(clip.mediaId))!;
    this.videos.set(clip.id, el);
    if (el.readyState < 2) await once(el, 'loadeddata');
    return el;
  }

  async prepare(t: number) {
    const jobs: Promise<void>[] = [];
    for (const track of this.p.tracks) {
      if (track.kind !== 'video' || track.hidden) continue;
      for (const clip of track.clips) {
        if (clip.text || t < clip.start || t >= clip.start + clip.duration) continue;
        const m = this.p.media.find((m) => m.id === clip.mediaId);
        if (m?.kind !== 'video') continue;
        jobs.push((async () => {
          const el = await this.element(clip);
          const target = Math.min(m.duration - 0.001, sourceTime(clip, t));
          if (Math.abs(el.currentTime - target) < 0.0005) return;
          el.currentTime = target;
          await once(el, 'seeked');
        })());
      }
    }
    await Promise.all(jobs);
  }

  video(clip: Clip) { return this.videos.get(clip.id); }
  image(m: MediaItem) { return this.images.get(m.id); }

  dispose() {
    for (const el of this.videos.values()) { el.removeAttribute('src'); el.load(); }
    this.videos.clear();
  }
}

function once(el: HTMLMediaElement, ev: string) {
  return new Promise<void>((res, rej) => {
    const ok = () => { cleanup(); res(); };
    const bad = () => { cleanup(); rej(new Error('Could not read a video file during export')); };
    const cleanup = () => { el.removeEventListener(ev, ok); el.removeEventListener('error', bad); };
    el.addEventListener(ev, ok);
    el.addEventListener('error', bad);
  });
}

/** Render every audible clip into one stereo buffer with Web Audio, offline. */
async function mixdown(p: Project, duration: number): Promise<AudioBuffer | null> {
  const rate = 48000;
  const ctx = new OfflineAudioContext(2, Math.ceil(duration * rate), rate);
  const decoded = new Map<string, AudioBuffer | null>();
  let any = false;
  for (const track of p.tracks) {
    if (track.muted) continue;
    for (const clip of track.clips) {
      const m = p.media.find((m) => m.id === clip.mediaId);
      if (clip.text || !m || m.kind === 'image') continue;
      if (!decoded.has(m.id)) {
        const blob = await getMediaBlob(m.id);
        decoded.set(m.id, blob ? await ctx.decodeAudioData(await blob.arrayBuffer()).catch(() => null) : null);
      }
      const buf = decoded.get(m.id);
      if (!buf) continue; // video without an audio track
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = speedOf(clip);
      const gain = ctx.createGain();
      const vol = clip.volume ?? 1;
      const end = clip.start + clip.duration;
      gain.gain.setValueAtTime(clip.fadeIn ? 0 : vol, clip.start);
      if (clip.fadeIn) gain.gain.linearRampToValueAtTime(vol, clip.start + clip.fadeIn);
      if (clip.fadeOut) {
        gain.gain.setValueAtTime(vol, end - clip.fadeOut);
        gain.gain.linearRampToValueAtTime(0, end);
      }
      src.connect(gain).connect(ctx.destination);
      src.start(clip.start, clip.in, clip.duration * speedOf(clip));
      any = true;
    }
  }
  return any ? ctx.startRendering() : null;
}
