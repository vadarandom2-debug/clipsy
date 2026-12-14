import { getMediaBlob } from './storage';
import { mixdown } from '../engine/mixdown';
import type { Project } from '../types';

/** 16-bit PCM WAV from an AudioBuffer. */
export function toWav(buf: AudioBuffer): Blob {
  const ch = buf.numberOfChannels, n = buf.length, rate = buf.sampleRate;
  const out = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const str = (o: number, s: string) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); out.setUint32(4, 36 + n * ch * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true);
  out.setUint32(24, rate, true); out.setUint32(28, rate * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true);
  str(36, 'data'); out.setUint32(40, n * ch * 2, true);
  const data = Array.from({ length: ch }, (_, c) => buf.getChannelData(c));
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) {
    const v = Math.max(-1, Math.min(1, data[c][i]));
    out.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true);
    o += 2;
  }
  return new Blob([out.buffer], { type: 'audio/wav' });
}

export function download(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name.replace(/[\\/:*?"<>|]/g, '_');
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

const base = (name: string) => name.replace(/\.[^.]+$/, '');

/** Whole sound of a media file. Throws if it has none. */
export async function extractMediaAudio(mediaId: string, name: string) {
  const blob = await getMediaBlob(mediaId);
  if (!blob) throw new Error('File not found in this browser');
  const ctx = new OfflineAudioContext(2, 1, 48000);
  const buf = await ctx.decodeAudioData(await blob.arrayBuffer()).catch(() => null);
  if (!buf) throw new Error(`“${name}” has no sound`);
  download(toWav(buf), base(name) + '.wav');
}

/** Just the part of the timeline this project plays, mixed. */
export async function extractRange(p: Project, from: number, to: number, name: string) {
  const sub: Project = { ...p, tracks: p.tracks.map((t) => ({ ...t, clips: t.clips
    .filter((c) => c.start < to && c.start + c.duration > from)
    .map((c) => {
      const s = Math.max(c.start, from), e = Math.min(c.start + c.duration, to);
      const sp = c.speed ?? 1;
      return { ...c, start: s - from, in: c.in + (s - c.start) * sp, duration: e - s,
        fadeIn: s === c.start ? c.fadeIn : 0, fadeOut: e === c.start + c.duration ? c.fadeOut : 0 };
    }) })) };
  const buf = await mixdown(sub, to - from);
  if (!buf) throw new Error('Nothing audible there');
  download(toWav(buf), name + '.wav');
}
