import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Clock, Eye, RotateCcw, Sparkles } from 'lucide-react';
import { MEMORY_DECKS, type MemoryDeckId } from '../../../data/memoryDecks';
import { shuffleArray } from '../../../utils/textAnalysis';
import { sound } from '../../../utils/sound';
import { useAppStore } from '../../../store/useAppStore';
import { ExerciseHeader } from '../../common/ExerciseHeader';
import {
  ExerciseResultModal,
  type ExerciseSummaryData,
} from '../../common/ExerciseResultModal';
import type { EmbeddedResult } from '../text/WordOrderTrainer';

interface CardItem {
  uid: string;
  pairId: string;
  text: string;
  sub?: string;
  color: string;
  isEmoji: boolean;
}

interface MemoryPairsGameProps {
  onExit: () => void;
  defaultPairs?: 6 | 8 | 12;
  onEmbeddedFinish?: (res: EmbeddedResult) => void;
  embeddedLabel?: string;
}

/** Exact inline mini VANIA 3-triangle mark for ultra-fast 60fps card backs */
function MiniVaniaMark({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <polygon points="38.5,9.85 50.46,31.38 26.54,31.38" fill="currentColor" />
      <polygon points="38.5,54.15 26.54,32.62 50.46,32.62" fill="currentColor" />
      <polygon points="25.5,33.25 37.46,54.78 13.54,54.78" fill="currentColor" />
    </svg>
  );
}

export function MemoryPairsGame({
  onExit,
  defaultPairs,
  onEmbeddedFinish,
  embeddedLabel,
}: MemoryPairsGameProps) {
  const ageGroup = useAppStore((s) => s.ageGroup);
  const recordSession = useAppStore((s) => s.recordSession);
  const updateBestRecord = useAppStore((s) => s.updateBestRecord);
  const bestSec = useAppStore((s) => s.bestRecords.bestMemoryPairsSec);

  const [deckId, setDeckId] = useState<MemoryDeckId>('icons');
  const [pairCount, setPairCount] = useState<6 | 8 | 12>(
    defaultPairs ?? (ageGroup === '6-8' ? 6 : ageGroup === '12-15' ? 8 : 6)
  );
  const [cards, setCards] = useState<CardItem[]>([]);
  const [flipped, setFlipped] = useState<string[]>([]);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [previewing, setPreviewing] = useState(true);
  const [moves, setMoves] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [lockBoard, setLockBoard] = useState(false);
  const [summary, setSummary] = useState<ExerciseSummaryData | null>(null);
  const previewTimerRef = useRef<number | null>(null);

  const currentDeck = useMemo(
    () => MEMORY_DECKS.find((d) => d.id === deckId) ?? MEMORY_DECKS[0],
    [deckId]
  );

  const startNewGame = (dId = deckId, pCount = pairCount) => {
    if (previewTimerRef.current) window.clearTimeout(previewTimerRef.current);
    const deck = MEMORY_DECKS.find((d) => d.id === dId) ?? MEMORY_DECKS[0];
    const pickedPairs = shuffleArray(deck.pairs).slice(0, pCount);
    const built: CardItem[] = [];
    pickedPairs.forEach((p) => {
      built.push({
        uid: `${p.id}_a`,
        pairId: p.id,
        text: p.a,
        sub: p.subA,
        color: p.color,
        isEmoji: deck.id === 'icons',
      });
      built.push({
        uid: `${p.id}_b`,
        pairId: p.id,
        text: p.b,
        sub: p.subB,
        color: p.color,
        isEmoji: deck.id === 'icons',
      });
    });

    setCards(shuffleArray(built));
    setFlipped([]);
    setMatched(new Set());
    setMoves(0);
    setStreak(0);
    setBestStreak(0);
    setElapsedSec(0);
    setLockBoard(false);
    setSummary(null);
    setPreviewing(true);

    const peekMs = pCount === 12 ? 2800 : 2100;
    previewTimerRef.current = window.setTimeout(() => {
      setPreviewing(false);
    }, peekMs);
  };

  useEffect(() => {
    startNewGame(deckId, pairCount);
    return () => {
      if (previewTimerRef.current) window.clearTimeout(previewTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deckId, pairCount]);

  // Game clock
  useEffect(() => {
    if (previewing || summary || cards.length === 0) return;
    const t = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [previewing, summary, cards.length]);

  const handleCardTap = (card: CardItem) => {
    if (previewing || lockBoard) return;
    if (flipped.includes(card.uid) || matched.has(card.pairId)) return;

    sound.flip();
    const nextFlipped = [...flipped, card.uid];
    setFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const first = cards.find((c) => c.uid === nextFlipped[0]);
      const second = card;
      if (!first) return;

      if (first.pairId === second.pairId) {
        const nextStreak = streak + 1;
        const nextBest = Math.max(bestStreak, nextStreak);
        setStreak(nextStreak);
        setBestStreak(nextBest);
        const nextMatched = new Set(matched);
        nextMatched.add(first.pairId);
        setMatched(nextMatched);
        setFlipped([]);
        sound.match();

        if (nextMatched.size === pairCount) {
          // Victory!
          window.setTimeout(() => {
            const ideal = pairCount;
            const accuracy = Math.max(
              35,
              Math.min(100, Math.round((ideal / Math.max(ideal, nextMoves)) * 100))
            );
            const stars: 1 | 2 | 3 =
              nextMoves <= Math.round(pairCount * 1.45)
                ? 3
                : nextMoves <= Math.round(pairCount * 2.05)
                  ? 2
                  : 1;
            const xpEarned = Math.round(
              35 + pairCount * 6 + nextBest * 8 + (stars === 3 ? 25 : 0)
            );
            const durationSec = Math.max(3, elapsedSec);
            const detail = `${nextMoves} ходов`;

            if (pairCount === 6 || bestSec === null || durationSec < bestSec) {
              updateBestRecord({ bestMemoryPairsSec: durationSec });
            }

            if (onEmbeddedFinish) {
              onEmbeddedFinish({
                accuracy,
                xpEarned,
                stars,
                durationSec,
                bestStreak: nextBest,
                scoreDetail: detail,
              });
              return;
            }

            recordSession({
              exerciseId: 'memory-pairs',
              exerciseTitle: `Мемори-пары (${currentDeck.title})`,
              skill: 'visual',
              accuracy,
              xpEarned,
              stars,
              durationSec,
              bestStreak: nextBest,
              scoreDetail: detail,
            });

            setSummary({
              title: 'Все пары найдены!',
              subtitle: `Мемори-пары 3D · ${currentDeck.title} (${pairCount} пар)`,
              accuracy,
              xpEarned,
              stars,
              durationSec,
              bestStreak: nextBest,
              detailLabel: 'Ходов',
              detailValue: String(nextMoves),
            });
          }, 420);
        }
      } else {
        setLockBoard(true);
        setStreak(0);
        window.setTimeout(() => {
          sound.popBack();
          setFlipped([]);
          setLockBoard(false);
        }, 760);
      }
    }
  };

  const triggerBriefPeek = () => {
    if (previewing || lockBoard) return;
    sound.hint();
    setMoves((m) => m + 2);
    setPreviewing(true);
    previewTimerRef.current = window.setTimeout(() => setPreviewing(false), 1100);
  };

  if (summary) {
    return (
      <ExerciseResultModal
        summary={summary}
        onRetry={() => startNewGame(deckId, pairCount)}
        onHome={onExit}
      />
    );
  }

  const gridCols =
    pairCount === 12
      ? 'grid-cols-4 sm:grid-cols-6'
      : 'grid-cols-3 sm:grid-cols-4';

  return (
    <div className="min-h-screen flex flex-col bg-vania-grid pb-16">
      <ExerciseHeader
        title={embeddedLabel ?? 'Мемори-пары 3D'}
        subtitle={currentDeck.title}
        progress={(matched.size / pairCount) * 100}
        stepLabel={`${matched.size} / ${pairCount} пар`}
        streak={streak}
        accentColor="bg-rose-600"
        onHint={triggerBriefPeek}
        hintLabel="Подсмотреть"
        hintDisabled={previewing || lockBoard}
        extraRight={
          <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs font-mono-num font-bold text-slate-600 dark:text-slate-300">
            <Clock className="w-3.5 h-3.5" />
            {elapsedSec}с · {moves} х.
          </span>
        }
        onExit={onExit}
      />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-5 space-y-5">
        {/* Deck & Grid Selectors */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap gap-1.5">
            {MEMORY_DECKS.map((deck) => (
              <button
                key={deck.id}
                type="button"
                onClick={() => {
                  sound.tap();
                  setDeckId(deck.id);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-display font-bold border transition cursor-pointer ${
                  deckId === deck.id
                    ? 'bg-rose-600 border-rose-700 text-white shadow-xs'
                    : 'bg-[var(--surface-card)] border-[var(--border-subtle)] text-slate-600 dark:text-slate-300 hover:border-rose-400'
                }`}
              >
                {deck.title}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {([6, 8, 12] as const).map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() => {
                  sound.tap();
                  setPairCount(cnt);
                }}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-mono-num font-bold border transition cursor-pointer ${
                  pairCount === cnt
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                    : 'bg-[var(--surface-card)] border-[var(--border-subtle)] text-slate-500 dark:text-slate-400'
                }`}
              >
                {cnt === 6 ? '4×3' : cnt === 8 ? '4×4' : '6×4'}
              </button>
            ))}
            <button
              type="button"
              onClick={() => startNewGame(deckId, pairCount)}
              className="p-2 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              title="Перемешать заново"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Status ribbon */}
        {previewing ? (
          <div className="rounded-2xl bg-slate-900 text-white px-4 py-2 text-center text-xs sm:text-sm font-display font-bold flex items-center justify-center gap-2">
            <Eye className="w-4 h-4 text-amber-400 animate-pulse" />
            Запоминай расположение карточек! Сейчас перевернутся…
          </div>
        ) : (
          <div className="flex sm:hidden items-center justify-between text-xs font-bold text-slate-500 px-1">
            <span>Время: {elapsedSec}с</span>
            <span>Ходов: {moves}</span>
            <span>Найдено: {matched.size}/{pairCount}</span>
          </div>
        )}

        {/* 3D Flip Board */}
        <div className={`grid ${gridCols} gap-2.5 sm:gap-3.5`}>
          {cards.map((card, i) => {
            const isMatched = matched.has(card.pairId);
            const isOpen = previewing || isMatched || flipped.includes(card.uid);
            return (
              <motion.button
                key={card.uid}
                type="button"
                initial={{ opacity: 0, scale: 0.86 }}
                animate={{ opacity: 1, scale: isMatched ? 0.97 : 1 }}
                transition={{ delay: i * 0.018 }}
                onClick={() => handleCardTap(card)}
                className={`perspective-1000 relative w-full ${
                  pairCount === 12 ? 'aspect-[4/4.3]' : 'aspect-[4/4.2]'
                } cursor-pointer focus:outline-none`}
                aria-label={isOpen ? card.text : 'Закрытая карточка'}
              >
                <div
                  className={`preserve-3d relative w-full h-full transition-transform duration-450 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isOpen ? 'rotate-y-180' : 'hover:-translate-y-0.5'
                  }`}
                >
                  {/* Back Face — signature pure obsidian VANIA 3-triangle logo! */}
                  <div className="backface-hidden absolute inset-0 rounded-2xl bg-[#090b11] border-2 border-slate-800 hover:border-rose-500/70 shadow-md flex flex-col items-center justify-center text-white/85 group overflow-hidden">
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.11),transparent_55%)]" />
                    <MiniVaniaMark className="w-7 h-7 sm:w-9 sm:h-9 relative z-10" />
                  </div>

                  {/* Front Face */}
                  <div
                    className={`backface-hidden rotate-y-180 absolute inset-0 rounded-2xl border-2 p-2 flex flex-col items-center justify-center text-center shadow-sm overflow-hidden ${
                      isMatched
                        ? `bg-gradient-to-br ${card.color} text-white border-white/40 ring-2 ring-emerald-400/50`
                        : 'bg-[var(--surface-card)] border-rose-300 dark:border-rose-500/50 text-slate-900 dark:text-white'
                    }`}
                  >
                    {isMatched && (
                      <Sparkles className="w-3.5 h-3.5 absolute top-1.5 right-1.5 text-white/80" />
                    )}
                    {card.isEmoji ? (
                      <>
                        <span className="text-3xl sm:text-4xl leading-none select-none">
                          {card.text}
                        </span>
                        {card.sub && (
                          <span
                            className={`mt-1.5 text-[10px] sm:text-[11px] font-display font-bold truncate max-w-full ${
                              isMatched ? 'text-white/90' : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {card.sub}
                          </span>
                        )}
                      </>
                    ) : (
                      <>
                        {card.sub && (
                          <span
                            className={`text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded-md mb-1 ${
                              isMatched
                                ? 'bg-white/20 text-white'
                                : 'bg-[var(--surface-subtle)] text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {card.sub}
                          </span>
                        )}
                        <span className="font-display font-extrabold text-xs sm:text-sm md:text-base leading-tight break-words px-0.5">
                          {card.text}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>
      </main>
    </div>
  );
}
