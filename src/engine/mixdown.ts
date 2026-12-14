import type { Project } from '../types';
import { speedOf } from '../lib/clip';
import { getMediaBlob } from '../lib/storage';

/** Render every audible clip into one stereo buffer with Web Audio, offline. */
export async function mixdown(p: Project, duration: number, rate = 48000, channels = 2): Promise<AudioBuffer | null> {
  const ctx = new OfflineAudioContext(channels, Math.max(1, Math.ceil(duration * rate)), rate);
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
