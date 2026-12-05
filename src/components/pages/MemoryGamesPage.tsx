import { motion } from 'framer-motion';
import {
  ArrowRight,
  FlaskConical,
  Gamepad2,
  SlidersHorizontal,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { AgeGroup, ExactAgeGroup, ExerciseMeta, MemoryGameId } from '../../types';
import { ACCENT_STYLES, AGE_GROUP_META, MEMORY_GAMES } from '../../data/exercises';
import { useAppStore } from '../../store/useAppStore';
import { sound } from '../../utils/sound';
import { ExerciseIcon } from '../common/ExerciseIcon';

interface MemoryGamesPageProps {
  onLaunchGame: (id: MemoryGameId) => void;
}

const AGE_ORDER: ExactAgeGroup[] = ['6-8', '9-11', '12-15'];

export function MemoryGamesPage({ onLaunchGame }: MemoryGamesPageProps) {
  const { ageGroup, setAgeGroup, bestRecords: rec, capacityTests } = useAppStore();
  const latestTest = capacityTests[0];

  const gamesOnly = MEMORY_GAMES.filter((g) => g.id !== 'memory-test');

  const bestSchulte =
    rec.schulteBest5 !== null
      ? `${rec.schulteBest5.toFixed(1)}с (5×5)`
      : rec.schulteBest4 !== null
        ? `${rec.schulteBest4.toFixed(1)}с (4×4)`
        : rec.schulteBest3 !== null
          ? `${rec.schulteBest3.toFixed(1)}с (3×3)`
          : '—';

  const stats = [
    {
      label: 'Морской бой',
      val: rec.battleshipBestScore > 0 ? `${rec.battleshipBestScore}` : '—',
      sub: 'лучшие очки',
    },
    {
      label: 'Таблица Шульте',
      val: bestSchulte,
      sub: 'лучшее время',
    },
    {
      label: 'Лишнее слово',
      val: rec.oddWordBestAvgMs !== null ? `${(rec.oddWordBestAvgMs / 1000).toFixed(2)}с` : '—',
      sub: 'ср. реакция',
    },
    {
      label: 'Слова / числа',
      val:
        rec.wordSpan > 0 || rec.digitSpan > 0
          ? `${rec.wordSpan || '—'} / ${rec.digitSpan || '—'}`
          : '—',
      sub: 'макс. столбик',
    },
    {
      label: 'Матрица памяти',
      val: rec.patternMatrixLevel > 0 ? `Ур. ${rec.patternMatrixLevel}` : '—',
      sub: 'лучший уровень',
    },
    {
      label: 'Объём памяти',
      val: latestTest ? `${latestTest.totalScore}/100` : '—',
      sub: latestTest ? latestTest.levelLabel : 'пройди тест',
    },
  ];

  const recordTag = (id: MemoryGameId) => {
    if (id === 'battleship-memory' && rec.battleshipBestScore > 0)
      return `Рекорд: ${rec.battleshipBestScore} очк.`;
    if (id === 'schulte-table' && bestSchulte !== '—') return `Лучш.: ${bestSchulte}`;
    if (id === 'odd-word-out' && rec.oddWordBestAvgMs !== null)
      return `Реакция: ${(rec.oddWordBestAvgMs / 1000).toFixed(2)}с`;
    if (id === 'memory-pairs' && rec.bestMemoryPairsSec !== null)
      return `Лучш.: ${rec.bestMemoryPairsSec}с`;
    if (id === 'pattern-matrix' && rec.patternMatrixLevel > 0)
      return `Уровень ${rec.patternMatrixLevel}`;
    if (id === 'simon-chain' && rec.simonChain > 0) return `Серия: ${rec.simonChain}`;
    if (id === 'sequence-span' && (rec.wordSpan > 0 || rec.digitSpan > 0))
      return `Макс: ${Math.max(rec.wordSpan, rec.digitSpan)}`;
    return null;
  };

  const renderGameCard = (game: ExerciseMeta, i: number, ageContext?: ExactAgeGroup) => {
    const st = ACCENT_STYLES[game.accent];
    const rTag = recordTag(game.id as MemoryGameId);
    const activeConfig = ageContext ? game.ageConfig[ageContext] : game.ageConfig[game.primaryAge];
    const isPrimaryMatch = ageContext ? game.primaryAge === ageContext : false;

    return (
      <motion.div
        key={game.id}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: i * 0.04 }}
        className={`group relative overflow-hidden rounded-3xl bg-[#0a0d14] text-white border p-6 sm:p-7 shadow-xl flex flex-col justify-between gap-5 ${
          isPrimaryMatch ? 'border-blue-400/50 ring-1 ring-blue-400/20' : 'border-white/10'
        }`}
      >
        <div
          className={`absolute -top-16 -right-16 w-48 h-48 rounded-full bg-gradient-to-br ${st.gradient} opacity-20 blur-3xl group-hover:opacity-35 transition-opacity`}
        />

        <div className="relative z-10 space-y-3.5">
          <div className="flex items-start justify-between gap-3">
            <div
              className={`w-13 h-13 rounded-2xl bg-gradient-to-br ${st.gradient} text-white flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform`}
            >
              <ExerciseIcon name={game.iconName} className="w-6 h-6" />
            </div>
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              {game.badge && (
                <span className="px-2.5 py-1 rounded-full bg-white/12 text-[11px] font-bold text-white/95">
                  {game.badge}
                </span>
              )}
              <span className="px-2.5 py-1 rounded-full bg-white/8 text-[11px] font-mono-num text-white/75">
                {game.ageRecommended}
              </span>
            </div>
          </div>

          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-white/50">
              {game.skillLabel}
            </div>
            <h3 className="font-display font-black text-xl sm:text-2xl mt-0.5">
              {game.title}
            </h3>
            <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">
              {game.description}
            </p>
          </div>

          {/* Age-adaptive configuration chip */}
          <div className="rounded-xl bg-white/8 border border-white/12 px-3 py-2 text-xs text-sky-200 flex items-center gap-2">
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0 text-sky-400" />
            <span>
              <strong className="text-white">
                {ageContext ? `Для ${ageContext} лет:` : `Старт (${game.primaryAge} лет):`}{' '}
              </strong>
              {activeConfig}
            </span>
          </div>

          <div className="rounded-2xl bg-white/5 border border-white/8 p-3 text-xs text-slate-300 flex items-start gap-2">
            <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
            <span>{game.tip}</span>
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
          <div className="flex flex-wrap items-center gap-1.5">
            {rTag ? (
              <span className="inline-flex items-center gap-1 text-xs font-mono-num font-bold text-amber-300">
                <Trophy className="w-3.5 h-3.5" />
                {rTag}
              </span>
            ) : (
              game.bestFor.slice(0, 2).map((b) => (
                <span
                  key={b}
                  className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white/10 text-white/80"
                >
                  {b}
                </span>
              ))
            )}
          </div>
          <button
            type="button"
            onClick={() => onLaunchGame(game.id as MemoryGameId)}
            className={`btn-tactile h-11 px-6 rounded-2xl bg-gradient-to-r ${st.gradient} text-white font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer`}
          >
            Играть
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </motion.div>
    );
  };

  return (
    <div className="min-h-screen bg-vania-grid pb-24 lg:pb-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-rose-600 dark:text-rose-400">
              <Gamepad2 className="w-4 h-4" />
              Игровой зал и тесты VANIA
            </span>
            <h1 className="font-display font-black text-3xl sm:text-4xl">
              Мемори-игры, Шульте и тест памяти
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-2xl">
              7 игр на зрительную, пространственную, скоростную и рабочую память плюс научный
              тест объёма памяти. Отсортировано по возрасту — сложность подстраивается сама!
            </p>
          </div>
        </div>

        {/* Featured Diagnostic Banner: Тест объёма памяти */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-indigo-950 via-[#101836] to-blue-950 text-white border border-indigo-400/30 p-6 sm:p-8 shadow-2xl grid lg:grid-cols-12 gap-6 items-center">
          <div className="absolute -right-20 -top-20 w-72 h-72 rounded-full bg-indigo-500/25 blur-3xl pointer-events-none" />
          <div className="lg:col-span-8 relative z-10 space-y-2.5">
            <div className="inline-flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/30 border border-indigo-300/30 text-indigo-100 text-xs font-extrabold uppercase tracking-wider">
                <FlaskConical className="w-3.5 h-3.5" />
                Научная диагностика · 3 минуты
              </span>
              {latestTest && (
                <span className="px-3 py-1 rounded-full bg-emerald-500/25 text-emerald-200 text-xs font-mono-num font-bold">
                  Последний тест: {latestTest.totalScore}/100 · Миллер {latestTest.millerIndex}
                </span>
              )}
            </div>
            <h2 className="font-display font-black text-2xl sm:text-3xl">
              Тест объёма памяти (нормы 6–15 лет)
            </h2>
            <p className="text-sm text-indigo-100/80 max-w-2xl leading-relaxed">
              Измерь сразу 3 канала: <strong>зрительную сетку</strong>,{' '}
              <strong>слова в столбик (метод Лурия)</strong> и{' '}
              <strong>числа (закон Миллера 7±2)</strong>. Получи график сравнения с возрастной
              нормой и персональные рекомендации.
            </p>
          </div>
          <div className="lg:col-span-4 relative z-10 flex lg:justify-end">
            <button
              type="button"
              onClick={() => onLaunchGame('memory-test')}
              className="btn-tactile h-13 px-7 rounded-2xl bg-white hover:bg-indigo-50 text-indigo-950 font-display font-extrabold text-base inline-flex items-center gap-2 shadow-lg cursor-pointer"
            >
              <FlaskConical className="w-5 h-5 text-indigo-600" />
              {latestTest ? 'Пересдать тест' : 'Пройти тест'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Personal Records Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {stats.map((s) => (
            <div
              key={s.label}
              className="rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-3.5 shadow-xs space-y-1"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase truncate">
                  {s.label}
                </span>
                <Trophy className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              </div>
              <div className="font-mono-num font-black text-lg leading-tight truncate">
                {s.val}
              </div>
              <div className="text-[10px] text-slate-500 font-semibold truncate">{s.sub}</div>
            </div>
          ))}
        </div>

        {/* Explicit Age Sorting & Filter Bar */}
        <div className="rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            Сортировка по возрасту:
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', '📚 Все (по группам)'],
                ['6-8', '🌱 6–8 лет (1–2 кл.)'],
                ['9-11', '🧭 9–11 лет (3–5 кл.)'],
                ['12-15', '🚀 12–15 лет (6–9 кл.)'],
              ] as Array<[AgeGroup, string]>
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  sound.tap();
                  setAgeGroup(val);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-display font-bold border transition cursor-pointer ${
                  ageGroup === val
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950 border-slate-900 dark:border-white shadow-xs'
                    : 'bg-[var(--surface-subtle)] border-[var(--border-subtle)] text-slate-600 dark:text-slate-300 hover:border-blue-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Grouped by Age (when "all") OR Sorted with active age first */}
        {ageGroup === 'all' ? (
          <div className="space-y-10">
            {AGE_ORDER.map((band) => {
              const meta = AGE_GROUP_META[band];
              const bandGames = gamesOnly.filter((g) => g.primaryAge === band);
              if (bandGames.length === 0) return null;
              return (
                <section key={band} className="space-y-4">
                  <div
                    className={`rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-2 ${meta.softBg} ${meta.border}`}
                  >
                    <div>
                      <h2 className={`font-display font-black text-lg sm:text-xl ${meta.color}`}>
                        {meta.emoji} {meta.title}{' '}
                        <span className="text-xs font-bold opacity-75">({meta.grade})</span>
                      </h2>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{meta.subtitle}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        sound.tap();
                        setAgeGroup(band);
                      }}
                      className="text-xs font-display font-bold px-3 py-1.5 rounded-xl bg-white/80 dark:bg-slate-900/60 hover:bg-white cursor-pointer"
                    >
                      Адаптировать все игры под {band} →
                    </button>
                  </div>
                  <div className="grid md:grid-cols-2 gap-5">
                    {bandGames.map((g, idx) => renderGameCard(g, idx, band))}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <div className="space-y-4">
            <div
              className={`rounded-2xl border px-4 py-3 ${AGE_GROUP_META[ageGroup].softBg} ${AGE_GROUP_META[ageGroup].border}`}
            >
              <div className={`font-display font-black text-lg ${AGE_GROUP_META[ageGroup].color}`}>
                {AGE_GROUP_META[ageGroup].emoji} Режим «{AGE_GROUP_META[ageGroup].label}» включён
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Сверху показаны идеальные игры для этого возраста; все 7 игр автоматически
                подстроят размер сетки, слова и таймер!
              </p>
            </div>
            <div className="grid md:grid-cols-2 gap-5">
              {[...gamesOnly]
                .sort((a, b) => {
                  const am = a.primaryAge === ageGroup ? 0 : 1;
                  const bm = b.primaryAge === ageGroup ? 0 : 1;
                  return am - bm;
                })
                .map((g, idx) => renderGameCard(g, idx, ageGroup))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
