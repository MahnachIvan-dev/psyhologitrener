import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Brain,
  CheckCircle2,
  Ear,
  Eye,
  Image as ImageIcon,
  Layers,
  RotateCcw,
  Sparkles,
  Stethoscope,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AUDITORY_WORD_BANKS,
  DIAGNOSTIC_DISCLAIMER,
  DUAL_CODING_PAIRS,
  MODALITY_AGE_NORMS,
} from '../../data/psychTestsData';
import type { CanvasArtId } from '../../data/memoryDecks';
import type { MemoryChannel, ModalityMemoryRecord } from '../../types/psych';
import { usePsychStore } from '../../store/usePsychStore';
import { useAppStore } from '../../store/useAppStore';
import { interpretModality } from '../../utils/psychReportEngine';
import { exportSingleTest } from '../../utils/exportReports';
import { shuffleArray } from '../../utils/textAnalysis';
import { isSpeechSupported, speakText, stopSpeaking } from '../../utils/speech';
import { sound } from '../../utils/sound';
import { ExerciseHeader } from '../common/ExerciseHeader';
import { MemoryCanvasArt } from '../trainers/memory/MemoryCanvasArt';
import { ReportExportBar } from './ReportExportBar';

interface ModalityMemoryTestProps {
  onExit: () => void;
  onOpenHubReport?: () => void;
}

const ALL_ART_IDS: Array<{ id: CanvasArtId; label: string }> = [
  { id: 'rocket', label: 'Ракета' },
  { id: 'compass', label: 'Компас' },
  { id: 'fox', label: 'Лиса' },
  { id: 'saturn', label: 'Сатурн' },
  { id: 'crystal', label: 'Кристалл' },
  { id: 'lighthouse', label: 'Маяк' },
  { id: 'owl', label: 'Сова' },
  { id: 'sailboat', label: 'Парусник' },
  { id: 'lightning', label: 'Молния' },
  { id: 'mountain', label: 'Гора' },
  { id: 'sprout', label: 'Росток' },
  { id: 'robot', label: 'Робот' },
];

/**
 * 16 unique abstract geometric Bernstein/Benton-style symbols rendered cleanly on HTML5 Canvas 2D
 * to test pure visual-symbolic memory independent of semantic image naming.
 */
function AbstractGlyphCanvas({ glyphId, className = 'w-20 h-20' }: { glyphId: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const S = 100;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = S * dpr;
    c.height = S * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, S, S);
    ctx.strokeStyle = '#0f172a';
    ctx.fillStyle = '#0284c7';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const cx = 50;
    const cy = 50;
    // Slight deterministic variations make distractors genuinely diagnostic!
    switch (glyphId % 16) {
      case 0:
        ctx.strokeRect(20, 20, 60, 60);
        ctx.beginPath(); ctx.moveTo(20, 20); ctx.lineTo(80, 80); ctx.stroke();
        ctx.beginPath(); ctx.arc(65, 35, 8, 0, Math.PI * 2); ctx.fill();
        break;
      case 1:
        ctx.strokeRect(20, 20, 60, 60);
        ctx.beginPath(); ctx.moveTo(80, 20); ctx.lineTo(20, 80); ctx.stroke();
        ctx.beginPath(); ctx.arc(35, 35, 8, 0, Math.PI * 2); ctx.fill();
        break;
      case 2:
        ctx.beginPath(); ctx.arc(cx, cy, 32, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(50, 18); ctx.lineTo(50, 82); ctx.moveTo(18, 50); ctx.lineTo(82, 50); ctx.stroke();
        ctx.fillRect(52, 26, 16, 16);
        break;
      case 3:
        ctx.beginPath(); ctx.arc(cx, cy, 32, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(27, 27); ctx.lineTo(73, 73); ctx.stroke();
        ctx.beginPath(); ctx.arc(36, 62, 7, 0, Math.PI * 2); ctx.fill();
        break;
      case 4:
        ctx.beginPath(); ctx.moveTo(50, 16); ctx.lineTo(84, 78); ctx.lineTo(16, 78); ctx.closePath(); ctx.stroke();
        ctx.beginPath(); ctx.arc(50, 56, 10, 0, Math.PI * 2); ctx.fill();
        break;
      case 5:
        ctx.beginPath(); ctx.moveTo(16, 22); ctx.lineTo(84, 22); ctx.lineTo(50, 84); ctx.closePath(); ctx.stroke();
        ctx.fillRect(41, 34, 18, 12);
        break;
      case 6:
        ctx.beginPath(); ctx.moveTo(50, 14); ctx.lineTo(86, 50); ctx.lineTo(50, 86); ctx.lineTo(14, 50); ctx.closePath(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(14, 50); ctx.lineTo(86, 50); ctx.stroke();
        ctx.beginPath(); ctx.arc(50, 34, 6, 0, Math.PI * 2); ctx.fill();
        break;
      case 7:
        ctx.beginPath(); ctx.moveTo(50, 14); ctx.lineTo(86, 50); ctx.lineTo(50, 86); ctx.lineTo(14, 50); ctx.closePath(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(50, 14); ctx.lineTo(50, 86); ctx.stroke();
        ctx.beginPath(); ctx.arc(68, 50, 6, 0, Math.PI * 2); ctx.fill();
        break;
      case 8:
        ctx.beginPath(); ctx.moveTo(20, 74); ctx.lineTo(20, 26); ctx.lineTo(50, 54); ctx.lineTo(80, 26); ctx.lineTo(80, 74); ctx.stroke();
        ctx.beginPath(); ctx.arc(50, 28, 7, 0, Math.PI * 2); ctx.fill();
        break;
      case 9:
        ctx.beginPath(); ctx.moveTo(20, 26); ctx.lineTo(20, 74); ctx.lineTo(50, 46); ctx.lineTo(80, 74); ctx.lineTo(80, 26); ctx.stroke();
        ctx.fillRect(43, 64, 14, 14);
        break;
      case 10:
        ctx.beginPath(); ctx.arc(38, 50, 22, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(62, 50, 22, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(50, 50, 6, 0, Math.PI * 2); ctx.fill();
        break;
      case 11:
        ctx.strokeRect(20, 26, 36, 48);
        ctx.strokeRect(44, 26, 36, 48);
        ctx.fillRect(46, 38, 8, 24);
        break;
      case 12:
        ctx.beginPath();
        ctx.moveTo(20, 32); ctx.lineTo(80, 32);
        ctx.moveTo(20, 50); ctx.lineTo(60, 50);
        ctx.moveTo(20, 68); ctx.lineTo(80, 68);
        ctx.stroke();
        ctx.beginPath(); ctx.arc(76, 50, 8, 0, Math.PI * 2); ctx.fill();
        break;
      case 13:
        ctx.beginPath(); ctx.arc(50, 50, 30, Math.PI * 0.25, Math.PI * 1.75); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(50, 50); ctx.lineTo(84, 50); ctx.stroke();
        ctx.beginPath(); ctx.arc(46, 34, 6, 0, Math.PI * 2); ctx.fill();
        break;
      case 14:
        ctx.beginPath();
        ctx.moveTo(22, 78); ctx.lineTo(22, 46); ctx.lineTo(52, 46); ctx.lineTo(52, 22); ctx.lineTo(80, 22);
        ctx.stroke();
        ctx.fillRect(62, 58, 18, 18);
        break;
      default:
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
          const px = 50 + Math.cos(a) * 32;
          const py = 50 + Math.sin(a) * 32;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(50, 18); ctx.lineTo(50, 82); ctx.stroke();
        ctx.beginPath(); ctx.arc(50, 50, 8, 0, Math.PI * 2); ctx.fill();
        break;
    }
  }, [glyphId]);

  return (
    <canvas
      ref={ref}
      className={`block bg-white rounded-xl p-1 ${className}`}
      aria-hidden="true"
    />
  );
}

type Stage = 'intro' | 'auditory' | 'visual' | 'figurative' | 'combined' | 'report';

export function ModalityMemoryTest({ onExit, onOpenHubReport }: ModalityMemoryTestProps) {
  const { children, activeChildId, specialist, addModalityResult } = usePsychStore();
  const recordSession = useAppStore((s) => s.recordSession);

  const child = useMemo(
    () => children.find((c) => c.id === activeChildId) ?? children[0],
    [children, activeChildId]
  );

  const [stage, setStage] = useState<Stage>('intro');
  const startRef = useRef(Date.now());
  const timerRef = useRef<number | null>(null);

  // Subtest 1: Auditory
  const [audPhase, setAudPhase] = useState<'ready' | 'playing' | 'recall'>('ready');
  const [audTargets, setAudTargets] = useState<string[]>([]);
  const [audPool, setAudPool] = useState<string[]>([]);
  const [audPicked, setAudPicked] = useState<Set<string>>(new Set());
  const [audCurIdx, setAudCurIdx] = useState(-1);
  const [audReplays, setAudReplays] = useState(0);
  const [audFallbackVisual, setAudFallbackVisual] = useState(false);
  const [audResult, setAudResult] = useState({ pct: 0, hits: 0, total: 8, fa: 0 });

  // Subtest 2: Visual symbolic (abstract geometric Canvas glyphs)
  const [visPhase, setVisPhase] = useState<'show' | 'recall'>('show');
  const [visTargets, setVisTargets] = useState<number[]>([]);
  const [visPool, setVisPool] = useState<number[]>([]);
  const [visPicked, setVisPicked] = useState<Set<number>>(new Set());
  const [visResult, setVisResult] = useState({ pct: 0, hits: 0, total: 6, fa: 0 });

  // Subtest 3: Figurative / Eidetic (rich Canvas illustrations + order!)
  const [figPhase, setFigPhase] = useState<'show' | 'recall'>('show');
  const [figTargets, setFigTargets] = useState<CanvasArtId[]>([]);
  const [figPool, setFigPool] = useState<CanvasArtId[]>([]);
  const [figPicked, setFigPicked] = useState<CanvasArtId[]>([]);
  const [figResult, setFigResult] = useState({ pct: 0, hits: 0, total: 6, orderHits: 0, fa: 0 });

  // Subtest 4: Combined Dual-Coding (image + spoken word association)
  const [combPhase, setCombPhase] = useState<'show' | 'recall'>('show');
  const [combPairs, setCombPairs] = useState<typeof DUAL_CODING_PAIRS>([]);
  const [combShowIdx, setCombShowIdx] = useState(0);
  const [combQIdx, setCombQIdx] = useState(0);
  const [combHits, setCombHits] = useState(0);
  const [combOptions, setCombOptions] = useState<string[]>([]);

  const [savedRecord, setSavedRecord] = useState<ModalityMemoryRecord | null>(null);
  const [viewMode, setViewMode] = useState<'psych' | 'kid'>('psych');

  const clearTimers = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    stopSpeaking();
  };
  useEffect(() => () => clearTimers(), []);

  // --- SUBTEST 1: AUDITORY ---
  const initAuditory = () => {
    clearTimers();
    const bank = AUDITORY_WORD_BANKS[child.ageGroup];
    setAudTargets(bank.targets);
    setAudPool(shuffleArray([...bank.targets, ...bank.distractors]));
    setAudPicked(new Set());
    setAudCurIdx(-1);
    setAudReplays(0);
    setAudFallbackVisual(false);
    setAudPhase('ready');
    setStage('auditory');
  };

  const playAuditorySequence = (words: string[], showTextFallback = false) => {
    clearTimers();
    if (showTextFallback) setAudFallbackVisual(true);
    setAudPhase('playing');
    const step = (idx: number) => {
      if (idx >= words.length) {
        setAudCurIdx(-1);
        timerRef.current = window.setTimeout(() => {
          sound.tap();
          setAudPhase('recall');
        }, 550);
        return;
      }
      setAudCurIdx(idx);
      const rate =
        child.ageGroup === '6-8' ? 0.78 : child.ageGroup === '9-11' ? 0.86 : 0.92;
      const gapMs =
        child.ageGroup === '6-8' ? 2250 : child.ageGroup === '9-11' ? 1900 : 1650;
      if (!showTextFallback && isSpeechSupported()) {
        speakText(words[idx], { rate });
      } else {
        sound.padNote(idx % 9, 0.16);
      }
      timerRef.current = window.setTimeout(() => step(idx + 1), gapMs);
    };
    step(0);
  };

  const submitAuditory = () => {
    const tSet = new Set(audTargets);
    let hits = 0;
    let fa = 0;
    audPicked.forEach((w) => {
      if (tSet.has(w)) hits++;
      else fa++;
    });
    const net = Math.max(0, hits - fa * 0.5);
    const pct = Math.round((net / audTargets.length) * 100);
    setAudResult({ pct, hits, total: audTargets.length, fa });
    sound.match();
    initVisual();
  };

  // --- SUBTEST 2: VISUAL SYMBOLIC ---
  const initVisual = () => {
    clearTimers();
    const count = child.ageGroup === '6-8' ? 4 : child.ageGroup === '9-11' ? 6 : 8;
    const allIds = shuffleArray(Array.from({ length: 16 }, (_, i) => i));
    const targets = allIds.slice(0, count);
    const decoys = allIds.slice(count, Math.min(16, count * 2));
    setVisTargets(targets);
    setVisPool(shuffleArray([...targets, ...decoys]));
    setVisPicked(new Set());
    setVisPhase('show');
    setStage('visual');
    const sec = child.ageGroup === '6-8' ? 14 : 13;
    timerRef.current = window.setTimeout(() => {
      sound.tap();
      setVisPhase('recall');
    }, sec * 1000);
  };

  const submitVisual = () => {
    const tSet = new Set(visTargets);
    let hits = 0;
    let fa = 0;
    visPicked.forEach((id) => {
      if (tSet.has(id)) hits++;
      else fa++;
    });
    const net = Math.max(0, hits - fa * 0.5);
    const pct = Math.round((net / visTargets.length) * 100);
    setVisResult({ pct, hits, total: visTargets.length, fa });
    sound.match();
    initFigurative();
  };

  // --- SUBTEST 3: FIGURATIVE / EIDETIC PICTURES ---
  const initFigurative = () => {
    clearTimers();
    const count = child.ageGroup === '6-8' ? 4 : child.ageGroup === '9-11' ? 6 : 7;
    const poolSize = child.ageGroup === '6-8' ? 8 : ALL_ART_IDS.length;
    const shuffled = shuffleArray(ALL_ART_IDS.map((x) => x.id));
    const targets = shuffled.slice(0, count);
    setFigTargets(targets);
    setFigPool(shuffleArray(shuffled.slice(0, poolSize)));
    setFigPicked([]);
    setFigPhase('show');
    setStage('figurative');
    const sec = child.ageGroup === '6-8' ? 14 : 12;
    timerRef.current = window.setTimeout(() => {
      sound.tap();
      setFigPhase('recall');
    }, sec * 1000);
  };

  const submitFigurative = () => {
    const tSet = new Set(figTargets);
    let hits = 0;
    let fa = 0;
    let orderHits = 0;
    figPicked.forEach((id, i) => {
      if (tSet.has(id)) hits++;
      else fa++;
      if (figTargets[i] === id) orderHits++;
    });
    // 80% weight for image recall + 20% bonus for exact visual sequence!
    const netRecall = Math.max(0, hits - fa * 0.5) / figTargets.length;
    const orderRatio = orderHits / figTargets.length;
    const pct = Math.min(100, Math.round(netRecall * 85 + orderRatio * 15));
    setFigResult({ pct, hits, total: figTargets.length, orderHits, fa });
    sound.match();
    initCombined();
  };

  // --- SUBTEST 4: COMBINED DUAL-CODING (IMAGE + SPOKEN WORD) ---
  const initCombined = () => {
    clearTimers();
    const count = child.ageGroup === '6-8' ? 4 : 6;
    const picked = shuffleArray(DUAL_CODING_PAIRS).slice(0, count);
    setCombPairs(picked);
    setCombShowIdx(0);
    setCombQIdx(0);
    setCombHits(0);
    setCombPhase('show');
    setStage('combined');

    const step = (idx: number) => {
      if (idx >= picked.length) {
        const shuffledQ = shuffleArray(picked);
        setCombPairs(shuffledQ);
        setCombQIdx(0);
        setCombOptions(shuffleArray([shuffledQ[0].spokenWord, ...shuffledQ[0].distractorWords]));
        setCombPhase('recall');
        return;
      }
      setCombShowIdx(idx);
      const item = picked[idx];
      const rate = child.ageGroup === '6-8' ? 0.8 : 0.9;
      const gapMs = child.ageGroup === '6-8' ? 3200 : 2600;
      if (!audFallbackVisual && isSpeechSupported()) {
        speakText(`${item.artName} — ${item.spokenWord}`, { rate });
      } else {
        sound.padNote(idx % 9, 0.16);
      }
      timerRef.current = window.setTimeout(() => step(idx + 1), gapMs);
    };
    step(0);
  };

  const handleCombAnswer = (word: string) => {
    const cur = combPairs[combQIdx];
    const ok = word === cur.spokenWord;
    if (ok) sound.correct(1);
    else sound.popBack();
    const nextHits = ok ? combHits + 1 : combHits;
    setCombHits(nextHits);

    if (combQIdx + 1 < combPairs.length) {
      const next = combPairs[combQIdx + 1];
      setCombQIdx(combQIdx + 1);
      setCombOptions(shuffleArray([next.spokenWord, ...next.distractorWords]));
    } else {
      finalizeAll(nextHits, combPairs.length);
    }
  };

  const finalizeAll = (cHits: number, cTotal: number) => {
    clearTimers();
    const combinedPct = Math.round((cHits / cTotal) * 100);
    const maxSingle = Math.max(audResult.pct, visResult.pct);
    const doubleCodingGain = combinedPct - maxSingle;

    // Determine dominant modality
    const trio: Array<{ ch: MemoryChannel; val: number; label: string }> = [
      { ch: 'auditory', val: audResult.pct, label: 'Слуховой (аудиал)' },
      { ch: 'visual', val: visResult.pct, label: 'Зрительно-знаковый (визуал)' },
      { ch: 'figurative', val: figResult.pct, label: 'Образный (картинки / эйдетик)' },
    ];
    trio.sort((a, b) => b.val - a.val);

    const spread = trio[0].val - trio[2].val;
    const dominantChannel: MemoryChannel = spread <= 10 ? 'balanced' : trio[0].ch;
    const dominantLabel =
      dominantChannel === 'balanced'
        ? 'Сбалансированный (полимодальный)'
        : trio[0].label;

    const overallIndex = Math.round(
      (audResult.pct + visResult.pct + figResult.pct + combinedPct) / 4
    );
    const totalFalseAlarms = audResult.fa + visResult.fa + figResult.fa;
    const durationSec = Math.max(20, Math.round((Date.now() - startRef.current) / 1000));

    const saved = addModalityResult({
      childId: child.id,
      ageGroup: child.ageGroup,
      auditoryPct: audResult.pct,
      auditoryHits: audResult.hits,
      auditoryTotal: audResult.total,
      auditoryFalseAlarms: audResult.fa,
      auditoryReplays: audReplays,
      auditoryFallbackVisual: audFallbackVisual,
      visualPct: visResult.pct,
      visualHits: visResult.hits,
      visualTotal: visResult.total,
      visualFalseAlarms: visResult.fa,
      figurativePct: figResult.pct,
      figurativeHits: figResult.hits,
      figurativeTotal: figResult.total,
      figurativeOrderHits: figResult.orderHits,
      combinedPct,
      combinedHits: cHits,
      combinedTotal: cTotal,
      doubleCodingGain,
      dominantChannel,
      dominantLabel,
      overallIndex,
      totalFalseAlarms,
      durationSec,
    });

    recordSession({
      exerciseId: 'diag-modality',
      exerciseTitle: 'Диагностика: Каналы памяти',
      skill: 'visual',
      accuracy: overallIndex,
      xpEarned: 80,
      stars: overallIndex >= 75 ? 3 : overallIndex >= 55 ? 2 : 1,
      durationSec,
      bestStreak: 1,
      scoreDetail: `${overallIndex}%`,
    });

    sound.victory();
    setSavedRecord(saved);
    setStage('report');
  };

  const norm = MODALITY_AGE_NORMS[child.ageGroup];
  const conclusion = useMemo(
    () => (savedRecord ? interpretModality(savedRecord) : null),
    [savedRecord]
  );

  const chartData = useMemo(() => {
    if (!savedRecord) return [];
    return [
      { name: 'Слуховая', Ребёнок: savedRecord.auditoryPct, Норма: norm.auditory },
      { name: 'Зрительная', Ребёнок: savedRecord.visualPct, Норма: norm.visual },
      { name: 'Образная', Ребёнок: savedRecord.figurativePct, Норма: norm.figurative },
      { name: 'Комбо (2×)', Ребёнок: savedRecord.combinedPct, Норма: norm.combined },
    ];
  }, [savedRecord, norm]);

  const progress =
    stage === 'intro'
      ? 0
      : stage === 'auditory'
        ? audPhase === 'recall' ? 20 : 10
        : stage === 'visual'
          ? visPhase === 'recall' ? 45 : 33
          : stage === 'figurative'
            ? figPhase === 'recall' ? 72 : 58
            : stage === 'combined'
              ? combPhase === 'recall' ? 92 : 82
              : 100;

  return (
    <div className="min-h-screen flex flex-col bg-vania-grid pb-16">
      <ExerciseHeader
        title="Каналы памяти (слух · зрение · образы)"
        subtitle={`Профиль: ${child.name} (${child.ageYears} л. · норма ${child.ageGroup})`}
        progress={progress}
        stepLabel={
          stage === 'intro'
            ? '4 пробы'
            : stage === 'auditory'
              ? 'Проба 1 / 4'
              : stage === 'visual'
                ? 'Проба 2 / 4'
                : stage === 'figurative'
                  ? 'Проба 3 / 4'
                  : stage === 'combined'
                    ? 'Проба 4 / 4'
                    : 'Отчёт'
        }
        accentColor="bg-blue-600"
        onExit={() => {
          clearTimers();
          onExit();
        }}
      />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-7 flex flex-col justify-center">
        {/* INTRO */}
        {stage === 'intro' && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-9 shadow-xl text-center space-y-6"
          >
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-600 to-violet-600 text-white mx-auto flex items-center justify-center shadow-lg">
              <Brain className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <span className="inline-block px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 text-xs font-extrabold">
                Лурия · Бернштейн · Двойное кодирование Пайвио · ~5 мин
              </span>
              <h1 className="font-display font-black text-2xl sm:text-3xl">
                Как лучше запоминает твой мозг?
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 max-w-lg mx-auto">
                4 коротких эксперимента измерят, какой способ запоминания работает сильнее:
                на слух, через схемы/фигуры, через яркие картинки или вместе! Включите звук.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 text-left text-xs">
              <div className="rounded-2xl bg-[var(--surface-subtle)] p-4 flex items-start gap-3">
                <Ear className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-display font-bold text-sm">1. Слуховая память</div>
                  <p className="text-slate-500">Запоминание слов на слух (голос диктора)</p>
                </div>
              </div>
              <div className="rounded-2xl bg-[var(--surface-subtle)] p-4 flex items-start gap-3">
                <Eye className="w-5 h-5 text-cyan-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-display font-bold text-sm">2. Зрительная знаковая</div>
                  <p className="text-slate-500">Узнавание абстрактных фигур (Canvas)</p>
                </div>
              </div>
              <div className="rounded-2xl bg-[var(--surface-subtle)] p-4 flex items-start gap-3">
                <ImageIcon className="w-5 h-5 text-violet-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-display font-bold text-sm">3. Образная память</div>
                  <p className="text-slate-500">Крупные цветные иллюстрации + порядок</p>
                </div>
              </div>
              <div className="rounded-2xl bg-[var(--surface-subtle)] p-4 flex items-start gap-3">
                <Layers className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-display font-bold text-sm">4. Комбинированная</div>
                  <p className="text-slate-500">Картинка + слово на слух одновременно</p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                startRef.current = Date.now();
                initAuditory();
              }}
              className="btn-tactile h-13 px-9 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-display font-bold text-base inline-flex items-center gap-2 cursor-pointer"
            >
              Начать 4 пробы
              <ArrowRight className="w-5 h-5" />
            </button>
          </motion.div>
        )}

        {/* SUBTEST 1: AUDITORY */}
        {stage === 'auditory' && (
          <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-8 shadow-xl text-center space-y-6">
            <div className="space-y-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                Проба 1 из 4 · Слуховая память (аудиальный канал)
              </span>
              <h2 className="font-display font-extrabold text-xl sm:text-2xl">
                {audPhase === 'ready'
                  ? `Внимательно послушай ${audTargets.length} слов`
                  : audPhase === 'playing'
                    ? audFallbackVisual
                      ? `Слово ${audCurIdx + 1} из ${audTargets.length}`
                      : `Слушай… слово ${Math.max(1, audCurIdx + 1)} из ${audTargets.length}`
                    : `Отметь все слова, которые ты услышал(а)! (${audPicked.size} выбрано)`}
              </h2>
            </div>

            {audPhase === 'ready' && (
              <div className="py-4 space-y-4">
                <div className="w-20 h-20 rounded-full bg-blue-100 dark:bg-blue-500/20 text-blue-600 mx-auto flex items-center justify-center">
                  <Volume2 className="w-10 h-10" />
                </div>
                <p className="text-sm text-slate-500 max-w-md mx-auto">
                  Слова прозвучат по очереди без показа на экране — проверяем чистую слухоречевую память!
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => playAuditorySequence(audTargets, false)}
                    className="btn-tactile h-12 px-7 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-display font-bold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Volume2 className="w-5 h-5" />
                    Включить голос диктора
                  </button>
                  <button
                    type="button"
                    onClick={() => playAuditorySequence(audTargets, true)}
                    className="h-12 px-4 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-xs font-bold text-slate-500 inline-flex items-center gap-1.5 cursor-pointer hover:border-blue-400"
                  >
                    <VolumeX className="w-4 h-4" />
                    Нет динамиков (показ текстом)
                  </button>
                </div>
              </div>
            )}

            {audPhase === 'playing' && (
              <div className="py-8 space-y-5">
                {audFallbackVisual ? (
                  <motion.div
                    key={audCurIdx}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="font-display font-black text-4xl sm:text-5xl capitalize"
                  >
                    {audTargets[audCurIdx] ?? '…'}
                  </motion.div>
                ) : (
                  <div className="flex items-end justify-center gap-2 h-24">
                    {[0.5, 0.95, 0.7, 1.0, 0.6, 0.85, 0.45].map((h, i) => (
                      <motion.div
                        key={i}
                        className="w-3.5 rounded-full bg-gradient-to-t from-blue-600 to-cyan-400"
                        animate={{ height: [`${h * 25}%`, `${h * 100}%`, `${h * 30}%`] }}
                        transition={{ repeat: Infinity, duration: 0.75, delay: i * 0.08 }}
                      />
                    ))}
                  </div>
                )}
                <p className="text-xs font-mono-num font-bold text-slate-400">
                  {audCurIdx + 1} / {audTargets.length}
                </p>
              </div>
            )}

            {audPhase === 'recall' && (
              <div className="space-y-5">
                <p className="text-xs text-slate-500">
                  Среди вариантов есть похожие по звучанию слова-ловушки! Не нажимай наугад.
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {audPool.map((w) => {
                    const active = audPicked.has(w);
                    return (
                      <button
                        key={w}
                        type="button"
                        onClick={() => {
                          sound.tap();
                          setAudPicked((prev) => {
                            const next = new Set(prev);
                            if (next.has(w)) next.delete(w);
                            else next.add(w);
                            return next;
                          });
                        }}
                        className={`px-3 py-3 rounded-xl border-2 font-display font-bold text-sm sm:text-base capitalize transition cursor-pointer ${
                          active
                            ? 'bg-blue-600 border-blue-700 text-white shadow-sm'
                            : 'bg-[var(--surface-subtle)] border-[var(--border-subtle)] hover:border-blue-400'
                        }`}
                      >
                        {w}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {audReplays < 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        setAudReplays((r) => r + 1);
                        playAuditorySequence(audTargets, audFallbackVisual);
                      }}
                      className="h-11 px-4 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4 text-blue-500" />
                      Прослушать ещё раз (отметится в протоколе)
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={submitAuditory}
                    className="btn-tactile h-12 px-8 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-display font-bold inline-flex items-center gap-2 cursor-pointer"
                  >
                    Далее → Зрительные фигуры
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* SUBTEST 2: VISUAL SYMBOLIC (ABSTRACT CANVAS GLYPHS) */}
        {stage === 'visual' && (
          <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-8 shadow-xl text-center space-y-5">
            <div className="space-y-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                Проба 2 из 4 · Зрительно-знаковая память (Бернштейн)
              </span>
              <h2 className="font-display font-extrabold text-xl sm:text-2xl">
                {visPhase === 'show'
                  ? `Запомни эти ${visTargets.length} геометрических знаков`
                  : `Найди все ${visTargets.length} знаков, которые видел(а) (${visPicked.size} выбрано)`}
              </h2>
            </div>

            {visPhase === 'show' ? (
              <div className="space-y-5">
                <div className="max-w-sm mx-auto h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <motion.div
                    className="h-full bg-cyan-500 rounded-full"
                    initial={{ width: '100%' }}
                    animate={{ width: '0%' }}
                    transition={{ duration: child.ageGroup === '6-8' ? 11 : 13, ease: 'linear' }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {visTargets.map((gid) => (
                    <div
                      key={gid}
                      className="p-2 rounded-2xl bg-white border-2 border-cyan-400 shadow-md"
                    >
                      <AbstractGlyphCanvas glyphId={gid} className="w-22 h-22 sm:w-24 sm:h-24" />
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    clearTimers();
                    sound.tap();
                    setVisPhase('recall');
                  }}
                  className="btn-tactile h-11 px-7 rounded-2xl bg-cyan-600 hover:bg-cyan-700 text-white font-display font-bold text-sm cursor-pointer"
                >
                  Запомнил! Перейти к проверке →
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 max-w-xl mx-auto">
                  {visPool.map((gid) => {
                    const active = visPicked.has(gid);
                    return (
                      <button
                        key={gid}
                        type="button"
                        onClick={() => {
                          sound.tap();
                          setVisPicked((prev) => {
                            const next = new Set(prev);
                            if (next.has(gid)) next.delete(gid);
                            else next.add(gid);
                            return next;
                          });
                        }}
                        className={`p-2 rounded-2xl border-3 transition flex items-center justify-center cursor-pointer ${
                          active
                            ? 'bg-cyan-50 border-cyan-600 ring-3 ring-cyan-500/30 scale-[0.97]'
                            : 'bg-white border-slate-200 hover:border-cyan-400'
                        }`}
                      >
                        <AbstractGlyphCanvas glyphId={gid} className="w-18 h-18 sm:w-20 sm:h-20" />
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={submitVisual}
                  className="btn-tactile h-12 px-8 rounded-2xl bg-cyan-600 hover:bg-cyan-700 text-white font-display font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  Далее → Образные картинки
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* SUBTEST 3: FIGURATIVE / EIDETIC PICTURES */}
        {stage === 'figurative' && (
          <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-8 shadow-xl text-center space-y-5">
            <div className="space-y-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-violet-600 dark:text-violet-400">
                Проба 3 из 4 · Образная память (картинки Canvas)
              </span>
              <h2 className="font-display font-extrabold text-xl sm:text-2xl">
                {figPhase === 'show'
                  ? `Запомни ${figTargets.length} картинок (и по возможности их порядок!)`
                  : `Выбери те ${figTargets.length} картинок по порядку (${figPicked.length}/${figTargets.length})`}
              </h2>
            </div>

            {figPhase === 'show' ? (
              <div className="space-y-5">
                <div className="max-w-sm mx-auto h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <motion.div
                    className="h-full bg-violet-500 rounded-full"
                    initial={{ width: '100%' }}
                    animate={{ width: '0%' }}
                    transition={{ duration: child.ageGroup === '6-8' ? 11 : 12, ease: 'linear' }}
                  />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-w-xl mx-auto">
                  {figTargets.map((artId, idx) => (
                    <div
                      key={artId}
                      className="relative rounded-2xl bg-[var(--surface-subtle)] border-2 border-violet-300 dark:border-violet-500/40 p-3 flex flex-col items-center gap-1"
                    >
                      <span className="absolute top-2 left-2 w-6 h-6 rounded-lg bg-violet-600 text-white text-xs font-mono-num font-black flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <MemoryCanvasArt artId={artId} className="w-24 h-24 sm:w-28 sm:h-28" />
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    clearTimers();
                    sound.tap();
                    setFigPhase('recall');
                  }}
                  className="btn-tactile h-11 px-7 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white font-display font-bold text-sm cursor-pointer"
                >
                  Запомнил! Выбрать картинки →
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                  {figPool.map((artId) => {
                    const orderIdx = figPicked.indexOf(artId);
                    const chosen = orderIdx !== -1;
                    return (
                      <button
                        key={artId}
                        type="button"
                        onClick={() => {
                          sound.tap();
                          setFigPicked((prev) =>
                            prev.includes(artId)
                              ? prev.filter((x) => x !== artId)
                              : prev.length < figTargets.length
                                ? [...prev, artId]
                                : prev
                          );
                        }}
                        className={`relative rounded-2xl border-2 p-2.5 flex flex-col items-center gap-1 transition cursor-pointer ${
                          chosen
                            ? 'bg-violet-50 dark:bg-violet-500/20 border-violet-600 ring-2 ring-violet-400/40'
                            : 'bg-[var(--surface-subtle)] border-[var(--border-subtle)] hover:border-violet-400'
                        }`}
                      >
                        {chosen && (
                          <span className="absolute top-1.5 right-1.5 w-6 h-6 rounded-lg bg-violet-600 text-white text-xs font-mono-num font-black flex items-center justify-center">
                            {orderIdx + 1}
                          </span>
                        )}
                        <MemoryCanvasArt artId={artId} className="w-20 h-20 sm:w-24 sm:h-24" />
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={submitFigurative}
                  className="btn-tactile h-12 px-8 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white font-display font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  Далее → Картинка + звук
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* SUBTEST 4: COMBINED DUAL-CODING */}
        {stage === 'combined' && combPairs.length > 0 && (
          <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-8 shadow-xl text-center space-y-5">
            <div className="space-y-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Проба 4 из 4 · Двойное кодирование (картинка + слово)
              </span>
              <h2 className="font-display font-extrabold text-xl sm:text-2xl">
                {combPhase === 'show'
                  ? `Запомни пару ${combShowIdx + 1} из ${combPairs.length}`
                  : `Какое слово было в паре с этой картинкой? (${combQIdx + 1}/${combPairs.length})`}
              </h2>
            </div>

            {combPhase === 'show' ? (
              <motion.div
                key={`cs-${combShowIdx}`}
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                className="py-4 flex flex-col items-center gap-4"
              >
                <div className="p-4 rounded-3xl bg-[var(--surface-subtle)] border-2 border-emerald-400">
                  <MemoryCanvasArt
                    artId={combPairs[combShowIdx].artId}
                    className="w-36 h-36 sm:w-44 sm:h-44"
                  />
                </div>
                <div className="px-6 py-2.5 rounded-2xl bg-emerald-600 text-white font-display font-black text-2xl sm:text-3xl capitalize shadow-md">
                  {combPairs[combShowIdx].spokenWord}
                </div>
              </motion.div>
            ) : (
              <motion.div
                key={`cq-${combQIdx}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-5"
              >
                <div className="w-36 h-36 sm:w-40 sm:h-40 mx-auto p-3 rounded-3xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)]">
                  <MemoryCanvasArt artId={combPairs[combQIdx].artId} className="w-full h-full" />
                </div>
                <div className="grid grid-cols-2 gap-3 max-w-md mx-auto">
                  {combOptions.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => handleCombAnswer(opt)}
                      className="btn-tactile h-13 px-4 rounded-2xl bg-[var(--surface-subtle)] border-2 border-[var(--border-subtle)] hover:border-emerald-500 font-display font-bold text-lg capitalize cursor-pointer"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </div>
        )}

        {/* REPORT */}
        {stage === 'report' && savedRecord && conclusion && (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 sm:p-8 shadow-2xl space-y-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 text-xs font-extrabold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Норма возраста: {child.ageGroup} лет
                </span>
                <h2 className="font-display font-black text-2xl sm:text-3xl">
                  {savedRecord.dominantLabel}
                </h2>
                <p className="text-xs text-slate-500">
                  Эффект двойного кодирования:{' '}
                  <strong className="text-emerald-600 dark:text-emerald-400">
                    {savedRecord.doubleCodingGain >= 0
                      ? `+${savedRecord.doubleCodingGain}`
                      : savedRecord.doubleCodingGain}{' '}
                    п.п.
                  </strong>{' '}
                  · Ложных тревог: <strong>{savedRecord.totalFalseAlarms}</strong>
                </p>
              </div>
              <div className="text-right">
                <div className="font-mono-num font-black text-4xl sm:text-5xl text-blue-600 dark:text-blue-400">
                  {savedRecord.overallIndex}%
                </div>
                <div className="text-[11px] font-bold text-slate-400">Общий индекс</div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
              <div className="rounded-2xl bg-[var(--surface-subtle)] p-3">
                <div className="font-mono-num font-black text-2xl text-blue-600">{savedRecord.auditoryPct}%</div>
                <div className="text-[11px] font-bold text-slate-500">Слуховая ({savedRecord.auditoryHits}/{savedRecord.auditoryTotal})</div>
              </div>
              <div className="rounded-2xl bg-[var(--surface-subtle)] p-3">
                <div className="font-mono-num font-black text-2xl text-cyan-600">{savedRecord.visualPct}%</div>
                <div className="text-[11px] font-bold text-slate-500">Зрит. знаки ({savedRecord.visualHits}/{savedRecord.visualTotal})</div>
              </div>
              <div className="rounded-2xl bg-[var(--surface-subtle)] p-3">
                <div className="font-mono-num font-black text-2xl text-violet-600">{savedRecord.figurativePct}%</div>
                <div className="text-[11px] font-bold text-slate-500">Образная ({savedRecord.figurativeHits}/{savedRecord.figurativeTotal})</div>
              </div>
              <div className="rounded-2xl bg-[var(--surface-subtle)] p-3">
                <div className="font-mono-num font-black text-2xl text-emerald-600">{savedRecord.combinedPct}%</div>
                <div className="text-[11px] font-bold text-slate-500">Комбо ({savedRecord.combinedHits}/{savedRecord.combinedTotal})</div>
              </div>
            </div>

            <div className="h-56 w-full rounded-2xl bg-[var(--surface-subtle)] p-3">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} barGap={6}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fontWeight: 700 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="Ребёнок" fill="#2563eb" radius={[8, 8, 0, 0]} />
                  <Bar dataKey="Норма" fill="#94a3b8" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="flex gap-1.5 p-1 rounded-2xl bg-[var(--surface-subtle)] w-fit text-xs font-bold">
              <button
                type="button"
                onClick={() => setViewMode('psych')}
                className={`px-3.5 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'psych' ? 'bg-slate-900 text-white' : 'text-slate-500'
                }`}
              >
                <Stethoscope className="w-3.5 h-3.5" />
                Для психолога и родителей
              </button>
              <button
                type="button"
                onClick={() => setViewMode('kid')}
                className={`px-3.5 py-2 rounded-xl inline-flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'kid' ? 'bg-blue-600 text-white' : 'text-slate-500'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Для ребёнка
              </button>
            </div>

            {viewMode === 'kid' ? (
              <div className="rounded-2xl bg-blue-50 dark:bg-blue-500/12 border border-blue-200 dark:border-blue-500/30 p-5 text-base font-medium leading-relaxed">
                {conclusion.kidSummary}
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-2xl border border-blue-200 dark:border-blue-500/30 bg-blue-50/60 dark:bg-blue-500/10 p-4 space-y-1.5">
                  <div className="font-display font-bold text-blue-700 dark:text-blue-300 uppercase">
                    🩺 Заключение психолога
                  </div>
                  <ul className="list-disc pl-4 space-y-1 leading-relaxed">
                    {conclusion.psychologistRecs.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-500/10 p-4 space-y-1.5">
                  <div className="font-display font-bold text-emerald-700 dark:text-emerald-300 uppercase">
                    📚 Как эффективнее учить уроки
                  </div>
                  <ul className="list-disc pl-4 space-y-1 leading-relaxed">
                    {[...conclusion.parentRecs, ...conclusion.teacherRecs].map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            <ReportExportBar
              onHtml={() => exportSingleTest({ kind: 'modality', record: savedRecord }, child, specialist, 'html')}
              onDoc={() => exportSingleTest({ kind: 'modality', record: savedRecord }, child, specialist, 'doc')}
              onPdf={() => exportSingleTest({ kind: 'modality', record: savedRecord }, child, specialist, 'pdf')}
              onTxt={() => exportSingleTest({ kind: 'modality', record: savedRecord }, child, specialist, 'txt')}
            />

            <p className="text-[11px] text-slate-400">{DIAGNOSTIC_DISCLAIMER}</p>

            <div className="flex flex-wrap items-center justify-center gap-3">
              {onOpenHubReport && (
                <button
                  type="button"
                  onClick={onOpenHubReport}
                  className="btn-tactile h-11 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-display font-bold text-sm cursor-pointer"
                >
                  Сводный отчёт ребёнка
                </button>
              )}
              <button
                type="button"
                onClick={initAuditory}
                className="btn-tactile h-11 px-5 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] font-display font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Повторить
              </button>
              <button
                type="button"
                onClick={onExit}
                className="btn-tactile h-11 px-5 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-display font-bold text-sm cursor-pointer"
              >
                В кабинет
              </button>
            </div>
          </motion.div>
        )}
      </main>
    </div>
  );
}
