import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, Reorder } from 'framer-motion';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  GripVertical,
  Lock,
  Sparkles,
} from 'lucide-react';
import type { TextItem } from '../../../types';
import {
  shuffleDistinct,
  splitIntoBlocks,
  splitIntoUnits,
} from '../../../utils/textAnalysis';
import { sound } from '../../../utils/sound';
import { useAppStore } from '../../../store/useAppStore';
import { ExerciseHeader } from '../../common/ExerciseHeader';
import {
  ExerciseResultModal,
  type ExerciseSummaryData,
} from '../../common/ExerciseResultModal';
import type { EmbeddedResult } from './WordOrderTrainer';

interface SeqCard {
  id: string;
  correctIndex: number;
  text: string;
}

interface SequencePuzzleTrainerProps {
  text: TextItem;
  onExit: () => void;
  onSwitchText?: () => void;
  onEmbeddedFinish?: (res: EmbeddedResult) => void;
  embeddedLabel?: string;
}

export function SequencePuzzleTrainer({
  text,
  onExit,
  onSwitchText,
  onEmbeddedFinish,
  embeddedLabel,
}: SequencePuzzleTrainerProps) {
  const ageGroup = useAppStore((s) => s.ageGroup);
  const recordSession = useAppStore((s) => s.recordSession);

  const [granularity, setGranularity] = useState<'units' | 'blocks'>('units');

  const sourceList = useMemo(() => {
    if (granularity === 'blocks') {
      const b = splitIntoBlocks(text);
      if (b.length >= 2) return b.slice(0, 6);
    }
    const maxLen = ageGroup === '6-8' ? 4 : ageGroup === '9-11' ? 6 : 8;
    return splitIntoUnits(text).slice(0, maxLen);
  }, [text, granularity, ageGroup]);

  const [phase, setPhase] = useState<'study' | 'sort' | 'solved'>('study');
  const [cards, setCards] = useState<SeqCard[]>([]);
  const [lockedIds, setLockedIds] = useState<Set<string>>(new Set());
  const [checks, setChecks] = useState(0);
  const [shake, setShake] = useState(false);
  const [summary, setSummary] = useState<ExerciseSummaryData | null>(null);
  const startRef = useRef(Date.now());

  useEffect(() => {
    const base: SeqCard[] = sourceList.map((t, i) => ({
      id: `seq_${granularity}_${i}`,
      correctIndex: i,
      text: t,
    }));
    setCards(base);
    setLockedIds(new Set());
    setChecks(0);
    setPhase('study');
    startRef.current = Date.now();
  }, [sourceList, granularity, text.id]);

  const startSort = () => {
    sound.tap();
    setCards((prev) => shuffleDistinct(prev, (c) => c.id));
    setLockedIds(new Set());
    setPhase('sort');
  };

  const moveCard = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= cards.length) return;
    sound.tap();
    setCards((prev) => {
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const handleCheck = () => {
    const nextChecks = checks + 1;
    setChecks(nextChecks);

    const newLocked = new Set<string>();
    cards.forEach((c, i) => {
      if (c.correctIndex === i) newLocked.add(c.id);
    });
    setLockedIds(newLocked);

    if (newLocked.size === cards.length) {
      sound.match();
      setPhase('solved');
    } else {
      sound.wrong();
      setShake(true);
      window.setTimeout(() => setShake(false), 360);
    }
  };

  const handleHint = () => {
    // Move one misplaced card straight to its exact target slot
    const wrongIdx = cards.findIndex((c, i) => c.correctIndex !== i);
    if (wrongIdx === -1) return;
    sound.hint();
    setChecks((c) => c + 1);
    const card = cards[wrongIdx];
    const next = [...cards];
    const dest = card.correctIndex;
    const displaced = next[dest];
    next[dest] = card;
    next[wrongIdx] = displaced;
    setCards(next);
    setLockedIds((prev) => new Set([...prev, card.id]));
  };

  const finish = () => {
    const accuracy = Math.max(
      35,
      Math.min(100, Math.round(100 - Math.max(0, checks - 1) * 14))
    );
    const stars: 1 | 2 | 3 = checks <= 1 ? 3 : checks <= 3 ? 2 : 1;
    const durationSec = Math.max(5, Math.round((Date.now() - startRef.current) / 1000));
    const xpEarned = Math.round(35 + cards.length * 7 + accuracy * 0.4);
    const detail = `${checks} ${checks === 1 ? 'попытка' : checks < 5 ? 'попытки' : 'попыток'}`;

    if (onEmbeddedFinish) {
      onEmbeddedFinish({
        accuracy,
        xpEarned,
        stars,
        durationSec,
        bestStreak: cards.length,
        scoreDetail: detail,
      });
      return;
    }

    recordSession({
      exerciseId: 'sequence-puzzle',
      exerciseTitle: 'Пазл абзацев и строк',
      skill: 'structure',
      textId: text.id,
      textTitle: text.title,
      accuracy,
      xpEarned,
      stars,
      durationSec,
      bestStreak: cards.length,
      scoreDetail: detail,
    });

    setSummary({
      title: 'Логика восстановлена!',
      subtitle: `Пазл абзацев · «${text.title}»`,
      accuracy,
      xpEarned,
      stars,
      durationSec,
      bestStreak: cards.length,
      detailLabel: 'Проверок',
      detailValue: String(checks),
    });
  };

  if (summary) {
    return (
      <ExerciseResultModal
        summary={summary}
        onRetry={() => {
          setSummary(null);
          startSort();
          setChecks(0);
          startRef.current = Date.now();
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
        title={embeddedLabel ?? 'Пазл абзацев и строк'}
        subtitle={text.title}
        progress={
          phase === 'study'
            ? 15
            : cards.length
              ? (lockedIds.size / cards.length) * 100
              : 100
        }
        stepLabel={
          phase === 'study' ? 'Запоминание' : `${lockedIds.size} / ${cards.length}`
        }
        accentColor="bg-indigo-600"
        onHint={phase === 'sort' ? handleHint : undefined}
        hintLabel="Поставить 1"
        onExit={onExit}
      />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-1 p-1 rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs font-bold">
            <button
              type="button"
              onClick={() => setGranularity('units')}
              className={`px-3 py-1.5 rounded-xl cursor-pointer transition ${
                granularity === 'units'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Строки / предложения
            </button>
            <button
              type="button"
              onClick={() => setGranularity('blocks')}
              className={`px-3 py-1.5 rounded-xl cursor-pointer transition ${
                granularity === 'blocks'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Абзацы / строфы
            </button>
          </div>

          <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
            {phase === 'study'
              ? 'Запомни порядок частей'
              : 'Перетаскивай карточки или нажимай ↑ ↓'}
          </span>
        </div>

        {phase === 'study' ? (
          <div className="space-y-3">
            {sourceList.map((chunk, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
                className="flex items-start gap-3.5 rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-4 sm:p-5 shadow-xs"
              >
                <span className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 font-display font-extrabold text-sm flex items-center justify-center shrink-0">
                  {i + 1}
                </span>
                <p className="font-semibold text-base sm:text-lg leading-relaxed whitespace-pre-line">
                  {chunk}
                </p>
              </motion.div>
            ))}

            <div className="text-center pt-4">
              <button
                type="button"
                onClick={startSort}
                className="btn-tactile h-12 px-8 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-display font-bold text-base inline-flex items-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                Перемешать карточки!
              </button>
            </div>
          </div>
        ) : (
          <div className={`space-y-4 ${shake ? 'animate-vania-shake' : ''}`}>
            <Reorder.Group
              axis="y"
              values={cards}
              onReorder={(next) => {
                if (phase === 'solved') return;
                setCards(next);
              }}
              className="space-y-2.5"
            >
              {cards.map((card, idx) => {
                const isLocked = lockedIds.has(card.id) && card.correctIndex === idx;
                return (
                  <Reorder.Item
                    key={card.id}
                    value={card}
                    dragListener={phase === 'sort'}
                    className={`flex items-center gap-3 rounded-2xl border-2 p-3.5 sm:p-4 select-none shadow-xs transition-colors ${
                      isLocked
                        ? 'bg-emerald-50/70 dark:bg-emerald-500/15 border-emerald-400 dark:border-emerald-500/50'
                        : 'bg-[var(--surface-card)] border-[var(--border-subtle)] hover:border-indigo-400 cursor-grab active:cursor-grabbing'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 shrink-0">
                      <GripVertical className="w-4 h-4 text-slate-400 hidden sm:block" />
                      <span
                        className={`w-7 h-7 rounded-lg font-mono-num font-extrabold text-xs flex items-center justify-center ${
                          isLocked
                            ? 'bg-emerald-500 text-white'
                            : 'bg-[var(--surface-subtle)] text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {isLocked ? <Lock className="w-3.5 h-3.5" /> : idx + 1}
                      </span>
                    </div>

                    <p className="flex-1 font-semibold text-sm sm:text-base leading-relaxed whitespace-pre-line">
                      {card.text}
                    </p>

                    {phase === 'sort' && (
                      <div className="flex flex-col gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => moveCard(idx, -1)}
                          disabled={idx === 0}
                          className="w-7 h-7 rounded-lg bg-[var(--surface-subtle)] hover:bg-indigo-600 hover:text-white disabled:opacity-25 flex items-center justify-center transition cursor-pointer"
                          aria-label="Поднять выше"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveCard(idx, 1)}
                          disabled={idx === cards.length - 1}
                          className="w-7 h-7 rounded-lg bg-[var(--surface-subtle)] hover:bg-indigo-600 hover:text-white disabled:opacity-25 flex items-center justify-center transition cursor-pointer"
                          aria-label="Опустить ниже"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </Reorder.Item>
                );
              })}
            </Reorder.Group>

            <div className="text-center pt-3">
              {phase === 'sort' ? (
                <button
                  type="button"
                  onClick={handleCheck}
                  className="btn-tactile h-12 px-8 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-display font-bold text-base inline-flex items-center gap-2 cursor-pointer"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  Проверить порядок
                </button>
              ) : (
                <button
                  type="button"
                  onClick={finish}
                  className="btn-tactile btn-tactile-emerald h-12 px-8 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-bold text-base inline-flex items-center gap-2 cursor-pointer"
                >
                  Отлично! Забрать XP →
                </button>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
