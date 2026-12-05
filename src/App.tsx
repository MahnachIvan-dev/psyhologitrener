import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type {
  ActiveSession,
  DiagnosticTestId,
  MemoryGameId,
  PageRoute,
  TextExerciseId,
  TextItem,
} from './types';
import { BUILTIN_TEXTS } from './data/texts';
import { ALL_EXERCISES } from './data/exercises';
import { useAppStore } from './store/useAppStore';
import { sound } from './utils/sound';
import { stopSpeaking } from './utils/speech';

import { IntroSplashCanvas } from './components/loaders/IntroSplashCanvas';
import { TransitionLoaderCanvas } from './components/loaders/TransitionLoaderCanvas';
import { Navbar } from './components/layout/Navbar';
import { MobileNav } from './components/layout/MobileNav';
import { AchievementToast } from './components/common/AchievementToast';
import { TextPickerModal } from './components/common/TextPickerModal';
import { MnemonicsModal } from './components/pages/MnemonicsModal';

import { HomePage } from './components/pages/HomePage';
import { TextTrainersPage } from './components/pages/TextTrainersPage';
import { MemoryGamesPage } from './components/pages/MemoryGamesPage';
import { LibraryStudioPage } from './components/pages/LibraryStudioPage';
import { ProgressPage } from './components/pages/ProgressPage';
import { PsychologistHubPage } from './components/pages/PsychologistHubPage';

import { EmotionStateTest } from './components/diagnostics/EmotionStateTest';
import { ModalityMemoryTest } from './components/diagnostics/ModalityMemoryTest';
import { TemperamentTest } from './components/diagnostics/TemperamentTest';
import { CareerAptitudeTest } from './components/diagnostics/CareerAptitudeTest';
import { AttentionThinkingTest } from './components/diagnostics/AttentionThinkingTest';

import { WordOrderTrainer } from './components/trainers/text/WordOrderTrainer';
import { VanishingTextTrainer } from './components/trainers/text/VanishingTextTrainer';
import { FirstLettersTrainer } from './components/trainers/text/FirstLettersTrainer';
import { SwapDetectiveTrainer } from './components/trainers/text/SwapDetectiveTrainer';
import { SequencePuzzleTrainer } from './components/trainers/text/SequencePuzzleTrainer';
import { FlashPhraseTrainer } from './components/trainers/text/FlashPhraseTrainer';
import { RetellingPlanTrainer } from './components/trainers/text/RetellingPlanTrainer';
import { RhymeRhythmTrainer } from './components/trainers/text/RhymeRhythmTrainer';

import { MemoryPairsGame } from './components/trainers/memory/MemoryPairsGame';
import { PatternMatrixGame } from './components/trainers/memory/PatternMatrixGame';
import { SimonChainGame } from './components/trainers/memory/SimonChainGame';
import { SequenceSpanGame } from './components/trainers/memory/SequenceSpanGame';
import { BattleshipMemoryGame } from './components/trainers/memory/BattleshipMemoryGame';
import { SchulteTableGame } from './components/trainers/memory/SchulteTableGame';
import { OddWordOutGame } from './components/trainers/memory/OddWordOutGame';
import { MemoryCapacityTest } from './components/trainers/memory/MemoryCapacityTest';

import { SmartMemorizeFlow } from './components/trainers/SmartMemorizeFlow';
import { DailyWorkoutRunner } from './components/trainers/DailyWorkoutRunner';

interface LoaderState {
  visible: boolean;
  label: string;
  key: number;
}

const ROUTE_LABELS: Record<PageRoute, string> = {
  home: 'Главная VANIA…',
  texts: 'Тренажёры текстов…',
  memory: 'Зал мемори-игр…',
  library: 'Библиотека текстов…',
  progress: 'Аналитика памяти…',
  psychologist: 'Кабинет детского психолога…',
};

const DIAG_LABELS: Record<DiagnosticTestId, string> = {
  'diag-emotion': 'Компас эмоций и состояния',
  'diag-modality': 'Каналы памяти (слух/зрение/образы)',
  'diag-temperament': 'Тест темперамента',
  'diag-career': 'Профориентация и способности',
  'diag-thinking': 'Мышление и тест Струпа',
};

export default function App() {
  const {
    theme,
    soundEnabled,
    customTexts,
    selectedTextId,
    setSelectedTextId,
    ageGroup,
  } = useAppStore();

  // Always show signature VANIA pure-Canvas 3-triangle -> trapezoid -> VANIA intro on initial site boot!
  const [showIntro, setShowIntro] = useState(true);
  const [introKey, setIntroKey] = useState(0);

  const [route, setRoute] = useState<PageRoute>('home');
  const [psychTab, setPsychTab] = useState<'tests' | 'report' | 'archive'>('tests');
  const [session, setSession] = useState<ActiveSession | null>(null);
  const [dailyActive, setDailyActive] = useState(false);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [mnemonicsOpen, setMnemonicsOpen] = useState(false);

  // Reusable compact 3-triangle trapezoid Canvas loader for transitions & clicks
  const [loader, setLoader] = useState<LoaderState>({
    visible: false,
    label: '',
    key: 0,
  });
  const pendingActionRef = useRef<(() => void) | null>(null);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  // Sync procedural audio engine preference
  useEffect(() => {
    sound.setEnabled(soundEnabled);
  }, [soundEnabled]);

  // Combined text library (user custom texts first)
  const allTexts: TextItem[] = useMemo(
    () => [...customTexts, ...BUILTIN_TEXTS],
    [customTexts]
  );

  const selectedText: TextItem = useMemo(() => {
    return (
      allTexts.find((t) => t.id === selectedTextId) ??
      allTexts[0] ??
      BUILTIN_TEXTS[0]
    );
  }, [allTexts, selectedTextId]);

  const dailyText: TextItem = useMemo(() => {
    const pool = allTexts.filter(
      (t) => ageGroup === 'all' || t.ageGroup === ageGroup
    );
    const list = pool.length > 0 ? pool : allTexts;
    const daySeed = Math.floor(Date.now() / 86400000);
    return list[daySeed % list.length];
  }, [allTexts, ageGroup]);

  /** Triggers the iconic 3-triangle -> trapezoid Canvas transition overlay */
  const runWithTransition = useCallback((label: string, action: () => void) => {
    stopSpeaking();
    sound.tap();
    pendingActionRef.current = action;
    setLoader((prev) => ({
      visible: true,
      label,
      key: prev.key + 1,
    }));
  }, []);

  const handleLoaderMidpoint = useCallback(() => {
    const fn = pendingActionRef.current;
    pendingActionRef.current = null;
    fn?.();
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const handleLoaderDone = useCallback(() => {
    setLoader((prev) => ({ ...prev, visible: false }));
  }, []);

  const navigate = useCallback(
    (target: PageRoute) => {
      if (target === route && !session && !dailyActive) return;
      runWithTransition(ROUTE_LABELS[target], () => {
        setSession(null);
        setDailyActive(false);
        if (target === 'psychologist') setPsychTab('tests');
        setRoute(target);
      });
    },
    [route, session, dailyActive, runWithTransition]
  );

  const launchTextExercise = useCallback(
    (exId: TextExerciseId, textId?: string) => {
      const targetId = textId ?? selectedText.id;
      const meta = ALL_EXERCISES.find((e) => e.id === exId);
      runWithTransition(`Готовим «${meta?.title ?? 'тренажёр'}»…`, () => {
        setSelectedTextId(targetId);
        setDailyActive(false);
        setSession({ exerciseId: exId, textId: targetId });
      });
    },
    [selectedText.id, runWithTransition, setSelectedTextId]
  );

  const launchMemoryGame = useCallback(
    (gameId: MemoryGameId) => {
      const meta = ALL_EXERCISES.find((e) => e.id === gameId);
      runWithTransition(`Запускаем «${meta?.title ?? 'игру'}»…`, () => {
        setDailyActive(false);
        setSession({ exerciseId: gameId });
      });
    },
    [runWithTransition]
  );

  const launchDiagnostic = useCallback(
    (diagId: DiagnosticTestId) => {
      runWithTransition(`Готовим «${DIAG_LABELS[diagId]}»…`, () => {
        setDailyActive(false);
        setRoute('psychologist');
        setSession({ exerciseId: diagId });
      });
    },
    [runWithTransition]
  );

  const openPsychHubReport = useCallback(() => {
    runWithTransition('Открываем сводное заключение…', () => {
      setSession(null);
      setDailyActive(false);
      setPsychTab('report');
      setRoute('psychologist');
    });
  }, [runWithTransition]);

  const launchSmartFlow = useCallback(
    (textId?: string) => {
      const targetId = textId ?? selectedText.id;
      const t = allTexts.find((x) => x.id === targetId);
      runWithTransition(`Умное заучивание: «${t?.title ?? ''}»…`, () => {
        setSelectedTextId(targetId);
        setDailyActive(false);
        setSession({ exerciseId: 'smart-flow', textId: targetId });
      });
    },
    [selectedText.id, allTexts, runWithTransition, setSelectedTextId]
  );

  const launchDailyWorkout = useCallback(() => {
    runWithTransition('Собираем тренировку дня…', () => {
      setSession(null);
      setDailyActive(true);
    });
  }, [runWithTransition]);

  const exitActiveTrainer = useCallback(() => {
    runWithTransition('Возвращаемся в меню…', () => {
      setSession(null);
      setDailyActive(false);
    });
  }, [runWithTransition]);

  const replayIntro = useCallback(() => {
    stopSpeaking();
    setIntroKey((k) => k + 1);
    setShowIntro(true);
  }, []);

  const previewCompactLoader = useCallback(() => {
    runWithTransition('Сборка 3 треугольников в трапецию…', () => {});
  }, [runWithTransition]);

  const activeText = useMemo(() => {
    if (session?.textId) {
      return allTexts.find((t) => t.id === session.textId) ?? selectedText;
    }
    return selectedText;
  }, [session?.textId, allTexts, selectedText]);

  const handleSelectTextFromPicker = (item: TextItem) => {
    setSelectedTextId(item.id);
    if (session && session.textId) {
      runWithTransition(`Загружаем «${item.title}»…`, () => {
        setSession((prev) => (prev ? { ...prev, textId: item.id } : null));
      });
    } else {
      sound.tap();
    }
  };

  const renderActiveTrainer = () => {
    if (dailyActive) {
      return (
        <DailyWorkoutRunner
          text={dailyText}
          onExit={exitActiveTrainer}
          onTriggerLoader={runWithTransition}
        />
      );
    }

    if (!session) return null;

    switch (session.exerciseId) {
      case 'smart-flow':
        return (
          <SmartMemorizeFlow
            text={activeText}
            onExit={exitActiveTrainer}
            onTriggerLoader={runWithTransition}
          />
        );
      case 'word-order':
        return (
          <WordOrderTrainer
            text={activeText}
            onExit={exitActiveTrainer}
            onSwitchText={() => setPickerOpen(true)}
          />
        );
      case 'vanishing-text':
        return (
          <VanishingTextTrainer
            text={activeText}
            onExit={exitActiveTrainer}
            onSwitchText={() => setPickerOpen(true)}
          />
        );
      case 'first-letters':
        return (
          <FirstLettersTrainer
            text={activeText}
            onExit={exitActiveTrainer}
            onSwitchText={() => setPickerOpen(true)}
          />
        );
      case 'swap-detective':
        return (
          <SwapDetectiveTrainer
            text={activeText}
            onExit={exitActiveTrainer}
            onSwitchText={() => setPickerOpen(true)}
          />
        );
      case 'sequence-puzzle':
        return (
          <SequencePuzzleTrainer
            text={activeText}
            onExit={exitActiveTrainer}
            onSwitchText={() => setPickerOpen(true)}
          />
        );
      case 'flash-phrase':
        return (
          <FlashPhraseTrainer
            text={activeText}
            onExit={exitActiveTrainer}
            onSwitchText={() => setPickerOpen(true)}
          />
        );
      case 'retelling-plan':
        return (
          <RetellingPlanTrainer
            text={activeText}
            onExit={exitActiveTrainer}
            onSwitchText={() => setPickerOpen(true)}
          />
        );
      case 'rhyme-rhythm':
        return (
          <RhymeRhythmTrainer
            text={activeText}
            onExit={exitActiveTrainer}
            onSwitchText={() => setPickerOpen(true)}
          />
        );
      case 'memory-pairs':
        return <MemoryPairsGame onExit={exitActiveTrainer} />;
      case 'battleship-memory':
        return <BattleshipMemoryGame onExit={exitActiveTrainer} />;
      case 'schulte-table':
        return <SchulteTableGame onExit={exitActiveTrainer} />;
      case 'odd-word-out':
        return <OddWordOutGame onExit={exitActiveTrainer} />;
      case 'memory-test':
        return (
          <MemoryCapacityTest
            onExit={exitActiveTrainer}
            onLaunchGame={launchMemoryGame}
          />
        );
      case 'pattern-matrix':
        return <PatternMatrixGame onExit={exitActiveTrainer} />;
      case 'simon-chain':
        return <SimonChainGame onExit={exitActiveTrainer} />;
      case 'sequence-span':
        return <SequenceSpanGame onExit={exitActiveTrainer} />;
      case 'diag-emotion':
        return (
          <EmotionStateTest
            onExit={exitActiveTrainer}
            onOpenHubReport={openPsychHubReport}
          />
        );
      case 'diag-modality':
        return (
          <ModalityMemoryTest
            onExit={exitActiveTrainer}
            onOpenHubReport={openPsychHubReport}
          />
        );
      case 'diag-temperament':
        return (
          <TemperamentTest
            onExit={exitActiveTrainer}
            onOpenHubReport={openPsychHubReport}
          />
        );
      case 'diag-career':
        return (
          <CareerAptitudeTest
            onExit={exitActiveTrainer}
            onOpenHubReport={openPsychHubReport}
          />
        );
      case 'diag-thinking':
        return (
          <AttentionThinkingTest
            onExit={exitActiveTrainer}
            onOpenHubReport={openPsychHubReport}
          />
        );
      default:
        return null;
    }
  };

  const inTrainer = Boolean(session || dailyActive);

  return (
    <div className="min-h-screen bg-[var(--surface-bg)] text-[var(--text-primary)] selection:bg-blue-600 selection:text-white">
      {/* 1. Initial Site Boot Pure-Canvas Animation: 3 White Triangles -> Trapezoid -> VANIA */}
      {showIntro && (
        <IntroSplashCanvas
          key={introKey}
          onComplete={() => setShowIntro(false)}
        />
      )}

      {/* 2. Compact 3-Triangle -> Trapezoid Pure-Canvas Loader on clicks & navigation */}
      <TransitionLoaderCanvas
        key={loader.key}
        visible={loader.visible}
        label={loader.label}
        durationMs={640}
        onMidpoint={handleLoaderMidpoint}
        onDone={handleLoaderDone}
      />

      {/* 3. Main Interface vs Focused Trainer Workspace */}
      {inTrainer ? (
        renderActiveTrainer()
      ) : (
        <>
          <Navbar
            route={route}
            onNavigate={navigate}
            onOpenMnemonics={() => setMnemonicsOpen(true)}
            onReplayIntro={replayIntro}
          />

          <AnimatePresence mode="wait">
            <motion.div
              key={route}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              {route === 'home' && (
                <HomePage
                  allTexts={allTexts}
                  selectedText={selectedText}
                  onNavigate={navigate}
                  onLaunchTextExercise={launchTextExercise}
                  onLaunchMemoryGame={launchMemoryGame}
                  onLaunchSmartFlow={launchSmartFlow}
                  onLaunchDailyWorkout={launchDailyWorkout}
                  onOpenTextPicker={() => setPickerOpen(true)}
                  onOpenMnemonics={() => setMnemonicsOpen(true)}
                  onReplayIntro={replayIntro}
                  onPreviewTransitionLoader={previewCompactLoader}
                />
              )}

              {route === 'texts' && (
                <TextTrainersPage
                  selectedText={selectedText}
                  onOpenTextPicker={() => setPickerOpen(true)}
                  onLaunchExercise={(id) => launchTextExercise(id, selectedText.id)}
                  onLaunchSmartFlow={() => launchSmartFlow(selectedText.id)}
                />
              )}

              {route === 'memory' && (
                <MemoryGamesPage onLaunchGame={launchMemoryGame} />
              )}

              {route === 'library' && (
                <LibraryStudioPage
                  allTexts={allTexts}
                  onLaunchSmartFlow={launchSmartFlow}
                  onLaunchExercise={launchTextExercise}
                />
              )}

              {route === 'progress' && (
                <ProgressPage
                  allTexts={allTexts}
                  onLaunchSmartFlow={launchSmartFlow}
                  onLaunchMemoryTest={() => launchMemoryGame('memory-test')}
                  onOpenPsychologist={() => navigate('psychologist')}
                />
              )}

              {route === 'psychologist' && (
                <PsychologistHubPage
                  key={`psych-${psychTab}`}
                  initialTab={psychTab}
                  onLaunchDiagnostic={launchDiagnostic}
                  onLaunchMemoryGame={launchMemoryGame}
                />
              )}
            </motion.div>
          </AnimatePresence>

          <MobileNav route={route} onNavigate={navigate} />
        </>
      )}

      {/* Modals & Toasts */}
      <TextPickerModal
        open={pickerOpen}
        texts={allTexts}
        selectedId={activeText.id}
        preferCategory={
          session?.exerciseId === 'rhyme-rhythm'
            ? 'poem'
            : session?.exerciseId === 'retelling-plan'
              ? 'retelling'
              : undefined
        }
        onSelect={handleSelectTextFromPicker}
        onClose={() => setPickerOpen(false)}
        onCreateCustom={() => navigate('library')}
      />

      <MnemonicsModal
        open={mnemonicsOpen}
        onClose={() => setMnemonicsOpen(false)}
      />

      <AchievementToast />
    </div>
  );
}
