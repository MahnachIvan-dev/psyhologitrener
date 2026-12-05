import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Award,
  BarChart3,
  Clock,
  Flame,
  FlaskConical,
  Star,
  Stethoscope,
  Target,
  Trash2,
  Trophy,
} from 'lucide-react';
import type { SkillPillar, TextItem } from '../../types';
import { ACHIEVEMENTS, getRankForXp } from '../../data/achievements';
import { useAppStore } from '../../store/useAppStore';

interface ProgressPageProps {
  allTexts: TextItem[];
  onLaunchSmartFlow: (textId: string) => void;
  onLaunchMemoryTest?: () => void;
  onOpenPsychologist?: () => void;
}

const PILLAR_LABELS: Record<SkillPillar, string> = {
  structure: 'Порядок слов',
  recall: 'Припоминание',
  meaning: 'Изложение',
  rhythm: 'Стихи и ритм',
  visual: 'Фотопамять',
};

const WEEK_SHORT = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

export function ProgressPage({
  allTexts,
  onLaunchSmartFlow,
  onLaunchMemoryTest,
  onOpenPsychologist,
}: ProgressPageProps) {
  const {
    xp,
    streakDays,
    activeDates,
    sessions,
    textMastery,
    unlockedAchievements,
    bestRecords,
    capacityTests,
    resetProgress,
  } = useAppStore();

  const [confirmReset, setConfirmReset] = useState(false);
  const rank = getRankForXp(xp);

  const avgAccuracy = useMemo(() => {
    if (sessions.length === 0) return 0;
    return Math.round(
      sessions.reduce((acc, s) => acc + s.accuracy, 0) / sessions.length
    );
  }, [sessions]);

  const totalMinutes = useMemo(() => {
    const sec = sessions.reduce((acc, s) => acc + s.durationSec, 0);
    return Math.max(sessions.length > 0 ? 1 : 0, Math.round(sec / 60));
  }, [sessions]);

  // Radar data across 5 cognitive pillars
  const radarData = useMemo(() => {
    const keys: SkillPillar[] = ['structure', 'recall', 'meaning', 'rhythm', 'visual'];
    return keys.map((k) => {
      const relevant = sessions.filter((s) => s.skill === k);
      if (relevant.length === 0) {
        return { skill: PILLAR_LABELS[k], score: 18 };
      }
      const avg = relevant.reduce((a, s) => a + s.accuracy, 0) / relevant.length;
      const volumeBonus = Math.min(20, relevant.length * 4);
      return {
        skill: PILLAR_LABELS[k],
        score: Math.min(100, Math.round(avg * 0.8 + volumeBonus)),
      };
    });
  }, [sessions]);

  // Last 7 days XP area chart
  const last7Days = useMemo(() => {
    const days: Array<{ iso: string; label: string; xp: number; active: boolean }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      const dayXp = sessions
        .filter((s) => {
          const sd = new Date(s.timestamp);
          const sIso = `${sd.getFullYear()}-${String(sd.getMonth() + 1).padStart(
            2,
            '0'
          )}-${String(sd.getDate()).padStart(2, '0')}`;
          return sIso === iso;
        })
        .reduce((acc, s) => acc + s.xpEarned, 0);

      days.push({
        iso,
        label: WEEK_SHORT[d.getDay()],
        xp: dayXp,
        active: activeDates.includes(iso) || dayXp > 0,
      });
    }
    return days;
  }, [sessions, activeDates]);

  const practicedTexts = useMemo(() => {
    return Object.values(textMastery)
      .sort((a, b) => b.lastPracticedAt - a.lastPracticedAt)
      .map((m) => ({
        mastery: m,
        item: allTexts.find((t) => t.id === m.textId),
      }))
      .filter((x): x is { mastery: typeof x.mastery; item: TextItem } => Boolean(x.item));
  }, [textMastery, allTexts]);

  const unlockedSet = new Set(unlockedAchievements);

  return (
    <div className="min-h-screen bg-vania-grid pb-24 lg:pb-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              <BarChart3 className="w-4 h-4" />
              Аналитика развития памяти
            </span>
            <h1 className="font-display font-black text-3xl sm:text-4xl">
              Твой прогресс в VANIA
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {onOpenPsychologist && (
              <button
                type="button"
                onClick={onOpenPsychologist}
                className="btn-tactile h-10 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-display font-bold text-xs sm:text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                <Stethoscope className="w-4 h-4" />
                Кабинет психолога и отчёты
                <ArrowRight className="w-4 h-4" />
              </button>
            )}

            {sessions.length > 0 && (
              <div>
                {confirmReset ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        resetProgress();
                        setConfirmReset(false);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
                    >
                      Да, сбросить
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="px-3 py-1.5 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs font-bold cursor-pointer"
                    >
                      Отмена
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="text-xs font-bold text-slate-400 hover:text-rose-500 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Сбросить статистику
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Hero KPI Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-3xl bg-[#0a0d14] text-white border border-white/10 p-5 space-y-2 col-span-2 lg:col-span-1">
            <div className="text-xs font-bold text-white/60 uppercase tracking-wider">
              Уровень {rank.current.level}
            </div>
            <div className="font-display font-black text-xl leading-tight">
              {rank.current.title}
            </div>
            <div className="h-2 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-400 to-emerald-400"
                style={{ width: `${rank.progress}%` }}
              />
            </div>
            <div className="text-[11px] font-mono-num text-white/70">
              {xp} {rank.next ? `/ ${rank.next.minXp} XP` : 'XP MAX'}
            </div>
          </div>

          <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-5 flex flex-col justify-between">
            <Flame className="w-5 h-5 text-amber-500 fill-amber-500" />
            <div className="mt-3">
              <div className="font-mono-num font-black text-3xl">{streakDays} дн.</div>
              <div className="text-xs font-bold text-slate-500">Серия тренировок</div>
            </div>
          </div>

          <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-5 flex flex-col justify-between">
            <Target className="w-5 h-5 text-emerald-500" />
            <div className="mt-3">
              <div className="font-mono-num font-black text-3xl">
                {sessions.length ? `${avgAccuracy}%` : '—'}
              </div>
              <div className="text-xs font-bold text-slate-500">
                Средняя точность ({sessions.length} игр)
              </div>
            </div>
          </div>

          <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-5 flex flex-col justify-between">
            <Clock className="w-5 h-5 text-blue-500" />
            <div className="mt-3">
              <div className="font-mono-num font-black text-3xl">{totalMinutes} мин</div>
              <div className="text-xs font-bold text-slate-500">Время в тренировках</div>
            </div>
          </div>
        </div>

        {/* 7-Day Calendar Strip */}
        <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display font-bold text-base">Календарь за 7 дней</h2>
            <p className="text-xs text-slate-500">
              Занимайся хотя бы 3 минуты каждый день, чтобы держать серию!
            </p>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            {last7Days.map((d) => (
              <div key={d.iso} className="flex flex-col items-center gap-1">
                <div
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center text-xs font-extrabold border transition ${
                    d.active
                      ? 'bg-amber-500 border-amber-600 text-white shadow-sm'
                      : 'bg-[var(--surface-subtle)] border-[var(--border-subtle)] text-slate-400'
                  }`}
                >
                  {d.active ? '🔥' : '·'}
                </div>
                <span className="text-[10px] font-bold text-slate-500">{d.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Recharts Cognitive Radar & 7-Day XP Area */}
        <div className="grid lg:grid-cols-2 gap-5">
          <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 space-y-2">
            <h2 className="font-display font-extrabold text-lg">
              Профиль памяти (5 навыков)
            </h2>
            <p className="text-xs text-slate-500">
              Показывает, какие стороны памяти уже сильные, а какие стоит подтянуть
            </p>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData} outerRadius="70%">
                  <PolarGrid stroke="rgba(148,163,184,0.3)" />
                  <PolarAngleAxis
                    dataKey="skill"
                    tick={{ fill: '#64748b', fontSize: 11, fontWeight: 700 }}
                  />
                  <Radar
                    name="Уровень"
                    dataKey="score"
                    stroke="#2563eb"
                    fill="#3b82f6"
                    fillOpacity={0.28}
                    strokeWidth={2.5}
                  />
                  <Tooltip
                    formatter={(value: number) => [`${value} / 100`, 'Индекс']}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                      fontWeight: 700,
                    }}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 space-y-2">
            <h2 className="font-display font-extrabold text-lg">
              Опыт (XP) за последние 7 дней
            </h2>
            <p className="text-xs text-slate-500">
              Регулярные короткие сессии дают самый стойкий рост памяти
            </p>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={last7Days} margin={{ top: 16, right: 12, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="xpGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#059669" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#64748b', fontSize: 12, fontWeight: 700 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#64748b', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value: number) => [`+${value} XP`, 'Опыт']}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                      fontWeight: 700,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="xp"
                    stroke="#059669"
                    strokeWidth={3}
                    fillOpacity={1}
                    fill="url(#xpGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Records + Mastery */}
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 space-y-4">
            <h2 className="font-display font-extrabold text-lg flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-500" />
              Личные рекорды
            </h2>
            <div className="space-y-2.5 text-sm">
              {[
                ['Морской бой: память', bestRecords.battleshipBestScore ? `${bestRecords.battleshipBestScore} очк.` : '—'],
                ['Шульте 3×3 / 4×4', `${bestRecords.schulteBest3 !== null ? `${bestRecords.schulteBest3.toFixed(1)}с` : '—'} / ${bestRecords.schulteBest4 !== null ? `${bestRecords.schulteBest4.toFixed(1)}с` : '—'}`],
                ['Шульте 5×5 / 6×6', `${bestRecords.schulteBest5 !== null ? `${bestRecords.schulteBest5.toFixed(1)}с` : '—'} / ${bestRecords.schulteBest6 !== null ? `${bestRecords.schulteBest6.toFixed(1)}с` : '—'}`],
                ['Лишнее слово (ср.)', bestRecords.oddWordBestAvgMs !== null ? `${(bestRecords.oddWordBestAvgMs / 1000).toFixed(2)} сек` : '—'],
                ['Матрица памяти', bestRecords.patternMatrixLevel ? `Уровень ${bestRecords.patternMatrixLevel}` : '—'],
                ['Цепочка импульсов', bestRecords.simonChain ? `${bestRecords.simonChain} шагов` : '—'],
                ['Слова столбиком', bestRecords.wordSpan ? `${bestRecords.wordSpan} слов` : '—'],
                ['Ряд чисел', bestRecords.digitSpan ? `${bestRecords.digitSpan} цифр` : '—'],
                ['Скорость Фотовспышки', bestRecords.bestFlashWpm ? `${bestRecords.bestFlashWpm} сл/мин` : '—'],
                ['Мемори-пары (быстр.)', bestRecords.bestMemoryPairsSec !== null ? `${bestRecords.bestMemoryPairsSec} сек` : '—'],
              ].map(([k, v]) => (
                <div
                  key={k}
                  className="flex items-center justify-between py-2 border-b border-[var(--border-subtle)]/70 last:border-b-0"
                >
                  <span className="font-semibold text-slate-600 dark:text-slate-300">{k}</span>
                  <span className="font-mono-num font-extrabold">{v}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 space-y-4">
            <h2 className="font-display font-extrabold text-lg">
              Интервальное повторение текстов
            </h2>
            {practicedTexts.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">
                Пройди хотя бы одно текстовое упражнение — здесь появится список твоих стихов и изложений с процентом усвоения!
              </p>
            ) : (
              <div className="space-y-3">
                {practicedTexts.slice(0, 6).map(({ item, mastery }) => (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-[var(--surface-subtle)] p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-bold text-sm truncate">
                          {item.title}
                        </span>
                        <span className="font-mono-num text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                          {mastery.score}%
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-500"
                          style={{ width: `${mastery.score}%` }}
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onLaunchSmartFlow(item.id)}
                      className="px-3 py-1.5 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] text-xs font-bold hover:border-blue-400 cursor-pointer shrink-0"
                    >
                      Повторить
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Memory Capacity Diagnostic Tests History */}
        <section className="rounded-3xl bg-[var(--surface-card)] border border-indigo-200/80 dark:border-indigo-500/30 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-extrabold text-lg flex items-center gap-2">
                <FlaskConical className="w-5 h-5 text-indigo-500" />
                История тестов объёма памяти
              </h2>
              <p className="text-xs text-slate-500">
                Отслеживай рост зрительной, словесной и числовой памяти по возрастным нормам
              </p>
            </div>
            {onLaunchMemoryTest && (
              <button
                type="button"
                onClick={onLaunchMemoryTest}
                className="btn-tactile h-10 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-display font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FlaskConical className="w-3.5 h-3.5" />
                {capacityTests.length > 0 ? 'Пересдать тест' : 'Пройти первый тест'}
              </button>
            )}
          </div>

          {capacityTests.length === 0 ? (
            <p className="text-sm text-slate-500 py-5 text-center bg-[var(--surface-subtle)]/60 rounded-2xl">
              Ты ещё не проходил тест объёма памяти. Пройди 3-минутную диагностику — здесь
              появится твой индекс Миллера и динамика!
            </p>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {capacityTests.slice(0, 6).map((t) => (
                <div
                  key={t.id}
                  className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] p-4 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono-num font-black text-2xl text-indigo-600 dark:text-indigo-400">
                      {t.totalScore}
                      <span className="text-xs text-slate-400">/100</span>
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-[10px] font-extrabold">
                      {t.levelLabel}
                    </span>
                  </div>
                  <div className="text-xs font-mono-num text-slate-600 dark:text-slate-300 flex flex-wrap gap-x-3 gap-y-1">
                    <span>Зрит: <strong>{t.visualSpan}</strong></span>
                    <span>Слова: <strong>{t.wordSpan}/{t.wordTotal}</strong></span>
                    <span>Числа: <strong>{t.digitSpan}</strong></span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-400 font-semibold pt-1 border-t border-[var(--border-subtle)]">
                    <span>Норма {t.ageGroup} лет · Миллер {t.millerIndex}</span>
                    <span>
                      {new Date(t.timestamp).toLocaleDateString('ru-RU', {
                        day: 'numeric',
                        month: 'short',
                      })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 16 Achievements Grid */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-extrabold text-2xl flex items-center gap-2">
              <Award className="w-6 h-6 text-amber-500" />
              Достижения ({unlockedAchievements.length} / {ACHIEVEMENTS.length})
            </h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
            {ACHIEVEMENTS.map((a) => {
              const unlocked = unlockedSet.has(a.id);
              return (
                <div
                  key={a.id}
                  className={`rounded-2xl border p-4 transition ${
                    unlocked
                      ? 'bg-[var(--surface-card)] border-amber-300 dark:border-amber-500/40 shadow-sm'
                      : 'bg-[var(--surface-subtle)]/60 border-[var(--border-subtle)] opacity-55 grayscale'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-2xl">{a.icon}</span>
                    <span
                      className={`text-[10px] font-mono-num font-extrabold px-2 py-0.5 rounded-full ${
                        unlocked
                          ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                      }`}
                    >
                      +{a.xpBonus} XP
                    </span>
                  </div>
                  <div className="font-display font-bold text-sm leading-tight">
                    {a.title}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                    {a.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Recent Sessions History */}
        {sessions.length > 0 && (
          <section className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 space-y-4">
            <h2 className="font-display font-extrabold text-lg">Последние тренировки</h2>
            <div className="divide-y divide-[var(--border-subtle)]">
              {sessions.slice(0, 10).map((s) => (
                <div
                  key={s.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm"
                >
                  <div className="min-w-0">
                    <div className="font-display font-bold truncate">
                      {s.exerciseTitle}
                      {s.textTitle ? (
                        <span className="font-normal text-slate-500"> · «{s.textTitle}»</span>
                      ) : null}
                    </div>
                    <div className="text-xs text-slate-400">
                      {new Date(s.timestamp).toLocaleString('ru-RU', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                      {s.scoreDetail ? ` · ${s.scoreDetail}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3].map((n) => (
                        <Star
                          key={n}
                          className={`w-3.5 h-3.5 ${
                            n <= s.stars
                              ? 'text-amber-400 fill-amber-400'
                              : 'text-slate-200 dark:text-slate-700'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="font-mono-num text-xs font-extrabold px-2 py-0.5 rounded-lg bg-[var(--surface-subtle)]">
                      {s.accuracy}%
                    </span>
                    <span className="font-mono-num text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                      +{s.xpEarned} XP
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
