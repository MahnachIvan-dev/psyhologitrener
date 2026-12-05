export type AgeGroup = '6-8' | '9-11' | '12-15' | 'all';

export type ExactAgeGroup = Exclude<AgeGroup, 'all'>;

export type TextCategory = 'poem' | 'retelling' | 'facts' | 'custom';

export type SkillPillar =
  | 'structure'   // Порядок слов и структура
  | 'recall'      // Активное припоминание
  | 'meaning'     // Смысл и изложение
  | 'rhythm'      // Стихи и ритм
  | 'visual';     // Визуальная, пространственная и скоростная память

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
  | 'battleship-memory'
  | 'schulte-table'
  | 'odd-word-out'
  | 'pattern-matrix'
  | 'simon-chain'
  | 'sequence-span'
  | 'memory-test';

export type DiagnosticTestId =
  | 'diag-emotion'
  | 'diag-modality'
  | 'diag-temperament'
  | 'diag-career'
  | 'diag-thinking';

export type ExerciseId = TextExerciseId | MemoryGameId | DiagnosticTestId | 'smart-flow';

export type PageRoute =
  | 'home'
  | 'texts'
  | 'memory'
  | 'psychologist'
  | 'library'
  | 'progress';

export interface TextItem {
  id: string;
  title: string;
  author: string;
  category: TextCategory;
  ageGroup: ExactAgeGroup;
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
  /** Best starting age group for age-grouped layout */
  primaryAge: ExactAgeGroup;
  /** Specific adaptive setting hint per age band */
  ageConfig: Record<ExactAgeGroup, string>;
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
  scoreDetail?: string;
  timestamp: number;
}

export interface CapacityTestRecord {
  id: string;
  timestamp: number;
  ageGroup: ExactAgeGroup;
  visualSpan: number;   // Max grid cells recalled cleanly
  wordSpan: number;     // Max words recalled out of column list
  wordTotal: number;    // 8 / 10 / 12 depending on age
  digitSpan: number;    // Max consecutive digits recalled
  millerIndex: number;  // Weighted average working-memory units (e.g. 6.2)
  totalScore: number;   // 0..100 normalized to age norm
  levelLabel: string;   // e.g. "Выше нормы", "Уверенная норма", "Базовый старт"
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
