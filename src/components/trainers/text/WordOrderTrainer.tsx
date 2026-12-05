import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Undo2,
} from 'lucide-react';
import type { TextItem } from '../../../types';
import {
  getTrapWords,
  normalizeWord,
  shuffleDistinct,
  splitIntoUnits,
  tokenizeWords,
} from '../../../utils/textAnalysis';
import { sound } from '../../../utils/sound';
import { isSpeechSupported, speakText, stopSpeaking } from '../../../utils/speech';
import { useAppStore } from '../../../store/useAppStore';
import { ExerciseHeader } from '../../common/ExerciseHeader';
import {
  ExerciseResultModal,
  type ExerciseSummaryData,
} from '../../common/ExerciseResultModal';

interface Chip {
  id: string;
  label: string;
  norm: string;
  isTrap: boolean;
}

export interface EmbeddedResult {
  accuracy: number;
  xpEarned: number;
  stars: 1 | 2 | 3;
  durationSec: number;
  bestStreak: number;
  scoreDetail?: string;
}

interface WordOrderTrainerProps {
  text: TextItem;
  maxUnits?: number;
  onExit: () => void;
  onSwitchText?: () => void;
  onEmbeddedFinish?: (res: EmbeddedResult) => void;
  embeddedLabel?: string;
}

export function WordOrderTrainer({
  text,
  maxUnits,
  onExit,
  onSwitchText,
  onEmbeddedFinish,
  embeddedLabel,
}: WordOrderTrainerProps) {
  const ageGroup = useAppStore((s) => s.ageGroup);
  const recordSession = useAppStore((s) => s.recordSession);

  const units = useMemo(() => {
    const all = splitIntoUnits(text).filter(
      (u) => tokenizeWords(u).filter((t) => t.isWord).length >= 2
    );
    const limit = maxUnits ?? Math.min(all.length, ageGroup === '6-8' ? 5 : 8);
    return all.slice(0, Math.max(1, limit));
  }, [text, maxUnits, ageGroup]);

  const [withTraps, setWithTraps] = useState(ageGroup === '12-15');
  const [studyAsColumn, setStudyAsColumn] = useState(true);
  const [unitIdx, setUnitIdx] = useState(0);
  const [phase, setPhase] = useState<'study' | 'build' | 'checked'>('study');
  const [studyLeft, setStudyLeft] = useState(6);
  const [studyTotal, setStudyTotal] = useState(6);
  const [placed, setPlaced] = useState<Chip[]>([]);
  const [bank, setBank] = useState<Chip[]>([]);
  const [peeking, setPeeking] = useState(false);
  const [wrongShake, setWrongShake] = useState(false);
  const [lastCorrect, setLastCorrect] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const [correctUnits, setCorrectUnits] = useState(0);
  const [totalWordsChecked, setTotalWordsChecked] = useState(0);
  const [correctWordsCount, setCorrectWordsCount] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [summary, setSummary] = useState<ExerciseSummaryData | null>(null);
  const startTsRef = useRef(Date.now());

  const currentLine = units[unitIdx] ?? '';
  const targetTokens = useMemo(
    () => tokenizeWords(currentLine).filter((t) => t.isWord),
    [currentLine]
  );

  // Initialize study timer on each unit change
  useEffect(() => {
    if (summary) return;
    stopSpeaking();
    setIsSpeaking(false);
    const baseSec = ageGroup === '6-8' ? 4 : ageGroup === '9-11' ? 3 : 2.5;
    const dur = Math.min(12, Math.max(4, Math.round(baseSec + targetTokens.length * 0.55)));
    setStudyTotal(dur);
    setStudyLeft(dur);
    setPhase('study');
    setPlaced([]);
    setBank([]);
    setPeeking(false);
    setLastCorrect(false);
  }, [unitIdx, text.id, ageGroup, targetTokens.length, summary]);

  useEffect(() => () => stopSpeaking(), []);

  // Countdown during study phase
  useEffect(() => {
    if (phase !== 'study' || summary) return;
    const t = window.setInterval(() => {
      setStudyLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(t);
          enterBuildPhase();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, unitIdx, withTraps, summary]);

  const enterBuildPhase = () => {
    const realChips: Chip[] = targetTokens.map((tok, i) => ({
      id: `w_${unitIdx}_${i}`,
      label: tok.raw,
      norm: normalizeWord(tok.clean),
      isTrap: false,
    }));

    const trapCount = withTraps ? (targetTokens.length >= 6 ? 2 : 1) : 0;
    const trapChips: Chip[] = getTrapWords(currentLine, text, trapCount).map((w, i) => ({
      id: `trap_${unitIdx}_${i}`,
      label: w,
      norm: normalizeWord(w),
      isTrap: true,
    }));

    const mixed = shuffleDistinct([...realChips, ...trapChips], (c) => c.norm);
    setBank(mixed);
    setPlaced([]);
    setPhase('build');
    sound.tap();
  };

  // Keyboard Backspace undo & Enter check
  useEffect(() => {
    if (phase !== 'build') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Backspace' && placed.length > 0) {
        e.preventDefault();
        const last = placed[placed.length - 1];
        handleRemoveChip(last);
      } else if (e.key === 'Enter' && placed.length === targetTokens.length) {
        e.preventDefault();
        handleCheck();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, placed, bank, targetTokens.length]);

  const handlePickChip = (chip: Chip) => {
    if (phase !== 'build') return;
    if (placed.length >= targetTokens.length) return;
    sound.tap();
    setBank((b) => b.filter((c) => c.id !== chip.id));
    setPlaced((p) => [...p, chip]);
  };

  const handleRemoveChip = (chip: Chip) => {
    if (phase !== 'build') return;
    sound.popBack();
    setPlaced((p) => p.filter((c) => c.id !== chip.id));
    setBank((b) => [...b, chip]);
  };

  const handleClear = () => {
    if (phase !== 'build' || placed.length === 0) return;
    sound.popBack();
    setBank((b) => [...b, ...placed]);
    setPlaced([]);
  };

  const handleHint = () => {
    if (phase !== 'build') return;
    // Find first mismatched or unfilled slot
    let slot = 0;
    while (
      slot < placed.length &&
      placed[slot].norm === normalizeWord(targetTokens[slot].clean) &&
      !placed[slot].isTrap
    ) {
      slot++;
    }
    if (slot >= targetTokens.length) return;

    const neededNorm = normalizeWord(targetTokens[slot].clean);
    // Return everything from `slot` onward back to bank first
    const kept = placed.slice(0, slot);
    const returned = placed.slice(slot);
    const pool = [...bank, ...returned];

    const matchChip =
      pool.find((c) => !c.isTrap && c.norm === neededNorm) ??
      pool.find((c) => c.norm === neededNorm);
    if (!matchChip) return;

    sound.hint();
    setHintsUsed((h) => h + 1);
    setPlaced([...kept, matchChip]);
    setBank(pool.filter((c) => c.id !== matchChip.id));
  };

  const handlePeek = () => {
    if (phase !== 'build' || peeking) return;
    sound.hint();
    setHintsUsed((h) => h + 1);
    setPeeking(true);
    window.setTimeout(() => setPeeking(false), 1800);
  };

  const handleCheck = () => {
    if (placed.length === 0) return;
    let rightInLine = 0;
    targetTokens.forEach((tok, i) => {
      if (placed[i] && placed[i].norm === normalizeWord(tok.clean) && !placed[i].isTrap) {
        rightInLine++;
      }
    });

    const isPerfect =
      rightInLine === targetTokens.length && placed.length === targetTokens.length;

    setTotalWordsChecked((n) => n + targetTokens.length);
    setCorrectWordsCount((n) => n + rightInLine);
    setLastCorrect(isPerfect);
    setPhase('checked');

    if (isPerfect) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setBestStreak((b) => Math.max(b, nextStreak));
      setCorrectUnits((u) => u + 1);
      sound.correct(nextStreak);
    } else {
      setStreak(0);
      setWrongShake(true);
      sound.wrong();
      window.setTimeout(() => setWrongShake(false), 380);
    }
  };

  const handleRetryLine = () => {
    const all = [...placed, ...bank];
    setPlaced([]);
    setBank(shuffleDistinct(all, (c) => c.norm));
    setPhase('build');
    sound.tap();
  };

  const handleNext = () => {
    if (unitIdx + 1 < units.length) {
      setUnitIdx((i) => i + 1);
      return;
    }

    // Finish session
    const rawAcc =
      totalWordsChecked > 0
        ? Math.round((correctWordsCount / totalWordsChecked) * 100)
        : 100;
    const hintPenalty = Math.min(20, hintsUsed * 3);
    const accuracy = Math.max(10, Math.min(100, rawAcc - hintPenalty));
    const stars: 1 | 2 | 3 = accuracy >= 88 ? 3 : accuracy >= 62 ? 2 : 1;
    const durationSec = Math.max(5, Math.round((Date.now() - startTsRef.current) / 1000));
    const xpEarned = Math.round(
      35 + accuracy * 0.45 + bestStreak * 6 + (withTraps ? 20 : 0)
    );
    const scoreDetail = `${correctUnits}/${units.length} строк`;

    if (onEmbeddedFinish) {
      onEmbeddedFinish({ accuracy, xpEarned, stars, durationSec, bestStreak, scoreDetail });
      return;
    }

    recordSession({
      exerciseId: 'word-order',
      exerciseTitle: 'Конструктор слов',
      skill: 'structure',
      textId: text.id,
      textTitle: text.title,
      accuracy,
      xpEarned,
      stars,
      durationSec,
      bestStreak,
      scoreDetail,
    });

    setSummary({
      title: stars === 3 ? 'Строки собраны идеально!' : 'Отличная работа!',
      subtitle: `Конструктор слов · «${text.title}»`,
      accuracy,
      xpEarned,
      stars,
      durationSec,
      bestStreak,
      detailLabel: 'Без ошибок',
      detailValue: scoreDetail,
    });
  };

  const handleRestartAll = () => {
    setSummary(null);
    setUnitIdx(0);
    setCorrectUnits(0);
    setTotalWordsChecked(0);
    setCorrectWordsCount(0);
    setHintsUsed(0);
    setStreak(0);
    setBestStreak(0);
    startTsRef.current = Date.now();
  };

  const toggleSpeak = () => {
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
    } else {
      speakText(currentLine, {
        rate: ageGroup === '6-8' ? 0.88 : 0.96,
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      });
    }
  };

  if (summary) {
    return (
      <ExerciseResultModal
        summary={summary}
        onRetry={handleRestartAll}
        onHome={onExit}
        primaryActionLabel={onSwitchText ? 'Другой текст' : undefined}
        onPrimaryAction={onSwitchText}
      />
    );
  }

  const progress =
    ((unitIdx + (phase === 'checked' ? 1 : 0.25)) / Math.max(1, units.length)) * 100;
  const ringCircumference = 2 * Math.PI * 24;
  const ringOffset =
    ringCircumference * (1 - studyLeft / Math.max(1, studyTotal));

  return (
    <div className="min-h-screen flex flex-col bg-vania-grid pb-16">
      <ExerciseHeader
        title={embeddedLabel ?? 'Конструктор слов'}
        subtitle={text.title}
        progress={progress}
        stepLabel={`${unitIdx + 1} / ${units.length}`}
        streak={streak}
        accentColor="bg-blue-600"
        isSpeaking={isSpeaking}
        onToggleSpeak={isSpeechSupported() ? toggleSpeak : undefined}
        onHint={phase === 'build' ? handleHint : undefined}
        hintLabel="Слово"
        onExit={() => {
          stopSpeaking();
          onExit();
        }}
      />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 sm:py-10 flex flex-col justify-between gap-6">
        {/* Top control strip */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/15 px-3 py-1 rounded-full border border-blue-200 dark:border-blue-500/30">
            {phase === 'study'
              ? 'Шаг 1 · Запомни порядок слов'
              : phase === 'build'
                ? 'Шаг 2 · Собери строку из слов'
                : lastCorrect
                  ? 'Верно! Точно в цель'
                  : 'Сравни с оригиналом'}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setWithTraps((v) => !v)}
              className={`px-3 py-1 rounded-full text-xs font-bold border flex items-center gap-1.5 transition cursor-pointer ${
                withTraps
                  ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/40 text-amber-700 dark:text-amber-300'
                  : 'bg-[var(--surface-card)] border-[var(--border-subtle)] text-slate-500 dark:text-slate-400'
              }`}
              title="Добавлять лишние слова-ловушки"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Ловушки: {withTraps ? 'ВКЛ' : 'ВЫКЛ'}
            </button>

            {onSwitchText && !onEmbeddedFinish && (
              <button
                type="button"
                onClick={onSwitchText}
                className="px-3 py-1 rounded-full text-xs font-bold bg-[var(--surface-card)] border border-[var(--border-subtle)] text-slate-600 dark:text-slate-300 hover:border-blue-400 transition cursor-pointer"
              >
                Сменить текст
              </button>
            )}
          </div>
        </div>

        {/* Main animated workspace */}
        <AnimatePresence mode="wait">
          {phase === 'study' ? (
            <motion.section
              key={`study-${unitIdx}`}
              initial={{ opacity: 0, y: 18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -14, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-10 shadow-lg text-center space-y-6"
            >
              {/* Circular countdown */}
              <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
                <svg className="w-16 h-16 -rotate-90" viewBox="0 0 56 56">
                  <circle
                    cx="28"
                    cy="28"
                    r="24"
                    fill="none"
                    className="stroke-slate-200 dark:stroke-slate-800"
                    strokeWidth="4"
                  />
                  <circle
                    cx="28"
                    cy="28"
                    r="24"
                    fill="none"
                    className="stroke-blue-600 transition-all duration-1000 ease-linear"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                  />
                </svg>
                <span className="absolute font-mono-num font-extrabold text-lg text-blue-600 dark:text-blue-400">
                  {studyLeft}
                </span>
              </div>

              <div className="flex items-center justify-center gap-2">
                <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
                  Запомни порядок слов
                </p>
                <button
                  type="button"
                  onClick={() => setStudyAsColumn((v) => !v)}
                  className="px-2.5 py-1 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:border-blue-400 cursor-pointer"
                >
                  {studyAsColumn ? 'Вид: Столбиком' : 'Вид: В строку'}
                </button>
              </div>

              {/* Highlighted word tokens — vertical numbered column OR inline sentence */}
              {studyAsColumn ? (
                <div className="max-w-xs mx-auto flex flex-col gap-2 py-1 text-left">
                  {targetTokens.map((tok, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.04 }}
                      className="flex items-center gap-3 px-4 py-2 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)]"
                    >
                      <span className="w-7 h-7 rounded-lg bg-blue-600 text-white font-mono-num font-extrabold text-xs flex items-center justify-center shrink-0">
                        {i + 1}
                      </span>
                      <span className="font-display font-bold text-lg sm:text-xl text-slate-900 dark:text-white">
                        {tok.raw}
                      </span>
                    </motion.div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 py-2">
                  {targetTokens.map((tok, i) => (
                    <motion.span
                      key={i}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.045 }}
                      className="px-3 py-1.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] font-display font-bold text-lg sm:text-2xl text-slate-900 dark:text-white"
                    >
                      {tok.raw}
                    </motion.span>
                  ))}
                </div>
              )}

              <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={enterBuildPhase}
                  className="btn-tactile btn-tactile-primary h-12 px-7 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-display font-bold text-sm sm:text-base flex items-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  Запомнил! Перемешать
                </button>
              </div>
            </motion.section>
          ) : (
            <motion.section
              key={`build-${unitIdx}`}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="space-y-5"
            >
              {/* Quick peek overlay banner */}
              <AnimatePresence>
                {peeking && (
                  <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="rounded-2xl bg-slate-900 text-white px-5 py-3 text-center font-display font-bold text-base sm:text-lg shadow-lg"
                  >
                    👀 {currentLine}
                  </motion.div>
                )}
              </AnimatePresence>

              <LayoutGroup id={`wo-${unitIdx}`}>
                {/* Answer Drop Zone */}
                <div
                  className={`rounded-3xl bg-[var(--surface-card)] border-2 p-5 sm:p-7 min-h-[144px] flex flex-col justify-between transition-colors ${
                    wrongShake ? 'animate-vania-shake' : ''
                  } ${
                    phase === 'checked'
                      ? lastCorrect
                        ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-500/10'
                        : 'border-rose-400 bg-rose-50/30 dark:bg-rose-500/10'
                      : 'border-dashed border-slate-300 dark:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-bold text-slate-400 mb-3">
                    <span>
                      Твой ответ ({placed.length} из {targetTokens.length} слов)
                    </span>
                    {phase === 'build' && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handlePeek}
                          className="inline-flex items-center gap-1 text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Подсмотреть
                        </button>
                        {placed.length > 0 && (
                          <button
                            type="button"
                            onClick={handleClear}
                            className="inline-flex items-center gap-1 text-slate-500 hover:text-rose-600 cursor-pointer"
                          >
                            <Undo2 className="w-3.5 h-3.5" />
                            Сбросить
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 min-h-[56px]">
                    {placed.length === 0 && (
                      <span className="text-sm text-slate-400 italic">
                        Нажимай на слова ниже, чтобы выстроить предложение по порядку…
                      </span>
                    )}
                    {placed.map((chip, idx) => {
                      const expected = targetTokens[idx];
                      const isRightSlot =
                        expected &&
                        chip.norm === normalizeWord(expected.clean) &&
                        !chip.isTrap;
                      return (
                        <motion.button
                          layoutId={chip.id}
                          key={chip.id}
                          type="button"
                          onClick={() => handleRemoveChip(chip)}
                          disabled={phase === 'checked'}
                          transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                          className={`btn-tactile px-3.5 py-2 rounded-xl border font-display font-bold text-base sm:text-lg cursor-pointer ${
                            phase === 'checked'
                              ? isRightSlot
                                ? 'bg-emerald-500 border-emerald-600 text-white'
                                : 'bg-rose-500 border-rose-600 text-white'
                              : 'bg-blue-600 border-blue-700 text-white hover:bg-blue-700'
                          }`}
                        >
                          {chip.label}
                        </motion.button>
                      );
                    })}

                    {/* Subtle ghost slot dots for remaining words */}
                    {phase === 'build' &&
                      Array.from({
                        length: Math.max(0, targetTokens.length - placed.length),
                      }).map((_, i) => (
                        <span
                          key={`ghost-${i}`}
                          className="h-10 w-12 sm:w-16 rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-700/80 bg-[var(--surface-subtle)]/50"
                        />
                      ))}
                  </div>

                  {/* Show authentic reference when checked with errors */}
                  {phase === 'checked' && !lastCorrect && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="mt-4 pt-3 border-t border-rose-200 dark:border-rose-500/30 text-left"
                    >
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                        Правильный порядок:
                      </span>
                      <p className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white mt-0.5">
                        {currentLine}
                      </p>
                    </motion.div>
                  )}
                </div>

                {/* Shuffled Word Bank */}
                <div className="rounded-3xl bg-[var(--surface-subtle)]/75 border border-[var(--border-subtle)] p-5 sm:p-6">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400 mb-3">
                    <span>Перемешанные слова</span>
                    {withTraps && (
                      <span className="text-amber-600 dark:text-amber-400">
                        Осторожно: есть лишние слова-ловушки!
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2.5 min-h-[56px]">
                    {bank.map((chip) => (
                      <motion.button
                        layoutId={chip.id}
                        key={chip.id}
                        type="button"
                        onClick={() => handlePickChip(chip)}
                        disabled={phase === 'checked' || placed.length >= targetTokens.length}
                        transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                        className="btn-tactile px-4 py-2.5 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] hover:border-blue-400 font-display font-bold text-base sm:text-lg text-slate-800 dark:text-slate-100 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                      >
                        {chip.label}
                      </motion.button>
                    ))}
                    {bank.length === 0 && (
                      <span className="text-xs font-semibold text-slate-400">
                        Все слова расставлены — нажми «Проверить»!
                      </span>
                    )}
                  </div>
                </div>
              </LayoutGroup>
            </motion.section>
          )}
        </AnimatePresence>

        {/* Bottom CTA Action Bar */}
        <div className="flex items-center justify-center gap-3 pt-2">
          {phase === 'build' && (
            <button
              type="button"
              onClick={handleCheck}
              disabled={placed.length < targetTokens.length}
              className="btn-tactile btn-tactile-emerald h-13 px-9 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-bold text-base disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 cursor-pointer"
            >
              <CheckCircle2 className="w-5 h-5" />
              Проверить
            </button>
          )}

          {phase === 'checked' && (
            <>
              {!lastCorrect && (
                <button
                  type="button"
                  onClick={handleRetryLine}
                  className="btn-tactile h-12 px-5 rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] font-display font-bold text-sm flex items-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Собрать снова
                </button>
              )}
              <button
                type="button"
                onClick={handleNext}
                className="btn-tactile btn-tactile-primary h-12 px-8 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-display font-bold text-base flex items-center gap-2 cursor-pointer"
              >
                {unitIdx + 1 < units.length ? 'Следующая строка' : 'Завершить'}
                <ArrowRight className="w-5 h-5" />
              </button>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
