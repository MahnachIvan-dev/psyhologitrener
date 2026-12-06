import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Clock, Eye, Maximize2, Minimize2, RotateCcw, Sparkles } from 'lucide-react';
import {
  MEMORY_DECKS,
  type CanvasArtId,
  type MemoryDeckId,
} from '../../../data/memoryDecks';
import { shuffleArray } from '../../../utils/textAnalysis';
import { sound } from '../../../utils/sound';
import { useAppStore } from '../../../store/useAppStore';
import { ExerciseHeader } from '../../common/ExerciseHeader';
import {
  ExerciseResultModal,
  type ExerciseSummaryData,
} from '../../common/ExerciseResultModal';
import type { EmbeddedResult } from '../text/WordOrderTrainer';
import { MemoryCanvasArt } from './MemoryCanvasArt';

const BONUS_PAIR_ID = '__bonus_star__';

interface CardItem {
  uid: string;
  pairId: string;
  text: string;
  artId?: CanvasArtId;
  sub?: string;
  color: string;
  isEmoji: boolean;
  isBonus?: boolean;
}

type PairPreset = 3 | 4 | 6 | 8 | 12;

const PAIR_PRESETS: Array<{
  pairs: PairPreset;
  gridLabel: string;
  ageHint: string;
  next?: PairPreset;
}> = [
  { pairs: 3, gridLabel: '3×2', ageHint: 'старт 6–8', next: 4 },
  { pairs: 4, gridLabel: '3×3', ageHint: '6–8 лет', next: 6 },
  { pairs: 6, gridLabel: '4×3', ageHint: '9–11 лет', next: 8 },
  { pairs: 8, gridLabel: '4×4', ageHint: '9–15 лет', next: 12 },
  { pairs: 12, gridLabel: '6×4', ageHint: 'профи' },
];

interface MemoryPairsGameProps {
  onExit: () => void;
  defaultPairs?: PairPreset;
  onEmbeddedFinish?: (res: EmbeddedResult) => void;
  embeddedLabel?: string;
}

/** Exact inline mini VANIA 3-triangle mark for ultra-fast 60fps card backs */
function MiniVaniaMark({ className = 'w-10 h-10' }: { className?: string }) {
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

  const [deckId, setDeckId] = useState<MemoryDeckId>('canvas');
  const [pairCount, setPairCount] = useState<PairPreset>(
    defaultPairs ?? (ageGroup === '6-8' ? 4 : ageGroup === '12-15' ? 8 : 6)
  );
  const [largeCards, setLargeCards] = useState(true);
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
        artId: p.artId,
        sub: p.subA,
        color: p.color,
        isEmoji: deck.id === 'icons',
      });
      built.push({
        uid: `${p.id}_b`,
        pairId: p.id,
        text: p.b,
        artId: p.artId,
        sub: p.subB,
        color: p.color,
        isEmoji: deck.id === 'icons',
      });
    });

    if (pCount === 4) {
      // 9th real flippable 3D card to make a complete 3×3 board (4 pairs + 1 golden bonus card)
      built.push({
        uid: 'bonus_star_card',
        pairId: BONUS_PAIR_ID,
        text: 'Звезда',
        sub: 'Бонус +15 XP',
        color: 'from-amber-400 via-yellow-500 to-orange-500',
        isEmoji: false,
        isBonus: true,
      });
    }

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

    const peekMs =
      ageGroup === '6-8'
        ? pCount <= 4
          ? 4200
          : pCount === 6
            ? 3800
            : 4000
        : pCount === 12
          ? 3400
          : pCount <= 4
            ? 3000
            : 2500;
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

  useEffect(() => {
    if (previewing || summary || cards.length === 0) return;
    const t = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [previewing, summary, cards.length]);

  const handleCardTap = (card: CardItem) => {
    if (previewing || lockBoard) return;
    if (flipped.includes(card.uid) || matched.has(card.pairId)) return;

    // 9th golden bonus card on the 3×3 board: opens immediately without wasting a move or resetting an open card!
    if (card.isBonus) {
      sound.badge();
      const nextMatched = new Set(matched);
      nextMatched.add(BONUS_PAIR_ID);
      setMatched(nextMatched);
      return;
    }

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
        const foundBonusAlready = nextMatched.has(BONUS_PAIR_ID);
        const regularFound = nextMatched.size - (foundBonusAlready ? 1 : 0);

        // If all regular pairs are matched on 3×3, auto-reveal the 9th bonus card with celebration!
        if (regularFound === pairCount && pairCount === 4 && !foundBonusAlready) {
          nextMatched.add(BONUS_PAIR_ID);
        }

        setMatched(nextMatched);
        setFlipped([]);
        sound.match();

        if (regularFound === pairCount) {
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
            const bonusXp = pairCount === 4 ? 15 : 0;
            const xpEarned = Math.round(
              35 + pairCount * 6 + nextBest * 8 + (stars === 3 ? 25 : 0) + bonusXp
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
        }, ageGroup === '6-8' ? 1080 : 780);
      }
    }
  };

  const triggerBriefPeek = () => {
    if (previewing || lockBoard) return;
    sound.hint();
    setMoves((m) => m + (ageGroup === '6-8' ? 1 : 2));
    setPreviewing(true);
    previewTimerRef.current = window.setTimeout(
      () => setPreviewing(false),
      ageGroup === '6-8' ? 1800 : 1200
    );
  };

  const currentPreset =
    PAIR_PRESETS.find((p) => p.pairs === pairCount) ?? PAIR_PRESETS[1];
  const nextPreset = currentPreset.next
    ? PAIR_PRESETS.find((p) => p.pairs === currentPreset.next)
    : undefined;

  if (summary) {
    return (
      <ExerciseResultModal
        summary={summary}
        onRetry={() => startNewGame(deckId, pairCount)}
        onHome={onExit}
        primaryActionLabel={
          nextPreset
            ? `Усложнить: поле ${nextPreset.gridLabel} (${nextPreset.pairs} пар)`
            : undefined
        }
        onPrimaryAction={
          nextPreset
            ? () => {
                sound.tap();
                setPairCount(nextPreset.pairs);
              }
            : undefined
        }
      />
    );
  }

  // Full 3×2 (6 cards) & full 3×3 (9 real cards: 4 pairs + 1 golden bonus card) for 6–8, up to 6×4!
  const isThreeByThree = pairCount === 4;
  const regularMatchedCount = matched.size - (matched.has(BONUS_PAIR_ID) ? 1 : 0);
  const gridCols =
    pairCount === 3 || isThreeByThree
      ? 'grid-cols-3'
      : pairCount === 12
        ? largeCards
          ? 'grid-cols-3 sm:grid-cols-4 lg:grid-cols-6'
          : 'grid-cols-4 sm:grid-cols-6'
        : largeCards
          ? 'grid-cols-3 md:grid-cols-4'
          : 'grid-cols-3 sm:grid-cols-4';

  const containerMax =
    pairCount <= 4
      ? 'max-w-2xl'
      : largeCards
        ? pairCount === 12
          ? 'max-w-6xl'
          : 'max-w-5xl'
        : 'max-w-4xl';

  return (
    <div className="min-h-screen flex flex-col bg-vania-grid pb-16">
      <ExerciseHeader
        title={embeddedLabel ?? 'Мемори-пары 3D'}
        subtitle={
          isThreeByThree
            ? `${currentDeck.title} · 3×3 (4 пары + 1 бонус-карта ★)`
            : `${currentDeck.title} · крупные карточки`
        }
        progress={(regularMatchedCount / pairCount) * 100}
        stepLabel={`${regularMatchedCount} / ${pairCount} пар`}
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

      <main className={`flex-1 ${containerMax} w-full mx-auto px-3 sm:px-6 py-5 space-y-5 transition-all`}>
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
                className={`px-3 py-1.5 rounded-xl text-xs font-display font-bold border transition cursor-pointer inline-flex items-center gap-1.5 ${
                  deckId === deck.id
                    ? 'bg-rose-600 border-rose-700 text-white shadow-xs'
                    : 'bg-[var(--surface-card)] border-[var(--border-subtle)] text-slate-600 dark:text-slate-300 hover:border-rose-400'
                }`}
              >
                <span>{deck.title}</span>
                <span
                  className={`text-[9px] px-1.5 py-0.5 rounded-md ${
                    deckId === deck.id
                      ? 'bg-white/20 text-white'
                      : 'bg-[var(--surface-subtle)] text-slate-500'
                  }`}
                >
                  {deck.badge}
                </span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                sound.tap();
                setLargeCards((v) => !v);
              }}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1 transition cursor-pointer ${
                largeCards
                  ? 'bg-blue-50 dark:bg-blue-500/20 border-blue-300 dark:border-blue-500/40 text-blue-700 dark:text-blue-300'
                  : 'bg-[var(--surface-card)] border-[var(--border-subtle)] text-slate-500'
              }`}
              title="Размер карточек"
            >
              {largeCards ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{largeCards ? 'Крупно' : 'Компакт'}</span>
            </button>

            {PAIR_PRESETS.map((preset) => (
              <button
                key={preset.pairs}
                type="button"
                onClick={() => {
                  sound.tap();
                  setPairCount(preset.pairs);
                }}
                title={`${preset.pairs} пар (${preset.ageHint})`}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-mono-num font-bold border transition cursor-pointer ${
                  pairCount === preset.pairs
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                    : 'bg-[var(--surface-card)] border-[var(--border-subtle)] text-slate-500 dark:text-slate-400 hover:border-rose-400'
                }`}
              >
                {preset.gridLabel}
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
          <div className="rounded-2xl bg-slate-900 text-white px-4 py-2.5 text-center text-xs sm:text-sm font-display font-bold flex items-center justify-center gap-2">
            <Eye className="w-4 h-4 text-amber-400 animate-pulse" />
            Запоминай крупные картинки! Сейчас карточки перевернутся…
          </div>
        ) : (
          <div className="flex sm:hidden items-center justify-between text-xs font-bold text-slate-500 px-1">
            <span>Время: {elapsedSec}с</span>
            <span>Ходов: {moves}</span>
            <span>Найдено: {regularMatchedCount}/{pairCount}</span>
          </div>
        )}

        {/* Large 3D Flip Board — all cells are real interactive 3D cards (including 9/9 on 3×3!) */}
        <div className={`grid ${gridCols} gap-3 sm:gap-4`}>
          {cards.map((card, i) => {
            const isMatched = matched.has(card.pairId);
            const isOpen = previewing || isMatched || flipped.includes(card.uid);
            return (
              <motion.button
                key={card.uid}
                type="button"
                initial={{ opacity: 0, scale: 0.88 }}
                animate={{ opacity: 1, scale: isMatched ? 0.97 : 1 }}
                transition={{ delay: i * 0.016 }}
                onClick={() => handleCardTap(card)}
                className="perspective-1000 relative w-full aspect-square cursor-pointer focus:outline-none"
                aria-label={isOpen ? card.text : 'Закрытая карточка'}
              >
                <div
                  className={`preserve-3d relative w-full h-full transition-transform duration-450 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isOpen ? 'rotate-y-180' : 'hover:-translate-y-1'
                  }`}
                >
                  {/* Back Face — crisp pure obsidian VANIA 3-triangle logo */}
                  <div className="backface-hidden absolute inset-0 rounded-3xl bg-[#07090e] border-2 border-slate-800 hover:border-rose-500/80 shadow-lg flex flex-col items-center justify-center text-white/90 overflow-hidden">
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.12),transparent_58%)]" />
                    <MiniVaniaMark className="w-11 h-11 sm:w-14 sm:h-14 relative z-10" />
                  </div>

                  {/* Front Face — EXTRA BIG crisp illustrations / typography */}
                  <div
                    className={`backface-hidden rotate-y-180 absolute inset-0 rounded-3xl border-2 p-2.5 sm:p-3 flex flex-col items-center justify-center text-center shadow-md overflow-hidden ${
                      card.isBonus
                        ? 'bg-gradient-to-br from-amber-400 via-yellow-500 to-orange-500 text-white border-amber-200 ring-3 ring-amber-300/70'
                        : isMatched
                          ? `bg-gradient-to-br ${card.color} text-white border-white/50 ring-3 ring-emerald-400/60`
                          : 'bg-[var(--surface-card)] border-rose-300 dark:border-rose-500/50 text-slate-900 dark:text-white'
                    }`}
                  >
                    {isMatched && (
                      <Sparkles className="w-4 h-4 absolute top-2 right-2 text-white/90 z-10" />
                    )}

                    {card.isBonus ? (
                      <div className="flex flex-col items-center justify-center gap-1.5 select-none">
                        <svg
                          viewBox="0 0 64 64"
                          className="w-14 h-14 sm:w-20 sm:h-20 drop-shadow-md"
                          aria-hidden="true"
                        >
                          <polygon
                            points="32,6 39.8,22.4 58,24.8 44.6,37.4 48,55.5 32,46.6 16,55.5 19.4,37.4 6,24.8 24.2,22.4"
                            fill="#ffffff"
                            stroke="#fef08a"
                            strokeWidth="2.5"
                            strokeLinejoin="round"
                          />
                        </svg>
                        <span className="text-xs sm:text-sm font-display font-black leading-none tracking-tight text-white drop-shadow-xs">
                          Бонус ★
                        </span>
                        <span className="text-[10px] font-bold text-white/90 bg-black/15 px-2 py-0.5 rounded-full">
                          +15 XP
                        </span>
                      </div>
                    ) : card.artId ? (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-1">
                        <div className="flex-1 w-full min-h-0 flex items-center justify-center p-0.5">
                          <MemoryCanvasArt
                            artId={card.artId}
                            className="w-full h-full max-w-[140px] max-h-[140px] drop-shadow-md"
                          />
                        </div>
                        <span
                          className={`text-xs sm:text-sm font-display font-extrabold leading-none tracking-tight ${
                            isMatched ? 'text-white' : 'text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {card.text}
                        </span>
                      </div>
                    ) : card.isEmoji ? (
                      <div className="flex flex-col items-center justify-center gap-1.5">
                        <span
                          className={`${
                            pairCount === 12
                              ? 'text-5xl sm:text-6xl'
                              : 'text-6xl sm:text-7xl'
                          } leading-none select-none drop-shadow-sm`}
                        >
                          {card.text}
                        </span>
                        {card.sub && (
                          <span
                            className={`text-xs sm:text-sm font-display font-extrabold truncate max-w-full ${
                              isMatched ? 'text-white' : 'text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {card.sub}
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center px-1">
                        {card.sub && (
                          <span
                            className={`text-[10px] sm:text-xs font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-lg mb-1.5 ${
                              isMatched
                                ? 'bg-white/20 text-white'
                                : 'bg-[var(--surface-subtle)] text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {card.sub}
                          </span>
                        )}
                        <span
                          className={`font-display font-black leading-tight break-words ${
                            pairCount === 12
                              ? 'text-sm sm:text-base md:text-lg'
                              : 'text-lg sm:text-xl md:text-2xl'
                          }`}
                        >
                          {card.text}
                        </span>
                      </div>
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
