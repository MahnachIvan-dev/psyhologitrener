import { useRef, useState } from 'react';
import type { TextItem } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import {
  ExerciseResultModal,
  type ExerciseSummaryData,
} from '../common/ExerciseResultModal';
import { WordOrderTrainer, type EmbeddedResult } from './text/WordOrderTrainer';
import { PatternMatrixGame } from './memory/PatternMatrixGame';
import { MemoryPairsGame } from './memory/MemoryPairsGame';

interface DailyWorkoutRunnerProps {
  text: TextItem;
  onExit: () => void;
  onTriggerLoader: (label: string, action: () => void) => void;
}

export function DailyWorkoutRunner({
  text,
  onExit,
  onTriggerLoader,
}: DailyWorkoutRunnerProps) {
  const recordSession = useAppStore((s) => s.recordSession);
  const completeDailyWorkout = useAppStore((s) => s.completeDailyWorkout);

  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [results, setResults] = useState<EmbeddedResult[]>([]);
  const [summary, setSummary] = useState<ExerciseSummaryData | null>(null);
  const startRef = useRef(Date.now());

  const handleStepDone = (
    exerciseId: 'word-order' | 'pattern-matrix' | 'memory-pairs',
    title: string,
    skill: 'structure' | 'visual',
    res: EmbeddedResult
  ) => {
    recordSession({
      exerciseId,
      exerciseTitle: title,
      skill,
      textId: exerciseId === 'word-order' ? text.id : undefined,
      textTitle: exerciseId === 'word-order' ? text.title : undefined,
      ...res,
    });

    const next = [...results, res];
    setResults(next);

    if (step === 0) {
      onTriggerLoader('Раунд 2/3 · Матрица памяти…', () => setStep(1));
    } else if (step === 1) {
      onTriggerLoader('Раунд 3/3 · Мемори-пары 3D…', () => setStep(2));
    } else {
      const { bonusXp } = completeDailyWorkout();
      const avgAcc = Math.round(
        next.reduce((a, r) => a + r.accuracy, 0) / Math.max(1, next.length)
      );
      const totalXp = next.reduce((a, r) => a + r.xpEarned, 0) + bonusXp;
      const stars: 1 | 2 | 3 = avgAcc >= 84 ? 3 : avgAcc >= 60 ? 2 : 1;
      const durationSec = Math.max(15, Math.round((Date.now() - startRef.current) / 1000));

      setSummary({
        title: 'Тренировка дня выполнена!',
        subtitle: `Бонус за серию +${bonusXp} XP добавлен!`,
        accuracy: avgAcc,
        xpEarned: totalXp,
        stars,
        durationSec,
        bestStreak: Math.max(1, ...next.map((r) => r.bestStreak)),
        detailLabel: 'Раундов',
        detailValue: '3 / 3 🔥',
        message: 'Ты прокачал порядок слов, пространственную матрицу и зрительную память за один забег!',
      });
    }
  };

  if (summary) {
    return (
      <ExerciseResultModal
        summary={summary}
        onRetry={() => {
          setSummary(null);
          setResults([]);
          setStep(0);
          startRef.current = Date.now();
        }}
        onHome={onExit}
      />
    );
  }

  if (step === 0) {
    return (
      <WordOrderTrainer
        text={text}
        maxUnits={3}
        embeddedLabel="Тренировка дня 1/3 · Конструктор слов"
        onExit={onExit}
        onEmbeddedFinish={(r) => handleStepDone('word-order', 'Конструктор слов', 'structure', r)}
      />
    );
  }

  if (step === 1) {
    return (
      <PatternMatrixGame
        targetLevels={3}
        embeddedLabel="Тренировка дня 2/3 · Матрица памяти"
        onExit={onExit}
        onEmbeddedFinish={(r) => handleStepDone('pattern-matrix', 'Матрица памяти', 'visual', r)}
      />
    );
  }

  return (
    <MemoryPairsGame
      defaultPairs={6}
      embeddedLabel="Тренировка дня 3/3 · Мемори-пары 3D"
      onExit={onExit}
      onEmbeddedFinish={(r) => handleStepDone('memory-pairs', 'Мемори-пары 3D', 'visual', r)}
    />
  );
}
