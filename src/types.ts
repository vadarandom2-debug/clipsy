export type MediaKind = 'video' | 'audio' | 'image';

export interface MediaItem {
  id: string;
  name: string;
  kind: MediaKind;
  duration: number; // seconds (images default 5)
  width?: number;
  height?: number;
  thumb?: string; // data URL
  frames?: string[]; // filmstrip thumbs, evenly spaced over duration
  peaks?: number[]; // audio peaks 0..1, evenly spaced over duration
}

export interface Transform {
  x: number; // offset from centre, in output pixels
  y: number;
  scale: number; // 1 = fit inside frame
  rotation: number; // degrees
  opacity: number; // 0..1
}

export const DEFAULT_TRANSFORM: Transform = { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1 };

export interface Clip {
  id: string;
  mediaId: string;
  start: number; // position on timeline (s)
  in: number; // offset into source (s)
  duration: number; // length on timeline (s)
  transform?: Transform;
  volume?: number; // 0..2, default 1
  speed?: number; // 0.25..4, default 1
  fadeIn?: number; // seconds
  fadeOut?: number; // seconds
  filter?: Filter;
  chroma?: Chroma; // green-screen key
  blend?: BlendMode;
  animIn?: Anim; // entrance (also the second half of a transition)
  animOut?: Anim; // exit (also the first half of a transition)
  text?: TextStyle; // present => this is a text clip (mediaId is TEXT_MEDIA)
}

export const TEXT_MEDIA = 'text';

export interface Chroma {
  color: string; // key colour, #rrggbb
  similarity: number; // 0..1, how close to the key gets removed
  smoothness: number; // 0..1, soft edge width
  spill: number; // 0..1, remove green/blue fringe
}
export const DEFAULT_CHROMA: Chroma = { color: '#00ff00', similarity: 0.4, smoothness: 0.08, spill: 0.5 };

export const ANIMS = [
  ['fade', 'Fade'], ['flash', 'Flash'], ['zoom-in', 'Zoom in'], ['zoom-out', 'Zoom out'], ['pop', 'Pop'],
  ['slide-left', 'Slide ←'], ['slide-right', 'Slide →'], ['slide-up', 'Slide ↑'], ['slide-down', 'Slide ↓'],
  ['spin', 'Spin'], ['wipe-left', 'Wipe'], ['wipe-down', 'Wipe ↓'], ['iris', 'Iris'], ['blur', 'Blur'], ['glitch', 'Glitch'],
] as const;
export type AnimType = (typeof ANIMS)[number][0];
export interface Anim { type: AnimType; duration: number }

export const BLEND_MODES = ['normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'add', 'difference', 'soft light', 'color dodge'] as const;
export type BlendMode = (typeof BLEND_MODES)[number];

export interface Filter {
  brightness: number; // -1..1
  contrast: number; // 0..2
  saturation: number; // 0..2
  temperature: number; // -1..1 (cool..warm)
}

export const DEFAULT_FILTER: Filter = { brightness: 0, contrast: 1, saturation: 1, temperature: 0 };

export const FILTER_PRESETS: Record<string, Filter> = {
  None: DEFAULT_FILTER,
  Vivid: { brightness: 0.03, contrast: 1.15, saturation: 1.4, temperature: 0 },
  Warm: { brightness: 0.02, contrast: 1.05, saturation: 1.1, temperature: 0.35 },
  Cool: { brightness: 0, contrast: 1.05, saturation: 0.95, temperature: -0.35 },
  'B&W': { brightness: 0, contrast: 1.2, saturation: 0, temperature: 0 },
  Faded: { brightness: 0.08, contrast: 0.8, saturation: 0.7, temperature: 0.1 },
  Drama: { brightness: -0.05, contrast: 1.35, saturation: 0.85, temperature: -0.1 },
};

export interface TextStyle {
  content: string;
  font: string;
  size: number; // px at output resolution
  color: string;
  weight: number;
  align: 'left' | 'center' | 'right';
  background: string | null;
  stroke: string | null;
}

export const DEFAULT_TEXT: TextStyle = {
  content: 'Your text',
  font: 'Inter, "Anek Telugu", system-ui, sans-serif',
  size: 96,
  color: '#ffffff',
  weight: 800,
  align: 'center',
  background: null,
  stroke: '#000000',
};

export type TrackKind = 'video' | 'audio';

export interface Track {
  id: string;
  kind: TrackKind;
  name: string;
  clips: Clip[];
  muted?: boolean;
  hidden?: boolean;
  locked?: boolean;
}

export type Aspect = '16:9' | '9:16' | '1:1';

export interface Project {
  id: string;
  name: string;
  aspect: Aspect;
  media: MediaItem[];
  tracks: Track[];
  updatedAt: number;
}

export const RESOLUTIONS: Record<Aspect, [number, number]> = {
  '16:9': [1920, 1080],
  '9:16': [1080, 1920],
  '1:1': [1080, 1080],
};
