import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Play, Trophy, Volume2 } from 'lucide-react';
import { sound } from '../../../utils/sound';
import { useAppStore } from '../../../store/useAppStore';
import { ExerciseHeader } from '../../common/ExerciseHeader';
import {
  ExerciseResultModal,
  type ExerciseSummaryData,
} from '../../common/ExerciseResultModal';
import type { EmbeddedResult } from '../text/WordOrderTrainer';

const PAD_COLORS = [
  { base: 'from-blue-600 to-blue-700', lit: 'bg-blue-400 shadow-[0_0_38px_rgba(96,165,250,0.95)]' },
  { base: 'from-emerald-600 to-emerald-700', lit: 'bg-emerald-400 shadow-[0_0_38px_rgba(52,211,153,0.95)]' },
  { base: 'from-amber-500 to-orange-600', lit: 'bg-amber-300 shadow-[0_0_38px_rgba(252,211,77,0.95)]' },
  { base: 'from-rose-600 to-rose-700', lit: 'bg-rose-400 shadow-[0_0_38px_rgba(251,113,133,0.95)]' },
  { base: 'from-indigo-600 to-violet-700', lit: 'bg-indigo-400 shadow-[0_0_38px_rgba(129,140,248,0.95)]' },
  { base: 'from-cyan-600 to-teal-700', lit: 'bg-cyan-300 shadow-[0_0_38px_rgba(103,232,249,0.95)]' },
  { base: 'from-fuchsia-600 to-pink-700', lit: 'bg-fuchsia-400 shadow-[0_0_38px_rgba(232,121,249,0.95)]' },
  { base: 'from-lime-600 to-green-700', lit: 'bg-lime-300 shadow-[0_0_38px_rgba(190,242,100,0.95)]' },
  { base: 'from-sky-500 to-blue-600', lit: 'bg-sky-300 shadow-[0_0_38px_rgba(125,211,252,0.95)]' },
];

interface SimonChainGameProps {
  onExit: () => void;
  onEmbeddedFinish?: (res: EmbeddedResult) => void;
  embeddedLabel?: string;
}

export function SimonChainGame({
  onExit,
  onEmbeddedFinish,
  embeddedLabel,
}: SimonChainGameProps) {
  const ageGroup = useAppStore((s) => s.ageGroup);
  const bestChain = useAppStore((s) => s.bestRecords.simonChain);
  const updateBestRecord = useAppStore((s) => s.updateBestRecord);
  const recordSession = useAppStore((s) => s.recordSession);

  const [padCount, setPadCount] = useState<4 | 6 | 9>(4);
  const [sequence, setSequence] = useState<number[]>([]);
  const [userStep, setUserStep] = useState(0);
  const [litPad, setLitPad] = useState<number | null>(null);
  const [phase, setPhase] = useState<'idle' | 'playing' | 'input' | 'fail'>('idle');
  const [summary, setSummary] = useState<ExerciseSummaryData | null>(null);
  const startRef = useRef(Date.now());
  const timeoutsRef = useRef<number[]>([]);

  const clearAll = () => {
    timeoutsRef.current.forEach((id) => window.clearTimeout(id));
    timeoutsRef.current = [];
  };

  useEffect(() => () => clearAll(), []);

  const playSequence = (seq: number[]) => {
    clearAll();
    setPhase('playing');
    setUserStep(0);
    setLitPad(null);

    const baseStep = ageGroup === '6-8' ? 820 : ageGroup === '9-11' ? 680 : 600;
    const minStep = ageGroup === '6-8' ? 540 : 380;
    const stepMs = Math.max(minStep, baseStep - seq.length * 16);
    const holdMs = Math.round(stepMs * 0.64);

    seq.forEach((pad, idx) => {
      const tOn = window.setTimeout(() => {
        setLitPad(pad);
        sound.padNote(pad, holdMs / 1000);
      }, 450 + idx * stepMs);

      const tOff = window.setTimeout(() => {
        setLitPad(null);
      }, 450 + idx * stepMs + holdMs);

      timeoutsRef.current.push(tOn, tOff);
    });

    const tDone = window.setTimeout(() => {
      setPhase('input');
    }, 500 + seq.length * stepMs);
    timeoutsRef.current.push(tDone);
  };

  const startGame = () => {
    startRef.current = Date.now();
    const first = Math.floor(Math.random() * padCount);
    // Gentle 1-note start for ages 6–8 so children gradually build confidence!
    const initial =
      ageGroup === '6-8' ? [first] : [first, Math.floor(Math.random() * padCount)];
    setSequence(initial);
    playSequence(initial);
  };

  const finishGame = (completedLen: number) => {
    clearAll();
    const score = Math.max(0, completedLen);
    const accuracy = Math.min(100, Math.max(30, Math.round((score / 7) * 100)));
    const stars: 1 | 2 | 3 = score >= 7 ? 3 : score >= 4 ? 2 : 1;
    const durationSec = Math.max(4, Math.round((Date.now() - startRef.current) / 1000));
    const xpEarned = Math.round(25 + score * 12 + (padCount === 9 ? 25 : padCount === 6 ? 12 : 0));
    const detail = `${score} шагов`;

    updateBestRecord({ simonChain: score });

    if (onEmbeddedFinish) {
      onEmbeddedFinish({
        accuracy,
        xpEarned,
        stars,
        durationSec,
        bestStreak: score,
        scoreDetail: detail,
      });
      return;
    }

    recordSession({
      exerciseId: 'simon-chain',
      exerciseTitle: 'Цепочка импульсов',
      skill: 'rhythm',
      accuracy,
      xpEarned,
      stars,
      durationSec,
      bestStreak: score,
      scoreDetail: detail,
    });

    setSummary({
      title: `Цепочка из ${score} сигналов!`,
      subtitle: `Цепочка импульсов · ${padCount} секторов`,
      accuracy,
      xpEarned,
      stars,
      durationSec,
      bestStreak: score,
      detailLabel: 'Длина цепи',
      detailValue: detail,
    });
  };

  const handlePadTap = (pad: number) => {
    if (phase !== 'input') return;
    setLitPad(pad);
    const t = window.setTimeout(() => setLitPad((cur) => (cur === pad ? null : cur)), 200);
    timeoutsRef.current.push(t);

    if (sequence[userStep] === pad) {
      sound.padNote(pad, 0.22);
      const nextStep = userStep + 1;
      if (nextStep === sequence.length) {
        updateBestRecord({ simonChain: sequence.length });
        if (onEmbeddedFinish && sequence.length >= 6) {
          finishGame(sequence.length);
          return;
        }
        const nextSeq = [...sequence, Math.floor(Math.random() * padCount)];
        setSequence(nextSeq);
        const tNext = window.setTimeout(() => playSequence(nextSeq), 480);
        timeoutsRef.current.push(tNext);
      } else {
        setUserStep(nextStep);
      }
    } else {
      sound.wrong();
      setPhase('fail');
      const tEnd = window.setTimeout(() => {
        finishGame(Math.max(0, sequence.length - 1));
      }, 780);
      timeoutsRef.current.push(tEnd);
    }
  };

  if (summary) {
    return (
      <ExerciseResultModal
        summary={summary}
        onRetry={() => {
          setSummary(null);
          startGame();
        }}
        onHome={onExit}
      />
    );
  }

  const gridClass =
    padCount === 4 ? 'grid-cols-2 max-w-[340px]' : 'grid-cols-3 max-w-[400px]';

  return (
    <div className="min-h-screen flex flex-col bg-vania-grid pb-16">
      <ExerciseHeader
        title={embeddedLabel ?? 'Цепочка импульсов'}
        subtitle="Слуховая и зрительная последовательность"
        progress={Math.min(100, (sequence.length / 8) * 100)}
        stepLabel={sequence.length ? `Длина: ${sequence.length}` : 'Старт'}
        streak={Math.max(0, sequence.length - 1)}
        accentColor="bg-indigo-600"
        onHint={
          phase === 'input' && sequence.length > 0
            ? () => {
                sound.hint();
                playSequence(sequence);
              }
            : undefined
        }
        hintLabel="Послушать повтор"
        hintDisabled={phase !== 'input'}
        extraRight={
          bestChain > 0 ? (
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-mono-num font-bold">
              <Trophy className="w-3.5 h-3.5" />
              {bestChain}
            </span>
          ) : null
        }
        onExit={onExit}
      />

      <main className="flex-1 max-w-xl w-full mx-auto px-4 py-6 sm:py-10 flex flex-col items-center justify-center gap-6">
        {/* Pad mode selector */}
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs font-bold">
          {([4, 6, 9] as const).map((cnt) => (
            <button
              key={cnt}
              type="button"
              disabled={phase === 'playing'}
              onClick={() => {
                clearAll();
                setPadCount(cnt);
                setPhase('idle');
                setSequence([]);
                sound.tap();
              }}
              className={`px-3.5 py-1.5 rounded-xl transition cursor-pointer ${
                padCount === cnt
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {cnt} секторов
            </button>
          ))}
        </div>

        {/* Turn indicator */}
        <div
          className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-display font-bold border transition-colors flex items-center gap-2 ${
            phase === 'playing'
              ? 'bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-200 border-indigo-200 dark:border-indigo-500/40'
              : phase === 'input'
                ? 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-200 border-emerald-200 dark:border-emerald-500/40'
                : phase === 'fail'
                  ? 'bg-rose-50 dark:bg-rose-500/20 text-rose-700 dark:text-rose-200 border-rose-300'
                  : 'bg-[var(--surface-card)] text-slate-600 dark:text-slate-300 border-[var(--border-subtle)]'
          }`}
        >
          <Volume2 className="w-4 h-4" />
          {phase === 'idle'
            ? 'Смотри и слушай мелодию!'
            : phase === 'playing'
              ? 'Запоминай сигналы…'
              : phase === 'input'
                ? `Повтори: ${userStep} / ${sequence.length}`
                : 'Ой! Ошибка в цепочке'}
        </div>

        {/* Glowing Pad Ring */}
        <div
          className={`w-full ${gridClass} grid gap-3 sm:gap-4 p-4 sm:p-5 rounded-3xl bg-[#080a10] border border-white/10 shadow-2xl ${
            phase === 'fail' ? 'animate-vania-shake' : ''
          }`}
        >
          {Array.from({ length: padCount }).map((_, idx) => {
            const palette = PAD_COLORS[idx % PAD_COLORS.length];
            const isLit = litPad === idx;
            return (
              <motion.button
                key={idx}
                type="button"
                whileTap={phase === 'input' ? { scale: 0.92 } : undefined}
                onClick={() => handlePadTap(idx)}
                className={`aspect-square rounded-2xl sm:rounded-3xl border transition-all duration-120 flex items-center justify-center cursor-pointer relative overflow-hidden ${
                  isLit
                    ? `${palette.lit} border-white scale-[1.03]`
                    : `bg-gradient-to-br ${palette.base} opacity-75 hover:opacity-95 border-white/15`
                }`}
                aria-label={`Сектор ${idx + 1}`}
              >
                {/* Signature subtle white triangle motif inside each pad */}
                <svg
                  viewBox="0 0 32 32"
                  className={`w-7 h-7 transition-transform duration-150 ${
                    isLit ? 'scale-125 text-white' : 'text-white/35'
                  }`}
                >
                  <polygon points="16,5 28,26 4,26" fill="currentColor" />
                </svg>
              </motion.button>
            );
          })}
        </div>

        {phase === 'idle' ? (
          <button
            type="button"
            onClick={startGame}
            className="btn-tactile h-13 px-9 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-display font-bold text-base inline-flex items-center gap-2 cursor-pointer"
          >
            <Play className="w-5 h-5 fill-current" />
            Запустить импульс
          </button>
        ) : (
          sequence.length >= 3 && (
            <button
              type="button"
              onClick={() => finishGame(sequence.length - 1)}
              className="text-xs font-bold text-slate-500 hover:text-indigo-600 cursor-pointer"
            >
              Завершить и сохранить ({sequence.length - 1} шагов)
            </button>
          )
        )}
      </main>
    </div>
  );
}
