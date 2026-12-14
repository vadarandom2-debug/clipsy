import { useEffect, useRef, useState } from 'react';
import { useEditor, projectDuration } from '../store';
import { RESOLUTIONS } from '../types';
import { mixdown } from '../engine/mixdown';
import { CAPTION_STYLES, LANGUAGES, MODELS, TELUGU_FONT, toCaptions, type Caption } from '../captions/captions';
import type { WorkerOut } from '../captions/whisper.worker';
import { fmtTime } from '../lib/format';
import * as I from './Icons';

type Phase =
  | { kind: 'setup' }
  | { kind: 'working'; label: string; progress: number | null }
  | { kind: 'review'; caps: Caption[] }
  | { kind: 'error'; message: string };

let worker: Worker | null = null; // kept alive so the model stays loaded between runs

export function CaptionsDialog({ onClose }: { onClose: () => void }) {
  const project = useEditor((s) => s.project);
  const [model, setModel] = useState(MODELS[1].id);
  const [language, setLanguage] = useState<string | null>(null);
  const [style, setStyle] = useState('Classic');
  const [phase, setPhase] = useState<Phase>({ kind: 'setup' });
  const cancelled = useRef(false);
  const hasCaptions = project.tracks.some((t) => t.name === 'Captions' && t.clips.length);
  useEffect(() => () => { cancelled.current = true; }, []);

  async function run() {
    cancelled.current = false;
    setPhase({ kind: 'working', label: 'Mixing audio', progress: null });
    const duration = projectDuration(project);
    const audio = await mixdown(project, duration, 16000, 1);
    if (!audio) return setPhase({ kind: 'error', message: 'There is no audio on the timeline to caption.' });
    const samples = audio.getChannelData(0);
    if (!samples.some((v) => Math.abs(v) > 0.01)) return setPhase({ kind: 'error', message: 'The timeline audio is silent.' });

    worker ??= new Worker(new URL('../captions/whisper.worker.ts', import.meta.url), { type: 'module' });
    setPhase({ kind: 'working', label: 'Loading speech model (first time only)', progress: 0 });
    worker.onmessage = (e: MessageEvent<WorkerOut>) => {
      if (cancelled.current) return;
      const m = e.data;
      if (m.type === 'loading') setPhase({ kind: 'working', label: 'Downloading speech model (cached after the first time)', progress: m.progress });
      else if (m.type === 'transcribing') setPhase({ kind: 'working', label: `Listening to ${fmtTime(duration).slice(0, 5)} of audio…`, progress: null });
      else if (m.type === 'error') setPhase({ kind: 'error', message: m.message });
      else {
        const caps = toCaptions(m.chunks, duration);
        setPhase(caps.length ? { kind: 'review', caps } : { kind: 'error', message: 'No speech was found.' });
      }
    };
    const info = MODELS.find((m) => m.id === model)!;
    worker.postMessage({ audio: samples, model, language: info.teluguOnly ? 'telugu' : language, wasmQ8Only: info.wasmQ8Only });
  }

  function apply(caps: Caption[]) {
    const [, H] = RESOLUTIONS[project.aspect];
    const telugu = language === 'telugu' || MODELS.find((m) => m.id === model)?.teluguOnly || caps.some((c) => /[\u0C00-\u0C7F]/.test(c.text));
    useEditor.getState().addCaptions(caps, { ...CAPTION_STYLES[style], ...(telugu ? { font: TELUGU_FONT } : {}) }, Math.round(H * 0.34));
    onClose();
  }

  function cancel() {
    cancelled.current = true;
    worker?.terminate();
    worker = null;
    setPhase({ kind: 'setup' });
  }

  const working = phase.kind === 'working';
  return (
    <div className="modal-bg" onPointerDown={(e) => e.target === e.currentTarget && !working && onClose()}>
      <div className="modal">
        <div className="modal-head"><b className="mh"><I.Captions size={20} /> Auto captions</b>{!working && <button className="x" onClick={onClose}><I.Close /></button>}</div>

        {phase.kind === 'setup' && (
          <>
            <div className="opt"><span>Language</span>
              <select value={language ?? ''} onChange={(e) => {
                const v = e.target.value || null;
                setLanguage(v);
                // Telugu gets the Telugu-trained model by default; other languages can't use it
                if (v === 'telugu') setModel(MODELS.find((m) => m.teluguOnly)!.id);
                else if (MODELS.find((m) => m.id === model)?.teluguOnly) setModel(MODELS[1].id);
              }}>
                {LANGUAGES.map(([v, n]) => <option key={n} value={v ?? ''}>{n}</option>)}
              </select>
            </div>
            <div className="opt"><span>Model</span>
              <div className="seg">
                {MODELS.filter((m) => !m.teluguOnly || language === 'telugu').map((m) => <button key={m.id} title={m.note} className={model === m.id ? 'on' : ''} onClick={() => setModel(m.id)}>{m.name}</button>)}
              </div>
            </div>
            <div className="summary">{MODELS.find((m) => m.id === model)!.note}. Runs on your computer; your audio is never uploaded.</div>
            <div className="opt"><span>Style</span>
              <div className="seg">
                {Object.keys(CAPTION_STYLES).map((s) => <button key={s} className={style === s ? 'on' : ''} onClick={() => setStyle(s)}>{s}</button>)}
              </div>
            </div>
            {hasCaptions && <div className="summary">This replaces the existing Captions track.</div>}
            <div className="modal-foot">
              <button onClick={onClose}>Cancel</button>
              <button className="primary" onClick={run}><I.Magic /> Generate captions</button>
            </div>
          </>
        )}

        {working && (
          <>
            <div className="bar">{phase.progress == null ? <div className="indeterminate" /> : <div style={{ width: (phase.progress * 100).toFixed(1) + '%' }} />}</div>
            <div className="summary">{phase.label}{phase.progress != null && ` · ${Math.round(phase.progress * 100)}%`}</div>
            <div className="modal-foot"><button onClick={cancel}>Cancel</button></div>
          </>
        )}

        {phase.kind === 'review' && (
          <>
            <div className="cap-list">
              {phase.caps.map((c, i) => (
                <div key={i} className="cap"><em>{fmtTime(c.start).slice(0, 5)}</em>
                  <input value={c.text} onChange={(e) => { const caps = [...phase.caps]; caps[i] = { ...c, text: e.target.value }; setPhase({ kind: 'review', caps }); }} />
                </div>
              ))}
            </div>
            <div className="summary">{phase.caps.length} lines. Fix any words now, or edit them later on the timeline.</div>
            <div className="modal-foot">
              <button onClick={() => setPhase({ kind: 'setup' })}>Back</button>
              <button className="primary" onClick={() => apply(phase.caps)}>Add to timeline</button>
            </div>
          </>
        )}

        {phase.kind === 'error' && (
          <>
            <div className="error">{phase.message}</div>
            <div className="modal-foot"><button onClick={() => setPhase({ kind: 'setup' })}>Back</button></div>
          </>
        )}
      </div>
    </div>
  );
}
