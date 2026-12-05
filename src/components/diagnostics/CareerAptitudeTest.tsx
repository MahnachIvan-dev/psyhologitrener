import { useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  RotateCcw,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import {
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import {
  CAREER_QUESTIONS,
  DIAGNOSTIC_DISCLAIMER,
  GARDNER_META,
  HOLLAND_META,
  KLIMOV_META,
} from '../../data/psychTestsData';
import type {
  CareerTestRecord,
  GardnerType,
  HollandCode,
  KlimovSphere,
} from '../../types/psych';
import { usePsychStore } from '../../store/usePsychStore';
import { useAppStore } from '../../store/useAppStore';
import {
  computeSynergeticProfessions,
  interpretCareer,
} from '../../utils/psychReportEngine';
import { exportSingleTest } from '../../utils/exportReports';
import { sound } from '../../utils/sound';
import { ExerciseHeader } from '../common/ExerciseHeader';
import { ReportExportBar } from './ReportExportBar';

interface CareerAptitudeTestProps {
  onExit: () => void;
  onOpenHubReport?: () => void;
}

const INTEREST_CHOICES = [
  { val: 0, label: 'Не интересно', emoji: '😐' },
  { val: 1, label: 'Немного', emoji: '🙂' },
  { val: 2, label: 'Нравится!', emoji: '😄' },
  { val: 3, label: 'Обожаю!', emoji: '🤩' },
];

export function CareerAptitudeTest({ onExit, onOpenHubReport }: CareerAptitudeTestProps) {
  const {
    children,
    activeChildId,
    specialist,
    modalityResults,
    temperamentResults,
    addCareerResult,
  } = usePsychStore();
  const recordSession = useAppStore((s) => s.recordSession);

  const child = useMemo(
    () => children.find((c) => c.id === activeChildId) ?? children[0],
    [children, activeChildId]
  );

  const latestModality = useMemo(
    () => modalityResults.find((r) => r.childId === child.id),
    [modalityResults, child.id]
  );
  const latestTemp = useMemo(
    () => temperamentResults.find((r) => r.childId === child.id),
    [temperamentResults, child.id]
  );

  const [stage, setStage] = useState<'intro' | 'quiz' | 'report'>('intro');
  const [qIdx, setQIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [savedRecord, setSavedRecord] = useState<CareerTestRecord | null>(null);
  const [viewMode, setViewMode] = useState<'psych' | 'kid'>('kid');
  const startRef = useRef(Date.now());

  const finalize = (finalAnswers: Record<string, number>) => {
    const kSum: Record<KlimovSphere, { s: number; m: number }> = {
      people: { s: 0, m: 0 },
      tech: { s: 0, m: 0 },
      sign: { s: 0, m: 0 },
      art: { s: 0, m: 0 },
      nature: { s: 0, m: 0 },
    };
    const hSum: Record<HollandCode, { s: number; m: number }> = {
      R: { s: 0, m: 0 },
      I: { s: 0, m: 0 },
      A: { s: 0, m: 0 },
      S: { s: 0, m: 0 },
      E: { s: 0, m: 0 },
      C: { s: 0, m: 0 },
    };
    const gSum: Record<GardnerType, { s: number; m: number }> = {
      linguistic: { s: 0, m: 0 },
      logical: { s: 0, m: 0 },
      spatial: { s: 0, m: 0 },
      musical: { s: 0, m: 0 },
      bodily: { s: 0, m: 0 },
      interpersonal: { s: 0, m: 0 },
      intrapersonal: { s: 0, m: 0 },
      naturalist: { s: 0, m: 0 },
    };

    CAREER_QUESTIONS.forEach((q) => {
      const v = finalAnswers[q.id] ?? 1;
      kSum[q.klimov].s += v;
      kSum[q.klimov].m += 3;
      hSum[q.holland].s += v;
      hSum[q.holland].m += 3;
      gSum[q.gardner].s += v;
      gSum[q.gardner].m += 3;
    });

    const pct = (o: { s: number; m: number }) =>
      o.m > 0 ? Math.round((o.s / o.m) * 100) : 50;

    const klimov: Record<KlimovSphere, number> = {
      people: pct(kSum.people),
      tech: pct(kSum.tech),
      sign: pct(kSum.sign),
      art: pct(kSum.art),
      nature: pct(kSum.nature),
    };
    const holland: Record<HollandCode, number> = {
      R: pct(hSum.R),
      I: pct(hSum.I),
      A: pct(hSum.A),
      S: pct(hSum.S),
      E: pct(hSum.E),
      C: pct(hSum.C),
    };
    const gardner: Record<GardnerType, number> = {
      linguistic: pct(gSum.linguistic),
      logical: pct(gSum.logical),
      spatial: pct(gSum.spatial),
      musical: pct(gSum.musical),
      bodily: pct(gSum.bodily),
      interpersonal: pct(gSum.interpersonal),
      intrapersonal: pct(gSum.intrapersonal),
      naturalist: pct(gSum.naturalist),
    };

    const sortedK = (Object.keys(klimov) as KlimovSphere[]).sort(
      (a, b) => klimov[b] - klimov[a]
    );
    const sortedH = (Object.keys(holland) as HollandCode[]).sort(
      (a, b) => holland[b] - holland[a]
    );
    const hollandCode = sortedH.slice(0, 3).join('');

    const topProfessions = computeSynergeticProfessions(
      klimov,
      holland,
      child.ageGroup,
      latestModality,
      latestTemp
    );

    const durationSec = Math.max(15, Math.round((Date.now() - startRef.current) / 1000));
    const saved = addCareerResult({
      childId: child.id,
      ageGroup: child.ageGroup,
      klimov,
      holland,
      gardner,
      topSphere: sortedK[0],
      secondSphere: sortedK[1],
      hollandCode,
      topProfessions,
      durationSec,
    });

    recordSession({
      exerciseId: 'diag-career',
      exerciseTitle: 'Диагностика: Профориентация',
      skill: 'meaning',
      accuracy: 100,
      xpEarned: 70,
      stars: 3,
      durationSec,
      bestStreak: 1,
      scoreDetail: hollandCode,
    });

    sound.victory();
    setSavedRecord(saved);
    setStage('report');
  };

  const handlePick = (val: number) => {
    const q = CAREER_QUESTIONS[qIdx];
    sound.padNote(val * 2, 0.12);
    const next = { ...answers, [q.id]: val };
    setAnswers(next);
    if (qIdx + 1 < CAREER_QUESTIONS.length) {
      setQIdx((i) => i + 1);
    } else {
      finalize(next);
    }
  };

  const restart = () => {
    setAnswers({});
    setQIdx(0);
    setSavedRecord(null);
    startRef.current = Date.now();
    setStage('quiz');
  };

  const radarData = useMemo(() => {
    if (!savedRecord) return [];
    return (Object.keys(KLIMOV_META) as KlimovSphere[]).map((k) => ({
      sphere: KLIMOV_META[k].short,
      score: savedRecord.klimov[k],
    }));
  }, [savedRecord]);

  const topGardner = useMemo(() => {
    if (!savedRecord) return [];
    return (Object.keys(savedRecord.gardner) as GardnerType[])
      .sort((a, b) => savedRecord.gardner[b] - savedRecord.gardner[a])
      .slice(0, 4);
  }, [savedRecord]);

  const conclusion = useMemo(
    () => (savedRecord ? interpretCareer(savedRecord) : null),
    [savedRecord]
  );

  return (
    <div className="min-h-screen flex flex-col bg-vania-grid pb-16">
      <ExerciseHeader
        title="Профориентация и способности"
        subtitle={`Профиль: ${child.name} (${child.ageYears} л. · ${child.ageGroup})`}
        progress={
          stage === 'intro'
            ? 0
            : stage === 'quiz'
              ? (qIdx / CAREER_QUESTIONS.length) * 100
              : 100
        }
        stepLabel={
          stage === 'quiz'
            ? `${qIdx + 1} / ${CAREER_QUESTIONS.length}`
            : stage === 'report'
              ? 'Отчёт'
              : '20 сценариев'
        }
        accentColor="bg-emerald-600"
        onExit={onExit}
      />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-7 flex flex-col justify-center">
        {stage === 'intro' && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-9 shadow-xl text-center space-y-6"
          >
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white mx-auto flex items-center justify-center shadow-lg">
              <Briefcase className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <span className="inline-block px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold">
                Климов (ДДО) · Холланд (RIASEC) · Гарднер · ~4 мин
              </span>
              <h1 className="font-display font-black text-2xl sm:text-3xl">
                Навигатор талантов и будущих профессий
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 max-w-lg mx-auto">
                Определяет склонность к 5 сферам деятельности, 3-буквенный код интересов,
                сильные типы интеллекта, топ-8 профессий и подходящие кружки под возраст{' '}
                <strong>{child.ageGroup} лет</strong>.
              </p>
              {(latestModality || latestTemp) && (
                <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  ✨ Автоматически учтём уже пройденные тесты ({latestModality ? 'каналы памяти' : ''}
                  {latestModality && latestTemp ? ' + ' : ''}
                  {latestTemp ? 'темперамент' : ''})!
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={restart}
              className="btn-tactile h-13 px-9 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-bold text-base inline-flex items-center gap-2 cursor-pointer"
            >
              Открыть навигатор
              <ArrowRight className="w-5 h-5" />
            </button>
          </motion.div>
        )}

        {stage === 'quiz' && (
          <motion.div
            key={CAREER_QUESTIONS[qIdx].id}
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-9 shadow-xl space-y-7 text-center"
          >
            <div className="space-y-3">
              <div className="text-5xl">{CAREER_QUESTIONS[qIdx].emoji}</div>
              <span className="inline-block text-xs font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Насколько тебе интересно это дело? ({qIdx + 1}/{CAREER_QUESTIONS.length})
              </span>
              <h2 className="font-display font-extrabold text-xl sm:text-2xl leading-snug min-h-[68px] flex items-center justify-center">
                {CAREER_QUESTIONS[qIdx].text[child.ageGroup]}
              </h2>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {INTEREST_CHOICES.map((ch) => (
                <button
                  key={ch.val}
                  type="button"
                  onClick={() => handlePick(ch.val)}
                  className={`btn-tactile rounded-2xl border-2 p-4 flex flex-col items-center gap-1.5 transition cursor-pointer ${
                    answers[CAREER_QUESTIONS[qIdx].id] === ch.val
                      ? 'bg-emerald-600 border-emerald-700 text-white'
                      : 'bg-[var(--surface-subtle)] border-[var(--border-subtle)] hover:border-emerald-400'
                  }`}
                >
                  <span className="text-2xl">{ch.emoji}</span>
                  <span className="font-display font-bold text-sm">{ch.label}</span>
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
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <span className="inline-block px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold">
                  Код Холланда: {savedRecord.hollandCode} · {child.ageGroup} лет
                </span>
                <h2 className="font-display font-black text-2xl sm:text-3xl">
                  {KLIMOV_META[savedRecord.topSphere].emoji}{' '}
                  {KLIMOV_META[savedRecord.topSphere].name}
                </h2>
                <p className="text-xs text-slate-500">
                  Вторая сфера: <strong>{KLIMOV_META[savedRecord.secondSphere].name}</strong> (
                  {savedRecord.klimov[savedRecord.secondSphere]}%)
                </p>
              </div>
              <div className="px-4 py-2 rounded-2xl bg-emerald-600 text-white font-mono-num font-black text-2xl shadow-md">
                {savedRecord.hollandCode}
              </div>
            </div>

            {/* Radar + Gardner top intelligences */}
            <div className="grid sm:grid-cols-12 gap-4 items-center">
              <div className="sm:col-span-6 h-60 rounded-2xl bg-[var(--surface-subtle)] p-2">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={radarData} outerRadius="68%">
                    <PolarGrid stroke="rgba(148,163,184,0.35)" />
                    <PolarAngleAxis dataKey="sphere" tick={{ fontSize: 11, fontWeight: 700 }} />
                    <Radar
                      dataKey="score"
                      stroke="#059669"
                      fill="#10b981"
                      fillOpacity={0.32}
                      strokeWidth={2.5}
                    />
                    <Tooltip formatter={(v: number) => [`${v}%`, 'Интерес']} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>

              <div className="sm:col-span-6 space-y-3">
                <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                  Сильные виды интеллекта (Г. Гарднер):
                </div>
                {topGardner.map((g) => (
                  <div key={g} className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span>{GARDNER_META[g]}</span>
                      <span className="font-mono-num text-emerald-600 dark:text-emerald-400">
                        {savedRecord.gardner[g]}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"
                        style={{ width: `${savedRecord.gardner[g]}%` }}
                      />
                    </div>
                  </div>
                ))}
                <div className="flex flex-wrap gap-1 pt-1">
                  {(savedRecord.hollandCode.split('') as HollandCode[]).map((c) => (
                    <span
                      key={c}
                      className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    >
                      {c} — {HOLLAND_META[c].name}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Top-8 Professions */}
            <div className="space-y-3">
              <h3 className="font-display font-extrabold text-base">
                Топ-6 подходящих направлений и профессий
              </h3>
              <div className="grid sm:grid-cols-2 gap-3">
                {savedRecord.topProfessions.slice(0, 6).map((p) => (
                  <div
                    key={p.id}
                    className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] p-4 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-display font-bold text-sm leading-snug">
                        {p.emoji} {p.title}
                      </div>
                      <span className="px-2 py-0.5 rounded-lg bg-emerald-600 text-white font-mono-num font-extrabold text-xs shrink-0">
                        {p.matchPct}%
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{p.shortDesc}</p>
                    <div className="text-[11px] text-slate-500">
                      <strong>Кружки ({child.ageGroup} л.):</strong> {p.clubsByAge[child.ageGroup]}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {p.reasonTags.map((tag) => (
                        <span
                          key={tag}
                          className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[var(--surface-card)] border border-[var(--border-subtle)] text-slate-500"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Dual mode recommendations */}
            <div className="flex gap-1.5 p-1 rounded-2xl bg-[var(--surface-subtle)] w-fit text-xs font-bold">
              <button
                type="button"
                onClick={() => setViewMode('kid')}
                className={`px-3.5 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'kid' ? 'bg-emerald-600 text-white' : 'text-slate-500'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Для ребёнка
              </button>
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
            </div>

            {viewMode === 'kid' ? (
              <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-500/12 border border-emerald-200 dark:border-emerald-500/30 p-4 text-sm font-medium">
                {conclusion.kidSummary}
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-2xl bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 p-4 space-y-1">
                  <div className="font-display font-bold text-blue-700 dark:text-blue-300 uppercase">
                    🩺 Психологу
                  </div>
                  <ul className="list-disc pl-4 space-y-1">
                    {conclusion.psychologistRecs.map((r, i) => <li key={i}>{r}</li>)}
                  </ul>
                </div>
                <div className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 p-4 space-y-1">
                  <div className="font-display font-bold text-emerald-700 dark:text-emerald-300 uppercase">
                    👨‍👩‍👧 Родителям и школе
                  </div>
                  <ul className="list-disc pl-4 space-y-1">
                    {[...conclusion.parentRecs, ...conclusion.teacherRecs].map((r, i) => <li key={i}>{r}</li>)}
                  </ul>
                </div>
              </div>
            )}

            <ReportExportBar
              onHtml={() => exportSingleTest({ kind: 'career', record: savedRecord }, child, specialist, 'html')}
              onDoc={() => exportSingleTest({ kind: 'career', record: savedRecord }, child, specialist, 'doc')}
              onPdf={() => exportSingleTest({ kind: 'career', record: savedRecord }, child, specialist, 'pdf')}
              onTxt={() => exportSingleTest({ kind: 'career', record: savedRecord }, child, specialist, 'txt')}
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
