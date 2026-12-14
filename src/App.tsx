import { ContextMenuHost } from './components/ContextMenu';
import { useEffect } from 'react';
import { useEditor } from './store';
import { loadLastProject, saveProject } from './lib/storage';
import { TopBar } from './components/TopBar';
import { MediaBin } from './components/MediaBin';
import { Preview } from './components/Preview';
import { Inspector } from './components/Inspector';
import { Timeline } from './components/Timeline';
import { IconDefs } from './components/Icons';

function useAutosave() {
  useEffect(() => {
    loadLastProject().then((p) => p && useEditor.getState().loadProject(p));
    let timer = 0;
    const flush = () => { clearTimeout(timer); saveProject(useEditor.getState().project); };
    window.addEventListener('pagehide', flush);
    return useEditor.subscribe((s, prev) => {
      if (s.project === prev.project) return;
      clearTimeout(timer);
      timer = window.setTimeout(() => saveProject(useEditor.getState().project), 500);
    });
  }, []);
}

function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tgt = e.target as HTMLElement | null;
      if (tgt?.matches?.('input, select, textarea')) return;
      const s = useEditor.getState();
      const mod = e.metaKey || e.ctrlKey;
      if (e.code === 'Space') { e.preventDefault(); s.setPlaying(!s.playing); }
      else if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? s.redo() : s.undo(); }
      else if (e.key === 's' && !mod) s.splitAtPlayhead();
      else if ((e.key === 'Backspace' || e.key === 'Delete') && e.shiftKey) s.rippleDelete();
      else if (e.key === 'Backspace' || e.key === 'Delete') s.deleteSelected();
      else if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); s.duplicateSelected(); }
      else if (e.key === 'z' && !mod) document.querySelector<HTMLButtonElement>('[title^="Zoom to fit"]')?.click();
      else if (e.key === 'Escape') s.select(null);
      else if (e.key === 't' && !mod) s.addText();
      else if (mod && e.key.toLowerCase() === 'e') { e.preventDefault(); document.querySelector<HTMLButtonElement>('[title^="Export video"]')?.click(); }
      else if (e.key === 'ArrowLeft') s.setTime(s.time - (e.shiftKey ? 1 : 1 / 30));
      else if (e.key === 'ArrowRight') s.setTime(s.time + (e.shiftKey ? 1 : 1 / 30));
      else if (e.key === 'Home') s.setTime(0);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

export default function App() {
  useAutosave();
  useShortcuts();
  return (
    <div className="app">
      <IconDefs />
      <TopBar />
      <div className="main">
        <MediaBin />
        <Preview />
        <Inspector />
      </div>
      <Timeline />
      <ContextMenuHost />
    </div>
  );
}
