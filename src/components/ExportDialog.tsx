import { saveMixAudio } from '../lib/audioActions';
import { useEffect, useRef, useState } from 'react';
import { useEditor, projectDuration } from '../store';
import { RESOLUTIONS } from '../types';
import type { ExportOptions, ExportResult } from '../engine/Exporter';
import { fmtTime } from '../lib/format';
import * as I from './Icons';

type Phase = { kind: 'setup' } | { kind: 'running'; frac: number; stage: string; started: number } | { kind: 'done'; result: ExportResult; url: string } | { kind: 'error'; message: string };

const mb = (b: number) => (b / 1024 / 1024).toFixed(1) + ' MB';

export function ExportDialog({ onClose }: { onClose: () => void }) {
  const project = useEditor((s) => s.project);
  const [opts, setOpts] = useState<ExportOptions>({ short: 1080, fps: 30, quality: 'high' });
  const [phase, setPhase] = useState<Phase>({ kind: 'setup' });
  const abort = useRef<AbortController | null>(null);
  const duration = projectDuration(project);
  const [W, H] = RESOLUTIONS[project.aspect];
  const k = opts.short / Math.min(W, H);
  const fileName = (project.name.trim() || 'clipsy').replace(/[^\w\- ]+/g, '').replace(/\s+/g, '-');

  useEffect(() => () => { abort.current?.abort(); }, []);
  useEffect(() => () => { if (phase.kind === 'done') URL.revokeObjectURL(phase.url); }, [phase]);

  async function start() {
    useEditor.getState().setPlaying(false);
    abort.current = new AbortController();
    const started = performance.now();
    setPhase({ kind: 'running', frac: 0, stage: 'Preparing', started });
    try {
      const { exportProject } = await import('../engine/Exporter');
      const result = await exportProject(project, opts, (frac, stage) => setPhase({ kind: 'running', frac, stage, started }), abort.current.signal);
      setPhase({ kind: 'done', result, url: URL.createObjectURL(result.blob) });
    } catch (e) {
      if ((e as Error).name === 'AbortError') setPhase({ kind: 'setup' });
      else setPhase({ kind: 'error', message: (e as Error).message });
    }
  }

  const running = phase.kind === 'running';
  const eta = running && phase.frac > 0.02 ? ((performance.now() - phase.started) / 1000) * (1 / phase.frac - 1) : null;

  return (
    <div className="modal-bg" onPointerDown={(e) => e.target === e.currentTarget && !running && onClose()}>
      <div className="modal">
        <div className="modal-head"><b className="mh"><I.Rocket size={20} /> Export video</b>{!running && <button className="x" onClick={onClose}><I.Close /></button>}</div>

        {phase.kind === 'setup' && (
          <>
            <div className="opt"><span>Resolution</span>
              <div className="seg">
                {([720, 1080, 2160] as const).map((s) => (
                  <button key={s} className={opts.short === s ? 'on' : ''} onClick={() => setOpts({ ...opts, short: s })}>{s === 2160 ? '4K' : s + 'p'}</button>
                ))}
              </div>
            </div>
            <div className="opt"><span>Frame rate</span>
              <div className="seg">
                {([24, 30, 60] as const).map((f) => (
                  <button key={f} className={opts.fps === f ? 'on' : ''} onClick={() => setOpts({ ...opts, fps: f })}>{f} fps</button>
                ))}
              </div>
            </div>
            <div className="opt"><span>Quality</span>
              <div className="seg">
                {(['medium', 'high', 'very_high'] as const).map((q) => (
                  <button key={q} className={opts.quality === q ? 'on' : ''} onClick={() => setOpts({ ...opts, quality: q })}>{q.replace('_', ' ')}</button>
                ))}
              </div>
            </div>
            <div className="summary">
              {Math.round(W * k)}×{Math.round(H * k)} · {fmtTime(duration)} · {Math.ceil(duration * opts.fps)} frames · MP4 (H.264 + AAC)
            </div>
            <div className="modal-foot">
              <button onClick={onClose}>Cancel</button>
              <div className="spacer" />
              <button disabled={!duration} onClick={() => { saveMixAudio(duration); onClose(); }} title="Download only the sound of the whole project as WAV"><I.AudioNote size={14} /> Audio only (WAV)</button>
              <button className="primary" disabled={!duration} onClick={start}><I.Rocket /> Export</button>
            </div>
          </>
        )}

        {running && (
          <>
            <div className="bar"><div style={{ width: (phase.frac * 100).toFixed(1) + '%' }} /></div>
            <div className="summary">{phase.stage} · {Math.round(phase.frac * 100)}%{eta != null && ` · about ${Math.ceil(eta)}s left`}</div>
            <div className="hint small">Keep this tab open and visible while exporting. Everything happens on your computer.</div>
            <div className="modal-foot"><button onClick={() => abort.current?.abort()}>Cancel export</button></div>
          </>
        )}

        {phase.kind === 'done' && (
          <>
            <div className="done-video"><video src={phase.url} controls /></div>
            <div className="summary">
              {phase.result.width}×{phase.result.height} · {mb(phase.result.blob.size)} · made in {phase.result.seconds.toFixed(1)}s
              {phase.result.ext === 'webm' && ' · WebM (this browser cannot make MP4)'}
            </div>
            <div className="modal-foot">
              <button onClick={() => setPhase({ kind: 'setup' })}>Export again</button>
              <a className="btn primary" href={phase.url} download={`${fileName}.${phase.result.ext}`}>Download</a>
            </div>
          </>
        )}

        {phase.kind === 'error' && (
          <>
            <div className="error">Export failed: {phase.message}</div>
            <div className="modal-foot"><button onClick={() => setPhase({ kind: 'setup' })}>Back</button></div>
          </>
        )}
      </div>
    </div>
  );
}
