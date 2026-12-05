import { useEffect, useRef, useState } from 'react';
import { LayoutGroup, motion } from 'framer-motion';
import gsap from 'gsap';
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  CheckCircle2,
  Flame,
  FlaskConical,
  Gamepad2,
  GraduationCap,
  Lightbulb,
  Play,
  RotateCcw,
  Sparkles,
  Stethoscope,
  Trophy,
} from 'lucide-react';
import type {
  AgeGroup,
  MemoryGameId,
  PageRoute,
  TextExerciseId,
  TextItem,
} from '../../types';
import { ACCENT_STYLES, MEMORY_GAMES, TEXT_EXERCISES } from '../../data/exercises';
import { useAppStore } from '../../store/useAppStore';
import { getRankForXp } from '../../data/achievements';
import { sound } from '../../utils/sound';
import { ExerciseIcon } from '../common/ExerciseIcon';
import { VaniaLogoCanvas } from '../loaders/VaniaLogoCanvas';

interface HomePageProps {
  allTexts: TextItem[];
  selectedText: TextItem;
  onNavigate: (r: PageRoute) => void;
  onLaunchTextExercise: (exId: TextExerciseId, textId?: string) => void;
  onLaunchMemoryGame: (gameId: MemoryGameId) => void;
  onLaunchSmartFlow: (textId?: string) => void;
  onLaunchDailyWorkout: () => void;
  onOpenTextPicker: () => void;
  onOpenMnemonics: () => void;
  onReplayIntro: () => void;
  onPreviewTransitionLoader: () => void;
}

const DEMO_TARGET = ['Мороз', 'и', 'солнце;', 'день', 'чудесный!'];
const DEMO_SHUFFLED = [
  { id: 'd3', word: 'день' },
  { id: 'd1', word: 'и' },
  { id: 'd4', word: 'чудесный!' },
  { id: 'd0', word: 'Мороз' },
  { id: 'd2', word: 'солнце;' },
];

function HeroInteractiveDemo({ onStartReal }: { onStartReal: () => void }) {
  const [placed, setPlaced] = useState<Array<{ id: string; word: string }>>([
    DEMO_SHUFFLED[3], // "Мороз" pre-placed as intuitive cue!
  ]);
  const [bank, setBank] = useState<Array<{ id: string; word: string }>>([
    DEMO_SHUFFLED[0],
    DEMO_SHUFFLED[1],
    DEMO_SHUFFLED[2],
    DEMO_SHUFFLED[4],
  ]);

  const isComplete = placed.length === DEMO_TARGET.length;
  const isRight =
    isComplete && placed.every((item, i) => item.word === DEMO_TARGET[i]);

  const pick = (item: { id: string; word: string }) => {
    sound.tap();
    const next = [...placed, item];
    setPlaced(next);
    setBank((b) => b.filter((x) => x.id !== item.id));
    if (
      next.length === DEMO_TARGET.length &&
      next.every((x, i) => x.word === DEMO_TARGET[i])
    ) {
      sound.match();
    }
  };

  const remove = (item: { id: string; word: string }) => {
    sound.popBack();
    setPlaced((p) => p.filter((x) => x.id !== item.id));
    setBank((b) => [...b, item]);
  };

  const reset = () => {
    sound.popBack();
    setPlaced([]);
    setBank([...DEMO_SHUFFLED]);
  };

  return (
    <div className="relative rounded-3xl bg-[#090c12] text-white border border-white/10 p-5 sm:p-6 shadow-2xl overflow-hidden">
      {/* Subtle geometric accent corner */}
      <div className="absolute -top-12 -right-12 w-40 h-40 rounded-full bg-blue-500/20 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-12 -left-10 w-36 h-36 rounded-full bg-emerald-500/15 blur-3xl pointer-events-none" />

      <div className="relative z-10 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-[11px] font-display font-bold uppercase tracking-wider text-white/75">
              Попробуй прямо сейчас · А. С. Пушкин
            </span>
          </div>
          <button
            type="button"
            onClick={reset}
            className="p-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-white/65 hover:text-white transition cursor-pointer"
            title="Сбросить демо"
            aria-label="Сбросить мини-игру"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        <LayoutGroup id="hero-demo">
          {/* Answer slots */}
          <div
            className={`min-h-[68px] rounded-2xl border-2 p-3 flex flex-wrap items-center gap-2 transition-colors ${
              isRight
                ? 'border-emerald-400 bg-emerald-500/15'
                : isComplete
                  ? 'border-rose-400 bg-rose-500/15'
                  : 'border-dashed border-white/20 bg-white/5'
            }`}
          >
            {placed.length === 0 && (
              <span className="text-xs text-white/45">
                Собери знаменитую строку про зимнее утро…
              </span>
            )}
            {placed.map((item) => (
              <motion.button
                layoutId={item.id}
                key={item.id}
                type="button"
                onClick={() => remove(item)}
                transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                className={`px-3 py-1.5 rounded-xl font-display font-bold text-sm sm:text-base cursor-pointer shadow-sm ${
                  isRight
                    ? 'bg-emerald-400 text-slate-950'
                    : 'bg-blue-500 hover:bg-blue-400 text-white'
                }`}
              >
                {item.word}
              </motion.button>
            ))}
          </div>

          {/* Bank */}
          <div className="flex flex-wrap items-center justify-center gap-2 min-h-[44px]">
            {bank.map((item) => (
              <motion.button
                layoutId={item.id}
                key={item.id}
                type="button"
                onClick={() => pick(item)}
                transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                className="px-3.5 py-1.5 rounded-xl bg-white text-slate-950 hover:bg-blue-50 font-display font-bold text-sm sm:text-base cursor-pointer shadow-[0_3px_0_0_rgba(255,255,255,0.35)] active:translate-y-0.5 transition-colors"
              >
                {item.word}
              </motion.button>
            ))}
            {isRight && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex items-center gap-2 text-emerald-300 text-sm font-display font-bold"
              >
                <CheckCircle2 className="w-4 h-4" />
                Отлично! Получилось!
                <button
                  type="button"
                  onClick={onStartReal}
                  className="ml-1 underline decoration-emerald-400 underline-offset-4 hover:text-white cursor-pointer"
                >
                  Играть полностью →
                </button>
              </motion.div>
            )}
            {isComplete && !isRight && (
              <span className="text-xs font-bold text-rose-300">
                Почти! Нажми на слова сверху, чтобы поменять порядок.
              </span>
            )}
          </div>
        </LayoutGroup>

        <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px] font-semibold text-white/55">
          <span>16 тренажёров и игр · тест памяти</span>
          <span className="text-white/80 font-mono-num">6–15 лет</span>
        </div>
      </div>
    </div>
  );
}

const AGE_PILLS: Array<{ value: AgeGroup; label: string; desc: string }> = [
  { value: 'all', label: 'Все возрасты', desc: '6–15' },
  { value: '6-8', label: '6–8 лет', desc: '1–2 кл.' },
  { value: '9-11', label: '9–11 лет', desc: '3–5 кл.' },
  { value: '12-15', label: '12–15 лет', desc: '6–9 кл.' },
];

export function HomePage({
  allTexts,
  selectedText,
  onNavigate,
  onLaunchTextExercise,
  onLaunchMemoryGame,
  onLaunchSmartFlow,
  onLaunchDailyWorkout,
  onOpenTextPicker,
  onOpenMnemonics,
  onReplayIntro,
  onPreviewTransitionLoader,
}: HomePageProps) {
  const {
    ageGroup,
    setAgeGroup,
    xp,
    streakDays,
    dailyCompletedDate,
    bestRecords,
    textMastery,
    capacityTests,
  } = useAppStore();
  const latestTest = capacityTests[0];
  const rank = getRankForXp(xp);
  const heroRef = useRef<HTMLDivElement | null>(null);

  // GSAP subtle entrance stagger for above-the-fold hero elements
  useEffect(() => {
    if (!heroRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from('.hero-reveal', {
        y: 18,
        opacity: 0,
        duration: 0.55,
        stagger: 0.07,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });
    }, heroRef);
    return () => ctx.revert();
  }, []);

  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
    today.getDate()
  ).padStart(2, '0')}`;
  const dailyDone = dailyCompletedDate === todayStr;

  const recommendedTexts = allTexts
    .filter((t) => ageGroup === 'all' || t.ageGroup === ageGroup || t.isCustom)
    .slice(0, 6);

  const sortedMemoryGames = [...MEMORY_GAMES].sort((a, b) => {
    if (ageGroup === 'all') return 0;
    const am = a.primaryAge === ageGroup ? 0 : 1;
    const bm = b.primaryAge === ageGroup ? 0 : 1;
    return am - bm;
  });

  const featuredTextExercises = [...TEXT_EXERCISES]
    .sort((a, b) => {
      if (ageGroup === 'all') return 0;
      return (a.primaryAge === ageGroup ? 0 : 1) - (b.primaryAge === ageGroup ? 0 : 1);
    })
    .slice(0, 4);

  const memoryRecordLabel = (id: MemoryGameId) => {
    if (id === 'battleship-memory' && bestRecords.battleshipBestScore > 0)
      return `Рекорд: ${bestRecords.battleshipBestScore}`;
    if (id === 'schulte-table') {
      const b =
        bestRecords.schulteBest5 ??
        bestRecords.schulteBest4 ??
        bestRecords.schulteBest3;
      if (b !== null) return `Лучш.: ${b.toFixed(1)}с`;
    }
    if (id === 'odd-word-out' && bestRecords.oddWordBestAvgMs !== null)
      return `Реакц.: ${(bestRecords.oddWordBestAvgMs / 1000).toFixed(2)}с`;
    if (id === 'memory-test' && latestTest)
      return `${latestTest.totalScore}/100 · ${latestTest.levelLabel}`;
    if (id === 'pattern-matrix' && bestRecords.patternMatrixLevel > 0)
      return `Рекорд: ${bestRecords.patternMatrixLevel} ур.`;
    if (id === 'simon-chain' && bestRecords.simonChain > 0)
      return `Рекорд: ${bestRecords.simonChain} шаг.`;
    if (id === 'sequence-span' && (bestRecords.wordSpan > 0 || bestRecords.digitSpan > 0))
      return `Макс: ${Math.max(bestRecords.wordSpan, bestRecords.digitSpan)}`;
    if (id === 'memory-pairs' && bestRecords.bestMemoryPairsSec !== null)
      return `Лучш.: ${bestRecords.bestMemoryPairsSec}с`;
    return 'Новый рекорд ждёт';
  };

  return (
    <div className="bg-vania-grid">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 sm:py-11 space-y-12 sm:space-y-14">
        {/* ==================== HERO SECTION ==================== */}
        <section
          ref={heroRef}
          className="grid lg:grid-cols-12 gap-7 lg:gap-10 items-center"
        >
          <div className="lg:col-span-7 space-y-5">
            <div className="hero-reveal inline-flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-500/30 text-blue-700 dark:text-blue-300 text-xs font-display font-bold">
                <Sparkles className="w-3.5 h-3.5" />
                Аналог Мозготрена для текстов и памяти
              </span>
              {streakDays > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-extrabold">
                  <Flame className="w-3.5 h-3.5 fill-current" />
                  Серия: {streakDays} дн.
                </span>
              )}
            </div>

            <h1 className="hero-reveal font-display font-black text-3xl sm:text-5xl lg:text-[52px] tracking-tight leading-[1.08] text-slate-900 dark:text-white">
              Запоминай{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 via-indigo-600 to-emerald-600 dark:from-blue-400 dark:via-sky-400 dark:to-emerald-400">
                стихи, тексты и изложения
              </span>{' '}
              без зубрёжки
            </h1>

            <p className="hero-reveal text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed font-medium">
              8 умных упражнений для школьников 6–15 лет (порядок слов столбиком, исчезающий текст,
              первые буквы, план изложения), 7 игр — Морской бой, таблицы Шульте PRO, найди лишнее
              слово, крупные Canvas-карточки — и тест объёма памяти!
            </p>

            {/* Primary CTAs */}
            <div className="hero-reveal flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onLaunchDailyWorkout}
                className="btn-tactile btn-tactile-primary h-13 px-6 sm:px-7 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-display font-bold text-sm sm:text-base flex items-center gap-2.5 cursor-pointer"
              >
                <Flame className="w-5 h-5 fill-current text-amber-300" />
                {dailyDone ? 'Повторить тренировку дня' : 'Тренировка дня'}
                <span className="px-2 py-0.5 rounded-lg bg-white/20 text-xs font-mono-num">
                  {dailyDone ? '✓' : '+150 XP'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('psychologist')}
                className="btn-tactile h-13 px-5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-display font-bold text-sm sm:text-base flex items-center gap-2 cursor-pointer"
              >
                <Stethoscope className="w-5 h-5" />
                Психодиагностика
              </button>

              <button
                type="button"
                onClick={() => onLaunchMemoryGame('memory-test')}
                className="btn-tactile h-13 px-5 rounded-2xl bg-cyan-600 hover:bg-cyan-700 text-white font-display font-bold text-sm sm:text-base flex items-center gap-2 cursor-pointer"
              >
                <FlaskConical className="w-5 h-5" />
                Тест памяти
              </button>

              <button
                type="button"
                onClick={() => onLaunchSmartFlow(selectedText.id)}
                className="btn-tactile btn-tactile-dark h-13 px-5 rounded-2xl bg-[#0b0e15] hover:bg-slate-900 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-950 font-display font-bold text-sm sm:text-base flex items-center gap-2 cursor-pointer"
              >
                <GraduationCap className="w-5 h-5" />
                Учить текст
              </button>
            </div>

            {/* Age Group Filter Strip */}
            <div className="hero-reveal pt-2 flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 mr-1">
                Возраст:
              </span>
              {AGE_PILLS.map((pill) => {
                const active = ageGroup === pill.value;
                return (
                  <button
                    key={pill.value}
                    type="button"
                    onClick={() => {
                      sound.tap();
                      setAgeGroup(pill.value);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-display font-bold border transition cursor-pointer ${
                      active
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950 border-slate-900 dark:border-white shadow-xs'
                        : 'bg-[var(--surface-card)] border-[var(--border-subtle)] text-slate-600 dark:text-slate-300 hover:border-blue-400'
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Live Interactive Widget */}
          <div className="lg:col-span-5 hero-reveal space-y-3">
            <HeroInteractiveDemo
              onStartReal={() =>
                onLaunchTextExercise('word-order', 'poem-pushkin-zimnee-utro')
              }
            />

            {/* Quick Active Text Bar */}
            <div className="rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] px-4 py-3 flex items-center justify-between gap-3 shadow-xs">
              <div className="min-w-0 flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <BookOpen className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Выбранный текст
                  </div>
                  <div className="font-display font-bold text-sm truncate">
                    {selectedText.title}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenTextPicker}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[var(--surface-subtle)] hover:bg-blue-600 hover:text-white transition cursor-pointer shrink-0"
              >
                Сменить
              </button>
            </div>
          </div>
        </section>

        {/* ==================== TEXT EXERCISES SHOWCASE ==================== */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                Тренажёры для текстов и стихов
              </span>
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl mt-0.5">
                Запоминай слова, строки и смысл
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('texts')}
              className="text-sm font-display font-bold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              Все 8 упражнений
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {featuredTextExercises.map((ex, idx) => {
              const st = ACCENT_STYLES[ex.accent];
              return (
                <motion.button
                  key={ex.id}
                  type="button"
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ delay: idx * 0.05 }}
                  whileHover={{ y: -4 }}
                  onClick={() =>
                    onLaunchTextExercise(ex.id as TextExerciseId, selectedText.id)
                  }
                  className="group text-left rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] hover:border-blue-400/70 p-5 shadow-xs hover:shadow-lg transition-all flex flex-col justify-between gap-4 cursor-pointer"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div
                        className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${st.gradient} text-white flex items-center justify-center shadow-md ${st.shadow} group-hover:scale-105 transition-transform`}
                      >
                        <ExerciseIcon name={ex.iconName} className="w-6 h-6" />
                      </div>
                      {ex.badge && (
                        <span
                          className={`text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full ${st.softBg} ${st.text}`}
                        >
                          {ex.badge}
                        </span>
                      )}
                    </div>
                    <h3 className="font-display font-extrabold text-lg mt-4 leading-snug">
                      {ex.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                      {ex.subtitle}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-[var(--border-subtle)]/80 text-xs font-bold">
                    <span className="text-slate-400">~{ex.avgMinutes} мин</span>
                    <span
                      className={`${st.text} inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform`}
                    >
                      Играть <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </motion.button>
              );
            })}
          </div>

          {/* Secondary compact pills for the other 4 text exercises */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {TEXT_EXERCISES.slice(4).map((ex) => {
              const st = ACCENT_STYLES[ex.accent];
              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() =>
                    onLaunchTextExercise(ex.id as TextExerciseId, selectedText.id)
                  }
                  className="btn-tactile rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] hover:border-slate-400 p-3.5 flex items-center gap-3 text-left cursor-pointer"
                >
                  <span
                    className={`w-10 h-10 rounded-xl ${st.softBg} ${st.text} flex items-center justify-center shrink-0`}
                  >
                    <ExerciseIcon name={ex.iconName} className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="font-display font-bold text-sm truncate">
                      {ex.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {ex.bestFor.join(' · ')}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* ==================== MEMORY GAMES SHOWCASE ==================== */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-rose-600 dark:text-rose-400 inline-flex items-center gap-1">
                <Gamepad2 className="w-3.5 h-3.5" />
                Мемори-игры и мозговой фитнес
              </span>
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl mt-0.5">
                Прокачай объём и скорость памяти
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('memory')}
              className="text-sm font-display font-bold text-rose-600 dark:text-rose-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              Раздел Мемори
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {sortedMemoryGames.map((game, idx) => {
              const st = ACCENT_STYLES[game.accent];
              return (
                <motion.button
                  key={game.id}
                  type="button"
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ delay: (idx % 4) * 0.05 }}
                  whileHover={{ y: -4 }}
                  onClick={() => onLaunchMemoryGame(game.id as MemoryGameId)}
                  className="group text-left rounded-3xl bg-[#0c1018] text-white border border-white/10 hover:border-white/30 p-5 shadow-md hover:shadow-xl transition-all flex flex-col justify-between gap-4 cursor-pointer relative overflow-hidden"
                >
                  <div
                    className={`absolute -top-10 -right-10 w-28 h-28 rounded-full bg-gradient-to-br ${st.gradient} opacity-20 blur-2xl group-hover:opacity-35 transition-opacity`}
                  />
                  <div className="relative z-10">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${st.gradient} text-white flex items-center justify-center shadow-lg`}
                      >
                        <ExerciseIcon name={game.iconName} className="w-5 h-5" />
                      </span>
                      <div className="flex flex-col items-end gap-1">
                        {game.badge && (
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white/12 text-white/90">
                            {game.badge}
                          </span>
                        )}
                        <span className="text-[10px] font-mono-num text-white/50">
                          {game.primaryAge} лет
                        </span>
                      </div>
                    </div>
                    <h3 className="font-display font-extrabold text-lg mt-3.5">
                      {game.title}
                    </h3>
                    <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                      {game.subtitle}
                    </p>
                  </div>
                  <div className="relative z-10 flex items-center justify-between pt-3 border-t border-white/10 text-xs font-bold">
                    <span className="text-amber-300 inline-flex items-center gap-1 font-mono-num truncate">
                      <Trophy className="w-3.5 h-3.5 shrink-0" />
                      {memoryRecordLabel(game.id as MemoryGameId)}
                    </span>
                    <ArrowRight className="w-4 h-4 text-white/70 group-hover:translate-x-1 transition-transform shrink-0" />
                  </div>
                </motion.button>
              );
            })}
          </div>
        </section>

        {/* ==================== PSYCHOLOGIST DIAGNOSTIC SUITE BANNER ==================== */}
        <section>
          <div className="rounded-3xl bg-gradient-to-br from-[#0b1021] via-[#131936] to-[#0a1d26] text-white border border-indigo-400/25 p-6 sm:p-8 shadow-2xl relative overflow-hidden">
            <div className="absolute -right-24 -top-24 w-72 h-72 rounded-full bg-indigo-500/25 blur-3xl pointer-events-none" />
            <div className="absolute -left-20 -bottom-24 w-64 h-64 rounded-full bg-emerald-500/20 blur-3xl pointer-events-none" />
            <div className="relative z-10 grid lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-8 space-y-3">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/25 border border-indigo-300/30 text-indigo-200 text-xs font-extrabold uppercase tracking-wider">
                  <Stethoscope className="w-3.5 h-3.5" />
                  Новое · Кабинет детского психолога
                </span>
                <h2 className="font-display font-black text-2xl sm:text-3xl leading-tight">
                  Комплексная психодиагностика и отчёты в Word, PDF, HTML и Excel
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
                  6 научно-адаптированных методик для 6–15 лет: <strong>эмоции и тревожность</strong>,{' '}
                  <strong>каналы памяти</strong> (слуховая · зрительная · образная · комбо),{' '}
                  <strong>темперамент</strong> (квадрант Айзенка + L-шкала),{' '}
                  <strong>профориентация и профессии</strong> (Климов · Холланд · Гарднер) и{' '}
                  <strong>мышление + тест Струпа</strong>. Карточки детей, кросс-анализ и готовые заключения!
                </p>
                <div className="flex flex-wrap gap-2 text-[11px] font-bold pt-1">
                  {['🎨 Эмоции', '🎧 Слух / Зрение / Образы', '🧭 Темперамент', '🎯 Профориентация', '⚡ Логика + Струп', '📄 Экспорт PDF/DOC/HTML/CSV'].map((t) => (
                    <span
                      key={t}
                      className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-white/90"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>
              <div className="lg:col-span-4 flex lg:justify-end">
                <button
                  type="button"
                  onClick={() => onNavigate('psychologist')}
                  className="btn-tactile w-full lg:w-auto h-13 px-7 rounded-2xl bg-white hover:bg-indigo-50 text-slate-950 font-display font-extrabold text-sm sm:text-base inline-flex items-center justify-center gap-2 shadow-xl cursor-pointer"
                >
                  Открыть кабинет
                  <ArrowRight className="w-5 h-5 text-indigo-600" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ==================== RECOMMENDED TEXTS + CUSTOM CTA ==================== */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Библиотека {ageGroup === 'all' ? '6–15 лет' : `${ageGroup} лет`}
              </span>
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl mt-0.5">
                Стихи, изложения и правила
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="btn-tactile px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-display font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <BookMarked className="w-4 h-4" />
              Добавить свой текст
            </button>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {recommendedTexts.map((t) => {
              const m = textMastery[t.id]?.score ?? 0;
              return (
                <div
                  key={t.id}
                  className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-5 flex flex-col justify-between gap-4 hover:shadow-md transition"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                      <span
                        className={`px-2.5 py-0.5 rounded-full ${
                          t.category === 'poem'
                            ? 'bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300'
                            : t.category === 'retelling'
                              ? 'bg-violet-50 dark:bg-violet-500/15 text-violet-600 dark:text-violet-300'
                              : 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {t.category === 'poem'
                          ? 'Стих'
                          : t.category === 'retelling'
                            ? 'Изложение'
                            : t.isCustom
                              ? 'Мой текст'
                              : 'Факты и правила'}
                      </span>
                      <span className="text-slate-400 font-mono-num">{t.ageGroup} лет</span>
                    </div>
                    <h3 className="font-display font-extrabold text-lg mt-2.5">
                      {t.title}
                    </h3>
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {t.author}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 line-clamp-2 italic">
                      «{t.content.replace(/\n+/g, ' / ').slice(0, 110)}…»
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2 text-[11px] font-bold text-slate-500">
                      <div className="flex-1 h-1.5 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-500"
                          style={{ width: `${m}%` }}
                        />
                      </div>
                      <span className="font-mono-num">{m}%</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onLaunchSmartFlow(t.id)}
                        className="flex-1 h-9 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-display font-bold text-xs hover:opacity-90 transition cursor-pointer"
                      >
                        Учить (4 шага)
                      </button>
                      <button
                        type="button"
                        onClick={() => onLaunchTextExercise('word-order', t.id)}
                        className="h-9 px-3 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 font-display font-bold text-xs hover:bg-blue-600 hover:text-white transition cursor-pointer"
                      >
                        Слова
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ==================== MNEMONIC TIP BANNER + RANK ==================== */}
        <section className="grid md:grid-cols-12 gap-4">
          <div className="md:col-span-7 rounded-3xl bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-500/12 dark:to-orange-500/8 border border-amber-200/80 dark:border-amber-500/25 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                <Lightbulb className="w-4 h-4" />
                Гид по мнемотехникам
              </span>
              <h3 className="font-display font-extrabold text-xl">
                Как выучить стих за 1 вечер и не забыть?
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                6 понятных секретов памяти: мультфильм в голове, метод первых букв, правило 1–24–7 и дворец памяти.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenMnemonics}
              className="btn-tactile shrink-0 h-11 px-5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-display font-bold text-sm cursor-pointer"
            >
              Открыть советы
            </button>
          </div>

          <div className="md:col-span-5 rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Твой ранг
                </div>
                <div className="font-display font-extrabold text-xl">
                  Ур. {rank.current.level} · {rank.current.title}
                </div>
              </div>
              <span className="font-mono-num font-extrabold text-blue-600 dark:text-blue-400 text-lg">
                {xp} XP
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-600 to-emerald-500 transition-all"
                style={{ width: `${rank.progress}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs font-bold text-slate-500">
              <span>
                {rank.next
                  ? `До «${rank.next.title}»: ${rank.next.minXp - xp} XP`
                  : 'Максимальный ранг достигнут!'}
              </span>
              <button
                type="button"
                onClick={() => onNavigate('progress')}
                className="text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Статистика →
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* ==================== SIGNATURE OBSIDIAN FOOTER ==================== */}
      <footer className="bg-[#050608] text-white border-t border-white/10 mt-8 pb-20 lg:pb-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <VaniaLogoCanvas withWordmark side={13} color="#FFFFFF" hoverSpin />
            <span className="hidden md:inline-block text-xs text-white/45 border-l border-white/15 pl-4">
              Интерактивный тренажёр памяти, стихов и изложений · 6–15 лет
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={onReplayIntro}
              className="px-3.5 py-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/12 text-xs font-display font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Повторить интро VANIA
            </button>
            <button
              type="button"
              onClick={onPreviewTransitionLoader}
              className="px-3.5 py-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/12 text-xs font-display font-semibold transition cursor-pointer"
            >
              Тест лоадера (3 ▲)
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
