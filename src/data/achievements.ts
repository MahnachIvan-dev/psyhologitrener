import type { AchievementDef, RankDef } from '../types';

export const RANKS: RankDef[] = [
  { level: 1, minXp: 0, title: 'Новичок', color: '#64748b' },
  { level: 2, minXp: 150, title: 'Искатель', color: '#2563eb' },
  { level: 3, minXp: 400, title: 'Следопыт', color: '#059669' },
  { level: 4, minXp: 800, title: 'Знаток слов', color: '#d97706' },
  { level: 5, minXp: 1400, title: 'Архитектор памяти', color: '#4f46e5' },
  { level: 6, minXp: 2300, title: 'Мастер мнемоники', color: '#e11d48' },
  { level: 7, minXp: 3600, title: 'Гроссмейстер VANIA', color: '#0f172a' },
];

export function getRankForXp(xp: number): {
  current: RankDef;
  next: RankDef | null;
  progress: number;
} {
  let current = RANKS[0];
  let next: RankDef | null = RANKS[1] ?? null;

  for (let i = 0; i < RANKS.length; i++) {
    if (xp >= RANKS[i].minXp) {
      current = RANKS[i];
      next = RANKS[i + 1] ?? null;
    }
  }

  if (!next) {
    return { current, next: null, progress: 100 };
  }
  const span = next.minXp - current.minXp;
  const gained = xp - current.minXp;
  return {
    current,
    next,
    progress: Math.min(100, Math.max(0, Math.round((gained / span) * 100))),
  };
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first-step',
    title: 'Первый старт',
    description: 'Заверши своё первое упражнение в VANIA',
    icon: '🚀',
    accent: 'blue',
    xpBonus: 30,
  },
  {
    id: 'perfect-100',
    title: 'Идеальная точность',
    description: 'Пройди любое упражнение со 100% результатом',
    icon: '🎯',
    accent: 'emerald',
    xpBonus: 50,
  },
  {
    id: 'word-builder',
    title: 'Мастер порядка',
    description: 'Пройди «Конструктор слов» с 3 звёздами',
    icon: '🧩',
    accent: 'blue',
    xpBonus: 40,
  },
  {
    id: 'detective',
    title: 'Зоркий детектив',
    description: 'Найди все подмены в «Детективе подмен»',
    icon: '🕵️',
    accent: 'amber',
    xpBonus: 45,
  },
  {
    id: 'memory-champ',
    title: 'Король карточек',
    description: 'Собери доску в «Мемори-пары 3D»',
    icon: '🃏',
    accent: 'rose',
    xpBonus: 40,
  },
  {
    id: 'battleship-admiral',
    title: 'Адмирал радара',
    description: 'Выиграй партию в «Морской бой: память» на 75%+',
    icon: '🚢',
    accent: 'cyan',
    xpBonus: 60,
  },
  {
    id: 'schulte-flash',
    title: 'Взгляд орла (Шульте)',
    description: 'Заверши любую таблицу Шульте PRO',
    icon: '⚡',
    accent: 'amber',
    xpBonus: 50,
  },
  {
    id: 'hawk-eye',
    title: 'Острый глаз',
    description: 'Пройди «Найди лишнее слово» с точностью 80%+',
    icon: '👀',
    accent: 'teal',
    xpBonus: 50,
  },
  {
    id: 'memory-tested',
    title: 'Диагностика пройдена',
    description: 'Узнай свой индекс в «Тесте объёма памяти»',
    icon: '🧪',
    accent: 'indigo',
    xpBonus: 70,
  },
  {
    id: 'matrix-5',
    title: 'Пространственный ум',
    description: 'Доберись до 5+ уровня в «Матрице памяти»',
    icon: '🟦',
    accent: 'indigo',
    xpBonus: 60,
  },
  {
    id: 'custom-author',
    title: 'Своя библиотека',
    description: 'Добавь собственный стих или текст в «Мои тексты»',
    icon: '✍️',
    accent: 'violet',
    xpBonus: 50,
  },
  {
    id: 'reteller',
    title: 'Мастер изложений',
    description: 'Выполни пересказ в «Плане изложения» на 75%+',
    icon: '🗺️',
    accent: 'violet',
    xpBonus: 55,
  },
  {
    id: 'smart-graduate',
    title: 'Умный штурм',
    description: 'Заверши полный 4-шаговый цикл «Умное заучивание»',
    icon: '🎓',
    accent: 'teal',
    xpBonus: 80,
  },
  {
    id: 'daily-hero',
    title: 'Тренировка дня',
    description: 'Выполни ежедневную тренировку из 3 упражнений',
    icon: '🔥',
    accent: 'amber',
    xpBonus: 100,
  },
  {
    id: 'explorer-5',
    title: 'Исследователь',
    description: 'Попробуй 5 разных тренажёров',
    icon: '🧭',
    accent: 'cyan',
    xpBonus: 75,
  },
  {
    id: 'sessions-10',
    title: 'Железная привычка',
    description: 'Заверши 10 тренировок суммарно',
    icon: '🏆',
    accent: 'emerald',
    xpBonus: 120,
  },
];
