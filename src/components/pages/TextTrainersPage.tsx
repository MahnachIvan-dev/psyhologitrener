import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  GraduationCap,
  SlidersHorizontal,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type { AgeGroup, ExactAgeGroup, ExerciseMeta, TextExerciseId, TextItem } from '../../types';
import { ACCENT_STYLES, AGE_GROUP_META, TEXT_EXERCISES } from '../../data/exercises';
import { useAppStore } from '../../store/useAppStore';
import { getTextStats } from '../../utils/textAnalysis';
import { isSpeechSupported, speakText, stopSpeaking } from '../../utils/speech';
import { sound } from '../../utils/sound';
import { ExerciseIcon } from '../common/ExerciseIcon';

interface TextTrainersPageProps {
  selectedText: TextItem;
  onOpenTextPicker: () => void;
  onLaunchExercise: (exId: TextExerciseId) => void;
  onLaunchSmartFlow: () => void;
}

const AGE_ORDER: ExactAgeGroup[] = ['6-8', '9-11', '12-15'];

export function TextTrainersPage({
  selectedText,
  onOpenTextPicker,
  onLaunchExercise,
  onLaunchSmartFlow,
}: TextTrainersPageProps) {
  const { ageGroup, setAgeGroup } = useAppStore();
  const mastery = useAppStore((s) => s.textMastery[selectedText.id]);
  const stats = getTextStats(selectedText.content);
  const completedSet = new Set(mastery?.completedExercises ?? []);

  const renderCard = (ex: ExerciseMeta, i: number, ageContext?: ExactAgeGroup) => {
    const st = ACCENT_STYLES[ex.accent];
    const isDoneForText = completedSet.has(ex.id as TextExerciseId);
    const activeCfg = ageContext ? ex.ageConfig[ageContext] : ex.ageConfig[ex.primaryAge];

    return (
      <motion.div
        key={ex.id}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: i * 0.035 }}
        className="group rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] hover:border-blue-400/80 p-5 shadow-xs hover:shadow-xl transition-all flex flex-col justify-between gap-4"
      >
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div
              className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${st.gradient} text-white flex items-center justify-center shadow-md ${st.shadow} group-hover:scale-105 transition-transform`}
            >
              <ExerciseIcon name={ex.iconName} className="w-6 h-6" />
            </div>
            <div className="flex flex-col items-end gap-1">
              {ex.badge && (
                <span
                  className={`text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${st.softBg} ${st.text}`}
                >
                  {ex.badge}
                </span>
              )}
              <span className="text-[10px] font-mono-num font-bold text-slate-400">
                {ex.ageRecommended}
              </span>
              {isDoneForText && (
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">
                  ✓ Пройдено
                </span>
              )}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              {ex.skillLabel}
            </div>
            <h3 className="font-display font-extrabold text-lg mt-0.5">{ex.title}</h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
              {ex.description}
            </p>
          </div>

          <div className="rounded-xl bg-[var(--surface-subtle)] px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
            <SlidersHorizontal className="w-3 h-3 text-blue-500 shrink-0" />
            <span>{activeCfg}</span>
          </div>
        </div>

        <div className="space-y-3 pt-3 border-t border-[var(--border-subtle)]/80">
          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug flex items-start gap-1.5">
            <Sparkles className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-500" />
            <span>{ex.tip}</span>
          </p>
          <button
            type="button"
            onClick={() => onLaunchExercise(ex.id as TextExerciseId)}
            className={`btn-tactile w-full h-10 rounded-xl bg-gradient-to-r ${st.gradient} text-white font-display font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer`}
          >
            Начать (~{ex.avgMinutes} мин)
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
        <div className="space-y-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-400">
            8 научных методик запоминания
          </span>
          <h1 className="font-display font-black text-3xl sm:text-4xl">
            Тренажёры текстов, стихов и изложений
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-2xl">
            Выбери любой текст ниже — все 8 упражнений автоматически подстроятся под него и
            под выбранный возраст (включая запоминание порядка слов в столбик!).
          </p>
        </div>

        {/* Active Selected Text Card + Smart 4-Step Flow CTA */}
        <div className="rounded-3xl bg-[#0a0d14] text-white border border-white/10 p-6 sm:p-7 shadow-xl grid lg:grid-cols-12 gap-6 items-center relative overflow-hidden">
          <div className="absolute -right-16 -top-16 w-60 h-60 rounded-full bg-blue-600/25 blur-3xl pointer-events-none" />
          <div className="lg:col-span-7 relative z-10 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="px-2.5 py-0.5 rounded-full bg-blue-500/25 text-blue-200 border border-blue-400/30">
                Активный текст
              </span>
              <span className="text-white/60">
                {stats.words} слов · ~{stats.readMinutes} мин · {selectedText.ageGroup} лет
              </span>
              <span className="text-emerald-400 font-mono-num">
                Усвоено: {mastery?.score ?? 0}%
              </span>
            </div>
            <h2 className="font-display font-extrabold text-2xl sm:text-3xl">
              {selectedText.title}
            </h2>
            <p className="text-sm text-white/65">{selectedText.author}</p>
            <p className="text-sm text-white/80 italic line-clamp-2 max-w-xl">
              «{selectedText.content.replace(/\n+/g, ' / ').slice(0, 150)}…»
            </p>
          </div>

          <div className="lg:col-span-5 relative z-10 flex flex-wrap lg:justify-end gap-2.5">
            <button
              type="button"
              onClick={onLaunchSmartFlow}
              className="btn-tactile btn-tactile-primary h-12 px-6 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-display font-bold text-sm flex items-center gap-2 cursor-pointer"
            >
              <GraduationCap className="w-5 h-5" />
              Умное заучивание (4 шага)
            </button>
            <button
              type="button"
              onClick={onOpenTextPicker}
              className="h-12 px-5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 font-display font-bold text-sm flex items-center gap-2 transition cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              Сменить текст
            </button>
            {isSpeechSupported() && (
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  speakText(selectedText.content);
                }}
                className="w-12 h-12 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center transition cursor-pointer"
                title="Послушать вслух"
                aria-label="Озвучить текст"
              >
                <Volume2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Explicit Age Sorting Bar */}
        <div className="rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            Сортировка по возрасту:
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', '📚 Все (по группам)'],
                ['6-8', '🌱 6–8 лет'],
                ['9-11', '🧭 9–11 лет'],
                ['12-15', '🚀 12–15 лет'],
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

        {/* Grouped or sorted exercises */}
        {ageGroup === 'all' ? (
          <div className="space-y-9">
            {AGE_ORDER.map((band) => {
              const meta = AGE_GROUP_META[band];
              const list = TEXT_EXERCISES.filter((e) => e.primaryAge === band);
              if (list.length === 0) return null;
              return (
                <section key={band} className="space-y-4">
                  <div
                    className={`rounded-2xl border px-4 py-3 ${meta.softBg} ${meta.border}`}
                  >
                    <h2 className={`font-display font-black text-lg ${meta.color}`}>
                      {meta.emoji} {meta.title}{' '}
                      <span className="text-xs font-bold opacity-75">({meta.grade})</span>
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{meta.subtitle}</p>
                  </div>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                    {list.map((ex, i) => renderCard(ex, i, band))}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {[...TEXT_EXERCISES]
              .sort((a, b) => (a.primaryAge === ageGroup ? 0 : 1) - (b.primaryAge === ageGroup ? 0 : 1))
              .map((ex, i) => renderCard(ex, i, ageGroup))}
          </div>
        )}
      </div>
    </div>
  );
}
