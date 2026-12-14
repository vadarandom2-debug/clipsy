import { useRef } from 'react';
import { useEditor, projectDuration, findClip } from '../store';
import { fmtTime } from '../lib/format';
import type { Clip, Project } from '../types';

const HEAD = 110; // track header width

function snapPoints(p: Project, exclude: string, time: number) {
  const pts = [0, time];
  for (const t of p.tracks) for (const c of t.clips) if (c.id !== exclude) pts.push(c.start, c.start + c.duration);
  return pts;
}
function snap(v: number, pts: number[], tol: number) {
  for (const p of pts) if (Math.abs(p - v) < tol) return p;
  return v;
}

export function Timeline() {
  const s = useEditor();
  const { project, zoom, time, playing, selectedClipId } = s;
  const scroller = useRef<HTMLDivElement>(null);
  const total = Math.max(projectDuration(project) + 10, 30);
  const width = total * zoom;

  const xToTime = (clientX: number) => {
    const el = scroller.current!;
    return (clientX - el.getBoundingClientRect().left + el.scrollLeft - HEAD) / zoom;
  };

  function startDrag(e: React.PointerEvent, clip: Clip, mode: 'move' | 'l' | 'r') {
    e.stopPropagation();
    s.select(clip.id);
    s.checkpoint();
    const media = project.media.find((m) => m.id === clip.mediaId)!;
    const x0 = e.clientX;
    const orig = { ...clip };
    const pts = snapPoints(project, clip.id, time);
    const tol = 8 / zoom;
    const onMove = (ev: PointerEvent) => {
      const dt = (ev.clientX - x0) / zoom;
      const st = useEditor.getState();
      if (mode === 'move') {
        let start = Math.max(0, orig.start + dt);
        const ss = snap(start, pts, tol);
        const se = snap(start + orig.duration, pts, tol);
        start = ss !== start ? ss : se !== start + orig.duration ? se - orig.duration : start;
        const row = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-track]') as HTMLElement | null;
        const cur = findClip(st.project, clip.id)!;
        const target = row?.dataset.track && st.project.tracks.find((t) => t.id === row.dataset.track);
        const tid = target && target.kind === cur.track.kind ? target.id : cur.track.id;
        st.moveClip(clip.id, tid, start);
      } else if (mode === 'l') {
        const maxShift = orig.duration - 0.1;
        let shift = Math.min(maxShift, Math.max(dt, media.kind === 'image' ? -orig.start : -Math.min(orig.in, orig.start)));
        shift = snap(orig.start + shift, pts, tol) - orig.start;
        st.updateClip(clip.id, { start: orig.start + shift, in: Math.max(0, orig.in + shift), duration: orig.duration - shift }, false);
      } else {
        const maxDur = media.kind === 'image' ? 3600 : media.duration - orig.in;
        let end = snap(orig.start + orig.duration + dt, pts, tol);
        st.updateClip(clip.id, { duration: Math.min(maxDur, Math.max(0.1, end - orig.start)) }, false);
      }
    };
    const onUp = () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  function scrub(e: React.PointerEvent) {
    s.setTime(xToTime(e.clientX));
    const onMove = (ev: PointerEvent) => useEditor.getState().setTime(xToTime(ev.clientX));
    const onUp = () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  const step = zoom > 120 ? 1 : zoom > 40 ? 5 : zoom > 15 ? 10 : 30;
  const ticks = Array.from({ length: Math.ceil(total / step) + 1 }, (_, i) => i * step);

  return (
    <section className="timeline">
      <div className="tl-toolbar">
        <button onClick={() => s.setPlaying(!playing)} className="play">{playing ? '❚❚' : '▶'}</button>
        <span className="tc">{fmtTime(time)} / {fmtTime(projectDuration(project))}</span>
        <button onClick={s.splitAtPlayhead} title="Split (S)">✂ Split</button>
        <button onClick={s.deleteSelected} disabled={!selectedClipId} title="Delete (⌫)">🗑 Delete</button>
        <div className="spacer" />
        <button onClick={() => s.addTrack('video')}>+ Video track</button>
        <button onClick={() => s.addTrack('audio')}>+ Audio track</button>
        <span className="zoom">−<input type="range" min={10} max={400} value={zoom} onChange={(e) => s.setZoom(+e.target.value)} />+</span>
      </div>
      <div className="tl-scroll" ref={scroller} onPointerDown={() => s.select(null)}>
        <div className="tl-inner" style={{ width: width + HEAD }}>
          <div className="ruler" onPointerDown={scrub}>
            <div className="ruler-head" />
            {ticks.map((t) => (
              <div key={t} className="tick" style={{ left: HEAD + t * zoom }}>{fmtTime(t).slice(0, 5)}</div>
            ))}
          </div>
          {project.tracks.map((track) => (
            <div key={track.id} className={'track ' + track.kind} data-track={track.id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                const id = e.dataTransfer.getData('clipsy/media');
                const m = project.media.find((m) => m.id === id);
                if (!m) return;
                if ((m.kind === 'audio') !== (track.kind === 'audio')) return alert(`Drop ${m.kind} on a ${m.kind === 'audio' ? 'audio' : 'video'} track`);
                s.addClip(track.id, id, Math.max(0, xToTime(e.clientX)));
              }}>
              <div className="track-head">
                <span>{track.name}</span>
              </div>
              {track.clips.map((c) => {
                const m = project.media.find((m) => m.id === c.mediaId);
                return (
                  <div key={c.id} className={'clip ' + (m?.kind ?? '') + (c.id === selectedClipId ? ' sel' : '')}
                    style={{ left: HEAD + c.start * zoom, width: Math.max(4, c.duration * zoom),
                      backgroundImage: m?.thumb ? `url(${m.thumb})` : undefined }}
                    onPointerDown={(e) => startDrag(e, c, 'move')}>
                    <div className="h l" onPointerDown={(e) => startDrag(e, c, 'l')} />
                    <span className="clip-name">{m?.name}</span>
                    <div className="h r" onPointerDown={(e) => startDrag(e, c, 'r')} />
                  </div>
                );
              })}
            </div>
          ))}
          <div className="playhead" style={{ left: HEAD + time * zoom }} />
        </div>
      </div>
    </section>
  );
}
