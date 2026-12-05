import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Search, ShieldCheck, Sparkles } from 'lucide-react';
import type { TextItem } from '../../../types';
import {
  buildWordChoices,
  findPlausibleSwap,
  shuffleArray,
  tokenizeWords,
  type WordToken,
} from '../../../utils/textAnalysis';
import { sound } from '../../../utils/sound';
import { isSpeechSupported, speakText, stopSpeaking } from '../../../utils/speech';
import { useAppStore } from '../../../store/useAppStore';
import { ExerciseHeader } from '../../common/ExerciseHeader';
import {
  ExerciseResultModal,
  type ExerciseSummaryData,
} from '../../common/ExerciseResultModal';
import type { EmbeddedResult } from './WordOrderTrainer';

interface SwapEntry {
  globalIndex: number;
  original: string;
  fake: string;
  options: string[];
}

interface SwapDetectiveTrainerProps {
  text: TextItem;
  onExit: () => void;
  onSwitchText?: () => void;
  onEmbeddedFinish?: (res: EmbeddedResult) => void;
  embeddedLabel?: string;
}

export function SwapDetectiveTrainer({
  text,
  onExit,
  onSwitchText,
  onEmbeddedFinish,
  embeddedLabel,
}: SwapDetectiveTrainerProps) {
  const ageGroup = useAppStore((s) => s.ageGroup);
  const recordSession = useAppStore((s) => s.recordSession);

  const excerpt = useMemo(() => {
    const blocks = text.content.trim().split(/\n\s*\n+/);
    return blocks.slice(0, ageGroup === '6-8' ? 2 : 3).join('\n\n');
  }, [text.content, ageGroup]);

  const { lines, flatTokens } = useMemo(() => {
    const rawLines = excerpt.split('\n');
    const out: Array<{ tokens: WordToken[]; start: number }> = [];
    const flat: WordToken[] = [];
    for (const rl of rawLines) {
      const start = flat.length;
      const toks = rl.trim() ? tokenizeWords(rl) : [];
      out.push({ tokens: toks, start });
      flat.push(...toks);
    }
    return { lines: out, flatTokens: flat };
  }, [excerpt]);

  const [phase, setPhase] = useState<'study' | 'hunt'>('study');
  const [swaps, setSwaps] = useState<SwapEntry[]>([]);
  const [fixed, setFixed] = useState<Record<number, boolean>>({});
  const [selectedSwap, setSelectedSwap] = useState<SwapEntry | null>(null);
  const [falseTapIdx, setFalseTapIdx] = useState<number | null>(null);
  const [hintIdx, setHintIdx] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [summary, setSummary] = useState<ExerciseSummaryData | null>(null);
  const startRef = useRef(Date.now());

  const initSwaps = () => {
    const allWords = flatTokens.filter((t) => t.isWord).map((t) => t.clean);
    const desired = ageGroup === '6-8' ? 3 : ageGroup === '9-11' ? 4 : 5;
    const candidates = shuffleArray(
      flatTokens
        .map((t, i) => ({ t, i }))
        .filter(({ t }) => t.isWord && (t.clean.length >= 4 || /^\d{2,4}$/.test(t.clean)))
    );

    const chosen: SwapEntry[] = [];
    const usedPositions: number[] = [];

    for (const { t, i } of candidates) {
      if (chosen.length >= desired) break;
      // Avoid swapping two adjacent words for cleaner gameplay
      if (usedPositions.some((p) => Math.abs(p - i) <= 2)) continue;
      const fake = findPlausibleSwap(t.clean, text, allWords);
      if (!fake || fake.toLowerCase() === t.clean.toLowerCase()) continue;

      const baseOpts = buildWordChoices(t.clean, text, 4);
      const opts = baseOpts.includes(fake)
        ? baseOpts
        : shuffleArray([t.clean, fake, ...baseOpts.filter((o) => o !== t.clean).slice(0, 2)]);

      chosen.push({
        globalIndex: i,
        original: t.clean,
        fake,
        options: opts,
      });
      usedPositions.push(i);
    }

    setSwaps(chosen);
    setFixed({});
    setSelectedSwap(null);
    setHintIdx(null);
    setMistakes(0);
    setStreak(0);
    setBestStreak(0);
    setPhase('study');
    startRef.current = Date.now();
  };

  useEffect(() => {
    initSwaps();
    return () => stopSpeaking();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text.id, ageGroup]);

  const swapMap = useMemo(() => {
    const m = new Map<number, SwapEntry>();
    swaps.forEach((s) => m.set(s.globalIndex, s));
    return m;
  }, [swaps]);

  const fixedCount = Object.keys(fixed).length;
  const allFound = swaps.length > 0 && fixedCount === swaps.length;

  const handleWordClick = (gIdx: number) => {
    if (phase !== 'hunt' || allFound) return;
    if (fixed[gIdx]) return;
    const hit = swapMap.get(gIdx);
    if (hit) {
      sound.tap();
      setSelectedSwap(hit);
      setHintIdx(null);
    } else {
      sound.wrong();
      setMistakes((m) => m + 1);
      setStreak(0);
      setFalseTapIdx(gIdx);
      window.setTimeout(() => setFalseTapIdx(null), 460);
    }
  };

  const handlePickFix = (word: string) => {
    if (!selectedSwap) return;
    if (word.toLowerCase() === selectedSwap.original.toLowerCase()) {
      const ns = streak + 1;
      setStreak(ns);
      setBestStreak((b) => Math.max(b, ns));
      sound.match();
      const nextFixed = { ...fixed, [selectedSwap.globalIndex]: true };
      setFixed(nextFixed);
      setSelectedSwap(null);
    } else {
      setMistakes((m) => m + 1);
      setStreak(0);
      sound.wrong();
    }
  };

  const handleHint = () => {
    const remaining = swaps.find((s) => !fixed[s.globalIndex]);
    if (!remaining) return;
    sound.hint();
    setMistakes((m) => m + 1);
    setHintIdx(remaining.globalIndex);
    setSelectedSwap(remaining);
  };

  const finishSession = () => {
    const accuracy = Math.max(
      20,
      Math.min(100, Math.round((swaps.length / Math.max(swaps.length, swaps.length + mistakes)) * 100))
    );
    const stars: 1 | 2 | 3 = accuracy >= 85 ? 3 : accuracy >= 60 ? 2 : 1;
    const durationSec = Math.max(5, Math.round((Date.now() - startRef.current) / 1000));
    const xpEarned = Math.round(40 + swaps.length * 10 + accuracy * 0.4);
    const detail = `${swaps.length} подмен`;

    if (onEmbeddedFinish) {
      onEmbeddedFinish({ accuracy, xpEarned, stars, durationSec, bestStreak, scoreDetail: detail });
      return;
    }

    recordSession({
      exerciseId: 'swap-detective',
      exerciseTitle: 'Детектив подмен',
      skill: 'meaning',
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
      title: 'Дело раскрыто!',
      subtitle: `Детектив подмен · «${text.title}»`,
      accuracy,
      xpEarned,
      stars,
      durationSec,
      bestStreak,
      detailLabel: 'Раскрыто',
      detailValue: detail,
    });
  };

  if (summary) {
    return (
      <ExerciseResultModal
        summary={summary}
        onRetry={() => {
          setSummary(null);
          initSwaps();
        }}
        onHome={onExit}
        primaryActionLabel={onSwitchText ? 'Другой текст' : undefined}
        onPrimaryAction={onSwitchText}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-vania-grid pb-16">
      <ExerciseHeader
        title={embeddedLabel ?? 'Детектив подмен'}
        subtitle={text.title}
        progress={
          phase === 'study' ? 12 : swaps.length ? (fixedCount / swaps.length) * 100 : 100
        }
        stepLabel={phase === 'study' ? 'Изучение' : `${fixedCount} / ${swaps.length}`}
        streak={streak}
        accentColor="bg-amber-500"
        isSpeaking={isSpeaking}
        onToggleSpeak={
          isSpeechSupported() && phase === 'study'
            ? () => {
                if (isSpeaking) {
                  stopSpeaking();
                  setIsSpeaking(false);
                } else {
                  speakText(excerpt, {
                    onStart: () => setIsSpeaking(true),
                    onEnd: () => setIsSpeaking(false),
                  });
                }
              }
            : undefined
        }
        onHint={phase === 'hunt' && !allFound ? handleHint : undefined}
        hintLabel="Подсветить"
        onExit={() => {
          stopSpeaking();
          onExit();
        }}
      />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30">
            <Search className="w-3.5 h-3.5" />
            {phase === 'study'
              ? 'Внимательно запомни оригинал'
              : `Найди ${swaps.length - fixedCount} подменённых слов`}
          </span>
          {phase === 'hunt' && (
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Промахов: <strong className="font-mono-num">{mistakes}</strong>
            </span>
          )}
        </div>

        <AnimatePresence mode="wait">
          {phase === 'study' ? (
            <motion.div
              key="study"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-9 shadow-sm space-y-6"
            >
              <div className="space-y-2.5 text-lg sm:text-xl font-semibold leading-relaxed text-slate-800 dark:text-slate-100 whitespace-pre-line">
                {excerpt}
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)]">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  После нажатия мы незаметно заменим <strong>{swaps.length}</strong> слова на похожие!
                </p>
                <button
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    setIsSpeaking(false);
                    sound.tap();
                    setPhase('hunt');
                  }}
                  className="btn-tactile h-12 px-7 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-display font-bold text-sm sm:text-base flex items-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  Начать расследование!
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="hunt"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-5"
            >
              <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-9 shadow-sm">
                <div className="space-y-2.5 text-lg sm:text-xl font-semibold leading-[2.2]">
                  {lines.map((line, lIdx) => {
                    if (line.tokens.length === 0) return <div key={lIdx} className="h-3" />;
                    return (
                      <p key={lIdx} className="flex flex-wrap items-baseline gap-x-1 gap-y-1.5">
                        {line.tokens.map((tok, tIdx) => {
                          const gIdx = line.start + tIdx;
                          const swap = swapMap.get(gIdx);
                          const isFixed = Boolean(fixed[gIdx]);
                          const isSel = selectedSwap?.globalIndex === gIdx;
                          const isFalse = falseTapIdx === gIdx;
                          const isHint = hintIdx === gIdx;

                          const shownWord = swap && !isFixed ? swap.fake : tok.clean;

                          if (!tok.isWord) {
                            return <span key={gIdx}>{tok.raw}</span>;
                          }

                          return (
                            <span key={gIdx} className="inline-flex items-baseline">
                              <span>{tok.leading}</span>
                              <button
                                type="button"
                                onClick={() => handleWordClick(gIdx)}
                                className={`px-1.5 py-0.5 rounded-lg transition-all cursor-pointer ${
                                  isFixed
                                    ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-display font-bold ring-1 ring-emerald-400/50'
                                    : isSel || isHint
                                      ? 'bg-amber-200 dark:bg-amber-500/35 text-amber-950 dark:text-amber-100 font-display font-bold ring-2 ring-amber-500'
                                      : isFalse
                                        ? 'bg-rose-100 dark:bg-rose-500/25 text-rose-700 animate-vania-shake'
                                        : 'hover:bg-amber-100/70 dark:hover:bg-amber-500/20 text-slate-800 dark:text-slate-100'
                                }`}
                              >
                                {shownWord}
                              </button>
                              <span>{tok.trailing}</span>
                            </span>
                          );
                        })}
                      </p>
                    );
                  })}
                </div>
              </div>

              {/* Choice popover dock when a swapped word is caught */}
              <AnimatePresence mode="wait">
                {selectedSwap && (
                  <motion.div
                    key={selectedSwap.globalIndex}
                    initial={{ opacity: 0, y: 14, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10 }}
                    className="sticky bottom-4 z-20 rounded-3xl bg-[#0c1018] text-white border border-amber-400/40 p-5 shadow-2xl space-y-3"
                  >
                    <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-400">
                      <ShieldCheck className="w-4 h-4" />
                      Подмена поймана! «{selectedSwap.fake}» — какое слово было в оригинале?
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {selectedSwap.options.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => handlePickFix(opt)}
                          className="btn-tactile h-11 px-3 rounded-xl bg-white/10 hover:bg-amber-500 hover:text-slate-950 border border-white/15 font-display font-bold text-sm transition cursor-pointer"
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}

                {allFound && (
                  <motion.div
                    key="done"
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="rounded-3xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 p-6 text-center space-y-3"
                  >
                    <p className="font-display font-extrabold text-xl text-emerald-800 dark:text-emerald-200 flex items-center justify-center gap-2">
                      <CheckCircle2 className="w-6 h-6" />
                      Все {swaps.length} подмен найдены и исправлены!
                    </p>
                    <button
                      type="button"
                      onClick={finishSession}
                      className="btn-tactile btn-tactile-emerald h-12 px-8 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-bold cursor-pointer"
                    >
                      Забрать награду →
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
