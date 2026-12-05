import gsap from 'gsap';
import { loadSave, patchSave } from '../core/save';

/**
 * Прелоадер VANIA.
 *
 * Три белых треугольника (2 внизу, 1 сверху) «мешаются» местами,
 * затем собираются в фирменный знак (трапеция-стрелка).
 * При первой визите знак уменьшается, выезжает в центр лого-лока-апа
 * и справа появляется надпись VANIA. При обычных загрузках —
 * быстрая сборка знака и переход к интерфейсу.
 */

const TAU = Math.PI * 2;
const SQRT3 = Math.sqrt(3);

/** Вершины равностороннего треугольника (сторона 1, центроид в начале координат, вершина вверх). */
const UNIT: ReadonlyArray<readonly [number, number]> = [
  [0, -SQRT3 / 3],
  [-0.5, SQRT3 / 6],
  [0.5, SQRT3 / 6],
];

interface Tri {
  x: number;
  y: number;
  rot: number;
  scale: number;
}

interface Letter {
  ch: string;
  x: number;
  alpha: number;
  dx: number;
}

interface Layout {
  x: number;
  y: number;
  rot: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/** Центроиды трёх треугольников знака при стороне s, центре знака (markCx, markCy). */
function markLayout(s: number, markCx: number, markCy: number): Layout[] {
  const h = (SQRT3 / 2) * s;
  const ox = markCx + s / 4;
  const oy = markCy;
  return [
    { x: ox, y: oy - h / 3, rot: 0 }, // верхний (вверх)
    { x: ox, y: oy + h / 3, rot: Math.PI }, // правый нижний (вниз)
    { x: ox - s / 2, y: oy + (2 * h) / 3, rot: 0 }, // левый нижний (вверх)
  ];
}

function congruentRot(current: number, targetMod: number): number {
  const c = ((current % TAU) + TAU) % TAU;
  let d = (((targetMod % TAU) + TAU) % TAU) - c;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return current + d;
}

export function runPreloader(): Promise<void> {
  return new Promise((resolve) => {
    const rootEl = document.getElementById('preloader');
    const canvas = document.getElementById('pre-canvas') as HTMLCanvasElement | null;
    if (!rootEl || !canvas) {
      resolve();
      return;
    }
    const root: HTMLElement = rootEl;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      root.remove();
      resolve();
      return;
    }

    const seen = loadSave().seenIntro;
    const reduced =
      typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

    // ===== Размер холста =====
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = vw / 2;
    const cy = vh / 2;
    const sBig = clamp(Math.min(vw * 0.34, vh * 0.26), 70, 230);

    // Стартовые позиции: 1 сверху, 2 снизу
    const slots: ReadonlyArray<readonly [number, number]> = [
      [cx, cy - sBig * 1.12],
      [cx - sBig * 0.8, cy + sBig * 0.76],
      [cx + sBig * 0.8, cy + sBig * 0.76],
    ];
    const startRots = [0, -0.2, 0.2];

    const tris: Tri[] = slots.map(([x, y], i) => ({
      x,
      y,
      rot: startRots[i],
      scale: sBig * 0.25,
    }));

    let letters: Letter[] = [];
    let letterFont = '';
    let letterFs = 0;
    let finished = false;
    let raf = 0;

    // ===== Отрисовка =====
    function drawTri(t: Tri, gap: number): void {
      ctx!.save();
      ctx!.translate(t.x, t.y);
      ctx!.rotate(t.rot);
      ctx!.scale(t.scale, t.scale);
      ctx!.beginPath();
      for (let i = 0; i < 3; i++) {
        const [px, py] = UNIT[i];
        if (i === 0) ctx!.moveTo(px, py);
        else ctx!.lineTo(px, py);
      }
      ctx!.closePath();
      ctx!.fillStyle = '#ffffff';
      ctx!.fill();
      if (gap > 0) {
        ctx!.lineJoin = 'round';
        ctx!.lineWidth = gap / t.scale;
        ctx!.strokeStyle = '#000000';
        ctx!.stroke();
      }
      ctx!.restore();
    }

    function frame(): void {
      ctx!.fillStyle = '#000000';
      ctx!.fillRect(0, 0, vw, vh);
      const gap = clamp(sBig * 0.028, 2.5, 7);
      for (const t of tris) drawTri(t, gap);
      if (letters.length && letterFont) {
        ctx!.save();
        ctx!.font = letterFont;
        ctx!.textBaseline = 'middle';
        ctx!.fillStyle = '#ffffff';
        for (const L of letters) {
          if (L.alpha <= 0.01) continue;
          ctx!.globalAlpha = Math.min(1, L.alpha);
          ctx!.fillText(L.ch, L.x + L.dx, cy + letterFs * 0.05);
        }
        ctx!.restore();
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    // ===== Расчёт лока-апа «знак + VANIA» =====
    let lockTargets: Layout[] = [];
    let lockStart: Tri[] = [];
    let lockScale = sBig;

    function measureWordmark(): { textW100: number; widths: number[] } {
      const text = 'VANIA';
      ctx!.save();
      ctx!.font = '400 100px Michroma, "Nunito", sans-serif';
      const ls = 16;
      const widths: number[] = [];
      let w = 0;
      for (const ch of text) {
        const cw = ctx!.measureText(ch).width;
        widths.push(cw);
        w += cw + ls;
      }
      ctx!.restore();
      return { textW100: w - ls, widths };
    }

    /** Считает финальные координаты лока-апа (треугольники пока не двигает). */
    function setupLockup(): void {
      const { textW100, widths } = measureWordmark();
      // fs ≈ 1.85 * s → высота прописных ≈ высоте знака (как на референсе)
      const k = 1.92 + 0.0185 * textW100;
      const sSmall = clamp(Math.min((vw * 0.86) / k, vh * 0.3), 44, 150);
      lockScale = sSmall;
      letterFs = 1.85 * sSmall;
      letterFont = `400 ${letterFs}px Michroma, "Nunito", sans-serif`;
      const ls = letterFs * 0.16;
      const textW = (textW100 / 100) * letterFs;
      const markW = 1.5 * sSmall;
      const gap = 0.42 * sSmall;
      const total = markW + gap + textW;
      const left = cx - total / 2;
      const markCx = left + markW / 2;

      lockTargets = markLayout(sSmall, markCx, cy);

      letters = [];
      let lx = left + markW + gap;
      const text = 'VANIA';
      for (let i = 0; i < text.length; i++) {
        letters.push({ ch: text[i], x: lx, alpha: 0, dx: 26 });
        lx += widths[i] * (letterFs / 100) + ls;
      }
    }

    /** Мгновенно ставит знак в лока-ап (для reduced-motion). */
    function applyLockup(): void {
      setupLockup();
      for (let i = 0; i < 3; i++) {
        tris[i].x = lockTargets[i].x;
        tris[i].y = lockTargets[i].y;
        tris[i].rot = congruentRot(tris[i].rot, targetRots[i]);
        tris[i].scale = lockScale;
      }
    }

    // ===== Перемещение треугольника по дуге =====
    // Стартовые координаты берём в onStart (в момент старта твина),
    // а не при сборке таймлайна — иначе прыжок при цепочке перестановок.
    function moveTri(
      tl: gsap.core.Timeline,
      t: Tri,
      x1: number,
      y1: number,
      rot1: number,
      pos: number,
      dur: number,
      arc: number,
    ): void {
      const o = { p: 0 };
      let x0 = t.x;
      let y0 = t.y;
      let ccx = t.x;
      let ccy = t.y;
      tl.to(
        o,
        {
          p: 1,
          duration: dur,
          ease: 'power2.inOut',
          onStart: () => {
            x0 = t.x;
            y0 = t.y;
            const dx = x1 - x0;
            const dy = y1 - y0;
            const len = Math.hypot(dx, dy) || 1;
            ccx = (x0 + x1) / 2 - (dy / len) * len * arc;
            ccy = (y0 + y1) / 2 + (dx / len) * len * arc;
          },
          onUpdate: () => {
            const u = o.p;
            const iu = 1 - u;
            t.x = iu * iu * x0 + 2 * iu * u * ccx + u * u * x1;
            t.y = iu * iu * y0 + 2 * iu * u * ccy + u * u * y1;
          },
        },
        pos,
      );
      tl.to(t, { rot: rot1, duration: dur, ease: 'power2.inOut' }, pos);
    }

    // ===== Таймлайн =====
    const tl = gsap.timeline({
      onComplete: () => finish(),
    });

    const targetRots = [0, Math.PI, 0];
    let rots = startRots.slice();

    if (reduced) {
      // Без анимации: сразу собранный знак (+ лого при первой визите)
      const base = markLayout(sBig, cx, cy);
      for (let i = 0; i < 3; i++) {
        tris[i].x = base[i].x;
        tris[i].y = base[i].y;
        tris[i].rot = targetRots[i];
        tris[i].scale = sBig;
      }
      rots = targetRots.slice();
      tl.to({}, { duration: 0.4 });
      if (seen) {
        tl.call(() => applyLockup());
        tl.to({}, { duration: 0.05 });
        tl.call(() => {
          for (const L of letters) L.alpha = 1;
        });
        tl.to({}, { duration: 1.1 });
      } else {
        tl.to({}, { duration: 0.5 });
      }
      tl.to(root, { opacity: 0, duration: 0.35 });
    } else {
      // 1. Появление: 1 сверху, 2 снизу
      tris.forEach((t, i) => {
        tl.to(
          t,
          {
            scale: sBig,
            rot: startRots[i],
            duration: 0.5,
            ease: 'back.out(1.9)',
          },
          i * 0.13,
        );
      });

      // 2. «Мешаем» — два цикла перестановок по кругу: верх→влево→вправо→вверх
      const shuffleStart = 0.75;
      for (let round = 0; round < 2; round++) {
        const pos = shuffleStart + round * 0.72;
        for (let i = 0; i < 3; i++) {
          const slot = (i + round + 1) % 3;
          const [sx, sy] = slots[slot];
          const spin = i === 1 ? -Math.PI : Math.PI;
          rots[i] += spin;
          moveTri(tl, tris[i], sx, sy, rots[i], pos, 0.6, round === 0 ? 0.22 : -0.22);
        }
      }

      // 3. Сборка в фирменный знак
      const asmStart = shuffleStart + 2 * 0.72 + 0.12;
      const asm = markLayout(sBig, cx, cy);
      for (let i = 0; i < 3; i++) {
        rots[i] = congruentRot(rots[i], targetRots[i]);
        moveTri(tl, tris[i], asm[i].x, asm[i].y, rots[i], asmStart + i * 0.06, 0.8, 0);
      }
      const afterAsm = asmStart + 0.8 + 0.24;

      if (seen) {
        // Обычная загрузка: сборка → короткая пауза → интерфейс
        tl.to({}, { duration: 0.55 }, afterAsm);
        tl.to(root, { opacity: 0, duration: 0.5, ease: 'power1.inOut' }, '>');
      } else {
        // Первая загрузка: знак «выдвигается» в лока-ап, появляется VANIA
        const shrink = { p: 0 };
        tl.call(
          () => {
            setupLockup();
            lockStart = tris.map((t) => ({ x: t.x, y: t.y, rot: t.rot, scale: t.scale }));
          },
          undefined,
          afterAsm,
        );
        tl.to(
          shrink,
          {
            p: 1,
            duration: 0.85,
            ease: 'power3.inOut',
            onUpdate: () => {
              const u = shrink.p;
              for (let i = 0; i < 3; i++) {
                const a = lockStart[i];
                const b = lockTargets[i];
                tris[i].x = a.x + (b.x - a.x) * u;
                tris[i].y = a.y + (b.y - a.y) * u;
                tris[i].scale = a.scale + (lockScale - a.scale) * u;
              }
            },
          },
          afterAsm,
        );
        tl.call(
          () => {
            letters.forEach((L, i) => {
              gsap.to(L, { alpha: 1, dx: 0, duration: 0.45, delay: i * 0.07, ease: 'power2.out' });
            });
          },
          undefined,
          afterAsm + 0.35,
        );
        tl.to({}, { duration: 1.35 }, afterAsm + 0.55);
        tl.to(root, { opacity: 0, duration: 0.55, ease: 'power1.inOut' }, '>');
      }
    }

    // ===== Пропуск по клику =====
    function onSkip(): void {
      if (finished) return;
      tl.totalProgress(1, false);
    }
    root.addEventListener('pointerdown', onSkip);
    window.addEventListener('keydown', onSkip);

    function finish(): void {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(raf);
      root.removeEventListener('pointerdown', onSkip);
      window.removeEventListener('keydown', onSkip);
      patchSave({ seenIntro: true });
      root.style.display = 'none';
      root.remove();
      resolve();
    }

    // На случай, если totalProgress не гонит колбэки
    tl.eventCallback('onComplete', finish);
  });
}
