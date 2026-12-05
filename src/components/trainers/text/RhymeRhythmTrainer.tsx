import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Music2 } from 'lucide-react';
import type { TextItem } from '../../../types';
import {
  normalizeWord,
  shuffleDistinct,
  splitIntoBlocks,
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
import type { EmbeddedResult } from './WordOrderTrainer';

interface RhymeLine {
  prefix: string;
  endingClean: string;
  endingTrailing: string;
  badge: string;
  colorClass: string;
}

const BADGE_PALETTE = [
  'bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-500/40',
  'bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 border-blue-300 dark:border-blue-500/40',
  'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-500/40',
  'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/40',
];

function parseStanza(raw: string, scheme?: string): RhymeLine[] {
  const lines = raw
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  const letters = scheme ? scheme.split('-') : ['A', 'B', 'A', 'B', 'C', 'D'];
  const letterToColor = new Map<string, number>();

  return lines
    .map((line, i) => {
      const toks = tokenizeWords(line);
      let lastWordIdx = toks.length - 1;
      while (lastWordIdx >= 0 && !toks[lastWordIdx].isWord) lastWordIdx--;
      if (lastWordIdx < 0) return null;

      const last = toks[lastWordIdx];
      const prefix = toks
        .slice(0, lastWordIdx)
        .map((t) => t.raw)
        .join(' ');
      const badge = letters[i % letters.length] ?? String.fromCharCode(65 + (i % 4));
      if (!letterToColor.has(badge)) {
        letterToColor.set(badge, letterToColor.size % BADGE_PALETTE.length);
      }
      const colorClass = BADGE_PALETTE[letterToColor.get(badge) ?? 0];

      return {
        prefix: `${prefix}${prefix ? ' ' : ''}${last.leading}`,
        endingClean: last.clean,
        endingTrailing: last.trailing,
        badge,
        colorClass,
      };
    })
    .filter((x): x is RhymeLine => x !== null);
}

interface RhymeRhythmTrainerProps {
  text: TextItem;
  onExit: () => void;
  onSwitchText?: () => void;
  onEmbeddedFinish?: (res: EmbeddedResult) => void;
  embeddedLabel?: string;
}

export function RhymeRhythmTrainer({
  text,
  onExit,
  onSwitchText,
  onEmbeddedFinish,
  embeddedLabel,
}: RhymeRhythmTrainerProps) {
  const recordSession = useAppStore((s) => s.recordSession);

  const stanzas = useMemo(() => {
    const rawBlocks =
      text.category === 'poem'
        ? splitIntoBlocks(text)
        : [splitIntoUnits(text).slice(0, 4).join('\n')];
    return rawBlocks
      .map((b) => parseStanza(b, text.rhymeScheme))
      .filter((s) => s.length >= 2);
  }, [text]);

  const [stanzaIdx, setStanzaIdx] = useState(0);
  const [placed, setPlaced] = useState<Record<number, string>>({});
  const [activeLine, setActiveLine] = useState(0);
  const [bank, setBank] = useState<Array<{ id: string; word: string }>>([]);
  const [wrongId, setWrongId] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [hits, setHits] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [summary, setSummary] = useState<ExerciseSummaryData | null>(null);
  const startRef = useRef(Date.now());

  const currentStanza = stanzas[stanzaIdx] ?? [];

  useEffect(() => {
    const items = currentStanza.map((l, i) => ({
      id: `rh_${stanzaIdx}_${i}`,
      word: l.endingClean,
    }));
    setBank(shuffleDistinct(items, (x) => normalizeWord(x.word)));
    setPlaced({});
    setActiveLine(0);
  }, [stanzaIdx, text.id, currentStanza]);

  useEffect(() => () => stopSpeaking(), []);

  const solvedCount = Object.keys(placed).length;
  const stanzaDone = currentStanza.length > 0 && solvedCount >= currentStanza.length;

  const handlePickWord = (item: { id: string; word: string }) => {
    const line = currentStanza[activeLine];
    if (!line || placed[activeLine]) return;

    setAttempts((a) => a + 1);
    if (normalizeWord(item.word) === normalizeWord(line.endingClean)) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setBestStreak((b) => Math.max(b, nextStreak));
      setHits((h) => h + 1);
      // Musical pentatonic chime matching the line index!
      sound.padNote(activeLine + 2, 0.28);

      const nextPlaced = { ...placed, [activeLine]: line.endingClean };
      setPlaced(nextPlaced);
      setBank((prev) => prev.filter((x) => x.id !== item.id));

      const nextOpen = currentStanza.findIndex((_, i) => !nextPlaced[i]);
      if (nextOpen !== -1) setActiveLine(nextOpen);
    } else {
      setStreak(0);
      setWrongId(item.id);
      sound.wrong();
      window.setTimeout(() => setWrongId(null), 360);
    }
  };

  const handleHint = () => {
    const line = currentStanza[activeLine];
    if (!line) return;
    const match = bank.find(
      (b) => normalizeWord(b.word) === normalizeWord(line.endingClean)
    );
    if (match) {
      sound.hint();
      setAttempts((a) => a + 1);
      handlePickWord(match);
    }
  };

  const handleNext = () => {
    if (stanzaIdx + 1 < stanzas.length) {
      setStanzaIdx((i) => i + 1);
      return;
    }

    const accuracy = attempts > 0 ? Math.min(100, Math.round((hits / attempts) * 100)) : 100;
    const stars: 1 | 2 | 3 = accuracy >= 88 ? 3 : accuracy >= 62 ? 2 : 1;
    const durationSec = Math.max(5, Math.round((Date.now() - startRef.current) / 1000));
    const xpEarned = Math.round(35 + hits * 6 + accuracy * 0.4);
    const detail = `${stanzas.length} строф`;

    if (onEmbeddedFinish) {
      onEmbeddedFinish({ accuracy, xpEarned, stars, durationSec, bestStreak, scoreDetail: detail });
      return;
    }

    recordSession({
      exerciseId: 'rhyme-rhythm',
      exerciseTitle: 'Рифма и ритм',
      skill: 'rhythm',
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
      title: 'Идеальный ритм!',
      subtitle: `Рифма и ритм · «${text.title}»`,
      accuracy,
      xpEarned,
      stars,
      durationSec,
      bestStreak,
      detailLabel: 'Строф',
      detailValue: detail,
    });
  };

  if (summary) {
    return (
      <ExerciseResultModal
        summary={summary}
        onRetry={() => {
          setSummary(null);
          setStanzaIdx(0);
          setAttempts(0);
          setHits(0);
          setStreak(0);
          setBestStreak(0);
          startRef.current = Date.now();
        }}
        onHome={onExit}
        primaryActionLabel={onSwitchText ? 'Другой стих' : undefined}
        onPrimaryAction={onSwitchText}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-vania-grid pb-16">
      <ExerciseHeader
        title={embeddedLabel ?? 'Рифма и ритм'}
        subtitle={`${text.title}${text.rhymeScheme ? ` · схема ${text.rhymeScheme}` : ''}`}
        progress={
          ((stanzaIdx + (stanzaDone ? 1 : solvedCount / Math.max(1, currentStanza.length))) /
            Math.max(1, stanzas.length)) *
          100
        }
        stepLabel={`Строфа ${stanzaIdx + 1} / ${stanzas.length}`}
        streak={streak}
        accentColor="bg-rose-600"
        isSpeaking={isSpeaking}
        onToggleSpeak={
          isSpeechSupported()
            ? () => {
                if (isSpeaking) {
                  stopSpeaking();
                  setIsSpeaking(false);
                } else {
                  const full = currentStanza
                    .map((l) => `${l.prefix}${l.endingClean}${l.endingTrailing}`)
                    .join('\n');
                  speakText(full, {
                    onStart: () => setIsSpeaking(true),
                    onEnd: () => setIsSpeaking(false),
                  });
                }
              }
            : undefined
        }
        onHint={!stanzaDone ? handleHint : undefined}
        hintLabel="Рифма"
        onExit={() => {
          stopSpeaking();
          onExit();
        }}
      />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 sm:py-10 space-y-6">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 text-xs font-extrabold uppercase tracking-wider">
            <Music2 className="w-3.5 h-3.5" />
            Одинаковые буквы рифмуются между собой
          </span>
          {onSwitchText && (
            <button
              type="button"
              onClick={onSwitchText}
              className="text-xs font-bold text-slate-500 hover:text-rose-600 cursor-pointer"
            >
              Выбрать стих
            </button>
          )}
        </div>

        {/* Stanza lines */}
        <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-8 shadow-sm space-y-4">
          {currentStanza.map((line, i) => {
            const doneWord = placed[i];
            const isActive = activeLine === i && !doneWord;
            return (
              <div
                key={i}
                onClick={() => !doneWord && setActiveLine(i)}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 border-2 transition-all ${
                  doneWord
                    ? 'border-emerald-300/70 dark:border-emerald-500/40 bg-emerald-50/40 dark:bg-emerald-500/10'
                    : isActive
                      ? 'border-rose-500 bg-rose-50/50 dark:bg-rose-500/10 ring-2 ring-rose-500/20 cursor-pointer'
                      : 'border-transparent bg-[var(--surface-subtle)]/60 hover:border-slate-300 cursor-pointer'
                }`}
              >
                <p className="font-display font-bold text-lg sm:text-xl leading-snug flex flex-wrap items-baseline gap-1">
                  <span>{line.prefix}</span>
                  {doneWord ? (
                    <motion.span
                      initial={{ scale: 0.75 }}
                      animate={{ scale: 1 }}
                      className={`px-2.5 py-0.5 rounded-lg border font-extrabold ${line.colorClass}`}
                    >
                      {doneWord}
                    </motion.span>
                  ) : (
                    <span
                      className={`px-3 py-0.5 rounded-xl border-2 border-dashed text-sm sm:text-base font-mono-num ${
                        isActive
                          ? 'border-rose-500 text-rose-600 dark:text-rose-300 bg-white dark:bg-slate-900'
                          : 'border-slate-300 dark:border-slate-600 text-slate-400'
                      }`}
                    >
                      _____
                    </span>
                  )}
                  <span>{line.endingTrailing}</span>
                </p>

                <span
                  className={`w-7 h-7 rounded-lg border text-xs font-display font-extrabold flex items-center justify-center shrink-0 ${line.colorClass}`}
                  title={`Схема рифмы: ${line.badge}`}
                >
                  {line.badge}
                </span>
              </div>
            );
          })}
        </div>

        {/* Scrambled rhyme endings bank */}
        {!stanzaDone ? (
          <div className="rounded-3xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] p-5 space-y-3">
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400 text-center">
              Подбери рифму для строки #{activeLine + 1} (метка «{currentStanza[activeLine]?.badge}»)
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {bank.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handlePickWord(item)}
                  className={`btn-tactile px-5 py-3 rounded-2xl border-2 font-display font-bold text-base sm:text-lg transition cursor-pointer ${
                    wrongId === item.id
                      ? 'bg-rose-500 border-rose-600 text-white animate-vania-shake'
                      : 'bg-[var(--surface-card)] border-[var(--border-subtle)] hover:border-rose-500 text-slate-900 dark:text-white'
                  }`}
                >
                  {item.word}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="text-center pt-2">
            <button
              type="button"
              onClick={handleNext}
              className="btn-tactile h-13 px-9 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-display font-bold text-base inline-flex items-center gap-2 cursor-pointer"
            >
              {stanzaIdx + 1 < stanzas.length ? 'Следующая строфа' : 'Завершить стих'}
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
