import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { openMenu } from './ContextMenu';
import { clipMenu, trackMenu, timelineMenu } from './menus';
import { CaptionsDialog } from './CaptionsDialog';
import * as I from './Icons';
import { ClipBody } from './ClipView';
import { isStill, maxDuration, speedOf } from '../lib/clip';
import { useEditor, projectDuration, findClip } from '../store';
import { fmtTime } from '../lib/format';
import { ANIMS, type AnimType, type Clip, type Project } from '../types';

// track header width: slimmer on phones (keep in step with --head in theme.css)
const narrowMq = matchMedia('(max-width: 760px), (max-height: 500px)');
let HEAD = narrowMq.matches ? 92 : 184;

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
  const [captioning, setCaptioning] = useState(false);
  const [, rerender] = useState(0);
  useEffect(() => {
    const on = () => { HEAD = narrowMq.matches ? 92 : 184; rerender((n) => n + 1); };
    narrowMq.addEventListener('change', on);
    return () => narrowMq.removeEventListener('change', on);
  }, []);
  const [cut, setCut] = useState<{ a: string; b: string; x: number; y: number } | null>(null);
  const total = Math.max(projectDuration(project) + 10, 30);
  const width = total * zoom;

  const xToTime = (clientX: number) => {
    const el = scroller.current!;
    return (clientX - el.getBoundingClientRect().left + el.scrollLeft - HEAD) / zoom;
  };

  // keep the playhead in view while playing
  useEffect(() => {
    const el = scroller.current;
    if (!el || !playing) return;
    const x = HEAD + time * zoom;
    if (x > el.scrollLeft + el.clientWidth - 40 || x < el.scrollLeft + HEAD) el.scrollLeft = x - HEAD - 40;
  }, [time, playing, zoom]);

  // ctrl/⌘ + wheel zooms around the pointer
  useEffect(() => {
    const el = scroller.current!;
    const onWheel = (e: WheelEvent) => {
      // plain wheel over the ruler scrolls sideways; Alt + wheel zooms like ⌘
      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        if ((e.target as HTMLElement).closest('.ruler') && !e.deltaX) { e.preventDefault(); el.scrollLeft += e.deltaY; }
        return;
      }
      e.preventDefault();
      const st = useEditor.getState();
      const t = (e.clientX - el.getBoundingClientRect().left + el.scrollLeft - HEAD) / st.zoom;
      const z = Math.min(400, Math.max(10, st.zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
      st.setZoom(z);
      requestAnimationFrame(() => (el.scrollLeft = t * z + HEAD - (e.clientX - el.getBoundingClientRect().left)));
    };
    // middle-drag pans the timeline in both directions
    const onDown = (e: PointerEvent) => {
      if (e.button !== 1) return;
      e.preventDefault();
      const sx = e.clientX, sy = e.clientY, l = el.scrollLeft, t = el.scrollTop;
      el.classList.add('panning');
      const move = (ev: PointerEvent) => { el.scrollLeft = l - (ev.clientX - sx); el.scrollTop = t - (ev.clientY - sy); };
      const up = () => { el.classList.remove('panning'); removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
      addEventListener('pointermove', move);
      addEventListener('pointerup', up);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('pointerdown', onDown, true);
    return () => { el.removeEventListener('wheel', onWheel); el.removeEventListener('pointerdown', onDown, true); };
  }, []);

  function fit() {
    const el = scroller.current!;
    const d = projectDuration(project);
    if (!d) return;
    s.setZoom((el.clientWidth - HEAD - 40) / d);
    el.scrollLeft = 0;
  }

  function startDrag(e: React.PointerEvent, clip: Clip, mode: 'move' | 'l' | 'r') {
    e.stopPropagation();
    s.select(clip.id);
    if (findClip(project, clip.id)?.track.locked) return;
    s.checkpoint();
    const media = project.media.find((m) => m.id === clip.mediaId);
    const still = isStill(clip, media);
    const sp = speedOf(clip);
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
        const tid = target && target.kind === cur.track.kind && !target.locked ? target.id : cur.track.id;
        st.moveClip(clip.id, tid, start);
      } else if (mode === 'l') {
        const maxShift = orig.duration - 0.1;
        let shift = Math.min(maxShift, Math.max(dt, still ? -orig.start : -Math.min(orig.in / sp, orig.start)));
        shift = snap(orig.start + shift, pts, tol) - orig.start;
        st.updateClip(clip.id, { start: orig.start + shift, in: still ? 0 : Math.max(0, orig.in + shift * sp), duration: orig.duration - shift }, false);
      } else {
        const maxDur = maxDuration(orig, media);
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
        <div className="grp">
        <button onClick={s.splitAtPlayhead} title="Split (S)"><I.Scissors /> Split</button>
        <button onClick={s.deleteSelected} disabled={!selectedClipId} title="Delete (⌫)"><I.Trash /> Delete</button>
        <button onClick={s.rippleDelete} disabled={!selectedClipId} title="Ripple delete: remove and close the gap (⇧⌫)"><I.Ripple /> Ripple</button>
        <button onClick={s.duplicateSelected} disabled={!selectedClipId} title="Duplicate (⌘D)"><I.Duplicate /> Duplicate</button>
        </div>
        <div className="spacer" />
        <div className="grp">
        <button onClick={s.addText} title="Add text (T)"><I.TextAdd /> Text</button>
        <button onClick={() => setCaptioning(true)} title="Generate subtitles from speech" className="accent-btn"><I.Captions /> Captions</button>
        {cut && <TransitionPicker {...cut} onClose={() => setCut(null)} />}
        {captioning && <CaptionsDialog onClose={() => setCaptioning(false)} />}
        <button onClick={() => s.addTrack('video')} title="Add video track"><I.FilmPlus /> Video</button>
        <button onClick={() => s.addTrack('audio')} title="Add audio track"><I.WavePlus /> Audio</button>
        </div>
        <button onClick={fit} title="Zoom to fit (Z)"><I.Fit /> Fit</button>
        <span className="zoom"><I.ZoomOut /><input type="range" min={10} max={400} value={zoom} onChange={(e) => s.setZoom(+e.target.value)} /><I.ZoomIn /></span>
      </div>
      <div className="tl-scroll" ref={scroller}
        onPointerDown={(e) => {
          s.select(null);
          // left-click on an empty part of a lane moves the playhead there
          if (e.button === 0 && (e.target as HTMLElement).classList.contains('track')) s.setTime(Math.max(0, xToTime(e.clientX)));
        }}
        onContextMenu={(e) => openMenu(e, timelineMenu(Math.max(0, xToTime(e.clientX)), fit), fmtTime(Math.max(0, xToTime(e.clientX))))}>
        <div className="tl-inner" style={{ width: width + HEAD }}>
          <div className="ruler" onPointerDown={scrub}>
            <div className="ruler-head" />
            {ticks.map((t) => (
              <div key={t} className="tick" style={{ left: HEAD + t * zoom }}>{fmtTime(t).slice(0, 5)}</div>
            ))}
          </div>
          {project.tracks.map((track) => (
            <div key={track.id} className={'track ' + track.kind + (track.locked ? ' locked' : '') + (track.hidden || track.muted ? ' dimmed' : '')} data-track={track.id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                const id = e.dataTransfer.getData('clipsy/media');
                const m = project.media.find((m) => m.id === id);
                if (!m || track.locked) return;
                if ((m.kind === 'audio') !== (track.kind === 'audio')) return alert(`Drop ${m.kind} on a ${m.kind === 'audio' ? 'audio' : 'video'} track`);
                s.addClip(track.id, id, Math.max(0, xToTime(e.clientX)));
              }}>
              <div className="track-head" onPointerDown={(e) => e.stopPropagation()} onContextMenu={(e) => openMenu(e, trackMenu(track.id), track.name)}>
                <span className="tname"><i className={'tbadge ' + track.kind}>{track.kind === 'audio' ? <I.WavePlus size={12} /> : track.name.startsWith('Captions') ? <I.Captions size={12} /> : track.name.startsWith('Text') ? <I.TextAdd size={12} /> : <I.FilmPlus size={12} />}</i>{track.name}</span>
                <div className="tbtns">
                  {track.kind === 'video' && (
                    <button className={track.hidden ? 'on' : ''} title={track.hidden ? 'Show track' : 'Hide track'} onClick={() => s.toggleTrack(track.id, 'hidden')}>{track.hidden ? <I.EyeOff /> : <I.Eye />}</button>
                  )}
                  <button className={track.muted ? 'on' : ''} title={track.muted ? 'Unmute' : 'Mute'} onClick={() => s.toggleTrack(track.id, 'muted')}>{track.muted ? <I.SpeakerOff /> : <I.Speaker />}</button>
                  <button className={track.locked ? 'on' : ''} title={track.locked ? 'Unlock' : 'Lock'} onClick={() => s.toggleTrack(track.id, 'locked')}>{track.locked ? <I.Lock /> : <I.Unlock />}</button>
                  {project.tracks.filter((t) => t.kind === track.kind).length > 1 && (
                    <button title="Delete track" onClick={() => (!track.clips.length || confirm(`Delete ${track.name} and its clips?`)) && s.deleteTrack(track.id)}><I.Close /></button>
                  )}
                </div>
              </div>
              {[...track.clips].sort((p, q) => p.start - q.start).map((c, i, arr) => {
                const n = arr[i + 1];
                if (!n || Math.abs(c.start + c.duration - n.start) > 0.05) return null;
                const on = c.animOut && n.animIn && c.animOut.type === n.animIn.type;
                return (
                  <button key={'x' + c.id} className={'cut-btn' + (on ? ' on' : '')} style={{ left: HEAD + n.start * zoom }}
                    title={on ? `Transition: ${ANIMS.find((a) => a[0] === c.animOut!.type)?.[1]}` : 'Add a transition'}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setCut({ a: c.id, b: n.id, x: r.left + r.width / 2, y: r.top }); }}>
                    {on ? <I.Transition size={12} /> : <span className="plus">+</span>}
                  </button>
                );
              })}
              {track.clips.map((c) => {
                const m = project.media.find((m) => m.id === c.mediaId);
                return (
                  <div key={c.id} className={'clip ' + (c.text ? 'text' : m?.kind ?? '') + (c.id === selectedClipId ? ' sel' : '')}
                    style={{ left: HEAD + c.start * zoom, width: Math.max(4, c.duration * zoom),
                    }}
                    onPointerDown={(e) => e.button === 0 && startDrag(e, c, 'move')}
                    onDoubleClick={(e) => { e.stopPropagation(); s.setTime(xToTime(e.clientX)); }}
                    onContextMenu={(e) => openMenu(e, clipMenu(c.id), c.text ? c.text.content : m?.name)}>
                    {m && <ClipBody media={m} clip={c} zoom={zoom} trackHeight={track.kind === 'audio' ? 52 : 64} />}
                    <div className="h l" onPointerDown={(e) => startDrag(e, c, 'l')} />
                    <span className="clip-name">{c.text ? c.text.content : m?.name}{speedOf(c) !== 1 ? `  ${speedOf(c)}×` : ''}</span>
                    <div className="h r" onPointerDown={(e) => startDrag(e, c, 'r')} />
                  </div>
                );
              })}
            </div>
          ))}
          <div className={'playhead' + (playing ? ' live' : '')} style={{ left: HEAD + time * zoom }}><span className="ph-bubble">{fmtTime(time)}</span></div>
        </div>
      </div>
    </section>
  );
}

/** Popover at a cut: pick how one clip turns into the next. */
function TransitionPicker({ a, b, x, y, onClose }: { a: string; b: string; x: number; y: number; onClose: () => void }) {
  const st = useEditor();
  const ca = findClip(st.project, a)?.clip, cb = findClip(st.project, b)?.clip;
  const [dur, setDur] = useState(((ca?.animOut?.duration ?? 0.4) + (cb?.animIn?.duration ?? 0.4)) || 0.8);
  if (!ca || !cb) return null;
  const cur = ca.animOut?.type === cb.animIn?.type ? ca.animOut?.type : undefined;
  const set = (type: AnimType | undefined, d = dur) => {
    const half = Math.min(d / 2, ca.duration / 2, cb.duration / 2);
    st.updateClip(a, { animOut: type && { type, duration: half } }, true);
    st.updateClip(b, { animIn: type && { type, duration: half } }, false);
  };
  return createPortal(
    <div className="pop-bg" onPointerDown={onClose}>
      <div className="trans-pop" style={{ left: Math.min(x, innerWidth - 170), top: y }} onPointerDown={(e) => e.stopPropagation()}>
        <div className="tp-head"><b>Transition</b><button className="link" onClick={() => { set(undefined); onClose(); }}>Remove</button></div>
        <div className="trans-grid">
          {ANIMS.map(([k, label]) => (
            <button key={k} className={cur === k ? 'on' : ''} onClick={() => set(k)}><i className={'tr-ico tr-' + k} />{label}</button>
          ))}
        </div>
        <div className="tp-dur">
          {[0.4, 0.8, 1.2, 2].map((d) => (
            <button key={d} className={Math.abs(dur - d) < 0.01 ? 'on' : ''} onClick={() => { setDur(d); if (cur) set(cur, d); }}>{d}s</button>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}
