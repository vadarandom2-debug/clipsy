import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { nanoid } from 'nanoid';
import { current, isDraft } from 'immer';
import { DEFAULT_TEXT, TEXT_MEDIA, type Aspect, type Clip, type MediaItem, type Project, type Track } from './types';
import { speedOf } from './lib/clip';

const newProject = (): Project => ({
  id: nanoid(10),
  name: 'Untitled project',
  aspect: '16:9',
  media: [],
  tracks: [
    { id: nanoid(8), kind: 'video', name: 'Video 1', clips: [] },
    { id: nanoid(8), kind: 'audio', name: 'Audio 1', clips: [] },
  ],
  updatedAt: Date.now(),
});

interface State {
  project: Project;
  past: Project[];
  future: Project[];
  time: number;
  playing: boolean;
  zoom: number; // px per second
  selectedClipId: string | null;
  captionsOpen: boolean;
  saveState: 'saved' | 'saving';
  savedAt: number;
  projectsOpen: boolean;
  sheet: 'media' | 'edit' | null; // phone bottom sheets
  setSheet: (v: 'media' | 'edit' | null) => void;
  setProjectsOpen: (v: boolean) => void;
  loop: boolean;
  setCaptionsOpen: (v: boolean) => void;
  setLoop: (v: boolean) => void;

  // non-history
  setTime: (t: number) => void;
  setPlaying: (p: boolean) => void;
  setZoom: (z: number) => void;
  select: (id: string | null) => void;
  loadProject: (p: Project) => void;
  resetProject: () => void;

  // history-tracked
  rename: (name: string) => void;
  setAspect: (a: Aspect) => void;
  addMedia: (m: MediaItem) => void;
  removeMedia: (id: string) => void;
  addClip: (trackId: string, mediaId: string, start: number) => void;
  updateClip: (id: string, patch: Partial<Clip>, record?: boolean) => void;
  moveClip: (id: string, trackId: string, start: number) => void;
  splitAtPlayhead: () => void;
  deleteSelected: () => void;
  addTrack: (kind: Track['kind']) => void;
  detachAudio: (clipId: string) => string | null;
  addText: () => void;
  addCaptions: (caps: { start: number; end: number; text: string }[], style: import('./types').TextStyle, y: number) => void;
  styleTrackTexts: (trackId: string, from: string) => void;
  toggleTrack: (id: string, key: 'muted' | 'hidden' | 'locked') => void;
  deleteTrack: (id: string) => void;
  rippleDelete: () => void;
  duplicateSelected: () => void;
  checkpoint: () => void;
  undo: () => void;
  redo: () => void;
}

const clone = (p: Project) => structuredClone(isDraft(p) ? current(p) : p) as Project;

export function findClip(p: Project, id: string) {
  for (const t of p.tracks) {
    const c = t.clips.find((c) => c.id === id);
    if (c) return { track: t, clip: c };
  }
  return null;
}

export function projectDuration(p: Project) {
  let d = 0;
  for (const t of p.tracks) for (const c of t.clips) d = Math.max(d, c.start + c.duration);
  return d;
}

export const useEditor = create<State>()(
  immer((set, get) => {
    const commit = (fn: (p: Project) => void) =>
      set((s) => {
        s.past.push(clone(s.project as Project));
        if (s.past.length > 100) s.past.shift();
        s.future = [];
        fn(s.project as Project);
        s.project.updatedAt = Date.now();
      });

    return {
      project: newProject(),
      past: [],
      future: [],
      time: 0,
      playing: false,
      zoom: 60,
      selectedClipId: null,
      captionsOpen: false,
      saveState: 'saved',
      savedAt: Date.now(),
      projectsOpen: false,
      sheet: null,
      setSheet: (v) => set((s) => void (s.sheet = v)),
      setProjectsOpen: (v) => set((s) => void (s.projectsOpen = v)),
      loop: false,
      setCaptionsOpen: (v) => set((s) => void (s.captionsOpen = v)),
      setLoop: (v) => set((s) => void (s.loop = v)),

      setTime: (t) => set((s) => void (s.time = Math.max(0, t))),
      setPlaying: (p) => set((s) => void (s.playing = p)),
      setZoom: (z) => set((s) => void (s.zoom = Math.min(400, Math.max(10, z)))),
      select: (id) => set((s) => void (s.selectedClipId = id)),
      loadProject: (p) => set((s) => {
        s.project = p; s.past = []; s.future = []; s.time = 0; s.selectedClipId = null;
      }),
      resetProject: () => get().loadProject(newProject()),

      rename: (name) => commit((p) => void (p.name = name)),
      setAspect: (a) => commit((p) => void (p.aspect = a)),
      addMedia: (m) => commit((p) => void p.media.push(m)),
      removeMedia: (id) => commit((p) => {
        p.media = p.media.filter((m) => m.id !== id);
        for (const t of p.tracks) t.clips = t.clips.filter((c) => c.mediaId !== id);
      }),
      addClip: (trackId, mediaId, start) => commit((p) => {
        const m = p.media.find((m) => m.id === mediaId);
        const t = p.tracks.find((t) => t.id === trackId);
        if (!m || !t) return;
        t.clips.push({ id: nanoid(8), mediaId, start: Math.max(0, start), in: 0, duration: m.duration });
      }),
      updateClip: (id, patch, record = true) => {
        const apply = (p: Project) => { const f = findClip(p, id); if (f) Object.assign(f.clip, patch); };
        if (record) commit(apply);
        else set((s) => apply(s.project as Project));
      },
      moveClip: (id, trackId, start) => set((s) => {
        const p = s.project as Project;
        const f = findClip(p, id);
        const to = p.tracks.find((t) => t.id === trackId);
        if (!f || !to) return;
        f.clip.start = Math.max(0, start);
        if (f.track.id !== to.id) {
          f.track.clips = f.track.clips.filter((c) => c.id !== id);
          to.clips.push(f.clip);
        }
      }),
      splitAtPlayhead: () => {
        const { selectedClipId, time, project } = get();
        const sel = selectedClipId && findClip(project, selectedClipId);
        if (sel && sel.track.locked) return;
        const targets = selectedClipId
          ? [selectedClipId]
          : project.tracks.filter((t) => !t.locked).flatMap((t) => t.clips.filter((c) => time > c.start && time < c.start + c.duration).map((c) => c.id));
        if (!targets.length) return;
        commit((p) => {
          for (const id of targets) {
            const f = findClip(p, id);
            if (!f) continue;
            const c = f.clip;
            const cut = time - c.start;
            if (cut <= 0.05 || cut >= c.duration - 0.05) continue;
            f.track.clips.push({ ...structuredClone(current(c)), id: nanoid(8), start: time, in: c.in + cut * speedOf(c), duration: c.duration - cut, fadeIn: 0 });
            c.fadeOut = 0;
            c.duration = cut;
          }
        });
      },
      deleteSelected: () => {
        const id = get().selectedClipId;
        const f = id && findClip(get().project, id);
        if (!f || f.track.locked) return;
        commit((p) => { for (const t of p.tracks) t.clips = t.clips.filter((c) => c.id !== id); });
        set((s) => void (s.selectedClipId = null));
      },
      detachAudio: (clipId) => {
        const id = nanoid(8);
        let ok = false;
        commit((p) => {
          const f = findClip(p, clipId);
          if (!f || f.track.kind !== 'video' || f.clip.text) return;
          const { clip } = f;
          const end = clip.start + clip.duration;
          // first audio track with room for the clip, or a new one
          let t = p.tracks.find((t) => t.kind === 'audio' && !t.locked && t.clips.every((c) => c.start >= end - 1e-3 || c.start + c.duration <= clip.start + 1e-3));
          if (!t) {
            t = { id: nanoid(8), kind: 'audio', name: `Audio ${p.tracks.filter((t) => t.kind === 'audio').length + 1}`, clips: [] };
            p.tracks.push(t);
          }
          t.clips.push({ id, mediaId: clip.mediaId, start: clip.start, in: clip.in, duration: clip.duration,
            speed: clip.speed, volume: clip.volume === 0 ? 1 : clip.volume, fadeIn: clip.fadeIn, fadeOut: clip.fadeOut });
          clip.volume = 0; // the video keeps its picture, the sound now lives on the audio track
          ok = true;
        });
        if (ok) set((s) => void (s.selectedClipId = id));
        return ok ? id : null;
      },
      addTrack: (kind) => commit((p) => {
        const n = p.tracks.filter((t) => t.kind === kind).length + 1;
        const t: Track = { id: nanoid(8), kind, name: `${kind === 'video' ? 'Video' : 'Audio'} ${n}`, clips: [] };
        if (kind === 'video') p.tracks.unshift(t); else p.tracks.push(t);
      }),
      addText: () => {
        const id = nanoid(8);
        const { time } = get();
        commit((p) => {
          // put text on the top video track if the playhead is free there, else on a new top track
          let t = p.tracks.find((t) => t.kind === 'video' && !t.locked);
          const busy = t?.clips.some((c) => time < c.start + c.duration && time + 5 > c.start);
          if (!t || busy) {
            t = { id: nanoid(8), kind: 'video', name: 'Text ' + (p.tracks.filter((t) => t.name.startsWith('Text')).length + 1), clips: [] };
            p.tracks.unshift(t);
          }
          t.clips.push({ id, mediaId: TEXT_MEDIA, start: time, in: 0, duration: 5, text: { ...DEFAULT_TEXT } });
        });
        set((s) => void (s.selectedClipId = id));
      },
      addCaptions: (caps, style, y) => commit((p) => {
        // replace an existing captions track, else add one on top
        let t = p.tracks.find((t) => t.name === 'Captions');
        if (!t) {
          t = { id: nanoid(8), kind: 'video', name: 'Captions', clips: [] };
          p.tracks.unshift(t);
        }
        t.clips = caps.map((c) => ({
          id: nanoid(8), mediaId: TEXT_MEDIA, start: c.start, in: 0, duration: c.end - c.start,
          text: { ...style, content: c.text },
          transform: { x: 0, y, scale: 1, rotation: 0, opacity: 1 },
        }));
      }),
      styleTrackTexts: (trackId, from) => commit((p) => {
        const t = p.tracks.find((t) => t.id === trackId);
        const src = t?.clips.find((c) => c.id === from);
        if (!t || !src?.text) return;
        for (const c of t.clips) if (c.text && c.id !== from) {
          c.text = { ...src.text, content: c.text.content };
          c.transform = src.transform ? { ...src.transform } : undefined;
        }
      }),
      toggleTrack: (id, key) => commit((p) => {
        const t = p.tracks.find((t) => t.id === id);
        if (t) t[key] = !t[key];
      }),
      deleteTrack: (id) => commit((p) => {
        const t = p.tracks.find((t) => t.id === id);
        if (!t || p.tracks.filter((x) => x.kind === t.kind).length <= 1) return;
        p.tracks = p.tracks.filter((x) => x.id !== id);
      }),
      rippleDelete: () => {
        const id = get().selectedClipId;
        const f = id && findClip(get().project, id);
        if (!f || f.track.locked) return;
        commit((p) => {
          const g = findClip(p, id)!;
          const { start, duration } = g.clip;
          g.track.clips = g.track.clips.filter((c) => c.id !== id);
          for (const c of g.track.clips) if (c.start >= start + duration - 0.001) c.start -= duration;
        });
        set((s) => void (s.selectedClipId = null));
      },
      duplicateSelected: () => {
        const id = get().selectedClipId;
        const f = id && findClip(get().project, id);
        if (!f || f.track.locked) return;
        const newId = nanoid(8);
        commit((p) => {
          const g = findClip(p, id)!;
          const end = g.clip.start + g.clip.duration;
          // place right after the original, pushing past any clip in the way
          let start = end;
          for (const c of [...g.track.clips].sort((a, b) => a.start - b.start))
            if (c.start < start + g.clip.duration && c.start + c.duration > start) start = c.start + c.duration;
          g.track.clips.push({ ...g.clip, id: newId, start });
        });
        set((s) => void (s.selectedClipId = newId));
      },
      checkpoint: () => set((s) => {
        s.past.push(clone(s.project as Project)); s.future = [];
      }),
      undo: () => set((s) => {
        const prev = s.past.pop();
        if (!prev) return;
        s.future.push(clone(s.project as Project));
        s.project = prev;
      }),
      redo: () => set((s) => {
        const next = s.future.pop();
        if (!next) return;
        s.past.push(clone(s.project as Project));
        s.project = next;
      }),
    };
  }),
);
