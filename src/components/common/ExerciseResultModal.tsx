import { useEffect } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  ArrowRight,
  Clock,
  Flame,
  Home,
  RotateCcw,
  Sparkles,
  Star,
  Target,
} from 'lucide-react';
import { getRankForXp } from '../../data/achievements';
import { useAppStore } from '../../store/useAppStore';
import { sound } from '../../utils/sound';

export interface ExerciseSummaryData {
  title: string;
  subtitle?: string;
  accuracy: number;
  xpEarned: number;
  stars: 1 | 2 | 3;
  durationSec: number;
  bestStreak: number;
  detailLabel?: string;
  detailValue?: string;
  message?: string;
}

interface ExerciseResultModalProps {
  summary: ExerciseSummaryData;
  onRetry: () => void;
  onHome: () => void;
  primaryActionLabel?: string;
  onPrimaryAction?: () => void;
}

export function ExerciseResultModal({
  summary,
  onRetry,
  onHome,
  primaryActionLabel,
  onPrimaryAction,
}: ExerciseResultModalProps) {
  const totalXp = useAppStore((s) => s.xp);
  const rank = getRankForXp(totalXp);

  useEffect(() => {
    sound.victory();
    if (summary.stars >= 2) {
      const fire = () => {
        confetti({
          particleCount: summary.stars === 3 ? 85 : 48,
          spread: 72,
          origin: { y: 0.58 },
          colors: ['#2563EB', '#059669', '#F59E0B', '#E11D48', '#FFFFFF'],
        });
      };
      fire();
      if (summary.stars === 3) {
        const t = window.setTimeout(fire, 320);
        return () => window.clearTimeout(t);
      }
    }
  }, [summary.stars]);

  const verdict =
    summary.message ??
    (summary.stars === 3
      ? 'Блестящий результат! Память работает как швейцарские часы.'
      : summary.stars === 2
        ? 'Отличная тренировка! Ещё один проход — и будет 100%.'
        : 'Хороший старт! Мозг уже запомнил главные связи — попробуй ещё раз.');

  const formatTime = (s: number) => {
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return mins > 0 ? `${mins}м ${secs}с` : `${secs}с`;
  };

  return (
    <div className="min-h-[75vh] flex items-center justify-center px-4 py-8">
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 24 }}
        className="w-full max-w-lg rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-8 shadow-xl text-center"
      >
        {/* Stars */}
        <div className="flex items-center justify-center gap-3 mb-4">
          {[1, 2, 3].map((n) => {
            const active = n <= summary.stars;
            return (
              <motion.div
                key={n}
                initial={{ scale: 0, rotate: -28 }}
                animate={{ scale: n === 2 ? 1.2 : 1, rotate: 0 }}
                transition={{
                  delay: 0.14 * n,
                  type: 'spring',
                  stiffness: 380,
                  damping: 16,
                }}
                className={n === 2 ? '-translate-y-2' : ''}
              >
                <Star
                  className={`w-12 h-12 sm:w-14 sm:h-14 ${
                    active
                      ? 'text-amber-400 fill-amber-400 drop-shadow-[0_4px_12px_rgba(251,191,36,0.45)]'
                      : 'text-slate-200 dark:text-slate-700 fill-slate-200 dark:fill-slate-800'
                  }`}
                />
              </motion.div>
            );
          })}
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold uppercase tracking-wider">
          <Sparkles className="w-3.5 h-3.5" />
          +{summary.xpEarned} XP получено
        </span>

        <h2 className="font-display font-extrabold text-2xl sm:text-3xl mt-3">
          {summary.title}
        </h2>
        {summary.subtitle && (
          <p className="text-sm font-semibold text-slate-500 dark:text-slate-400 mt-1">
            {summary.subtitle}
          </p>
        )}
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-3 max-w-sm mx-auto leading-relaxed">
          {verdict}
        </p>

        {/* Stats grid */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3 mt-6">
          <div className="rounded-2xl bg-[var(--surface-subtle)] p-3 border border-[var(--border-subtle)]">
            <Target className="w-4 h-4 text-blue-600 dark:text-blue-400 mx-auto mb-1" />
            <div className="font-display font-extrabold text-xl font-mono-num">
              {summary.accuracy}%
            </div>
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              Точность
            </div>
          </div>

          <div className="rounded-2xl bg-[var(--surface-subtle)] p-3 border border-[var(--border-subtle)]">
            <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400 mx-auto mb-1" />
            <div className="font-display font-extrabold text-xl font-mono-num">
              {formatTime(summary.durationSec)}
            </div>
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              Время
            </div>
          </div>

          <div className="rounded-2xl bg-[var(--surface-subtle)] p-3 border border-[var(--border-subtle)]">
            <Flame className="w-4 h-4 text-amber-500 mx-auto mb-1" />
            <div className="font-display font-extrabold text-xl font-mono-num">
              {summary.detailValue ?? `×${summary.bestStreak}`}
            </div>
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {summary.detailLabel ?? 'Лучш. серия'}
            </div>
          </div>
        </div>

        {/* Rank progress bar */}
        <div className="mt-5 rounded-2xl bg-slate-900 dark:bg-black text-white p-4 text-left">
          <div className="flex items-center justify-between text-xs font-bold mb-1.5">
            <span>
              Уровень {rank.current.level} · {rank.current.title}
            </span>
            <span className="font-mono-num text-white/75">
              {totalXp} {rank.next ? `/ ${rank.next.minXp} XP` : 'XP MAX'}
            </span>
          </div>
          <div className="h-2 rounded-full bg-white/15 overflow-hidden">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-blue-400 to-emerald-400"
              initial={{ width: 0 }}
              animate={{ width: `${rank.progress}%` }}
              transition={{ duration: 0.8, ease: 'easeOut' }}
            />
          </div>
        </div>

        {/* Actions */}
        <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
          {onPrimaryAction && primaryActionLabel ? (
            <button
              type="button"
              onClick={onPrimaryAction}
              className="btn-tactile btn-tactile-primary flex-1 h-12 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              {primaryActionLabel}
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : null}

          <button
            type="button"
            onClick={onRetry}
            className={`btn-tactile ${
              onPrimaryAction
                ? 'h-12 px-5 bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-slate-800 dark:text-white'
                : 'btn-tactile-primary flex-1 h-12 bg-blue-600 hover:bg-blue-700 text-white'
            } rounded-2xl font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer`}
          >
            <RotateCcw className="w-4 h-4" />
            Ещё раз
          </button>

          <button
            type="button"
            onClick={onHome}
            className="btn-tactile h-12 px-5 rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] text-slate-700 dark:text-slate-200 font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            В меню
          </button>
        </div>
      </motion.div>
    </div>
  );
}
