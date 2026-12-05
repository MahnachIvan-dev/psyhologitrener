import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Check, Eye, Keyboard, MousePointerClick } from 'lucide-react';
import type { TextItem } from '../../../types';
import {
  buildWordChoices,
  normalizeWord,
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

interface VanishingTextTrainerProps {
  text: TextItem;
  initialPercent?: 25 | 50 | 75 | 100;
  singleStage?: boolean;
  onExit: () => void;
  onSwitchText?: () => void;
  onEmbeddedFinish?: (res: EmbeddedResult) => void;
  embeddedLabel?: string;
}

const LEVELS: Array<25 | 50 | 75 | 100> = [25, 50, 75, 100];

interface LineData {
  tokens: WordToken[];
  globalStart: number;
}

export function VanishingTextTrainer({
  text,
  initialPercent = 25,
  singleStage = false,
  onExit,
  onSwitchText,
  onEmbeddedFinish,
  embeddedLabel,
}: VanishingTextTrainerProps) {
  const ageGroup = useAppStore((s) => s.ageGroup);
  const recordSession = useAppStore((s) => s.recordSession);

  // Limit excerpt length gracefully so young learners stay focused and motivated
  const excerpt = useMemo(() => {
    const blocks = text.content.trim().split(/\n\s*\n+/);
    if (ageGroup === '6-8' && blocks.length > 2) {
      return blocks.slice(0, 2).join('\n\n');
    }
    if (blocks.length > 3) {
      return blocks.slice(0, 3).join('\n\n');
    }
    return text.content.trim();
  }, [text.content, ageGroup]);

  const { lines, flatTokens } = useMemo(() => {
    const rawLines = excerpt.split('\n');
    const out: LineData[] = [];
    const flat: WordToken[] = [];
    for (const rl of rawLines) {
      const start = flat.length;
      const toks = rl.trim() ? tokenizeWords(rl) : [];
      out.push({ tokens: toks, globalStart: start });
      flat.push(...toks);
    }
    return { lines: out, flatTokens: flat };
  }, [excerpt]);

  const [levelIdx, setLevelIdx] = useState(() => Math.max(0, LEVELS.indexOf(initialPercent)));
  const [inputMode, setInputMode] = useState<'choice' | 'type'>(
    ageGroup === '12-15' ? 'type' : 'choice'
  );
  const [hiddenIndices, setHiddenIndices] = useState<number[]>([]);
  const [solved, setSolved] = useState<Record<number, boolean>>({});
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [choices, setChoices] = useState<string[]>([]);
  const [typedVal, setTypedVal] = useState('');
  const [wrongPulse, setWrongPulse] = useState(false);
  const [peekIdx, setPeekIdx] = useState<number | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const [attempts, setAttempts] = useState(0);
  const [hits, setHits] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [summary, setSummary] = useState<ExerciseSummaryData | null>(null);
  const startRef = useRef(Date.now());
  const inputRef = useRef<HTMLInputElement | null>(null);

  const percent = LEVELS[levelIdx] ?? 50;

  // Build hidden blanks whenever level or text changes
  useEffect(() => {
    const wordIdxs = flatTokens
      .map((t, i) => ({ t, i }))
      .filter(({ t }) => t.isWord && (percent === 100 || t.clean.length >= 2))
      .map(({ i }) => i);

    const targetCount = Math.max(
      1,
      Math.min(wordIdxs.length, Math.round((wordIdxs.length * percent) / 100))
    );
    const chosen = shuffleArray(wordIdxs)
      .slice(0, targetCount)
      .sort((a, b) => a - b);

    setHiddenIndices(chosen);
    setSolved({});
    setActiveIdx(chosen[0] ?? null);
    setTypedVal('');
  }, [levelIdx, text.id, flatTokens, percent]);

  // Update multiple choice options whenever activeIdx changes
  useEffect(() => {
    if (activeIdx === null) {
      setChoices([]);
      return;
    }
    const tok = flatTokens[activeIdx];
    if (!tok) return;
    setChoices(buildWordChoices(tok.clean, text, 4));
    setTypedVal('');
    if (inputMode === 'type') {
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [activeIdx, flatTokens, text, inputMode]);

  useEffect(() => () => stopSpeaking(), []);

  const solvedCount = Object.keys(solved).length;
  const stageDone = hiddenIndices.length > 0 && solvedCount >= hiddenIndices.length;

  const advanceToNextUnsolved = (nextSolved: Record<number, boolean>, fromIdx: number) => {
    const after = hiddenIndices.find((i) => i > fromIdx && !nextSolved[i]);
    const any = hiddenIndices.find((i) => !nextSolved[i]);
    setActiveIdx(after ?? any ?? null);
  };

  const submitAnswer = (candidate: string) => {
    if (activeIdx === null) return;
    const target = flatTokens[activeIdx];
    if (!target) return;

    setAttempts((a) => a + 1);
    if (normalizeWord(candidate) === normalizeWord(target.clean)) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setBestStreak((b) => Math.max(b, nextStreak));
      setHits((h) => h + 1);
      sound.correct(nextStreak);
      const nextSolved = { ...solved, [activeIdx]: true };
      setSolved(nextSolved);
      advanceToNextUnsolved(nextSolved, activeIdx);
    } else {
      setStreak(0);
      setWrongPulse(true);
      sound.wrong();
      window.setTimeout(() => setWrongPulse(false), 360);
    }
  };

  const handlePeek = () => {
    if (activeIdx === null) return;
    sound.hint();
    setAttempts((a) => a + 1);
    setPeekIdx(activeIdx);
    window.setTimeout(() => setPeekIdx(null), 1100);
  };

  const finishAll = () => {
    const accuracy =
      attempts > 0 ? Math.min(100, Math.round((hits / attempts) * 100)) : 100;
    const stars: 1 | 2 | 3 = accuracy >= 88 ? 3 : accuracy >= 65 ? 2 : 1;
    const durationSec = Math.max(5, Math.round((Date.now() - startRef.current) / 1000));
    const xpEarned = Math.round(40 + hits * 3 + accuracy * 0.4 + bestStreak * 4);
    const detail = `до ${percent}%`;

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
      exerciseId: 'vanishing-text',
      exerciseTitle: 'Исчезающие слова',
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
      title: 'Память на высоте!',
      subtitle: `Исчезающие слова · «${text.title}»`,
      accuracy,
      xpEarned,
      stars,
      durationSec,
      bestStreak,
      detailLabel: 'Скрытие',
      detailValue: detail,
    });
  };

  const toggleSpeak = () => {
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
    } else {
      speakText(excerpt, {
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      });
    }
  };

  if (summary) {
    return (
      <ExerciseResultModal
        summary={summary}
        onRetry={() => {
          setSummary(null);
          setAttempts(0);
          setHits(0);
          setStreak(0);
          setBestStreak(0);
          setLevelIdx(0);
          startRef.current = Date.now();
        }}
        onHome={onExit}
        primaryActionLabel={onSwitchText ? 'Другой текст' : undefined}
        onPrimaryAction={onSwitchText}
      />
    );
  }

  const progress =
    hiddenIndices.length > 0 ? (solvedCount / hiddenIndices.length) * 100 : 0;

  return (
    <div className="min-h-screen flex flex-col bg-vania-grid pb-16">
      <ExerciseHeader
        title={embeddedLabel ?? 'Исчезающие слова'}
        subtitle={`${text.title} · скрыто ${percent}%`}
        progress={progress}
        stepLabel={`${solvedCount} / ${hiddenIndices.length}`}
        streak={streak}
        accentColor="bg-emerald-600"
        isSpeaking={isSpeaking}
        onToggleSpeak={isSpeechSupported() ? toggleSpeak : undefined}
        onHint={activeIdx !== null ? handlePeek : undefined}
        hintLabel="Подсмотреть"
        onExit={() => {
          stopSpeaking();
          onExit();
        }}
      />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-6 space-y-5">
        {/* Controls: Fade Level & Input Mode */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {!singleStage ? (
            <div className="flex items-center gap-1 p-1 rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)]">
              {LEVELS.map((lvl, idx) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setLevelIdx(idx)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-display font-bold transition cursor-pointer ${
                    idx === levelIdx
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-[var(--surface-subtle)]'
                  }`}
                >
                  {lvl}%
                </button>
              ))}
            </div>
          ) : (
            <span className="px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-bold border border-emerald-200 dark:border-emerald-500/30">
              Скрыто {percent}% слов
            </span>
          )}

          <div className="flex items-center gap-1 p-1 rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setInputMode('choice')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
                inputMode === 'choice'
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <MousePointerClick className="w-3.5 h-3.5" />
              Выбор
            </button>
            <button
              type="button"
              onClick={() => setInputMode('type')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
                inputMode === 'type'
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Keyboard className="w-3.5 h-3.5" />
              Ввод
            </button>
          </div>
        </div>

        {/* Text Canvas Card */}
        <div
          className={`rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-8 shadow-sm ${
            text.category === 'poem' ? 'text-center sm:text-left' : 'text-left'
          }`}
        >
          <div className="space-y-2.5 leading-[2.35] text-lg sm:text-xl font-semibold">
            {lines.map((line, lIdx) => {
              if (line.tokens.length === 0) {
                return <div key={lIdx} className="h-3" />;
              }
              return (
                <p
                  key={lIdx}
                  className="flex flex-wrap items-baseline gap-x-1.5 gap-y-2"
                >
                  {line.tokens.map((tok, tIdx) => {
                    const gIdx = line.globalStart + tIdx;
                    const isHidden = hiddenIndices.includes(gIdx);
                    const isSolved = Boolean(solved[gIdx]);
                    const isActive = activeIdx === gIdx;
                    const isPeeking = peekIdx === gIdx;

                    if (!isHidden) {
                      return (
                        <span key={gIdx} className="text-slate-800 dark:text-slate-100">
                          {tok.raw}
                        </span>
                      );
                    }

                    if (isSolved) {
                      return (
                        <motion.span
                          key={gIdx}
                          initial={{ scale: 0.85, opacity: 0.4 }}
                          animate={{ scale: 1, opacity: 1 }}
                          className="inline-flex items-baseline"
                        >
                          <span>{tok.leading}</span>
                          <span className="px-2 py-0.5 rounded-lg bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-display font-bold border border-emerald-300/70 dark:border-emerald-500/40">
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
                            sound.tap();
                            setActiveIdx(gIdx);
                          }}
                          style={{
                            minWidth: `${Math.max(44, Math.min(148, tok.clean.length * 13))}px`,
                          }}
                          className={`px-2.5 py-0.5 rounded-xl border-2 font-mono-num text-sm sm:text-base font-bold transition-all cursor-pointer ${
                            isActive
                              ? `border-emerald-500 bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-200 ring-4 ring-emerald-500/15 ${
                                  wrongPulse ? 'animate-vania-shake border-rose-500 bg-rose-50' : ''
                                }`
                              : 'border-dashed border-slate-300 dark:border-slate-600 bg-[var(--surface-subtle)] text-slate-400 hover:border-emerald-400'
                          }`}
                        >
                          {isPeeking ? (
                            <span className="font-display text-slate-900 dark:text-white">
                              {tok.clean}
                            </span>
                          ) : isActive ? (
                            `${tok.clean[0]}…`
                          ) : (
                            '•'.repeat(Math.min(5, Math.max(2, Math.ceil(tok.clean.length / 2))))
                          )}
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

        {/* Sticky Interactive Recall Dock */}
        <AnimatePresence mode="wait">
          {!stageDone && activeIdx !== null ? (
            <motion.div
              key={`dock-${activeIdx}-${inputMode}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="sticky bottom-4 z-20 rounded-3xl bg-[var(--surface-card)]/96 backdrop-blur-xl border border-[var(--border-subtle)] p-4 sm:p-5 shadow-xl"
            >
              {inputMode === 'choice' ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
                    <span>
                      Выбери пропущенное слово (начинается на «
                      <strong className="text-emerald-600 dark:text-emerald-400">
                        {flatTokens[activeIdx]?.clean[0]}
                      </strong>
                      »)
                    </span>
                    <button
                      type="button"
                      onClick={handlePeek}
                      className="inline-flex items-center gap-1 hover:text-emerald-600 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Мельком
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {choices.map((ch) => (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => submitAnswer(ch)}
                        className="btn-tactile h-12 px-3 rounded-2xl bg-[var(--surface-subtle)] hover:bg-emerald-600 hover:text-white border border-[var(--border-subtle)] hover:border-emerald-700 font-display font-bold text-sm sm:text-base transition cursor-pointer truncate"
                      >
                        {ch}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (typedVal.trim()) submitAnswer(typedVal);
                  }}
                  className="flex flex-col sm:flex-row gap-2.5"
                >
                  <input
                    ref={inputRef}
                    type="text"
                    value={typedVal}
                    onChange={(e) => setTypedVal(e.target.value)}
                    placeholder={`Введи слово (${flatTokens[activeIdx]?.clean[0]}___, ${flatTokens[activeIdx]?.clean.length} букв)…`}
                    className={`flex-1 h-12 px-4 rounded-2xl bg-[var(--surface-subtle)] border-2 font-display font-bold text-base focus:outline-none ${
                      wrongPulse
                        ? 'border-rose-500 animate-vania-shake'
                        : 'border-[var(--border-subtle)] focus:border-emerald-500'
                    }`}
                    autoComplete="off"
                    autoCapitalize="off"
                  />
                  <button
                    type="submit"
                    className="btn-tactile btn-tactile-emerald h-12 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    Проверить
                  </button>
                </form>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="stage-done"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="rounded-3xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 p-6 text-center space-y-4"
            >
              <p className="font-display font-extrabold text-xl text-emerald-800 dark:text-emerald-200">
                🎉 Этап {percent}% полностью восстановлен!
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                {!singleStage && levelIdx + 1 < LEVELS.length && (
                  <button
                    type="button"
                    onClick={() => setLevelIdx((i) => i + 1)}
                    className="btn-tactile btn-tactile-emerald h-12 px-7 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-bold text-sm sm:text-base flex items-center gap-2 cursor-pointer"
                  >
                    Усложнить до {LEVELS[levelIdx + 1]}%
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={finishAll}
                  className="btn-tactile btn-tactile-primary h-12 px-7 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-display font-bold text-sm sm:text-base cursor-pointer"
                >
                  {singleStage ? 'Продолжить →' : 'Завершить и забрать XP'}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
