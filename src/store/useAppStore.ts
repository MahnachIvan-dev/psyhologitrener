import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  AchievementDef,
  AgeGroup,
  CapacityTestRecord,
  SessionResult,
  TextExerciseId,
  TextItem,
  TextMastery,
} from '../types';
import { ACHIEVEMENTS } from '../data/achievements';
import { sound } from '../utils/sound';

function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function yesterdayIso(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export interface BestRecords {
  patternMatrixLevel: number;
  simonChain: number;
  digitSpan: number;
  wordSpan: number;
  bestMemoryPairsSec: number | null;
  bestFlashWpm: number;
  battleshipBestScore: number;
  schulteBest3: number | null;
  schulteBest4: number | null;
  schulteBest5: number | null;
  schulteBest6: number | null;
  oddWordBestAvgMs: number | null;
}

interface AppState {
  ageGroup: AgeGroup;
  theme: 'light' | 'dark';
  soundEnabled: boolean;
  xp: number;
  streakDays: number;
  lastActiveDate: string | null;
  activeDates: string[];
  dailyCompletedDate: string | null;
  sessions: SessionResult[];
  capacityTests: CapacityTestRecord[];
  textMastery: Record<string, TextMastery>;
  customTexts: TextItem[];
  unlockedAchievements: string[];
  pendingToastQueue: AchievementDef[];
  bestRecords: BestRecords;
  selectedTextId: string;

  setAgeGroup: (age: AgeGroup) => void;
  setTheme: (theme: 'light' | 'dark') => void;
  toggleTheme: () => void;
  toggleSound: () => void;
  setSelectedTextId: (id: string) => void;

  recordSession: (
    result: Omit<SessionResult, 'id' | 'timestamp'>
  ) => { session: SessionResult; newlyUnlocked: AchievementDef[] };
  recordCapacityTest: (
    rec: Omit<CapacityTestRecord, 'id' | 'timestamp'>
  ) => CapacityTestRecord;
  completeDailyWorkout: () => { bonusXp: number; newlyUnlocked: AchievementDef[] };
  updateBestRecord: (patch: Partial<BestRecords>) => void;

  addCustomText: (item: Omit<TextItem, 'id' | 'isCustom' | 'createdAt'>) => TextItem;
  updateCustomText: (id: string, patch: Partial<TextItem>) => void;
  deleteCustomText: (id: string) => void;

  dismissToast: () => void;
  resetProgress: () => void;
}

const DEFAULT_RECORDS: BestRecords = {
  patternMatrixLevel: 0,
  simonChain: 0,
  digitSpan: 0,
  wordSpan: 0,
  bestMemoryPairsSec: null,
  bestFlashWpm: 0,
  battleshipBestScore: 0,
  schulteBest3: null,
  schulteBest4: null,
  schulteBest5: null,
  schulteBest6: null,
  oddWordBestAvgMs: null,
};

function minNullable(cur: number | null | undefined, incoming: number | null | undefined): number | null {
  if (incoming === undefined || incoming === null) return cur ?? null;
  if (cur === undefined || cur === null) return incoming;
  return Math.min(cur, incoming);
}

const TEXT_EX_IDS = new Set<string>([
  'word-order',
  'vanishing-text',
  'first-letters',
  'swap-detective',
  'sequence-puzzle',
  'flash-phrase',
  'retelling-plan',
  'rhyme-rhythm',
]);

function evaluateNewAchievements(state: {
  sessions: SessionResult[];
  capacityTests: CapacityTestRecord[];
  customTexts: TextItem[];
  bestRecords: BestRecords;
  dailyCompletedDate: string | null;
  unlockedAchievements: string[];
}): AchievementDef[] {
  const unlocked = new Set(state.unlockedAchievements);
  const newly: AchievementDef[] = [];

  const grant = (id: string) => {
    if (unlocked.has(id)) return;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (def) {
      unlocked.add(id);
      newly.push(def);
    }
  };

  if (state.sessions.length >= 1) grant('first-step');
  if (state.sessions.some((s) => s.accuracy === 100)) grant('perfect-100');
  if (state.sessions.some((s) => s.exerciseId === 'word-order' && s.stars === 3)) {
    grant('word-builder');
  }
  if (state.sessions.some((s) => s.exerciseId === 'swap-detective' && s.accuracy >= 90)) {
    grant('detective');
  }
  if (state.sessions.some((s) => s.exerciseId === 'memory-pairs')) {
    grant('memory-champ');
  }
  if (state.sessions.some((s) => s.exerciseId === 'battleship-memory' && s.accuracy >= 75)) {
    grant('battleship-admiral');
  }
  if (state.sessions.some((s) => s.exerciseId === 'schulte-table')) {
    grant('schulte-flash');
  }
  if (state.sessions.some((s) => s.exerciseId === 'odd-word-out' && s.accuracy >= 80)) {
    grant('hawk-eye');
  }
  if (state.capacityTests.length >= 1 || state.sessions.some((s) => s.exerciseId === 'memory-test')) {
    grant('memory-tested');
  }
  if (state.bestRecords.patternMatrixLevel >= 5) {
    grant('matrix-5');
  }
  if (state.customTexts.length >= 1) {
    grant('custom-author');
  }
  if (state.sessions.some((s) => s.exerciseId === 'retelling-plan' && s.accuracy >= 75)) {
    grant('reteller');
  }
  if (state.sessions.some((s) => s.exerciseId === 'smart-flow')) {
    grant('smart-graduate');
  }
  if (state.dailyCompletedDate !== null) {
    grant('daily-hero');
  }
  const uniqueExercises = new Set(state.sessions.map((s) => s.exerciseId));
  if (uniqueExercises.size >= 5) grant('explorer-5');
  if (state.sessions.length >= 10) grant('sessions-10');

  return newly;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      ageGroup: 'all',
      theme: 'light',
      soundEnabled: true,
      xp: 0,
      streakDays: 0,
      lastActiveDate: null,
      activeDates: [],
      dailyCompletedDate: null,
      sessions: [],
      capacityTests: [],
      textMastery: {},
      customTexts: [],
      unlockedAchievements: [],
      pendingToastQueue: [],
      bestRecords: { ...DEFAULT_RECORDS },
      selectedTextId: 'poem-pushkin-lukomorye',

      setAgeGroup: (ageGroup) => set({ ageGroup }),

      setTheme: (theme) => set({ theme }),

      toggleTheme: () =>
        set((s) => ({ theme: s.theme === 'light' ? 'dark' : 'light' })),

      toggleSound: () =>
        set((s) => {
          const next = !s.soundEnabled;
          sound.setEnabled(next);
          if (next) sound.tap();
          return { soundEnabled: next };
        }),

      setSelectedTextId: (selectedTextId) => set({ selectedTextId }),

      recordSession: (input) => {
        const state = get();
        const today = todayIso();
        const yesterday = yesterdayIso();

        const session: SessionResult = {
          ...input,
          id: `ses_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          timestamp: Date.now(),
        };

        const nextSessions = [session, ...state.sessions].slice(0, 150);

        let nextStreak = state.streakDays;
        if (state.lastActiveDate === today) {
          nextStreak = Math.max(1, state.streakDays);
        } else if (state.lastActiveDate === yesterday) {
          nextStreak = state.streakDays + 1;
        } else {
          nextStreak = 1;
        }

        const nextDates = state.activeDates.includes(today)
          ? state.activeDates
          : [...state.activeDates, today].slice(-30);

        const nextMastery = { ...state.textMastery };
        if (input.textId) {
          const prev = nextMastery[input.textId] ?? {
            textId: input.textId,
            score: 0,
            completedExercises: [],
            sessionsCount: 0,
            lastPracticedAt: Date.now(),
          };

          const completedSet = new Set<TextExerciseId>(prev.completedExercises);
          if (TEXT_EX_IDS.has(input.exerciseId)) {
            completedSet.add(input.exerciseId as TextExerciseId);
          } else if (input.exerciseId === 'smart-flow') {
            completedSet.add('word-order');
            completedSet.add('vanishing-text');
            completedSet.add('first-letters');
          }

          const varietyBoost = Math.min(40, completedSet.size * 12);
          const accuracyGain = Math.round(input.accuracy * 0.6);
          const smartBonus = input.exerciseId === 'smart-flow' ? 25 : 0;
          const computed = Math.min(
            100,
            Math.max(prev.score, Math.min(100, varietyBoost + accuracyGain + smartBonus))
          );
          const nudged =
            prev.score > 0 && input.accuracy >= 70
              ? Math.min(100, Math.max(computed, prev.score + Math.round(input.accuracy / 12)))
              : computed;

          nextMastery[input.textId] = {
            textId: input.textId,
            score: nudged,
            completedExercises: Array.from(completedSet),
            sessionsCount: prev.sessionsCount + 1,
            lastPracticedAt: Date.now(),
          };
        }

        const newlyUnlocked = evaluateNewAchievements({
          sessions: nextSessions,
          capacityTests: state.capacityTests,
          customTexts: state.customTexts,
          bestRecords: state.bestRecords,
          dailyCompletedDate: state.dailyCompletedDate,
          unlockedAchievements: state.unlockedAchievements,
        });

        const bonusXp = newlyUnlocked.reduce((acc, a) => acc + a.xpBonus, 0);

        set({
          xp: state.xp + input.xpEarned + bonusXp,
          streakDays: nextStreak,
          lastActiveDate: today,
          activeDates: nextDates,
          sessions: nextSessions,
          textMastery: nextMastery,
          unlockedAchievements: [
            ...state.unlockedAchievements,
            ...newlyUnlocked.map((a) => a.id),
          ],
          pendingToastQueue: [...state.pendingToastQueue, ...newlyUnlocked],
        });

        if (newlyUnlocked.length > 0) {
          setTimeout(() => sound.badge(), 450);
        }

        return { session, newlyUnlocked };
      },

      recordCapacityTest: (rec) => {
        const state = get();
        const entry: CapacityTestRecord = {
          ...rec,
          id: `cap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          timestamp: Date.now(),
        };
        const nextTests = [entry, ...(state.capacityTests ?? [])].slice(0, 30);

        const newlyUnlocked = evaluateNewAchievements({
          sessions: state.sessions,
          capacityTests: nextTests,
          customTexts: state.customTexts,
          bestRecords: state.bestRecords,
          dailyCompletedDate: state.dailyCompletedDate,
          unlockedAchievements: state.unlockedAchievements,
        });
        const bonusXp = newlyUnlocked.reduce((acc, a) => acc + a.xpBonus, 0);

        set({
          capacityTests: nextTests,
          xp: state.xp + bonusXp,
          unlockedAchievements: [
            ...state.unlockedAchievements,
            ...newlyUnlocked.map((a) => a.id),
          ],
          pendingToastQueue: [...state.pendingToastQueue, ...newlyUnlocked],
        });
        return entry;
      },

      completeDailyWorkout: () => {
        const state = get();
        const today = todayIso();
        const already = state.dailyCompletedDate === today;
        const baseBonus = already ? 30 : 150;

        const newlyUnlocked = evaluateNewAchievements({
          sessions: state.sessions,
          capacityTests: state.capacityTests,
          customTexts: state.customTexts,
          bestRecords: state.bestRecords,
          dailyCompletedDate: today,
          unlockedAchievements: state.unlockedAchievements,
        });
        const badgeBonus = newlyUnlocked.reduce((acc, a) => acc + a.xpBonus, 0);

        set({
          dailyCompletedDate: today,
          xp: state.xp + baseBonus + badgeBonus,
          unlockedAchievements: [
            ...state.unlockedAchievements,
            ...newlyUnlocked.map((a) => a.id),
          ],
          pendingToastQueue: [...state.pendingToastQueue, ...newlyUnlocked],
        });

        return { bonusXp: baseBonus + badgeBonus, newlyUnlocked };
      },

      updateBestRecord: (patch) =>
        set((s) => {
          const cur = { ...DEFAULT_RECORDS, ...s.bestRecords };
          const next: BestRecords = {
            patternMatrixLevel: Math.max(cur.patternMatrixLevel, patch.patternMatrixLevel ?? 0),
            simonChain: Math.max(cur.simonChain, patch.simonChain ?? 0),
            digitSpan: Math.max(cur.digitSpan, patch.digitSpan ?? 0),
            wordSpan: Math.max(cur.wordSpan, patch.wordSpan ?? 0),
            bestFlashWpm: Math.max(cur.bestFlashWpm, patch.bestFlashWpm ?? 0),
            battleshipBestScore: Math.max(cur.battleshipBestScore, patch.battleshipBestScore ?? 0),
            bestMemoryPairsSec: minNullable(cur.bestMemoryPairsSec, patch.bestMemoryPairsSec),
            schulteBest3: minNullable(cur.schulteBest3, patch.schulteBest3),
            schulteBest4: minNullable(cur.schulteBest4, patch.schulteBest4),
            schulteBest5: minNullable(cur.schulteBest5, patch.schulteBest5),
            schulteBest6: minNullable(cur.schulteBest6, patch.schulteBest6),
            oddWordBestAvgMs: minNullable(cur.oddWordBestAvgMs, patch.oddWordBestAvgMs),
          };

          const newlyUnlocked = evaluateNewAchievements({
            sessions: s.sessions,
            capacityTests: s.capacityTests ?? [],
            customTexts: s.customTexts,
            bestRecords: next,
            dailyCompletedDate: s.dailyCompletedDate,
            unlockedAchievements: s.unlockedAchievements,
          });
          const bonus = newlyUnlocked.reduce((acc, a) => acc + a.xpBonus, 0);

          return {
            bestRecords: next,
            xp: s.xp + bonus,
            unlockedAchievements: [
              ...s.unlockedAchievements,
              ...newlyUnlocked.map((a) => a.id),
            ],
            pendingToastQueue: [...s.pendingToastQueue, ...newlyUnlocked],
          };
        }),

      addCustomText: (input) => {
        const state = get();
        const created: TextItem = {
          ...input,
          id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          isCustom: true,
          createdAt: Date.now(),
        };
        const nextCustom = [created, ...state.customTexts];

        const newlyUnlocked = evaluateNewAchievements({
          sessions: state.sessions,
          capacityTests: state.capacityTests ?? [],
          customTexts: nextCustom,
          bestRecords: state.bestRecords,
          dailyCompletedDate: state.dailyCompletedDate,
          unlockedAchievements: state.unlockedAchievements,
        });
        const bonus = newlyUnlocked.reduce((acc, a) => acc + a.xpBonus, 0);

        set({
          customTexts: nextCustom,
          selectedTextId: created.id,
          xp: state.xp + bonus,
          unlockedAchievements: [
            ...state.unlockedAchievements,
            ...newlyUnlocked.map((a) => a.id),
          ],
          pendingToastQueue: [...state.pendingToastQueue, ...newlyUnlocked],
        });

        if (newlyUnlocked.length > 0) sound.badge();
        return created;
      },

      updateCustomText: (id, patch) =>
        set((s) => ({
          customTexts: s.customTexts.map((t) => (t.id === id ? { ...t, ...patch } : t)),
        })),

      deleteCustomText: (id) =>
        set((s) => {
          const next = s.customTexts.filter((t) => t.id !== id);
          const nextSelected =
            s.selectedTextId === id ? 'poem-pushkin-lukomorye' : s.selectedTextId;
          return { customTexts: next, selectedTextId: nextSelected };
        }),

      dismissToast: () =>
        set((s) => ({ pendingToastQueue: s.pendingToastQueue.slice(1) })),

      resetProgress: () =>
        set({
          xp: 0,
          streakDays: 0,
          lastActiveDate: null,
          activeDates: [],
          dailyCompletedDate: null,
          sessions: [],
          capacityTests: [],
          textMastery: {},
          unlockedAchievements: [],
          pendingToastQueue: [],
          bestRecords: { ...DEFAULT_RECORDS },
        }),
    }),
    {
      name: 'vania-memory-trainer-v1',
      merge: (persisted, current) => {
        const p = (persisted as Partial<AppState>) ?? {};
        return {
          ...current,
          ...p,
          capacityTests: Array.isArray(p.capacityTests) ? p.capacityTests : [],
          bestRecords: {
            ...DEFAULT_RECORDS,
            ...(p.bestRecords ?? {}),
          },
        };
      },
      partialize: (state) => ({
        ageGroup: state.ageGroup,
        theme: state.theme,
        soundEnabled: state.soundEnabled,
        xp: state.xp,
        streakDays: state.streakDays,
        lastActiveDate: state.lastActiveDate,
        activeDates: state.activeDates,
        dailyCompletedDate: state.dailyCompletedDate,
        sessions: state.sessions,
        capacityTests: state.capacityTests,
        textMastery: state.textMastery,
        customTexts: state.customTexts,
        unlockedAchievements: state.unlockedAchievements,
        bestRecords: state.bestRecords,
        selectedTextId: state.selectedTextId,
      }),
    }
  )
);
