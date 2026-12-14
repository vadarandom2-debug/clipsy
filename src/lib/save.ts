import { useEditor } from '../store';
import { saveProject, saveThumb } from './storage';

/** Small picture of the current frame for the projects library. */
function thumbOf(): string | undefined {
  const src = document.querySelector<HTMLCanvasElement>('.stage canvas');
  if (!src?.width) return;
  const c = document.createElement('canvas');
  const k = 320 / Math.max(src.width, src.height);
  c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
  c.getContext('2d')!.drawImage(src, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.7);
}

export async function saveNow() {
  const st = useEditor.getState();
  useEditor.setState({ saveState: 'saving' });
  await saveProject(st.project);
  const t = st.project.tracks.some((tr) => tr.clips.length) ? thumbOf() : undefined;
  if (t) await saveThumb(st.project.id, t);
  useEditor.setState({ saveState: 'saved', savedAt: Date.now() });
}

