import { useEditor, findClip } from '../store';
import { extractMediaAudio, extractRange } from './wav';
import { toast } from '../components/Toast';

const st = () => useEditor.getState();

export function canDetach(clipId: string) {
  const f = findClip(st().project, clipId);
  const m = f && st().project.media.find((m) => m.id === f.clip.mediaId);
  return !!(f && m && f.track.kind === 'video' && !f.clip.text && m.kind === 'video' && !f.track.locked);
}

export function detachAudio(clipId: string) {
  if (st().detachAudio(clipId)) toast('Audio moved to its own track');
}

async function run(job: () => Promise<void>, busy: string) {
  toast(busy);
  try { await job(); toast('Saved WAV to your Downloads'); } catch (e) { toast((e as Error).message); }
}

/** The sound of one clip as heard on the timeline (trim, speed, fades). */
export function saveClipAudio(clipId: string) {
  const p = st().project;
  const f = findClip(p, clipId);
  const m = f && p.media.find((m) => m.id === f.clip.mediaId);
  if (!f || !m) return;
  const clip = { ...f.clip, volume: f.clip.volume || 1 };
  const solo = { ...p, tracks: [{ ...f.track, muted: false, clips: [clip] }] };
  run(() => extractRange(solo, clip.start, clip.start + clip.duration, m.name.replace(/\.[^.]+$/, '') + ' (clip)'), 'Extracting audio…');
}

export function saveMediaAudio(mediaId: string) {
  const m = st().project.media.find((m) => m.id === mediaId);
  if (m) run(() => extractMediaAudio(m.id, m.name), 'Extracting audio…');
}

export function saveMixAudio(duration: number) {
  const p = st().project;
  run(() => extractRange(p, 0, duration, (p.name || 'clipsy') + ' (audio)'), 'Mixing audio…');
}
