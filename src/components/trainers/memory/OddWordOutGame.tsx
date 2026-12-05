import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Brain,
  CheckCircle2,
  Eye,
  Timer,
  Trophy,
  XCircle,
} from 'lucide-react';
import {
  ODD_WORD_SEMANTIC,
  ODD_WORD_SIMILAR,
  type SemanticOddSet,
  type SimilarWordPair,
} from '../../../data/oddWords';
import { shuffleArray } from '../../../utils/textAnalysis';
import { sound } from '../../../utils/sound';
import { useAppStore } from '../../../store/useAppStore';
import { ExerciseHeader } from '../../common/ExerciseHeader';
import {
  ExerciseResultModal,
  type ExerciseSummaryData,
} from '../../common/ExerciseResultModal';
import type { EmbeddedResult } from '../text/WordOrderTrainer';

interface OddWordOutGameProps {
  onExit: () => void;
  onEmbeddedFinish?: (res: EmbeddedResult) => void;
  embeddedLabel?: string;
}

interface GridWordTile {
  idx: number;
  word: string;
  isOdd: boolean;
}

const TOTAL_ROUNDS = 10;

/** Highlights the exact letter(s) where `odd` differs from `base` */
function renderHighlightedDiff(odd: string, base: string) {
  const chars = Array.from(odd);
  const baseChars = Array.from(base);
  return (
    <span>
      {chars.map((ch, i) => {
        const differs = baseChars[i] !== ch;
        return (
          <span
            key={i}
            className={
              differs
                ? 'underline decoration-2 underline-offset-4 text-amber-200 font-black'
                : ''
            }
          >
            {ch}
          </span>
        );
      })}
    </span>
  );
}

export function OddWordOutGame({
  onExit,
  onEmbeddedFinish,
  embeddedLabel,
}: OddWordOutGameProps) {
  const ageGroup = useAppStore((s) => s.ageGroup);
  const bestAvgMs = useAppStore((s) => s.bestRecords.oddWordBestAvgMs);
  const updateBestRecord = useAppStore((s) => s.updateBestRecord);
  const recordSession = useAppStore((s) => s.recordSession);

  const [subMode, setSubMode] = useState<'similar' | 'semantic'>('similar');
  const [roundIdx, setRoundIdx] = useState(0);
  const [phase, setPhase] = useState<'play' | 'feedback'>('play');
  const [pickedIndices, setPickedIndices] = useState<number[]>([]);
  const [wrongIdx, setWrongIdx] = useState<number | null>(null);
  const [roundMistake, setRoundMistake] = useState(false);

  const [perfectRounds, setPerfectRounds] = useState(0);
  const [reactionTimes, setReactionTimes] = useState<number[]>([]);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [summary, setSummary] = useState<ExerciseSummaryData | null>(null);

  const startSessionRef = useRef(Date.now());
  const roundStartRef = useRef(performance.now());

  const effectiveAge = ageGroup === 'all' ? '9-11' : ageGroup;

  // Build deck of 10 rounds for current subMode & age
  const [similarRounds, setSimilarRounds] = useState<
    Array<{ pair: SimilarWordPair; tiles: GridWordTile[]; cols: number; oddCount: number }>
  >([]);
  const [semanticRounds, setSemanticRounds] = useState<
    Array<{ item: SemanticOddSet; words: string[] }>
  >([]);

  const initGame = (mode = subMode) => {
    startSessionRef.current = Date.now();
    roundStartRef.current = performance.now();
    setRoundIdx(0);
    setPhase('play');
    setPickedIndices([]);
    setWrongIdx(null);
    setRoundMistake(false);
    setPerfectRounds(0);
    setReactionTimes([]);
    setStreak(0);
    setBestStreak(0);
    setSummary(null);

    if (mode === 'similar') {
      const filtered =
        ageGroup === 'all'
          ? [
              ...ODD_WORD_SIMILAR['6-8'],
              ...ODD_WORD_SIMILAR['9-11'],
              ...ODD_WORD_SIMILAR['12-15'],
            ]
          : ODD_WORD_SIMILAR[effectiveAge];
      const picked = shuffleArray(filtered).slice(0, TOTAL_ROUNDS);
      const built = picked.map((pair, r) => {
        // Scale grid gently across 10 rounds & by age
        const cols =
          effectiveAge === '6-8'
            ? r < 5
              ? 3
              : 4
            : effectiveAge === '9-11'
              ? r < 4
                ? 4
                : 5
              : 5;
        const rows = effectiveAge === '6-8' ? 3 : r < 6 ? 4 : 5;
        const total = cols * rows;
        const oddCount = effectiveAge === '12-15' && r >= 7 ? 2 : 1;
        const indices = shuffleArray(Array.from({ length: total }, (_, i) => i));
        const oddSet = new Set(indices.slice(0, oddCount));
        const tiles: GridWordTile[] = Array.from({ length: total }, (_, idx) => ({
          idx,
          word: oddSet.has(idx) ? pair.odd : pair.base,
          isOdd: oddSet.has(idx),
        }));
        return { pair, tiles, cols, oddCount };
      });
      setSimilarRounds(built);
    } else {
      const filtered =
        ageGroup === 'all'
          ? [
              ...ODD_WORD_SEMANTIC['6-8'],
              ...ODD_WORD_SEMANTIC['9-11'],
              ...ODD_WORD_SEMANTIC['12-15'],
            ]
          : ODD_WORD_SEMANTIC[effectiveAge];
      const picked = shuffleArray(filtered).slice(0, TOTAL_ROUNDS);
      setSemanticRounds(
        picked.map((item) => ({
          item,
          words: shuffleArray([...item.common, item.odd]),
        }))
      );
    }
  };

  useEffect(() => {
    initGame(subMode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subMode, ageGroup]);

  const currentSimilar = similarRounds[roundIdx];
  const currentSemantic = semanticRounds[roundIdx];
  const roundCount =
    subMode === 'similar' ? similarRounds.length || TOTAL_ROUNDS : semanticRounds.length || TOTAL_ROUNDS;

  const avgMs = useMemo(() => {
    if (reactionTimes.length === 0) return 0;
    return Math.round(reactionTimes.reduce((a, b) => a + b, 0) / reactionTimes.length);
  }, [reactionTimes]);

  const finishGame = (finalPerfect: number, times: number[], finalBestStreak: number) => {
    const accuracy = Math.round((finalPerfect / roundCount) * 100);
    const meanMs =
      times.length > 0 ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : 3000;
    const stars: 1 | 2 | 3 =
      accuracy >= 85 && meanMs <= 4800 ? 3 : accuracy >= 60 ? 2 : 1;
    const durationSec = Math.max(5, Math.round((Date.now() - startSessionRef.current) / 1000));
    const xpEarned = Math.round(30 + finalPerfect * 10 + finalBestStreak * 6 + (stars === 3 ? 25 : 0));
    const detail = `${(meanMs / 1000).toFixed(2)}с / сл.`;

    if (subMode === 'similar' && accuracy >= 70) {
      updateBestRecord({ oddWordBestAvgMs: meanMs });
    }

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
      exerciseId: 'odd-word-out',
      exerciseTitle:
        subMode === 'similar' ? 'Лишнее среди одинаковых' : 'Лишнее по смыслу',
      skill: 'visual',
      accuracy,
      xpEarned,
      stars,
      durationSec,
      bestStreak: finalBestStreak,
      scoreDetail: detail,
    });

    setSummary({
      title: accuracy >= 90 ? 'Орлиный глаз!' : 'Внимание прокачано!',
      subtitle:
        subMode === 'similar'
          ? 'Найди лишнее слово · среди одинаковых'
          : 'Найди лишнее слово · по смыслу',
      accuracy,
      xpEarned,
      stars,
      durationSec,
      bestStreak: finalBestStreak,
      detailLabel: 'Ср. реакция',
      detailValue: `${(meanMs / 1000).toFixed(2)}с`,
    });
  };

  const advanceRound = (nextPerfect: number, nextTimes: number[], nextBestStreak: number) => {
    if (roundIdx + 1 >= roundCount) {
      finishGame(nextPerfect, nextTimes, nextBestStreak);
    } else {
      setRoundIdx((r) => r + 1);
      setPhase('play');
      setPickedIndices([]);
      setWrongIdx(null);
      setRoundMistake(false);
      roundStartRef.current = performance.now();
    }
  };

  const handleSimilarTap = (tile: GridWordTile) => {
    if (phase !== 'play' || !currentSimilar) return;
    if (pickedIndices.includes(tile.idx)) return;

    if (tile.isOdd) {
      const nextPicked = [...pickedIndices, tile.idx];
      setPickedIndices(nextPicked);
      if (nextPicked.length >= currentSimilar.oddCount) {
        const dt = Math.round(performance.now() - roundStartRef.current);
        const nextTimes = [...reactionTimes, dt];
        setReactionTimes(nextTimes);
        sound.match();
        const nextPerfect = roundMistake ? perfectRounds : perfectRounds + 1;
        const nextStreak = roundMistake ? 0 : streak + 1;
        const nextBest = Math.max(bestStreak, nextStreak);
        setPerfectRounds(nextPerfect);
        setStreak(nextStreak);
        setBestStreak(nextBest);
        setPhase('feedback');
        window.setTimeout(() => {
          advanceRound(nextPerfect, nextTimes, nextBest);
        }, 900);
      } else {
        sound.tap();
      }
    } else {
      sound.wrong();
      setRoundMistake(true);
      setStreak(0);
      setWrongIdx(tile.idx);
      window.setTimeout(() => setWrongIdx(null), 320);
    }
  };

  const handleSemanticTap = (word: string, idx: number) => {
    if (phase !== 'play' || !currentSemantic) return;
    const isOdd = word === currentSemantic.item.odd;
    if (isOdd) {
      const dt = Math.round(performance.now() - roundStartRef.current);
      const nextTimes = [...reactionTimes, dt];
      setReactionTimes(nextTimes);
      setPickedIndices([idx]);
      sound.match();
      const nextPerfect = roundMistake ? perfectRounds : perfectRounds + 1;
      const nextStreak = roundMistake ? 0 : streak + 1;
      const nextBest = Math.max(bestStreak, nextStreak);
      setPerfectRounds(nextPerfect);
      setStreak(nextStreak);
      setBestStreak(nextBest);
      setPhase('feedback');
    } else {
      sound.wrong();
      setRoundMistake(true);
      setStreak(0);
      setWrongIdx(idx);
      window.setTimeout(() => setWrongIdx(null), 320);
    }
  };

  if (summary) {
    return (
      <ExerciseResultModal
        summary={summary}
        onRetry={() => initGame(subMode)}
        onHome={onExit}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-vania-grid pb-16">
      <ExerciseHeader
        title={embeddedLabel ?? 'Найди лишнее слово'}
        subtitle={
          subMode === 'similar'
            ? 'Отыщи слово с другой буквой среди одинаковых'
            : 'Найди слово, которое не подходит по смыслу'
        }
        progress={((roundIdx + (phase === 'feedback' ? 1 : 0)) / roundCount) * 100}
        stepLabel={`${roundIdx + 1} / ${roundCount}`}
        streak={streak}
        accentColor="bg-orange-600"
        extraRight={
          <div className="hidden sm:flex items-center gap-2 text-xs font-mono-num font-bold">
            {avgMs > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] text-slate-600 dark:text-slate-300">
                <Timer className="w-3.5 h-3.5 text-orange-500" />
                {(avgMs / 1000).toFixed(2)}с
              </span>
            )}
            {bestAvgMs !== null && subMode === 'similar' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300">
                <Trophy className="w-3.5 h-3.5" />
                {(bestAvgMs / 1000).toFixed(2)}с
              </span>
            )}
          </div>
        }
        onExit={onExit}
      />

      <main className="flex-1 max-w-4xl w-full mx-auto px-3 sm:px-6 py-6 space-y-5">
        {/* Sub-mode switcher */}
        <div className="flex justify-center">
          <div className="flex items-center gap-1 p-1 rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                sound.tap();
                setSubMode('similar');
              }}
              className={`px-4 py-2 rounded-xl flex items-center gap-1.5 transition cursor-pointer ${
                subMode === 'similar'
                  ? 'bg-orange-600 text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              Среди одинаковых
            </button>
            <button
              type="button"
              onClick={() => {
                sound.tap();
                setSubMode('semantic');
              }}
              className={`px-4 py-2 rounded-xl flex items-center gap-1.5 transition cursor-pointer ${
                subMode === 'semantic'
                  ? 'bg-orange-600 text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Brain className="w-3.5 h-3.5" />
              Лишнее по смыслу
            </button>
          </div>
        </div>

        {/* SIMILAR IDENTICAL-WORDS GRID */}
        {subMode === 'similar' && currentSimilar && (
          <motion.div
            key={`sim-${roundIdx}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-4 sm:p-7 shadow-xl space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm sm:text-base font-display font-extrabold text-slate-800 dark:text-slate-100">
                {currentSimilar.oddCount > 1
                  ? `Найди ${currentSimilar.oddCount} отличающихся слова (${pickedIndices.length}/${currentSimilar.oddCount})`
                  : 'Найди 1 отличающееся слово!'}
              </p>
              {phase === 'feedback' && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {currentSimilar.pair.odd} · {currentSimilar.pair.hint}
                </span>
              )}
            </div>

            <div
              className={`grid gap-2 sm:gap-2.5 ${
                currentSimilar.cols === 3
                  ? 'grid-cols-3'
                  : currentSimilar.cols === 4
                    ? 'grid-cols-2 sm:grid-cols-4'
                    : 'grid-cols-3 sm:grid-cols-5'
              }`}
            >
              {currentSimilar.tiles.map((tile) => {
                const found = pickedIndices.includes(tile.idx);
                const isWrong = wrongIdx === tile.idx;
                return (
                  <button
                    key={tile.idx}
                    type="button"
                    onClick={() => handleSimilarTap(tile)}
                    className={`min-h-[58px] sm:min-h-[68px] px-2 py-2.5 rounded-2xl border-2 font-display font-bold text-sm sm:text-base md:text-lg tracking-tight transition-all cursor-pointer active:scale-95 break-words ${
                      found
                        ? 'bg-emerald-600 border-emerald-700 text-white shadow-md scale-[1.03]'
                        : isWrong
                          ? 'bg-rose-500 border-rose-600 text-white animate-shake'
                          : 'bg-[var(--surface-subtle)] border-[var(--border-subtle)] text-slate-900 dark:text-white hover:border-orange-400 hover:bg-orange-50 dark:hover:bg-orange-500/10'
                    }`}
                  >
                    {found
                      ? renderHighlightedDiff(tile.word, currentSimilar.pair.base)
                      : tile.word}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}

        {/* SEMANTIC ODD-WORD-OUT */}
        {subMode === 'semantic' && currentSemantic && (
          <motion.div
            key={`sem-${roundIdx}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-2xl mx-auto rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-8 shadow-xl space-y-5 text-center"
          >
            <div className="space-y-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                Логика и внимание
              </span>
              <h2 className="font-display font-extrabold text-xl sm:text-2xl">
                Какое слово здесь лишнее по смыслу?
              </h2>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {currentSemantic.words.map((word, idx) => {
                const isFound = pickedIndices.includes(idx);
                const isWrong = wrongIdx === idx;
                return (
                  <button
                    key={word}
                    type="button"
                    disabled={phase === 'feedback'}
                    onClick={() => handleSemanticTap(word, idx)}
                    className={`min-h-[76px] px-4 py-4 rounded-2xl border-2 font-display font-extrabold text-lg sm:text-xl capitalize transition-all cursor-pointer ${
                      isFound
                        ? 'bg-emerald-600 border-emerald-700 text-white shadow-lg scale-[1.03]'
                        : isWrong
                          ? 'bg-rose-500 border-rose-600 text-white animate-shake'
                          : 'bg-[var(--surface-subtle)] border-[var(--border-subtle)] hover:border-orange-500 hover:-translate-y-0.5'
                    }`}
                  >
                    {word}
                  </button>
                );
              })}
            </div>

            {wrongIdx !== null && (
              <p className="text-xs font-bold text-rose-500 inline-flex items-center gap-1">
                <XCircle className="w-3.5 h-3.5" />
                Это слово относится к общей группе — попробуй другое!
              </p>
            )}

            {phase === 'feedback' && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-4 pt-1"
              >
                <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 p-4 text-sm text-emerald-900 dark:text-emerald-100">
                  <strong className="capitalize">{currentSemantic.item.odd}</strong> —{' '}
                  {currentSemantic.item.reason}
                </div>
                <button
                  type="button"
                  onClick={() => advanceRound(perfectRounds, reactionTimes, bestStreak)}
                  className="btn-tactile h-12 px-8 rounded-2xl bg-orange-600 hover:bg-orange-700 text-white font-display font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  {roundIdx + 1 >= roundCount ? 'Итоги теста' : 'Следующее слово'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </motion.div>
            )}
          </motion.div>
        )}
      </main>
    </div>
  );
}
