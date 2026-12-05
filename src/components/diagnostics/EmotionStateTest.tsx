import { useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  HeartHandshake,
  Palette,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  DIAGNOSTIC_DISCLAIMER,
  EMOTION_QUESTIONS,
  MOOD_COLORS,
} from '../../data/psychTestsData';
import type { EmotionTestRecord, RiskLevel } from '../../types/psych';
import { usePsychStore } from '../../store/usePsychStore';
import { useAppStore } from '../../store/useAppStore';
import { interpretEmotion } from '../../utils/psychReportEngine';
import { exportSingleTest } from '../../utils/exportReports';
import { sound } from '../../utils/sound';
import { ExerciseHeader } from '../common/ExerciseHeader';
import { ReportExportBar } from './ReportExportBar';

interface EmotionStateTestProps {
  onExit: () => void;
  onOpenHubReport?: () => void;
}

const LIKERT_OPTIONS = [
  { val: 0, label: 'Совсем нет', emoji: '🙂', hint: 'почти никогда' },
  { val: 1, label: 'Редко', emoji: '😌', hint: 'иногда бывает' },
  { val: 2, label: 'Часто', emoji: '🤔', hint: 'довольно часто' },
  { val: 3, label: 'Очень часто', emoji: '💛', hint: 'почти всегда' },
];

export function EmotionStateTest({ onExit, onOpenHubReport }: EmotionStateTestProps) {
  const { children, activeChildId, specialist, addEmotionResult } = usePsychStore();
  const recordSession = useAppStore((s) => s.recordSession);

  const child = useMemo(
    () => children.find((c) => c.id === activeChildId) ?? children[0],
    [children, activeChildId]
  );

  const [stage, setStage] = useState<'intro' | 'colors' | 'questions' | 'ladder' | 'report'>('intro');
  const [colorOrder, setColorOrder] = useState<string[]>([]);
  const [qIdx, setQIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [ladder, setLadder] = useState({
    intellect: 65,
    confidence: 65,
    friendship: 70,
    happiness: 75,
  });
  const [savedRecord, setSavedRecord] = useState<EmotionTestRecord | null>(null);
  const [viewMode, setViewMode] = useState<'psych' | 'kid'>('psych');
  const startRef = useRef(Date.now());

  const handlePickColor = (id: string) => {
    if (colorOrder.includes(id)) return;
    sound.padNote(colorOrder.length % 9, 0.14);
    const next = [...colorOrder, id];
    setColorOrder(next);
  };

  const handleAnswer = (val: number) => {
    const q = EMOTION_QUESTIONS[qIdx];
    sound.tap();
    const next = { ...answers, [q.id]: val };
    setAnswers(next);
    if (qIdx + 1 < EMOTION_QUESTIONS.length) {
      setQIdx((i) => i + 1);
    } else {
      setStage('ladder');
    }
  };

  const finishTest = () => {
    // 1. Color projection score (Luscher-inspired valence of top 3 vs bottom 2)
    let colorRaw = 50;
    const weights = [1.0, 0.75, 0.5, 0.15, -0.15, -0.35, -0.6, -0.85];
    colorOrder.forEach((cid, i) => {
      const mc = MOOD_COLORS.find((x) => x.id === cid);
      if (mc) colorRaw += mc.valence * (weights[i] ?? 0) * 0.65;
    });
    const colorMoodScore = Math.max(15, Math.min(98, Math.round(colorRaw)));

    const first = MOOD_COLORS.find((c) => c.id === colorOrder[0]);
    const last = MOOD_COLORS.find((c) => c.id === colorOrder[colorOrder.length - 1]);
    const colorSummary =
      first && last
        ? `На 1-м месте «${first.name}» (${first.meaningFirst}); на последнем «${last.name}» (${last.meaningLast}).`
        : '';

    // 2. 4 questionnaire scales (each 4 questions * max 3 = 12)
    const calcScale = (scale: 'mood' | 'anxiety' | 'regulation' | 'energy') => {
      const qs = EMOTION_QUESTIONS.filter((q) => q.scale === scale);
      let sum = 0;
      qs.forEach((q) => {
        const raw = answers[q.id] ?? 1;
        sum += q.reverse ? 3 - raw : raw;
      });
      return Math.round((sum / (qs.length * 3)) * 100);
    };

    const mood = calcScale('mood');
    const anxiety = calcScale('anxiety');
    const calmness = 100 - anxiety;
    const regulation = calcScale('regulation');
    const energy = calcScale('energy');

    // 3. Dembo-Rubinstein self-esteem
    const seAvg = Math.round(
      (ladder.intellect + ladder.confidence + ladder.friendship + ladder.happiness) / 4
    );
    const profileLabel: EmotionTestRecord['selfEsteem']['profileLabel'] =
      seAvg < 45
        ? 'заниженная'
        : seAvg <= 76
          ? 'адекватная'
          : seAvg <= 90
            ? 'высокая'
            : 'завышенная';

    const balanceIndex = Math.max(
      12,
      Math.min(
        99,
        Math.round(
          mood * 0.25 +
            calmness * 0.25 +
            regulation * 0.18 +
            energy * 0.18 +
            colorMoodScore * 0.14
        )
      )
    );

    const riskLevel: RiskLevel =
      balanceIndex >= 66 && anxiety < 62 && mood >= 48
        ? 'resource'
        : balanceIndex >= 48 && anxiety < 76
          ? 'attention'
          : 'support';

    const levelLabel =
      riskLevel === 'resource'
        ? 'Ресурсное состояние'
        : riskLevel === 'attention'
          ? 'Умеренное напряжение'
          : 'Нужна поддержка психолога';

    const durationSec = Math.max(15, Math.round((Date.now() - startRef.current) / 1000));
    const saved = addEmotionResult({
      childId: child.id,
      ageGroup: child.ageGroup,
      colorOrder,
      colorMoodScore,
      colorSummary,
      scales: { mood, calmness, anxiety, regulation, energy },
      selfEsteem: { ...ladder, average: seAvg, profileLabel },
      balanceIndex,
      riskLevel,
      levelLabel,
      durationSec,
    });

    recordSession({
      exerciseId: 'diag-emotion',
      exerciseTitle: 'Диагностика: Эмоции и состояние',
      skill: 'meaning',
      accuracy: balanceIndex,
      xpEarned: 60,
      stars: 3,
      durationSec,
      bestStreak: 1,
      scoreDetail: `${balanceIndex}/100`,
    });

    sound.victory();
    setSavedRecord(saved);
    setStage('report');
  };

  const resetAll = () => {
    setColorOrder([]);
    setQIdx(0);
    setAnswers({});
    setLadder({ intellect: 65, confidence: 65, friendship: 70, happiness: 75 });
    setSavedRecord(null);
    startRef.current = Date.now();
    setStage('colors');
  };

  const progress =
    stage === 'intro'
      ? 0
      : stage === 'colors'
        ? (colorOrder.length / 8) * 28
        : stage === 'questions'
          ? 28 + (qIdx / EMOTION_QUESTIONS.length) * 52
          : stage === 'ladder'
            ? 88
            : 100;

  const conclusion = useMemo(
    () => (savedRecord ? interpretEmotion(savedRecord) : null),
    [savedRecord]
  );

  const chartData = useMemo(() => {
    if (!savedRecord) return [];
    return [
      { name: 'Настроение', val: savedRecord.scales.mood, fill: '#10b981' },
      { name: 'Спокойствие', val: savedRecord.scales.calmness, fill: '#2563eb' },
      { name: 'Тревожность', val: savedRecord.scales.anxiety, fill: '#ef4444' },
      { name: 'Регуляция', val: savedRecord.scales.regulation, fill: '#8b5cf6' },
      { name: 'Энергия', val: savedRecord.scales.energy, fill: '#06b6d4' },
      { name: 'Цветовой тон', val: savedRecord.colorMoodScore, fill: '#f59e0b' },
    ];
  }, [savedRecord]);

  return (
    <div className="min-h-screen flex flex-col bg-vania-grid pb-16">
      <ExerciseHeader
        title="Компас эмоций и состояния"
        subtitle={`Профиль: ${child.name} (${child.ageYears} л. · ${child.ageGroup})`}
        progress={progress}
        stepLabel={
          stage === 'intro'
            ? '3 блока'
            : stage === 'colors'
              ? `Цвета ${colorOrder.length}/8`
              : stage === 'questions'
                ? `Вопрос ${qIdx + 1}/${EMOTION_QUESTIONS.length}`
                : stage === 'ladder'
                  ? 'Лесенка'
                  : 'Отчёт'
        }
        accentColor="bg-rose-600"
        onExit={onExit}
      />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-7 flex flex-col justify-center">
        {stage === 'intro' && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-9 shadow-xl text-center space-y-6"
          >
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-rose-500 to-amber-500 text-white mx-auto flex items-center justify-center shadow-lg">
              <HeartHandshake className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <span className="inline-block px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 text-xs font-extrabold">
                Люшер · Филлипс · Дембо-Рубинштейн · ~4 мин
              </span>
              <h1 className="font-display font-black text-2xl sm:text-3xl">
                Эмоциональность и состояние ребёнка
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 max-w-lg mx-auto">
                Здесь нет «правильных» или «неправильных» ответов! Тест бережно определяет
                настроение, уровень тревожности, эмоциональную саморегуляцию, усталость и
                самооценку.
              </p>
            </div>

            <div className="grid sm:grid-cols-3 gap-3 text-left text-xs">
              <div className="rounded-2xl bg-[var(--surface-subtle)] p-4">
                <Palette className="w-5 h-5 text-amber-500 mb-1.5" />
                <div className="font-display font-bold text-sm">1. Выбор цветов</div>
                <p className="text-slate-500 mt-0.5">Проективная шкала настроения (8 цветов)</p>
              </div>
              <div className="rounded-2xl bg-[var(--surface-subtle)] p-4">
                <HeartHandshake className="w-5 h-5 text-rose-500 mb-1.5" />
                <div className="font-display font-bold text-sm">2. 16 ситуаций</div>
                <p className="text-slate-500 mt-0.5">Фон, тревожность, регуляция и ресурс</p>
              </div>
              <div className="rounded-2xl bg-[var(--surface-subtle)] p-4">
                <Sparkles className="w-5 h-5 text-blue-500 mb-1.5" />
                <div className="font-display font-bold text-sm">3. Лесенка «Я»</div>
                <p className="text-slate-500 mt-0.5">Шкала самооценки Дембо-Рубинштейн</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                startRef.current = Date.now();
                sound.tap();
                setStage('colors');
              }}
              className="btn-tactile h-13 px-9 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-display font-bold text-base inline-flex items-center gap-2 cursor-pointer"
            >
              Начать диагностику
              <ArrowRight className="w-5 h-5" />
            </button>
          </motion.div>
        )}

        {/* BLOCK 1: LUSCHER COLOR RANKING */}
        {stage === 'colors' && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-8 shadow-xl space-y-6 text-center"
          >
            <div className="space-y-1.5">
              <span className="text-xs font-extrabold uppercase tracking-wider text-rose-500">
                Блок 1 из 3 · Цветовая проекция
              </span>
              <h2 className="font-display font-extrabold text-xl sm:text-2xl">
                {colorOrder.length < 8
                  ? `Выбери цвет, который нравится прямо сейчас (${colorOrder.length + 1} из 8)`
                  : 'Отлично! Все 8 цветов расставлены по порядку'}
              </h2>
              <p className="text-xs text-slate-500">
                Не думай об одежде или правилах — просто нажимай на самый приятный цвет из оставшихся
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {MOOD_COLORS.map((c) => {
                const pos = colorOrder.indexOf(c.id);
                const chosen = pos !== -1;
                return (
                  <button
                    key={c.id}
                    type="button"
                    disabled={chosen}
                    onClick={() => handlePickColor(c.id)}
                    style={{ backgroundColor: c.hex }}
                    className={`relative h-24 sm:h-28 rounded-2xl border-2 transition-all flex flex-col items-center justify-center p-2 font-display font-extrabold shadow-md ${
                      c.textLight ? 'text-white' : 'text-slate-900'
                    } ${
                      chosen
                        ? 'opacity-30 scale-95 border-transparent cursor-default'
                        : 'border-white/40 hover:scale-[1.04] hover:shadow-xl cursor-pointer active:scale-95'
                    }`}
                  >
                    {chosen ? (
                      <span className="text-2xl font-mono-num">#{pos + 1}</span>
                    ) : (
                      <span className="text-xs sm:text-sm drop-shadow-xs">{c.name}</span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                disabled={colorOrder.length === 0}
                onClick={() => {
                  sound.popBack();
                  setColorOrder((o) => o.slice(0, -1));
                }}
                className="text-xs font-bold text-slate-500 hover:text-rose-600 disabled:opacity-35 inline-flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Отменить последний цвет
              </button>

              {colorOrder.length === 8 && (
                <button
                  type="button"
                  onClick={() => {
                    sound.tap();
                    setStage('questions');
                  }}
                  className="btn-tactile h-12 px-8 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-display font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  Дальше → 16 вопросов
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </motion.div>
        )}

        {/* BLOCK 2: 16 AGE-ADAPTED QUESTIONS */}
        {stage === 'questions' && (
          <motion.div
            key={EMOTION_QUESTIONS[qIdx].id}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-9 shadow-xl space-y-7 text-center"
          >
            <div className="space-y-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-rose-500">
                Блок 2 из 3 · Вопрос {qIdx + 1} из {EMOTION_QUESTIONS.length}
              </span>
              <h2 className="font-display font-extrabold text-xl sm:text-2xl leading-snug min-h-[72px] flex items-center justify-center">
                {EMOTION_QUESTIONS[qIdx].text[child.ageGroup]}
              </h2>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {LIKERT_OPTIONS.map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => handleAnswer(opt.val)}
                  className={`btn-tactile rounded-2xl border-2 p-4 flex flex-col items-center gap-1.5 transition cursor-pointer ${
                    answers[EMOTION_QUESTIONS[qIdx].id] === opt.val
                      ? 'bg-rose-600 border-rose-700 text-white'
                      : 'bg-[var(--surface-subtle)] border-[var(--border-subtle)] hover:border-rose-400'
                  }`}
                >
                  <span className="text-2xl">{opt.emoji}</span>
                  <span className="font-display font-bold text-sm">{opt.label}</span>
                  <span className="text-[10px] opacity-70">{opt.hint}</span>
                </button>
              ))}
            </div>

            {qIdx > 0 && (
              <button
                type="button"
                onClick={() => {
                  sound.popBack();
                  setQIdx((i) => i - 1);
                }}
                className="text-xs font-bold text-slate-400 hover:text-slate-700 dark:hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Предыдущий вопрос
              </button>
            )}
          </motion.div>
        )}

        {/* BLOCK 3: DEMBO-RUBINSTEIN SELF-ESTEEM LADDERS */}
        {stage === 'ladder' && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-8 shadow-xl space-y-6"
          >
            <div className="text-center space-y-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-rose-500">
                Блок 3 из 3 · Лесенка самооценки (Дембо-Рубинштейн)
              </span>
              <h2 className="font-display font-extrabold text-xl sm:text-2xl">
                На какой ступеньке ты видишь себя сейчас?
              </h2>
              <p className="text-xs text-slate-500">
                Передвинь каждый бегунок от 0 (самая нижняя ступенька) до 100 (самая высокая)
              </p>
            </div>

            <div className="space-y-4">
              {(
                [
                  ['intellect', '🧠 Ум и сообразительность', 'accent-blue-600'],
                  ['confidence', '🦁 Смелость и уверенность', 'accent-amber-500'],
                  ['friendship', '🤝 Дружба и общение', 'accent-emerald-600'],
                  ['happiness', '☀️ Счастье и настроение', 'accent-rose-500'],
                ] as const
              ).map(([key, label, accent]) => (
                <div
                  key={key}
                  className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] p-4 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display font-bold text-sm sm:text-base">{label}</span>
                    <span className="font-mono-num font-black text-lg text-rose-600 dark:text-rose-400">
                      {ladder[key]} / 100
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={ladder[key]}
                    onChange={(e) =>
                      setLadder((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                    }
                    className={`w-full h-2.5 rounded-lg cursor-pointer ${accent}`}
                  />
                </div>
              ))}
            </div>

            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={finishTest}
                className="btn-tactile h-13 px-9 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-display font-bold text-base inline-flex items-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="w-5 h-5" />
                Получить заключение
              </button>
            </div>
          </motion.div>
        )}

        {/* REPORT */}
        {stage === 'report' && savedRecord && conclusion && (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-8 shadow-2xl space-y-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold ${
                    savedRecord.riskLevel === 'resource'
                      ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                      : savedRecord.riskLevel === 'attention'
                        ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300'
                        : 'bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {savedRecord.riskLevel === 'support' && <ShieldAlert className="w-3.5 h-3.5" />}
                  {savedRecord.levelLabel}
                </span>
                <h2 className="font-display font-black text-2xl sm:text-3xl">
                  {conclusion.headline}
                </h2>
                <p className="text-xs text-slate-500">
                  Ребёнок: <strong>{child.name}</strong> ({child.ageYears} лет) · Самооценка:{' '}
                  <strong>{savedRecord.selfEsteem.profileLabel}</strong> (
                  {savedRecord.selfEsteem.average}/100)
                </p>
              </div>
              <div className="text-right">
                <div className="font-mono-num font-black text-4xl sm:text-5xl text-rose-600 dark:text-rose-400">
                  {savedRecord.balanceIndex}
                  <span className="text-lg text-slate-400">/100</span>
                </div>
                <div className="text-[11px] font-bold text-slate-400">Индекс благополучия</div>
              </div>
            </div>

            {/* Chart */}
            <div className="h-56 w-full rounded-2xl bg-[var(--surface-subtle)] p-3">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fontWeight: 700 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                  <Tooltip formatter={(v: number) => [`${v}%`, 'Показатель']} />
                  <Bar dataKey="val" radius={[8, 8, 0, 0]}>
                    {chartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Dual Audience Switcher */}
            <div className="flex gap-1.5 p-1 rounded-2xl bg-[var(--surface-subtle)] w-fit text-xs font-bold">
              <button
                type="button"
                onClick={() => setViewMode('psych')}
                className={`px-3.5 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'psych' ? 'bg-slate-900 text-white' : 'text-slate-500'
                }`}
              >
                <Stethoscope className="w-3.5 h-3.5" />
                Для детского психолога и родителей
              </button>
              <button
                type="button"
                onClick={() => setViewMode('kid')}
                className={`px-3.5 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'kid' ? 'bg-rose-600 text-white' : 'text-slate-500'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Для ребёнка
              </button>
            </div>

            {viewMode === 'kid' ? (
              <div className="rounded-2xl bg-rose-50 dark:bg-rose-500/12 border border-rose-200 dark:border-rose-500/30 p-5 text-base font-medium leading-relaxed">
                {conclusion.kidSummary}
              </div>
            ) : (
              <div className="space-y-4 text-sm">
                <div className="rounded-2xl bg-[var(--surface-subtle)] p-4 space-y-2">
                  <div className="font-display font-extrabold text-xs uppercase tracking-wider text-slate-500">
                    Резюме протокола
                  </div>
                  <p className="text-slate-700 dark:text-slate-200">{conclusion.psychologistSummary}</p>
                  <p className="text-xs text-slate-500">{savedRecord.colorSummary}</p>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-blue-200 dark:border-blue-500/30 bg-blue-50/60 dark:bg-blue-500/10 p-4 space-y-1.5">
                    <div className="font-display font-bold text-blue-700 dark:text-blue-300 text-xs uppercase">
                      🩺 Рекомендации психологу
                    </div>
                    <ul className="list-disc pl-4 space-y-1 text-xs leading-relaxed">
                      {conclusion.psychologistRecs.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-500/10 p-4 space-y-1.5">
                    <div className="font-display font-bold text-emerald-700 dark:text-emerald-300 text-xs uppercase">
                      👨‍👩‍👧 Родителям и учителю
                    </div>
                    <ul className="list-disc pl-4 space-y-1 text-xs leading-relaxed">
                      {[...conclusion.parentRecs, ...conclusion.teacherRecs.slice(0, 1)].map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}

            <ReportExportBar
              onHtml={() => exportSingleTest({ kind: 'emotion', record: savedRecord }, child, specialist, 'html')}
              onDoc={() => exportSingleTest({ kind: 'emotion', record: savedRecord }, child, specialist, 'doc')}
              onPdf={() => exportSingleTest({ kind: 'emotion', record: savedRecord }, child, specialist, 'pdf')}
              onTxt={() => exportSingleTest({ kind: 'emotion', record: savedRecord }, child, specialist, 'txt')}
            />

            <p className="text-[11px] text-slate-400 leading-snug">{DIAGNOSTIC_DISCLAIMER}</p>

            <div className="flex flex-wrap items-center justify-center gap-3">
              {onOpenHubReport && (
                <button
                  type="button"
                  onClick={onOpenHubReport}
                  className="btn-tactile h-11 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-display font-bold text-sm cursor-pointer"
                >
                  Открыть сводный отчёт
                </button>
              )}
              <button
                type="button"
                onClick={resetAll}
                className="btn-tactile h-11 px-5 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] font-display font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Пройти снова
              </button>
              <button
                type="button"
                onClick={onExit}
                className="btn-tactile h-11 px-5 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-display font-bold text-sm cursor-pointer"
              >
                В кабинет психолога
              </button>
            </div>
          </motion.div>
        )}
      </main>
    </div>
  );
}
