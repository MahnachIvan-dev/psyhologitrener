import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { RotateCw, Sparkles, Trophy } from 'lucide-react';
import { shuffleArray } from '../../../utils/textAnalysis';
import { sound } from '../../../utils/sound';
import { useAppStore } from '../../../store/useAppStore';
import { ExerciseHeader } from '../../common/ExerciseHeader';
import {
  ExerciseResultModal,
  type ExerciseSummaryData,
} from '../../common/ExerciseResultModal';
import type { EmbeddedResult } from '../text/WordOrderTrainer';

interface LevelConfig {
  grid: number;
  tiles: number;
  showMs: number;
}

function getLevelConfig(level: number, age: string): LevelConfig {
  if (age === '6-8') {
    // Gentle step-by-step progression after kindergarten: stay on 3×3 for levels 1..4!
    if (level === 1) return { grid: 3, tiles: 2, showMs: 2600 };
    if (level === 2) return { grid: 3, tiles: 2, showMs: 2400 };
    if (level === 3) return { grid: 3, tiles: 3, showMs: 2600 };
    if (level === 4) return { grid: 3, tiles: 4, showMs: 2700 };
    if (level <= 6) return { grid: 4, tiles: level - 1, showMs: 2700 };
    if (level <= 8) return { grid: 4, tiles: Math.min(6, level - 1), showMs: 2800 };
    return { grid: 5, tiles: Math.min(9, level - 2), showMs: 3000 };
  }
  const slowBonus = age === '9-11' ? 300 : 0;
  if (level <= 2) return { grid: 3, tiles: level + 1, showMs: 1600 + slowBonus };
  if (level === 3) return { grid: 3, tiles: 4, showMs: 1700 + slowBonus };
  if (level <= 6) return { grid: 4, tiles: level + 1, showMs: 1850 + slowBonus };
  if (level <= 9) return { grid: 5, tiles: level + 1, showMs: 2100 + slowBonus };
  return { grid: 6, tiles: Math.min(16, level + 2), showMs: 2300 + slowBonus };
}

/** Rotates cell index (r, c) clockwise 90° inside an N×N grid */
function rotateIndexCW(idx: number, n: number): number {
  const r = Math.floor(idx / n);
  const c = idx % n;
  const nr = c;
  const nc = n - 1 - r;
  return nr * n + nc;
}

interface PatternMatrixGameProps {
  onExit: () => void;
  targetLevels?: number;
  onEmbeddedFinish?: (res: EmbeddedResult) => void;
  embeddedLabel?: string;
}

export function PatternMatrixGame({
  onExit,
  targetLevels = 8,
  onEmbeddedFinish,
  embeddedLabel,
}: PatternMatrixGameProps) {
  const ageGroup = useAppStore((s) => s.ageGroup);
  const bestLevel = useAppStore((s) => s.bestRecords.patternMatrixLevel);
  const updateBestRecord = useAppStore((s) => s.updateBestRecord);
  const recordSession = useAppStore((s) => s.recordSession);

  const [rotateTwist, setRotateTwist] = useState(false);
  const [level, setLevel] = useState(1);
  const [hearts, setHearts] = useState(ageGroup === '6-8' ? 4 : 3);
  const [phase, setPhase] = useState<'idle' | 'show' | 'rotating' | 'input' | 'roundWin' | 'roundFail'>('idle');
  const [pattern, setPattern] = useState<Set<number>>(new Set());
  const [expected, setExpected] = useState<Set<number>>(new Set());
  const [pickedRight, setPickedRight] = useState<Set<number>>(new Set());
  const [pickedWrong, setPickedWrong] = useState<Set<number>>(new Set());
  const [boardAngle, setBoardAngle] = useState(0);

  const [totalClicks, setTotalClicks] = useState(0);
  const [rightClicks, setRightClicks] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [summary, setSummary] = useState<ExerciseSummaryData | null>(null);
  const startRef = useRef(Date.now());
  const timerRef = useRef<number | null>(null);

  const cfg = getLevelConfig(level, ageGroup);

  const clearTimers = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  };

  useEffect(() => () => clearTimers(), []);

  const launchLevel = (lvl: number) => {
    clearTimers();
    const c = getLevelConfig(lvl, ageGroup);
    const total = c.grid * c.grid;
    const indices = Array.from({ length: total }, (_, i) => i);
    const chosen = shuffleArray(indices).slice(0, c.tiles);
    const rawSet = new Set(chosen);
    const expSet = rotateTwist
      ? new Set(chosen.map((idx) => rotateIndexCW(idx, c.grid)))
      : rawSet;

    setBoardAngle(0);
    setPattern(rawSet);
    setExpected(expSet);
    setPickedRight(new Set());
    setPickedWrong(new Set());
    setPhase('show');
    sound.padNote(Math.min(8, lvl), 0.25);

    timerRef.current = window.setTimeout(() => {
      if (rotateTwist) {
        setPhase('rotating');
        setBoardAngle(90);
        sound.flip();
        timerRef.current = window.setTimeout(() => {
          // Reset visual angle seamlessly and compare against logically rotated expected coordinates
          setBoardAngle(0);
          setPhase('input');
        }, 680);
      } else {
        setPhase('input');
      }
    }, c.showMs);
  };

  const finishGame = (finalLevel: number, passedAll: boolean) => {
    clearTimers();
    const accuracy =
      totalClicks > 0 ? Math.min(100, Math.round((rightClicks / totalClicks) * 100)) : 80;
    const stars: 1 | 2 | 3 = passedAll || finalLevel >= 6 ? 3 : finalLevel >= 3 ? 2 : 1;
    const durationSec = Math.max(5, Math.round((Date.now() - startRef.current) / 1000));
    const xpEarned = Math.round(
      25 + finalLevel * 14 + (rotateTwist ? 30 : 0) + (passedAll ? 25 : 0)
    );
    const detail = `Ур. ${finalLevel}`;

    updateBestRecord({ patternMatrixLevel: finalLevel });

    if (onEmbeddedFinish) {
      onEmbeddedFinish({ accuracy, xpEarned, stars, durationSec, bestStreak, scoreDetail: detail });
      return;
    }

    recordSession({
      exerciseId: 'pattern-matrix',
      exerciseTitle: 'Матрица памяти',
      skill: 'visual',
      accuracy,
      xpEarned,
      stars,
      durationSec,
      bestStreak,
      scoreDetail: detail,
    });

    setSummary({
      title: passedAll ? 'Матрица покорена!' : `Достигнут ${finalLevel} уровень!`,
      subtitle: `Матрица памяти${rotateTwist ? ' · режим Поворот 90°' : ''}`,
      accuracy,
      xpEarned,
      stars,
      durationSec,
      bestStreak,
      detailLabel: 'Уровень',
      detailValue: detail,
    });
  };

  const handleCellTap = (idx: number) => {
    if (phase !== 'input') return;
    if (pickedRight.has(idx) || pickedWrong.has(idx)) return;

    setTotalClicks((t) => t + 1);

    if (expected.has(idx)) {
      const nextRight = new Set(pickedRight);
      nextRight.add(idx);
      setPickedRight(nextRight);
      setRightClicks((r) => r + 1);
      const ns = streak + 1;
      setStreak(ns);
      setBestStreak((b) => Math.max(b, ns));
      sound.padNote(nextRight.size % 9, 0.16);

      if (nextRight.size === expected.size) {
        setPhase('roundWin');
        updateBestRecord({ patternMatrixLevel: level });
        sound.match();
        timerRef.current = window.setTimeout(() => {
          if (onEmbeddedFinish && level >= targetLevels) {
            finishGame(level, true);
          } else {
            const nextLvl = level + 1;
            setLevel(nextLvl);
            launchLevel(nextLvl);
          }
        }, 720);
      }
    } else {
      const nextWrong = new Set(pickedWrong);
      nextWrong.add(idx);
      setPickedWrong(nextWrong);
      setStreak(0);
      sound.wrong();

      const nextHearts = hearts - 1;
      setHearts(nextHearts);

      if (nextHearts <= 0) {
        setPhase('roundFail');
        timerRef.current = window.setTimeout(() => {
          finishGame(Math.max(1, level - 1), false);
        }, 950);
      } else if (nextWrong.size >= 2) {
        // Brief show of solution then replay same level
        setPhase('roundFail');
        timerRef.current = window.setTimeout(() => {
          launchLevel(level);
        }, 1000);
      }
    }
  };

  if (summary) {
    return (
      <ExerciseResultModal
        summary={summary}
        onRetry={() => {
          setSummary(null);
          setLevel(1);
          setHearts(3);
          setTotalClicks(0);
          setRightClicks(0);
          setStreak(0);
          setBestStreak(0);
          startRef.current = Date.now();
          launchLevel(1);
        }}
        onHome={onExit}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-vania-grid pb-16">
      <ExerciseHeader
        title={embeddedLabel ?? 'Матрица памяти'}
        subtitle={`Сетка ${cfg.grid}×${cfg.grid} · ${cfg.tiles} клеток`}
        progress={Math.min(100, (level / targetLevels) * 100)}
        stepLabel={`Уровень ${level}`}
        streak={streak}
        hearts={hearts}
        accentColor="bg-blue-600"
        extraRight={
          bestLevel > 0 ? (
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-mono-num font-bold">
              <Trophy className="w-3.5 h-3.5" />
              {bestLevel}
            </span>
          ) : null
        }
        onExit={onExit}
      />

      <main className="flex-1 max-w-xl w-full mx-auto px-4 py-6 sm:py-10 flex flex-col items-center justify-center gap-6">
        {/* Twist toggle */}
        <div className="w-full flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-extrabold uppercase tracking-wider px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/30">
            {phase === 'idle'
              ? 'Готов к запуску?'
              : phase === 'show'
                ? '👀 Запоминай узор!'
                : phase === 'rotating'
                  ? '🔄 Поворот на 90°…'
                  : phase === 'input'
                    ? `Открой ${expected.size - pickedRight.size} клеток`
                    : phase === 'roundWin'
                      ? '✨ Идеально!'
                      : 'Проверь пропущенные клетки'}
          </span>

          <button
            type="button"
            disabled={phase === 'show' || phase === 'rotating'}
            onClick={() => {
              sound.tap();
              setRotateTwist((v) => !v);
            }}
            className={`px-3 py-1 rounded-full text-xs font-bold border inline-flex items-center gap-1.5 transition cursor-pointer ${
              rotateTwist
                ? 'bg-indigo-600 border-indigo-700 text-white'
                : 'bg-[var(--surface-card)] border-[var(--border-subtle)] text-slate-600 dark:text-slate-300'
            }`}
            title="После показа сетка повернётся на 90° по часовой стрелке!"
          >
            <RotateCw className="w-3.5 h-3.5" />
            Поворот 90°: {rotateTwist ? 'ВКЛ' : 'ВЫКЛ'}
          </button>
        </div>

        {/* Interactive Matrix */}
        <motion.div
          animate={{ rotate: boardAngle }}
          transition={{ duration: 0.56, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-[400px] aspect-square rounded-3xl bg-[#090c12] p-3.5 sm:p-4 border border-white/10 shadow-2xl grid gap-2 sm:gap-2.5"
          style={{
            gridTemplateColumns: `repeat(${cfg.grid}, minmax(0, 1fr))`,
          }}
        >
          {Array.from({ length: cfg.grid * cfg.grid }).map((_, idx) => {
            const isShown = phase === 'show' && pattern.has(idx);
            const isRight = pickedRight.has(idx);
            const isWrong = pickedWrong.has(idx);
            const isMissed = phase === 'roundFail' && expected.has(idx) && !isRight;

            return (
              <motion.button
                key={`${cfg.grid}-${idx}`}
                type="button"
                whileTap={phase === 'input' ? { scale: 0.9 } : undefined}
                onClick={() => handleCellTap(idx)}
                className={`rounded-xl sm:rounded-2xl transition-all duration-200 cursor-pointer border ${
                  isShown
                    ? 'bg-white border-white shadow-[0_0_24px_rgba(255,255,255,0.65)] scale-[0.98]'
                    : isRight
                      ? 'bg-emerald-400 border-emerald-300 shadow-[0_0_18px_rgba(52,211,153,0.5)]'
                      : isWrong
                        ? 'bg-rose-500 border-rose-400 animate-vania-shake'
                        : isMissed
                          ? 'bg-amber-400/75 border-amber-300'
                          : 'bg-white/8 hover:bg-white/15 border-white/8'
                }`}
                aria-label={`Клетка ${idx + 1}`}
              />
            );
          })}
        </motion.div>

        {phase === 'idle' ? (
          <button
            type="button"
            onClick={() => {
              startRef.current = Date.now();
              launchLevel(1);
            }}
            className="btn-tactile btn-tactile-primary h-13 px-9 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-display font-bold text-base inline-flex items-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-5 h-5" />
            Начать с 1 уровня
          </button>
        ) : (
          level >= 2 && (
            <button
              type="button"
              onClick={() => finishGame(level - 1, false)}
              className="text-xs font-bold text-slate-500 hover:text-blue-600 cursor-pointer"
            >
              Завершить и сохранить результат ({level - 1} ур.)
            </button>
          )
        )}
      </main>
    </div>
  );
}
