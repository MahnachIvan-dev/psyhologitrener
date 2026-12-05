import { useEffect, useRef, useState } from 'react';
import {
  clamp01,
  drawCentroidTriangle,
  drawLockPulse,
  drawVaniaWordmark,
  easeInOutQuint,
  easeOutQuart,
  evaluateTriangleDance,
  getCenteredLockupMarkOffset,
  getTrapezoidTargets,
  lerp,
  type TriState,
} from '../../utils/vaniaCanvas';

interface IntroSplashCanvasProps {
  onComplete: () => void;
}

/**
 * Full-screen pure Canvas 2D initial site boot splash screen.
 * Choreography:
 *  1. (0.00s - 2.25s) 3 crisp white triangles spawn (1 top, 2 bottom), orbit, swap places & rotate
 *                     with subtle motion ghosts and geometric guide arc.
 *  2. (1.62s - 2.25s) Magnetic convergence into the exact 3-triangle VANIA trapezoid mark + pulse flash.
 *  3. (2.30s - 3.18s) Trapezoid slides smoothly left while Canvas-drawn vector "VANIA" slides OUT
 *                     from behind the trapezoid edge and the whole lockup centers optically!
 *  4. (3.18s - 3.72s) Confident hold with minimal tagline & completion line.
 *  5. (3.72s - 4.22s) Smooth curtain dissolve into the application.
 */
export function IntroSplashCanvas({ onComplete }: IntroSplashCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const completedRef = useRef(false);
  const [exiting, setExiting] = useState(false);

  const finishNow = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    setExiting(true);
    window.setTimeout(() => onComplete(), 340);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        finishNow();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const startTime = performance.now();
    const trailHistory: Array<[TriState, TriState, TriState]> = [];

    // Total timeline milestones (ms)
    const T_DANCE_END = 2250;
    const T_HOLD_MARK = 2400;
    const T_SLIDE_END = 3280;
    const T_EXIT_START = 3860;

    // Tiny subtle ambient geometric dust particles
    const specks = Array.from({ length: 24 }, (_, i) => ({
      angle: (i / 24) * Math.PI * 2 + (i % 3) * 0.25,
      dist: 0.22 + ((i * 37) % 100) / 145,
      size: 1 + (i % 3) * 0.65,
      speed: 0.08 + (i % 5) * 0.03,
      phase: i * 1.1,
    }));

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const render = (now: number) => {
      const elapsed = now - startTime;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const cx = w * 0.5;
      const cy = h * 0.5;

      // Responsive triangle side length so full [Mark] VANIA fits cleanly even on narrow phones
      const side = Math.max(24, Math.min(w * 0.072, h * 0.115, 58));

      // Pure obsidian background matching brand images
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, h);

      // Extremely subtle radial depth glow behind center
      const bgGrad = ctx.createRadialGradient(cx, cy, side * 0.2, cx, cy, Math.max(w, h) * 0.48);
      bgGrad.addColorStop(0, 'rgba(255, 255, 255, 0.055)');
      bgGrad.addColorStop(0.55, 'rgba(30, 41, 59, 0.03)');
      bgGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Faint drifting dust specks for alive depth
      const speckFade = clamp01(elapsed / 600) * (elapsed > T_EXIT_START ? clamp01(1 - (elapsed - T_EXIT_START) / 400) : 1);
      ctx.save();
      specks.forEach((sp) => {
        const a = sp.angle + (elapsed * 0.00018) * sp.speed;
        const px = cx + Math.cos(a) * Math.min(w, h) * sp.dist;
        const py = cy + Math.sin(a) * Math.min(w, h) * sp.dist * 0.72;
        const twinkle = 0.06 + 0.09 * Math.sin(elapsed * 0.002 + sp.phase);
        ctx.fillStyle = `rgba(255, 255, 255, ${twinkle * speckFade})`;
        ctx.beginPath();
        ctx.arc(px, py, sp.size, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();

      if (elapsed <= T_DANCE_END) {
        const danceP = clamp01(elapsed / T_DANCE_END);
        const { triangles, lockFlash, orbitAlpha } = evaluateTriangleDance(danceP, side, 2);

        // Save motion trail snapshots during active swapping phases
        if (danceP > 0.14 && danceP < 0.88) {
          trailHistory.push([
            { ...triangles[0] },
            { ...triangles[1] },
            { ...triangles[2] },
          ]);
          if (trailHistory.length > 7) trailHistory.shift();
        } else if (trailHistory.length > 0) {
          trailHistory.shift();
        }

        // Subtle geometric orbital ring while the 3 triangles swap places
        if (orbitAlpha > 0.01) {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(elapsed * 0.0008);
          ctx.setLineDash([side * 0.18, side * 0.24]);
          ctx.beginPath();
          ctx.arc(0, 0, side * 1.18, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(255, 255, 255, ${orbitAlpha * 0.42})`;
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.restore();
        }

        // Render soft trailing ghosts
        ctx.save();
        ctx.translate(cx, cy);
        trailHistory.forEach((snap, idx) => {
          const factor = ((idx + 1) / (trailHistory.length + 1)) * 0.13;
          snap.forEach((tri) => {
            drawCentroidTriangle(
              ctx,
              { ...tri, alpha: tri.alpha * factor, scale: tri.scale * 0.96 },
              side,
              '#FFFFFF'
            );
          });
        });

        // Subtle lock pulse shockwave right when triangles snap into trapezoid
        drawLockPulse(ctx, 0, 0, side, lockFlash);

        // Crisp white primary triangles
        const glow = 8 + lockFlash * 22;
        triangles.forEach((tri) => {
          drawCentroidTriangle(ctx, tri, side, '#FFFFFF', glow, 'rgba(255,255,255,0.28)');
        });
        ctx.restore();
      } else {
        // Assembled trapezoid mark slides left & VANIA vector wordmark emerges from its edge!
        const targets = getTrapezoidTargets(side);
        const slideRaw = clamp01((elapsed - T_HOLD_MARK) / (T_SLIDE_END - T_HOLD_MARK));
        const shiftEase = easeInOutQuint(slideRaw);

        const finalMarkOffsetX = getCenteredLockupMarkOffset(side);
        const currentMarkCenterX = cx + lerp(0, finalMarkOffsetX, shiftEase);

        // Subtle breathing settle after wordmark reveals
        const settleGlow = lerp(16, 6, easeOutQuart(slideRaw));

        // 1. Wordmark emerging cleanly from behind the trapezoid right diagonal edge
        if (slideRaw > 0.01) {
          drawVaniaWordmark(
            ctx,
            currentMarkCenterX,
            cy,
            side,
            slideRaw,
            '#FFFFFF',
            settleGlow * 0.7
          );
        }

        // 2. Crisp assembled 3-triangle trapezoid drawn ON TOP so clip edge is 100% seamless
        ctx.save();
        ctx.translate(currentMarkCenterX, cy);
        targets.forEach((tri) => {
          drawCentroidTriangle(ctx, tri, side, '#FFFFFF', settleGlow, 'rgba(255,255,255,0.22)');
        });
        ctx.restore();

        // 3. Minimal subtitle fading in gently beneath the centered VANIA lockup
        const subRaw = clamp01((elapsed - (T_SLIDE_END - 220)) / 420);
        if (subRaw > 0.005) {
          const subEase = easeOutQuart(subRaw);
          const fontSize = Math.max(10, Math.min(13, side * 0.24));
          ctx.save();
          ctx.globalAlpha = subEase * 0.56;
          ctx.fillStyle = '#E2E8F0';
          ctx.font = `600 ${fontSize}px Rubik, system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          const trackingLabel = 'Т Р Е Н А Ж Ё Р   П А М Я Т И   И   Т Е К С Т О В';
          ctx.fillText(trackingLabel, cx, cy + side * 1.38 + (1 - subEase) * 8);
          ctx.restore();
        }
      }

      // Ultra-slim crisp progress hairline near bottom center
      const barW = Math.min(180, w * 0.42);
      const barY = h - 46;
      const totalP = clamp01(elapsed / T_EXIT_START);
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fillRect(cx - barW * 0.5, barY, barW, 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.fillRect(cx - barW * 0.5, barY, barW * easeOutQuart(totalP), 2);
      ctx.restore();

      if (elapsed >= T_EXIT_START && !completedRef.current) {
        finishNow();
        return;
      }

      if (!completedRef.current) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className={`fixed inset-0 z-[100] bg-black transition-all duration-350 ease-out select-none ${
        exiting ? 'opacity-0 scale-[1.03] pointer-events-none' : 'opacity-100 scale-100'
      }`}
      role="status"
      aria-label="Загрузка VANIA"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
      <button
        type="button"
        onClick={finishNow}
        className="fixed bottom-6 right-6 z-10 px-3.5 py-1.5 rounded-full text-xs font-semibold tracking-wide text-white/60 hover:text-white border border-white/15 hover:border-white/35 bg-white/5 hover:bg-white/10 backdrop-blur-sm transition-all cursor-pointer"
      >
        Пропустить →
      </button>
    </div>
  );
}
