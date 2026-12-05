import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Award, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

export function AchievementToast() {
  const queue = useAppStore((s) => s.pendingToastQueue);
  const dismiss = useAppStore((s) => s.dismissToast);
  const active = queue[0] ?? null;

  useEffect(() => {
    if (!active) return;
    const t = window.setTimeout(() => dismiss(), 4600);
    return () => window.clearTimeout(t);
  }, [active, dismiss]);

  return (
    <div className="fixed bottom-20 sm:bottom-6 right-4 sm:right-6 z-[85] pointer-events-none">
      <AnimatePresence mode="wait">
        {active && (
          <motion.div
            key={active.id}
            initial={{ opacity: 0, y: 28, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className="pointer-events-auto relative overflow-hidden shimmer-card flex items-center gap-3.5 max-w-sm rounded-2xl bg-[#0b0e15] text-white border border-white/15 px-4 py-3.5 shadow-2xl"
          >
            <div className="w-12 h-12 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-2xl shrink-0">
              {active.icon}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-400">
                <Award className="w-3.5 h-3.5" />
                Новое достижение · +{active.xpBonus} XP
              </div>
              <p className="font-display font-bold text-sm leading-tight truncate mt-0.5">
                {active.title}
              </p>
              <p className="text-xs text-slate-300 leading-snug mt-0.5 line-clamp-2">
                {active.description}
              </p>
            </div>
            <button
              type="button"
              onClick={dismiss}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              aria-label="Закрыть уведомление"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
