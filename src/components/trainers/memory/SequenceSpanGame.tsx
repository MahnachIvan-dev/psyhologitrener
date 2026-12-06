import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDown,
  ArrowRight,
  Check,
  Delete,
  Hash,
  Headphones,
  ListOrdered,
  Sparkles,
  Trophy,
  Type,
  Volume2,
  Zap,
} from 'lucide-react';
import { VIVID_WORDS_BANK } from '../../../data/memoryDecks';
import { shuffleArray } from '../../../utils/textAnalysis';
import { sound } from '../../../utils/sound';
import { isSpeechSupported, speakText, stopSpeaking } from '../../../utils/speech';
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
  /** Vertical numbered column, gentle auditory mode (на слух), or one-by-one flash! */
  const [wordLayout, setWordLayout] = useState<'column' | 'audio' | 'flash'>('column');
  const [audioDigits, setAudioDigits] = useState(false);
  const [replayingAudio, setReplayingAudio] = useState(false);
  const startSpan = ageGroup === '6-8' ? 2 : ageGroup === '12-15' ? 5 : 4;
  const [span, setSpan] = useState(startSpan);
  const [hearts, setHearts] = useState(ageGroup === '6-8' ? 3 : 2);
  const [phase, setPhase] = useState<'idle' | 'show' | 'recall' | 'result'>('idle');
  const [showDurationSec, setShowDurationSec] = useState(6);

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
    stopSpeaking();
    setReplayingAudio(false);
  };
  useEffect(() => () => clearTimer(), []);

  const speakWordList = (list: string[], onStep?: (idx: number) => void, onDone?: () => void) => {
    clearTimer();
    const rate = ageGroup === '6-8' ? 0.78 : ageGroup === '9-11' ? 0.86 : 0.94;
    const gapMs = ageGroup === '6-8' ? 2150 : ageGroup === '9-11' ? 1850 : 1550;
    const step = (idx: number) => {
      if (idx >= list.length) {
        onDone?.();
        return;
      }
      onStep?.(idx);
      if (isSpeechSupported()) {
        speakText(list[idx], { rate });
      } else {
        sound.padNote(idx % 9, 0.22);
      }
      timerRef.current = window.setTimeout(() => step(idx + 1), gapMs);
    };
    step(0);
  };

  const launchRound = (nextSpan: number, mode = subMode, layout = wordLayout) => {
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
      if (audioDigits) {
        speakWordList(str.split(''), undefined, () => setPhase('recall'));
        const gapSec = ageGroup === '6-8' ? 2.15 : ageGroup === '9-11' ? 1.85 : 1.55;
        setShowDurationSec(Math.max(2.5, nextSpan * gapSec));
      } else {
        const extraAge = ageGroup === '6-8' ? 1200 : 0;
        const showMs = Math.min(7500, 2000 + nextSpan * 560 + extraAge);
        setShowDurationSec(showMs / 1000);
        timerRef.current = window.setTimeout(() => setPhase('recall'), showMs);
      }
    } else {
      const shuffled = shuffleArray(VIVID_WORDS_BANK);
      const target = shuffled.slice(0, nextSpan);
      const decoyCount =
        ageGroup === '6-8'
          ? Math.min(2, Math.max(1, Math.floor(nextSpan / 2)))
          : Math.min(4, Math.max(2, Math.floor(nextSpan / 2)));
      const decoys = shuffled.slice(nextSpan, nextSpan + decoyCount);
      setTargetWords(target);
      setWordPool(shuffleArray([...target, ...decoys]));
      setPickedWords([]);
      setWordFlashIdx(0);
      sound.padNote(0, 0.2);

      if (layout === 'audio') {
        const gapSec = ageGroup === '6-8' ? 2.15 : ageGroup === '9-11' ? 1.85 : 1.55;
        setShowDurationSec(Math.max(3, nextSpan * gapSec));
        speakWordList(
          target,
          (i) => setWordFlashIdx(i),
          () => {
            sound.tap();
            setPhase('recall');
          }
        );
      } else if (layout === 'column') {
        // Show ALL words simultaneously in a crisp numbered vertical column!
        const secPerWord = ageGroup === '6-8' ? 1.9 : ageGroup === '9-11' ? 1.35 : 1.1;
        const totalSec = Math.min(18, Math.max(5, 2.6 + nextSpan * secPerWord));
        setShowDurationSec(totalSec);
        timerRef.current = window.setTimeout(() => {
          setPhase('recall');
        }, Math.round(totalSec * 1000));
      } else {
        const perWordMs = ageGroup === '6-8' ? 1750 : 1250;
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
      exerciseTitle: subMode === 'digits' ? 'Ряд чисел' : 'Слова столбиком',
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
      subtitle: 'Слова столбиком и числа · Рабочая память',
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
        title={embeddedLabel ?? 'Слова столбиком и числа'}
        subtitle={
          subMode === 'words'
            ? wordLayout === 'column'
              ? 'Запомни список в столбике сверху вниз'
              : 'Запомни вспыхивающие слова по порядку'
            : 'Запомни ряд цифр'
        }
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

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-6 sm:py-9 flex flex-col items-center justify-center gap-5">
        {/* Sub-mode + layout switchers */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs font-bold">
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
              Слова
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
              Числа
            </button>
          </div>

          {subMode === 'words' ? (
            <div className="flex items-center gap-1 p-1 rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs font-bold">
              <button
                type="button"
                disabled={phase === 'show'}
                onClick={() => {
                  sound.tap();
                  setWordLayout('column');
                }}
                className={`px-3 py-2 rounded-xl flex items-center gap-1.5 transition cursor-pointer ${
                  wordLayout === 'column'
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <ListOrdered className="w-3.5 h-3.5" />
                В столбик
              </button>
              <button
                type="button"
                disabled={phase === 'show'}
                onClick={() => {
                  sound.tap();
                  setWordLayout('audio');
                }}
                className={`px-3 py-2 rounded-xl flex items-center gap-1.5 transition cursor-pointer ${
                  wordLayout === 'audio'
                    ? 'bg-blue-600 text-white'
                    : 'text-blue-600 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-500/15'
                }`}
              >
                <Headphones className="w-3.5 h-3.5" />
                На слух
              </button>
              <button
                type="button"
                disabled={phase === 'show'}
                onClick={() => {
                  sound.tap();
                  setWordLayout('flash');
                }}
                className={`px-3 py-2 rounded-xl flex items-center gap-1.5 transition cursor-pointer ${
                  wordLayout === 'flash'
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                По одному
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={phase === 'show'}
              onClick={() => {
                sound.tap();
                setAudioDigits((v) => !v);
              }}
              className={`px-3.5 py-2.5 rounded-2xl border text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                audioDigits
                  ? 'bg-blue-600 border-blue-700 text-white'
                  : 'bg-[var(--surface-card)] border-[var(--border-subtle)] text-slate-600 dark:text-slate-300 hover:border-blue-400'
              }`}
            >
              <Headphones className="w-3.5 h-3.5" />
              {audioDigits ? 'Слуховой режим: ВКЛ' : 'Озвучивать на слух'}
            </button>
          )}
        </div>

        {/* Display card */}
        <div className="w-full rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-8 shadow-lg text-center space-y-5">
          <AnimatePresence mode="wait">
            {phase === 'idle' && (
              <motion.div
                key="idle"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-4 py-4"
              >
                <div className="text-4xl">
                  {subMode === 'words'
                    ? wordLayout === 'audio'
                      ? '🎧'
                      : '📋'
                    : audioDigits
                      ? '🎧'
                      : '🔢'}
                </div>
                <h2 className="font-display font-extrabold text-2xl">
                  {subMode === 'words'
                    ? wordLayout === 'audio'
                      ? `Прослушай и запомни ${span} слов на слух`
                      : `Запомни ${span} слов в столбике`
                    : audioDigits
                      ? `Прослушай ${span} цифр на слух`
                      : `Запомни число из ${span} цифр`}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto leading-relaxed">
                  {subMode === 'words'
                    ? wordLayout === 'audio'
                      ? '🔊 Диктор медленно и чётко произнесёт слова. Представляй каждое слово как яркую картинку! При желании можно прослушать повторно.'
                      : '💡 Все слова появятся сразу вертикальным пронумерованным списком! Связывай их сверху вниз в весёлую историю.'
                    : audioDigits
                      ? '🔊 Внимательно слушай цифры по порядку. В любой момент можно нажать «Послушать ещё раз».'
                      : '💡 Совет мнемотехники: разбивай длинное число на удобные блоки по 2–3 цифры!'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    startRef.current = Date.now();
                    launchRound(span);
                  }}
                  className={`btn-tactile h-13 px-8 rounded-2xl text-white font-display font-bold text-base inline-flex items-center gap-2 cursor-pointer ${
                    (subMode === 'words' && wordLayout === 'audio') ||
                    (subMode === 'digits' && audioDigits)
                      ? 'bg-blue-600 hover:bg-blue-700'
                      : 'btn-tactile-emerald bg-emerald-600 hover:bg-emerald-700'
                  }`}
                >
                  {(subMode === 'words' && wordLayout === 'audio') ||
                  (subMode === 'digits' && audioDigits) ? (
                    <>
                      <Volume2 className="w-5 h-5" />
                      Слушать!
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-5 h-5" />
                      Показать список!
                    </>
                  )}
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
                  {audioDigits ? 'Слушай цифры внимательно…' : 'Запоминай цифры'}
                </p>
                {audioDigits ? (
                  <div className="flex flex-col items-center gap-3 py-4">
                    <div className="w-20 h-20 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-lg animate-pulse">
                      <Headphones className="w-9 h-9" />
                    </div>
                    <span className="text-sm font-display font-bold text-slate-500">
                      {isSpeechSupported()
                        ? `Произносим ${targetDigits.length} цифр…`
                        : formatChunked(targetDigits)}
                    </span>
                  </div>
                ) : (
                  <div className="font-mono-num font-extrabold text-4xl sm:text-6xl tracking-widest text-slate-900 dark:text-white">
                    {formatChunked(targetDigits)}
                  </div>
                )}
                <div className="w-52 h-2 rounded-full bg-slate-200 dark:bg-slate-800 mx-auto overflow-hidden">
                  <motion.div
                    className="h-full bg-emerald-500 rounded-full"
                    initial={{ width: '100%' }}
                    animate={{ width: '0%' }}
                    transition={{ duration: showDurationSec, ease: 'linear' }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    clearTimer();
                    sound.tap();
                    setPhase('recall');
                  }}
                  className="btn-tactile h-10 px-5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-xs font-display font-bold hover:border-emerald-500 cursor-pointer"
                >
                  Запомнил! Ввести сейчас →
                </button>
              </motion.div>
            )}

            {/* NEW DEFAULT: VERTICAL NUMBERED COLUMN! */}
            {phase === 'show' && subMode === 'words' && wordLayout === 'column' && (
              <motion.div
                key="show-column"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                className="space-y-4"
              >
                <div className="flex items-center justify-between gap-2 max-w-sm mx-auto">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    Запомни порядок сверху вниз
                  </span>
                  <span className="text-xs font-mono-num font-bold text-slate-400">
                    {showDurationSec.toFixed(0)} сек
                  </span>
                </div>

                {/* Progress countdown bar */}
                <div className="max-w-sm mx-auto h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <motion.div
                    className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full"
                    initial={{ width: '100%' }}
                    animate={{ width: '0%' }}
                    transition={{ duration: showDurationSec, ease: 'linear' }}
                  />
                </div>

                {/* Crisp vertical column of numbered word rows */}
                <div className="max-w-sm mx-auto flex flex-col items-stretch py-1">
                  {targetWords.map((word, i) => (
                    <div key={`${word}-${i}`} className="flex flex-col items-center">
                      <motion.div
                        initial={{ opacity: 0, x: -16 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.055, type: 'spring', stiffness: 380, damping: 28 }}
                        className="w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl bg-[var(--surface-subtle)] border-2 border-emerald-200/80 dark:border-emerald-500/30 shadow-xs"
                      >
                        <span className="w-8 h-8 rounded-xl bg-emerald-600 text-white font-mono-num font-extrabold text-sm flex items-center justify-center shrink-0 shadow-xs">
                          {i + 1}
                        </span>
                        <span className="font-display font-black text-xl sm:text-2xl text-slate-900 dark:text-white tracking-tight text-left capitalize">
                          {word}
                        </span>
                      </motion.div>
                      {i < targetWords.length - 1 && (
                        <ArrowDown className="w-4 h-4 text-emerald-400/70 my-0.5" />
                      )}
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    clearTimer();
                    sound.tap();
                    setPhase('recall');
                  }}
                  className="btn-tactile btn-tactile-emerald h-11 px-7 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  Запомнил! Собрать порядок
                  <ArrowRight className="w-4 h-4" />
                </button>
              </motion.div>
            )}

            {/* Gentle auditory mode (слуховая память) */}
            {phase === 'show' && subMode === 'words' && wordLayout === 'audio' && (
              <motion.div
                key="show-audio"
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-5 py-8"
              >
                <span className="inline-block px-3.5 py-1 rounded-full bg-blue-50 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 font-mono-num text-xs font-extrabold">
                  🎧 Слово {Math.min(targetWords.length, wordFlashIdx + 1)} из {targetWords.length}
                </span>
                <div className="w-24 h-24 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-white mx-auto flex items-center justify-center shadow-xl animate-pulse">
                  <Volume2 className="w-11 h-11" />
                </div>
                {!isSpeechSupported() ? (
                  <div className="font-display font-extrabold text-3xl capitalize">
                    {targetWords[wordFlashIdx]}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">
                    Слушай внимательно и представляй картинку в голове…
                  </p>
                )}
              </motion.div>
            )}

            {/* Optional sequential flash mode */}
            {phase === 'show' && subMode === 'words' && wordLayout === 'flash' && (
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
                <div className="font-display font-extrabold text-4xl sm:text-5xl text-slate-900 dark:text-white capitalize">
                  {targetWords[wordFlashIdx]}
                </div>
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
                {audioDigits && isSpeechSupported() && (
                  <button
                    type="button"
                    disabled={replayingAudio}
                    onClick={() => {
                      setReplayingAudio(true);
                      speakWordList(targetDigits.split(''), undefined, () =>
                        setReplayingAudio(false)
                      );
                    }}
                    className="px-4 py-2 rounded-xl bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-500/30 text-blue-700 dark:text-blue-300 text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Volume2 className="w-4 h-4" />
                    {replayingAudio ? 'Озвучиваю…' : 'Послушать цифры ещё раз'}
                  </button>
                )}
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
                  Восстанови порядок 1 → {targetWords.length}
                  {wordLayout === 'audio' ? ' по памяти на слух' : ' (есть лишние слова)'}
                </p>
                {wordLayout === 'audio' && isSpeechSupported() && (
                  <button
                    type="button"
                    disabled={replayingAudio}
                    onClick={() => {
                      setReplayingAudio(true);
                      speakWordList(targetWords, undefined, () => setReplayingAudio(false));
                    }}
                    className="px-4 py-2 rounded-xl bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-500/30 text-blue-700 dark:text-blue-300 text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Volume2 className="w-4 h-4" />
                    {replayingAudio ? 'Озвучиваю…' : 'Послушать ещё раз'}
                  </button>
                )}

                {/* Vertical numbered answer slots echoing the column memory layout! */}
                <div className="grid sm:grid-cols-2 gap-4 items-start text-left">
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                      Твой столбик ({pickedWords.length}/{targetWords.length}):
                    </div>
                    {Array.from({ length: targetWords.length }).map((_, i) => {
                      const w = pickedWords[i];
                      return (
                        <button
                          key={i}
                          type="button"
                          disabled={!w}
                          onClick={() => {
                            if (!w) return;
                            sound.popBack();
                            setPickedWords((p) => p.filter((x) => x !== w));
                          }}
                          className={`w-full h-11 px-3 rounded-xl border-2 flex items-center gap-2.5 transition ${
                            w
                              ? 'bg-emerald-600 border-emerald-700 text-white font-display font-bold cursor-pointer hover:bg-emerald-700'
                              : 'border-dashed border-slate-300 dark:border-slate-700 bg-[var(--surface-subtle)]/60 text-slate-400 cursor-default'
                          }`}
                        >
                          <span
                            className={`w-6 h-6 rounded-lg text-xs font-mono-num font-extrabold flex items-center justify-center shrink-0 ${
                              w ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-800'
                            }`}
                          >
                            {i + 1}
                          </span>
                          <span className="capitalize text-base">
                            {w ?? 'выбери слово…'}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Choice pool */}
                  <div className="space-y-2">
                    <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                      Варианты слов:
                    </div>
                    <div className="flex flex-wrap gap-2">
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
                            className={`btn-tactile px-4 py-2.5 rounded-xl border font-display font-bold text-base capitalize transition cursor-pointer ${
                              chosen
                                ? 'opacity-25 bg-slate-200 dark:bg-slate-800 border-transparent'
                                : 'bg-[var(--surface-subtle)] border-[var(--border-subtle)] hover:border-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-500/15'
                            }`}
                          >
                            {w}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={pickedWords.length < targetWords.length}
                  onClick={checkWords}
                  className="btn-tactile btn-tactile-emerald h-12 px-8 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-bold disabled:opacity-40 cursor-pointer"
                >
                  Проверить столбик
                </button>
              </motion.div>
            )}

            {phase === 'result' && (
              <motion.div
                key="result"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="space-y-4 py-2"
              >
                <div className="text-4xl">{lastWin ? '🎯' : '💡'}</div>
                <h3
                  className={`font-display font-extrabold text-2xl ${
                    lastWin
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {lastWin ? `Точно! +1 к длине (${span + 1})` : 'Почти получилось!'}
                </h3>
                <div className="rounded-2xl bg-[var(--surface-subtle)] p-4 max-w-sm mx-auto space-y-1.5">
                  <div className="text-xs font-bold text-slate-400 uppercase">
                    Правильный порядок:
                  </div>
                  {subMode === 'digits' ? (
                    <div className="font-mono-num font-extrabold text-2xl">
                      {formatChunked(targetDigits)}
                    </div>
                  ) : (
                    <div className="space-y-1 text-left">
                      {targetWords.map((w, i) => {
                        const match = pickedWords[i] === w;
                        return (
                          <div
                            key={`${w}-${i}`}
                            className={`flex items-center justify-between px-3 py-1.5 rounded-lg text-sm font-display font-bold ${
                              match
                                ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200'
                                : 'bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-200'
                            }`}
                          >
                            <span className="capitalize">
                              {i + 1}. {w}
                            </span>
                            {!match && pickedWords[i] && (
                              <span className="text-xs opacity-75 line-through capitalize">
                                {pickedWords[i]}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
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
