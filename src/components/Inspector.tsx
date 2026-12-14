import { useEditor, findClip } from '../store';

function Num({ label, value, onChange, min = 0 }: { label: string; value: number; onChange: (v: number) => void; min?: number }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input type="number" step={0.1} min={min} value={+value.toFixed(2)} onChange={(e) => onChange(Math.max(min, +e.target.value))} />
    </label>
  );
}

export function Inspector() {
  const project = useEditor((s) => s.project);
  const id = useEditor((s) => s.selectedClipId);
  const update = useEditor((s) => s.updateClip);
  const f = id ? findClip(project, id) : null;
  const m = f && project.media.find((m) => m.id === f.clip.mediaId);

  return (
    <aside className="panel inspector">
      <div className="panel-head"><span>Properties</span></div>
      {!f || !m ? (
        <div className="hint">Select a clip on the timeline</div>
      ) : (
        <div className="fields">
          <div className="clip-title">{m.name}</div>
          <div className="meta">{m.kind}{m.width ? ` · ${m.width}×${m.height}` : ''} · {f.track.name}</div>
          <Num label="Start (s)" value={f.clip.start} onChange={(v) => update(f.clip.id, { start: v })} />
          <Num label="Duration (s)" value={f.clip.duration} min={0.1} onChange={(v) => update(f.clip.id, { duration: m.kind === 'image' ? v : Math.min(v, m.duration - f.clip.in) })} />
          {m.kind !== 'image' && <Num label="Source in (s)" value={f.clip.in} onChange={(v) => update(f.clip.id, { in: Math.min(v, m.duration - 0.1) })} />}
          <p className="soon">Transform, speed, volume, text and filters arrive in Phase 4.</p>
        </div>
      )}
    </aside>
  );
}
