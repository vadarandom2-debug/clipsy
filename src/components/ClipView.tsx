import { useEffect, useRef } from 'react';
import type { Clip, MediaItem } from '../types';
import { speedOf } from '../lib/clip';

const MAX_CANVAS = 8000;

function Waveform({ media, clip, zoom, height, color }: { media: MediaItem; clip: Clip; zoom: number; height: number; color: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const w = Math.min(MAX_CANVAS, Math.max(1, Math.round(clip.duration * zoom)));
  useEffect(() => {
    const cv = ref.current;
    const peaks = media.peaks;
    if (!cv || !peaks) return;
    const dpr = window.devicePixelRatio || 1;
    cv.width = w * dpr;
    cv.height = height * dpr;
    const g = cv.getContext('2d')!;
    g.scale(dpr, dpr);
    g.fillStyle = color;
    const perSec = peaks.length / media.duration;
    const mid = height / 2;
    for (let x = 0; x < w; x += 2) {
      const t0 = clip.in + (x / w) * clip.duration * speedOf(clip);
      const t1 = clip.in + ((x + 2) / w) * clip.duration * speedOf(clip);
      let p = 0;
      for (let i = Math.floor(t0 * perSec), e = Math.max(i + 1, Math.floor(t1 * perSec)); i < e && i < peaks.length; i++) p = Math.max(p, peaks[i]);
      const h = Math.max(1, p * (height - 2));
      g.fillRect(x, mid - h / 2, 1.4, h);
    }
  }, [media, clip, w, height, color]);
  if (!media.peaks) return null;
  return <canvas ref={ref} className="wave" style={{ width: w, height }} />;
}

function Filmstrip({ media, clip, zoom, height }: { media: MediaItem; clip: Clip; zoom: number; height: number }) {
  const frames = media.frames ?? (media.thumb ? [media.thumb] : []);
  if (!frames.length) return null;
  const ratio = media.width && media.height ? media.width / media.height : 16 / 9;
  const tileW = Math.max(24, height * ratio);
  const width = clip.duration * zoom;
  const count = Math.min(200, Math.ceil(width / tileW));
  return (
    <div className="strip" style={{ height }}>
      {Array.from({ length: count }, (_, i) => {
        const t = clip.in + ((i * tileW + tileW / 2) / zoom) * speedOf(clip);
        const idx = media.kind === 'image' ? 0 : Math.min(frames.length - 1, Math.max(0, Math.floor((t / media.duration) * frames.length)));
        return <img key={i} src={frames[idx]} style={{ width: tileW, height }} alt="" draggable={false} />;
      })}
    </div>
  );
}

export function ClipBody({ media, clip, zoom, trackHeight }: { media: MediaItem; clip: Clip; zoom: number; trackHeight: number }) {
  const inner = trackHeight - 10;
  if (media.kind === 'audio') return <Waveform media={media} clip={clip} zoom={zoom} height={inner} color="#bff5d9" />;
  return (
    <>
      <Filmstrip media={media} clip={clip} zoom={zoom} height={media.peaks ? inner - 14 : inner} />
      {media.kind === 'video' && media.peaks && (
        <div className="wave-band"><Waveform media={media} clip={clip} zoom={zoom} height={14} color="#ffffffaa" /></div>
      )}
    </>
  );
}
