import type { TextStyle } from '../types';

/**
 * Rasterises text clips into canvases (cached per style), which the
 * compositor then treats like any image. Texts are drawn at a "natural"
 * size so transform.scale = 1 means style.size px at output resolution.
 */
export class TextRenderer {
  private cache = new Map<string, { canvas: HTMLCanvasElement; key: string }>();
  private loading = new Set<string>();
  /** Called when a font finishes loading, so the frame can be redrawn with it. */
  onFontLoaded: () => void = () => {};

  get(clipId: string, style: TextStyle, outW: number): HTMLCanvasElement {
    const font = fontOf(style);
    if (!document.fonts.check(font, style.content) && !this.loading.has(font + style.content)) {
      const k = font + style.content;
      this.loading.add(k);
      document.fonts.load(font, style.content).then(() => { this.cache.clear(); this.onFontLoaded(); }).finally(() => this.loading.delete(k));
    }
    const key = JSON.stringify(style) + outW + document.fonts.size;
    const hit = this.cache.get(clipId);
    if (hit && hit.key === key) return hit.canvas;
    const canvas = hit?.canvas ?? document.createElement('canvas');
    draw(canvas, style, outW);
    this.cache.set(clipId, { canvas, key });
    return canvas;
  }

  gc(live: Set<string>) {
    for (const id of this.cache.keys()) if (!live.has(id)) this.cache.delete(id);
  }
}

const fontOf = (s: TextStyle) => `${s.weight} ${s.size}px ${s.font}`;

/** Make sure every font used by these texts is loaded (used before export). */
export async function loadFonts(styles: TextStyle[]) {
  await Promise.all(styles.map((s) => document.fonts.load(fontOf(s), s.content).catch(() => [])));
}

function draw(c: HTMLCanvasElement, s: TextStyle, outW: number) {
  const g = c.getContext('2d')!;
  const font = fontOf(s);
  g.font = font;
  const lines = (s.content || ' ').split('\n');
  const lineH = s.size * 1.2;
  const pad = s.background ? s.size * 0.35 : s.size * 0.1;
  const textW = Math.min(outW * 2, Math.max(...lines.map((l) => g.measureText(l).width)));
  c.width = Math.ceil(textW + pad * 2);
  c.height = Math.ceil(lines.length * lineH + pad * 2);
  g.font = font; // resizing resets context state
  g.textBaseline = 'middle';
  g.textAlign = s.align;
  if (s.background) {
    g.fillStyle = s.background;
    const r = s.size * 0.25;
    g.beginPath();
    g.roundRect(0, 0, c.width, c.height, r);
    g.fill();
  }
  const x = s.align === 'left' ? pad : s.align === 'right' ? c.width - pad : c.width / 2;
  lines.forEach((line, i) => {
    const y = pad + lineH * (i + 0.5);
    if (s.stroke) {
      g.lineJoin = 'round';
      g.lineWidth = Math.max(2, s.size / 10);
      g.strokeStyle = s.stroke;
      g.strokeText(line, x, y);
    }
    g.fillStyle = s.color;
    g.fillText(line, x, y);
  });
}
