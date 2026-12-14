import { useEffect, useState } from 'react';
import { useEditor, projectDuration } from '../store';
import { deleteProject, getThumb, listProjects, loadProjectById, saveProject, storageEstimate } from '../lib/storage';
import { fmtTime } from '../lib/format';
import { saveNow } from '../lib/save';
import { toast } from './Toast';
import type { Project } from '../types';
import * as I from './Icons';

const ago = (t: number) => {
  const s = (Date.now() - t) / 1000;
  if (s < 45) return 'just now';
  if (s < 3600) return Math.round(s / 60) + ' min ago';
  if (s < 86400) return Math.round(s / 3600) + ' h ago';
  return new Date(t).toLocaleDateString();
};
const mb = (b = 0) => (b / 1048576 < 1024 ? (b / 1048576).toFixed(0) + ' MB' : (b / 1073741824).toFixed(1) + ' GB');

export function ProjectsHost() {
  const open = useEditor((s) => s.projectsOpen);
  return open ? <ProjectsDialog onClose={() => useEditor.getState().setProjectsOpen(false)} /> : null;
}

function ProjectsDialog({ onClose }: { onClose: () => void }) {
  const currentId = useEditor((s) => s.project.id);
  const [list, setList] = useState<Project[] | null>(null);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [usage, setUsage] = useState<StorageEstimate>();
  const [q, setQ] = useState('');

  async function refresh() {
    await saveNow(); // so the open project shows its latest state
    const ps = await listProjects();
    setList(ps);
    const t: Record<string, string> = {};
    await Promise.all(ps.map(async (p) => { const th = await getThumb(p.id); if (th) t[p.id] = th; }));
    setThumbs(t);
    setUsage(await storageEstimate());
  }
  useEffect(() => { refresh(); }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [onClose]);

  const openP = async (id: string) => {
    if (id !== currentId) {
      await saveNow();
      const p = await loadProjectById(id);
      if (p) { useEditor.getState().loadProject(p); await saveProject(p); toast(`Opened “${p.name}”`); }
    }
    onClose();
  };
  const newP = async () => { await saveNow(); useEditor.getState().resetProject(); await saveNow(); onClose(); toast('New project started'); };
  const dup = async (p: Project) => {
    const copy: Project = { ...structuredClone(p), id: crypto.randomUUID(), name: p.name + ' copy', updatedAt: Date.now() };
    await saveProject(copy);
    const th = thumbs[p.id];
    if (th) await (await import('../lib/storage')).saveThumb(copy.id, th);
    await saveProject(useEditor.getState().project); // keep "last project" pointing at the open one
    refresh();
  };
  const remove = async (p: Project) => {
    if (!confirm(`Delete “${p.name}” from this browser? This can't be undone.`)) return;
    await deleteProject(p.id);
    if (p.id === currentId) useEditor.getState().resetProject();
    refresh();
  };

  const shown = (list ?? []).filter((p) => p.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="modal-bg" onPointerDown={onClose}>
      <div className="modal projects" onPointerDown={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <span className="mh"><I.MediaRail /> My projects</span>
          <input className="proj-search" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
          <button className="x" onClick={onClose} title="Close (Esc)"><I.Close /></button>
        </div>
        <div className="proj-grid">
          <button className="proj-card new" onClick={newP}><span className="plus-big">+</span><b>New project</b><small>The current one stays saved</small></button>
          {list === null && <div className="hint">Loading…</div>}
          {shown.map((p) => (
            <div key={p.id} className={'proj-card' + (p.id === currentId ? ' current' : '')} onClick={() => openP(p.id)} title="Open">
              <div className="pc-thumb" style={{ aspectRatio: p.aspect.replace(':', '/') }}>
                {thumbs[p.id] ? <img src={thumbs[p.id]} alt="" /> : <I.Clapper size={28} />}
                {p.id === currentId && <span className="pc-badge">Open now</span>}
                <span className="pc-dur">{fmtTime(projectDuration(p)).slice(0, 5)}</span>
              </div>
              <div className="pc-meta">
                <b>{p.name || 'Untitled'}</b>
                <small>{p.aspect} · {p.media.length} files · {ago(p.updatedAt)}</small>
              </div>
              <div className="pc-actions" onClick={(e) => e.stopPropagation()}>
                <button title="Duplicate" onClick={() => dup(p)}><I.Duplicate size={14} /></button>
                <button title="Delete" className="danger" onClick={() => remove(p)}><I.Trash size={14} /></button>
              </div>
            </div>
          ))}
        </div>
        <div className="proj-foot">
          <span><i className="lock-dot" /> Everything is stored in this browser on this computer, never uploaded.</span>
          {usage?.usage !== undefined && <span>{mb(usage.usage)} used{usage.quota ? ` of ${mb(usage.quota)}` : ''}</span>}
        </div>
      </div>
    </div>
  );
}
