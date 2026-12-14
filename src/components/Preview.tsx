import { useEffect, useRef, useState } from 'react';
import { useEditor } from '../store';
import { Engine } from '../engine/Engine';
import { RESOLUTIONS } from '../types';
import { StageOverlay } from './StageOverlay';
import * as I from './Icons';
import { Transport } from './Transport';
import { openMenu } from './ContextMenu';
import { clipMenu, previewMenu } from './menus';

export function Preview() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Engine | null>(null);
  const [eng, setEng] = useState<Engine | null>(null);
  const [stage, setStage] = useState<HTMLDivElement | null>(null);
  const [, force] = useState(0);
  const [error, setError] = useState<string>();
  const [fps, setFps] = useState(0);
  const aspect = useEditor((s) => s.project.aspect);
  const empty = useEditor((s) => !s.project.tracks.some((t) => t.clips.length));
  const hasMedia = useEditor((s) => s.project.media.length > 0);
  const playing = useEditor((s) => s.playing);
  const [W, H] = RESOLUTIONS[aspect];
  const [view, setViewState] = useState({ z: 1, x: 0, y: 0 });
  const setView = (v: { z: number; x: number; y: number }) => { viewRef.current = v; setViewState(v); };
  const wrap = useRef<HTMLDivElement>(null);
  const viewRef = useRef(view);
  const drawn = useRef(view); // the transform currently applied in the DOM
  drawn.current = view;
  const fitView = () => setView({ z: 1, x: 0, y: 0 });

  /** Zoom by factor f keeping the screen point (cx, cy) still. */
  const zoomAt = (f: number, cx?: number, cy?: number) => {
    const v = viewRef.current;
    const z = Math.min(8, Math.max(0.25, v.z * f));
    if (!stage || cx === undefined || cy === undefined) return setView({ ...v, z });
    const r = stage.getBoundingClientRect();
    const bl = r.left - drawn.current.x, bt = r.top - drawn.current.y; // untransformed corner (origin 0 0)
    setView({ z, x: cx - bl - ((cx - bl - v.x) * z) / v.z, y: cy - bt - ((cy - bt - v.y) * z) / v.z });
  };

  // wheel / trackpad: pinch or wheel zooms at the cursor, two-finger scroll pans when zoomed
  useEffect(() => {
    const el = wrap.current!;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const v = viewRef.current;
      const trackpadPan = !e.ctrlKey && !e.metaKey && e.deltaMode === 0 && Math.abs(e.deltaX) > 0.5 && v.z > 1;
      if (trackpadPan || (e.shiftKey && v.z > 1)) return setView({ ...v, x: v.x - (e.shiftKey ? e.deltaY : e.deltaX), y: v.y - (e.shiftKey ? 0 : e.deltaY) });
      const f = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015));
      zoomAt(f, e.clientX, e.clientY);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  });

  function onMenu(e: React.MouseEvent) {
    if (stage && eng) {
      const b = stage.getBoundingClientRect(), k = b.width / W;
      const p = { x: (e.clientX - b.left) / k, y: (e.clientY - b.top) / k };
      const hit = [...eng.rects].reverse().find((r) => Math.abs(p.x - r.cx) <= r.w / 2 && Math.abs(p.y - r.cy) <= r.h / 2);
      if (hit) return openMenu(e, clipMenu(hit.clipId));
    }
    openMenu(e, previewMenu({
      fit: fitView,
      zoom: (z) => setView({ z, x: 0, y: 0 }),
      snapshot: () => canvas.current?.toBlob((blob) => {
        if (!blob) return;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `${useEditor.getState().project.name || 'frame'}-${useEditor.getState().time.toFixed(2)}s.png`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      }, 'image/png'),
    }), 'Preview');
  }

  // two-finger pinch + pan on touch screens
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; cx: number; cy: number } | null>(null);
  function touchDown(e: React.PointerEvent) {
    if (e.pointerType !== 'touch') return;
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.current.size === 2) {
      e.stopPropagation(); // don't let the second finger grab a clip
      dispatchEvent(new PointerEvent('pointerup')); // and end the first finger's drag
      const [a, b] = [...touches.current.values()];
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
    }
  }
  function touchMove(e: React.PointerEvent) {
    if (!touches.current.has(e.pointerId)) return;
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const p = pinch.current;
    if (!p || touches.current.size !== 2) return;
    const [a, b] = [...touches.current.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
    const v = viewRef.current;
    setView({ ...v, x: v.x + cx - p.cx, y: v.y + cy - p.cy });
    zoomAt(d / p.d, cx, cy);
    pinch.current = { d, cx, cy };
  }
  function touchUp(e: React.PointerEvent) {
    touches.current.delete(e.pointerId);
    if (touches.current.size < 2) pinch.current = null;
  }

  // pan: middle-drag anywhere, or left-drag on the empty area around the frame
  function pan(e: React.PointerEvent) {
    if (e.button === 1 || (e.button === 0 && e.target === e.currentTarget)) {
      e.preventDefault();
      const sx = e.clientX, sy = e.clientY, v0 = viewRef.current;
      const move = (ev: PointerEvent) => setView({ ...v0, x: v0.x + ev.clientX - sx, y: v0.y + ev.clientY - sy });
      const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
      addEventListener('pointermove', move);
      addEventListener('pointerup', up);
    }
  }

  useEffect(() => {
    try {
      engine.current = new Engine(canvas.current!);
      (window as unknown as { clipsyEngine: Engine }).clipsyEngine = engine.current;
      setEng(engine.current);
    } catch (e) {
      setError((e as Error).message);
    }
    return () => engine.current?.destroy();
  }, []);

  // keep handle positions right when the stage is resized
  useEffect(() => {
    if (!stage) return;
    const ro = new ResizeObserver(() => force((n) => n + 1));
    ro.observe(stage);
    return () => ro.disconnect();
  }, [stage]);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setFps(engine.current?.stats.fps ?? 0), 500);
    return () => clearInterval(id);
  }, [playing]);

  return (
    <section className={'preview' + (playing ? ' is-playing' : '')}>
      <div className="ambient" />
      <div className={'stage-wrap' + (view.z !== 1 || view.x || view.y ? ' moved' : '')} ref={wrap} onPointerDown={pan}
        onDoubleClick={(e) => e.target === e.currentTarget && fitView()} onAuxClick={(e) => e.button === 1 && e.preventDefault()} onContextMenu={onMenu}
        onPointerDownCapture={touchDown} onPointerMoveCapture={touchMove} onPointerUpCapture={touchUp} onPointerCancelCapture={touchUp}>
        <div className="stage" ref={setStage} style={{ aspectRatio: `${W} / ${H}`, ['--r' as string]: W / H, transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}>
          <canvas ref={canvas} className="layer" width={W} height={H} />
          <StageOverlay engine={eng} outW={W} stage={stage} />
          {error && <div className="stage-empty">{error}</div>}
          {!error && empty && <div className="stage-empty"><div><I.Clapper size={56} /><b>{hasMedia ? 'Drag media onto the timeline' : 'Import media to start'}</b></div></div>}
          {playing && <div className="fps">{fps} fps · {W}×{H}</div>}
        </div>
      </div>
      <div className="view-ctl" title="Scroll or pinch to zoom · drag the empty area or middle-drag to pan · double-click the empty area to fit">
        <button onClick={() => zoomAt(1 / 1.25)} title="Zoom out">−</button>
        <button className="pct" onClick={fitView} title="Fit (double-click empty area)">{view.z === 1 && !view.x && !view.y ? 'Fit' : Math.round(view.z * 100) + '%'}</button>
        <button onClick={() => zoomAt(1.25)} title="Zoom in">+</button>
      </div>
      <Transport />
    </section>
  );
}
