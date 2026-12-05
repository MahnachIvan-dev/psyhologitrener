import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Check, Delete, Hash, Sparkles, Trophy, Type } from 'lucide-react';
import { VIVID_WORDS_BANK } from '../../../data/memoryDecks';
import { shuffleArray } from '../../../utils/textAnalysis';
import { sound } from '../../../utils/sound';
import { useAppStore } from '../../../store/useAppStore';
import { ExerciseHeader } from '../../common/ExerciseHeader';
import {
  ExerciseResultModal,
  type ExerciseSummaryData,
} from '../../common/ExerciseResultModal';
import type { EmbeddedResult } from '../text/WordOrderTrainer';

interface SequenceSpanGameProps {
  onExit: () => void;
  onEmbeddedFinish?: (res: EmbeddedResult) => void;
  embeddedLabel?: string;
}

export function SequenceSpanGame({
  onExit,
  onEmbeddedFinish,
  embeddedLabel,
}: SequenceSpanGameProps) {
  const ageGroup = useAppStore((s) => s.ageGroup);
  const bestDigit = useAppStore((s) => s.bestRecords.digitSpan);
  const bestWord = useAppStore((s) => s.bestRecords.wordSpan);
  const updateBestRecord = useAppStore((s) => s.updateBestRecord);
  const recordSession = useAppStore((s) => s.recordSession);

  const [subMode, setSubMode] = useState<'words' | 'digits'>('words');
  const startSpan = ageGroup === '6-8' ? 3 : 4;
  const [span, setSpan] = useState(startSpan);
  const [hearts, setHearts] = useState(2);
  const [phase, setPhase] = useState<'idle' | 'show' | 'recall' | 'result'>('idle');

  // Digits state
  const [targetDigits, setTargetDigits] = useState('');
  const [typedDigits, setTypedDigits] = useState('');

  // Words state
  const [targetWords, setTargetWords] = useState<string[]>([]);
  const [wordFlashIdx, setWordFlashIdx] = useState(0);
  const [wordPool, setWordPool] = useState<string[]>([]);
  const [pickedWords, setPickedWords] = useState<string[]>([]);

  const [lastWin, setLastWin] = useState(false);
  const [roundsWon, setRoundsWon] = useState(0);
  const [roundsTotal, setRoundsTotal] = useState(0);
  const [maxPassedSpan, setMaxPassedSpan] = useState(0);
  const [summary, setSummary] = useState<ExerciseSummaryData | null>(null);
  const startRef = useRef(Date.now());
  const timerRef = useRef<number | null>(null);

  const clearTimer = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  };
  useEffect(() => () => clearTimer(), []);

  const launchRound = (nextSpan: number, mode = subMode) => {
    clearTimer();
    setPhase('show');
    if (mode === 'digits') {
      let str = '';
      for (let i = 0; i < nextSpan; i++) {
        str += String(Math.floor(Math.random() * 10));
      }
      setTargetDigits(str);
      setTypedDigits('');
      sound.tap();
      const showMs = Math.min(5500, 1600 + nextSpan * 480);
      timerRef.current = window.setTimeout(() => setPhase('recall'), showMs);
    } else {
      const shuffled = shuffleArray(VIVID_WORDS_BANK);
      const target = shuffled.slice(0, nextSpan);
      const decoys = shuffled.slice(nextSpan, nextSpan + Math.min(4, Math.max(2, Math.floor(nextSpan / 2))));
      setTargetWords(target);
      setWordPool(shuffleArray([...target, ...decoys]));
      setPickedWords([]);
      setWordFlashIdx(0);
      sound.padNote(0, 0.18);

      const perWordMs = ageGroup === '6-8' ? 1450 : 1200;
      const stepNext = (cur: number) => {
        if (cur + 1 < target.length) {
          timerRef.current = window.setTimeout(() => {
            setWordFlashIdx(cur + 1);
            sound.padNote((cur + 1) % 9, 0.18);
            stepNext(cur + 1);
          }, perWordMs);
        } else {
          timerRef.current = window.setTimeout(() => {
            setPhase('recall');
          }, perWordMs);
        }
      };
      stepNext(0);
    }
  };

  // Keyboard support for digit input
  useEffect(() => {
    if (phase !== 'recall' || subMode !== 'digits') return;
    const onKey = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key) && typedDigits.length < targetDigits.length) {
        sound.tap();
        setTypedDigits((d) => d + e.key);
      } else if (e.key === 'Backspace') {
        sound.popBack();
        setTypedDigits((d) => d.slice(0, -1));
      } else if (e.key === 'Enter' && typedDigits.length === targetDigits.length) {
        checkDigits();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, subMode, typedDigits, targetDigits]);

  const finish = (best: number, won: number, total: number) => {
    clearTimer();
    const accuracy = total > 0 ? Math.round((won / total) * 100) : 100;
    const stars: 1 | 2 | 3 = best >= 7 ? 3 : best >= 5 ? 2 : 1;
    const durationSec = Math.max(5, Math.round((Date.now() - startRef.current) / 1000));
    const xpEarned = Math.round(30 + best * 11 + won * 8);
    const detail = `${best} ${subMode === 'digits' ? 'цифр' : 'слов'}`;

    updateBestRecord(subMode === 'digits' ? { digitSpan: best } : { wordSpan: best });

    if (onEmbeddedFinish) {
      onEmbeddedFinish({
        accuracy,
        xpEarned,
        stars,
        durationSec,
        bestStreak: best,
        scoreDetail: detail,
      });
      return;
    }

    recordSession({
      exerciseId: 'sequence-span',
      exerciseTitle: subMode === 'digits' ? 'Ряд чисел' : 'Цепочка слов',
      skill: 'recall',
      accuracy,
      xpEarned,
      stars,
      durationSec,
      bestStreak: best,
      scoreDetail: detail,
    });

    setSummary({
      title: `Рекорд сессии: ${detail}!`,
      subtitle: 'Числа и цепочка слов · Рабочая память',
      accuracy,
      xpEarned,
      stars,
      durationSec,
      bestStreak: best,
      detailLabel: 'Макс. длина',
      detailValue: detail,
    });
  };

  const evaluateRound = (ok: boolean) => {
    const nextTotal = roundsTotal + 1;
    setRoundsTotal(nextTotal);
    setLastWin(ok);
    setPhase('result');

    if (ok) {
      const nextWon = roundsWon + 1;
      const nextBest = Math.max(maxPassedSpan, span);
      setRoundsWon(nextWon);
      setMaxPassedSpan(nextBest);
      updateBestRecord(subMode === 'digits' ? { digitSpan: nextBest } : { wordSpan: nextBest });
      sound.match();
    } else {
      sound.wrong();
      setHearts((h) => h - 1);
    }
  };

  const checkDigits = () => {
    evaluateRound(typedDigits === targetDigits);
  };

  const checkWords = () => {
    const ok =
      pickedWords.length === targetWords.length &&
      targetWords.every((w, i) => pickedWords[i] === w);
    evaluateRound(ok);
  };

  const handleContinue = () => {
    if (!lastWin && hearts <= 0) {
      finish(maxPassedSpan, roundsWon, roundsTotal);
      return;
    }
    if (onEmbeddedFinish && roundsWon >= 3) {
      finish(maxPassedSpan, roundsWon, roundsTotal);
      return;
    }
    const nextSpan = lastWin ? span + 1 : span;
    setSpan(nextSpan);
    launchRound(nextSpan);
  };

  const formatChunked = (digits: string) =>
    digits.replace(/(\d{3})(?=\d)/g, '$1 ');

  if (summary) {
    return (
      <ExerciseResultModal
        summary={summary}
        onRetry={() => {
          setSummary(null);
          setSpan(startSpan);
          setHearts(2);
          setRoundsWon(0);
          setRoundsTotal(0);
          setMaxPassedSpan(0);
          startRef.current = Date.now();
          launchRound(startSpan);
        }}
        onHome={onExit}
      />
    );
  }

  const bestForMode = subMode === 'digits' ? bestDigit : bestWord;

  return (
    <div className="min-h-screen flex flex-col bg-vania-grid pb-16">
      <ExerciseHeader
        title={embeddedLabel ?? 'Числа и цепочка слов'}
        subtitle={subMode === 'words' ? 'Восстанови слова в точном порядке' : 'Запомни ряд цифр'}
        progress={Math.min(100, (roundsWon / 5) * 100)}
        stepLabel={`Длина: ${span}`}
        hearts={hearts}
        maxHearts={2}
        streak={roundsWon}
        accentColor="bg-emerald-600"
        extraRight={
          bestForMode > 0 ? (
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-mono-num font-bold">
              <Trophy className="w-3.5 h-3.5" />
              {bestForMode}
            </span>
          ) : null
        }
        onExit={onExit}
      />

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-6 sm:py-10 flex flex-col items-center justify-center gap-6">
        {/* Sub-mode switcher */}
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs font-bold">
          <button
            type="button"
            disabled={phase === 'show'}
            onClick={() => {
              clearTimer();
              setSubMode('words');
              setPhase('idle');
              setSpan(startSpan);
              sound.tap();
            }}
            className={`px-4 py-2 rounded-xl flex items-center gap-1.5 transition cursor-pointer ${
              subMode === 'words'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Type className="w-3.5 h-3.5" />
            Цепочка слов
          </button>
          <button
            type="button"
            disabled={phase === 'show'}
            onClick={() => {
              clearTimer();
              setSubMode('digits');
              setPhase('idle');
              setSpan(startSpan);
              sound.tap();
            }}
            className={`px-4 py-2 rounded-xl flex items-center gap-1.5 transition cursor-pointer ${
              subMode === 'digits'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Hash className="w-3.5 h-3.5" />
            Ряд чисел
          </button>
        </div>

        {/* Display card */}
        <div className="w-full rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-9 shadow-lg text-center space-y-6">
          <AnimatePresence mode="wait">
            {phase === 'idle' && (
              <motion.div
                key="idle"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-4 py-4"
              >
                <div className="text-4xl">{subMode === 'words' ? '🔗' : '🔢'}</div>
                <h2 className="font-display font-extrabold text-2xl">
                  {subMode === 'words'
                    ? `Запомни ${span} слов подряд`
                    : `Запомни число из ${span} цифр`}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto leading-relaxed">
                  {subMode === 'words'
                    ? '💡 Совет мнемотехники: связывай слова в смешной мультфильм — например, «лисица держит компас под фонарём»!'
                    : '💡 Совет мнемотехники: разбивай длинное число на удобные блоки по 2–3 цифры!'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    startRef.current = Date.now();
                    launchRound(span);
                  }}
                  className="btn-tactile btn-tactile-emerald h-13 px-8 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-bold text-base inline-flex items-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-5 h-5" />
                  Показать цепочку!
                </button>
              </motion.div>
            )}

            {phase === 'show' && subMode === 'digits' && (
              <motion.div
                key="show-digits"
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-5 py-6"
              >
                <p className="text-xs font-extrabold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
                  Запоминай цифры
                </p>
                <div className="font-mono-num font-extrabold text-4xl sm:text-6xl tracking-widest text-slate-900 dark:text-white">
                  {formatChunked(targetDigits)}
                </div>
                <div className="w-48 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 mx-auto overflow-hidden">
                  <motion.div
                    className="h-full bg-emerald-500 rounded-full"
                    initial={{ width: '100%' }}
                    animate={{ width: '0%' }}
                    transition={{
                      duration: Math.min(5.5, 1.6 + span * 0.48),
                      ease: 'linear',
                    }}
                  />
                </div>
              </motion.div>
            )}

            {phase === 'show' && subMode === 'words' && (
              <motion.div
                key={`show-word-${wordFlashIdx}`}
                initial={{ opacity: 0, y: 14, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -14 }}
                transition={{ duration: 0.2 }}
                className="space-y-4 py-8"
              >
                <span className="inline-block px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-mono-num text-xs font-extrabold">
                  Слово {wordFlashIdx + 1} из {targetWords.length}
                </span>
                <div className="font-display font-extrabold text-4xl sm:text-5xl text-slate-900 dark:text-white">
                  {targetWords[wordFlashIdx]}
                </div>
                {wordFlashIdx > 0 && (
                  <p className="text-xs text-slate-400 font-semibold">
                    Мысленно свяжи его с предыдущим словом!
                  </p>
                )}
              </motion.div>
            )}

            {phase === 'recall' && subMode === 'digits' && (
              <motion.div
                key="recall-digits"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="space-y-5"
              >
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Введи {targetDigits.length} цифр по порядку
                </p>
                <div className="flex items-center justify-center gap-1.5 sm:gap-2 flex-wrap">
                  {Array.from({ length: targetDigits.length }).map((_, i) => (
                    <span
                      key={i}
                      className={`w-10 h-13 sm:w-12 sm:h-14 rounded-xl border-2 font-mono-num font-extrabold text-2xl flex items-center justify-center ${
                        typedDigits[i]
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-200'
                          : 'border-dashed border-slate-300 dark:border-slate-700 text-slate-300'
                      }`}
                    >
                      {typedDigits[i] ?? '•'}
                    </span>
                  ))}
                </div>

                {/* Touch numeric keypad */}
                <div className="grid grid-cols-3 gap-2 max-w-[260px] mx-auto pt-1">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        if (typedDigits.length < targetDigits.length) {
                          sound.tap();
                          setTypedDigits((s) => s + d);
                        }
                      }}
                      className="btn-tactile h-12 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] font-mono-num font-extrabold text-xl cursor-pointer hover:border-emerald-400"
                    >
                      {d}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      sound.popBack();
                      setTypedDigits((s) => s.slice(0, -1));
                    }}
                    className="btn-tactile h-12 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 flex items-center justify-center cursor-pointer"
                    aria-label="Стереть"
                  >
                    <Delete className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (typedDigits.length < targetDigits.length) {
                        sound.tap();
                        setTypedDigits((s) => s + '0');
                      }
                    }}
                    className="btn-tactile h-12 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] font-mono-num font-extrabold text-xl cursor-pointer"
                  >
                    0
                  </button>
                  <button
                    type="button"
                    disabled={typedDigits.length < targetDigits.length}
                    onClick={checkDigits}
                    className="btn-tactile h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center disabled:opacity-35 cursor-pointer"
                    aria-label="Проверить"
                  >
                    <Check className="w-5 h-5" />
                  </button>
                </div>
              </motion.div>
            )}

            {phase === 'recall' && subMode === 'words' && (
              <motion.div
                key="recall-words"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="space-y-5"
              >
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Выбери {targetWords.length} слов в точном порядке (есть лишние!)
                </p>

                {/* Selected chain */}
                <div className="min-h-[56px] p-3 rounded-2xl bg-[var(--surface-subtle)] border-2 border-dashed border-slate-300 dark:border-slate-700 flex flex-wrap items-center justify-center gap-2">
                  {pickedWords.length === 0 && (
                    <span className="text-xs text-slate-400">
                      Нажимай слова ниже по порядку 1 → {targetWords.length}
                    </span>
                  )}
                  {pickedWords.map((w, i) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => {
                        sound.popBack();
                        setPickedWords((p) => p.filter((x) => x !== w));
                      }}
                      className="btn-tactile px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-display font-bold text-sm flex items-center gap-1.5 cursor-pointer"
                    >
                      <span className="text-[10px] font-mono-num opacity-80">{i + 1}.</span>
                      {w}
                    </button>
                  ))}
                </div>

                {/* Pool */}
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {wordPool.map((w) => {
                    const chosen = pickedWords.includes(w);
                    return (
                      <button
                        key={w}
                        type="button"
                        disabled={chosen || pickedWords.length >= targetWords.length}
                        onClick={() => {
                          sound.tap();
                          setPickedWords((p) => [...p, w]);
                        }}
                        className={`btn-tactile px-4 py-2 rounded-xl border font-display font-bold text-sm sm:text-base transition cursor-pointer ${
                          chosen
                            ? 'opacity-25 bg-slate-200 dark:bg-slate-800 border-transparent'
                            : 'bg-[var(--surface-card)] border-[var(--border-subtle)] hover:border-emerald-500'
                        }`}
                      >
                        {w}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={pickedWords.length < targetWords.length}
                  onClick={checkWords}
                  className="btn-tactile btn-tactile-emerald h-12 px-8 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-bold disabled:opacity-40 cursor-pointer"
                >
                  Проверить порядок
                </button>
              </motion.div>
            )}

            {phase === 'result' && (
              <motion.div
                key="result"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="space-y-4 py-3"
              >
                <div className="text-4xl">{lastWin ? '🎯' : '💡'}</div>
                <h3
                  className={`font-display font-extrabold text-2xl ${
                    lastWin ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {lastWin ? `Точно! +1 к длине (${span + 1})` : 'Почти получилось!'}
                </h3>
                <div className="rounded-2xl bg-[var(--surface-subtle)] p-4 text-sm space-y-1">
                  <div className="text-xs font-bold text-slate-400 uppercase">Оригинал:</div>
                  <div className="font-display font-bold text-lg">
                    {subMode === 'digits'
                      ? formatChunked(targetDigits)
                      : targetWords.join(' → ')}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={handleContinue}
                    className="btn-tactile btn-tactile-emerald h-12 px-8 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-bold inline-flex items-center gap-2 cursor-pointer"
                  >
                    {!lastWin && hearts <= 0
                      ? 'Посмотреть итог'
                      : lastWin
                        ? `Дальше (${span + 1})`
                        : 'Попробовать снова'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  {roundsWon >= 1 && (lastWin || hearts > 0) && (
                    <button
                      type="button"
                      onClick={() => finish(maxPassedSpan, roundsWon, roundsTotal)}
                      className="text-xs font-bold text-slate-500 hover:text-emerald-600 cursor-pointer"
                    >
                      Сохранить результат
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
