import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Eye, Keyboard, Mic, RotateCcw } from 'lucide-react';
import type { TextItem } from '../../../types';
import {
  normalizeWord,
  toFirstLetterMask,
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

interface FirstLettersTrainerProps {
  text: TextItem;
  onExit: () => void;
  onSwitchText?: () => void;
  onEmbeddedFinish?: (res: EmbeddedResult) => void;
  embeddedLabel?: string;
}

export function FirstLettersTrainer({
  text,
  onExit,
  onSwitchText,
  onEmbeddedFinish,
  embeddedLabel,
}: FirstLettersTrainerProps) {
  const ageGroup = useAppStore((s) => s.ageGroup);
  const recordSession = useAppStore((s) => s.recordSession);

  const excerpt = useMemo(() => {
    const blocks = text.content.trim().split(/\n\s*\n+/);
    if (ageGroup === '6-8' && blocks.length > 2) return blocks.slice(0, 2).join('\n\n');
    return blocks.slice(0, 3).join('\n\n');
  }, [text.content, ageGroup]);

  const { lines, flatTokens, maskableIndices } = useMemo(() => {
    const rawLines = excerpt.split('\n');
    const out: Array<{ tokens: WordToken[]; start: number }> = [];
    const flat: WordToken[] = [];
    for (const rl of rawLines) {
      const start = flat.length;
      const toks = rl.trim() ? tokenizeWords(rl) : [];
      out.push({ tokens: toks, start });
      flat.push(...toks);
    }
    const maskable = flat
      .map((t, i) => ({ t, i }))
      .filter(({ t }) => t.isWord && t.clean.length >= 2)
      .map(({ i }) => i);
    return { lines: out, flatTokens: flat, maskableIndices: maskable };
  }, [excerpt]);

  const [mode, setMode] = useState<'self' | 'type'>('self');
  const [showLetters, setShowLetters] = useState<1 | 2>(1);
  const [revealed, setRevealed] = useState<Record<number, 'knew' | 'peeked'>>({});
  const [cursorIdx, setCursorIdx] = useState<number>(maskableIndices[0] ?? 0);
  const [typed, setTyped] = useState('');
  const [shake, setShake] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [summary, setSummary] = useState<ExerciseSummaryData | null>(null);
  const startRef = useRef(Date.now());
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setRevealed({});
    setCursorIdx(maskableIndices[0] ?? 0);
    setTyped('');
    setStreak(0);
    setBestStreak(0);
    startRef.current = Date.now();
  }, [text.id, maskableIndices]);

  useEffect(() => () => stopSpeaking(), []);

  const doneCount = Object.keys(revealed).length;
  const knewCount = Object.values(revealed).filter((v) => v === 'knew').length;
  const allDone = maskableIndices.length > 0 && doneCount >= maskableIndices.length;

  const markWord = (gIdx: number, status: 'knew' | 'peeked') => {
    const next = { ...revealed, [gIdx]: status };
    setRevealed(next);
    if (status === 'knew') {
      const ns = streak + 1;
      setStreak(ns);
      setBestStreak((b) => Math.max(b, ns));
      sound.correct(ns);
    } else {
      setStreak(0);
      sound.hint();
    }
    const nextCursor =
      maskableIndices.find((i) => i > gIdx && !next[i]) ??
      maskableIndices.find((i) => !next[i]);
    if (nextCursor !== undefined) {
      setCursorIdx(nextCursor);
    }
  };

  const handleTypeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const tok = flatTokens[cursorIdx];
    if (!tok || !typed.trim()) return;
    if (normalizeWord(typed) === normalizeWord(tok.clean)) {
      markWord(cursorIdx, 'knew');
      setTyped('');
      inputRef.current?.focus();
    } else {
      setShake(true);
      setStreak(0);
      sound.wrong();
      window.setTimeout(() => setShake(false), 340);
    }
  };

  const handleRevealLine = (start: number, len: number) => {
    const next = { ...revealed };
    for (let i = start; i < start + len; i++) {
      if (maskableIndices.includes(i) && !next[i]) {
        next[i] = 'knew';
      }
    }
    setRevealed(next);
    const ns = streak + 1;
    setStreak(ns);
    setBestStreak((b) => Math.max(b, ns));
    sound.match();
  };

  const handleFinish = () => {
    const accuracy =
      maskableIndices.length > 0
        ? Math.round((knewCount / maskableIndices.length) * 100)
        : 100;
    const stars: 1 | 2 | 3 = accuracy >= 85 ? 3 : accuracy >= 60 ? 2 : 1;
    const durationSec = Math.max(5, Math.round((Date.now() - startRef.current) / 1000));
    const xpEarned = Math.round(45 + knewCount * 2.5 + accuracy * 0.4 + (showLetters === 1 ? 15 : 0));
    const detail = `${knewCount}/${maskableIndices.length} слов`;

    if (onEmbeddedFinish) {
      onEmbeddedFinish({
        accuracy,
        xpEarned,
        stars,
        durationSec,
        bestStreak,
        scoreDetail: detail,
      });
      return;
    }

    recordSession({
      exerciseId: 'first-letters',
      exerciseTitle: 'Скелет первых букв',
      skill: 'recall',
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
      title: 'Актёрский метод освоен!',
      subtitle: `Скелет первых букв · «${text.title}»`,
      accuracy,
      xpEarned,
      stars,
      durationSec,
      bestStreak,
      detailLabel: 'Вспомнил сам',
      detailValue: detail,
    });
  };

  if (summary) {
    return (
      <ExerciseResultModal
        summary={summary}
        onRetry={() => {
          setSummary(null);
          setRevealed({});
          setCursorIdx(maskableIndices[0] ?? 0);
          setStreak(0);
          setBestStreak(0);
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
        title={embeddedLabel ?? 'Скелет первых букв'}
        subtitle={text.title}
        progress={maskableIndices.length ? (doneCount / maskableIndices.length) * 100 : 0}
        stepLabel={`${doneCount} / ${maskableIndices.length}`}
        streak={streak}
        accentColor="bg-teal-600"
        isSpeaking={isSpeaking}
        onToggleSpeak={
          isSpeechSupported()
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
        onHint={
          !allDone ? () => markWord(cursorIdx, 'peeked') : undefined
        }
        hintLabel="Открыть слово"
        onExit={() => {
          stopSpeaking();
          onExit();
        }}
      />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-6 space-y-5">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-1 p-1 rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setMode('self')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                mode === 'self'
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Mic className="w-3.5 h-3.5" />
              Вслух / кликом
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('type');
                setTimeout(() => inputRef.current?.focus(), 40);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                mode === 'type'
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Keyboard className="w-3.5 h-3.5" />
              Точный ввод
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-1 rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs font-bold">
              <button
                type="button"
                onClick={() => setShowLetters(1)}
                className={`px-2.5 py-1 rounded-xl cursor-pointer ${
                  showLetters === 1
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                    : 'text-slate-500'
                }`}
              >
                1 буква
              </button>
              <button
                type="button"
                onClick={() => setShowLetters(2)}
                className={`px-2.5 py-1 rounded-xl cursor-pointer ${
                  showLetters === 2
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                    : 'text-slate-500'
                }`}
              >
                2 буквы
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setRevealed({});
                setCursorIdx(maskableIndices[0] ?? 0);
                sound.popBack();
              }}
              className="p-2 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              title="Спрятать всё снова"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Instruction tip */}
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 bg-teal-50/70 dark:bg-teal-500/10 border border-teal-200/70 dark:border-teal-500/25 rounded-2xl px-4 py-2.5">
          {mode === 'self'
            ? '💡 Проговаривай строки вслух! Нажми на слово, чтобы открыть его (зелёное — знал сам, или нажми «Вся строка ✓» справа).'
            : '⌨️ Вводи выделенное бирюзовым слово целиком и нажимай Enter — буква «ё» засчитывается как «е».'}
        </p>

        {/* Skeleton text card */}
        <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-8 shadow-sm space-y-3">
          {lines.map((line, lIdx) => {
            if (line.tokens.length === 0) return <div key={lIdx} className="h-3" />;
            const lineHasHidden = line.tokens.some(
              (_, tIdx) =>
                maskableIndices.includes(line.start + tIdx) && !revealed[line.start + tIdx]
            );
            return (
              <div
                key={lIdx}
                className="flex flex-wrap items-center justify-between gap-2 py-1 border-b border-dashed border-[var(--border-subtle)]/60 last:border-b-0"
              >
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-2 text-lg sm:text-xl font-semibold leading-relaxed">
                  {line.tokens.map((tok, tIdx) => {
                    const gIdx = line.start + tIdx;
                    const isMaskable = maskableIndices.includes(gIdx);
                    const state = revealed[gIdx];
                    const isCurrent = gIdx === cursorIdx && !state;

                    if (!isMaskable) {
                      return (
                        <span key={gIdx} className="text-slate-700 dark:text-slate-200">
                          {tok.raw}
                        </span>
                      );
                    }

                    if (state) {
                      return (
                        <motion.span
                          key={gIdx}
                          initial={{ opacity: 0.3, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="inline-flex items-baseline"
                        >
                          <span>{tok.leading}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded-lg font-display font-bold ${
                              state === 'knew'
                                ? 'bg-teal-100 dark:bg-teal-500/20 text-teal-800 dark:text-teal-200'
                                : 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-200'
                            }`}
                          >
                            {tok.clean}
                          </span>
                          <span>{tok.trailing}</span>
                        </motion.span>
                      );
                    }

                    return (
                      <span key={gIdx} className="inline-flex items-baseline">
                        <span>{tok.leading}</span>
                        <button
                          type="button"
                          onClick={() => {
                            if (mode === 'self') {
                              setCursorIdx(gIdx);
                              markWord(gIdx, 'knew');
                            } else {
                              setCursorIdx(gIdx);
                              inputRef.current?.focus();
                            }
                          }}
                          className={`px-2 py-0.5 rounded-xl font-mono-num text-base sm:text-lg font-bold tracking-wide transition cursor-pointer border ${
                            isCurrent
                              ? 'bg-teal-50 dark:bg-teal-500/20 border-teal-500 text-teal-700 dark:text-teal-200 ring-2 ring-teal-500/25'
                              : 'bg-[var(--surface-subtle)] border-[var(--border-subtle)] text-slate-600 dark:text-slate-300 hover:border-teal-400'
                          }`}
                        >
                          {toFirstLetterMask(tok.clean, showLetters)}
                        </button>
                        <span>{tok.trailing}</span>
                      </span>
                    );
                  })}
                </div>

                {mode === 'self' && lineHasHidden && (
                  <button
                    type="button"
                    onClick={() => handleRevealLine(line.start, line.tokens.length)}
                    className="shrink-0 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300 hover:bg-teal-600 hover:text-white transition cursor-pointer"
                  >
                    Строка ✓
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Bottom Interactive Bar */}
        {!allDone ? (
          mode === 'type' ? (
            <form
              onSubmit={handleTypeSubmit}
              className="sticky bottom-4 z-20 rounded-3xl bg-[var(--surface-card)]/96 backdrop-blur-xl border border-[var(--border-subtle)] p-4 shadow-xl flex flex-col sm:flex-row gap-2.5"
            >
              <input
                ref={inputRef}
                type="text"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder={`Слово: ${toFirstLetterMask(flatTokens[cursorIdx]?.clean ?? '', showLetters)}`}
                className={`flex-1 h-12 px-4 rounded-2xl bg-[var(--surface-subtle)] border-2 font-display font-bold text-base focus:outline-none ${
                  shake
                    ? 'border-rose-500 animate-vania-shake'
                    : 'border-[var(--border-subtle)] focus:border-teal-500'
                }`}
                autoComplete="off"
              />
              <button
                type="button"
                onClick={() => markWord(cursorIdx, 'peeked')}
                className="btn-tactile h-12 px-4 rounded-2xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300 font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-4 h-4" />
                Показать
              </button>
              <button
                type="submit"
                className="btn-tactile h-12 px-6 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-display font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                Ок
              </button>
            </form>
          ) : (
            <div className="sticky bottom-4 z-20 rounded-3xl bg-[var(--surface-card)]/96 backdrop-blur-xl border border-[var(--border-subtle)] p-4 shadow-xl flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => markWord(cursorIdx, 'peeked')}
                className="btn-tactile h-12 px-5 rounded-2xl bg-amber-50 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-500/40 text-amber-800 dark:text-amber-200 font-display font-bold text-sm flex items-center gap-2 cursor-pointer"
              >
                <Eye className="w-4 h-4" />
                Подсмотрел
              </button>
              <button
                type="button"
                onClick={() => markWord(cursorIdx, 'knew')}
                className="btn-tactile h-12 px-7 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-display font-bold text-sm flex items-center gap-2 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                Вспомнил слово!
              </button>
            </div>
          )
        ) : (
          <div className="text-center pt-2">
            <button
              type="button"
              onClick={handleFinish}
              className="btn-tactile btn-tactile-emerald h-13 px-9 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-bold text-base cursor-pointer"
            >
              Завершить проверку ({knewCount}/{maskableIndices.length}) →
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
