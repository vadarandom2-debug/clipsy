import { useState } from 'react';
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
      <input className="proj-name" value={project.name} onChange={(e) => rename(e.target.value)} />
      <div className="spacer" />
      <button onClick={undo} disabled={!past.length} title="Undo (⌘Z)" className="icon-btn"><I.Undo /></button>
      <button onClick={redo} disabled={!future.length} title="Redo (⇧⌘Z)" className="icon-btn"><I.Redo /></button>
      <select value={project.aspect} onChange={(e) => setAspect(e.target.value as Aspect)}>
        <option value="16:9">16:9 Landscape</option>
        <option value="9:16">9:16 Reels / Shorts</option>
        <option value="1:1">1:1 Square</option>
      </select>
      <button onClick={() => confirm('Start a new project?') && resetProject()}><I.NewProject /> New</button>
      <button className="primary" disabled={!projectDuration(project)} onClick={() => setExporting(true)} title="Export video (⌘E)"><I.Rocket /> Export</button>
      {exporting && <ExportDialog onClose={() => setExporting(false)} />}
    </header>
  );
}
