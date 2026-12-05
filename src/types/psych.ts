import type { ExactAgeGroup } from './index';

export interface ChildProfile {
  id: string;
  name: string;
  ageYears: number;
  ageGroup: ExactAgeGroup;
  grade: string;
  gender: 'unspecified' | 'boy' | 'girl';
  referralReason: string;
  psychologistNotes: string;
  createdAt: number;
}

export type RiskLevel = 'resource' | 'attention' | 'support';

export interface EmotionTestRecord {
  id: string;
  childId: string;
  timestamp: number;
  ageGroup: ExactAgeGroup;
  /** Ordered 8 color ids from most liked (index 0) to most disliked (index 7) */
  colorOrder: string[];
  /** Color projection sub-score 0..100 */
  colorMoodScore: number;
  colorSummary: string;
  /** 0..100 normalized scales */
  scales: {
    mood: number;         // Эмоциональный фон / жизнерадостность (выше = лучше)
    calmness: number;     // Спокойствие (100 - тревожность; выше = ниже тревожность)
    anxiety: number;      // Тревожность (выше = тревожнее)
    regulation: number;   // Эмоциональная саморегуляция (выше = лучше)
    energy: number;       // Энергетический ресурс (выше = меньше усталости)
  };
  /** Dembo-Rubinstein self-esteem ladder (0..100 each) */
  selfEsteem: {
    intellect: number;
    confidence: number;
    friendship: number;
    happiness: number;
    average: number;
    profileLabel: 'заниженная' | 'адекватная' | 'высокая' | 'завышенная';
  };
  balanceIndex: number;   // 0..100 composite score
  riskLevel: RiskLevel;
  levelLabel: string;
  durationSec: number;
}

export type MemoryChannel =
  | 'auditory'
  | 'visual'
  | 'figurative'
  | 'balanced';

export interface ModalityMemoryRecord {
  id: string;
  childId: string;
  timestamp: number;
  ageGroup: ExactAgeGroup;
  /** Subtest 1: Auditory (spoken words) */
  auditoryPct: number;
  auditoryHits: number;
  auditoryTotal: number;
  auditoryFalseAlarms: number;
  auditoryReplays: number;
  auditoryFallbackVisual: boolean;
  /** Subtest 2: Visual symbolic (abstract Canvas geometric figures) */
  visualPct: number;
  visualHits: number;
  visualTotal: number;
  visualFalseAlarms: number;
  /** Subtest 3: Figurative / Eidetic (rich Canvas illustrations + order) */
  figurativePct: number;
  figurativeHits: number;
  figurativeTotal: number;
  figurativeOrderHits: number;
  /** Subtest 4: Combined Dual-Coding (image + spoken word association) */
  combinedPct: number;
  combinedHits: number;
  combinedTotal: number;
  /** Percentage point gain of combined over max(auditory, visual) */
  doubleCodingGain: number;
  dominantChannel: MemoryChannel;
  dominantLabel: string;
  overallIndex: number;
  totalFalseAlarms: number;
  durationSec: number;
}

export type TemperamentType =
  | 'sanguine'
  | 'choleric'
  | 'phlegmatic'
  | 'melancholic';

export interface TemperamentTestRecord {
  id: string;
  childId: string;
  timestamp: number;
  ageGroup: ExactAgeGroup;
  extraversion: number;   // 0..100 (50 = ambivert)
  neuroticism: number;    // 0..100 (emotional sensitivity / reactivity)
  stability: number;      // 100 - neuroticism
  lieScale: number;       // 0..100 social desirability (L-scale)
  lieWarning: boolean;
  shares: Record<TemperamentType, number>; // sums to 100
  primary: TemperamentType;
  secondary: TemperamentType;
  label: string;          // e.g. "Сангвиник с чертами флегматика"
  nervousSystem: {
    strength: 'высокая' | 'средняя' | 'пониженная (чувствительная)';
    balance: 'уравновешенный' | 'преобладает возбуждение' | 'преобладает торможение';
    mobility: 'высокая (быстрая)' | 'средняя (гибкая)' | 'инертная (размеренная)';
  };
  avgAnswerMs: number;
  durationSec: number;
}

export type KlimovSphere = 'people' | 'tech' | 'sign' | 'art' | 'nature';
export type HollandCode = 'R' | 'I' | 'A' | 'S' | 'E' | 'C';
export type GardnerType =
  | 'linguistic'
  | 'logical'
  | 'spatial'
  | 'musical'
  | 'bodily'
  | 'interpersonal'
  | 'intrapersonal'
  | 'naturalist';

export interface ProfessionMatch {
  id: string;
  title: string;
  emoji: string;
  sphere: KlimovSphere;
  holland: string;
  matchPct: number;
  shortDesc: string;
  schoolSubjects: string[];
  clubsByAge: Record<ExactAgeGroup, string>;
  reasonTags: string[];
}

export interface CareerTestRecord {
  id: string;
  childId: string;
  timestamp: number;
  ageGroup: ExactAgeGroup;
  klimov: Record<KlimovSphere, number>;     // 0..100
  holland: Record<HollandCode, number>;     // 0..100
  gardner: Record<GardnerType, number>;     // 0..100
  topSphere: KlimovSphere;
  secondSphere: KlimovSphere;
  hollandCode: string;                      // 3-letter e.g. "IAS"
  topProfessions: ProfessionMatch[];
  durationSec: number;
}

export interface ThinkingTestRecord {
  id: string;
  childId: string;
  timestamp: number;
  ageGroup: ExactAgeGroup;
  verbalLogicPct: number;
  verbalCorrect: number;
  verbalTotal: number;
  visualMatrixPct: number;
  visualCorrect: number;
  visualTotal: number;
  stroopAccuracyPct: number;
  stroopCongruentMs: number;
  stroopIncongruentMs: number;
  stroopInterferenceMs: number;
  stroopErrors: number;
  impulsivityFlag: 'низкая' | 'умеренная' | 'повышенная';
  cognitiveIndex: number; // 0..100
  levelLabel: string;
  durationSec: number;
}

export type SingleReportPayload =
  | { kind: 'emotion'; record: EmotionTestRecord }
  | { kind: 'modality'; record: ModalityMemoryRecord }
  | { kind: 'temperament'; record: TemperamentTestRecord }
  | { kind: 'career'; record: CareerTestRecord }
  | { kind: 'thinking'; record: ThinkingTestRecord };

export interface SpecialistMeta {
  psychologistName: string;
  organization: string;
}
