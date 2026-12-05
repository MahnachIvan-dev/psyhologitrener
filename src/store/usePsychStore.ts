import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ExactAgeGroup } from '../types';
import type {
  CareerTestRecord,
  ChildProfile,
  EmotionTestRecord,
  ModalityMemoryRecord,
  SpecialistMeta,
  TemperamentTestRecord,
  ThinkingTestRecord,
} from '../types/psych';

export function ageYearsToGroup(age: number): ExactAgeGroup {
  if (age <= 8) return '6-8';
  if (age <= 11) return '9-11';
  return '12-15';
}

const DEFAULT_CHILD: ChildProfile = {
  id: 'child_default',
  name: 'Ребёнок #1',
  ageYears: 10,
  ageGroup: '9-11',
  grade: '4 класс',
  gender: 'unspecified',
  referralReason: 'Плановая диагностика памяти, эмоционального состояния и склонностей',
  psychologistNotes: '',
  createdAt: Date.now(),
};

export interface PsychBackupBundle {
  version: 1;
  exportedAt: number;
  specialist: SpecialistMeta;
  children: ChildProfile[];
  activeChildId: string;
  emotionResults: EmotionTestRecord[];
  modalityResults: ModalityMemoryRecord[];
  temperamentResults: TemperamentTestRecord[];
  careerResults: CareerTestRecord[];
  thinkingResults: ThinkingTestRecord[];
}

interface PsychStoreState {
  specialist: SpecialistMeta;
  children: ChildProfile[];
  activeChildId: string;
  emotionResults: EmotionTestRecord[];
  modalityResults: ModalityMemoryRecord[];
  temperamentResults: TemperamentTestRecord[];
  careerResults: CareerTestRecord[];
  thinkingResults: ThinkingTestRecord[];

  setSpecialist: (patch: Partial<SpecialistMeta>) => void;
  setActiveChild: (id: string) => void;
  addChild: (
    data: Omit<ChildProfile, 'id' | 'createdAt' | 'ageGroup'>
  ) => ChildProfile;
  updateChild: (id: string, patch: Partial<Omit<ChildProfile, 'id'>>) => void;
  deleteChild: (id: string) => void;

  addEmotionResult: (
    rec: Omit<EmotionTestRecord, 'id' | 'timestamp'>
  ) => EmotionTestRecord;
  addModalityResult: (
    rec: Omit<ModalityMemoryRecord, 'id' | 'timestamp'>
  ) => ModalityMemoryRecord;
  addTemperamentResult: (
    rec: Omit<TemperamentTestRecord, 'id' | 'timestamp'>
  ) => TemperamentTestRecord;
  addCareerResult: (
    rec: Omit<CareerTestRecord, 'id' | 'timestamp'>
  ) => CareerTestRecord;
  addThinkingResult: (
    rec: Omit<ThinkingTestRecord, 'id' | 'timestamp'>
  ) => ThinkingTestRecord;

  deleteResult: (
    kind: 'emotion' | 'modality' | 'temperament' | 'career' | 'thinking',
    id: string
  ) => void;
  getBackupBundle: () => PsychBackupBundle;
  importBackupBundle: (bundle: Partial<PsychBackupBundle>) => { ok: boolean; message: string };
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export const usePsychStore = create<PsychStoreState>()(
  persist(
    (set, get) => ({
      specialist: {
        psychologistName: '',
        organization: 'Кабинет детского психолога · VANIA',
      },
      children: [DEFAULT_CHILD],
      activeChildId: DEFAULT_CHILD.id,
      emotionResults: [],
      modalityResults: [],
      temperamentResults: [],
      careerResults: [],
      thinkingResults: [],

      setSpecialist: (patch) =>
        set((s) => ({ specialist: { ...s.specialist, ...patch } })),

      setActiveChild: (id) =>
        set((s) => ({
          activeChildId: s.children.some((c) => c.id === id)
            ? id
            : s.children[0]?.id ?? DEFAULT_CHILD.id,
        })),

      addChild: (data) => {
        const clampedAge = Math.max(5, Math.min(17, Math.round(data.ageYears || 10)));
        const created: ChildProfile = {
          ...data,
          id: makeId('child'),
          ageYears: clampedAge,
          ageGroup: ageYearsToGroup(clampedAge),
          createdAt: Date.now(),
        };
        set((s) => ({
          children: [created, ...s.children],
          activeChildId: created.id,
        }));
        return created;
      },

      updateChild: (id, patch) =>
        set((s) => ({
          children: s.children.map((c) => {
            if (c.id !== id) return c;
            const ageYears =
              patch.ageYears !== undefined
                ? Math.max(5, Math.min(17, Math.round(patch.ageYears)))
                : c.ageYears;
            return {
              ...c,
              ...patch,
              ageYears,
              ageGroup: patch.ageGroup ?? ageYearsToGroup(ageYears),
            };
          }),
        })),

      deleteChild: (id) =>
        set((s) => {
          if (s.children.length <= 1) return s;
          const remaining = s.children.filter((c) => c.id !== id);
          return {
            children: remaining,
            activeChildId:
              s.activeChildId === id ? remaining[0].id : s.activeChildId,
            emotionResults: s.emotionResults.filter((r) => r.childId !== id),
            modalityResults: s.modalityResults.filter((r) => r.childId !== id),
            temperamentResults: s.temperamentResults.filter((r) => r.childId !== id),
            careerResults: s.careerResults.filter((r) => r.childId !== id),
            thinkingResults: s.thinkingResults.filter((r) => r.childId !== id),
          };
        }),

      addEmotionResult: (rec) => {
        const item: EmotionTestRecord = {
          ...rec,
          id: makeId('emo'),
          timestamp: Date.now(),
        };
        set((s) => ({
          emotionResults: [item, ...s.emotionResults].slice(0, 120),
        }));
        return item;
      },

      addModalityResult: (rec) => {
        const item: ModalityMemoryRecord = {
          ...rec,
          id: makeId('mod'),
          timestamp: Date.now(),
        };
        set((s) => ({
          modalityResults: [item, ...s.modalityResults].slice(0, 120),
        }));
        return item;
      },

      addTemperamentResult: (rec) => {
        const item: TemperamentTestRecord = {
          ...rec,
          id: makeId('tmp'),
          timestamp: Date.now(),
        };
        set((s) => ({
          temperamentResults: [item, ...s.temperamentResults].slice(0, 120),
        }));
        return item;
      },

      addCareerResult: (rec) => {
        const item: CareerTestRecord = {
          ...rec,
          id: makeId('car'),
          timestamp: Date.now(),
        };
        set((s) => ({
          careerResults: [item, ...s.careerResults].slice(0, 120),
        }));
        return item;
      },

      addThinkingResult: (rec) => {
        const item: ThinkingTestRecord = {
          ...rec,
          id: makeId('thk'),
          timestamp: Date.now(),
        };
        set((s) => ({
          thinkingResults: [item, ...s.thinkingResults].slice(0, 120),
        }));
        return item;
      },

      deleteResult: (kind, id) =>
        set((s) => {
          if (kind === 'emotion')
            return { emotionResults: s.emotionResults.filter((x) => x.id !== id) };
          if (kind === 'modality')
            return { modalityResults: s.modalityResults.filter((x) => x.id !== id) };
          if (kind === 'temperament')
            return { temperamentResults: s.temperamentResults.filter((x) => x.id !== id) };
          if (kind === 'career')
            return { careerResults: s.careerResults.filter((x) => x.id !== id) };
          return { thinkingResults: s.thinkingResults.filter((x) => x.id !== id) };
        }),

      getBackupBundle: () => {
        const s = get();
        return {
          version: 1,
          exportedAt: Date.now(),
          specialist: s.specialist,
          children: s.children,
          activeChildId: s.activeChildId,
          emotionResults: s.emotionResults,
          modalityResults: s.modalityResults,
          temperamentResults: s.temperamentResults,
          careerResults: s.careerResults,
          thinkingResults: s.thinkingResults,
        };
      },

      importBackupBundle: (bundle) => {
        if (!bundle || !Array.isArray(bundle.children) || bundle.children.length === 0) {
          return { ok: false, message: 'Файл не содержит карточек детей формата VANIA.' };
        }
        const safeChildren = bundle.children.filter(
          (c): c is ChildProfile => Boolean(c && typeof c.id === 'string' && typeof c.name === 'string')
        );
        if (safeChildren.length === 0) {
          return { ok: false, message: 'Некорректная структура профилей.' };
        }
        const mergeById = <T extends { id: string }>(cur: T[], incoming?: T[]): T[] => {
          const map = new Map<string, T>();
          cur.forEach((x) => map.set(x.id, x));
          (Array.isArray(incoming) ? incoming : []).forEach((x) => {
            if (x && typeof x.id === 'string') map.set(x.id, x);
          });
          return Array.from(map.values());
        };
        set((s) => ({
          specialist: bundle.specialist ? { ...s.specialist, ...bundle.specialist } : s.specialist,
          children: mergeById(s.children, safeChildren),
          activeChildId: safeChildren[0].id,
          emotionResults: mergeById(s.emotionResults, bundle.emotionResults),
          modalityResults: mergeById(s.modalityResults, bundle.modalityResults),
          temperamentResults: mergeById(s.temperamentResults, bundle.temperamentResults),
          careerResults: mergeById(s.careerResults, bundle.careerResults),
          thinkingResults: mergeById(s.thinkingResults, bundle.thinkingResults),
        }));
        return {
          ok: true,
          message: `Импортировано профилей: ${safeChildren.length}. Данные объединены с текущей базой.`,
        };
      },
    }),
    {
      name: 'vania-psych-dossier-v1',
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<PsychStoreState>;
        const children =
          Array.isArray(p.children) && p.children.length > 0
            ? p.children
            : current.children;
        return {
          ...current,
          ...p,
          specialist: { ...current.specialist, ...(p.specialist ?? {}) },
          children,
          activeChildId:
            p.activeChildId && children.some((c) => c.id === p.activeChildId)
              ? p.activeChildId
              : children[0].id,
          emotionResults: Array.isArray(p.emotionResults) ? p.emotionResults : [],
          modalityResults: Array.isArray(p.modalityResults) ? p.modalityResults : [],
          temperamentResults: Array.isArray(p.temperamentResults) ? p.temperamentResults : [],
          careerResults: Array.isArray(p.careerResults) ? p.careerResults : [],
          thinkingResults: Array.isArray(p.thinkingResults) ? p.thinkingResults : [],
        };
      },
    }
  )
);
