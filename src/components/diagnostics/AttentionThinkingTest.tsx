import { useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Cpu,
  Puzzle,
  RotateCcw,
  Sparkles,
  Stethoscope,
  Zap,
} from 'lucide-react';
import {
  DIAGNOSTIC_DISCLAIMER,
  STROOP_COLORS,
  VERBAL_LOGIC_BANK,
  VISUAL_MATRIX_ITEMS,
  type MatrixShapeSpec,
} from '../../data/psychTestsData';
import type { ThinkingTestRecord } from '../../types/psych';
import { usePsychStore } from '../../store/usePsychStore';
import { useAppStore } from '../../store/useAppStore';
import { interpretThinking, scoreToStanine } from '../../utils/psychReportEngine';
import { exportSingleTest } from '../../utils/exportReports';
import { sound } from '../../utils/sound';
import { ExerciseHeader } from '../common/ExerciseHeader';
import { ReportExportBar } from './ReportExportBar';

function MatrixCellSvg({ spec }: { spec: MatrixShapeSpec }) {
  const positions =
    spec.count === 1
      ? [[50, 50, 26]]
      : spec.count === 2
        ? [
            [32, 50, 17],
            [68, 50, 17],
          ]
        : [
            [50, 28, 14],
            [30, 68, 14],
            [70, 68, 14],
          ];
  const fill = spec.fill === 'solid' ? spec.color : 'none';
  const stroke = spec.color;

  return (
    <svg viewBox="0 0 100 100" className="w-full h-full block">
      {positions.map(([cx, cy, r], i) => {
        const rot = spec.rotation ?? 0;
        if (spec.shape === 'circle') {
          return (
            <circle
              key={i}
              cx={cx}
              cy={cy}
              r={r}
              fill={fill}
              stroke={stroke}
              strokeWidth="6"
            />
          );
        }
        if (spec.shape === 'square') {
          return (
            <rect
              key={i}
              x={cx - r}
              y={cy - r}
              width={r * 2}
              height={r * 2}
              rx="4"
              fill={fill}
              stroke={stroke}
              strokeWidth="6"
              transform={`rotate(${rot} ${cx} ${cy})`}
            />
          );
        }
        if (spec.shape === 'diamond') {
          return (
            <polygon
              key={i}
              points={`${cx},${cy - r * 1.15} ${cx + r * 1.15},${cy} ${cx},${cy + r * 1.15} ${cx - r * 1.15},${cy}`}
              fill={fill}
              stroke={stroke}
              strokeWidth="6"
            />
          );
        }
        return (
          <polygon
            key={i}
            points={`${cx},${cy - r * 1.1} ${cx + r * 1.1},${cy + r * 0.95} ${cx - r * 1.1},${cy + r * 0.95}`}
            fill={fill}
            stroke={stroke}
            strokeWidth="6"
            strokeLinejoin="round"
            transform={`rotate(${rot} ${cx} ${cy})`}
          />
        );
      })}
    </svg>
  );
}

interface StroopTrial {
  wordLabel: string;
  inkId: string;
  inkHex: string;
  congruent: boolean;
}

function buildStroopTrials(): StroopTrial[] {
  const trials: StroopTrial[] = [];
  // 4 congruent warmup/baseline + 8 incongruent conflict trials (shuffled lightly)
  for (let i = 0; i < 4; i++) {
    const c = STROOP_COLORS[i % STROOP_COLORS.length];
    trials.push({ wordLabel: c.label, inkId: c.id, inkHex: c.hex, congruent: true });
  }
  for (let i = 0; i < 8; i++) {
    const w = STROOP_COLORS[i % STROOP_COLORS.length];
    const ink = STROOP_COLORS[(i + 1 + (i % 2)) % STROOP_COLORS.length];
    trials.push({ wordLabel: w.label, inkId: ink.id, inkHex: ink.hex, congruent: false });
  }
  return trials;
}

interface AttentionThinkingTestProps {
  onExit: () => void;
  onOpenHubReport?: () => void;
}

export function AttentionThinkingTest({
  onExit,
  onOpenHubReport,
}: AttentionThinkingTestProps) {
  const { children, activeChildId, specialist, addThinkingResult } = usePsychStore();
  const recordSession = useAppStore((s) => s.recordSession);

  const child = useMemo(
    () => children.find((c) => c.id === activeChildId) ?? children[0],
    [children, activeChildId]
  );

  const verbalItems = useMemo(() => VERBAL_LOGIC_BANK[child.ageGroup], [child.ageGroup]);

  const [stage, setStage] = useState<'intro' | 'verbal' | 'matrix' | 'stroop-intro' | 'stroop' | 'report'>('intro');
  const [vIdx, setVIdx] = useState(0);
  const [vCorrect, setVCorrect] = useState(0);

  const [mIdx, setMIdx] = useState(0);
  const [mCorrect, setMCorrect] = useState(0);

  const [stroopTrials, setStroopTrials] = useState<StroopTrial[]>(() => buildStroopTrials());
  const [sIdx, setSIdx] = useState(0);
  const [sErrors, setSErrors] = useState(0);
  const [sWrongShake, setSWrongShake] = useState(false);

  const congTimesRef = useRef<number[]>([]);
  const incongTimesRef = useRef<number[]>([]);
  const trialStartRef = useRef(performance.now());
  const startRef = useRef(Date.now());

  const [savedRecord, setSavedRecord] = useState<ThinkingTestRecord | null>(null);
  const [viewMode, setViewMode] = useState<'psych' | 'kid'>('psych');

  const startTest = () => {
    setVIdx(0);
    setVCorrect(0);
    setMIdx(0);
    setMCorrect(0);
    setStroopTrials(buildStroopTrials());
    setSIdx(0);
    setSErrors(0);
    congTimesRef.current = [];
    incongTimesRef.current = [];
    setSavedRecord(null);
    startRef.current = Date.now();
    sound.tap();
    setStage('verbal');
  };

  const handleVerbal = (choiceIdx: number) => {
    const ok = choiceIdx === verbalItems[vIdx].correctIdx;
    if (ok) sound.correct(1);
    else sound.popBack();
    const nc = ok ? vCorrect + 1 : vCorrect;
    setVCorrect(nc);
    if (vIdx + 1 < verbalItems.length) {
      setVIdx((i) => i + 1);
    } else {
      setStage('matrix');
    }
  };

  const handleMatrix = (choiceIdx: number) => {
    const ok = choiceIdx === VISUAL_MATRIX_ITEMS[mIdx].correctIdx;
    if (ok) sound.correct(1);
    else sound.popBack();
    const nc = ok ? mCorrect + 1 : mCorrect;
    setMCorrect(nc);
    if (mIdx + 1 < VISUAL_MATRIX_ITEMS.length) {
      setMIdx((i) => i + 1);
    } else {
      setStage('stroop-intro');
    }
  };

  const handleStroopTap = (colorId: string) => {
    const cur = stroopTrials[sIdx];
    const dt = Math.min(8000, Math.max(180, Math.round(performance.now() - trialStartRef.current)));
    const ok = colorId === cur.inkId;
    if (ok) {
      sound.padNote(sIdx % 9, 0.1);
      if (cur.congruent) congTimesRef.current.push(dt);
      else incongTimesRef.current.push(dt);
      if (sIdx + 1 < stroopTrials.length) {
        setSIdx((i) => i + 1);
        trialStartRef.current = performance.now();
      } else {
        finalize(sErrors);
      }
    } else {
      sound.wrong();
      setSErrors((e) => e + 1);
      setSWrongShake(true);
      window.setTimeout(() => setSWrongShake(false), 300);
    }
  };

  const finalize = (totalErrors: number) => {
    const verbalLogicPct = Math.round((vCorrect / verbalItems.length) * 100);
    const visualMatrixPct = Math.round((mCorrect / VISUAL_MATRIX_ITEMS.length) * 100);
    const totalTrials = stroopTrials.length;
    const stroopAccuracyPct = Math.max(
      25,
      Math.round((totalTrials / (totalTrials + totalErrors)) * 100)
    );
    const avg = (arr: number[], fb: number) =>
      arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : fb;
    const stroopCongruentMs = avg(congTimesRef.current, 1100);
    const stroopIncongruentMs = avg(incongTimesRef.current, 1500);
    const stroopInterferenceMs = Math.max(0, stroopIncongruentMs - stroopCongruentMs);

    const impulsivityFlag: ThinkingTestRecord['impulsivityFlag'] =
      totalErrors >= 4 || stroopInterferenceMs >= 900
        ? 'повышенная'
        : totalErrors >= 2 || stroopInterferenceMs >= 500
          ? 'умеренная'
          : 'низкая';

    const cognitiveIndex = Math.max(
      15,
      Math.min(
        100,
        Math.round(verbalLogicPct * 0.35 + visualMatrixPct * 0.35 + stroopAccuracyPct * 0.3)
      )
    );
    const stan = scoreToStanine(cognitiveIndex);
    const durationSec = Math.max(15, Math.round((Date.now() - startRef.current) / 1000));

    const saved = addThinkingResult({
      childId: child.id,
      ageGroup: child.ageGroup,
      verbalLogicPct,
      verbalCorrect: vCorrect,
      verbalTotal: verbalItems.length,
      visualMatrixPct,
      visualCorrect: mCorrect,
      visualTotal: VISUAL_MATRIX_ITEMS.length,
      stroopAccuracyPct,
      stroopCongruentMs,
      stroopIncongruentMs,
      stroopInterferenceMs,
      stroopErrors: totalErrors,
      impulsivityFlag,
      cognitiveIndex,
      levelLabel: stan.band,
      durationSec,
    });

    recordSession({
      exerciseId: 'diag-thinking',
      exerciseTitle: 'Диагностика: Мышление и Струп',
      skill: 'structure',
      accuracy: cognitiveIndex,
      xpEarned: 75,
      stars: cognitiveIndex >= 80 ? 3 : cognitiveIndex >= 55 ? 2 : 1,
      durationSec,
      bestStreak: 1,
      scoreDetail: `${cognitiveIndex}/100`,
    });

    sound.victory();
    setSavedRecord(saved);
    setStage('report');
  };

  const conclusion = useMemo(
    () => (savedRecord ? interpretThinking(savedRecord) : null),
    [savedRecord]
  );

  const progress =
    stage === 'intro'
      ? 0
      : stage === 'verbal'
        ? (vIdx / verbalItems.length) * 32
        : stage === 'matrix'
          ? 32 + (mIdx / VISUAL_MATRIX_ITEMS.length) * 33
          : stage === 'stroop-intro'
            ? 65
            : stage === 'stroop'
              ? 65 + (sIdx / stroopTrials.length) * 35
              : 100;

  return (
    <div className="min-h-screen flex flex-col bg-vania-grid pb-16">
      <ExerciseHeader
        title="Мышление, логика и внимание (Струп)"
        subtitle={`Профиль: ${child.name} (${child.ageYears} л. · ${child.ageGroup})`}
        progress={progress}
        stepLabel={
          stage === 'verbal'
            ? `Логика ${vIdx + 1}/${verbalItems.length}`
            : stage === 'matrix'
              ? `Матрицы ${mIdx + 1}/${VISUAL_MATRIX_ITEMS.length}`
              : stage === 'stroop'
                ? `Струп ${sIdx + 1}/${stroopTrials.length}`
                : stage === 'report'
                  ? 'Отчёт'
                  : '3 субтеста'
        }
        accentColor="bg-violet-600"
        onExit={onExit}
      />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-7 flex flex-col justify-center">
        {stage === 'intro' && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-9 shadow-xl text-center space-y-6"
          >
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white mx-auto flex items-center justify-center shadow-lg">
              <Cpu className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <span className="inline-block px-3 py-1 rounded-full bg-violet-50 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300 text-xs font-extrabold">
                Аналогии · Матрицы Равена · Тест Струпа · ~4 мин
              </span>
              <h1 className="font-display font-black text-2xl sm:text-3xl">
                Логика, закономерности и самоконтроль
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 max-w-lg mx-auto">
                Оценивает вербальное и невербальное мышление, а также скорость переключения и
                тормозной контроль внимания (проба Струпа с замером реакции в миллисекундах).
              </p>
            </div>
            <div className="grid sm:grid-cols-3 gap-3 text-left text-xs">
              <div className="rounded-2xl bg-[var(--surface-subtle)] p-4">
                <Sparkles className="w-5 h-5 text-indigo-500 mb-1" />
                <div className="font-display font-bold text-sm">1. Словесная логика</div>
                <p className="text-slate-500">5 аналогий для {child.ageGroup} лет</p>
              </div>
              <div className="rounded-2xl bg-[var(--surface-subtle)] p-4">
                <Puzzle className="w-5 h-5 text-cyan-500 mb-1" />
                <div className="font-display font-bold text-sm">2. Матрицы</div>
                <p className="text-slate-500">4 визуальные закономерности</p>
              </div>
              <div className="rounded-2xl bg-[var(--surface-subtle)] p-4">
                <Zap className="w-5 h-5 text-rose-500 mb-1" />
                <div className="font-display font-bold text-sm">3. Тест Струпа</div>
                <p className="text-slate-500">12 проб на тормозной контроль</p>
              </div>
            </div>
            <button
              type="button"
              onClick={startTest}
              className="btn-tactile h-13 px-9 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white font-display font-bold text-base inline-flex items-center gap-2 cursor-pointer"
            >
              Начать тест
              <ArrowRight className="w-5 h-5" />
            </button>
          </motion.div>
        )}

        {/* SUBTEST 1: VERBAL */}
        {stage === 'verbal' && (
          <motion.div
            key={verbalItems[vIdx].id}
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-9 shadow-xl text-center space-y-6"
          >
            <span className="text-xs font-extrabold uppercase tracking-wider text-violet-600 dark:text-violet-400">
              Субтест 1 из 3 · Словесно-логическое мышление ({vIdx + 1}/{verbalItems.length})
            </span>
            <h2 className="font-display font-extrabold text-xl sm:text-2xl leading-snug">
              {verbalItems[vIdx].prompt}
            </h2>
            <div className="grid sm:grid-cols-2 gap-3 max-w-xl mx-auto">
              {verbalItems[vIdx].options.map((opt, idx) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleVerbal(idx)}
                  className="btn-tactile min-h-[60px] px-5 py-3 rounded-2xl bg-[var(--surface-subtle)] border-2 border-[var(--border-subtle)] hover:border-violet-500 font-display font-bold text-base sm:text-lg capitalize cursor-pointer"
                >
                  {opt}
                </button>
              ))}
            </div>
          </motion.div>
        )}

        {/* SUBTEST 2: VISUAL PATTERN MATRICES */}
        {stage === 'matrix' && (
          <motion.div
            key={VISUAL_MATRIX_ITEMS[mIdx].id}
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-8 shadow-xl text-center space-y-6"
          >
            <div className="space-y-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                Субтест 2 из 3 · Визуальные матрицы ({mIdx + 1}/{VISUAL_MATRIX_ITEMS.length})
              </span>
              <h2 className="font-display font-extrabold text-xl">
                Какая фигура должна стоять на месте «?»
              </h2>
            </div>

            <div className="grid grid-cols-3 gap-2.5 max-w-[280px] mx-auto p-3 rounded-2xl bg-slate-100 dark:bg-slate-800/70 border border-[var(--border-subtle)]">
              {VISUAL_MATRIX_ITEMS[mIdx].cells.map((spec, i) => (
                <div
                  key={i}
                  className="aspect-square rounded-xl bg-white p-2 border border-slate-200 shadow-xs"
                >
                  <MatrixCellSvg spec={spec} />
                </div>
              ))}
              <div className="aspect-square rounded-xl bg-cyan-50 border-2 border-dashed border-cyan-500 flex items-center justify-center font-display font-black text-3xl text-cyan-600">
                ?
              </div>
            </div>

            <div className="grid grid-cols-4 gap-3 max-w-md mx-auto">
              {VISUAL_MATRIX_ITEMS[mIdx].options.map((spec, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleMatrix(idx)}
                  className="btn-tactile aspect-square rounded-2xl bg-white border-2 border-slate-200 hover:border-cyan-500 p-2.5 shadow-sm cursor-pointer"
                  aria-label={`Вариант ${idx + 1}`}
                >
                  <MatrixCellSvg spec={spec} />
                </button>
              ))}
            </div>
          </motion.div>
        )}

        {/* SUBTEST 3 INTRO: STROOP */}
        {stage === 'stroop-intro' && (
          <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-9 shadow-xl text-center space-y-5">
            <span className="text-xs font-extrabold uppercase tracking-wider text-rose-500">
              Субтест 3 из 3 · Тест Струпа (внимание и контроль)
            </span>
            <h2 className="font-display font-black text-2xl sm:text-3xl">
              Нажимай на ЦВЕТ БУКВ, а не на слово!
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
              Например, если слово <strong className="text-blue-600">КРАСНЫЙ</strong> написано{' '}
              <strong>синим</strong> цветом — нажимай кнопку <strong>«СИНИЙ»</strong>! Старайся
              отвечать быстро и без ошибок.
            </p>
            <button
              type="button"
              onClick={() => {
                sound.tap();
                trialStartRef.current = performance.now();
                setStage('stroop');
              }}
              className="btn-tactile h-12 px-8 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-display font-bold cursor-pointer"
            >
              Понятно! Поехали →
            </button>
          </div>
        )}

        {/* SUBTEST 3: STROOP */}
        {stage === 'stroop' && (
          <div
            className={`rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-10 shadow-xl text-center space-y-8 ${
              sWrongShake ? 'animate-shake border-rose-500' : ''
            }`}
          >
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
              Проба {sIdx + 1} / {stroopTrials.length} · Выбери ЦВЕТ БУКВ (ошибок: {sErrors})
            </div>

            <motion.div
              key={sIdx}
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.14 }}
              style={{ color: stroopTrials[sIdx].inkHex }}
              className="font-display font-black text-5xl sm:text-6xl tracking-wider py-4 select-none"
            >
              {stroopTrials[sIdx].wordLabel}
            </motion.div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-xl mx-auto">
              {STROOP_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleStroopTap(c.id)}
                  style={{ backgroundColor: c.hex }}
                  className="btn-tactile h-14 rounded-2xl text-white font-display font-extrabold text-sm tracking-wide shadow-md cursor-pointer"
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>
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
                <span className="inline-block px-3 py-1 rounded-full bg-violet-50 dark:bg-violet-500/20 text-violet-700 dark:text-violet-300 text-xs font-extrabold">
                  {savedRecord.levelLabel} · стенайн {scoreToStanine(savedRecord.cognitiveIndex).stanine}/9
                </span>
                <h2 className="font-display font-black text-2xl sm:text-3xl">
                  Мышление и контроль внимания
                </h2>
                <p className="text-xs text-slate-500">
                  Струп-интерференция: <strong>+{savedRecord.stroopInterferenceMs} мс</strong> ·
                  Импульсивность: <strong>{savedRecord.impulsivityFlag}</strong>
                </p>
              </div>
              <div className="font-mono-num font-black text-4xl sm:text-5xl text-violet-600 dark:text-violet-400">
                {savedRecord.cognitiveIndex}
                <span className="text-lg text-slate-400">/100</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-2xl bg-[var(--surface-subtle)] p-4">
                <div className="font-mono-num font-black text-2xl text-indigo-600">
                  {savedRecord.verbalLogicPct}%
                </div>
                <div className="text-xs font-bold text-slate-500 mt-0.5">
                  Слов. логика ({savedRecord.verbalCorrect}/{savedRecord.verbalTotal})
                </div>
              </div>
              <div className="rounded-2xl bg-[var(--surface-subtle)] p-4">
                <div className="font-mono-num font-black text-2xl text-cyan-600">
                  {savedRecord.visualMatrixPct}%
                </div>
                <div className="text-xs font-bold text-slate-500 mt-0.5">
                  Матрицы ({savedRecord.visualCorrect}/{savedRecord.visualTotal})
                </div>
              </div>
              <div className="rounded-2xl bg-[var(--surface-subtle)] p-4">
                <div className="font-mono-num font-black text-2xl text-emerald-600">
                  {savedRecord.stroopAccuracyPct}%
                </div>
                <div className="text-xs font-bold text-slate-500 mt-0.5">
                  Струп ({savedRecord.stroopErrors} ош.)
                </div>
              </div>
            </div>

            <div className="flex gap-1.5 p-1 rounded-2xl bg-[var(--surface-subtle)] w-fit text-xs font-bold">
              <button
                type="button"
                onClick={() => setViewMode('psych')}
                className={`px-3.5 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'psych' ? 'bg-slate-900 text-white' : 'text-slate-500'
                }`}
              >
                <Stethoscope className="w-3.5 h-3.5" />
                Психологу и родителям
              </button>
              <button
                type="button"
                onClick={() => setViewMode('kid')}
                className={`px-3.5 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'kid' ? 'bg-violet-600 text-white' : 'text-slate-500'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Для ребёнка
              </button>
            </div>

            {viewMode === 'kid' ? (
              <div className="rounded-2xl bg-violet-50 dark:bg-violet-500/12 border border-violet-200 dark:border-violet-500/30 p-4 text-sm font-medium">
                {conclusion.kidSummary}
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-2xl bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 p-4 space-y-1">
                  <div className="font-display font-bold text-blue-700 dark:text-blue-300 uppercase">
                    🩺 Выводы психологу
                  </div>
                  <ul className="list-disc pl-4 space-y-1">
                    {conclusion.psychologistRecs.map((r, i) => <li key={i}>{r}</li>)}
                  </ul>
                </div>
                <div className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 p-4 space-y-1">
                  <div className="font-display font-bold text-emerald-700 dark:text-emerald-300 uppercase">
                    👨‍👩‍👧 Родителям и учителю
                  </div>
                  <ul className="list-disc pl-4 space-y-1">
                    {[...conclusion.parentRecs, ...conclusion.teacherRecs].map((r, i) => <li key={i}>{r}</li>)}
                  </ul>
                </div>
              </div>
            )}

            <ReportExportBar
              onHtml={() => exportSingleTest({ kind: 'thinking', record: savedRecord }, child, specialist, 'html')}
              onDoc={() => exportSingleTest({ kind: 'thinking', record: savedRecord }, child, specialist, 'doc')}
              onPdf={() => exportSingleTest({ kind: 'thinking', record: savedRecord }, child, specialist, 'pdf')}
              onTxt={() => exportSingleTest({ kind: 'thinking', record: savedRecord }, child, specialist, 'txt')}
            />

            <p className="text-[11px] text-slate-400">{DIAGNOSTIC_DISCLAIMER}</p>

            <div className="flex flex-wrap items-center justify-center gap-3">
              {onOpenHubReport && (
                <button
                  type="button"
                  onClick={onOpenHubReport}
                  className="btn-tactile h-11 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-display font-bold text-sm cursor-pointer"
                >
                  Сводный отчёт ребёнка
                </button>
              )}
              <button
                type="button"
                onClick={startTest}
                className="btn-tactile h-11 px-5 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] font-display font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Повторить
              </button>
              <button
                type="button"
                onClick={onExit}
                className="btn-tactile h-11 px-5 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-display font-bold text-sm cursor-pointer"
              >
                В кабинет
              </button>
            </div>
          </motion.div>
        )}
      </main>
    </div>
  );
}
