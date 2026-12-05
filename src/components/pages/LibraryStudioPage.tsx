import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookMarked,
  BookOpen,
  Eraser,
  Feather,
  GraduationCap,
  Pin,
  Plus,
  Puzzle,
  Search,
  Sparkles,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import type { AgeGroup, ExactAgeGroup, TextCategory, TextExerciseId, TextItem } from '../../types';
import { AGE_GROUP_META } from '../../data/exercises';
import { useAppStore } from '../../store/useAppStore';
import { extractAnchorWords, getTextStats } from '../../utils/textAnalysis';
import { sound } from '../../utils/sound';

interface LibraryStudioPageProps {
  allTexts: TextItem[];
  onLaunchSmartFlow: (textId: string) => void;
  onLaunchExercise: (exId: TextExerciseId, textId: string) => void;
}

const SAMPLE_CUSTOM = {
  title: 'Мой стих про мечту',
  author: 'Личная заметка',
  category: 'poem' as TextCategory,
  ageGroup: '9-11' as Exclude<AgeGroup, 'all'>,
  content: `Когда за окном зажигаются звёзды,
И ветер несёт облака над землёй,
Любая мечта, даже самая сложная,
Становится ближе, чем кажется днём.`,
};

export function LibraryStudioPage({
  allTexts,
  onLaunchSmartFlow,
  onLaunchExercise,
}: LibraryStudioPageProps) {
  const { addCustomText, deleteCustomText, textMastery, ageGroup: globalAge, setAgeGroup: setGlobalAge } = useAppStore();

  const [showEditor, setShowEditor] = useState(false);
  const [filterCat, setFilterCat] = useState<'all' | TextCategory>('all');
  const [search, setSearch] = useState('');

  // Form state
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [category, setCategory] = useState<TextCategory>('poem');
  const [ageGroup, setAgeGroup] = useState<Exclude<AgeGroup, 'all'>>('9-11');
  const [content, setContent] = useState('');
  const [formErr, setFormErr] = useState('');

  const previewStats = useMemo(() => getTextStats(content), [content]);
  const previewAnchors = useMemo(
    () => (content.trim().length > 15 ? extractAnchorWords(content, 10) : []),
    [content]
  );

  const handleSave = (e: React.FormEvent, launchAfter = false) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormErr('Придумай название для текста.');
      return;
    }
    if (previewStats.words < 4) {
      setFormErr('Добавь хотя бы 4 слова, чтобы тренажёры могли построить задания.');
      return;
    }
    setFormErr('');
    const created = addCustomText({
      title: title.trim(),
      author: author.trim() || 'Мой текст',
      category,
      ageGroup,
      difficulty: previewStats.words > 75 ? 3 : previewStats.words > 35 ? 2 : 1,
      content: content.trim(),
      description: 'Пользовательский текст из студии VANIA.',
      tags: ['мой текст', category === 'poem' ? 'стих' : category === 'retelling' ? 'изложение' : 'факты'],
      anchors: previewAnchors,
    });
    sound.match();
    setTitle('');
    setAuthor('');
    setContent('');
    setShowEditor(false);
    if (launchAfter) {
      onLaunchSmartFlow(created.id);
    }
  };

  const filtered = allTexts.filter((t) => {
    if (filterCat === 'custom' && !t.isCustom) return false;
    if (filterCat !== 'all' && filterCat !== 'custom' && t.category !== filterCat) return false;
    if (globalAge !== 'all' && !t.isCustom && t.ageGroup !== globalAge) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        t.title.toLowerCase().includes(q) ||
        t.author.toLowerCase().includes(q) ||
        t.content.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const renderTextCard = (item: TextItem) => {
    const st = getTextStats(item.content);
    const mast = getMasteryStatus(item.id);
    return (
      <div
        key={item.id}
        className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-5 shadow-xs hover:shadow-md transition flex flex-col justify-between gap-4"
      >
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--surface-subtle)] text-slate-700 dark:text-slate-200">
              {item.category === 'poem' ? (
                <Feather className="w-3 h-3 text-rose-500" />
              ) : item.category === 'retelling' ? (
                <BookOpen className="w-3 h-3 text-violet-500" />
              ) : (
                <Sparkles className="w-3 h-3 text-amber-500" />
              )}
              {item.isCustom
                ? 'Мой текст'
                : item.category === 'poem'
                  ? 'Стих'
                  : item.category === 'retelling'
                    ? 'Изложение'
                    : 'Факты'}
            </span>

            <div className="flex items-center gap-2">
              <span className="text-slate-400 font-mono-num">
                {item.ageGroup} лет · {st.words} сл.
              </span>
              {item.isCustom && (
                <button
                  type="button"
                  onClick={() => {
                    sound.popBack();
                    deleteCustomText(item.id);
                  }}
                  className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer"
                  title="Удалить свой текст"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div>
            <h3 className="font-display font-extrabold text-lg leading-snug">
              {item.title}
            </h3>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {item.author}
            </p>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3 whitespace-pre-line bg-[var(--surface-subtle)]/65 rounded-xl p-3 italic">
            {item.content}
          </p>
        </div>

        <div className="space-y-3">
          {/* Mastery bar */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className={mast.cls}>{mast.label}</span>
              <span className="font-mono-num text-slate-500">{mast.pct}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-500 transition-all"
                style={{ width: `${mast.pct}%` }}
              />
            </div>
          </div>

          {/* Quick launch buttons */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onLaunchSmartFlow(item.id)}
              className="flex-1 h-9 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-display font-bold text-xs flex items-center justify-center gap-1 hover:opacity-90 transition cursor-pointer"
            >
              <GraduationCap className="w-3.5 h-3.5" />4 шага
            </button>
            <button
              type="button"
              onClick={() => onLaunchExercise('word-order', item.id)}
              title="Конструктор слов"
              className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 hover:bg-blue-600 hover:text-white flex items-center justify-center transition cursor-pointer"
            >
              <Puzzle className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onLaunchExercise('vanishing-text', item.id)}
              title="Исчезающие слова"
              className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-600 hover:text-white flex items-center justify-center transition cursor-pointer"
            >
              <Eraser className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onLaunchExercise('first-letters', item.id)}
              title="Первые буквы"
              className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-500/15 text-teal-600 dark:text-teal-400 hover:bg-teal-600 hover:text-white flex items-center justify-center transition cursor-pointer"
            >
              <Type className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  const getMasteryStatus = (id: string) => {
    const m = textMastery[id];
    if (!m || m.score === 0) return { label: 'Новый', cls: 'text-slate-400', pct: 0 };
    const hoursSince = (Date.now() - m.lastPracticedAt) / 3600000;
    if (m.score >= 85 && hoursSince < 72)
      return { label: 'Усвоено', cls: 'text-emerald-600 dark:text-emerald-400', pct: m.score };
    if (hoursSince >= 24)
      return { label: 'Пора повторить', cls: 'text-amber-600 dark:text-amber-400', pct: m.score };
    return { label: 'В процессе', cls: 'text-blue-600 dark:text-blue-400', pct: m.score };
  };

  return (
    <div className="min-h-screen bg-vania-grid pb-24 lg:pb-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-7">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              <BookMarked className="w-4 h-4" />
              Студия и библиотека
            </span>
            <h1 className="font-display font-black text-3xl sm:text-4xl">
              Мои тексты и школьная база
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-2xl">
              Вставь любое домашнее задание — стихотворение, изложение, параграф по истории или английский текст. Всё сохраняется в браузере и работает во всех 8 тренажёрах!
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              sound.tap();
              setShowEditor((v) => !v);
            }}
            className="btn-tactile btn-tactile-emerald h-12 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-bold text-sm sm:text-base inline-flex items-center gap-2 cursor-pointer"
          >
            {showEditor ? <X className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
            {showEditor ? 'Скрыть редактор' : 'Добавить свой текст'}
          </button>
        </div>

        {/* Add Custom Text Editor Drawer */}
        <AnimatePresence>
          {showEditor && (
            <motion.form
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              onSubmit={(e) => handleSave(e, false)}
              className="overflow-hidden"
            >
              <div className="rounded-3xl bg-[var(--surface-card)] border-2 border-emerald-400/60 dark:border-emerald-500/40 p-5 sm:p-7 shadow-lg space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display font-extrabold text-xl">
                    ✍️ Новый текст для заучивания
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setTitle(SAMPLE_CUSTOM.title);
                      setAuthor(SAMPLE_CUSTOM.author);
                      setCategory(SAMPLE_CUSTOM.category);
                      setAgeGroup(SAMPLE_CUSTOM.ageGroup);
                      setContent(SAMPLE_CUSTOM.content);
                      sound.tap();
                    }}
                    className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    Вставить пример →
                  </button>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Название (напр. Бородино)"
                    className="lg:col-span-2 h-11 px-4 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                  <input
                    type="text"
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    placeholder="Автор (необязательно)"
                    className="h-11 px-4 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                  <div className="flex gap-2">
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as TextCategory)}
                      className="flex-1 h-11 px-2.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-xs font-bold focus:outline-none"
                    >
                      <option value="poem">Стих</option>
                      <option value="retelling">Изложение</option>
                      <option value="facts">Правило / факты</option>
                    </select>
                    <select
                      value={ageGroup}
                      onChange={(e) =>
                        setAgeGroup(e.target.value as Exclude<AgeGroup, 'all'>)
                      }
                      className="w-22 h-11 px-2 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-xs font-bold focus:outline-none"
                    >
                      <option value="6-8">6–8</option>
                      <option value="9-11">9–11</option>
                      <option value="12-15">12–15</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <textarea
                    rows={6}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Вставь сюда текст стихотворения (строфы разделяй пустой строкой) или рассказа для изложения…"
                    className="w-full rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] p-4 text-base font-medium leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-500">
                    <span>
                      Слов: <strong className="font-mono-num">{previewStats.words}</strong> · Строк:{' '}
                      <strong className="font-mono-num">{previewStats.lines}</strong> · ~
                      {previewStats.readMinutes} мин
                    </span>
                    {formErr && <span className="text-rose-500">{formErr}</span>}
                  </div>
                </div>

                {/* Live auto-extracted anchor keywords */}
                {previewAnchors.length > 0 && (
                  <div className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/25 p-3.5 space-y-2">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                      <Pin className="w-3.5 h-3.5" />
                      Автоматически найденные слова-маячки:
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {previewAnchors.map((w) => (
                        <span
                          key={w}
                          className="px-2.5 py-0.5 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-500/30 text-xs font-bold text-emerald-800 dark:text-emerald-200"
                        >
                          {w}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={(e) => handleSave(e, true)}
                    className="btn-tactile btn-tactile-primary h-11 px-6 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
                  >
                    <GraduationCap className="w-4 h-4" />
                    Сохранить и сразу учить!
                  </button>
                  <button
                    type="submit"
                    className="btn-tactile h-11 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-bold text-sm cursor-pointer"
                  >
                    Просто сохранить
                  </button>
                </div>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        {/* Search & Filter Row */}
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', 'Все тексты'],
                ['poem', 'Стихи'],
                ['retelling', 'Изложения'],
                ['facts', 'Правила и факты'],
                ['custom', 'Только мои'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilterCat(k)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-display font-bold border transition cursor-pointer ${
                  filterCat === k
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950 border-slate-900 dark:border-white'
                    : 'bg-[var(--surface-card)] border-[var(--border-subtle)] text-slate-600 dark:text-slate-300 hover:border-slate-400'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="relative sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Найти стих или автора…"
              className="w-full h-10 pl-10 pr-4 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>
        </div>

        {/* Explicit Age Filter Bar */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mr-1">
            Возраст:
          </span>
          {(
            [
              ['all', 'Все (по группам)'],
              ['6-8', '🌱 6–8 лет'],
              ['9-11', '🧭 9–11 лет'],
              ['12-15', '🚀 12–15 лет'],
            ] as Array<[AgeGroup, string]>
          ).map(([val, lbl]) => (
            <button
              key={val}
              type="button"
              onClick={() => {
                sound.tap();
                setGlobalAge(val);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-display font-bold border transition cursor-pointer ${
                globalAge === val
                  ? 'bg-emerald-600 border-emerald-700 text-white'
                  : 'bg-[var(--surface-card)] border-[var(--border-subtle)] text-slate-600 dark:text-slate-300 hover:border-emerald-400'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        {/* Library Grid — grouped by age when "all" */}
        {globalAge === 'all' && !search.trim() && filterCat !== 'custom' ? (
          <div className="space-y-8">
            {filtered.some((t) => t.isCustom) && (
              <section className="space-y-3">
                <h2 className="font-display font-extrabold text-lg text-emerald-700 dark:text-emerald-300">
                  ✍️ Мои добавленные тексты
                </h2>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filtered.filter((t) => t.isCustom).map(renderTextCard)}
                </div>
              </section>
            )}
            {(['6-8', '9-11', '12-15'] as ExactAgeGroup[]).map((band) => {
              const items = filtered.filter((t) => !t.isCustom && t.ageGroup === band);
              if (items.length === 0) return null;
              const meta = AGE_GROUP_META[band];
              return (
                <section key={band} className="space-y-3">
                  <div className={`rounded-2xl border px-4 py-2.5 flex items-center justify-between ${meta.softBg} ${meta.border}`}>
                    <h2 className={`font-display font-black text-base sm:text-lg ${meta.color}`}>
                      {meta.emoji} {meta.label} · <span className="font-bold opacity-80">{meta.grade}</span>
                    </h2>
                    <span className="text-xs font-mono-num font-bold text-slate-500">
                      {items.length} шт.
                    </span>
                  </div>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {items.map(renderTextCard)}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map(renderTextCard)}
          </div>
        )}

        {filtered.length === 0 && (
          <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-12 text-center space-y-3">
            <p className="font-display font-bold text-lg">
              {filterCat === 'custom'
                ? 'У тебя пока нет своих текстов'
                : 'Ничего не найдено по этому запросу'}
            </p>
            <button
              type="button"
              onClick={() => setShowEditor(true)}
              className="btn-tactile px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-display font-bold text-sm cursor-pointer"
            >
              + Добавить первый текст
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
