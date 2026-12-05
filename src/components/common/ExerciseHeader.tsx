import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Flame,
  Heart,
  Lightbulb,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ReactNode } from 'react';

interface ExerciseHeaderProps {
  title: string;
  subtitle?: string;
  progress: number; // 0..100
  stepLabel?: string;
  streak?: number;
  hearts?: number;
  maxHearts?: number;
  isSpeaking?: boolean;
  onToggleSpeak?: () => void;
  onHint?: () => void;
  hintDisabled?: boolean;
  hintLabel?: string;
  extraRight?: ReactNode;
  accentColor?: string;
  onExit: () => void;
}

export function ExerciseHeader({
  title,
  subtitle,
  progress,
  stepLabel,
  streak = 0,
  hearts,
  maxHearts = 3,
  isSpeaking = false,
  onToggleSpeak,
  onHint,
  hintDisabled = false,
  hintLabel = 'Подсказка',
  extraRight,
  accentColor = 'bg-blue-600',
  onExit,
}: ExerciseHeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-[var(--surface-bg)]/90 backdrop-blur-md border-b border-[var(--border-subtle)]">
      <div className="max-w-4xl mx-auto px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onExit}
              className="btn-tactile w-10 h-10 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer shrink-0"
              aria-label="Выйти из упражнения"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display font-bold text-sm sm:text-base leading-tight truncate">
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {streak >= 2 && (
              <motion.div
                key={streak}
                initial={{ scale: 0.7 }}
                animate={{ scale: 1 }}
                className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-extrabold font-mono-num"
              >
                <Flame className="w-3.5 h-3.5 fill-current" />
                ×{streak}
              </motion.div>
            )}

            {hearts !== undefined && (
              <div
                className="flex items-center gap-0.5 px-2.5 py-1 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200/70 dark:border-rose-500/25"
                aria-label={`Жизни: ${hearts} из ${maxHearts}`}
              >
                {Array.from({ length: maxHearts }).map((_, i) => (
                  <Heart
                    key={i}
                    className={`w-4 h-4 transition-all ${
                      i < hearts
                        ? 'text-rose-500 fill-rose-500 scale-100'
                        : 'text-slate-300 dark:text-slate-600 scale-90'
                    }`}
                  />
                ))}
              </div>
            )}

            {onToggleSpeak && (
              <button
                type="button"
                onClick={onToggleSpeak}
                title={isSpeaking ? 'Остановить озвучку' : 'Озвучить вслух'}
                className={`btn-tactile h-9 px-2.5 sm:px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  isSpeaking
                    ? 'bg-blue-600 border-blue-700 text-white'
                    : 'bg-[var(--surface-card)] border-[var(--border-subtle)] text-slate-700 dark:text-slate-200'
                }`}
              >
                {isSpeaking ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
                <span className="hidden sm:inline">
                  {isSpeaking ? 'Стоп' : 'Озвучить'}
                </span>
              </button>
            )}

            {onHint && (
              <button
                type="button"
                onClick={onHint}
                disabled={hintDisabled}
                className="btn-tactile h-9 px-2.5 sm:px-3 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-bold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <Lightbulb className="w-4 h-4" />
                <span className="hidden sm:inline">{hintLabel}</span>
              </button>
            )}

            {extraRight}
          </div>
        </div>

        {/* Smooth Progress Bar */}
        <div className="mt-2.5 flex items-center gap-3">
          <div className="flex-1 h-2.5 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
            <motion.div
              className={`h-full rounded-full ${accentColor}`}
              initial={false}
              animate={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
              transition={{ type: 'spring', stiffness: 260, damping: 28 }}
            />
          </div>
          {stepLabel && (
            <span className="text-xs font-bold font-mono-num text-slate-500 dark:text-slate-400 shrink-0">
              {stepLabel}
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
