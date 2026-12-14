import { useEffect } from 'react';
import { useEditor, projectDuration } from './store';
import { loadLastProject, saveProject } from './lib/storage';
import { TopBar } from './components/TopBar';
import { MediaBin } from './components/MediaBin';
import { Preview } from './components/Preview';
import { Inspector } from './components/Inspector';
import { Timeline } from './components/Timeline';

function usePlaybackClock() {
  const playing = useEditor((s) => s.playing);
  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const st = useEditor.getState();
      const t = st.time + (now - last) / 1000;
      last = now;
      if (t >= projectDuration(st.project)) { st.setPlaying(false); st.setTime(projectDuration(st.project)); return; }
      st.setTime(t);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);
}

function useAutosave() {
  useEffect(() => {
    loadLastProject().then((p) => p && useEditor.getState().loadProject(p));
    let timer = 0;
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
      else if (e.key === 'ArrowLeft') s.setTime(s.time - (e.shiftKey ? 1 : 1 / 30));
      else if (e.key === 'ArrowRight') s.setTime(s.time + (e.shiftKey ? 1 : 1 / 30));
      else if (e.key === 'Home') s.setTime(0);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

export default function App() {
  usePlaybackClock();
  useAutosave();
  useShortcuts();
  return (
    <div className="app">
      <TopBar />
      <div className="main">
        <MediaBin />
        <Preview />
        <Inspector />
      </div>
      <Timeline />
    </div>
  );
}
