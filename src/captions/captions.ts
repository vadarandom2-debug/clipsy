import { DEFAULT_TEXT, type TextStyle } from '../types';

export interface Caption { start: number; end: number; text: string }

export const CAPTION_STYLES: Record<string, TextStyle> = {
  Classic: { ...DEFAULT_TEXT, content: '', size: 64, weight: 800, color: '#ffffff', stroke: '#000000', background: null },
  Box: { ...DEFAULT_TEXT, content: '', size: 56, weight: 600, color: '#ffffff', stroke: null, background: '#000000b3' },
  Yellow: { ...DEFAULT_TEXT, content: '', size: 68, weight: 800, color: '#ffe14d', stroke: '#000000', background: null },
  Pop: { ...DEFAULT_TEXT, content: '', size: 76, weight: 800, color: '#ffffff', stroke: '#ff4d8d', background: null },
};

export const LANGUAGES: [string | null, string][] = [
  [null, 'Auto-detect'], ['english', 'English'], ['telugu', 'Telugu'], ['hindi', 'Hindi'], ['tamil', 'Tamil'],
  ['german', 'German'], ['spanish', 'Spanish'], ['french', 'French'], ['arabic', 'Arabic'], ['japanese', 'Japanese'],
];

export interface ModelInfo { id: string; name: string; note: string; teluguOnly?: boolean; wasmQ8Only?: boolean }

export const MODELS: ModelInfo[] = [
  { id: 'onnx-community/whisper-tiny', name: 'Fast', note: '~45 MB download, rougher' },
  { id: 'onnx-community/whisper-base', name: 'Balanced', note: '~80 MB download' },
  { id: 'onnx-community/whisper-small', name: 'Accurate', note: '~250 MB download, slow without a GPU' },
  {
    id: 'John-Elliot/whisper-telugu-small-onnx', name: 'Telugu',
    note: '~290 MB download. Trained on Telugu speech (IIT Madras SPRING Lab), much better for Telugu, Telugu only',
    teluguOnly: true, wasmQ8Only: true,
  },
];

export const TELUGU_FONT = '"Anek Telugu", "Noto Sans Telugu", sans-serif';

/**
 * Whisper gives sentence-ish chunks; break them into short on-screen lines,
 * sharing the chunk's time span by character count.
 */
export function toCaptions(chunks: { text: string; timestamp: [number, number | null] }[], total: number, maxWords = 6, maxDur = 3): Caption[] {
  const out: Caption[] = [];
  for (let i = 0; i < chunks.length; i++) {
    const c = chunks[i];
    const start = c.timestamp[0];
    const end = c.timestamp[1] ?? chunks[i + 1]?.timestamp[0] ?? total;
    const words = c.text.trim().split(/\s+/).filter(Boolean);
    if (!words.length || end <= start) continue;
    const chars = words.reduce((n, w) => n + w.length + 1, 0);
    const perChar = (end - start) / chars;
    let t = start, line: string[] = [], lineStart = start;
    for (const w of words) {
      line.push(w);
      t += (w.length + 1) * perChar;
      const sentenceEnd = /[.!?…]$/.test(w);
      if (line.length >= maxWords || t - lineStart >= maxDur || sentenceEnd) {
        out.push({ start: lineStart, end: t, text: line.join(' ') });
        line = [];
        lineStart = t;
      }
    }
    if (line.length) out.push({ start: lineStart, end, text: line.join(' ') });
  }
  // never overlap; drop slivers
  for (let i = 0; i < out.length - 1; i++) out[i].end = Math.min(out[i].end, out[i + 1].start);
  return out.filter((c) => c.end - c.start > 0.1);
}
