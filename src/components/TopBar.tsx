import { useEffect, useState } from 'react';
import { saveNow } from '../lib/save';
import { useEditor, projectDuration } from '../store';
import { ExportDialog } from './ExportDialog';
import * as I from './Icons';
import type { Aspect } from '../types';

export function TopBar() {
  const { project, rename, setAspect, undo, redo, past, future, resetProject } = useEditor();
  const [exporting, setExporting] = useState(false);
  return (
    <header className="topbar">
      <a className="brand" href="./" title="Clipsy home"><I.Logo /> Clipsy</a>
      <label className="proj"><input className="proj-name" value={project.name} onChange={(e) => rename(e.target.value)} /><I.Pencil /></label>
      <SaveStatus />
      <div className="spacer" />
      <div className="aspect-seg" role="radiogroup" aria-label="Frame shape">
        {(['16:9', '9:16', '1:1'] as Aspect[]).map((a) => (
          <button key={a} role="radio" aria-checked={project.aspect === a} className={project.aspect === a ? 'on' : ''} onClick={() => setAspect(a)}
            title={a === '16:9' ? 'Landscape' : a === '9:16' ? 'Reels / Shorts' : 'Square'}><I.AspectIcon r={a} size={15} />{a}</button>
        ))}
      </div>
      <div className="spacer" />
      <button onClick={undo} disabled={!past.length} title="Undo (⌘Z)" className="icon-btn"><I.Undo /></button>
      <button onClick={redo} disabled={!future.length} title="Redo (⇧⌘Z)" className="icon-btn"><I.Redo /></button>
      <button onClick={() => useEditor.getState().setProjectsOpen(true)} title="My projects (⌘O)"><I.MediaRail /> Projects</button>
      <button onClick={async () => { await saveNow(); resetProject(); }} title="New project (the current one stays saved)"><I.NewProject /> New</button>
      <button className="primary" disabled={!projectDuration(project)} onClick={() => setExporting(true)} title="Export video (⌘E)"><I.Rocket /> Export</button>
      {exporting && <ExportDialog onClose={() => setExporting(false)} />}
    </header>
  );
}

function SaveStatus() {
  const state = useEditor((s) => s.saveState);
  const at = useEditor((s) => s.savedAt);
  const [, tick] = useState(0);
  useEffect(() => { const id = setInterval(() => tick((n) => n + 1), 15000); return () => clearInterval(id); }, []);
  const secs = (Date.now() - at) / 1000;
  const when = secs < 45 ? 'just now' : secs < 3600 ? Math.round(secs / 60) + ' min ago' : 'earlier';
  return (
    <button className={'saved ' + state} onClick={() => saveNow()} title="Saved in this browser, never uploaded. Click or press ⌘S to save now.">
      <i /> {state === 'saving' ? 'Saving…' : `Saved · ${when}`}
    </button>
  );
}
