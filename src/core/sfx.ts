/** Синтезированные звуки на Web Audio API — без внешних файлов. */

export type SfxName =
  | 'tap'
  | 'place'
  | 'back'
  | 'correct'
  | 'wrong'
  | 'win'
  | 'star'
  | 'flip'
  | 'note'
  | 'fail';

class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private unlocked = false;

  /** Вызывается по первому жесту пользователя. */
  unlock(): void {
    if (this.unlocked) {
      void this.ctx?.resume();
      return;
    }
    try {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.unlocked = true;
      void this.ctx.resume();
    } catch {
      /* звук необязателен */
    }
  }

  private tone(
    freq: number,
    dur: number,
    opts: { type?: OscillatorType; delay?: number; gain?: number; slideTo?: number } = {},
  ): void {
    if (!this.ctx || !this.master) return;
    const { type = 'sine', delay = 0, gain = 0.16, slideTo } = opts;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  play(name: SfxName, param = 0): void {
    if (!this.ctx || !this.master) return;
    switch (name) {
      case 'tap':
        this.tone(660, 0.07, { type: 'triangle', gain: 0.08 });
        break;
      case 'place':
        this.tone(520, 0.09, { type: 'triangle', gain: 0.12 });
        this.tone(780, 0.08, { type: 'triangle', gain: 0.08, delay: 0.05 });
        break;
      case 'back':
        this.tone(420, 0.09, { type: 'triangle', gain: 0.1, slideTo: 300 });
        break;
      case 'correct':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
          this.tone(f, 0.16, { type: 'triangle', gain: 0.14, delay: i * 0.08 }),
        );
        break;
      case 'wrong':
        this.tone(220, 0.28, { type: 'sawtooth', gain: 0.1, slideTo: 130 });
        this.tone(110, 0.3, { type: 'square', gain: 0.05, delay: 0.03 });
        break;
      case 'win':
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) =>
          this.tone(f, 0.22, { type: 'triangle', gain: 0.15, delay: i * 0.11 }),
        );
        break;
      case 'star':
        this.tone(1174.66, 0.3, { type: 'sine', gain: 0.14 });
        this.tone(1567.98, 0.34, { type: 'sine', gain: 0.1, delay: 0.07 });
        break;
      case 'flip':
        this.tone(340, 0.07, { type: 'sine', gain: 0.1, slideTo: 520 });
        break;
      case 'note': {
        const freqs = [329.63, 415.3, 523.25, 659.25];
        this.tone(freqs[Math.max(0, Math.min(3, param))] ?? 440, 0.34, { type: 'sine', gain: 0.17 });
        this.tone((freqs[Math.max(0, Math.min(3, param))] ?? 440) / 2, 0.34, { type: 'triangle', gain: 0.06 });
        break;
      }
      case 'fail':
        this.tone(392, 0.2, { type: 'sawtooth', gain: 0.09, slideTo: 196 });
        this.tone(196, 0.4, { type: 'sawtooth', gain: 0.08, delay: 0.16, slideTo: 98 });
        break;
    }
  }
}

export const sfx = new Sfx();
