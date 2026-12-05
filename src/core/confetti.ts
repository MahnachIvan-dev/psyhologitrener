import confetti from 'canvas-confetti';

const PALETTE = ['#7c5cff', '#22d3ee', '#ff4d9d', '#ffc857', '#34d399', '#ffffff'];

const reduced = (): boolean =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function burst(x = 0.5, y = 0.5, count = 90): void {
  if (reduced()) return;
  void confetti({
    particleCount: count,
    spread: 72,
    startVelocity: 38,
    decay: 0.92,
    scalar: 0.95,
    origin: { x, y },
    colors: PALETTE,
    disableForReducedMotion: true,
  });
}

export function starBurst(): void {
  if (reduced()) return;
  const defaults = { particleCount: 26, spread: 60, startVelocity: 30, ticks: 140, colors: ['#ffc857', '#fff3c4', '#ffffff'], disableForReducedMotion: true };
  void confetti({ ...defaults, angle: 60, origin: { x: 0, y: 0.65 } });
  void confetti({ ...defaults, angle: 120, origin: { x: 1, y: 0.65 } });
}

export function grandFinale(): void {
  if (reduced()) return;
  const end = Date.now() + 900;
  const frame = (): void => {
    void confetti({
      particleCount: 5,
      angle: 60,
      spread: 55,
      origin: { x: 0, y: 0.7 },
      colors: PALETTE,
      disableForReducedMotion: true,
    });
    void confetti({
      particleCount: 5,
      angle: 120,
      spread: 55,
      origin: { x: 1, y: 0.7 },
      colors: PALETTE,
      disableForReducedMotion: true,
    });
    if (Date.now() < end) requestAnimationFrame(frame);
  };
  frame();
}
