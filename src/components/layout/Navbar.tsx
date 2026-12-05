import {
  BarChart3,
  BookMarked,
  Brain,
  Flame,
  Gamepad2,
  Home,
  Lightbulb,
  Moon,
  Play,
  Stethoscope,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AgeGroup, PageRoute } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { getRankForXp } from '../../data/achievements';
import { VaniaLogoCanvas } from '../loaders/VaniaLogoCanvas';

interface NavbarProps {
  route: PageRoute;
  onNavigate: (r: PageRoute) => void;
  onOpenMnemonics: () => void;
  onReplayIntro: () => void;
}

const NAV_ITEMS: Array<{ id: PageRoute; label: string; icon: typeof Home; highlight?: boolean }> = [
  { id: 'home', label: 'Главная', icon: Home },
  { id: 'texts', label: 'Тексты', icon: Brain },
  { id: 'memory', label: 'Мемори', icon: Gamepad2 },
  { id: 'psychologist', label: 'Психолог', icon: Stethoscope, highlight: true },
  { id: 'library', label: 'Мои тексты', icon: BookMarked },
  { id: 'progress', label: 'Прогресс', icon: BarChart3 },
];

const AGE_OPTIONS: Array<{ value: AgeGroup; label: string }> = [
  { value: 'all', label: 'Все' },
  { value: '6-8', label: '6–8' },
  { value: '9-11', label: '9–11' },
  { value: '12-15', label: '12–15' },
];

export function Navbar({
  route,
  onNavigate,
  onOpenMnemonics,
  onReplayIntro,
}: NavbarProps) {
  const {
    ageGroup,
    setAgeGroup,
    theme,
    toggleTheme,
    soundEnabled,
    toggleSound,
    xp,
    streakDays,
  } = useAppStore();
  const rank = getRankForXp(xp);

  return (
    <nav className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--surface-card)]/88 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
        {/* Brand Badge — signature pure black VANIA Canvas logo mark */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="group flex items-center gap-2 rounded-2xl bg-[#050608] text-white pl-2.5 pr-3.5 py-1.5 border border-white/10 shadow-sm hover:shadow-md transition-all cursor-pointer shrink-0"
          title="VANIA — на главную"
        >
          <VaniaLogoCanvas withWordmark side={11} color="#FFFFFF" hoverSpin />
        </button>

        {/* Primary Desktop Links */}
        <div className="hidden lg:flex items-center gap-0.5 xl:gap-1 p-1 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] shrink-0">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`whitespace-nowrap px-2.5 xl:px-3 py-1.5 rounded-xl text-xs xl:text-sm font-display font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                  active
                    ? item.highlight
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-[var(--surface-card)] text-slate-900 dark:text-white shadow-sm'
                    : item.highlight
                      ? 'bg-indigo-50/90 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-400/30 hover:bg-indigo-100 dark:hover:bg-indigo-500/25'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Right Utility Cluster */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Age switcher */}
          <div
            className="hidden md:flex items-center p-0.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-xs font-bold"
            title="Возрастная группа (лет)"
          >
            {AGE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setAgeGroup(opt.value)}
                className={`px-2 py-1 rounded-lg transition cursor-pointer ${
                  ageGroup === opt.value
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Streak & XP compact pill */}
          <button
            type="button"
            onClick={() => onNavigate('progress')}
            className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] hover:border-blue-400/60 transition cursor-pointer"
            title={`Уровень ${rank.current.level}: ${rank.current.title}`}
          >
            <span className="flex items-center gap-1 text-xs font-extrabold font-mono-num text-amber-600 dark:text-amber-400">
              <Flame className="w-3.5 h-3.5 fill-current" />
              {streakDays}
            </span>
            <span className="w-px h-3.5 bg-[var(--border-subtle)]" />
            <span className="text-xs font-extrabold font-mono-num text-blue-600 dark:text-blue-400">
              {xp} XP
            </span>
          </button>

          {/* Mnemonics Tips */}
          <button
            type="button"
            onClick={onOpenMnemonics}
            className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200/80 dark:border-amber-500/30 text-amber-600 dark:text-amber-300 flex items-center justify-center hover:scale-105 transition cursor-pointer"
            title="Секреты запоминания (Мнемотехники)"
            aria-label="Секреты запоминания"
          >
            <Lightbulb className="w-4 h-4" />
          </button>

          {/* Replay Intro Canvas Animation */}
          <button
            type="button"
            onClick={onReplayIntro}
            className="hidden sm:flex w-9 h-9 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-slate-600 dark:text-slate-300 items-center justify-center hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
            title="Посмотреть интро-анимацию VANIA"
            aria-label="Повторить интро-анимацию"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
          </button>

          {/* Sound Toggle */}
          <button
            type="button"
            onClick={toggleSound}
            className="w-9 h-9 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-slate-600 dark:text-slate-300 flex items-center justify-center hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
            title={soundEnabled ? 'Выключить звуки' : 'Включить звуки'}
            aria-label="Переключить звук"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            className="w-9 h-9 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-slate-600 dark:text-slate-300 flex items-center justify-center hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
            title={theme === 'light' ? 'Тёмная тема' : 'Светлая тема'}
            aria-label="Переключить тему"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </nav>
  );
}
