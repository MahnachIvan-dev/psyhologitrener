import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Eye, Gauge, Zap } from 'lucide-react';
import type { TextItem } from '../../../types';
import {
  buildWordChoices,
  normalizeWord,
  shuffleArray,
  splitIntoUnits,
  tokenizeWords,
} from '../../../utils/textAnalysis';
import { sound } from '../../../utils/sound';
import { useAppStore } from '../../../store/useAppStore';
import { ExerciseHeader } from '../../common/ExerciseHeader';
import {
  ExerciseResultModal,
  type ExerciseSummaryData,
} from '../../common/ExerciseResultModal';
import type { EmbeddedResult } from './WordOrderTrainer';

interface FlashPhraseTrainerProps {
  text: TextItem;
  onExit: () => void;
  onSwitchText?: () => void;
  onEmbeddedFinish?: (res: EmbeddedResult) => void;
  embeddedLabel?: string;
}

export function FlashPhraseTrainer({
  text,
  onExit,
  onSwitchText,
  onEmbeddedFinish,
  embeddedLabel,
}: FlashPhraseTrainerProps) {
  const ageGroup = useAppStore((s) => s.ageGroup);
  const recordSession = useAppStore((s) => s.recordSession);
  const updateBestRecord = useAppStore((s) => s.updateBestRecord);

  const units = useMemo(() => {
    return splitIntoUnits(text)
      .filter((u) => tokenizeWords(u).filter((t) => t.isWord).length >= 3)
      .slice(0, 6);
  }, [text]);

  const [flashSec, setFlashSec] = useState(
    ageGroup === '6-8' ? 3.8 : ageGroup === '9-11' ? 2.8 : 2.0
  );
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<'ready' | 'flash' | 'quiz' | 'feedback'>('ready');
  const [targetWordIdx, setTargetWordIdx] = useState(0);
  const [options, setOptions] = useState<string[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [reFlashes, setReFlashes] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [summary, setSummary] = useState<ExerciseSummaryData | null>(null);
  const startRef = useRef(Date.now());
  const totalWordsFlashedRef = useRef(0);
  const totalFlashTimeRef = useRef(0);

  const currentLine = units[idx] ?? '';
  const tokens = useMemo(() => tokenizeWords(currentLine), [currentLine]);

  const prepareQuestion = () => {
    const wordIdxs = tokens
      .map((t, i) => ({ t, i }))
      .filter(({ t }) => t.isWord && t.clean.length >= 3);
    const chosen =
      wordIdxs.length > 0
        ? shuffleArray(wordIdxs)[0]
        : { t: tokens[0], i: 0 };
    setTargetWordIdx(chosen.i);
    setOptions(buildWordChoices(chosen.t.clean, text, 4));
    setPicked(null);
  };

  const triggerFlash = (isReflash = false) => {
    if (!isReflash) {
      prepareQuestion();
      totalWordsFlashedRef.current += tokens.filter((t) => t.isWord).length;
      totalFlashTimeRef.current += flashSec;
    } else {
      setReFlashes((r) => r + 1);
    }
    sound.tap();
    setPhase('flash');
  };

  useEffect(() => {
    if (phase !== 'flash') return;
    const t = window.setTimeout(() => {
      setPhase('quiz');
    }, Math.round(flashSec * 1000));
    return () => window.clearTimeout(t);
  }, [phase, flashSec]);

  const handleAnswer = (choice: string) => {
    if (phase !== 'quiz') return;
    const target = tokens[targetWordIdx]?.clean ?? '';
    setPicked(choice);
    setPhase('feedback');

    if (normalizeWord(choice) === normalizeWord(target)) {
      const ns = streak + 1;
      setStreak(ns);
      setBestStreak((b) => Math.max(b, ns));
      setCorrectCount((c) => c + 1);
      sound.correct(ns);
    } else {
      setStreak(0);
      sound.wrong();
    }
  };

  const handleNext = () => {
    if (idx + 1 < units.length) {
      setIdx((i) => i + 1);
      setPhase('ready');
      return;
    }

    const rawAcc = units.length ? Math.round((correctCount / units.length) * 100) : 100;
    const accuracy = Math.max(10, rawAcc - reFlashes * 5);
    const stars: 1 | 2 | 3 = accuracy >= 84 ? 3 : accuracy >= 55 ? 2 : 1;
    const durationSec = Math.max(5, Math.round((Date.now() - startRef.current) / 1000));
    const wpm = Math.round(
      (totalWordsFlashedRef.current / Math.max(1, totalFlashTimeRef.current)) * 60
    );
    const xpEarned = Math.round(35 + correctCount * 10 + (flashSec <= 2 ? 20 : 0));
    const detail = `${wpm} сл/мин`;

    updateBestRecord({ bestFlashWpm: wpm });

    if (onEmbeddedFinish) {
      onEmbeddedFinish({ accuracy, xpEarned, stars, durationSec, bestStreak, scoreDetail: detail });
      return;
    }

    recordSession({
      exerciseId: 'flash-phrase',
      exerciseTitle: 'Фотовспышка',
      skill: 'visual',
      textId: text.id,
      textTitle: text.title,
      accuracy,
      xpEarned,
      stars,
      durationSec,
      bestStreak,
      scoreDetail: detail,
    });

    setSummary({
      title: 'Молниеносный взгляд!',
      subtitle: `Фотовспышка · «${text.title}»`,
      accuracy,
      xpEarned,
      stars,
      durationSec,
      bestStreak,
      detailLabel: 'Темп вспышки',
      detailValue: detail,
    });
  };

  if (summary) {
    return (
      <ExerciseResultModal
        summary={summary}
        onRetry={() => {
          setSummary(null);
          setIdx(0);
          setCorrectCount(0);
          setReFlashes(0);
          setStreak(0);
          setBestStreak(0);
          totalWordsFlashedRef.current = 0;
          totalFlashTimeRef.current = 0;
          setPhase('ready');
          startRef.current = Date.now();
        }}
        onHome={onExit}
        primaryActionLabel={onSwitchText ? 'Другой текст' : undefined}
        onPrimaryAction={onSwitchText}
      />
    );
  }

  const targetTok = tokens[targetWordIdx];
  const isHit =
    picked !== null &&
    targetTok &&
    normalizeWord(picked) === normalizeWord(targetTok.clean);

  return (
    <div className="min-h-screen flex flex-col bg-vania-grid pb-16">
      <ExerciseHeader
        title={embeddedLabel ?? 'Фотовспышка'}
        subtitle={text.title}
        progress={((idx + (phase === 'feedback' ? 1 : 0.2)) / Math.max(1, units.length)) * 100}
        stepLabel={`${idx + 1} / ${units.length}`}
        streak={streak}
        accentColor="bg-cyan-600"
        onExit={onExit}
      />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 sm:py-10 flex flex-col justify-center gap-6">
        {/* Speed Slider */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] px-4 py-3">
          <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
            <Gauge className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            Длительность вспышки:
            <strong className="font-mono-num text-cyan-600 dark:text-cyan-400">
              {flashSec.toFixed(1)} сек
            </strong>
          </span>
          <input
            type="range"
            min={1.2}
            max={4.8}
            step={0.2}
            value={flashSec}
            onChange={(e) => setFlashSec(parseFloat(e.target.value))}
            className="w-36 sm:w-48 accent-cyan-600 cursor-pointer"
          />
        </div>

        {/* Tachistoscope Focus Frame */}
        <div className="relative overflow-hidden rounded-3xl bg-[#070a10] text-white border border-white/10 min-h-[260px] flex flex-col items-center justify-center p-6 sm:p-10 shadow-2xl text-center">
          {/* Corner camera reticle marks */}
          <span className="absolute top-4 left-4 w-5 h-5 border-t-2 border-l-2 border-cyan-400/60 rounded-tl-md" />
          <span className="absolute top-4 right-4 w-5 h-5 border-t-2 border-r-2 border-cyan-400/60 rounded-tr-md" />
          <span className="absolute bottom-4 left-4 w-5 h-5 border-b-2 border-l-2 border-cyan-400/60 rounded-bl-md" />
          <span className="absolute bottom-4 right-4 w-5 h-5 border-b-2 border-r-2 border-cyan-400/60 rounded-br-md" />

          <AnimatePresence mode="wait">
            {phase === 'ready' && (
              <motion.div
                key="ready"
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                className="space-y-5"
              >
                <div className="w-14 h-14 rounded-2xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 mx-auto flex items-center justify-center">
                  <Zap className="w-7 h-7" />
                </div>
                <div>
                  <p className="font-display font-bold text-xl sm:text-2xl">
                    Фраза #{idx + 1} готова
                  </p>
                  <p className="text-sm text-slate-400 mt-1">
                    Смотри в центр рамки — текст появится на {flashSec.toFixed(1)} сек!
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => triggerFlash(false)}
                  className="btn-tactile h-12 px-8 rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display font-extrabold text-base cursor-pointer"
                >
                  ⚡ Показать вспышку
                </button>
              </motion.div>
            )}

            {phase === 'flash' && (
              <motion.div
                key="flash"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.14 }}
                className="w-full space-y-6"
              >
                <p className="font-display font-bold text-2xl sm:text-3xl leading-snug tracking-tight text-white">
                  {currentLine}
                </p>
                {/* Live shrinking shutter bar */}
                <div className="w-48 h-1.5 rounded-full bg-white/15 mx-auto overflow-hidden">
                  <motion.div
                    className="h-full bg-cyan-400 rounded-full"
                    initial={{ width: '100%' }}
                    animate={{ width: '0%' }}
                    transition={{ duration: flashSec, ease: 'linear' }}
                  />
                </div>
              </motion.div>
            )}

            {(phase === 'quiz' || phase === 'feedback') && (
              <motion.div
                key="quiz"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full space-y-5"
              >
                <p className="text-xs font-bold uppercase tracking-widest text-cyan-300">
                  Какое слово было на месте пропуска?
                </p>
                <p className="font-display font-bold text-xl sm:text-2xl leading-relaxed flex flex-wrap items-center justify-center gap-x-2 gap-y-2">
                  {tokens.map((tok, i) => {
                    if (i !== targetWordIdx) {
                      return <span key={i}>{tok.raw}</span>;
                    }
                    if (phase === 'feedback') {
                      return (
                        <span key={i} className="inline-flex items-baseline">
                          <span>{tok.leading}</span>
                          <span
                            className={`px-3 py-0.5 rounded-xl font-extrabold ${
                              isHit ? 'bg-emerald-500 text-white' : 'bg-amber-400 text-slate-950'
                            }`}
                          >
                            {tok.clean}
                          </span>
                          <span>{tok.trailing}</span>
                        </span>
                      );
                    }
                    return (
                      <span
                        key={i}
                        className="px-4 py-0.5 rounded-xl border-2 border-dashed border-cyan-400 bg-cyan-500/20 text-cyan-200 font-mono-num"
                      >
                        {'?'.repeat(Math.min(5, Math.max(3, Math.ceil(tok.clean.length / 2))))}
                      </span>
                    );
                  })}
                </p>
                {phase === 'quiz' && (
                  <button
                    type="button"
                    onClick={() => triggerFlash(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-cyan-300 transition cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Мигнуть ещё раз (-5%)
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Options / Next button */}
        {(phase === 'quiz' || phase === 'feedback') && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              {options.map((opt) => {
                const isTarget =
                  targetTok && normalizeWord(opt) === normalizeWord(targetTok.clean);
                const isPicked = picked === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={phase === 'feedback'}
                    onClick={() => handleAnswer(opt)}
                    className={`btn-tactile h-14 px-4 rounded-2xl border-2 font-display font-bold text-base sm:text-lg transition cursor-pointer ${
                      phase === 'feedback'
                        ? isTarget
                          ? 'bg-emerald-500 border-emerald-600 text-white'
                          : isPicked
                            ? 'bg-rose-500 border-rose-600 text-white'
                            : 'bg-[var(--surface-card)] border-[var(--border-subtle)] opacity-45'
                        : 'bg-[var(--surface-card)] border-[var(--border-subtle)] hover:border-cyan-500 text-slate-900 dark:text-white'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {phase === 'feedback' && (
              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={handleNext}
                  className="btn-tactile btn-tactile-primary h-12 px-8 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-display font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  {idx + 1 < units.length ? 'Следующая вспышка' : 'Посмотреть итог'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
