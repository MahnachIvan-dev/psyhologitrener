import { useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Compass,
  RotateCcw,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import {
  DIAGNOSTIC_DISCLAIMER,
  TEMPERAMENT_INFO,
  TEMPERAMENT_QUESTIONS,
} from '../../data/psychTestsData';
import type { TemperamentTestRecord, TemperamentType } from '../../types/psych';
import { usePsychStore } from '../../store/usePsychStore';
import { useAppStore } from '../../store/useAppStore';
import { interpretTemperament } from '../../utils/psychReportEngine';
import { exportSingleTest } from '../../utils/exportReports';
import { sound } from '../../utils/sound';
import { ExerciseHeader } from '../common/ExerciseHeader';
import { ReportExportBar } from './ReportExportBar';

/** Reusable interactive 2D Eysenck Temperament Quadrant SVG */
export function EysenckQuadrantSvg({
  extraversion,
  neuroticism,
  className = 'w-full max-w-[280px] mx-auto',
}: {
  extraversion: number;
  neuroticism: number;
  className?: string;
}) {
  const cx = 24 + (extraversion / 100) * 192;
  const cy = 24 + ((100 - neuroticism) / 100) * 192;
  return (
    <svg
      viewBox="0 0 240 240"
      className={`block rounded-2xl border border-[var(--border-subtle)] bg-white dark:bg-slate-900 shadow-sm ${className}`}
      role="img"
      aria-label={`Квадрант Айзенка: экстраверсия ${extraversion}, чувствительность ${neuroticism}`}
    >
      <rect x="24" y="24" width="96" height="96" fill="rgba(99,102,241,0.12)" />
      <rect x="120" y="24" width="96" height="96" fill="rgba(239,68,68,0.12)" />
      <rect x="24" y="120" width="96" height="96" fill="rgba(16,185,129,0.12)" />
      <rect x="120" y="120" width="96" height="96" fill="rgba(245,158,11,0.14)" />
      <circle cx="120" cy="120" r="96" fill="none" stroke="rgba(100,116,139,0.22)" strokeDasharray="4 4" />
      <line x1="120" y1="16" x2="120" y2="224" stroke="#64748b" strokeWidth="1.5" />
      <line x1="16" y1="120" x2="224" y2="120" stroke="#64748b" strokeWidth="1.5" />
      <text x="72" y="48" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#4f46e5">МЕЛАНХОЛИК</text>
      <text x="168" y="48" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#dc2626">ХОЛЕРИК</text>
      <text x="72" y="202" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#059669">ФЛЕГМАТИК</text>
      <text x="168" y="202" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#d97706">САНГВИНИК</text>
      <text x="120" y="12" textAnchor="middle" fontSize="8" fontWeight="700" fill="#64748b">ЧУВСТВИТЕЛЬНОСТЬ (N↑)</text>
      <text x="120" y="235" textAnchor="middle" fontSize="8" fontWeight="700" fill="#64748b">СТАБИЛЬНОСТЬ (N↓)</text>
      <text x="10" y="120" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#64748b" transform="rotate(-90 10 120)">ИНТРОВЕРСИЯ</text>
      <text x="231" y="120" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#64748b" transform="rotate(90 231 120)">ЭКСТРАВЕРСИЯ</text>
      <circle cx={cx} cy={cy} r="14" fill="#2563eb" fillOpacity="0.22" />
      <circle cx={cx} cy={cy} r="6.5" fill="#2563eb" stroke="#ffffff" strokeWidth="2.5" />
    </svg>
  );
}

interface TemperamentTestProps {
  onExit: () => void;
  onOpenHubReport?: () => void;
}

const CHOICES = [
  { val: 0, label: 'Совсем не я', sub: 'нет' },
  { val: 1, label: 'Скорее нет', sub: 'редко' },
  { val: 2, label: 'Скорее да', sub: 'часто' },
  { val: 3, label: 'Точно я!', sub: 'да' },
];

export function TemperamentTest({ onExit, onOpenHubReport }: TemperamentTestProps) {
  const { children, activeChildId, specialist, addTemperamentResult } = usePsychStore();
  const recordSession = useAppStore((s) => s.recordSession);

  const child = useMemo(
    () => children.find((c) => c.id === activeChildId) ?? children[0],
    [children, activeChildId]
  );

  const [stage, setStage] = useState<'intro' | 'quiz' | 'report'>('intro');
  const [qIdx, setQIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [savedRecord, setSavedRecord] = useState<TemperamentTestRecord | null>(null);
  const [viewMode, setViewMode] = useState<'psych' | 'kid'>('psych');

  const startRef = useRef(Date.now());
  const qStartRef = useRef(performance.now());
  const latenciesRef = useRef<number[]>([]);

  const computeAndSave = (finalAnswers: Record<string, number>) => {
    const scoreAxis = (axis: 'E' | 'N' | 'L') => {
      const qs = TEMPERAMENT_QUESTIONS.filter((q) => q.axis === axis);
      let sum = 0;
      qs.forEach((q) => {
        const raw = finalAnswers[q.id] ?? 1;
        sum += q.reverse ? 3 - raw : raw;
      });
      return Math.round((sum / (qs.length * 3)) * 100);
    };

    const extraversion = scoreAxis('E');
    const neuroticism = scoreAxis('N');
    const stability = 100 - neuroticism;
    const lieScale = scoreAxis('L');
    const lieWarning = lieScale >= 70;

    // Continuous proximity weighting in 2D Eysenck space so percentages naturally sum to 100%
    const e = extraversion / 100;
    const n = neuroticism / 100;
    const rawW: Record<TemperamentType, number> = {
      choleric: (e + 0.15) * (n + 0.15),
      sanguine: (e + 0.15) * (1 - n + 0.15),
      melancholic: (1 - e + 0.15) * (n + 0.15),
      phlegmatic: (1 - e + 0.15) * (1 - n + 0.15),
    };
    const totalW =
      rawW.choleric + rawW.sanguine + rawW.melancholic + rawW.phlegmatic;
    const shares: Record<TemperamentType, number> = {
      sanguine: Math.round((rawW.sanguine / totalW) * 100),
      choleric: Math.round((rawW.choleric / totalW) * 100),
      phlegmatic: Math.round((rawW.phlegmatic / totalW) * 100),
      melancholic: 0,
    };
    shares.melancholic = Math.max(
      0,
      100 - shares.sanguine - shares.choleric - shares.phlegmatic
    );

    const ordered = (Object.keys(shares) as TemperamentType[]).sort(
      (a, b) => shares[b] - shares[a]
    );
    const primary = ordered[0];
    const secondary = ordered[1];

    const genitive: Record<TemperamentType, string> = {
      sanguine: 'сангвиника',
      choleric: 'холерика',
      phlegmatic: 'флегматика',
      melancholic: 'меланхолика',
    };
    const label =
      shares[primary] >= 52
        ? `Яркий ${TEMPERAMENT_INFO[primary].name.toLowerCase()}`
        : `${TEMPERAMENT_INFO[primary].name} с чертами ${genitive[secondary]}`;

    const nervousSystem: TemperamentTestRecord['nervousSystem'] = {
      strength:
        primary === 'melancholic'
          ? 'пониженная (чувствительная)'
          : stability >= 55
            ? 'высокая'
            : 'средняя',
      balance:
        stability >= 54
          ? 'уравновешенный'
          : extraversion >= 50
            ? 'преобладает возбуждение'
            : 'преобладает торможение',
      mobility:
        extraversion >= 60
          ? 'высокая (быстрая)'
          : extraversion >= 40
            ? 'средняя (гибкая)'
            : 'инертная (размеренная)',
    };

    const avgAnswerMs =
      latenciesRef.current.length > 0
        ? Math.round(
            latenciesRef.current.reduce((a, b) => a + b, 0) /
              latenciesRef.current.length
          )
        : 3200;
    const durationSec = Math.max(15, Math.round((Date.now() - startRef.current) / 1000));

    const saved = addTemperamentResult({
      childId: child.id,
      ageGroup: child.ageGroup,
      extraversion,
      neuroticism,
      stability,
      lieScale,
      lieWarning,
      shares,
      primary,
      secondary,
      label,
      nervousSystem,
      avgAnswerMs,
      durationSec,
    });

    recordSession({
      exerciseId: 'diag-temperament',
      exerciseTitle: 'Диагностика: Темперамент',
      skill: 'meaning',
      accuracy: 100,
      xpEarned: 65,
      stars: 3,
      durationSec,
      bestStreak: 1,
      scoreDetail: TEMPERAMENT_INFO[primary].name,
    });

    sound.victory();
    setSavedRecord(saved);
    setStage('report');
  };

  const pickAnswer = (val: number) => {
    const q = TEMPERAMENT_QUESTIONS[qIdx];
    const dt = Math.min(25000, Math.round(performance.now() - qStartRef.current));
    latenciesRef.current.push(dt);
    qStartRef.current = performance.now();
    sound.tap();
    const next = { ...answers, [q.id]: val };
    setAnswers(next);
    if (qIdx + 1 < TEMPERAMENT_QUESTIONS.length) {
      setQIdx((i) => i + 1);
    } else {
      computeAndSave(next);
    }
  };

  const restart = () => {
    setAnswers({});
    setQIdx(0);
    setSavedRecord(null);
    latenciesRef.current = [];
    startRef.current = Date.now();
    qStartRef.current = performance.now();
    setStage('quiz');
  };

  const conclusion = useMemo(
    () => (savedRecord ? interpretTemperament(savedRecord) : null),
    [savedRecord]
  );

  return (
    <div className="min-h-screen flex flex-col bg-vania-grid pb-16">
      <ExerciseHeader
        title="Тест темперамента (Айзенк + Павлов)"
        subtitle={`Профиль: ${child.name} (${child.ageYears} л. · ${child.ageGroup})`}
        progress={
          stage === 'intro'
            ? 0
            : stage === 'quiz'
              ? (qIdx / TEMPERAMENT_QUESTIONS.length) * 100
              : 100
        }
        stepLabel={
          stage === 'quiz'
            ? `${qIdx + 1} / ${TEMPERAMENT_QUESTIONS.length}`
            : stage === 'report'
              ? 'Отчёт'
              : '24 вопроса'
        }
        accentColor="bg-amber-600"
        onExit={onExit}
      />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-7 flex flex-col justify-center">
        {stage === 'intro' && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-9 shadow-xl text-center space-y-6"
          >
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white mx-auto flex items-center justify-center shadow-lg">
              <Compass className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <span className="inline-block px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-extrabold">
                EPQ-J (Айзенк) + ВНД (Павлов) + шкала искренности · ~4 мин
              </span>
              <h1 className="font-display font-black text-2xl sm:text-3xl">
                Тип темперамента и стиль активности
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 max-w-lg mx-auto">
                Определяет точное соотношение 4 типов темперамента (сангвиник, холерик,
                флегматик, меланхолик), свойства нервной системы и шкалу искренности ответов.
                Отвечай быстро и честно — плохих вариантов нет!
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              {(['sanguine', 'choleric', 'phlegmatic', 'melancholic'] as TemperamentType[]).map((t) => (
                <div key={t} className="rounded-2xl bg-[var(--surface-subtle)] p-3 text-center">
                  <div className="text-2xl">{TEMPERAMENT_INFO[t].emoji}</div>
                  <div className="font-display font-bold mt-1">{TEMPERAMENT_INFO[t].name}</div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={restart}
              className="btn-tactile h-13 px-9 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-display font-bold text-base inline-flex items-center gap-2 cursor-pointer"
            >
              Начать тест
              <ArrowRight className="w-5 h-5" />
            </button>
          </motion.div>
        )}

        {stage === 'quiz' && (
          <motion.div
            key={TEMPERAMENT_QUESTIONS[qIdx].id}
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-9 shadow-xl space-y-7 text-center"
          >
            <div className="space-y-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                Утверждение {qIdx + 1} из {TEMPERAMENT_QUESTIONS.length}
              </span>
              <h2 className="font-display font-extrabold text-xl sm:text-2xl leading-snug min-h-[72px] flex items-center justify-center">
                {TEMPERAMENT_QUESTIONS[qIdx].text[child.ageGroup]}
              </h2>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {CHOICES.map((ch) => (
                <button
                  key={ch.val}
                  type="button"
                  onClick={() => pickAnswer(ch.val)}
                  className={`btn-tactile rounded-2xl border-2 py-4 px-3 flex flex-col items-center gap-1 transition cursor-pointer ${
                    answers[TEMPERAMENT_QUESTIONS[qIdx].id] === ch.val
                      ? 'bg-amber-600 border-amber-700 text-white'
                      : 'bg-[var(--surface-subtle)] border-[var(--border-subtle)] hover:border-amber-400'
                  }`}
                >
                  <span className="font-display font-bold text-sm">{ch.label}</span>
                  <span className="text-[10px] opacity-65">{ch.sub}</span>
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
                Назад
              </button>
            )}
          </motion.div>
        )}

        {stage === 'report' && savedRecord && conclusion && (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-8 shadow-2xl space-y-6"
          >
            <div className="space-y-1">
              <span className="inline-block px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-extrabold">
                {TEMPERAMENT_INFO[savedRecord.primary].badge}
              </span>
              <h2 className="font-display font-black text-2xl sm:text-3xl">
                {TEMPERAMENT_INFO[savedRecord.primary].emoji} {savedRecord.label}
              </h2>
              <p className="text-xs text-slate-500">
                Экстраверсия: <strong>{savedRecord.extraversion}/100</strong> ·
                Чувствительность (N): <strong>{savedRecord.neuroticism}/100</strong> ·
                Шкала искренности (L): <strong>{savedRecord.lieScale}/100</strong> ·
                Ср. ответ: <strong>{(savedRecord.avgAnswerMs / 1000).toFixed(1)}с</strong>
              </p>
            </div>

            {savedRecord.lieWarning && (
              <div className="rounded-2xl bg-amber-50 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-500/40 p-3.5 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <span>
                  <strong>Заметка психологу (L-шкала = {savedRecord.lieScale}%):</strong>{' '}
                  выявлена тенденция к социально желательным («идеальным») ответам. Учитывайте
                  потребность ребёнка в одобрении при интерпретации.
                </span>
              </div>
            )}

            {/* 2D Quadrant + 4 Shares */}
            <div className="grid sm:grid-cols-12 gap-5 items-center">
              <div className="sm:col-span-5">
                <EysenckQuadrantSvg
                  extraversion={savedRecord.extraversion}
                  neuroticism={savedRecord.neuroticism}
                />
              </div>
              <div className="sm:col-span-7 space-y-3">
                {(['sanguine', 'choleric', 'phlegmatic', 'melancholic'] as TemperamentType[]).map((t) => {
                  const info = TEMPERAMENT_INFO[t];
                  const val = savedRecord.shares[t];
                  return (
                    <div key={t} className="space-y-1">
                      <div className="flex justify-between text-xs font-display font-bold">
                        <span>{info.emoji} {info.name}</span>
                        <span className="font-mono-num">{val}%</span>
                      </div>
                      <div className="h-3 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${val}%`, backgroundColor: info.color }}
                        />
                      </div>
                    </div>
                  );
                })}
                <div className="rounded-xl bg-[var(--surface-subtle)] p-3 text-xs space-y-0.5 mt-2">
                  <div><strong>Сила НС:</strong> {savedRecord.nervousSystem.strength}</div>
                  <div><strong>Баланс:</strong> {savedRecord.nervousSystem.balance}</div>
                  <div><strong>Подвижность:</strong> {savedRecord.nervousSystem.mobility}</div>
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
                  viewMode === 'kid' ? 'bg-amber-600 text-white' : 'text-slate-500'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Для ребёнка
              </button>
            </div>

            {viewMode === 'kid' ? (
              <div className="rounded-2xl bg-amber-50 dark:bg-amber-500/12 border border-amber-200 dark:border-amber-500/30 p-5 text-base font-medium leading-relaxed">
                {conclusion.kidSummary}
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-2xl border border-blue-200 dark:border-blue-500/30 bg-blue-50/60 dark:bg-blue-500/10 p-4 space-y-1.5">
                  <div className="font-display font-bold text-blue-700 dark:text-blue-300 uppercase">
                    🩺 Выводы психологу
                  </div>
                  <ul className="list-disc pl-4 space-y-1 leading-relaxed">
                    {conclusion.psychologistRecs.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-500/10 p-4 space-y-1.5">
                  <div className="font-display font-bold text-emerald-700 dark:text-emerald-300 uppercase">
                    👨‍👩‍👧 Обучение и общение
                  </div>
                  <ul className="list-disc pl-4 space-y-1 leading-relaxed">
                    {conclusion.parentRecs.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            <ReportExportBar
              onHtml={() => exportSingleTest({ kind: 'temperament', record: savedRecord }, child, specialist, 'html')}
              onDoc={() => exportSingleTest({ kind: 'temperament', record: savedRecord }, child, specialist, 'doc')}
              onPdf={() => exportSingleTest({ kind: 'temperament', record: savedRecord }, child, specialist, 'pdf')}
              onTxt={() => exportSingleTest({ kind: 'temperament', record: savedRecord }, child, specialist, 'txt')}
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
                onClick={restart}
                className="btn-tactile h-11 px-5 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] font-display font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Заново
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
