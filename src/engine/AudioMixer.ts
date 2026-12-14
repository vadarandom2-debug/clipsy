import type { AVElement } from './MediaPool';

/** Routes every media element through Web Audio: element → clip gain → master. */
export class AudioMixer {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private nodes = new Map<AVElement, { src: MediaElementAudioSourceNode; gain: GainNode }>();
  private pending = new Map<AVElement, number>();

  /** Must be called from a user gesture (e.g. pressing play). */
  async start() {
    if (!this.ctx) {
      this.ctx = new AudioContext({ latencyHint: 'interactive' });
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      for (const [el, v] of this.pending) this.setVolume(el, v);
      this.pending.clear();
    }
    if (this.ctx.state !== 'running') await this.ctx.resume();
  }

  setVolume(el: AVElement, volume: number) {
    if (!this.ctx || !this.master) {
      // before the context exists, fall back to the element's own volume
      el.volume = Math.min(1, Math.max(0, volume));
      this.pending.set(el, volume);
      return;
    }
    let n = this.nodes.get(el);
    if (!n) {
      const src = this.ctx.createMediaElementSource(el);
      const gain = this.ctx.createGain();
      src.connect(gain).connect(this.master);
      el.volume = 1;
      n = { src, gain };
      this.nodes.set(el, n);
    }
    if (Math.abs(n.gain.gain.value - volume) > 0.001) n.gain.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.015);
  }

  remove(el: AVElement) {
    const n = this.nodes.get(el);
    if (n) { n.src.disconnect(); n.gain.disconnect(); }
    this.nodes.delete(el);
    this.pending.delete(el);
  }

  setMaster(v: number) {
    if (this.master) this.master.gain.value = v;
  }
}
