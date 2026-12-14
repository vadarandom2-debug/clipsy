/// <reference lib="webworker" />
import { pipeline, type AutomaticSpeechRecognitionPipeline } from '@huggingface/transformers';

export type WorkerIn = { audio: Float32Array; model: string; language: string | null; wasmQ8Only?: boolean };
export type WorkerOut =
  | { type: 'loading'; progress: number; file?: string }
  | { type: 'transcribing' }
  | { type: 'done'; chunks: { text: string; timestamp: [number, number | null] }[] }
  | { type: 'error'; message: string };

const post = (m: WorkerOut) => (self as unknown as Worker).postMessage(m);
let cached: { model: string; asr: AutomaticSpeechRecognitionPipeline } | null = null;

async function load(model: string, wasmQ8Only = false) {
  if (cached?.model === model) return cached.asr;
  const files = new Map<string, { loaded: number; total: number }>();
  const progress_callback = (p: { status: string; file?: string; loaded?: number; total?: number }) => {
    if (p.status !== 'progress' || !p.file || !p.total) return;
    files.set(p.file, { loaded: p.loaded ?? 0, total: p.total });
    let l = 0, t = 0;
    for (const f of files.values()) { l += f.loaded; t += f.total; }
    post({ type: 'loading', progress: t ? l / t : 0, file: p.file });
  };
  const hasGPU = !wasmQ8Only && 'gpu' in navigator && !!(await (navigator as unknown as { gpu: { requestAdapter(): Promise<unknown> } }).gpu.requestAdapter().catch(() => null));
  let asr: AutomaticSpeechRecognitionPipeline;
  try {
    asr = await pipeline('automatic-speech-recognition', model, hasGPU
      // q4 decoders loop on repeated syllables on WebGPU; fp16 is reliable and still fast
      ? { device: 'webgpu', dtype: { encoder_model: 'fp16', decoder_model_merged: 'fp16' }, progress_callback }
      : { device: 'wasm', dtype: 'q8', progress_callback }) as AutomaticSpeechRecognitionPipeline;
  } catch (e) {
    if (!hasGPU) throw e;
    asr = await pipeline('automatic-speech-recognition', model, { device: 'wasm', dtype: 'q8', progress_callback }) as AutomaticSpeechRecognitionPipeline;
  }
  cached = { model, asr };
  return asr;
}

self.onmessage = async (e: MessageEvent<WorkerIn>) => {
  try {
    const { audio, model, language, wasmQ8Only } = e.data;
    const asr = await load(model, wasmQ8Only);
    post({ type: 'transcribing' });
    const out = await asr(audio, {
      chunk_length_s: 30,
      stride_length_s: 5,
      return_timestamps: true,
      ...(language && !model.endsWith('.en') ? { language, task: 'transcribe' } : {}),
    });
    const res = Array.isArray(out) ? out[0] : out;
    post({ type: 'done', chunks: (res.chunks ?? []) as { text: string; timestamp: [number, number | null] }[] });
  } catch (err) {
    post({ type: 'error', message: (err as Error).message ?? String(err) });
  }
};
