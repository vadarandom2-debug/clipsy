import { useRef, useState } from 'react';
import { useEditor } from '../store';
import { importFile } from '../lib/media';
import { deleteMediaBlob } from '../lib/storage';
import { fmtTime } from '../lib/format';
import * as I from './Icons';
import { openMenu } from './ContextMenu';
import { mediaMenu } from './menus';

export function MediaBin() {
  const media = useEditor((s) => s.project.media);
  const { addMedia, removeMedia } = useEditor.getState();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(0);
  const [over, setOver] = useState(false);

  async function handle(files: FileList | null) {
    if (!files) return;
    for (const f of Array.from(files)) {
      setBusy((b) => b + 1);
      try {
        const m = await importFile(f);
        if (m) addMedia(m);
      } catch (e) {
        alert((e as Error).message);
      } finally {
        setBusy((b) => b - 1);
      }
    }
  }

  return (
    <aside
      className={'panel media-bin' + (over ? ' over' : '')}
      onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true); } }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); handle(e.dataTransfer.files); }}
    >
      <div className="panel-head">
        <span>Media</span>
        <button onClick={() => input.current?.click()} className="accent-btn"><I.Import /> Import</button>
        <input ref={input} type="file" multiple hidden accept="video/*,audio/*,image/*"
          onChange={(e) => { handle(e.target.files); e.target.value = ''; }} />
      </div>
      {busy > 0 && <div className="hint">Importing {busy}…</div>}
      {!media.length && !busy && (
        <div className="empty" onClick={() => input.current?.click()}>
          <I.Import size={30} />
          <b>Drop videos, audio or images</b>
          <span>or click to browse</span>
        </div>
      )}
      <div className="media-grid">
        {media.map((m) => (
          <div key={m.id} className="media-item" draggable
            onDragStart={(e) => e.dataTransfer.setData('clipsy/media', m.id)} title={m.name + ' — double-click to add at the playhead'}
            onContextMenu={(e) => openMenu(e, mediaMenu(m), m.name)}
            onDoubleClick={() => { const add = mediaMenu(m)[0]; if (add !== '-' && !add.disabled) add.onClick(); }}>
            <div className={'thumb k-' + m.kind}
              onPointerMove={(e) => {
                if (!m.frames?.length) return;
                const r = e.currentTarget.getBoundingClientRect();
                const k = Math.min(m.frames.length - 1, Math.floor(((e.clientX - r.left) / r.width) * m.frames.length));
                const img = e.currentTarget.querySelector('img');
                if (img) img.src = m.frames[k];
                e.currentTarget.style.setProperty('--scrub', ((e.clientX - r.left) / r.width) * 100 + '%');
              }}
              onPointerLeave={(e) => { const img = e.currentTarget.querySelector('img'); if (img && m.thumb) img.src = m.thumb; }}>
              {m.frames?.length ? <i className="scrub" /> : null}
              {m.thumb ? <img src={m.thumb} alt="" /> : <span className="icon">{m.kind === 'audio' ? <I.AudioNote /> : <I.ImageIcon />}</span>}
              <span className="dur">{fmtTime(m.duration)}</span>
              <button className="add" title="Add at the playhead" onClick={(e) => { e.stopPropagation(); const add = mediaMenu(m)[0]; if (add !== '-' && !add.disabled) { add.onClick(); useEditor.getState().setSheet(null); } }}>+</button>
              <button className="x" data-remove={m.id} onClick={() => { removeMedia(m.id); deleteMediaBlob(m.id); }} title="Remove from project"><I.Close size={12} /></button>
            </div>
            <div className="name">{m.name}</div>
          </div>
        ))}
      </div>
    </aside>
  );
}
