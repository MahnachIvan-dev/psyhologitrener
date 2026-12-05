/**
 * Procedural Web Audio API Sound Synthesizer for VANIA
 * Generates crisp, warm, marimba/kalimba-like tactile sounds with zero external assets.
 */

class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.09,
    delay = 0,
    endFreq?: number
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** Soft wooden click when tapping a word chip or UI tile */
  public tap(): void {
    this.tone(520, 0.065, 'triangle', 0.06, 0, 410);
  }

  /** Soft pop when removing/returning a chip */
  public popBack(): void {
    this.tone(360, 0.06, 'sine', 0.05, 0, 280);
  }

  /** Crisp 3D card flip swish */
  public flip(): void {
    this.tone(440, 0.07, 'sine', 0.045, 0, 620);
  }

  /** Happy rising chime on correct answer (scales subtly with combo streak!) */
  public correct(streak = 1): void {
    const semitones = Math.min(streak - 1, 7);
    const mult = Math.pow(2, semitones / 12);
    this.tone(523.25 * mult, 0.16, 'triangle', 0.08, 0);
    this.tone(659.25 * mult, 0.22, 'sine', 0.09, 0.065);
  }

  /** Match found in memory game */
  public match(): void {
    this.tone(587.33, 0.14, 'triangle', 0.08, 0);
    this.tone(783.99, 0.18, 'triangle', 0.085, 0.07);
    this.tone(1046.5, 0.28, 'sine', 0.07, 0.14);
  }

  /** Gentle non-harsh error thud */
  public wrong(): void {
    this.tone(210, 0.14, 'triangle', 0.085, 0, 165);
    this.tone(175, 0.18, 'sine', 0.065, 0.07, 138);
  }

  /** Subtle hint sparkle */
  public hint(): void {
    this.tone(880, 0.14, 'sine', 0.055, 0);
    this.tone(1174.66, 0.2, 'sine', 0.05, 0.07);
  }

  /** Soft lock sound when triangles snap into trapezoid */
  public lock(): void {
    this.tone(330, 0.14, 'sine', 0.04, 0, 495);
    this.tone(660, 0.24, 'triangle', 0.035, 0.04);
  }

  /** Triumphant warm victory chord */
  public victory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.tone(n, 0.42, i === 3 ? 'sine' : 'triangle', 0.075, i * 0.085);
    });
  }

  /** Achievement unlocked sparkle */
  public badge(): void {
    const notes = [659.25, 880, 1174.66, 1318.51];
    notes.forEach((n, i) => {
      this.tone(n, 0.3, 'sine', 0.065, i * 0.06);
    });
  }

  /** Pentatonic musical note for Simon / Pattern Matrix pads (always harmonious!) */
  public padNote(index: number, duration = 0.28): void {
    // C major pentatonic spanning 2 octaves (9 crisp pitches)
    const scale = [
      261.63, // C4
      293.66, // D4
      329.63, // E4
      392.0,  // G4
      440.0,  // A4
      523.25, // C5
      587.33, // D5
      659.25, // E5
      783.99, // G5
    ];
    const f = scale[index % scale.length];
    this.tone(f, duration, 'triangle', 0.1, 0);
    this.tone(f * 2, duration * 0.6, 'sine', 0.03, 0);
  }
}

export const sound = new SoundEngine();
