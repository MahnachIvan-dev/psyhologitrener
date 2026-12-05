import { useEffect, useRef } from 'react';
import {
  drawCentroidTriangle,
  drawVaniaWordmark,
  evaluateTriangleDance,
  getTrapezoidTargets,
  getVaniaWordmarkMetrics,
} from '../../utils/vaniaCanvas';

interface VaniaLogoCanvasProps {
  /** Show the pure-Canvas "VANIA" wordmark next to the 3-triangle trapezoid */
  withWordmark?: boolean;
  /** Size of individual triangle side in px */
  side?: number;
  /** Fill color of mark and wordmark */
  color?: string;
  /** Continuously animate loading loop or stay assembled until hovered */
  animateLoop?: boolean;
  /** Trigger micro-assembly animation on hover */
  hoverSpin?: boolean;
  className?: string;
}

/**
 * Crisp pure-Canvas miniature VANIA brand logo mark (and optional wordmark).
 * Hovering smoothly separates the 3 triangles, swaps them, and snaps them back into the trapezoid!
 */
export function VaniaLogoCanvas({
  withWordmark = false,
  side = 15,
  color = '#FFFFFF',
  animateLoop = false,
  hoverSpin = true,
  className = '',
}: VaniaLogoCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animStartRef = useRef<number | null>(null);

  const markW = side * 1.5;
  const markH = side * 0.9 * 2;
  const padX = animateLoop ? side * 0.65 : side * 0.28;
  const padY = animateLoop ? side * 0.55 : side * 0.24;
  const wordMetrics = withWordmark ? getVaniaWordmarkMetrics(side) : null;
  const gap = withWordmark ? side * 0.62 : 0;

  const width = Math.ceil(padX * 2 + markW + (wordMetrics ? gap + wordMetrics.totalWidth : 0));
  const height = Math.ceil(padY * 2 + markH);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const markCenterX = padX + markW * 0.5;
    const centerY = height * 0.5;
    const targets = getTrapezoidTargets(side);

    let rafId = 0;

    const renderStatic = () => {
      ctx.clearRect(0, 0, width, height);
      if (withWordmark) {
        drawVaniaWordmark(ctx, markCenterX, centerY, side, 1, color);
      }
      ctx.save();
      ctx.translate(markCenterX, centerY);
      targets.forEach((tri) => drawCentroidTriangle(ctx, tri, side, color));
      ctx.restore();
    };

    const tick = (now: number) => {
      if (animateLoop) {
        const cycle = 1500;
        const p = (now % cycle) / cycle;
        ctx.clearRect(0, 0, width, height);
        const { triangles } = evaluateTriangleDance(p, side, 1);
        ctx.save();
        ctx.translate(markCenterX, centerY);
        triangles.forEach((tri) => drawCentroidTriangle(ctx, tri, side, color));
        ctx.restore();
        if (withWordmark) {
          drawVaniaWordmark(ctx, markCenterX, centerY, side, 1, color);
        }
        rafId = requestAnimationFrame(tick);
        return;
      }

      if (animStartRef.current !== null) {
        const elapsed = now - animStartRef.current;
        const dur = 580;
        const p = Math.min(1, elapsed / dur);
        ctx.clearRect(0, 0, width, height);
        const { triangles } = evaluateTriangleDance(p, side, 1);
        if (withWordmark) {
          drawVaniaWordmark(ctx, markCenterX, centerY, side, 1, color);
        }
        ctx.save();
        ctx.translate(markCenterX, centerY);
        triangles.forEach((tri) => drawCentroidTriangle(ctx, tri, side, color));
        ctx.restore();
        if (p < 1) {
          rafId = requestAnimationFrame(tick);
        } else {
          animStartRef.current = null;
          renderStatic();
        }
      } else {
        renderStatic();
      }
    };

    renderStatic();
    if (animateLoop) {
      rafId = requestAnimationFrame(tick);
    }

    const onTrigger = () => {
      if (!hoverSpin || animateLoop) return;
      if (animStartRef.current !== null) return;
      animStartRef.current = performance.now();
      rafId = requestAnimationFrame(tick);
    };

    canvas.addEventListener('mouseenter', onTrigger);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('mouseenter', onTrigger);
    };
  }, [width, height, padX, markW, side, color, withWordmark, animateLoop, hoverSpin]);

  return <canvas ref={canvasRef} className={`block shrink-0 ${className}`} aria-label="VANIA" />;
}
