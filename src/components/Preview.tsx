import { useEffect, useRef, useState } from 'react';
import { useEditor } from '../store';
import { getMediaUrl } from '../lib/storage';
import type { Clip, MediaItem } from '../types';

function useUrl(id: string) {
  const [url, setUrl] = useState<string>();
  useEffect(() => { getMediaUrl(id).then(setUrl); }, [id]);
  return url;
}

function Layer({ clip, media, z, audioOnly, muted }: { clip: Clip; media: MediaItem; z: number; audioOnly?: boolean; muted?: boolean }) {
  const url = useUrl(media.id);
  const ref = useRef<HTMLVideoElement & HTMLAudioElement>(null);
  const time = useEditor((s) => s.time);
  const playing = useEditor((s) => s.playing);
  const local = clip.in + (time - clip.start);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (playing) {
      if (Math.abs(el.currentTime - local) > 0.3) el.currentTime = local;
      if (el.paused) el.play().catch(() => {});
    } else {
      if (!el.paused) el.pause();
      if (Math.abs(el.currentTime - local) > 0.01) el.currentTime = local;
    }
  }, [local, playing]);

  if (!url) return null;
  if (media.kind === 'image') return <img className="layer" style={{ zIndex: z }} src={url} alt="" />;
  if (media.kind === 'audio' || audioOnly) return <audio ref={ref} src={url} muted={muted} />;
  return <video ref={ref} className="layer" style={{ zIndex: z }} src={url} muted={muted} playsInline />;
}

export function Preview() {
  const project = useEditor((s) => s.project);
  const time = useEditor((s) => s.time);
  const ratio = project.aspect === '16:9' ? 16 / 9 : project.aspect === '9:16' ? 9 / 16 : 1;
  const n = project.tracks.length;

  const active = project.tracks.flatMap((t, i) =>
    t.clips
      .filter((c) => time >= c.start && time < c.start + c.duration)
      .map((c) => ({ c, t, z: n - i, m: project.media.find((m) => m.id === c.mediaId)! }))
      .filter((x) => x.m),
  );

  return (
    <section className="preview">
      <div className="stage-wrap">
        <div className="stage" style={{ aspectRatio: String(ratio), ['--r' as string]: ratio }}>
          {active.map(({ c, t, z, m }) => (
            <Layer key={c.id} clip={c} media={m} z={z} muted={t.muted} audioOnly={t.kind === 'audio' || t.hidden} />
          ))}
          {!active.length && <div className="stage-empty">{project.media.length ? 'Drag media onto the timeline' : 'Import media to start'}</div>}
        </div>
      </div>
    </section>
  );
}
