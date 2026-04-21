/* ============================================================
   AUDIO — Chiptune synthesizer via WebAudio API
   ============================================================ */

type OscillatorType = 'square' | 'sine' | 'sawtooth' | 'triangle';

interface IAudioCtx {
  ctx: AudioContext | null;
  muted: boolean;
  bgmSource: GainNode | null;
  init(): void;
  blip(freq?: number, dur?: number, type?: OscillatorType, vol?: number): void;
  hover(): void;
  click(): void;
  coin(): void;
  select(): void;
  playBgm(): void;
  stopBgm(): void;
}

export const AudioCtx: IAudioCtx = {
  ctx: null,
  muted: true,
  bgmSource: null,

  init() {
    try {
      if (!this.ctx) {
        this.ctx = new (window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext!)();
      }
    } catch (e) {
      console.warn('AudioContext init failed', e);
    }
  },

  blip(freq = 880, dur = 0.05, type: OscillatorType = 'square', vol = 0.04) {
    if (this.muted) return;
    try {
      this.init();
      if (!this.ctx) return;
      const ctx = this.ctx;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, ctx.currentTime);
      g.gain.setValueAtTime(vol, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
      o.connect(g).connect(ctx.destination);
      o.start();
      o.stop(ctx.currentTime + dur);
    } catch (e) {
      console.warn('Audio blip failed', e);
    }
  },

  hover()  { this.blip(660, 0.03, 'square', 0.02); },
  click()  { this.blip(220, 0.08, 'square', 0.05); setTimeout(() => this.blip(440, 0.06, 'square', 0.04), 40); },
  coin()   { this.blip(988, 0.05); setTimeout(() => this.blip(1318, 0.12), 60); },
  select() { this.blip(523, 0.04); setTimeout(() => this.blip(784, 0.05), 50); },

  playBgm() {
    if (this.muted || this.bgmSource) return;
    this.init();
    if (!this.ctx) return;
    try {
      const ctx = this.ctx;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, ctx.currentTime);
      g.gain.linearRampToValueAtTime(0.04, ctx.currentTime + 0.2);
      g.connect(ctx.destination);
      const melody: [number, number][] = [
        [523.25, 0.1], [0, 0.05], [523.25, 0.1], [0, 0.05], [659.25, 0.1], [783.99, 0.15],
        [0, 0.05], [659.25, 0.1], [783.99, 0.3], [0, 0.2],
      ];
      let t = ctx.currentTime + 0.05;
      melody.forEach(([f, d]) => {
        if (f > 0) {
          const o = ctx.createOscillator();
          o.type = 'square';
          o.frequency.setValueAtTime(f, t);
          o.connect(g);
          o.start(t);
          o.stop(t + d);
        }
        t += d;
      });
      this.bgmSource = g;
    } catch (e) {
      console.warn('BGM play failed', e);
    }
  },

  stopBgm() {
    if (this.bgmSource) {
      try { this.bgmSource.disconnect(); } catch (_) {}
      this.bgmSource = null;
    }
  },
};
