import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  Check,
  Eraser,
  Puzzle,
  Sparkles,
  Type,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { TextItem } from '../../types';
import { extractAnchorWords, normalizeWord, tokenizeWords } from '../../utils/textAnalysis';
import { isSpeechSupported, speakText, stopSpeaking } from '../../utils/speech';
import { useAppStore } from '../../store/useAppStore';
import { ExerciseHeader } from '../common/ExerciseHeader';
import {
  ExerciseResultModal,
  type ExerciseSummaryData,
} from '../common/ExerciseResultModal';
import { WordOrderTrainer, type EmbeddedResult } from './text/WordOrderTrainer';
import { VanishingTextTrainer } from './text/VanishingTextTrainer';
import { FirstLettersTrainer } from './text/FirstLettersTrainer';

interface SmartMemorizeFlowProps {
  text: TextItem;
  onExit: () => void;
  onTriggerLoader: (label: string, action: () => void) => void;
}

const STEPS = [
  { id: 'read', label: 'Чтение и слух', icon: BookOpen },
  { id: 'order', label: 'Порядок слов', icon: Puzzle },
  { id: 'vanish', label: 'Исчезновение 50%', icon: Eraser },
  { id: 'letters', label: 'Первые буквы', icon: Type },
] as const;

export function SmartMemorizeFlow({
  text,
  onExit,
  onTriggerLoader,
}: SmartMemorizeFlowProps) {
  const recordSession = useAppStore((s) => s.recordSession);

  const [stepIdx, setStepIdx] = useState(0);
  const [highlightAnchors, setHighlightAnchors] = useState(true);
  const [rate, setRate] = useState(0.95);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [results, setResults] = useState<EmbeddedResult[]>([]);
  const [summary, setSummary] = useState<ExerciseSummaryData | null>(null);
  const startRef = useRef(Date.now());

  const anchors = useMemo(
    () =>
      new Set(
        (text.anchors && text.anchors.length ? text.anchors : extractAnchorWords(text.content, 10)).map(
          (w) => normalizeWord(w)
        )
      ),
    [text]
  );

  useEffect(() => () => stopSpeaking(), []);

  const handleStageComplete = (res: EmbeddedResult, nextIdx: number, nextLabel: string) => {
    const nextResults = [...results, res];
    setResults(nextResults);

    if (nextIdx >= STEPS.length) {
      const avgAcc = Math.round(
        nextResults.reduce((acc, r) => acc + r.accuracy, 0) / Math.max(1, nextResults.length)
      );
      const totalXp = nextResults.reduce((acc, r) => acc + r.xpEarned, 0) + 60;
      const bestStreak = Math.max(1, ...nextResults.map((r) => r.bestStreak));
      const stars: 1 | 2 | 3 = avgAcc >= 85 ? 3 : avgAcc >= 60 ? 2 : 1;
      const durationSec = Math.max(15, Math.round((Date.now() - startRef.current) / 1000));

      recordSession({
        exerciseId: 'smart-flow',
        exerciseTitle: 'Умное заучивание (4 этапа)',
        skill: 'recall',
        textId: text.id,
        textTitle: text.title,
        accuracy: avgAcc,
        xpEarned: totalXp,
        stars,
        durationSec,
        bestStreak,
        scoreDetail: '4/4 этапа',
      });

      setSummary({
        title: 'Текст выучен!',
        subtitle: `Умное заучивание · «${text.title}»`,
        accuracy: avgAcc,
        xpEarned: totalXp,
        stars,
        durationSec,
        bestStreak,
        detailLabel: 'Пройдено',
        detailValue: '4 / 4 этапа',
        message: 'Поздравляем! Ты прошёл все 4 ступени памяти. Повтори текст завтра для закрепления на 100%!',
      });
      return;
    }

    onTriggerLoader(nextLabel, () => setStepIdx(nextIdx));
  };

  if (summary) {
    return (
      <ExerciseResultModal
        summary={summary}
        onRetry={() => {
          setSummary(null);
          setResults([]);
          setStepIdx(0);
          startRef.current = Date.now();
        }}
        onHome={onExit}
      />
    );
  }

  // Step 2: Word Order (4 key units)
  if (stepIdx === 1) {
    return (
      <WordOrderTrainer
        text={text}
        maxUnits={4}
        embeddedLabel="Этап 2/4 · Конструктор слов"
        onExit={onExit}
        onEmbeddedFinish={(r) => handleStageComplete(r, 2, 'Этап 3/4 · Исчезающие слова…')}
      />
    );
  }

  // Step 3: Vanishing Text 50%
  if (stepIdx === 2) {
    return (
      <VanishingTextTrainer
        text={text}
        initialPercent={50}
        singleStage
        embeddedLabel="Этап 3/4 · Исчезающие слова"
        onExit={onExit}
        onEmbeddedFinish={(r) => handleStageComplete(r, 3, 'Этап 4/4 · Скелет первых букв…')}
      />
    );
  }

  // Step 4: First Letters Exam
  if (stepIdx === 3) {
    return (
      <FirstLettersTrainer
        text={text}
        embeddedLabel="Этап 4/4 · Экзамен первых букв"
        onExit={onExit}
        onEmbeddedFinish={(r) => handleStageComplete(r, 4, 'Считаем результат…')}
      />
    );
  }

  // Step 1: Guided Read & Listen
  const lines = text.content.trim().split('\n');

  return (
    <div className="min-h-screen flex flex-col bg-vania-grid pb-16">
      <ExerciseHeader
        title="Умное заучивание · Этап 1/4"
        subtitle={`${text.title} (${text.author})`}
        progress={20}
        stepLabel="1 / 4"
        accentColor="bg-blue-600"
        onExit={() => {
          stopSpeaking();
          onExit();
        }}
      />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-6 sm:py-8 space-y-6">
        {/* Visual 4-Step Pipeline */}
        <div className="grid grid-cols-4 gap-2">
          {STEPS.map((st, i) => {
            const Icon = st.icon;
            const active = i === stepIdx;
            const done = i < stepIdx;
            return (
              <div
                key={st.id}
                className={`rounded-2xl border p-2.5 sm:p-3 flex flex-col sm:flex-row items-center gap-1.5 sm:gap-2 text-center sm:text-left ${
                  active
                    ? 'bg-blue-600 border-blue-700 text-white shadow-sm'
                    : done
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 text-emerald-700'
                      : 'bg-[var(--surface-card)] border-[var(--border-subtle)] text-slate-400'
                }`}
              >
                <span className="w-6 h-6 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                  {done ? <Check className="w-3.5 h-3.5" /> : <Icon className="w-3.5 h-3.5" />}
                </span>
                <span className="text-[10px] sm:text-xs font-display font-bold leading-tight">
                  {st.label}
                </span>
              </div>
            );
          })}
        </div>

        {/* Reading Card */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-9 shadow-sm space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
            <div>
              <h2 className="font-display font-extrabold text-xl sm:text-2xl">{text.title}</h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">{text.author}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setHighlightAnchors((v) => !v)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  highlightAnchors
                    ? 'bg-blue-50 dark:bg-blue-500/20 border-blue-300 dark:border-blue-500/40 text-blue-700 dark:text-blue-300'
                    : 'bg-[var(--surface-subtle)] border-[var(--border-subtle)] text-slate-500'
                }`}
              >
                Маячки: {highlightAnchors ? 'ВКЛ' : 'ВЫКЛ'}
              </button>

              {isSpeechSupported() && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (isSpeaking) {
                        stopSpeaking();
                        setIsSpeaking(false);
                      } else {
                        speakText(text.content, {
                          rate,
                          onStart: () => setIsSpeaking(true),
                          onEnd: () => setIsSpeaking(false),
                        });
                      }
                    }}
                    className={`btn-tactile px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                      isSpeaking
                        ? 'bg-rose-600 text-white'
                        : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                    }`}
                  >
                    {isSpeaking ? (
                      <>
                        <VolumeX className="w-3.5 h-3.5" /> Стоп
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5" /> Прослушать
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setRate((r) => (r === 0.8 ? 0.95 : r === 0.95 ? 1.15 : 0.8))
                    }
                    className="px-2 py-1.5 rounded-xl text-xs font-mono-num font-bold bg-[var(--surface-subtle)] border border-[var(--border-subtle)] cursor-pointer"
                    title="Скорость речи"
                  >
                    {rate}×
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-2 text-lg sm:text-xl font-semibold leading-relaxed">
            {lines.map((line, lIdx) => {
              if (!line.trim()) return <div key={lIdx} className="h-3" />;
              const toks = tokenizeWords(line);
              return (
                <p key={lIdx} className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
                  {toks.map((tok, tIdx) => {
                    const isKey = highlightAnchors && anchors.has(normalizeWord(tok.clean));
                    return (
                      <span
                        key={tIdx}
                        className={
                          isKey
                            ? 'px-1 rounded-md bg-blue-100/80 dark:bg-blue-500/25 text-blue-900 dark:text-blue-200 font-display font-bold'
                            : 'text-slate-800 dark:text-slate-100'
                        }
                      >
                        {tok.raw}
                      </span>
                    );
                  })}
                </p>
              );
            })}
          </div>

          <div className="rounded-2xl bg-[var(--surface-subtle)] p-4 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            🎬 <strong>Совет:</strong> Прочитай текст вслух 2 раза, представляя яркий «мультфильм» по выделенным синим словам-маячкам. Потом нажми кнопку ниже!
          </div>
        </motion.div>

        <div className="text-center">
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              setIsSpeaking(false);
              onTriggerLoader('Этап 2/4 · Конструктор слов…', () => setStepIdx(1));
            }}
            className="btn-tactile btn-tactile-primary h-13 px-9 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-display font-bold text-base inline-flex items-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-5 h-5" />
            Прочитал! Перейти к сборке слов
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </main>
    </div>
  );
}
