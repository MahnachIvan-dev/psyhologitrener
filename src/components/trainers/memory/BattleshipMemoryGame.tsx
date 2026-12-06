import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Anchor,
  ArrowRight,
  Check,
  CheckCircle2,
  Crosshair,
  Eye,
  LayoutGrid,
  Trophy,
  XCircle,
} from 'lucide-react';
import { shuffleArray } from '../../../utils/textAnalysis';
import { sound } from '../../../utils/sound';
import { useAppStore } from '../../../store/useAppStore';
import { ExerciseHeader } from '../../common/ExerciseHeader';
import {
  ExerciseResultModal,
  type ExerciseSummaryData,
} from '../../common/ExerciseResultModal';
import type { EmbeddedResult } from '../text/WordOrderTrainer';

interface Ship {
  id: number;
  row: number;
  col: number;
  len: number;
  horizontal: boolean;
}

interface MapVariant {
  id: string;
  label: string;
  ships: Ship[];
  isCorrect: boolean;
}

interface BattleshipMemoryGameProps {
  onExit: () => void;
  onEmbeddedFinish?: (res: EmbeddedResult) => void;
  embeddedLabel?: string;
}

const COL_LETTERS = ['А', 'Б', 'В', 'Г', 'Д', 'Е', 'Ж'];
const TOTAL_ROUNDS = 6;

function shipCells(ship: Ship): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i < ship.len; i++) {
    out.push(ship.horizontal ? [ship.row, ship.col + i] : [ship.row + i, ship.col]);
  }
  return out;
}

function shipsSignature(ships: Ship[]): string {
  const keys = new Set<string>();
  ships.forEach((s) => shipCells(s).forEach(([r, c]) => keys.add(`${r},${c}`)));
  return Array.from(keys).sort().join('|');
}

function canPlaceShip(
  candidate: Ship,
  existing: Ship[],
  gridSize: number,
  requireBuffer = true
): boolean {
  const cells = shipCells(candidate);
  for (const [r, c] of cells) {
    if (r < 0 || c < 0 || r >= gridSize || c >= gridSize) return false;
  }
  const pad = requireBuffer ? 1 : 0;
  const blocked = new Set<string>();
  for (const s of existing) {
    if (s.id === candidate.id) continue;
    for (const [sr, sc] of shipCells(s)) {
      for (let dr = -pad; dr <= pad; dr++) {
        for (let dc = -pad; dc <= pad; dc++) {
          blocked.add(`${sr + dr},${sc + dc}`);
        }
      }
    }
  }
  return cells.every(([r, c]) => !blocked.has(`${r},${c}`));
}

function fleetForSize(gridSize: number): number[] {
  if (gridSize === 3) return [2, 1];
  if (gridSize === 4) return [2, 2, 1];
  if (gridSize === 5) return [3, 2, 2, 1];
  return [3, 2, 2, 1, 1];
}

function generateFleet(gridSize: number): Ship[] {
  const lengths = fleetForSize(gridSize);
  for (let attempt = 0; attempt < 120; attempt++) {
    const ships: Ship[] = [];
    let ok = true;
    for (let i = 0; i < lengths.length; i++) {
      const len = lengths[i];
      let placed = false;
      for (let t = 0; t < 45; t++) {
        const horizontal = Math.random() < 0.5;
        const maxR = horizontal ? gridSize - 1 : gridSize - len;
        const maxC = horizontal ? gridSize - len : gridSize - 1;
        const row = Math.floor(Math.random() * (maxR + 1));
        const col = Math.floor(Math.random() * (maxC + 1));
        const cand: Ship = { id: i, row, col, len, horizontal };
        if (canPlaceShip(cand, ships, gridSize, attempt < 80)) {
          ships.push(cand);
          placed = true;
          break;
        }
      }
      if (!placed) {
        ok = false;
        break;
      }
    }
    if (ok) return ships;
  }
  // Safe deterministic fallback
  return [
    { id: 0, row: 0, col: 0, len: 2, horizontal: true },
    { id: 1, row: 2, col: 1, len: 2, horizontal: false },
    { id: 2, row: 0, col: gridSize - 1, len: 1, horizontal: true },
  ];
}

function mutateFleet(original: Ship[], gridSize: number, existingSigs: Set<string>): Ship[] {
  const tryOrder = shuffleArray([0, 1, 2, 3, 4]);
  for (const mode of tryOrder) {
    const indices = shuffleArray(original.map((_, i) => i));
    if (mode === 0 || mode === 1) {
      // Shift 1 ship by 1 cell (very engaging visual memory check!)
      const deltas = shuffleArray([
        [0, 1],
        [0, -1],
        [1, 0],
        [-1, 0],
      ]);
      for (const idx of indices) {
        for (const [dr, dc] of deltas) {
          const s = original[idx];
          const moved: Ship = { ...s, row: s.row + dr, col: s.col + dc };
          if (canPlaceShip(moved, original, gridSize, false)) {
            const copy = original.map((x, i) => (i === idx ? moved : x));
            const sig = shipsSignature(copy);
            if (!existingSigs.has(sig)) return copy;
          }
        }
      }
    } else if (mode === 2) {
      // Rotate a multi-deck ship 90°
      for (const idx of indices) {
        const s = original[idx];
        if (s.len < 2) continue;
        const rot: Ship = { ...s, horizontal: !s.horizontal };
        if (canPlaceShip(rot, original, gridSize, false)) {
          const copy = original.map((x, i) => (i === idx ? rot : x));
          const sig = shipsSignature(copy);
          if (!existingSigs.has(sig)) return copy;
        }
      }
    } else if (mode === 3) {
      // Horizontal mirror of whole fleet (tricky!)
      const mirrored = original.map((s) => ({
        ...s,
        col: s.horizontal ? gridSize - s.col - s.len : gridSize - 1 - s.col,
      }));
      const sig = shipsSignature(mirrored);
      if (!existingSigs.has(sig)) return mirrored;
    } else {
      // Move 1 ship to a different valid spot on board
      for (const idx of indices) {
        const s = original[idx];
        for (let t = 0; t < 40; t++) {
          const horizontal = Math.random() < 0.5;
          const maxR = horizontal ? gridSize - 1 : gridSize - s.len;
          const maxC = horizontal ? gridSize - s.len : gridSize - 1;
          const moved: Ship = {
            ...s,
            row: Math.floor(Math.random() * (maxR + 1)),
            col: Math.floor(Math.random() * (maxC + 1)),
            horizontal,
          };
          if (canPlaceShip(moved, original, gridSize, false)) {
            const copy = original.map((x, i) => (i === idx ? moved : x));
            const sig = shipsSignature(copy);
            if (!existingSigs.has(sig)) return copy;
          }
        }
      }
    }
  }
  // Fallback: fresh random fleet
  for (let i = 0; i < 40; i++) {
    const f = generateFleet(gridSize);
    const sig = shipsSignature(f);
    if (!existingSigs.has(sig)) return f;
  }
  return generateFleet(gridSize);
}

function buildVariants(target: Ship[], gridSize: number): MapVariant[] {
  const used = new Set<string>([shipsSignature(target)]);
  const raw: Array<{ ships: Ship[]; isCorrect: boolean }> = [
    { ships: target, isCorrect: true },
  ];
  for (let i = 0; i < 3; i++) {
    const fake = mutateFleet(target, gridSize, used);
    used.add(shipsSignature(fake));
    raw.push({ ships: fake, isCorrect: false });
  }
  const labels = ['A', 'B', 'C', 'D'];
  return shuffleArray(raw).map((item, idx) => ({
    id: `var-${idx}`,
    label: labels[idx],
    ships: item.ships,
    isCorrect: item.isCorrect,
  }));
}

interface NavalMapCanvasProps {
  gridSize: number;
  ships: Ship[];
  sizePx?: number;
  animateRadar?: boolean;
  ghostTargetShips?: Ship[];
  highlightDiff?: boolean;
  className?: string;
}

/**
 * Crisp HTML5 Canvas 2D naval chart with realistic multi-deck ships, waves,
 * coordinate frame (А..Е / 1..6), optional sweeping sonar beam, and diff overlay.
 */
function NavalMapCanvas({
  gridSize,
  ships,
  sizePx = 300,
  animateRadar = false,
  ghostTargetShips,
  highlightDiff = false,
  className = 'w-full h-auto',
}: NavalMapCanvasProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = sizePx * dpr;
    canvas.height = sizePx * dpr;

    let rafId = 0;
    const startTime = performance.now();

    const targetCellSet = new Set<string>();
    if (ghostTargetShips) {
      ghostTargetShips.forEach((s) =>
        shipCells(s).forEach(([r, c]) => targetCellSet.add(`${r},${c}`))
      );
    }

    const render = (now: number) => {
      const t = (now - startTime) / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, sizePx, sizePx);

      const padLeft = Math.round(sizePx * 0.11);
      const padTop = Math.round(sizePx * 0.11);
      const padRight = Math.round(sizePx * 0.045);
      const padBottom = Math.round(sizePx * 0.045);
      const boardW = sizePx - padLeft - padRight;
      const boardH = sizePx - padTop - padBottom;
      const cell = Math.min(boardW, boardH) / gridSize;

      // Outer maritime frame background
      const frameGrad = ctx.createLinearGradient(0, 0, sizePx, sizePx);
      frameGrad.addColorStop(0, '#07162b');
      frameGrad.addColorStop(1, '#0b2545');
      ctx.fillStyle = frameGrad;
      ctx.beginPath();
      ctx.roundRect(0, 0, sizePx, sizePx, 18);
      ctx.fill();

      // Sea surface inside grid
      const seaGrad = ctx.createRadialGradient(
        padLeft + cell * gridSize * 0.5,
        padTop + cell * gridSize * 0.45,
        cell * 0.4,
        padLeft + cell * gridSize * 0.5,
        padTop + cell * gridSize * 0.5,
        cell * gridSize * 0.85
      );
      seaGrad.addColorStop(0, '#0e4a7b');
      seaGrad.addColorStop(1, '#062847');
      ctx.fillStyle = seaGrad;
      ctx.beginPath();
      ctx.roundRect(padLeft, padTop, cell * gridSize, cell * gridSize, 10);
      ctx.fill();

      // Clip interior for subtle waves & radar sweep
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(padLeft, padTop, cell * gridSize, cell * gridSize, 10);
      ctx.clip();

      // Subtle wavy water lines
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.09)';
      ctx.lineWidth = 1.4;
      for (let r = 0; r < gridSize; r++) {
        const y = padTop + (r + 0.5) * cell;
        ctx.beginPath();
        for (let x = padLeft; x <= padLeft + cell * gridSize; x += 10) {
          const wy = y + Math.sin(x * 0.08 + r * 1.4 + (animateRadar ? t * 2 : 0)) * 2.5;
          if (x === padLeft) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }

      // Animated radar sweep during study phase
      if (animateRadar) {
        const cx = padLeft + (cell * gridSize) / 2;
        const cy = padTop + (cell * gridSize) / 2;
        const rad = cell * gridSize * 0.78;
        const angle = (t * 1.35) % (Math.PI * 2);

        ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.lineWidth = 1;
        [0.32, 0.62, 0.92].forEach((k) => {
          ctx.beginPath();
          ctx.arc(cx, cy, rad * k * 0.65, 0, Math.PI * 2);
          ctx.stroke();
        });

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        const sweep = ctx.createLinearGradient(0, 0, rad, 0);
        sweep.addColorStop(0, 'rgba(34, 211, 238, 0.24)');
        sweep.addColorStop(1, 'rgba(34, 211, 238, 0.02)');
        ctx.fillStyle = sweep;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, rad, -0.45, 0);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(103, 232, 249, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(rad, 0);
        ctx.stroke();
        ctx.restore();
      }

      // Grid lines
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.28)';
      ctx.lineWidth = 1.25;
      for (let i = 1; i < gridSize; i++) {
        const gx = padLeft + i * cell;
        const gy = padTop + i * cell;
        ctx.beginPath();
        ctx.moveTo(gx, padTop);
        ctx.lineTo(gx, padTop + gridSize * cell);
        ctx.moveTo(padLeft, gy);
        ctx.lineTo(padLeft + gridSize * cell, gy);
        ctx.stroke();
      }

      // Optional ghost outlines showing where true ships were (on mistake feedback)
      if (highlightDiff && ghostTargetShips) {
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.9)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([4, 3]);
        ghostTargetShips.forEach((s) => {
          const x = padLeft + s.col * cell + 5;
          const y = padTop + s.row * cell + 5;
          const w = (s.horizontal ? s.len : 1) * cell - 10;
          const h = (s.horizontal ? 1 : s.len) * cell - 10;
          ctx.beginPath();
          ctx.roundRect(x, y, w, h, 8);
          ctx.stroke();
        });
        ctx.setLineDash([]);
      }

      // Draw crisp multi-deck naval vessels
      ships.forEach((s) => {
        const x = padLeft + s.col * cell;
        const y = padTop + s.row * cell;
        const w = (s.horizontal ? s.len : 1) * cell;
        const h = (s.horizontal ? 1 : s.len) * cell;
        const margin = cell * 0.13;

        const isDiffShip =
          highlightDiff &&
          ghostTargetShips &&
          shipCells(s).some(([r, c]) => !targetCellSet.has(`${r},${c}`));

        ctx.save();
        // Water foam halo
        ctx.fillStyle = isDiffShip
          ? 'rgba(251, 113, 133, 0.35)'
          : 'rgba(186, 230, 253, 0.25)';
        ctx.beginPath();
        ctx.roundRect(
          x + margin - 3,
          y + margin - 3,
          w - margin * 2 + 6,
          h - margin * 2 + 6,
          cell * 0.3
        );
        ctx.fill();

        // Ship hull (pointed bow)
        const hullX = x + margin;
        const hullY = y + margin;
        const hullW = w - margin * 2;
        const hullH = h - margin * 2;

        const hullGrad = ctx.createLinearGradient(hullX, hullY, hullX + hullW, hullY + hullH);
        if (isDiffShip) {
          hullGrad.addColorStop(0, '#fda4af');
          hullGrad.addColorStop(1, '#e11d48');
        } else if (s.len === 3) {
          hullGrad.addColorStop(0, '#f8fafc');
          hullGrad.addColorStop(0.6, '#cbd5e1');
          hullGrad.addColorStop(1, '#64748b');
        } else if (s.len === 2) {
          hullGrad.addColorStop(0, '#fef08a');
          hullGrad.addColorStop(0.55, '#f59e0b');
          hullGrad.addColorStop(1, '#b45309');
        } else {
          hullGrad.addColorStop(0, '#67e8f9');
          hullGrad.addColorStop(1, '#0284c7');
        }

        ctx.fillStyle = hullGrad;
        ctx.strokeStyle = isDiffShip ? '#881337' : '#0f172a';
        ctx.lineWidth = Math.max(1.5, cell * 0.045);

        ctx.beginPath();
        if (s.len === 1) {
          ctx.roundRect(hullX, hullY, hullW, hullH, cell * 0.28);
        } else if (s.horizontal) {
          const bow = Math.min(cell * 0.42, hullW * 0.28);
          ctx.moveTo(hullX + hullH * 0.22, hullY);
          ctx.lineTo(hullX + hullW - bow, hullY);
          ctx.quadraticCurveTo(hullX + hullW, hullY + hullH * 0.15, hullX + hullW, hullY + hullH / 2);
          ctx.quadraticCurveTo(hullX + hullW, hullY + hullH * 0.85, hullX + hullW - bow, hullY + hullH);
          ctx.lineTo(hullX + hullH * 0.22, hullY + hullH);
          ctx.quadraticCurveTo(hullX, hullY + hullH, hullX, hullY + hullH * 0.72);
          ctx.lineTo(hullX, hullY + hullH * 0.28);
          ctx.quadraticCurveTo(hullX, hullY, hullX + hullH * 0.22, hullY);
        } else {
          const bow = Math.min(cell * 0.42, hullH * 0.28);
          ctx.moveTo(hullX, hullY + hullW * 0.22);
          ctx.lineTo(hullX, hullY + hullH - bow);
          ctx.quadraticCurveTo(hullX + hullW * 0.15, hullY + hullH, hullX + hullW / 2, hullY + hullH);
          ctx.quadraticCurveTo(hullX + hullW * 0.85, hullY + hullH, hullX + hullW, hullY + hullH - bow);
          ctx.lineTo(hullX + hullW, hullY + hullW * 0.22);
          ctx.quadraticCurveTo(hullX + hullW, hullY, hullX + hullW * 0.72, hullY);
          ctx.lineTo(hullX + hullW * 0.28, hullY);
          ctx.quadraticCurveTo(hullX, hullY, hullX, hullY + hullW * 0.22);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Deck bridge & turrets per deck segment
        for (let d = 0; d < s.len; d++) {
          const dx = padLeft + (s.col + (s.horizontal ? d : 0) + 0.5) * cell;
          const dy = padTop + (s.row + (s.horizontal ? 0 : d) + 0.5) * cell;
          if (s.len === 1) {
            // Patrol boat cabin dot
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.arc(dx, dy, cell * 0.17, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#e0f2fe';
            ctx.beginPath();
            ctx.arc(dx - cell * 0.04, dy - cell * 0.04, cell * 0.06, 0, Math.PI * 2);
            ctx.fill();
          } else if (d === Math.floor(s.len / 2)) {
            // Main command cabin
            ctx.fillStyle = isDiffShip ? '#4c0519' : '#0f172a';
            ctx.beginPath();
            ctx.roundRect(dx - cell * 0.17, dy - cell * 0.17, cell * 0.34, cell * 0.34, 4);
            ctx.fill();
            ctx.fillStyle = '#38bdf8';
            ctx.beginPath();
            ctx.arc(dx, dy, cell * 0.075, 0, Math.PI * 2);
            ctx.fill();
          } else {
            // Turret deck hatch
            ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
            ctx.beginPath();
            ctx.arc(dx, dy, cell * 0.11, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      });

      ctx.restore(); // end clip

      // Crisp outer border of sea grid
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(padLeft, padTop, cell * gridSize, cell * gridSize, 10);
      ctx.stroke();

      // Coordinate labels (А, Б, В... & 1, 2, 3...)
      const fontSize = Math.max(10, Math.round(sizePx * 0.043));
      ctx.font = `800 ${fontSize}px "Rubik", system-ui, sans-serif`;
      ctx.fillStyle = '#7dd3fc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < gridSize; i++) {
        ctx.fillText(COL_LETTERS[i], padLeft + (i + 0.5) * cell, padTop * 0.54);
        ctx.fillText(String(i + 1), padLeft * 0.52, padTop + (i + 0.5) * cell);
      }

      if (animateRadar) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [gridSize, ships, sizePx, animateRadar, ghostTargetShips, highlightDiff]);

  return (
    <canvas
      ref={ref}
      style={{ aspectRatio: '1 / 1' }}
      className={`block rounded-2xl shadow-lg ${className}`}
    />
  );
}

export function BattleshipMemoryGame({
  onExit,
  onEmbeddedFinish,
  embeddedLabel,
}: BattleshipMemoryGameProps) {
  const ageGroup = useAppStore((s) => s.ageGroup);
  const bestScore = useAppStore((s) => s.bestRecords.battleshipBestScore);
  const updateBestRecord = useAppStore((s) => s.updateBestRecord);
  const recordSession = useAppStore((s) => s.recordSession);

  const defaultGrid: 3 | 4 | 5 | 6 =
    ageGroup === '6-8' ? 3 : ageGroup === '12-15' ? 6 : 4;
  const [gridSize, setGridSize] = useState<3 | 4 | 5 | 6>(defaultGrid);
  const [mode, setMode] = useState<'quiz' | 'place'>('quiz');

  const [round, setRound] = useState(1);
  const [phase, setPhase] = useState<'study' | 'answer' | 'feedback'>('study');
  const [targetShips, setTargetShips] = useState<Ship[]>([]);
  const [variants, setVariants] = useState<MapVariant[]>([]);
  const [pickedVarId, setPickedVarId] = useState<string | null>(null);
  const [placedCells, setPlacedCells] = useState<Set<string>>(new Set());

  const [lastWin, setLastWin] = useState(false);
  const [score, setScore] = useState(0);
  const [wins, setWins] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [summary, setSummary] = useState<ExerciseSummaryData | null>(null);

  const startRef = useRef(Date.now());
  const timerRef = useRef<number | null>(null);

  const studySec = useMemo(() => {
    const base = gridSize === 3 ? 6.5 : gridSize === 4 ? 6.0 : gridSize === 5 ? 6.5 : 7.0;
    const ageAdj = ageGroup === '6-8' ? 1.8 : ageGroup === '12-15' ? -0.8 : 0;
    const roundAdj = Math.min(1.2, (round - 1) * 0.2);
    return Math.max(3.5, base + ageAdj - roundAdj);
  }, [gridSize, ageGroup, round]);

  const targetCellSet = useMemo(() => {
    const s = new Set<string>();
    targetShips.forEach((sh) => shipCells(sh).forEach(([r, c]) => s.add(`${r},${c}`)));
    return s;
  }, [targetShips]);

  const startRound = (nextRound: number, gSize = gridSize) => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    const fleet = generateFleet(gSize);
    setTargetShips(fleet);
    setVariants(buildVariants(fleet, gSize));
    setPickedVarId(null);
    setPlacedCells(new Set());
    setRound(nextRound);
    setPhase('study');

    const base = gSize === 3 ? 6.5 : gSize === 4 ? 6.0 : gSize === 5 ? 6.5 : 7.0;
    const ageAdj = ageGroup === '6-8' ? 1.8 : ageGroup === '12-15' ? -0.8 : 0;
    const roundAdj = Math.min(1.2, (nextRound - 1) * 0.2);
    const ms = Math.max(3500, (base + ageAdj - roundAdj) * 1000);
    timerRef.current = window.setTimeout(() => {
      sound.tap();
      setPhase('answer');
    }, ms);
  };

  useEffect(() => {
    startRef.current = Date.now();
    setScore(0);
    setWins(0);
    setStreak(0);
    setBestStreak(0);
    setSummary(null);
    startRound(1, gridSize);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gridSize, mode]);

  const finishGame = (finalWins: number, finalScore: number, finalBestStreak: number) => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    const accuracy = Math.round((finalWins / TOTAL_ROUNDS) * 100);
    const stars: 1 | 2 | 3 = accuracy >= 83 ? 3 : accuracy >= 50 ? 2 : 1;
    const durationSec = Math.max(8, Math.round((Date.now() - startRef.current) / 1000));
    const xpEarned = Math.round(35 + finalWins * 16 + finalBestStreak * 8 + (stars === 3 ? 25 : 0));
    const detail = `${finalScore} очк. (${finalWins}/${TOTAL_ROUNDS})`;

    updateBestRecord({ battleshipBestScore: finalScore });

    if (onEmbeddedFinish) {
      onEmbeddedFinish({
        accuracy,
        xpEarned,
        stars,
        durationSec,
        bestStreak: finalBestStreak,
        scoreDetail: detail,
      });
      return;
    }

    recordSession({
      exerciseId: 'battleship-memory',
      exerciseTitle: `Морской бой ${gridSize}×${gridSize}`,
      skill: 'visual',
      accuracy,
      xpEarned,
      stars,
      durationSec,
      bestStreak: finalBestStreak,
      scoreDetail: detail,
    });

    setSummary({
      title: accuracy >= 83 ? 'Адмирал флота!' : accuracy >= 50 ? 'Отличный штурман!' : 'Тренировка радара!',
      subtitle: `Морской бой: память · поле ${gridSize}×${gridSize}`,
      accuracy,
      xpEarned,
      stars,
      durationSec,
      bestStreak: finalBestStreak,
      detailLabel: 'Верных карт',
      detailValue: `${finalWins} / ${TOTAL_ROUNDS}`,
    });
  };

  const handlePickVariant = (variant: MapVariant) => {
    if (phase !== 'answer') return;
    setPickedVarId(variant.id);
    const ok = variant.isCorrect;
    setLastWin(ok);
    setPhase('feedback');

    if (ok) {
      sound.match();
      const ns = streak + 1;
      setStreak(ns);
      setBestStreak((b) => Math.max(b, ns));
      setWins((w) => w + 1);
      setScore((sc) => sc + gridSize * 20 + ns * 10);
    } else {
      sound.wrong();
      setStreak(0);
    }
  };

  const handleToggleCell = (key: string) => {
    if (phase !== 'answer') return;
    sound.tap();
    setPlacedCells((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else if (next.size < targetCellSet.size) next.add(key);
      return next;
    });
  };

  const handleCheckPlaced = () => {
    if (phase !== 'answer') return;
    const exact =
      placedCells.size === targetCellSet.size &&
      Array.from(targetCellSet).every((k) => placedCells.has(k));
    setLastWin(exact);
    setPhase('feedback');
    if (exact) {
      sound.match();
      const ns = streak + 1;
      setStreak(ns);
      setBestStreak((b) => Math.max(b, ns));
      setWins((w) => w + 1);
      setScore((sc) => sc + gridSize * 28 + ns * 12);
    } else {
      sound.wrong();
      setStreak(0);
    }
  };

  const handleNext = () => {
    if (round >= TOTAL_ROUNDS) {
      finishGame(wins, score, bestStreak);
    } else {
      startRound(round + 1, gridSize);
    }
  };

  if (summary) {
    return (
      <ExerciseResultModal
        summary={summary}
        onRetry={() => {
          setSummary(null);
          setScore(0);
          setWins(0);
          setStreak(0);
          setBestStreak(0);
          startRef.current = Date.now();
          startRound(1, gridSize);
        }}
        onHome={onExit}
        primaryActionLabel={
          gridSize < 6 ? `Усложнить: поле ${gridSize + 1}×${gridSize + 1}` : undefined
        }
        onPrimaryAction={
          gridSize < 6
            ? () => {
                sound.tap();
                setGridSize((s) => (s < 6 ? ((s + 1) as 3 | 4 | 5 | 6) : s));
              }
            : undefined
        }
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-vania-grid pb-16">
      <ExerciseHeader
        title={embeddedLabel ?? 'Морской бой: память'}
        subtitle={
          mode === 'quiz'
            ? 'Запомни флот и выбери верную карту из 4'
            : 'Запомни флот и отметь все палубы сам'
        }
        progress={((round - (phase === 'feedback' ? 0 : 1)) / TOTAL_ROUNDS) * 100}
        stepLabel={`Раунд ${round} / ${TOTAL_ROUNDS}`}
        streak={streak}
        accentColor="bg-sky-600"
        extraRight={
          <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-mono-num font-bold">
            <Trophy className="w-3.5 h-3.5" />
            {Math.max(score, bestScore)}
          </span>
        }
        onExit={onExit}
      />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-5 sm:py-7 space-y-5">
        {/* Controls bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-1 p-1 rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                sound.tap();
                setMode('quiz');
              }}
              className={`px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition cursor-pointer ${
                mode === 'quiz'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Выбери карту (A–D)
            </button>
            <button
              type="button"
              onClick={() => {
                sound.tap();
                setMode('place');
              }}
              className={`px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition cursor-pointer ${
                mode === 'place'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Crosshair className="w-3.5 h-3.5" />
              Расставь сам
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {([3, 4, 5, 6] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => {
                  sound.tap();
                  setGridSize(sz);
                }}
                title={sz === 3 ? 'Старт 6–8 лет (2 кораблика)' : undefined}
                className={`px-3 py-1.5 rounded-xl text-xs font-mono-num font-bold border transition cursor-pointer ${
                  gridSize === sz
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950 border-slate-900 dark:border-white'
                    : 'bg-[var(--surface-card)] border-[var(--border-subtle)] text-slate-500 hover:border-sky-400'
                }`}
              >
                {sz}×{sz}
              </button>
            ))}
          </div>
        </div>

        {/* STUDY PHASE */}
        {phase === 'study' && (
          <motion.div
            key={`study-${round}`}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-8 shadow-xl flex flex-col items-center text-center gap-5"
          >
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 text-xs font-extrabold uppercase tracking-wider">
              <Eye className="w-4 h-4 animate-pulse" />
              Запоминай координаты кораблей! ({targetShips.length} шт.)
            </div>

            {/* Countdown bar */}
            <div className="w-full max-w-[340px] h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <motion.div
                key={`bar-${round}-${gridSize}`}
                className="h-full bg-gradient-to-r from-sky-500 to-cyan-400 rounded-full"
                initial={{ width: '100%' }}
                animate={{ width: '0%' }}
                transition={{ duration: studySec, ease: 'linear' }}
              />
            </div>

            <div className="w-full max-w-[340px]">
              <NavalMapCanvas
                gridSize={gridSize}
                ships={targetShips}
                sizePx={360}
                animateRadar
              />
            </div>

            {/* Fleet legend */}
            <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-bold text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-slate-300 border border-slate-600" />
                3-палубный
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-amber-400 border border-amber-700" />
                2-палубный
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-cyan-400 border border-cyan-700" />
                катер (1)
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                if (timerRef.current) window.clearTimeout(timerRef.current);
                sound.tap();
                setPhase('answer');
              }}
              className="btn-tactile h-11 px-7 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              Запомнил! Показать варианты
              <ArrowRight className="w-4 h-4" />
            </button>
          </motion.div>
        )}

        {/* ANSWER / FEEDBACK — QUIZ MODE (4 large Canvas variants A/B/C/D!) */}
        {(phase === 'answer' || phase === 'feedback') && mode === 'quiz' && (
          <div className="space-y-4">
            <div className="text-center">
              {phase === 'answer' ? (
                <h2 className="font-display font-extrabold text-xl sm:text-2xl flex items-center justify-center gap-2">
                  <Anchor className="w-5 h-5 text-sky-500" />
                  На какой картинке корабли стоят правильно?
                </h2>
              ) : (
                <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] shadow-xs">
                  {lastWin ? (
                    <>
                      <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                      <span className="font-display font-extrabold text-lg text-emerald-600 dark:text-emerald-400">
                        Точно в цель! +{gridSize * 20 + streak * 10} очков
                      </span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-5 h-5 text-rose-500" />
                      <span className="font-display font-extrabold text-base sm:text-lg text-rose-600 dark:text-rose-400">
                        Мимо! Красный корабль сдвинут, пунктир — верное место
                      </span>
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {variants.map((v, idx) => {
                const isPicked = pickedVarId === v.id;
                const showCorrect = phase === 'feedback' && v.isCorrect;
                const showWrong = phase === 'feedback' && isPicked && !v.isCorrect;

                return (
                  <motion.button
                    key={v.id}
                    type="button"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    disabled={phase === 'feedback'}
                    onClick={() => handlePickVariant(v)}
                    className={`group relative rounded-3xl p-3 sm:p-4 border-2 transition-all text-left cursor-pointer ${
                      showCorrect
                        ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-500 ring-4 ring-emerald-500/25'
                        : showWrong
                          ? 'bg-rose-50 dark:bg-rose-500/15 border-rose-500 ring-4 ring-rose-500/25'
                          : phase === 'feedback'
                            ? 'bg-[var(--surface-card)] border-[var(--border-subtle)] opacity-55'
                            : 'bg-[var(--surface-card)] border-[var(--border-subtle)] hover:border-sky-500 hover:-translate-y-1 shadow-md hover:shadow-xl'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2.5 px-1">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl font-display font-extrabold text-sm ${
                          showCorrect
                            ? 'bg-emerald-600 text-white'
                            : showWrong
                              ? 'bg-rose-600 text-white'
                              : 'bg-[var(--surface-subtle)] text-slate-800 dark:text-slate-100 group-hover:bg-sky-600 group-hover:text-white transition'
                        }`}
                      >
                        Карта {v.label}
                      </span>
                      {showCorrect && (
                        <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                          ✓ Верная карта
                        </span>
                      )}
                      {showWrong && (
                        <span className="text-xs font-extrabold text-rose-600 dark:text-rose-400">
                          ✗ Ошибка
                        </span>
                      )}
                    </div>

                    <div className="max-w-[300px] mx-auto">
                      <NavalMapCanvas
                        gridSize={gridSize}
                        ships={v.ships}
                        sizePx={280}
                        ghostTargetShips={showWrong ? targetShips : undefined}
                        highlightDiff={showWrong}
                      />
                    </div>
                  </motion.button>
                );
              })}
            </div>

            {phase === 'feedback' && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={handleNext}
                  className="btn-tactile h-12 px-9 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-display font-bold text-base inline-flex items-center gap-2 cursor-pointer"
                >
                  {round >= TOTAL_ROUNDS ? 'Посмотреть итоги' : `Раунд ${round + 1}`}
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* ANSWER / FEEDBACK — INTERACTIVE PLACE-YOURSELF MODE */}
        {(phase === 'answer' || phase === 'feedback') && mode === 'place' && (
          <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-8 shadow-xl flex flex-col items-center gap-5">
            <div className="text-center space-y-1">
              <h2 className="font-display font-extrabold text-xl">
                {phase === 'answer'
                  ? `Отметь все палубы кораблей (${placedCells.size} / ${targetCellSet.size})`
                  : lastWin
                    ? 'Безупречно! Весь флот восстановлен!'
                    : 'Проверь расстановку кораблей'}
              </h2>
              {phase === 'answer' && (
                <p className="text-xs text-slate-500">
                  Нажимай на клетки моря, где стояли корабли
                </p>
              )}
            </div>

            {/* Interactive maritime board */}
            <div className="p-3 sm:p-4 rounded-2xl bg-[#07162b] border-2 border-sky-500/40 shadow-xl w-full max-w-[360px]">
              <div
                className="grid gap-1.5 mb-1.5 pl-6"
                style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }}
              >
                {Array.from({ length: gridSize }).map((_, c) => (
                  <div
                    key={c}
                    className="text-center text-xs font-display font-extrabold text-sky-300"
                  >
                    {COL_LETTERS[c]}
                  </div>
                ))}
              </div>
              <div className="space-y-1.5">
                {Array.from({ length: gridSize }).map((_, r) => (
                  <div key={r} className="flex items-center gap-1.5">
                    <div className="w-5 text-center text-xs font-display font-extrabold text-sky-300">
                      {r + 1}
                    </div>
                    <div
                      className="flex-1 grid gap-1.5"
                      style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }}
                    >
                      {Array.from({ length: gridSize }).map((__, c) => {
                        const key = `${r},${c}`;
                        const picked = placedCells.has(key);
                        const isShip = targetCellSet.has(key);
                        let cls = 'bg-[#0b355c] hover:bg-[#134e84] border-sky-400/25';
                        if (phase === 'answer' && picked) {
                          cls = 'bg-amber-400 border-amber-200 shadow-inner scale-[0.96]';
                        } else if (phase === 'feedback') {
                          if (picked && isShip) cls = 'bg-emerald-500 border-emerald-200';
                          else if (picked && !isShip) cls = 'bg-rose-500 border-rose-200';
                          else if (!picked && isShip)
                            cls = 'bg-emerald-500/35 border-emerald-300 border-dashed';
                        }
                        return (
                          <button
                            key={key}
                            type="button"
                            disabled={phase === 'feedback'}
                            onClick={() => handleToggleCell(key)}
                            className={`aspect-square rounded-xl border-2 transition-all flex items-center justify-center cursor-pointer ${cls}`}
                            aria-label={`Клетка ${COL_LETTERS[c]}${r + 1}`}
                          >
                            {phase === 'answer' && picked && (
                              <Anchor className="w-4 h-4 text-slate-900" />
                            )}
                            {phase === 'feedback' && picked && isShip && (
                              <Check className="w-4 h-4 text-white" />
                            )}
                            {phase === 'feedback' && picked && !isShip && (
                              <span className="text-white font-bold text-xs">✕</span>
                            )}
                            {phase === 'feedback' && !picked && isShip && (
                              <span className="w-2.5 h-2.5 rounded-full bg-emerald-300" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {phase === 'answer' ? (
              <button
                type="button"
                disabled={placedCells.size < targetCellSet.size}
                onClick={handleCheckPlaced}
                className="btn-tactile h-12 px-8 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-display font-bold disabled:opacity-40 cursor-pointer"
              >
                Проверить флот
              </button>
            ) : (
              <button
                type="button"
                onClick={handleNext}
                className="btn-tactile h-12 px-9 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-display font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                {round >= TOTAL_ROUNDS ? 'Посмотреть итоги' : `Раунд ${round + 1}`}
                <ArrowRight className="w-5 h-5" />
              </button>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
