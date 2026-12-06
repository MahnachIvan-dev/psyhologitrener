import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  Check,
  Delete,
  FlaskConical,
  Grid3X3,
  Hash,
  ListOrdered,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { VIVID_WORDS_BANK } from '../../../data/memoryDecks';
import { shuffleArray } from '../../../utils/textAnalysis';
import { sound } from '../../../utils/sound';
import { useAppStore } from '../../../store/useAppStore';
import type { ExactAgeGroup, MemoryGameId } from '../../../types';
import { ExerciseHeader } from '../../common/ExerciseHeader';
import type { EmbeddedResult } from '../text/WordOrderTrainer';

interface MemoryCapacityTestProps {
  onExit: () => void;
  onLaunchGame?: (id: MemoryGameId) => void;
  onEmbeddedFinish?: (res: EmbeddedResult) => void;
  embeddedLabel?: string;
}

const AGE_NORMS: Record<
  ExactAgeGroup,
  { label: string; visual: number; words: number; wordTotal: number; digits: number }
> = {
  '6-8': { label: '6–8 лет', visual: 3, words: 4, wordTotal: 6, digits: 4 },
  '9-11': { label: '9–11 лет', visual: 5, words: 7, wordTotal: 10, digits: 6 },
  '12-15': { label: '12–15 лет', visual: 6, words: 8, wordTotal: 12, digits: 7 },
};

type Stage = 'intro' | 'visual' | 'verbal' | 'numeric' | 'report';

export function MemoryCapacityTest({
  onExit,
  onLaunchGame,
  onEmbeddedFinish,
  embeddedLabel,
}: MemoryCapacityTestProps) {
  const storeAge = useAppStore((s) => s.ageGroup);
  const recordCapacityTest = useAppStore((s) => s.recordCapacityTest);
  const recordSession = useAppStore((s) => s.recordSession);

  const [testAge, setTestAge] = useState<ExactAgeGroup>(
    storeAge === 'all' ? '9-11' : storeAge
  );
  const norm = AGE_NORMS[testAge];

  const [stage, setStage] = useState<Stage>('intro');
  const startRef = useRef(Date.now());
  const timerRef = useRef<number | null>(null);

  // Stage 1: Visual grid span (3×3 gentle start for 6–8, scaling up smoothly to 4×4 → 5×5!)
  const [visSpan, setVisSpan] = useState(testAge === '6-8' ? 2 : 3);
  const [visLives, setVisLives] = useState(testAge === '6-8' ? 3 : 2);
  const [visBest, setVisBest] = useState(0);
  const [visPhase, setVisPhase] = useState<'show' | 'recall'>('show');
  const [visTarget, setVisTarget] = useState<number[]>([]);
  const [visPicked, setVisPicked] = useState<number[]>([]);
  const [visWrong, setVisWrong] = useState<number | null>(null);
  const gridForSpan = (sp: number, age: ExactAgeGroup) => {
    if (age === '6-8' && sp <= 4) return 3;
    if (sp >= 7) return 5;
    return 4;
  };
  const visGrid = gridForSpan(visSpan, testAge);

  // Stage 2: Verbal Luria word list (in a crisp numbered VERTICAL COLUMN!)
  const [verbPhase, setVerbPhase] = useState<'show' | 'recall'>('show');
  const [verbTargets, setVerbTargets] = useState<string[]>([]);
  const [verbPool, setVerbPool] = useState<string[]>([]);
  const [verbPicked, setVerbPicked] = useState<Set<string>>(new Set());
  const [verbScore, setVerbScore] = useState(0);

  // Stage 3: Numeric Miller 7±2 digit span
  const [numSpan, setNumSpan] = useState(3);
  const [numLives, setNumLives] = useState(2);
  const [numBest, setNumBest] = useState(0);
  const [numPhase, setNumPhase] = useState<'show' | 'recall'>('show');
  const [numTarget, setNumTarget] = useState('');
  const [numTyped, setNumTyped] = useState('');

  const [overallScore, setOverallScore] = useState(0);

  const clearTimer = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  };
  useEffect(() => () => clearTimer(), []);

  // --- STAGE 1: VISUAL ---
  const startVisualRound = (span: number) => {
    clearTimer();
    const g = gridForSpan(span, testAge);
    const all = shuffleArray(Array.from({ length: g * g }, (_, i) => i));
    setVisTarget(all.slice(0, span));
    setVisPicked([]);
    setVisWrong(null);
    setVisSpan(span);
    setVisPhase('show');
    sound.tap();
    const extraMs = testAge === '6-8' ? 800 : 0;
    timerRef.current = window.setTimeout(() => {
      setVisPhase('recall');
    }, Math.min(4000, 1400 + span * 280 + extraMs));
  };

  const handleVisualTap = (idx: number) => {
    if (visPhase !== 'recall') return;
    if (visPicked.includes(idx)) return;

    if (visTarget.includes(idx)) {
      const next = [...visPicked, idx];
      setVisPicked(next);
      sound.padNote(next.length % 9, 0.14);
      if (next.length === visTarget.length) {
        const nb = Math.max(visBest, visSpan);
        setVisBest(nb);
        sound.match();
        if (visSpan >= 9) {
          timerRef.current = window.setTimeout(() => startVerbalStage(), 550);
        } else {
          timerRef.current = window.setTimeout(() => startVisualRound(visSpan + 1), 520);
        }
      }
    } else {
      sound.wrong();
      setVisWrong(idx);
      const nextLives = visLives - 1;
      setVisLives(nextLives);
      timerRef.current = window.setTimeout(() => {
        if (nextLives <= 0) {
          startVerbalStage();
        } else {
          startVisualRound(visSpan);
        }
      }, 650);
    }
  };

  // --- STAGE 2: VERBAL (VERTICAL COLUMN) ---
  const startVerbalStage = () => {
    clearTimer();
    const total = AGE_NORMS[testAge].wordTotal;
    const shuffled = shuffleArray(VIVID_WORDS_BANK);
    const targets = shuffled.slice(0, total);
    const decoys = shuffled.slice(total, total + total);
    setVerbTargets(targets);
    setVerbPool(shuffleArray([...targets, ...decoys]));
    setVerbPicked(new Set());
    setVerbPhase('show');
    setStage('verbal');
    const sec = testAge === '6-8' ? 22 : testAge === '9-11' ? 19 : 20;
    timerRef.current = window.setTimeout(() => {
      sound.tap();
      setVerbPhase('recall');
    }, sec * 1000);
  };

  const submitVerbalStage = () => {
    const tSet = new Set(verbTargets);
    let hits = 0;
    let falseAlarms = 0;
    verbPicked.forEach((w) => {
      if (tSet.has(w)) hits++;
      else falseAlarms++;
    });
    const net = Math.max(0, Math.min(verbTargets.length, hits - Math.floor(falseAlarms * 0.5)));
    setVerbScore(net);
    sound.match();
    setStage('numeric');
    setNumLives(testAge === '6-8' ? 3 : 2);
    setNumBest(0);
    startNumericRound(testAge === '6-8' ? 2 : 3);
  };

  // --- STAGE 3: NUMERIC ---
  const startNumericRound = (span: number) => {
    clearTimer();
    let str = '';
    for (let i = 0; i < span; i++) str += String(Math.floor(Math.random() * 10));
    setNumTarget(str);
    setNumTyped('');
    setNumSpan(span);
    setNumPhase('show');
    sound.tap();
    timerRef.current = window.setTimeout(() => {
      setNumPhase('recall');
    }, Math.min(6000, 1400 + span * 460));
  };

  const finalizeTest = (finalNumBest: number) => {
    clearTimer();
    const vRatio = Math.min(1.25, visBest / norm.visual);
    const wRatio = Math.min(1.25, verbScore / norm.words);
    const dRatio = Math.min(1.25, finalNumBest / norm.digits);
    const score = Math.max(
      18,
      Math.min(100, Math.round(((vRatio + wRatio + dRatio) / 3) * 80))
    );
    setOverallScore(score);
    setStage('report');
    sound.victory();

    const durationSec = Math.max(15, Math.round((Date.now() - startRef.current) / 1000));
    const stars: 1 | 2 | 3 = score >= 82 ? 3 : score >= 62 ? 2 : 1;
    const xpEarned = Math.round(65 + score * 0.6);

    const millerIndex = Number(
      ((visBest + verbScore + finalNumBest) / 3).toFixed(1)
    );
    const levelLabel =
      score >= 90
        ? 'Выдающийся'
        : score >= 76
          ? 'Выше нормы'
          : score >= 58
            ? 'Возрастная норма'
            : 'Базовый старт';

    recordCapacityTest({
      ageGroup: testAge,
      visualSpan: visBest,
      wordSpan: verbScore,
      wordTotal: norm.wordTotal,
      digitSpan: finalNumBest,
      millerIndex,
      totalScore: score,
      levelLabel,
    });

    if (onEmbeddedFinish) {
      onEmbeddedFinish({
        accuracy: score,
        xpEarned,
        stars,
        durationSec,
        bestStreak: finalNumBest,
        scoreDetail: `${score}/100`,
      });
      return;
    }

    recordSession({
      exerciseId: 'memory-test',
      exerciseTitle: `Тест объёма памяти (${norm.label})`,
      skill: 'recall',
      accuracy: score,
      xpEarned,
      stars,
      durationSec,
      bestStreak: Math.max(visBest, finalNumBest),
      scoreDetail: `${score}/100`,
    });
  };

  const checkNumeric = () => {
    if (numTyped === numTarget) {
      const nb = Math.max(numBest, numSpan);
      setNumBest(nb);
      sound.match();
      if (numSpan >= 10) {
        finalizeTest(nb);
      } else {
        startNumericRound(numSpan + 1);
      }
    } else {
      sound.wrong();
      const nextLives = numLives - 1;
      setNumLives(nextLives);
      if (nextLives <= 0) {
        finalizeTest(numBest);
      } else {
        startNumericRound(numSpan);
      }
    }
  };

  // Keyboard support for numeric stage
  useEffect(() => {
    if (stage !== 'numeric' || numPhase !== 'recall') return;
    const onKey = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key) && numTyped.length < numTarget.length) {
        sound.tap();
        setNumTyped((s) => s + e.key);
      } else if (e.key === 'Backspace') {
        sound.popBack();
        setNumTyped((s) => s.slice(0, -1));
      } else if (e.key === 'Enter' && numTyped.length === numTarget.length) {
        checkNumeric();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, numPhase, numTyped, numTarget]);

  const beginFullTest = () => {
    startRef.current = Date.now();
    const lives = testAge === '6-8' ? 3 : 2;
    setVisBest(0);
    setVisLives(lives);
    setVerbScore(0);
    setNumBest(0);
    setNumLives(lives);
    setStage('visual');
    startVisualRound(testAge === '6-8' ? 2 : 3);
  };

  const chartData = useMemo(
    () => [
      {
        name: 'Зрительная',
        Результат: visBest,
        Норма: norm.visual,
      },
      {
        name: 'Слова',
        Результат: verbScore,
        Норма: norm.words,
      },
      {
        name: 'Числа',
        Результат: numBest,
        Норма: norm.digits,
      },
    ],
    [visBest, verbScore, numBest, norm]
  );

  const verdict = useMemo(() => {
    if (overallScore >= 90)
      return {
        title: 'Выдающийся объём памяти!',
        badge: 'Топ-уровень',
        color: 'text-emerald-600 dark:text-emerald-400',
      };
    if (overallScore >= 76)
      return {
        title: 'Выше возрастной нормы!',
        badge: 'Сильный результат',
        color: 'text-blue-600 dark:text-blue-400',
      };
    if (overallScore >= 58)
      return {
        title: 'Хорошая возрастная норма',
        badge: 'Норма',
        color: 'text-indigo-600 dark:text-indigo-400',
      };
    return {
      title: 'Отличная точка для роста!',
      badge: 'Базовый старт',
      color: 'text-amber-600 dark:text-amber-400',
    };
  }, [overallScore]);

  const recommendations = useMemo(() => {
    const items: Array<{ id: MemoryGameId; label: string; reason: string; ratio: number }> = [
      {
        id: 'battleship-memory',
        label: 'Морской бой: память',
        reason: 'усилит зрительно-пространственную память',
        ratio: visBest / norm.visual,
      },
      {
        id: 'sequence-span',
        label: 'Слова столбиком и числа',
        reason: 'расширит объём словесной и числовой памяти',
        ratio: Math.min(verbScore / norm.words, numBest / norm.digits),
      },
      {
        id: 'schulte-table',
        label: 'Таблицы Шульте PRO',
        reason: 'ускорит концентрацию и периферическое зрение',
        ratio: 0.95,
      },
    ];
    return items.sort((a, b) => a.ratio - b.ratio);
  }, [visBest, verbScore, numBest, norm]);

  const stageProgress =
    stage === 'intro'
      ? 0
      : stage === 'visual'
        ? 22
        : stage === 'verbal'
          ? 56
          : stage === 'numeric'
            ? 84
            : 100;

  return (
    <div className="min-h-screen flex flex-col bg-vania-grid pb-16">
      <ExerciseHeader
        title={embeddedLabel ?? 'Тест объёма памяти'}
        subtitle={`Диагностика · норма ${norm.label}`}
        progress={stageProgress}
        stepLabel={
          stage === 'intro'
            ? '3 этапа'
            : stage === 'visual'
              ? 'Этап 1 / 3'
              : stage === 'verbal'
                ? 'Этап 2 / 3'
                : stage === 'numeric'
                  ? 'Этап 3 / 3'
                  : 'Отчёт'
        }
        hearts={stage === 'visual' ? visLives : stage === 'numeric' ? numLives : undefined}
        maxHearts={2}
        accentColor="bg-indigo-600"
        onExit={onExit}
      />

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-7 flex flex-col justify-center">
        {/* INTRO */}
        {stage === 'intro' && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-9 shadow-xl text-center space-y-6"
          >
            <div className="w-16 h-16 rounded-2xl bg-indigo-600 text-white mx-auto flex items-center justify-center shadow-lg">
              <FlaskConical className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <h1 className="font-display font-black text-2xl sm:text-3xl">
                Измерь объём своей памяти
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
                Быстрая научная диагностика за 3 минуты на основе закона Миллера (7±2) и
                методики Лурия. В конце — отчёт, график и сравнение с нормой твоего возраста.
              </p>
            </div>

            {/* Age selector for exact norm calibration */}
            <div className="space-y-2">
              <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                Выбери свой возраст для точных норм:
              </div>
              <div className="flex justify-center gap-2">
                {(['6-8', '9-11', '12-15'] as ExactAgeGroup[]).map((ag) => (
                  <button
                    key={ag}
                    type="button"
                    onClick={() => {
                      sound.tap();
                      setTestAge(ag);
                    }}
                    className={`px-4 py-2 rounded-xl font-display font-bold text-sm border-2 transition cursor-pointer ${
                      testAge === ag
                        ? 'bg-indigo-600 border-indigo-700 text-white'
                        : 'bg-[var(--surface-subtle)] border-[var(--border-subtle)] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {ag} лет
                  </button>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-2.5 text-left">
              <div className="rounded-2xl bg-[var(--surface-subtle)] p-3.5">
                <Grid3X3 className="w-5 h-5 text-blue-500 mb-1.5" />
                <div className="font-display font-bold text-sm">1. Зрительная</div>
                <p className="text-xs text-slate-500">Запоминание клеток в сетке</p>
              </div>
              <div className="rounded-2xl bg-[var(--surface-subtle)] p-3.5">
                <ListOrdered className="w-5 h-5 text-emerald-500 mb-1.5" />
                <div className="font-display font-bold text-sm">2. Слова (Лурия)</div>
                <p className="text-xs text-slate-500">{norm.wordTotal} слов в столбик</p>
              </div>
              <div className="rounded-2xl bg-[var(--surface-subtle)] p-3.5">
                <Hash className="w-5 h-5 text-indigo-500 mb-1.5" />
                <div className="font-display font-bold text-sm">3. Числа (7±2)</div>
                <p className="text-xs text-slate-500">Макс. длина ряда цифр</p>
              </div>
            </div>

            <button
              type="button"
              onClick={beginFullTest}
              className="btn-tactile h-13 px-9 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-display font-bold text-base inline-flex items-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-5 h-5" />
              Начать тест
            </button>
          </motion.div>
        )}

        {/* STAGE 1: VISUAL SPAN */}
        {stage === 'visual' && (
          <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-8 shadow-xl text-center space-y-5">
            <div className="space-y-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                Этап 1 из 3 · Зрительная память
              </span>
              <h2 className="font-display font-extrabold text-xl">
                {visPhase === 'show'
                  ? `Запомни ${visSpan} синих клеток`
                  : `Повтори ${visSpan} клеток (${visPicked.length}/${visSpan})`}
              </h2>
            </div>

            <div
              className="grid gap-2 max-w-[330px] mx-auto"
              style={{ gridTemplateColumns: `repeat(${visGrid}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: visGrid * visGrid }).map((_, idx) => {
                const isLit = visPhase === 'show' && visTarget.includes(idx);
                const isFound = visPicked.includes(idx);
                const isErr = visWrong === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={visPhase === 'show'}
                    onClick={() => handleVisualTap(idx)}
                    className={`aspect-square rounded-2xl border-2 transition-all cursor-pointer ${
                      isErr
                        ? 'bg-rose-500 border-rose-600 animate-shake'
                        : isLit || isFound
                          ? 'bg-blue-600 border-blue-400 shadow-lg scale-[0.97]'
                          : 'bg-[var(--surface-subtle)] border-[var(--border-subtle)] hover:border-blue-400'
                    }`}
                  />
                );
              })}
            </div>
            <p className="text-xs font-bold text-slate-400">
              Рекорд на этапе: {visBest} кл. · Попыток осталось: {visLives}
            </p>
          </div>
        )}

        {/* STAGE 2: VERBAL LURIA (NUMBERED VERTICAL COLUMN!) */}
        {stage === 'verbal' && (
          <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-8 shadow-xl text-center space-y-5">
            <div className="space-y-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Этап 2 из 3 · Словесная память (Лурия)
              </span>
              <h2 className="font-display font-extrabold text-xl">
                {verbPhase === 'show'
                  ? `Запомни как можно больше из ${verbTargets.length} слов`
                  : `Отметь все слова, которые были в списке (${verbPicked.size} выбрано)`}
              </h2>
            </div>

            {verbPhase === 'show' ? (
              <div className="space-y-4">
                <div className="max-w-xs mx-auto h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <motion.div
                    className="h-full bg-emerald-500 rounded-full"
                    initial={{ width: '100%' }}
                    animate={{ width: '0%' }}
                    transition={{
                      duration: testAge === '6-8' ? 18 : testAge === '9-11' ? 19 : 20,
                      ease: 'linear',
                    }}
                  />
                </div>
                <div className="max-w-xs mx-auto flex flex-col gap-1.5 text-left">
                  {verbTargets.map((w, i) => (
                    <div
                      key={w}
                      className="flex items-center gap-3 px-3.5 py-2 rounded-xl bg-[var(--surface-subtle)] border border-emerald-200/70 dark:border-emerald-500/25"
                    >
                      <span className="w-6 h-6 rounded-lg bg-emerald-600 text-white font-mono-num font-extrabold text-xs flex items-center justify-center shrink-0">
                        {i + 1}
                      </span>
                      <span className="font-display font-bold text-lg capitalize">{w}</span>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    clearTimer();
                    sound.tap();
                    setVerbPhase('recall');
                  }}
                  className="btn-tactile h-11 px-7 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  Запомнил! Перейти к проверке
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                <p className="text-xs text-slate-500">
                  Выбирай только те слова, которые точно помнишь (за лишние снимается 0.5 балла)
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {verbPool.map((w) => {
                    const active = verbPicked.has(w);
                    return (
                      <button
                        key={w}
                        type="button"
                        onClick={() => {
                          sound.tap();
                          setVerbPicked((prev) => {
                            const next = new Set(prev);
                            if (next.has(w)) next.delete(w);
                            else next.add(w);
                            return next;
                          });
                        }}
                        className={`px-3 py-2.5 rounded-xl border-2 font-display font-bold text-sm sm:text-base capitalize transition cursor-pointer ${
                          active
                            ? 'bg-emerald-600 border-emerald-700 text-white shadow-xs'
                            : 'bg-[var(--surface-subtle)] border-[var(--border-subtle)] hover:border-emerald-400'
                        }`}
                      >
                        {w}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={submitVerbalStage}
                  className="btn-tactile h-12 px-8 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  Готово → Этап 3 (Числа)
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* STAGE 3: NUMERIC MILLER SPAN */}
        {stage === 'numeric' && (
          <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-8 shadow-xl text-center space-y-5">
            <div className="space-y-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Этап 3 из 3 · Число Миллера (7±2)
              </span>
              <h2 className="font-display font-extrabold text-xl">
                {numPhase === 'show'
                  ? `Запомни ${numSpan} цифр`
                  : `Введи ${numSpan} цифр по порядку`}
              </h2>
            </div>

            {numPhase === 'show' ? (
              <div className="py-6 space-y-4">
                <div className="font-mono-num font-black text-4xl sm:text-6xl tracking-widest">
                  {numTarget.replace(/(\d{3})(?=\d)/g, '$1 ')}
                </div>
                <div className="w-48 h-2 rounded-full bg-slate-200 dark:bg-slate-800 mx-auto overflow-hidden">
                  <motion.div
                    key={numTarget}
                    className="h-full bg-indigo-500 rounded-full"
                    initial={{ width: '100%' }}
                    animate={{ width: '0%' }}
                    transition={{
                      duration: Math.min(6, 1.4 + numSpan * 0.46),
                      ease: 'linear',
                    }}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex justify-center gap-1.5 flex-wrap">
                  {Array.from({ length: numTarget.length }).map((_, i) => (
                    <span
                      key={i}
                      className={`w-10 h-12 rounded-xl border-2 font-mono-num font-black text-xl flex items-center justify-center ${
                        numTyped[i]
                          ? 'bg-indigo-50 dark:bg-indigo-500/20 border-indigo-500 text-indigo-700 dark:text-indigo-200'
                          : 'border-dashed border-slate-300 dark:border-slate-700 text-slate-300'
                      }`}
                    >
                      {numTyped[i] ?? '•'}
                    </span>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-2 max-w-[250px] mx-auto">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        if (numTyped.length < numTarget.length) {
                          sound.tap();
                          setNumTyped((s) => s + d);
                        }
                      }}
                      className="btn-tactile h-12 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] font-mono-num font-extrabold text-xl cursor-pointer"
                    >
                      {d}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      sound.popBack();
                      setNumTyped((s) => s.slice(0, -1));
                    }}
                    className="btn-tactile h-12 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 flex items-center justify-center cursor-pointer"
                  >
                    <Delete className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (numTyped.length < numTarget.length) {
                        sound.tap();
                        setNumTyped((s) => s + '0');
                      }
                    }}
                    className="btn-tactile h-12 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] font-mono-num font-extrabold text-xl cursor-pointer"
                  >
                    0
                  </button>
                  <button
                    type="button"
                    disabled={numTyped.length < numTarget.length}
                    onClick={checkNumeric}
                    className="btn-tactile h-12 rounded-xl bg-indigo-600 text-white flex items-center justify-center disabled:opacity-40 cursor-pointer"
                  >
                    <Check className="w-5 h-5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* SCIENTIFIC DIAGNOSTIC REPORT */}
        {stage === 'report' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-8 shadow-2xl space-y-6"
          >
            <div className="text-center space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 text-xs font-extrabold">
                <Award className="w-3.5 h-3.5" />
                {verdict.badge} · норма {norm.label}
              </div>
              <div className="font-mono-num font-black text-5xl sm:text-6xl text-indigo-600 dark:text-indigo-400">
                {overallScore}
                <span className="text-xl text-slate-400 font-bold"> / 100</span>
              </div>
              <h2 className={`font-display font-extrabold text-xl ${verdict.color}`}>
                {verdict.title}
              </h2>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-2xl bg-[var(--surface-subtle)] p-3.5">
                <div className="font-mono-num font-black text-2xl text-blue-600 dark:text-blue-400">
                  {visBest}
                </div>
                <div className="text-[11px] font-bold text-slate-500">
                  Зрит. (норма {norm.visual})
                </div>
              </div>
              <div className="rounded-2xl bg-[var(--surface-subtle)] p-3.5">
                <div className="font-mono-num font-black text-2xl text-emerald-600 dark:text-emerald-400">
                  {verbScore}/{norm.wordTotal}
                </div>
                <div className="text-[11px] font-bold text-slate-500">
                  Слова (норма {norm.words})
                </div>
              </div>
              <div className="rounded-2xl bg-[var(--surface-subtle)] p-3.5">
                <div className="font-mono-num font-black text-2xl text-indigo-600 dark:text-indigo-400">
                  {numBest}
                </div>
                <div className="text-[11px] font-bold text-slate-500">
                  Числа (норма {norm.digits})
                </div>
              </div>
            </div>

            {/* Recharts Norm Comparison Chart */}
            <div className="h-52 w-full rounded-2xl bg-[var(--surface-subtle)] p-3">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} barGap={6}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fontWeight: 700 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="Результат" fill="#4f46e5" radius={[8, 8, 0, 0]} />
                  <Bar dataKey="Норма" fill="#94a3b8" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Personalized recommendations */}
            {onLaunchGame && (
              <div className="space-y-2">
                <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                  Рекомендуем потренировать прямо сейчас:
                </div>
                <div className="grid gap-2">
                  {recommendations.slice(0, 2).map((rec) => (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => onLaunchGame(rec.id)}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[var(--surface-subtle)] hover:border-indigo-500 border border-[var(--border-subtle)] text-left transition cursor-pointer"
                    >
                      <div>
                        <div className="font-display font-bold text-sm">{rec.label}</div>
                        <div className="text-xs text-slate-500">{rec.reason}</div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-indigo-500 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={beginFullTest}
                className="btn-tactile h-12 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-display font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Пройти ещё раз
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
