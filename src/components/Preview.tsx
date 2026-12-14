import { useEffect, useRef, useState } from 'react';
import { useEditor } from '../store';
import { Engine } from '../engine/Engine';
import { RESOLUTIONS } from '../types';
import { StageOverlay } from './StageOverlay';
import * as I from './Icons';
import { Transport } from './Transport';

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
      <div className="stage-wrap">
        <div className="stage" ref={setStage} style={{ aspectRatio: `${W} / ${H}`, ['--r' as string]: W / H }}>
          <canvas ref={canvas} className="layer" width={W} height={H} />
          <StageOverlay engine={eng} outW={W} stage={stage} />
          {error && <div className="stage-empty">{error}</div>}
          {!error && empty && <div className="stage-empty"><div><I.Clapper size={56} /><b>{hasMedia ? 'Drag media onto the timeline' : 'Import media to start'}</b></div></div>}
          {playing && <div className="fps">{fps} fps · {W}×{H}</div>}
        </div>
      </div>
      <Transport />
    </section>
  );
}
