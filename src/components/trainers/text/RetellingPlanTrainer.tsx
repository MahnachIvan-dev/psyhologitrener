import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  Eye,
  EyeOff,
  Pin,
  Sparkles,
} from 'lucide-react';
import type { TextItem } from '../../../types';
import {
  analyzeRetelling,
  extractAnchorWords,
  normalizeWord,
  splitIntoBlocks,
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

interface RetellingPlanTrainerProps {
  text: TextItem;
  onExit: () => void;
  onSwitchText?: () => void;
  onEmbeddedFinish?: (res: EmbeddedResult) => void;
  embeddedLabel?: string;
}

export function RetellingPlanTrainer({
  text,
  onExit,
  onSwitchText,
  onEmbeddedFinish,
  embeddedLabel,
}: RetellingPlanTrainerProps) {
  const recordSession = useAppStore((s) => s.recordSession);

  const blocks = useMemo(() => splitIntoBlocks(text), [text]);
  const suggestedAnchors = useMemo(
    () =>
      text.anchors && text.anchors.length >= 4
        ? text.anchors
        : extractAnchorWords(text.content, 10),
    [text]
  );

  const [step, setStep] = useState<'anchors' | 'write' | 'review'>('anchors');
  const [selectedAnchors, setSelectedAnchors] = useState<string[]>(suggestedAnchors);
  const [draft, setDraft] = useState('');
  const [showOriginalInReview, setShowOriginalInReview] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [summary, setSummary] = useState<ExerciseSummaryData | null>(null);
  const startRef = useRef(Date.now());

  useEffect(() => {
    setSelectedAnchors(suggestedAnchors);
    setDraft('');
    setStep('anchors');
    startRef.current = Date.now();
    return () => stopSpeaking();
  }, [text.id, suggestedAnchors]);

  const toggleAnchor = (word: string) => {
    const norm = normalizeWord(word);
    if (norm.length < 2) return;
    sound.tap();
    setSelectedAnchors((prev) => {
      const exists = prev.some((w) => normalizeWord(w) === norm);
      if (exists) {
        return prev.filter((w) => normalizeWord(w) !== norm);
      }
      if (prev.length >= 16) return prev;
      return [...prev, word];
    });
  };

  const analysis = useMemo(
    () => analyzeRetelling(draft, selectedAnchors),
    [draft, selectedAnchors]
  );

  const handleFinish = () => {
    const accuracy = analysis.score;
    const stars: 1 | 2 | 3 = accuracy >= 80 ? 3 : accuracy >= 55 ? 2 : 1;
    const durationSec = Math.max(8, Math.round((Date.now() - startRef.current) / 1000));
    const xpEarned = Math.round(50 + accuracy * 0.6 + Math.min(30, analysis.wordCount * 0.5));
    const detail = `${analysis.recalled.length}/${selectedAnchors.length} маячков`;

    if (onEmbeddedFinish) {
      onEmbeddedFinish({
        accuracy,
        xpEarned,
        stars,
        durationSec,
        bestStreak: analysis.recalled.length,
        scoreDetail: detail,
      });
      return;
    }

    recordSession({
      exerciseId: 'retelling-plan',
      exerciseTitle: 'План изложения',
      skill: 'meaning',
      textId: text.id,
      textTitle: text.title,
      accuracy,
      xpEarned,
      stars,
      durationSec,
      bestStreak: analysis.recalled.length,
      scoreDetail: detail,
    });

    setSummary({
      title: 'Изложение проверено!',
      subtitle: `План изложения · «${text.title}»`,
      accuracy,
      xpEarned,
      stars,
      durationSec,
      bestStreak: analysis.recalled.length,
      detailLabel: 'Ключ. идеи',
      detailValue: detail,
      message:
        accuracy >= 80
          ? 'Ты передал почти все опорные мысли текста! На уроке это твёрдая пятёрка.'
          : 'Отличная тренировка пересказа! Обрати внимание на пропущенные слова-маячки.',
    });
  };

  if (summary) {
    return (
      <ExerciseResultModal
        summary={summary}
        onRetry={() => {
          setSummary(null);
          setDraft('');
          setStep('anchors');
          startRef.current = Date.now();
        }}
        onHome={onExit}
        primaryActionLabel={onSwitchText ? 'Другой текст' : undefined}
        onPrimaryAction={onSwitchText}
      />
    );
  }

  const progress = step === 'anchors' ? 30 : step === 'write' ? 68 : 100;

  return (
    <div className="min-h-screen flex flex-col bg-vania-grid pb-16">
      <ExerciseHeader
        title={embeddedLabel ?? 'План изложения'}
        subtitle={text.title}
        progress={progress}
        stepLabel={
          step === 'anchors' ? '1 / 3 · Маячки' : step === 'write' ? '2 / 3 · Пересказ' : '3 / 3 · Разбор'
        }
        accentColor="bg-violet-600"
        isSpeaking={isSpeaking}
        onToggleSpeak={
          isSpeechSupported() && step !== 'write'
            ? () => {
                if (isSpeaking) {
                  stopSpeaking();
                  setIsSpeaking(false);
                } else {
                  speakText(text.content, {
                    onStart: () => setIsSpeaking(true),
                    onEnd: () => setIsSpeaking(false),
                  });
                }
              }
            : undefined
        }
        onExit={() => {
          stopSpeaking();
          onExit();
        }}
      />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-6 space-y-5">
        {step === 'anchors' && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-5"
          >
            <div className="rounded-2xl bg-violet-50 dark:bg-violet-500/15 border border-violet-200 dark:border-violet-500/30 p-4 flex items-start gap-3">
              <Pin className="w-5 h-5 text-violet-600 dark:text-violet-300 shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm text-violet-950 dark:text-violet-100 leading-relaxed">
                <strong>Шаг 1:</strong> Мы уже отметили главные <strong>слова-маячки</strong>.
                Нажимай на любые слова в тексте, чтобы добавить или убрать их из своего плана
                изложения (выбрано: <strong>{selectedAnchors.length}</strong>).
              </div>
            </div>

            <div className="space-y-3">
              {blocks.map((block, bIdx) => {
                const toks = tokenizeWords(block.replace(/\n/g, ' '));
                return (
                  <div
                    key={bIdx}
                    className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-5 sm:p-6 shadow-xs"
                  >
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-violet-600 dark:text-violet-400 mb-2">
                      Микротема #{bIdx + 1}
                    </div>
                    <p className="flex flex-wrap items-baseline gap-x-1 gap-y-1.5 text-base sm:text-lg font-semibold leading-relaxed">
                      {toks.map((tok, tIdx) => {
                        if (!tok.isWord) return <span key={tIdx}>{tok.raw}</span>;
                        const active = selectedAnchors.some(
                          (a) => normalizeWord(a) === normalizeWord(tok.clean)
                        );
                        return (
                          <span key={tIdx} className="inline-flex items-baseline">
                            <span>{tok.leading}</span>
                            <button
                              type="button"
                              onClick={() => toggleAnchor(tok.clean)}
                              className={`px-1.5 py-0.5 rounded-lg transition cursor-pointer ${
                                active
                                  ? 'bg-violet-600 text-white font-display font-bold shadow-xs'
                                  : 'hover:bg-violet-100 dark:hover:bg-violet-500/20 text-slate-800 dark:text-slate-100'
                              }`}
                            >
                              {tok.clean}
                            </button>
                            <span>{tok.trailing}</span>
                          </span>
                        );
                      })}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-center pt-2">
              <button
                type="button"
                disabled={selectedAnchors.length === 0}
                onClick={() => {
                  stopSpeaking();
                  setIsSpeaking(false);
                  sound.tap();
                  setStep('write');
                }}
                className="btn-tactile h-13 px-8 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white font-display font-bold text-base inline-flex items-center gap-2 disabled:opacity-40 cursor-pointer"
              >
                <Sparkles className="w-5 h-5" />
                Скрыть текст и писать изложение
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}

        {step === 'write' && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-5"
          >
            {/* Anchor pills outline — light up live in green as the kid uses them! */}
            <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
                <span className="flex items-center gap-1.5">
                  <Pin className="w-3.5 h-3.5 text-violet-500" />
                  Твой план — опорные слова-маячки (загораются зелёным по мере ввода!):
                </span>
                <span className="font-mono-num text-emerald-600 dark:text-emerald-400">
                  {analysis.recalled.length} / {selectedAnchors.length}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {selectedAnchors.map((word) => {
                  const used = analysis.recalled.includes(word);
                  return (
                    <span
                      key={word}
                      className={`px-3 py-1 rounded-xl text-xs sm:text-sm font-display font-bold border transition-all ${
                        used
                          ? 'bg-emerald-100 dark:bg-emerald-500/20 border-emerald-400 text-emerald-800 dark:text-emerald-200 scale-[1.03]'
                          : 'bg-violet-50 dark:bg-violet-500/15 border-violet-200 dark:border-violet-500/30 text-violet-700 dark:text-violet-300'
                      }`}
                    >
                      {used ? '✓ ' : ''}
                      {word}
                    </span>
                  );
                })}
              </div>
            </div>

            {/* Clean Distraction-Free Editor */}
            <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-5 shadow-sm space-y-3">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={8}
                placeholder={`Перескажи «${text.title}» своими словами, опираясь на маячки выше… Можно менять падежи и порядок фраз — анализатор поймёт корни слов!`}
                className="w-full rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] p-4 text-base sm:text-lg font-medium leading-relaxed focus:outline-none focus:ring-2 focus:ring-violet-500/40 resize-y"
                autoFocus
              />
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                <span>Написано слов: {analysis.wordCount}</span>
                <span>Полнота идей: {analysis.score}%</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setStep('anchors')}
                className="btn-tactile h-12 px-5 rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] font-display font-bold text-sm cursor-pointer"
              >
                ← Вернуться к тексту
              </button>
              <button
                type="button"
                disabled={analysis.wordCount < 3}
                onClick={() => {
                  sound.match();
                  setStep('review');
                }}
                className="btn-tactile h-12 px-8 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white font-display font-bold text-base inline-flex items-center gap-2 disabled:opacity-40 cursor-pointer"
              >
                <BookOpenCheck className="w-5 h-5" />
                Проверить изложение
              </button>
            </div>
          </motion.div>
        )}

        {step === 'review' && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-5"
          >
            {/* Score Banner */}
            <div className="rounded-3xl bg-slate-900 text-white p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-violet-300">
                  Умный разбор пересказа
                </p>
                <h2 className="font-display font-extrabold text-2xl sm:text-3xl mt-1">
                  Сохранено {analysis.score}% ключевых идей
                </h2>
                <p className="text-sm text-slate-300 mt-1">
                  Использовано {analysis.recalled.length} из {selectedAnchors.length} опорных слов ·{' '}
                  {analysis.wordCount} слов в тексте
                </p>
              </div>
              <div className="w-20 h-20 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center font-mono-num font-extrabold text-2xl text-emerald-400 shrink-0">
                {analysis.score}%
              </div>
            </div>

            {/* Recalled vs Missed pills */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 p-4">
                <h3 className="font-display font-bold text-sm text-emerald-800 dark:text-emerald-300 mb-2">
                  ✓ Вспомнил ({analysis.recalled.length})
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {analysis.recalled.map((w) => (
                    <span
                      key={w}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-900 dark:text-emerald-200 text-xs font-bold"
                    >
                      {w}
                    </span>
                  ))}
                  {analysis.recalled.length === 0 && (
                    <span className="text-xs text-slate-500">Пока ни одного</span>
                  )}
                </div>
              </div>

              <div className="rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 p-4">
                <h3 className="font-display font-bold text-sm text-amber-800 dark:text-amber-300 mb-2">
                  ○ Можно добавить ({analysis.missed.length})
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {analysis.missed.map((w) => (
                    <span
                      key={w}
                      className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-900 dark:text-amber-200 text-xs font-bold"
                    >
                      {w}
                    </span>
                  ))}
                  {analysis.missed.length === 0 && (
                    <span className="text-xs text-emerald-700 dark:text-emerald-300 font-bold">
                      Ничего не пропущено! 🎉
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Side-by-side comparison */}
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => setShowOriginalInReview((v) => !v)}
                className="text-xs font-bold text-violet-600 dark:text-violet-400 inline-flex items-center gap-1.5 cursor-pointer"
              >
                {showOriginalInReview ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" /> Скрыть оригинал
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" /> Показать оригинал
                  </>
                )}
              </button>
            </div>

            <div
              className={`grid gap-4 ${showOriginalInReview ? 'md:grid-cols-2' : 'grid-cols-1'}`}
            >
              <div className="rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-5">
                <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-2">
                  Твоё изложение
                </div>
                <p className="text-sm sm:text-base leading-relaxed whitespace-pre-line font-medium">
                  {draft}
                </p>
              </div>
              {showOriginalInReview && (
                <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] p-5">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-2">
                    Оригинал
                  </div>
                  <p className="text-sm sm:text-base leading-relaxed whitespace-pre-line text-slate-600 dark:text-slate-300">
                    {text.content}
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep('write')}
                className="btn-tactile h-12 px-5 rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] font-display font-bold text-sm cursor-pointer"
              >
                Дополнить текст
              </button>
              <button
                type="button"
                onClick={handleFinish}
                className="btn-tactile btn-tactile-emerald h-12 px-8 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="w-5 h-5" />
                Сохранить результат →
              </button>
            </div>
          </motion.div>
        )}
      </main>
    </div>
  );
}
