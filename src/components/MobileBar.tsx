import { useEffect } from 'react';
import { useEditor } from '../store';
import * as I from './Icons';

/** Phone-only bottom tab bar: opens the Media and Edit panels as sheets. */
export function MobileBar() {
  const sheet = useEditor((s) => s.sheet);
  const selected = useEditor((s) => s.selectedClipId);
  const setSheet = useEditor((s) => s.setSheet);
  useEffect(() => { document.body.dataset.sheet = sheet ?? ''; }, [sheet]);
  const toggle = (v: 'media' | 'edit') => setSheet(sheet === v ? null : v);
  const click = (sel: string) => { setSheet(null); document.querySelector<HTMLButtonElement>(sel)?.click(); };
  return (
    <>
      {sheet && <div className="sheet-scrim" onPointerDown={() => setSheet(null)} />}
      <nav className="mobile-bar">
        <button className={sheet === 'media' ? 'on' : ''} onClick={() => toggle('media')}><I.MediaRail size={20} /><span>Media</span></button>
        <button className={(sheet === 'edit' ? 'on' : '') + (selected ? ' dot' : '')} onClick={() => toggle('edit')}><I.Pencil size={20} /><span>Edit</span></button>
        <button onClick={() => { setSheet(null); useEditor.getState().addText(); }}><I.TextAdd size={20} /><span>Text</span></button>
        <button onClick={() => click('[title="Generate subtitles from speech"]')}><I.Captions size={20} /><span>Captions</span></button>
        <button className="go" onClick={() => click('[title^="Export video"]')}><I.Rocket size={20} /><span>Export</span></button>
      </nav>
    </>
  );
}
