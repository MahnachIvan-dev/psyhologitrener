import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Lightbulb, Sparkles, X } from 'lucide-react';
import { MNEMONIC_GUIDES } from '../../data/mnemonics';

interface MnemonicsModalProps {
  open: boolean;
  onClose: () => void;
}

export function MnemonicsModal({ open, onClose }: MnemonicsModalProps) {
  const [openId, setOpenId] = useState<string>(MNEMONIC_GUIDES[0].id);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-950/65 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 14 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="relative w-full max-w-2xl max-h-[86vh] flex flex-col rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3 bg-gradient-to-r from-amber-50/70 to-transparent dark:from-amber-500/10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-sm">
                  <Lightbulb className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display font-extrabold text-lg">
                    Секреты суперпамяти
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    6 научных мнемотехник, которые используют актёры и чемпионы мира
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl hover:bg-[var(--surface-subtle)] text-slate-500 cursor-pointer"
                aria-label="Закрыть"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
              {MNEMONIC_GUIDES.map((g) => {
                const expanded = openId === g.id;
                return (
                  <div
                    key={g.id}
                    className={`rounded-2xl border transition-all overflow-hidden ${
                      expanded
                        ? 'border-amber-300 dark:border-amber-500/40 bg-amber-50/40 dark:bg-amber-500/10'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-card)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenId(expanded ? '' : g.id)}
                      className="w-full px-4 py-3.5 flex items-center gap-3 text-left cursor-pointer"
                    >
                      <span className="text-2xl shrink-0">{g.emoji}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display font-bold text-sm sm:text-base">
                            {g.title}
                          </h3>
                          <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[var(--surface-subtle)] text-slate-600 dark:text-slate-300">
                            {g.tag}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                          {g.summary}
                        </p>
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                          expanded ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    <AnimatePresence initial={false}>
                      {expanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="px-4 pb-4 pt-1 space-y-3 border-t border-amber-200/60 dark:border-amber-500/20">
                            <ol className="space-y-1.5 text-sm text-slate-700 dark:text-slate-200 list-decimal list-inside">
                              {g.steps.map((s, i) => (
                                <li key={i} className="leading-relaxed">
                                  {s}
                                </li>
                              ))}
                            </ol>
                            <div className="rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-3 text-xs sm:text-sm italic text-slate-600 dark:text-slate-300">
                              <strong className="not-italic text-amber-600 dark:text-amber-400">
                                Пример:{' '}
                              </strong>
                              {g.example}
                            </div>
                            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-blue-400">
                              <Sparkles className="w-3.5 h-3.5" />
                              Тренируется в: «{g.matchingExercise}»
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
