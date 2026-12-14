import { useEditor, findClip, projectDuration } from '../store';
import { DEFAULT_CHROMA, type MediaItem } from '../types';
import type { MenuItem } from './ContextMenu';
import * as I from './Icons';
import { canDetach, detachAudio, saveClipAudio, saveMediaAudio } from '../lib/audioActions';

const st = () => useEditor.getState();

export function clipMenu(clipId: string): MenuItem[] {
  const s = st();
  const f = findClip(s.project, clipId);
  if (!f) return [];
  const { clip, track } = f;
  const visual = track.kind === 'video';
  const end = clip.start + clip.duration;
  const atPlayhead = s.time > clip.start && s.time < end;
  const fades = !!(clip.fadeIn || clip.fadeOut);
  const muted = clip.volume === 0;
  s.select(clipId);
  return [
    { label: 'Play from clip start', icon: <I.Play size={14} />, onClick: () => { st().setTime(clip.start); st().setPlaying(true); } },
    { label: 'Go to clip start', icon: <I.SkipStart size={14} />, onClick: () => st().setTime(clip.start) },
    { label: 'Go to clip end', icon: <I.SkipEnd size={14} />, onClick: () => st().setTime(Math.max(clip.start, end - 1 / 30)) },
    '-',
    { label: 'Split at playhead', icon: <I.Scissors size={14} />, kbd: 'S', disabled: !atPlayhead || track.locked, onClick: () => { st().select(clipId); st().splitAtPlayhead(); } },
    { label: 'Duplicate', icon: <I.Duplicate size={14} />, kbd: '⌘D', disabled: track.locked, onClick: () => { st().select(clipId); st().duplicateSelected(); } },
    '-',
    { label: fades ? 'Remove fades' : 'Fade in & out', icon: <I.SecFade />, disabled: track.locked, onClick: () => st().updateClip(clipId, fades ? { fadeIn: 0, fadeOut: 0 } : { fadeIn: Math.min(0.5, clip.duration / 4), fadeOut: Math.min(0.5, clip.duration / 4) }) },
    ...(visual && !clip.text ? [{ label: 'Green screen', icon: <I.SecKey />, checked: !!clip.chroma, disabled: track.locked, onClick: () => st().updateClip(clipId, { chroma: clip.chroma ? undefined : DEFAULT_CHROMA }) }] : []),
    ...(visual ? [{ label: 'Reset position & look', icon: <I.SecTransform />, disabled: track.locked, onClick: () => st().updateClip(clipId, { transform: undefined, filter: undefined, blend: undefined, chroma: undefined }) }] : []),
    ...(!clip.text && track.kind === 'audio' || (!clip.text && visual) ? [{ label: muted ? 'Unmute clip' : 'Mute clip', icon: muted ? <I.SpeakerOff /> : <I.Speaker />, disabled: track.locked, onClick: () => st().updateClip(clipId, { volume: muted ? 1 : 0 }) }] : []),
    '-',
    ...(canDetach(clipId) ? [{ label: 'Detach audio', icon: <I.WavePlus size={14} />, onClick: () => detachAudio(clipId) }] : []),
    ...(!clip.text && f && project_has_sound(clip.mediaId) ? [{ label: 'Save clip audio (WAV)', icon: <I.AudioNote size={14} />, onClick: () => saveClipAudio(clipId) }] : []),
    '-',
    { label: 'Delete', icon: <I.Trash size={14} />, kbd: '⌫', danger: true, disabled: track.locked, onClick: () => { st().select(clipId); st().deleteSelected(); } },
    { label: 'Ripple delete', icon: <I.Ripple size={14} />, kbd: '⇧⌫', danger: true, disabled: track.locked, onClick: () => { st().select(clipId); st().rippleDelete(); } },
  ];
}

export function trackMenu(trackId: string): MenuItem[] {
  const s = st();
  const t = s.project.tracks.find((t) => t.id === trackId);
  if (!t) return [];
  const many = s.project.tracks.filter((x) => x.kind === t.kind).length > 1;
  return [
    ...(t.kind === 'video' ? [{ label: 'Hidden', icon: <I.EyeOff />, checked: t.hidden, onClick: () => st().toggleTrack(trackId, 'hidden') }] : []),
    { label: 'Muted', icon: <I.SpeakerOff />, checked: t.muted, onClick: () => st().toggleTrack(trackId, 'muted') },
    { label: 'Locked', icon: <I.Lock />, checked: t.locked, onClick: () => st().toggleTrack(trackId, 'locked') },
    '-',
    { label: 'Add video track', icon: <I.FilmPlus size={14} />, onClick: () => st().addTrack('video') },
    { label: 'Add audio track', icon: <I.WavePlus size={14} />, onClick: () => st().addTrack('audio') },
    '-',
    { label: 'Delete track', icon: <I.Close size={14} />, danger: true, disabled: !many,
      onClick: () => (!t.clips.length || confirm(`Delete ${t.name} and its clips?`)) && st().deleteTrack(trackId) },
  ];
}

export function timelineMenu(time: number, fit: () => void): MenuItem[] {
  return [
    { label: 'Move playhead here', icon: <I.FrameFwd size={14} />, onClick: () => st().setTime(time) },
    { label: 'Play from here', icon: <I.Play size={14} />, kbd: 'Space', onClick: () => { st().setTime(time); st().setPlaying(true); } },
    '-',
    { label: 'Add text here', icon: <I.TextAdd size={14} />, kbd: 'T', onClick: () => { st().setTime(time); st().addText(); } },
    { label: 'Generate captions…', icon: <I.Captions size={14} />, onClick: () => document.querySelector<HTMLButtonElement>('[title="Generate subtitles from speech"]')?.click() },
    '-',
    { label: 'Add video track', icon: <I.FilmPlus size={14} />, onClick: () => st().addTrack('video') },
    { label: 'Add audio track', icon: <I.WavePlus size={14} />, onClick: () => st().addTrack('audio') },
    { label: 'Zoom to fit', icon: <I.Fit size={14} />, kbd: 'Z', onClick: fit },
  ];
}

export function mediaMenu(m: MediaItem): MenuItem[] {
  const s = st();
  const track = s.project.tracks.find((t) => !t.locked && (t.kind === 'audio') === (m.kind === 'audio') && !t.name.startsWith('Captions') && !t.name.startsWith('Text'));
  return [
    { label: 'Add at playhead', icon: <I.FrameFwd size={14} />, disabled: !track, onClick: () => track && st().addClip(track.id, m.id, st().time) },
    { label: 'Add to end', icon: <I.SkipEnd size={14} />, disabled: !track,
      onClick: () => track && st().addClip(track.id, m.id, Math.max(0, ...track.clips.map((c) => c.start + c.duration))) },
    ...(m.kind !== 'image' ? [{ label: 'Save audio as WAV', icon: <I.AudioNote size={14} />, onClick: () => saveMediaAudio(m.id) }] : []),
    '-',
    { label: 'Remove from project', icon: <I.Trash size={14} />, danger: true, onClick: () => document.querySelector<HTMLButtonElement>(`[data-remove="${m.id}"]`)?.click() },
  ];
}

export function previewMenu(view: { fit: () => void; zoom: (z: number) => void; snapshot: () => void }): MenuItem[] {
  const s = st();
  return [
    { label: s.playing ? 'Pause' : 'Play', icon: s.playing ? <I.Pause size={14} /> : <I.Play size={14} />, kbd: 'Space', disabled: !projectDuration(s.project), onClick: () => st().setPlaying(!st().playing) },
    '-',
    { label: 'Fit to panel', icon: <I.Fit size={14} />, onClick: view.fit },
    { label: 'Zoom 100%', icon: <span className="ctx-txt">1×</span>, onClick: () => view.zoom(1) },
    { label: 'Zoom 200%', icon: <span className="ctx-txt">2×</span>, onClick: () => view.zoom(2) },
    '-',
    { label: 'Add text', icon: <I.TextAdd size={14} />, kbd: 'T', onClick: () => st().addText() },
    { label: 'Save frame as PNG', icon: <I.ImageIcon size={14} />, onClick: view.snapshot },
  ];
}

function project_has_sound(mediaId: string) {
  const m = st().project.media.find((x) => x.id === mediaId);
  return !!m && m.kind !== 'image';
}
