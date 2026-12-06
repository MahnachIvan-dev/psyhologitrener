import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CircleDot,
  Clock,
  Eye,
  Flame,
  Palette,
  Play,
  RotateCcw,
  Shuffle,
  Trophy,
} from 'lucide-react';
import { shuffleArray } from '../../../utils/textAnalysis';
import { sound } from '../../../utils/sound';
import { useAppStore } from '../../../store/useAppStore';
import { ExerciseHeader } from '../../common/ExerciseHeader';
import type { EmbeddedResult } from '../text/WordOrderTrainer';

type SchulteModeId = '3x3' | '4x4' | '5x5' | '6x6' | 'alpha' | 'gorbov';

interface SchulteCell {
  id: string;
  label: string;
  /** Exact step index in expected order (0..N-1) */
  order: number;
  gorbovColor?: 'black' | 'red';
  noiseBg?: string;
}

interface SchulteTableGameProps {
  onExit: () => void;
  onEmbeddedFinish?: (res: EmbeddedResult) => void;
  embeddedLabel?: string;
}

const RU_ALPHA_25 = [
  'А', 'Б', 'В', 'Г', 'Д',
  'Е', 'Ж', 'З', 'И', 'Й',
  'К', 'Л', 'М', 'Н', 'О',
  'П', 'Р', 'С', 'Т', 'У',
  'Ф', 'Х', 'Ц', 'Ч', 'Ш',
];

const NOISE_COLORS = [
  'bg-blue-100 dark:bg-blue-900/40 text-blue-900 dark:text-blue-100',
  'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-900 dark:text-emerald-100',
  'bg-amber-100 dark:bg-amber-900/40 text-amber-900 dark:text-amber-100',
  'bg-rose-100 dark:bg-rose-900/40 text-rose-900 dark:text-rose-100',
  'bg-violet-100 dark:bg-violet-900/40 text-violet-900 dark:text-violet-100',
  'bg-cyan-100 dark:bg-cyan-900/40 text-cyan-900 dark:text-cyan-100',
];

const MODE_META: Record<
  SchulteModeId,
  { label: string; size: number; age: string; desc: string; normSec: number; proSec: number }
> = {
  '3x3': {
    label: '3×3',
    size: 3,
    age: '6–8',
    desc: 'Числа 1–9 · разогрев и старт',
    normSec: 12,
    proSec: 6.5,
  },
  '4x4': {
    label: '4×4',
    size: 4,
    age: '9–11',
    desc: 'Числа 1–16 · базовый стандарт',
    normSec: 26,
    proSec: 14,
  },
  '5x5': {
    label: '5×5',
    size: 5,
    age: '9–15',
    desc: 'Числа 1–25 · классическая таблица',
    normSec: 45,
    proSec: 26,
  },
  '6x6': {
    label: '6×6',
    size: 6,
    age: '12–15',
    desc: 'Числа 1–36 · уровень профи',
    normSec: 75,
    proSec: 45,
  },
  alpha: {
    label: 'А–Ш',
    size: 5,
    age: '9–15',
    desc: '25 букв русского алфавита',
    normSec: 55,
    proSec: 32,
  },
  gorbov: {
    label: 'Горбова',
    size: 5,
    age: '12–15',
    desc: 'Чёрн. 1→13 ↑ и Красн. 12→1 ↓ по очереди',
    normSec: 95,
    proSec: 55,
  },
};

function buildCells(mode: SchulteModeId): SchulteCell[] {
  const list: SchulteCell[] = [];
  if (mode === 'alpha') {
    RU_ALPHA_25.forEach((ch, idx) => {
      list.push({
        id: `a-${idx}`,
        label: ch,
        order: idx,
        noiseBg: NOISE_COLORS[idx % NOISE_COLORS.length],
      });
    });
  } else if (mode === 'gorbov') {
    // 13 black (1..13 ascending) interleaved with 12 red (12..1 descending) => 25 cells
    let order = 0;
    for (let i = 1; i <= 13; i++) {
      list.push({
        id: `gb-${i}`,
        label: String(i),
        order: order++,
        gorbovColor: 'black',
      });
      if (i <= 12) {
        const redVal = 13 - i; // 12 down to 1
        list.push({
          id: `gr-${redVal}`,
          label: String(redVal),
          order: order++,
          gorbovColor: 'red',
        });
      }
    }
  } else {
    const n = MODE_META[mode].size ** 2;
    for (let i = 1; i <= n; i++) {
      list.push({
        id: `n-${i}`,
        label: String(i),
        order: i - 1,
        noiseBg: NOISE_COLORS[i % NOISE_COLORS.length],
      });
    }
  }
  return shuffleArray(list);
}

export function SchulteTableGame({
  onExit,
  onEmbeddedFinish,
  embeddedLabel,
}: SchulteTableGameProps) {
  const ageGroup = useAppStore((s) => s.ageGroup);
  const bestRecords = useAppStore((s) => s.bestRecords);
  const updateBestRecord = useAppStore((s) => s.updateBestRecord);
  const recordSession = useAppStore((s) => s.recordSession);

  const initialMode: SchulteModeId =
    ageGroup === '6-8' ? '3x3' : ageGroup === '12-15' ? '5x5' : '4x4';
  const [mode, setMode] = useState<SchulteModeId>(initialMode);

  // Senior pro training toggles
  const [showCenterDot, setShowCenterDot] = useState(true);
  const [highlightFound, setHighlightFound] = useState(true);
  const [shuffleOnClick, setShuffleOnClick] = useState(false);
  const [colorNoise, setColorNoise] = useState(false);

  const [phase, setPhase] = useState<'ready' | 'running' | 'done'>('ready');
  const [cells, setCells] = useState<SchulteCell[]>(() => buildCells(initialMode));
  const [nextOrder, setNextOrder] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [wrongCellId, setWrongCellId] = useState<string | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [splitMsMap, setSplitMsMap] = useState<Record<number, number>>({});
  const [isNewRecord, setIsNewRecord] = useState(false);

  const startTimeRef = useRef(0);
  const lastClickRef = useRef(0);
  const rafRef = useRef(0);

  const meta = MODE_META[mode];
  const totalCells = meta.size * meta.size;

  const currentTarget = useMemo(
    () => cells.find((c) => c.order === nextOrder) ?? null,
    [cells, nextOrder]
  );

  const personalBest = useMemo(() => {
    if (mode === '3x3') return bestRecords.schulteBest3;
    if (mode === '4x4') return bestRecords.schulteBest4;
    if (mode === '5x5') return bestRecords.schulteBest5;
    if (mode === '6x6') return bestRecords.schulteBest6;
    return null;
  }, [mode, bestRecords]);

  const resetBoard = useCallback((m: SchulteModeId, autoStart = false) => {
    cancelAnimationFrame(rafRef.current);
    setCells(buildCells(m));
    setNextOrder(0);
    setMistakes(0);
    setWrongCellId(null);
    setElapsedMs(0);
    setSplitMsMap({});
    setIsNewRecord(false);
    if (autoStart) {
      const now = performance.now();
      startTimeRef.current = now;
      lastClickRef.current = now;
      setPhase('running');
    } else {
      setPhase('ready');
    }
  }, []);

  useEffect(() => {
    resetBoard(mode, false);
    return () => cancelAnimationFrame(rafRef.current);
  }, [mode, resetBoard]);

  useEffect(() => {
    if (phase !== 'running') return;
    const tick = () => {
      setElapsedMs(performance.now() - startTimeRef.current);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [phase]);

  const handleCellTap = (cell: SchulteCell) => {
    if (phase === 'done') return;

    // Auto-start if user clicks the very first target directly from ready state
    let now = performance.now();
    if (phase === 'ready') {
      startTimeRef.current = now;
      lastClickRef.current = now;
      setPhase('running');
    }

    if (cell.order === nextOrder) {
      const split = Math.max(80, Math.round(now - lastClickRef.current));
      lastClickRef.current = now;
      const updatedSplits = { ...splitMsMap, [cell.order]: split };
      setSplitMsMap(updatedSplits);

      const upcoming = nextOrder + 1;
      setNextOrder(upcoming);

      if (upcoming >= totalCells) {
        cancelAnimationFrame(rafRef.current);
        const finalMs = Math.max(500, now - startTimeRef.current);
        const finalSec = Number((finalMs / 1000).toFixed(2));
        setElapsedMs(finalMs);
        setPhase('done');
        sound.victory();

        // Check & save best record for numeric grids
        const improved = personalBest === null || finalSec < personalBest;
        if (mode === '3x3') {
          if (improved) setIsNewRecord(true);
          updateBestRecord({ schulteBest3: finalSec });
        } else if (mode === '4x4') {
          if (improved) setIsNewRecord(true);
          updateBestRecord({ schulteBest4: finalSec });
        } else if (mode === '5x5') {
          if (improved) setIsNewRecord(true);
          updateBestRecord({ schulteBest5: finalSec });
        } else if (mode === '6x6') {
          if (improved) setIsNewRecord(true);
          updateBestRecord({ schulteBest6: finalSec });
        }

        const totalAttempts = totalCells + mistakes;
        const accuracy = Math.max(40, Math.round((totalCells / totalAttempts) * 100));
        const stars: 1 | 2 | 3 =
          finalSec <= meta.proSec * 1.15 && mistakes <= 2
            ? 3
            : finalSec <= meta.normSec * 1.1
              ? 2
              : 1;
        const hardBonus = (shuffleOnClick ? 30 : 0) + (!highlightFound ? 15 : 0) + (colorNoise ? 10 : 0);
        const xpEarned = Math.round(
          30 + meta.size * 8 + (stars === 3 ? 25 : stars === 2 ? 12 : 0) + hardBonus
        );
        const detail = `${finalSec.toFixed(2)}с`;

        if (onEmbeddedFinish) {
          onEmbeddedFinish({
            accuracy,
            xpEarned,
            stars,
            durationSec: Math.max(2, Math.round(finalSec)),
            bestStreak: totalCells - mistakes,
            scoreDetail: detail,
          });
          return;
        }

        recordSession({
          exerciseId: 'schulte-table',
          exerciseTitle: `Таблица Шульте ${meta.label}`,
          skill: 'visual',
          accuracy,
          xpEarned,
          stars,
          durationSec: Math.max(2, Math.round(finalSec)),
          bestStreak: Math.max(1, totalCells - mistakes),
          scoreDetail: detail,
        });
      } else {
        sound.padNote(upcoming % 9, 0.12);
        if (shuffleOnClick) {
          setCells((prev) => shuffleArray(prev));
        }
      }
    } else {
      sound.wrong();
      setMistakes((m) => m + 1);
      setWrongCellId(cell.id);
      window.setTimeout(() => setWrongCellId(null), 320);
    }
  };

  // Heatmap stats for finished board
  const avgSplitMs = useMemo(() => {
    const vals = Object.values(splitMsMap);
    if (vals.length === 0) return 0;
    return vals.reduce((a, b) => a + b, 0) / vals.length;
  }, [splitMsMap]);

  const finalSec = elapsedMs / 1000;
  const ratingBadge = useMemo(() => {
    if (finalSec <= meta.proSec) return { label: '⚡ Уровень профи!', color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/15' };
    if (finalSec <= meta.normSec) return { label: '🎯 Отличная норма', color: 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/15' };
    return { label: '💪 Хороший старт — ускоряйся!', color: 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15' };
  }, [finalSec, meta]);

  const heatColor = (ms: number) => {
    if (!avgSplitMs) return 'bg-emerald-500/20 border-emerald-400';
    const ratio = ms / avgSplitMs;
    if (ratio <= 0.78) return 'bg-emerald-500 text-white border-emerald-600';
    if (ratio <= 1.2) return 'bg-amber-400 text-slate-950 border-amber-500';
    return 'bg-rose-500 text-white border-rose-600';
  };

  return (
    <div className="min-h-screen flex flex-col bg-vania-grid pb-16">
      <ExerciseHeader
        title={embeddedLabel ?? 'Таблицы Шульте PRO'}
        subtitle={meta.desc}
        progress={(nextOrder / totalCells) * 100}
        stepLabel={`${nextOrder} / ${totalCells}`}
        accentColor="bg-cyan-600"
        extraRight={
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-900 text-cyan-300 text-xs font-mono-num font-extrabold">
            <Clock className="w-3.5 h-3.5" />
            {finalSec.toFixed(2)}с
          </span>
        }
        onExit={onExit}
      />

      <main className="flex-1 max-w-3xl w-full mx-auto px-3 sm:px-6 py-5 space-y-4">
        {/* Mode pills */}
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {(Object.keys(MODE_META) as SchulteModeId[]).map((mId) => {
            const m = MODE_META[mId];
            return (
              <button
                key={mId}
                type="button"
                onClick={() => {
                  sound.tap();
                  setMode(mId);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-display font-bold border transition cursor-pointer inline-flex items-center gap-1.5 ${
                  mode === mId
                    ? 'bg-cyan-600 border-cyan-700 text-white shadow-xs'
                    : 'bg-[var(--surface-card)] border-[var(--border-subtle)] text-slate-600 dark:text-slate-300 hover:border-cyan-400'
                }`}
              >
                <span>{m.label}</span>
                <span
                  className={`text-[9px] px-1 py-0.5 rounded ${
                    mode === mId ? 'bg-white/20' : 'bg-[var(--surface-subtle)] text-slate-400'
                  }`}
                >
                  {m.age}
                </span>
              </button>
            );
          })}
        </div>

        {/* Pro Toggles */}
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-bold">
          <button
            type="button"
            onClick={() => setShowCenterDot((v) => !v)}
            className={`px-3 py-1.5 rounded-xl border inline-flex items-center gap-1.5 transition cursor-pointer ${
              showCenterDot
                ? 'bg-cyan-50 dark:bg-cyan-500/15 border-cyan-300 dark:border-cyan-500/40 text-cyan-700 dark:text-cyan-300'
                : 'bg-[var(--surface-card)] border-[var(--border-subtle)] text-slate-500'
            }`}
          >
            <CircleDot className="w-3.5 h-3.5" />
            Точка в центре
          </button>

          <button
            type="button"
            onClick={() => setHighlightFound((v) => !v)}
            className={`px-3 py-1.5 rounded-xl border inline-flex items-center gap-1.5 transition cursor-pointer ${
              highlightFound
                ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                : 'bg-[var(--surface-card)] border-[var(--border-subtle)] text-slate-500'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            {highlightFound ? 'Отмечать нажатые' : 'Классика (без отметок)'}
          </button>

          <button
            type="button"
            onClick={() => setShuffleOnClick((v) => !v)}
            className={`px-3 py-1.5 rounded-xl border inline-flex items-center gap-1.5 transition cursor-pointer ${
              shuffleOnClick
                ? 'bg-rose-50 dark:bg-rose-500/15 border-rose-300 dark:border-rose-500/40 text-rose-700 dark:text-rose-300'
                : 'bg-[var(--surface-card)] border-[var(--border-subtle)] text-slate-500'
            }`}
          >
            <Shuffle className="w-3.5 h-3.5" />
            Хардкор-перемес
          </button>

          {mode !== 'gorbov' && (
            <button
              type="button"
              onClick={() => setColorNoise((v) => !v)}
              className={`px-3 py-1.5 rounded-xl border inline-flex items-center gap-1.5 transition cursor-pointer ${
                colorNoise
                  ? 'bg-violet-50 dark:bg-violet-500/15 border-violet-300 dark:border-violet-500/40 text-violet-700 dark:text-violet-300'
                  : 'bg-[var(--surface-card)] border-[var(--border-subtle)] text-slate-500'
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              Цветной шум
            </button>
          )}
        </div>

        {/* Target HUD bar */}
        <div className="max-w-[540px] mx-auto rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] px-4 py-3 flex items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-2.5">
            {phase === 'done' ? (
              <span className="text-sm font-display font-extrabold text-emerald-600 dark:text-emerald-400">
                Тепловая карта скорости готова!
              </span>
            ) : currentTarget ? (
              <>
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                  Ищи:
                </span>
                <span
                  className={`inline-flex items-center justify-center min-w-[44px] h-9 px-3 rounded-xl font-mono-num font-black text-xl shadow-xs ${
                    currentTarget.gorbovColor === 'red'
                      ? 'bg-rose-600 text-white'
                      : currentTarget.gorbovColor === 'black'
                        ? 'bg-slate-900 text-white'
                        : 'bg-cyan-600 text-white'
                  }`}
                >
                  {currentTarget.label}
                </span>
                {mode === 'gorbov' && (
                  <span className="text-xs font-bold text-slate-500 hidden sm:inline">
                    {currentTarget.gorbovColor === 'black' ? 'чёрная ↑' : 'красная ↓'}
                  </span>
                )}
              </>
            ) : null}
          </div>

          <div className="flex items-center gap-3 text-xs font-mono-num font-bold">
            <span className={mistakes > 0 ? 'text-rose-500' : 'text-slate-400'}>
              Ошибок: {mistakes}
            </span>
            {personalBest !== null && (
              <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                <Trophy className="w-3.5 h-3.5" />
                {personalBest.toFixed(2)}с
              </span>
            )}
            <button
              type="button"
              onClick={() => resetBoard(mode, false)}
              className="p-1.5 rounded-lg bg-[var(--surface-subtle)] text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              title="Новая таблица"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Main Schulte Grid with optional central fixation dot */}
        <div className="relative max-w-[540px] w-full mx-auto">
          <div
            className="grid gap-1.5 sm:gap-2 p-2.5 sm:p-3.5 rounded-3xl bg-[var(--surface-card)] border-2 border-[var(--border-subtle)] shadow-xl relative"
            style={{ gridTemplateColumns: `repeat(${meta.size}, minmax(0, 1fr))` }}
          >
            {/* Central gaze fixation dot (peripheral vision trainer!) */}
            {showCenterDot && phase !== 'done' && (
              <div
                className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 w-3.5 h-3.5 rounded-full bg-rose-500/85 ring-4 ring-rose-500/20"
                aria-hidden="true"
              />
            )}

            {cells.map((cell) => {
              const isFound = cell.order < nextOrder;
              const isWrong = wrongCellId === cell.id;
              const split = splitMsMap[cell.order];

              let tileClass =
                'bg-[var(--surface-subtle)] border-[var(--border-subtle)] text-slate-900 dark:text-white hover:border-cyan-400';

              if (phase === 'done' && split !== undefined) {
                tileClass = heatColor(split);
              } else if (isWrong) {
                tileClass = 'bg-rose-500 border-rose-600 text-white animate-shake';
              } else if (isFound && highlightFound) {
                tileClass =
                  'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/40 text-emerald-600/45 dark:text-emerald-400/45';
              } else if (cell.gorbovColor === 'red') {
                tileClass = 'bg-rose-600 border-rose-700 text-white hover:brightness-110';
              } else if (cell.gorbovColor === 'black') {
                tileClass = 'bg-slate-900 border-slate-700 text-white hover:brightness-125';
              } else if (colorNoise && cell.noiseBg) {
                tileClass = `${cell.noiseBg} border-black/10 dark:border-white/10`;
              }

              const textSize =
                meta.size === 3
                  ? 'text-4xl sm:text-5xl'
                  : meta.size === 4
                    ? 'text-3xl sm:text-4xl'
                    : meta.size === 5
                      ? 'text-2xl sm:text-3xl'
                      : 'text-xl sm:text-2xl';

              return (
                <button
                  key={cell.id}
                  type="button"
                  onClick={() => handleCellTap(cell)}
                  className={`aspect-square rounded-2xl border-2 font-mono-num font-black flex flex-col items-center justify-center transition-all select-none cursor-pointer active:scale-95 ${tileClass}`}
                >
                  <span className={`${textSize} leading-none`}>{cell.label}</span>
                  {phase === 'done' && split !== undefined && (
                    <span className="text-[10px] font-bold opacity-90 mt-1">
                      {(split / 1000).toFixed(2)}с
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {phase === 'ready' && (
            <div className="mt-4 flex flex-col items-center gap-2 text-center">
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">
                💡 Совет нейропсихолога: смотри на <strong className="text-rose-500">красную точку в центре</strong> и находи символы боковым зрением — скорость чтения вырастет в 2 раза!
              </p>
              <button
                type="button"
                onClick={() => {
                  sound.tap();
                  resetBoard(mode, true);
                }}
                className="btn-tactile h-12 px-8 rounded-2xl bg-cyan-600 hover:bg-cyan-700 text-white font-display font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-white" />
                Старт (или жми сразу на «{currentTarget?.label}»)
              </button>
            </div>
          )}
        </div>

        {/* Done Analytics & Heatmap Summary Card */}
        {phase === 'done' && (
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-[540px] mx-auto rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 shadow-xl space-y-4 text-center"
          >
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className={`px-3 py-1 rounded-full text-xs font-extrabold ${ratingBadge.color}`}>
                {ratingBadge.label}
              </span>
              {isNewRecord && (
                <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 inline-flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5" />
                  Новый личный рекорд!
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-[var(--surface-subtle)] p-3">
                <div className="font-mono-num font-black text-2xl text-cyan-600 dark:text-cyan-400">
                  {finalSec.toFixed(2)}с
                </div>
                <div className="text-[11px] font-bold text-slate-500">
                  Норма ≤ {meta.normSec}с
                </div>
              </div>
              <div className="rounded-2xl bg-[var(--surface-subtle)] p-3">
                <div className="font-mono-num font-black text-2xl">
                  {(avgSplitMs / 1000).toFixed(2)}с
                </div>
                <div className="text-[11px] font-bold text-slate-500">На 1 символ</div>
              </div>
              <div className="rounded-2xl bg-[var(--surface-subtle)] p-3">
                <div className="font-mono-num font-black text-2xl text-emerald-600 dark:text-emerald-400">
                  {Math.round((totalCells / (totalCells + mistakes)) * 100)}%
                </div>
                <div className="text-[11px] font-bold text-slate-500">Точность</div>
              </div>
            </div>

            <div className="flex items-center justify-center gap-4 text-[11px] font-bold text-slate-500">
              <span className="inline-flex items-center gap-1">
                <span className="w-3 h-3 rounded bg-emerald-500" /> Быстро
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-3 h-3 rounded bg-amber-400" /> Средне
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-3 h-3 rounded bg-rose-500" /> Медленно
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  sound.tap();
                  resetBoard(mode, true);
                }}
                className="btn-tactile h-12 px-7 rounded-2xl bg-cyan-600 hover:bg-cyan-700 text-white font-display font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Ещё раз
              </button>
              <button
                type="button"
                onClick={onExit}
                className="btn-tactile h-12 px-6 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] font-display font-bold cursor-pointer"
              >
                К играм
              </button>
            </div>
          </motion.div>
        )}
      </main>
    </div>
  );
}
