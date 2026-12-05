import { motion } from 'framer-motion';
import { ArrowRight, Gamepad2, Sparkles, Trophy } from 'lucide-react';
import type { MemoryGameId } from '../../types';
import { ACCENT_STYLES, MEMORY_GAMES } from '../../data/exercises';
import { useAppStore } from '../../store/useAppStore';
import { ExerciseIcon } from '../common/ExerciseIcon';

interface MemoryGamesPageProps {
  onLaunchGame: (id: MemoryGameId) => void;
}

export function MemoryGamesPage({ onLaunchGame }: MemoryGamesPageProps) {
  const rec = useAppStore((s) => s.bestRecords);

  const stats = [
    {
      label: 'Матрица памяти',
      val: rec.patternMatrixLevel > 0 ? `Ур. ${rec.patternMatrixLevel}` : '—',
      sub: 'лучший уровень',
    },
    {
      label: 'Цепочка импульсов',
      val: rec.simonChain > 0 ? `${rec.simonChain}` : '—',
      sub: 'сигналов подряд',
    },
    {
      label: 'Цепочка слов',
      val: rec.wordSpan > 0 ? `${rec.wordSpan}` : '—',
      sub: 'слов в порядке',
    },
    {
      label: 'Ряд чисел',
      val: rec.digitSpan > 0 ? `${rec.digitSpan}` : '—',
      sub: 'цифр подряд',
    },
  ];

  return (
    <div className="min-h-screen bg-vania-grid pb-24 lg:pb-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Header */}
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-rose-600 dark:text-rose-400">
            <Gamepad2 className="w-4 h-4" />
            Игровой зал VANIA
          </span>
          <h1 className="font-display font-black text-3xl sm:text-4xl">
            Мемори-игры и тренировка мозга
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-2xl">
            Короткие динамичные игры на зрительную, пространственную, слуховую и рабочую память. Отличная разминка перед заучиванием стиха или изложения!
          </p>
        </div>

        {/* Personal Records Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {stats.map((s) => (
            <div
              key={s.label}
              className="rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-4 flex items-center gap-3 shadow-xs"
            >
              <span className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
                <Trophy className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <div className="font-mono-num font-extrabold text-xl leading-none">
                  {s.val}
                </div>
                <div className="text-xs font-display font-bold truncate mt-1">
                  {s.label}
                </div>
                <div className="text-[10px] text-slate-400 font-semibold">{s.sub}</div>
              </div>
            </div>
          ))}
        </div>

        {/* 4 Rich Large Cards */}
        <div className="grid md:grid-cols-2 gap-5">
          {MEMORY_GAMES.map((game, i) => {
            const st = ACCENT_STYLES[game.accent];
            return (
              <motion.div
                key={game.id}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06 }}
                className="group relative overflow-hidden rounded-3xl bg-[#0a0d14] text-white border border-white/10 p-6 sm:p-8 shadow-xl flex flex-col justify-between gap-6"
              >
                <div
                  className={`absolute -top-16 -right-16 w-48 h-48 rounded-full bg-gradient-to-br ${st.gradient} opacity-20 blur-3xl group-hover:opacity-35 transition-opacity`}
                />

                <div className="relative z-10 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${st.gradient} text-white flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform`}
                    >
                      <ExerciseIcon name={game.iconName} className="w-7 h-7" />
                    </div>
                    <div className="flex items-center gap-2">
                      {game.badge && (
                        <span className="px-3 py-1 rounded-full bg-white/12 text-xs font-bold text-white/90">
                          {game.badge}
                        </span>
                      )}
                      <span className="px-2.5 py-1 rounded-full bg-white/8 text-[11px] font-mono-num text-white/65">
                        {game.ageRecommended}
                      </span>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-white/50">
                      {game.skillLabel}
                    </div>
                    <h2 className="font-display font-black text-2xl sm:text-3xl mt-0.5">
                      {game.title}
                    </h2>
                    <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                      {game.description}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-white/6 border border-white/10 p-3.5 text-xs text-slate-300 flex items-start gap-2">
                    <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-white">Лайфхак: </strong>
                      {game.tip}
                    </span>
                  </div>
                </div>

                <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="flex flex-wrap gap-1.5">
                    {game.bestFor.map((b) => (
                      <span
                        key={b}
                        className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white/10 text-white/80"
                      >
                        {b}
                      </span>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => onLaunchGame(game.id as MemoryGameId)}
                    className={`btn-tactile h-12 px-7 rounded-2xl bg-gradient-to-r ${st.gradient} text-white font-display font-bold text-sm sm:text-base inline-flex items-center gap-2 cursor-pointer`}
                  >
                    Играть
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
