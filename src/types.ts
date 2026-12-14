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
}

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
