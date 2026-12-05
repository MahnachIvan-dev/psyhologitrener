import { useEffect, useRef } from 'react';
import {
  clamp01,
  drawCentroidTriangle,
  drawLockPulse,
  evaluateTriangleDance,
  type TriState,
} from '../../utils/vaniaCanvas';

interface TransitionLoaderCanvasProps {
  visible: boolean;
  label?: string;
  /** Duration of the 3-triangle dance -> trapezoid lock cycle in ms */
  durationMs?: number;
  onMidpoint?: () => void;
  onDone?: () => void;
}

/**
 * Compact pure-Canvas 2D transition loader triggered on navigation & exercise clicks:
 * 3 white triangles (1 top, 2 bottom) swap & spin -> snap crisply into the exact VANIA trapezoid mark ->
 * fades smoothly to reveal the target screen.
 */
export function TransitionLoaderCanvas({
  visible,
  label = 'Загрузка…',
  durationMs = 680,
  onMidpoint,
  onDone,
}: TransitionLoaderCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onMidpointRef = useRef(onMidpoint);
  const onDoneRef = useRef(onDone);
  onMidpointRef.current = onMidpoint;
  onDoneRef.current = onDone;

  useEffect(() => {
    if (!visible) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 200;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const side = 42;
    const startTime = performance.now();
    let midpointFired = false;
    let rafId = 0;
    const trail: Array<[TriState, TriState, TriState]> = [];

    const draw = (now: number) => {
      const elapsed = now - startTime;
      const p = clamp01(elapsed / durationMs);

      if (!midpointFired && p >= 0.56) {
        midpointFired = true;
        onMidpointRef.current?.();
      }

      ctx.clearRect(0, 0, size, size);
      const { triangles, lockFlash, orbitAlpha } = evaluateTriangleDance(p, side, 1);

      if (p > 0.14 && p < 0.78) {
        trail.push([
          { ...triangles[0] },
          { ...triangles[1] },
          { ...triangles[2] },
        ]);
        if (trail.length > 5) trail.shift();
      } else if (trail.length > 0) {
        trail.shift();
      }

      ctx.save();
      ctx.translate(size * 0.5, size * 0.5);

      if (orbitAlpha > 0.01) {
        ctx.save();
        ctx.rotate(elapsed * 0.0025);
        ctx.setLineDash([6, 8]);
        ctx.beginPath();
        ctx.arc(0, 0, side * 1.15, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255, 255, 255, ${orbitAlpha * 0.6})`;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }

      trail.forEach((snap, i) => {
        const a = ((i + 1) / (trail.length + 1)) * 0.16;
        snap.forEach((tri) => {
          drawCentroidTriangle(ctx, { ...tri, alpha: tri.alpha * a, scale: tri.scale * 0.94 }, side, '#FFFFFF');
        });
      });

      drawLockPulse(ctx, 0, 0, side, lockFlash);

      triangles.forEach((tri) => {
        drawCentroidTriangle(
          ctx,
          tri,
          side,
          '#FFFFFF',
          6 + lockFlash * 18,
          'rgba(255,255,255,0.3)'
        );
      });

      ctx.restore();

      if (elapsed < durationMs + 120) {
        rafId = requestAnimationFrame(draw);
      } else {
        onDoneRef.current?.();
      }
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [visible, durationMs]);

  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-[90] flex flex-col items-center justify-center bg-[#030406]/95 backdrop-blur-md animate-[fadeIn_140ms_ease-out]"
      role="status"
      aria-live="polite"
    >
      <canvas ref={canvasRef} className="block" />
      <p className="mt-1 text-xs sm:text-sm font-display font-medium tracking-wider uppercase text-white/70">
        {label}
      </p>
    </div>
  );
}
