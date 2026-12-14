import { useEffect, useState } from 'react';
import { useEditor, findClip } from '../store';
import type { Engine } from '../engine/Engine';
import type { LayerRect } from '../engine/Compositor';
import { DEFAULT_TRANSFORM } from '../types';

/** Selection box with move + corner-scale + rotate handles over the preview canvas. */
export function StageOverlay({ engine, outW, stage }: { engine: Engine | null; outW: number; stage: HTMLDivElement | null }) {
  const selected = useEditor((s) => s.selectedClipId);
  const [rect, setRect] = useState<LayerRect | null>(null);

  useEffect(() => {
    if (!engine) return;
    let lastKey = '';
    engine.onRender = () => {
      const id = useEditor.getState().selectedClipId;
      const r = engine.rects.find((r) => r.clipId === id) ?? null;
      const key = JSON.stringify(r);
      if (key !== lastKey) { lastKey = key; setRect(r); }
    };
    return () => { engine.onRender = () => {}; };
  }, [engine]);

  // re-evaluate when selection changes even if nothing re-renders
  useEffect(() => {
    if (engine) setRect(engine.rects.find((r) => r.clipId === selected) ?? null);
  }, [selected, engine]);

  if (!stage) return null;
  const k = stage.clientWidth / outW; // css px per output px

  function toOutput(e: { clientX: number; clientY: number }) {
    const b = stage!.getBoundingClientRect();
    const kk = b.width / outW; // includes the preview's view zoom
    return { x: (e.clientX - b.left) / kk, y: (e.clientY - b.top) / kk };
  }

  function pickAt(e: React.PointerEvent) {
    if (!engine) return;
    const p = toOutput(e);
    const hit = [...engine.rects].reverse().find((r) => Math.abs(p.x - r.cx) <= r.w / 2 && Math.abs(p.y - r.cy) <= r.h / 2);
    useEditor.getState().select(hit?.clipId ?? null);
    if (hit) drag(e, 'move', hit.clipId);
  }

  function drag(e: React.PointerEvent, mode: 'move' | 'scale' | 'rotate', clipId = selected!) {
    e.stopPropagation();
    e.preventDefault();
    const st = useEditor.getState();
    const f = findClip(st.project, clipId);
    if (!f || f.track.locked) return;
    st.checkpoint();
    const t0 = f.clip.transform ?? DEFAULT_TRANSFORM;
    const r = engine!.rects.find((r) => r.clipId === clipId)!;
    const start = toOutput(e);
    const d0 = Math.hypot(start.x - r.cx, start.y - r.cy) || 1;
    const a0 = Math.atan2(start.y - r.cy, start.x - r.cx);
    const onMove = (ev: PointerEvent) => {
      const p = toOutput(ev);
      let transform = { ...t0 };
      if (mode === 'move') {
        let x = t0.x + (p.x - start.x), y = t0.y + (p.y - start.y);
        if (Math.abs(x) < 12) x = 0; // snap to centre
        if (Math.abs(y) < 12) y = 0;
        transform = { ...t0, x: Math.round(x), y: Math.round(y) };
      } else if (mode === 'scale') {
        transform = { ...t0, scale: Math.max(0.05, +(t0.scale * (Math.hypot(p.x - r.cx, p.y - r.cy) / d0)).toFixed(3)) };
      } else {
        let deg = t0.rotation + ((Math.atan2(p.y - r.cy, p.x - r.cx) - a0) * 180) / Math.PI;
        deg = ((deg + 540) % 360) - 180;
        if (ev.shiftKey) deg = Math.round(deg / 15) * 15;
        else if (Math.abs(deg) < 3) deg = 0;
        transform = { ...t0, rotation: Math.round(deg) };
      }
      useEditor.getState().updateClip(clipId, { transform }, false);
    };
    const onUp = () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  return (
    <div className="overlay" onPointerDown={(e) => e.button === 0 && pickAt(e)}
      onDoubleClick={() => { const t = document.querySelector<HTMLTextAreaElement>('.inspector textarea'); t?.focus(); t?.select(); }}>
      {rect && (
        <div className="selbox" onPointerDown={(e) => drag(e, 'move')}
          style={{ left: (rect.cx - rect.w / 2) * k, top: (rect.cy - rect.h / 2) * k, width: rect.w * k, height: rect.h * k, transform: `rotate(${rect.rotation}deg)` }}>
          {['nw', 'ne', 'sw', 'se'].map((c) => <div key={c} className={'hd ' + c} onPointerDown={(e) => drag(e, 'scale')} />)}
          <div className="rot" onPointerDown={(e) => drag(e, 'rotate')} title="Rotate (Shift snaps to 15°)" />
        </div>
      )}
    </div>
  );
}
