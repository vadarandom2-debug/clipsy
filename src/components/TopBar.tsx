import { useEditor } from '../store';
import type { Aspect } from '../types';

export function TopBar() {
  const { project, rename, setAspect, undo, redo, past, future, resetProject } = useEditor();
  return (
    <header className="topbar">
      <div className="brand"><span className="logo">▶</span> Clipsy</div>
      <input className="proj-name" value={project.name} onChange={(e) => rename(e.target.value)} />
      <div className="spacer" />
      <button onClick={undo} disabled={!past.length} title="Undo (⌘Z)">↶</button>
      <button onClick={redo} disabled={!future.length} title="Redo (⇧⌘Z)">↷</button>
      <select value={project.aspect} onChange={(e) => setAspect(e.target.value as Aspect)}>
        <option value="16:9">16:9 Landscape</option>
        <option value="9:16">9:16 Reels / Shorts</option>
        <option value="1:1">1:1 Square</option>
      </select>
      <button onClick={() => confirm('Start a new project?') && resetProject()}>New</button>
      <button className="primary" disabled title="Coming in Phase 5">Export</button>
    </header>
  );
}
