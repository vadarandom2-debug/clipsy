import type { ReactNode } from 'react';
import { useEditor, findClip } from '../store';
import { ANIMS, type Anim, BLEND_MODES, DEFAULT_CHROMA, type Chroma, DEFAULT_FILTER, DEFAULT_TRANSFORM, FILTER_PRESETS, type Clip, type Filter, type TextStyle, type Transform } from '../types';
import { isStill, maxDuration, speedOf } from '../lib/clip';
import * as I from './Icons';
import { canDetach, detachAudio, saveClipAudio } from '../lib/audioActions';

const FONTS = [
  ['Inter, "Anek Telugu", system-ui, sans-serif', 'Sans'],
  ['"Anek Telugu", sans-serif', 'Anek Telugu (తెలుగు)'],
  ['"Noto Sans Telugu", sans-serif', 'Noto Telugu (తెలుగు)'],
  ['Georgia, serif', 'Serif'],
  ['"Courier New", monospace', 'Mono'],
  ['Impact, "Arial Black", sans-serif', 'Impact'],
  ['"Brush Script MT", cursive', 'Script'],
] as const;

/** Live edit without flooding history: one checkpoint when the gesture starts. */
function live(id: string, patch: Partial<Clip>) {
  useEditor.getState().updateClip(id, patch, false);
}
const checkpoint = () => useEditor.getState().checkpoint();

function Slider({ label, value, min, max, step = 0.01, fmt, onChange }: {
  label: string; value: number; min: number; max: number; step?: number; fmt?: (v: number) => string; onChange: (v: number) => void;
}) {
  return (
    <label className="slider">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} style={{ ['--p' as string]: ((value - min) / (max - min)) * 100 + '%' }}
        onPointerDown={checkpoint} onKeyDown={checkpoint} onChange={(e) => onChange(+e.target.value)}
        onDoubleClick={() => { checkpoint(); onChange(label === 'Scale' || label === 'Contrast' || label === 'Saturation' || label === 'Opacity' || label === 'Volume' ? 1 : 0); }} />
      <em>{fmt ? fmt(value) : value.toFixed(2)}</em>
    </label>
  );
}

function Section({ title, icon, children, action }: { title: string; icon?: ReactNode; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="section">
      <div className="section-head"><span>{icon}{title}</span>{action}</div>
      {children}
    </div>
  );
}

const pct = (v: number) => Math.round(v * 100) + '%';
const sec = (v: number) => v.toFixed(1) + 's';

export function Inspector() {
  const project = useEditor((s) => s.project);
  const id = useEditor((s) => s.selectedClipId);
  const f = id ? findClip(project, id) : null;
  if (!f) {
    return (
      <aside className="panel inspector">
        <div className="panel-head"><span>Properties</span></div>
        <div className="empty-insp">
          <I.Clapper />
          <b>Nothing selected</b>
          <span>Click a clip on the timeline or in the preview, or press <kbd>T</kbd> to add text.</span>
        </div>
      </aside>
    );
  }
  const { clip, track } = f;
  const m = project.media.find((m) => m.id === clip.mediaId);
  const visual = track.kind === 'video';
  const hasAudio = !clip.text && m && m.kind !== 'image';
  const t: Transform = clip.transform ?? DEFAULT_TRANSFORM;
  const flt: Filter = clip.filter ?? DEFAULT_FILTER;
  const setT = (p: Partial<Transform>) => live(clip.id, { transform: { ...t, ...p } });
  const setK = (p: Partial<Chroma>) => live(clip.id, { chroma: { ...(clip.chroma ?? DEFAULT_CHROMA), ...p } });
  const setF = (p: Partial<Filter>) => live(clip.id, { filter: { ...flt, ...p } });
  const setText = (p: Partial<TextStyle>) => live(clip.id, { text: { ...clip.text!, ...p } });
  const sp = speedOf(clip);
  const setSpeed = (v: number) => {
    const duration = Math.min(clip.duration * (sp / v), isStill(clip, m) ? 3600 : (m!.duration - clip.in) / v);
    live(clip.id, { speed: v, duration });
  };

  return (
    <aside className="panel inspector">
      <div className="panel-head"><span>Properties</span></div>
      <div className="fields">
        <div className="clip-title">{clip.text ? 'Text' : m?.name}</div>
        <div className="meta">{clip.text ? 'text' : m?.kind}{m?.width ? ` · ${m.width}×${m.height}` : ''} · {track.name} · {sec(clip.duration)}</div>

        {clip.text && (
          <Section title="Text" icon={<I.SecText />}>
            <textarea value={clip.text.content} rows={2} onFocus={checkpoint} onChange={(e) => setText({ content: e.target.value })} />
            <div className="row">
              <select value={clip.text.font} onChange={(e) => { checkpoint(); setText({ font: e.target.value }); }}>
                {FONTS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
              </select>
              <select value={clip.text.weight} onChange={(e) => { checkpoint(); setText({ weight: +e.target.value }); }}>
                <option value={400}>Regular</option><option value={600}>Semi</option><option value={800}>Bold</option>
              </select>
            </div>
            <Slider label="Size" value={clip.text.size} min={16} max={300} step={1} fmt={(v) => v + 'px'} onChange={(v) => setText({ size: v })} />
            <div className="row colors">
              <label>Color <input type="color" value={clip.text.color} onFocus={checkpoint} onChange={(e) => setText({ color: e.target.value })} /></label>
              <label><input type="checkbox" checked={!!clip.text.stroke} onChange={(e) => { checkpoint(); setText({ stroke: e.target.checked ? '#000000' : null }); }} /> Outline</label>
              <label><input type="checkbox" checked={!!clip.text.background} onChange={(e) => { checkpoint(); setText({ background: e.target.checked ? '#000000aa' : null }); }} /> Box</label>
            </div>
            {track.clips.filter((c) => c.text).length > 1 && (
              <button onClick={() => useEditor.getState().styleTrackTexts(track.id, clip.id)} title="Copy this font, colour, size and position to every text on this track">
                Apply style to all {track.clips.filter((c) => c.text).length} on this track
              </button>
            )}
            <div className="seg">
              {(['left', 'center', 'right'] as const).map((a) => (
                <button key={a} className={clip.text!.align === a ? 'on' : ''} onClick={() => { checkpoint(); setText({ align: a }); }}>{a}</button>
              ))}
            </div>
          </Section>
        )}

        {visual && (
          <Section title="Transform" icon={<I.SecTransform />} action={<button className="link" onClick={() => { checkpoint(); live(clip.id, { transform: undefined }); }}>Reset</button>}>
            <Slider label="Scale" value={t.scale} min={0.1} max={4} fmt={pct} onChange={(v) => setT({ scale: v })} />
            <Slider label="X" value={t.x} min={-1920} max={1920} step={1} fmt={(v) => v + 'px'} onChange={(v) => setT({ x: v })} />
            <Slider label="Y" value={t.y} min={-1920} max={1920} step={1} fmt={(v) => v + 'px'} onChange={(v) => setT({ y: v })} />
            <Slider label="Rotate" value={t.rotation} min={-180} max={180} step={1} fmt={(v) => v + '°'} onChange={(v) => setT({ rotation: v })} />
            <Slider label="Opacity" value={t.opacity} min={0} max={1} fmt={pct} onChange={(v) => setT({ opacity: v })} />
          </Section>
        )}

        {!isStill(clip, m) && (
          <Section title="Speed" icon={<I.SecSpeed />}>
            <div className="seg">
              {[0.5, 1, 1.5, 2, 3].map((v) => (
                <button key={v} className={sp === v ? 'on' : ''} onClick={() => { checkpoint(); setSpeed(v); }}>{v}×</button>
              ))}
            </div>
            <Slider label="Speed" value={sp} min={0.25} max={4} step={0.05} fmt={(v) => v.toFixed(2) + '×'} onChange={setSpeed} />
          </Section>
        )}

        {hasAudio && (
          <Section title="Audio" icon={<I.SecAudio />}>
            <Slider label="Volume" value={clip.volume ?? 1} min={0} max={2} fmt={pct} onChange={(v) => live(clip.id, { volume: v })} />
            <div className="row audio-acts">
              {canDetach(clip.id) && <button onClick={() => detachAudio(clip.id)} title="Put this clip's sound on its own audio track"><I.WavePlus size={14} /> Detach audio</button>}
              <button onClick={() => saveClipAudio(clip.id)} title="Download this clip's sound as a WAV file"><I.AudioNote size={14} /> Save WAV</button>
            </div>
          </Section>
        )}

        <Section title="Fade" icon={<I.SecFade />}>
          <Slider label="Fade in" value={clip.fadeIn ?? 0} min={0} max={Math.min(5, clip.duration / 2)} step={0.1} fmt={sec} onChange={(v) => live(clip.id, { fadeIn: v })} />
          <Slider label="Fade out" value={clip.fadeOut ?? 0} min={0} max={Math.min(5, clip.duration / 2)} step={0.1} fmt={sec} onChange={(v) => live(clip.id, { fadeOut: v })} />
        </Section>

        {visual && (
          <Section title="Color" icon={<I.SecColor />}>
            <div className="presets">
              {Object.entries(FILTER_PRESETS).map(([name, p]) => (
                <button key={name} className={JSON.stringify(p) === JSON.stringify(flt) ? 'on' : ''}
                  onClick={() => { checkpoint(); live(clip.id, { filter: name === 'None' ? undefined : p }); }}>{name}</button>
              ))}
            </div>
            <Slider label="Brightness" value={flt.brightness} min={-0.5} max={0.5} onChange={(v) => setF({ brightness: v })} />
            <Slider label="Contrast" value={flt.contrast} min={0} max={2} onChange={(v) => setF({ contrast: v })} />
            <Slider label="Saturation" value={flt.saturation} min={0} max={2} onChange={(v) => setF({ saturation: v })} />
            <Slider label="Warmth" value={flt.temperature} min={-1} max={1} onChange={(v) => setF({ temperature: v })} />
          </Section>
        )}

        {visual && !clip.text && (
          <Section title="Green screen" icon={<I.SecKey />}
            action={<button role="switch" aria-checked={!!clip.chroma} className={'switch' + (clip.chroma ? ' on' : '')} title="Remove background colour"
              onClick={() => { checkpoint(); live(clip.id, { chroma: clip.chroma ? undefined : DEFAULT_CHROMA }); }}><i /></button>}>
            {clip.chroma ? (
              <>
                <div className="keyrow">
                  {[['#00ff00', 'Green'], ['#0047ff', 'Blue']].map(([c, n]) => (
                    <button key={c} className={'swatch' + (clip.chroma!.color === c ? ' on' : '')} style={{ ['--c' as string]: c }} onClick={() => { checkpoint(); setK({ color: c }); }}>{n}</button>
                  ))}
                  <label className="swatch custom" title="Any colour"><input type="color" value={clip.chroma.color} onPointerDown={checkpoint} onChange={(e) => setK({ color: e.target.value })} />Custom</label>
                  {'EyeDropper' in window && (
                    <button className="swatch pick" title="Pick the background colour from anywhere on screen (tip: pick from the media thumbnail)" onClick={async () => {
                      try {
                        const r = await new (window as unknown as { EyeDropper: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper().open();
                        checkpoint(); setK({ color: r.sRGBHex });
                      } catch { /* cancelled */ }
                    }}><I.Dropper size={13} /></button>
                  )}
                </div>
                <Slider label="Strength" value={clip.chroma.similarity} min={0} max={1} fmt={pct} onChange={(v) => setK({ similarity: v })} />
                <Slider label="Edge soft" value={clip.chroma.smoothness} min={0} max={0.5} fmt={pct} onChange={(v) => setK({ smoothness: v })} />
                <Slider label="Spill" value={clip.chroma.spill} min={0} max={1} fmt={pct} onChange={(v) => setK({ spill: v })} />
              </>
            ) : <div className="hint small">Turn on to remove a green or blue background. Put the clip on a track above your background footage.</div>}
          </Section>
        )}

        {visual && (
          <Section title="Blend" icon={<I.SecBlend />}>
            <div className="blend-grid">
              {BLEND_MODES.map((b) => (
                <button key={b} className={(clip.blend ?? 'normal') === b ? 'on' : ''} onClick={() => { checkpoint(); live(clip.id, { blend: b === 'normal' ? undefined : b }); }}>
                  <i className={'bm bm-' + b.replace(' ', '-')} />{b}
                </button>
              ))}
            </div>
            <Slider label="Opacity" value={t.opacity} min={0} max={1} fmt={pct} onChange={(v) => setT({ opacity: v })} />
          </Section>
        )}

        {visual && (
          <Section title="Animation" icon={<I.Transition size={14} />}>
            {(['animIn', 'animOut'] as const).map((side) => {
              const a: Anim | undefined = clip[side];
              return (
                <div key={side} className="anim-row">
                  <span>{side === 'animIn' ? 'In' : 'Out'}</span>
                  <select value={a?.type ?? ''} onChange={(e) => { checkpoint(); live(clip.id, { [side]: e.target.value ? { type: e.target.value, duration: a?.duration ?? 0.5 } : undefined }); }}>
                    <option value="">None</option>
                    {ANIMS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                  {a && <input type="number" min={0.1} max={Math.max(0.1, clip.duration / 2)} step={0.1} value={a.duration} title="Seconds"
                    onFocus={checkpoint} onChange={(e) => live(clip.id, { [side]: { ...a, duration: Math.max(0.1, Math.min(clip.duration / 2, +e.target.value || 0.1)) } })} />}
                </div>
              );
            })}
          </Section>
        )}

        <Section title="Timing" icon={<I.SecTiming />}>
          <Slider label="Duration" value={clip.duration} min={0.1} max={Math.max(clip.duration, Math.min(60, maxDuration(clip, m)))} step={0.1} fmt={sec}
            onChange={(v) => live(clip.id, { duration: Math.min(v, maxDuration(clip, m)) })} />
        </Section>
      </div>
    </aside>
  );
}
