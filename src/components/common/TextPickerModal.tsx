import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, Check, FileText, Feather, Plus, Search, Sparkles, X } from 'lucide-react';
import type { TextCategory, TextItem } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { getTextStats } from '../../utils/textAnalysis';

interface TextPickerModalProps {
  open: boolean;
  texts: TextItem[];
  selectedId: string;
  heading?: string;
  preferCategory?: TextCategory;
  onSelect: (text: TextItem) => void;
  onClose: () => void;
  onCreateCustom?: () => void;
}

const CAT_LABELS: Record<'all' | TextCategory, string> = {
  all: 'Все',
  poem: 'Стихи',
  retelling: 'Изложения',
  facts: 'Правила и факты',
  custom: 'Мои тексты',
};

export function TextPickerModal({
  open,
  texts,
  selectedId,
  heading = 'Выбери текст для тренировки',
  preferCategory,
  onSelect,
  onClose,
  onCreateCustom,
}: TextPickerModalProps) {
  const [cat, setCat] = useState<'all' | TextCategory>(preferCategory ?? 'all');
  const [query, setQuery] = useState('');
  const mastery = useAppStore((s) => s.textMastery);
  const ageGroup = useAppStore((s) => s.ageGroup);

  const filtered = texts.filter((t) => {
    if (cat === 'custom' && !t.isCustom) return false;
    if (cat !== 'all' && cat !== 'custom' && t.category !== cat) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        t.title.toLowerCase().includes(q) ||
        t.author.toLowerCase().includes(q) ||
        t.content.toLowerCase().includes(q)
      );
    }
    return true;
  });

  // Sort user's selected age group first for quick relevance
  const sorted = [...filtered].sort((a, b) => {
    if (ageGroup !== 'all') {
      const aMatch = a.ageGroup === ageGroup ? 0 : 1;
      const bMatch = b.ageGroup === ageGroup ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
    }
    return (b.isCustom ? 1 : 0) - (a.isCustom ? 1 : 0);
  });

  const catIcon = (c: TextCategory) => {
    if (c === 'poem') return <Feather className="w-3.5 h-3.5 text-rose-500" />;
    if (c === 'retelling') return <BookOpen className="w-3.5 h-3.5 text-violet-500" />;
    if (c === 'facts') return <Sparkles className="w-3.5 h-3.5 text-amber-500" />;
    return <FileText className="w-3.5 h-3.5 text-blue-500" />;
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="relative w-full max-w-2xl max-h-[85vh] flex flex-col rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-lg">{heading}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Нажми на любой стих, рассказ или свой текст, чтобы сразу начать
                </p>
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

            {/* Search & Filters */}
            <div className="px-5 py-3 border-b border-[var(--border-subtle)] space-y-2.5 bg-[var(--surface-subtle)]/50">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Поиск по названию, автору или строке…"
                  className="w-full h-10 pl-10 pr-4 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(['all', 'poem', 'retelling', 'facts', 'custom'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setCat(k)}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                      cat === k
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                        : 'bg-[var(--surface-card)] border border-[var(--border-subtle)] text-slate-600 dark:text-slate-300 hover:border-slate-400'
                    }`}
                  >
                    {CAT_LABELS[k]}
                  </button>
                ))}
                {onCreateCustom && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onCreateCustom();
                    }}
                    className="ml-auto px-3 py-1 rounded-full text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Свой текст
                  </button>
                )}
              </div>
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto p-4 grid sm:grid-cols-2 gap-2.5">
              {sorted.map((item) => {
                const stats = getTextStats(item.content);
                const m = mastery[item.id]?.score ?? 0;
                const isSel = item.id === selectedId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelect(item);
                      onClose();
                    }}
                    className={`text-left rounded-2xl p-3.5 border transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                      isSel
                        ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-500/15 ring-2 ring-blue-500/20'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-card)] hover:border-blue-400/70 hover:shadow-sm'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                          {catIcon(item.category)}
                          {item.isCustom ? 'Мой текст' : CAT_LABELS[item.category]}
                        </span>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[var(--surface-subtle)] text-slate-600 dark:text-slate-300">
                          {item.ageGroup} лет
                        </span>
                      </div>
                      <div className="flex items-start justify-between gap-2 mt-1.5">
                        <h3 className="font-display font-bold text-sm leading-snug">
                          {item.title}
                        </h3>
                        {isSel && <Check className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{item.author}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 line-clamp-2 italic">
                        «{item.content.replace(/\n+/g, ' / ').slice(0, 90)}…»
                      </p>
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400 pt-1 border-t border-[var(--border-subtle)]/70">
                      <span>{stats.words} слов</span>
                      <span className={m >= 70 ? 'text-emerald-600 dark:text-emerald-400' : ''}>
                        Усвоено: {m}%
                      </span>
                    </div>
                  </button>
                );
              })}

              {sorted.length === 0 && (
                <div className="col-span-full py-12 text-center text-sm text-slate-500">
                  Ничего не найдено. Попробуй другой запрос или добавь свой текст!
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
