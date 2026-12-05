export type AgeGroup = '6-8' | '9-11' | '12-15' | 'all';

export type TextCategory = 'poem' | 'retelling' | 'facts' | 'custom';

export type SkillPillar =
  | 'structure'   // Порядок слов и структура
  | 'recall'      // Активное припоминание
  | 'meaning'     // Смысл и изложение
  | 'rhythm'      // Стихи и ритм
  | 'visual';     // Визуальная и рабочая память

export type TextExerciseId =
  | 'word-order'
  | 'vanishing-text'
  | 'first-letters'
  | 'swap-detective'
  | 'sequence-puzzle'
  | 'flash-phrase'
  | 'retelling-plan'
  | 'rhyme-rhythm';

export type MemoryGameId =
  | 'memory-pairs'
  | 'pattern-matrix'
  | 'simon-chain'
  | 'sequence-span';

export type ExerciseId = TextExerciseId | MemoryGameId | 'smart-flow';

export type PageRoute =
  | 'home'
  | 'texts'
  | 'memory'
  | 'library'
  | 'progress';

export interface TextItem {
  id: string;
  title: string;
  author: string;
  category: TextCategory;
  ageGroup: Exclude<AgeGroup, 'all'>;
  difficulty: 1 | 2 | 3;
  content: string;
  description: string;
  tags: string[];
  /** Optional curated anchor keywords for retelling plan */
  anchors?: string[];
  /** Optional rhyme scheme label for poems, e.g. A-B-A-B */
  rhymeScheme?: string;
  /** Optional curated plausible word swaps for Detective mode: [originalLower, replacement] */
  customSwaps?: Array<[string, string]>;
  isCustom?: boolean;
  createdAt?: number;
}

export interface ExerciseMeta {
  id: TextExerciseId | MemoryGameId;
  kind: 'text' | 'memory';
  title: string;
  shortTitle: string;
  subtitle: string;
  description: string;
  skill: SkillPillar;
  skillLabel: string;
  accent: 'blue' | 'emerald' | 'amber' | 'indigo' | 'rose' | 'cyan' | 'violet' | 'teal';
  badge?: string;
  avgMinutes: number;
  iconName: string;
  bestFor: string[];
  ageRecommended: string;
  tip: string;
}

export interface SessionResult {
  id: string;
  exerciseId: ExerciseId;
  exerciseTitle: string;
  skill: SkillPillar;
  textId?: string;
  textTitle?: string;
  accuracy: number;     // 0..100
  xpEarned: number;
  stars: 1 | 2 | 3;
  durationSec: number;
  bestStreak: number;
  scoreDetail?: string; // e.g., "Уровень 7", "14 ходов", "210 сл/мин"
  timestamp: number;
}

export interface TextMastery {
  textId: string;
  score: number;        // 0..100
  completedExercises: TextExerciseId[];
  sessionsCount: number;
  lastPracticedAt: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: string;
  accent: string;
  xpBonus: number;
}

export interface RankDef {
  level: number;
  minXp: number;
  title: string;
  color: string;
}

export interface ActiveSession {
  exerciseId: ExerciseId;
  textId?: string;
  isDaily?: boolean;
  dailyStepIndex?: number;
}
