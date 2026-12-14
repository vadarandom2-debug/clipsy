import type { Anim, Clip } from '../types';

/** What an animation does to a layer at one moment. */
export interface AnimFx {
  dx: number; dy: number; scale: number; rot: number; opacity: number;
  white: number; // 0..1 mix toward white
  mask: number; // 0 none, 1 wipe-left, 2 wipe-down, 3 iris
  reveal: number; // 0..1 how much the mask shows
  blur: number; // uv radius
  split: number; // rgb split, uv
}
export const NO_FX: AnimFx = { dx: 0, dy: 0, scale: 1, rot: 0, opacity: 1, white: 0, mask: 0, reveal: 1, blur: 0, split: 0 };

const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
const backOut = (x: number) => 1 + 2.7 * Math.pow(x - 1, 3) + 1.7 * Math.pow(x - 1, 2);

/** p: 0 = fully hidden, 1 = fully shown. dir: +1 entering, -1 leaving. */
function apply(fx: AnimFx, a: Anim, raw: number, dir: 1 | -1, W: number, H: number) {
  const p = easeOut(raw), q = 1 - p;
  switch (a.type) {
    case 'fade': fx.opacity *= p; break;
    case 'flash': fx.white = Math.max(fx.white, q); break;
    case 'zoom-in': fx.scale *= 1 + 0.6 * q; fx.opacity *= Math.min(1, raw * 2.5); break;
    case 'zoom-out': fx.scale *= 0.4 + 0.6 * p; fx.opacity *= p; break;
    case 'pop': fx.scale *= Math.max(0, backOut(raw)); break;
    case 'slide-left': fx.dx += q * W * dir; break;
    case 'slide-right': fx.dx -= q * W * dir; break;
    case 'slide-up': fx.dy += q * H * dir; break;
    case 'slide-down': fx.dy -= q * H * dir; break;
    case 'spin': fx.rot += q * 200 * dir; fx.scale *= 0.15 + 0.85 * p; fx.opacity *= Math.min(1, raw * 2); break;
    case 'wipe-left': fx.mask = 1; fx.reveal = dir === 1 ? p : -p; break; // negative = reveal from other side
    case 'wipe-down': fx.mask = 2; fx.reveal = dir === 1 ? p : -p; break;
    case 'iris': fx.mask = 3; fx.reveal = p; break;
    case 'blur': fx.blur = Math.max(fx.blur, q * 0.04); fx.opacity *= Math.min(1, raw * 1.5); break;
    case 'glitch': {
      const jitter = Math.sin(raw * 97) * Math.sin(raw * 31);
      fx.split = Math.max(fx.split, q * 0.04); fx.dx += jitter * q * W * 0.05; fx.opacity *= raw > 0.15 || Math.sin(raw * 200) > 0 ? 1 : 0;
      break;
    }
  }
}

export function animAt(c: Clip, t: number, W: number, H: number): AnimFx {
  if (!c.animIn && !c.animOut) return NO_FX;
  const fx = { ...NO_FX };
  const intoClip = t - c.start, left = c.start + c.duration - t;
  if (c.animIn && intoClip < c.animIn.duration) apply(fx, c.animIn, Math.max(0, intoClip / c.animIn.duration), 1, W, H);
  if (c.animOut && left < c.animOut.duration) apply(fx, c.animOut, Math.max(0, left / c.animOut.duration), -1, W, H);
  return fx;
}
