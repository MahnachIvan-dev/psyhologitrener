import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Brain,
  Briefcase,
  CheckCircle2,
  ClipboardList,
  Compass,
  Cpu,
  Database,
  Download,
  Edit3,
  FileSpreadsheet,
  FlaskConical,
  HeartHandshake,
  Plus,
  Sparkles,
  Stethoscope,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DiagnosticTestId, MemoryGameId } from '../../types';
import type { ChildProfile, KlimovSphere, SingleReportPayload, TemperamentType } from '../../types/psych';
import {
  DIAGNOSTIC_DISCLAIMER,
  KLIMOV_META,
  MODALITY_AGE_NORMS,
  TEMPERAMENT_INFO,
} from '../../data/psychTestsData';
import { usePsychStore } from '../../store/usePsychStore';
import { useAppStore } from '../../store/useAppStore';
import { buildComprehensiveSynthesis } from '../../utils/psychReportEngine';
import {
  downloadCabinetCsv,
  downloadFullDocReport,
  downloadFullHtmlReport,
  downloadFullTxtReport,
  downloadJsonBackup,
  exportSingleTest,
  printFullPdfReport,
} from '../../utils/exportReports';
import { sound } from '../../utils/sound';
import { EysenckQuadrantSvg } from '../diagnostics/TemperamentTest';
import { ReportExportBar } from '../diagnostics/ReportExportBar';

interface PsychologistHubPageProps {
  initialTab?: 'tests' | 'report' | 'archive';
  onLaunchDiagnostic: (id: DiagnosticTestId) => void;
  onLaunchMemoryGame: (id: MemoryGameId) => void;
}

type HubTab = 'tests' | 'report' | 'archive';

export function PsychologistHubPage({
  initialTab = 'tests',
  onLaunchDiagnostic,
  onLaunchMemoryGame,
}: PsychologistHubPageProps) {
  const {
    specialist,
    setSpecialist,
    children,
    activeChildId,
    setActiveChild,
    addChild,
    updateChild,
    deleteChild,
    emotionResults,
    modalityResults,
    temperamentResults,
    careerResults,
    thinkingResults,
    deleteResult,
    getBackupBundle,
    importBackupBundle,
  } = usePsychStore();

  const capacityTests = useAppStore((s) => s.capacityTests);

  const [tab, setTab] = useState<HubTab>(initialTab);
  const [showChildModal, setShowChildModal] = useState<'create' | 'edit' | null>(null);
  const [showSpecForm, setShowSpecForm] = useState(false);
  const [importMsg, setImportMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const child: ChildProfile = useMemo(
    () => children.find((c) => c.id === activeChildId) ?? children[0],
    [children, activeChildId]
  );

  // Modal form state
  const [fName, setFName] = useState('');
  const [fAge, setFAge] = useState(10);
  const [fGrade, setFGrade] = useState('');
  const [fGender, setFGender] = useState<ChildProfile['gender']>('unspecified');
  const [fReason, setFReason] = useState('');

  const openCreateModal = () => {
    setFName('');
    setFAge(10);
    setFGrade('4 класс');
    setFGender('unspecified');
    setFReason('Комплексная диагностика памяти, эмоций и способностей');
    setShowChildModal('create');
  };

  const openEditModal = () => {
    setFName(child.name);
    setFAge(child.ageYears);
    setFGrade(child.grade);
    setFGender(child.gender);
    setFReason(child.referralReason);
    setShowChildModal('edit');
  };

  const submitChildModal = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = fName.trim() || `Ребёнок #${children.length + 1}`;
    if (showChildModal === 'create') {
      addChild({
        name: trimmed,
        ageYears: fAge,
        grade: fGrade.trim(),
        gender: fGender,
        referralReason: fReason.trim(),
        psychologistNotes: '',
      });
    } else if (showChildModal === 'edit') {
      updateChild(child.id, {
        name: trimmed,
        ageYears: fAge,
        grade: fGrade.trim(),
        gender: fGender,
        referralReason: fReason.trim(),
      });
    }
    sound.match();
    setShowChildModal(null);
  };

  // Active child's latest records
  const childEmotion = useMemo(
    () => emotionResults.filter((r) => r.childId === child.id),
    [emotionResults, child.id]
  );
  const childModality = useMemo(
    () => modalityResults.filter((r) => r.childId === child.id),
    [modalityResults, child.id]
  );
  const childTemp = useMemo(
    () => temperamentResults.filter((r) => r.childId === child.id),
    [temperamentResults, child.id]
  );
  const childCareer = useMemo(
    () => careerResults.filter((r) => r.childId === child.id),
    [careerResults, child.id]
  );
  const childThinking = useMemo(
    () => thinkingResults.filter((r) => r.childId === child.id),
    [thinkingResults, child.id]
  );

  const latestEmotion = childEmotion[0];
  const latestModality = childModality[0];
  const latestTemp = childTemp[0];
  const latestCareer = childCareer[0];
  const latestThinking = childThinking[0];
  const latestCapacity = capacityTests[0];

  const dossier = useMemo(
    () => ({
      child,
      emotion: latestEmotion,
      modality: latestModality,
      temperament: latestTemp,
      career: latestCareer,
      thinking: latestThinking,
      capacity: latestCapacity,
    }),
    [child, latestEmotion, latestModality, latestTemp, latestCareer, latestThinking, latestCapacity]
  );

  const synthesis = useMemo(() => buildComprehensiveSynthesis(dossier), [dossier]);

  // All chronological protocols for active child
  const historyRows = useMemo(() => {
    const items: Array<{
      id: string;
      kind: SingleReportPayload['kind'];
      title: string;
      score: string;
      detail: string;
      timestamp: number;
      payload: SingleReportPayload;
    }> = [];
    childEmotion.forEach((r) =>
      items.push({
        id: r.id,
        kind: 'emotion',
        title: 'Эмоции и состояние',
        score: `${r.balanceIndex}/100`,
        detail: `${r.levelLabel} · тревожн. ${r.scales.anxiety}%`,
        timestamp: r.timestamp,
        payload: { kind: 'emotion', record: r },
      })
    );
    childModality.forEach((r) =>
      items.push({
        id: r.id,
        kind: 'modality',
        title: 'Каналы памяти (слух/зрение/образы)',
        score: `${r.overallIndex}%`,
        detail: `${r.dominantLabel} · Сл ${r.auditoryPct}% / Зр ${r.visualPct}% / Обр ${r.figurativePct}%`,
        timestamp: r.timestamp,
        payload: { kind: 'modality', record: r },
      })
    );
    childTemp.forEach((r) =>
      items.push({
        id: r.id,
        kind: 'temperament',
        title: 'Темперамент (Айзенк + Павлов)',
        score: TEMPERAMENT_INFO[r.primary].name,
        detail: `${r.label} · E=${r.extraversion}, N=${r.neuroticism}, L=${r.lieScale}`,
        timestamp: r.timestamp,
        payload: { kind: 'temperament', record: r },
      })
    );
    childCareer.forEach((r) =>
      items.push({
        id: r.id,
        kind: 'career',
        title: 'Профориентация и способности',
        score: r.hollandCode,
        detail: `${KLIMOV_META[r.topSphere].name} · топ: ${r.topProfessions[0]?.title ?? '—'}`,
        timestamp: r.timestamp,
        payload: { kind: 'career', record: r },
      })
    );
    childThinking.forEach((r) =>
      items.push({
        id: r.id,
        kind: 'thinking',
        title: 'Мышление, логика и Струп',
        score: `${r.cognitiveIndex}/100`,
        detail: `Лог ${r.verbalLogicPct}% · Матр ${r.visualMatrixPct}% · Струп ${r.stroopAccuracyPct}%`,
        timestamp: r.timestamp,
        payload: { kind: 'thinking', record: r },
      })
    );
    return items.sort((a, b) => b.timestamp - a.timestamp);
  }, [childEmotion, childModality, childTemp, childCareer, childThinking]);

  // Longitudinal dynamics chart (for repeated measurements)
  const dynamicsData = useMemo(() => {
    const pts: Array<{ ts: number; date: string; Эмоции?: number; Память?: number; Мышление?: number }> = [];
    childEmotion.forEach((r) =>
      pts.push({
        ts: r.timestamp,
        date: new Date(r.timestamp).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' }),
        Эмоции: r.balanceIndex,
      })
    );
    childModality.forEach((r) =>
      pts.push({
        ts: r.timestamp,
        date: new Date(r.timestamp).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' }),
        Память: r.overallIndex,
      })
    );
    childThinking.forEach((r) =>
      pts.push({
        ts: r.timestamp,
        date: new Date(r.timestamp).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' }),
        Мышление: r.cognitiveIndex,
      })
    );
    return pts.sort((a, b) => a.ts - b.ts);
  }, [childEmotion, childModality, childThinking]);

  // Cabinet-wide group statistics across all children
  const groupStats = useMemo(() => {
    const totalProtocols =
      emotionResults.length +
      modalityResults.length +
      temperamentResults.length +
      careerResults.length +
      thinkingResults.length;
    const avgEmo =
      emotionResults.length > 0
        ? Math.round(emotionResults.reduce((a, r) => a + r.balanceIndex, 0) / emotionResults.length)
        : null;
    const supportCount = children.filter((c) => {
      const e = emotionResults.find((r) => r.childId === c.id);
      return e && e.riskLevel === 'support';
    }).length;
    const avgAud =
      modalityResults.length > 0
        ? Math.round(modalityResults.reduce((a, r) => a + r.auditoryPct, 0) / modalityResults.length)
        : null;
    const avgFig =
      modalityResults.length > 0
        ? Math.round(modalityResults.reduce((a, r) => a + r.figurativePct, 0) / modalityResults.length)
        : null;
    return { totalProtocols, avgEmo, supportCount, avgAud, avgFig };
  }, [children, emotionResults, modalityResults, temperamentResults, careerResults, thinkingResults]);

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const res = importBackupBundle(parsed);
        setImportMsg({ ok: res.ok, text: res.message });
        if (res.ok) sound.match();
        else sound.wrong();
      } catch {
        setImportMsg({ ok: false, text: 'Ошибка чтения JSON-файла.' });
        sound.wrong();
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const BATTERY_CARDS = [
    {
      id: 'diag-emotion' as const,
      kind: 'diag' as const,
      title: 'Эмоции и состояние ребёнка',
      method: 'Люшер · Филлипс · Дембо-Рубинштейн',
      desc: 'Цветовая проекция настроения, тревожность, эмоциональная регуляция, утомляемость и лесенка самооценки.',
      minutes: 4,
      icon: HeartHandshake,
      grad: 'from-rose-500 to-amber-500',
      done: Boolean(latestEmotion),
      badge: latestEmotion ? `${latestEmotion.balanceIndex}/100 · ${latestEmotion.levelLabel}` : 'Не пройден',
    },
    {
      id: 'diag-modality' as const,
      kind: 'diag' as const,
      title: 'Каналы памяти: слух · зрение · образы',
      method: 'Лурия · Бернштейн · Пайвио (2×)',
      desc: '4 живых эксперимента: слова на слух (голос), абстрактные фигуры Canvas, яркие картинки + порядок и двойное кодирование.',
      minutes: 5,
      icon: Brain,
      grad: 'from-blue-600 to-cyan-500',
      done: Boolean(latestModality),
      badge: latestModality ? `${latestModality.overallIndex}% · ${latestModality.dominantLabel}` : 'Не пройден',
    },
    {
      id: 'diag-temperament' as const,
      kind: 'diag' as const,
      title: 'Темперамент и нервная система',
      method: 'Айзенк (EPQ-J) · Павлов · L-шкала',
      desc: 'Точные доли 4 типов, 2D-квадрант, сила/уравновешенность/подвижность ВНД и проверка искренности ответов.',
      minutes: 4,
      icon: Compass,
      grad: 'from-amber-500 to-orange-600',
      done: Boolean(latestTemp),
      badge: latestTemp ? latestTemp.label : 'Не пройден',
    },
    {
      id: 'diag-career' as const,
      kind: 'diag' as const,
      title: 'Профориентация и способности',
      method: 'Климов (ДДО) · Холланд · Гарднер',
      desc: '5 сфер деятельности, код RIASEC, 8 видов интеллекта, топ-8 профессий (с учётом памяти и темперамента!) и кружки.',
      minutes: 4,
      icon: Briefcase,
      grad: 'from-emerald-500 to-teal-600',
      done: Boolean(latestCareer),
      badge: latestCareer ? `Код ${latestCareer.hollandCode} · ${KLIMOV_META[latestCareer.topSphere].short}` : 'Не пройден',
    },
    {
      id: 'diag-thinking' as const,
      kind: 'diag' as const,
      title: 'Мышление, логика и внимание (Струп)',
      method: 'Аналогии · Матрицы Равена · Струп',
      desc: 'Словесно-логическое и наглядно-образное мышление плюс тест Струпа с замером реакции (мс) и импульсивности.',
      minutes: 4,
      icon: Cpu,
      grad: 'from-violet-600 to-indigo-600',
      done: Boolean(latestThinking),
      badge: latestThinking ? `${latestThinking.cognitiveIndex}/100 · имп. ${latestThinking.impulsivityFlag}` : 'Не пройден',
    },
    {
      id: 'memory-test' as const,
      kind: 'memory' as const,
      title: 'Объём кратковременной памяти',
      method: 'Закон Миллера (7±2) · 10 слов Лурия',
      desc: 'Количественный объём зрительной сетки, слов столбиком и ряда цифр в сравнении с возрастной нормой.',
      minutes: 3,
      icon: FlaskConical,
      grad: 'from-indigo-600 to-blue-600',
      done: Boolean(latestCapacity),
      badge: latestCapacity ? `${latestCapacity.totalScore}/100 · Миллер ${latestCapacity.millerIndex}` : 'Не пройден',
    },
  ];

  const modalityChartData = useMemo(() => {
    if (!latestModality) return [];
    const n = MODALITY_AGE_NORMS[latestModality.ageGroup];
    return [
      { name: 'Слух', Ребёнок: latestModality.auditoryPct, Норма: n.auditory },
      { name: 'Зрение', Ребёнок: latestModality.visualPct, Норма: n.visual },
      { name: 'Образы', Ребёнок: latestModality.figurativePct, Норма: n.figurative },
      { name: 'Комбо', Ребёнок: latestModality.combinedPct, Норма: n.combined },
    ];
  }, [latestModality]);

  const emotionChartData = useMemo(() => {
    if (!latestEmotion) return [];
    return [
      { name: 'Фон', val: latestEmotion.scales.mood, fill: '#10b981' },
      { name: 'Тревожн.', val: latestEmotion.scales.anxiety, fill: '#ef4444' },
      { name: 'Регуляция', val: latestEmotion.scales.regulation, fill: '#2563eb' },
      { name: 'Энергия', val: latestEmotion.scales.energy, fill: '#06b6d4' },
      { name: 'Самооц.', val: latestEmotion.selfEsteem.average, fill: '#8b5cf6' },
    ];
  }, [latestEmotion]);

  const careerRadarData = useMemo(() => {
    if (!latestCareer) return [];
    return (Object.keys(KLIMOV_META) as KlimovSphere[]).map((k) => ({
      sphere: KLIMOV_META[k].short,
      score: latestCareer.klimov[k],
    }));
  }, [latestCareer]);

  return (
    <div className="min-h-screen bg-vania-grid pb-24 lg:pb-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 space-y-6">
        {/* ==================== HEADER & ACTIVE CHILD CARD ==================== */}
        <div className="rounded-3xl bg-[#090d16] text-white border border-white/10 p-6 sm:p-8 shadow-2xl relative overflow-hidden space-y-6">
          <div className="absolute -right-24 -top-24 w-80 h-80 rounded-full bg-indigo-600/25 blur-3xl pointer-events-none" />
          <div className="absolute -left-20 -bottom-24 w-72 h-72 rounded-full bg-emerald-600/15 blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/25 border border-indigo-400/30 text-indigo-200 text-xs font-extrabold uppercase tracking-wider">
                <Stethoscope className="w-3.5 h-3.5" />
                Кабинет детского психолога · 6–15 лет
              </span>
              <h1 className="font-display font-black text-2xl sm:text-4xl">
                Психодиагностика, профориентация и отчёты
              </h1>
              <p className="text-sm text-slate-300 leading-relaxed">
                Эмоциональное состояние, слуховая / зрительная / образная память, темперамент,
                мышление (Струп + матрицы) и выбор профессии — с автоматическим заключением и
                сохранением в <strong>PDF, Word (.doc), HTML, Excel (.csv), TXT и JSON</strong>.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowSpecForm((v) => !v)}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/18 border border-white/15 text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <UserCheck className="w-4 h-4 text-emerald-300" />
              {specialist.psychologistName ? specialist.psychologistName : 'Указать ФИО психолога'}
            </button>
          </div>

          {showSpecForm && (
            <div className="relative z-10 grid sm:grid-cols-2 gap-3 rounded-2xl bg-white/8 border border-white/15 p-4 text-xs">
              <div>
                <label className="block text-white/60 font-bold mb-1">
                  ФИО педагога-психолога (печатается в отчётах):
                </label>
                <input
                  type="text"
                  value={specialist.psychologistName}
                  onChange={(e) => setSpecialist({ psychologistName: e.target.value })}
                  placeholder="Напр.: Иванова Анна Сергеевна"
                  className="w-full h-10 px-3 rounded-xl bg-slate-900/90 border border-white/20 text-white focus:outline-none focus:border-indigo-400"
                />
              </div>
              <div>
                <label className="block text-white/60 font-bold mb-1">
                  Школа / центр / кабинет:
                </label>
                <input
                  type="text"
                  value={specialist.organization}
                  onChange={(e) => setSpecialist({ organization: e.target.value })}
                  placeholder="Напр.: Гимназия №12 · Психологическая служба"
                  className="w-full h-10 px-3 rounded-xl bg-slate-900/90 border border-white/20 text-white focus:outline-none focus:border-indigo-400"
                />
              </div>
            </div>
          )}

          {/* Active Child Selector Row */}
          <div className="relative z-10 rounded-2xl bg-white/7 border border-white/12 p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center font-display font-black text-lg">
                {child.name.slice(0, 1).toUpperCase()}
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-white/55">
                  Активная карточка ребёнка ({children.length} в базе)
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-0.5">
                  <select
                    value={child.id}
                    onChange={(e) => {
                      sound.tap();
                      setActiveChild(e.target.value);
                    }}
                    className="bg-slate-900 border border-white/20 rounded-xl px-3 py-1.5 font-display font-bold text-sm text-white focus:outline-none cursor-pointer"
                  >
                    {children.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.ageYears} лет{c.grade ? `, ${c.grade}` : ''})
                      </option>
                    ))}
                  </select>
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 text-xs font-mono-num font-bold">
                    {synthesis.completedCount} / {synthesis.totalBatteryCount} тестов
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openEditModal}
                className="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Изменить
              </button>
              <button
                type="button"
                onClick={openCreateModal}
                className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Новый ребёнок
              </button>
              {children.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`Удалить карточку «${child.name}» и все её протоколы?`)) {
                      deleteChild(child.id);
                    }
                  }}
                  className="h-9 w-9 rounded-xl bg-rose-500/20 hover:bg-rose-600 text-rose-200 flex items-center justify-center cursor-pointer"
                  title="Удалить карточку"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Battery Completion Progress */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex-1 min-w-[200px] space-y-1">
              <div className="flex justify-between text-xs font-bold text-white/70">
                <span>Полнота комплексного обследования</span>
                <span className="font-mono-num">
                  {Math.round((synthesis.completedCount / synthesis.totalBatteryCount) * 100)}%
                </span>
              </div>
              <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-cyan-400 to-indigo-400 transition-all"
                  style={{
                    width: `${(synthesis.completedCount / synthesis.totalBatteryCount) * 100}%`,
                  }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                sound.tap();
                downloadFullDocReport(dossier, specialist);
              }}
              className="h-10 px-4 rounded-xl bg-white text-slate-950 hover:bg-blue-50 font-display font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4 text-blue-600" />
              Скачать заключение (.doc)
            </button>
          </div>
        </div>

        {/* ==================== TABS ==================== */}
        <div className="flex flex-wrap gap-2 p-1.5 rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] w-fit shadow-xs">
          {(
            [
              ['tests', 'Диагностические тесты (6)', ClipboardList],
              ['report', 'Сводная аналитика и заключение', BarChart3],
              ['archive', `История, статистика и файлы (${historyRows.length})`, Database],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                sound.tap();
                setTab(id);
              }}
              className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-display font-bold inline-flex items-center gap-2 transition cursor-pointer ${
                tab === id
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950 shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-[var(--surface-subtle)]'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>

        {/* ==================== TAB 1: 6 DIAGNOSTIC TESTS ==================== */}
        {tab === 'tests' && (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {BATTERY_CARDS.map((card, i) => {
              const Icon = card.icon;
              return (
                <motion.div
                  key={card.id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04 }}
                  className="group rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] hover:border-indigo-400 p-6 shadow-sm hover:shadow-xl transition-all flex flex-col justify-between gap-5"
                >
                  <div className="space-y-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div
                        className={`w-13 h-13 rounded-2xl bg-gradient-to-br ${card.grad} text-white flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform`}
                      >
                        <Icon className="w-6 h-6" />
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold inline-flex items-center gap-1 ${
                          card.done
                            ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                            : 'bg-[var(--surface-subtle)] text-slate-500'
                        }`}
                      >
                        {card.done && <CheckCircle2 className="w-3 h-3" />}
                        ~{card.minutes} мин
                      </span>
                    </div>

                    <div>
                      <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">
                        {card.method}
                      </div>
                      <h2 className="font-display font-black text-xl mt-0.5 leading-snug">
                        {card.title}
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                        {card.desc}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3 pt-3 border-t border-[var(--border-subtle)]">
                    <div className="text-xs font-bold truncate text-slate-500 dark:text-slate-400">
                      Статус: <strong className="text-slate-800 dark:text-white">{card.badge}</strong>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        card.kind === 'diag'
                          ? onLaunchDiagnostic(card.id)
                          : onLaunchMemoryGame(card.id)
                      }
                      className={`btn-tactile w-full h-11 rounded-2xl bg-gradient-to-r ${card.grad} text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer`}
                    >
                      {card.done ? 'Пройти повторно' : 'Запустить тест'}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* ==================== TAB 2: COMPREHENSIVE REPORT & CHARTS ==================== */}
        {tab === 'report' && (
          <div className="space-y-6">
            {/* Master Export Toolbar */}
            <ReportExportBar
              label={`Экспорт полного заключения (${child.name}):`}
              onPdf={() => printFullPdfReport(dossier, specialist)}
              onDoc={() => downloadFullDocReport(dossier, specialist)}
              onHtml={() => downloadFullHtmlReport(dossier, specialist)}
              onTxt={() => downloadFullTxtReport(dossier, specialist)}
            />

            {/* 6 KPI Tiles */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                {
                  label: 'Эмоции',
                  val: latestEmotion ? `${latestEmotion.balanceIndex}/100` : '—',
                  sub: latestEmotion ? latestEmotion.levelLabel : 'нет данных',
                  cls: 'text-rose-600 dark:text-rose-400',
                },
                {
                  label: 'Каналы памяти',
                  val: latestModality ? `${latestModality.overallIndex}%` : '—',
                  sub: latestModality ? latestModality.dominantLabel : 'нет данных',
                  cls: 'text-blue-600 dark:text-blue-400',
                },
                {
                  label: 'Объём (Миллер)',
                  val: latestCapacity ? `${latestCapacity.totalScore}/100` : '—',
                  sub: latestCapacity ? `индекс ${latestCapacity.millerIndex}` : 'нет данных',
                  cls: 'text-indigo-600 dark:text-indigo-400',
                },
                {
                  label: 'Темперамент',
                  val: latestTemp ? TEMPERAMENT_INFO[latestTemp.primary].name : '—',
                  sub: latestTemp ? `E=${latestTemp.extraversion} · N=${latestTemp.neuroticism}` : 'нет данных',
                  cls: 'text-amber-600 dark:text-amber-400',
                },
                {
                  label: 'Мышление',
                  val: latestThinking ? `${latestThinking.cognitiveIndex}/100` : '—',
                  sub: latestThinking ? `имп.: ${latestThinking.impulsivityFlag}` : 'нет данных',
                  cls: 'text-violet-600 dark:text-violet-400',
                },
                {
                  label: 'Проф-код',
                  val: latestCareer ? latestCareer.hollandCode : '—',
                  sub: latestCareer ? KLIMOV_META[latestCareer.topSphere].short : 'нет данных',
                  cls: 'text-emerald-600 dark:text-emerald-400',
                },
              ].map((k) => (
                <div
                  key={k.label}
                  className="rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-4 shadow-xs"
                >
                  <div className="text-[10px] font-extrabold uppercase text-slate-400">{k.label}</div>
                  <div className={`font-display font-black text-xl mt-1 truncate ${k.cls}`}>{k.val}</div>
                  <div className="text-[11px] text-slate-500 truncate mt-0.5">{k.sub}</div>
                </div>
              ))}
            </div>

            {/* Executive Summary + Cross-Test Hypotheses */}
            <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 space-y-4 shadow-sm">
              <h2 className="font-display font-black text-xl flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-indigo-500" />
                Интегральное заключение по профилю
              </h2>
              <p className="text-sm sm:text-base text-slate-700 dark:text-slate-200 leading-relaxed">
                {synthesis.executiveSummary}
              </p>

              {synthesis.flags.length > 0 && (
                <div className="grid md:grid-cols-2 gap-3 pt-1">
                  {synthesis.flags.map((flag, i) => (
                    <div
                      key={i}
                      className={`rounded-2xl border p-4 text-xs space-y-1 ${
                        flag.type === 'warning'
                          ? 'bg-amber-50 dark:bg-amber-500/12 border-amber-300 dark:border-amber-500/40'
                          : flag.type === 'strength'
                            ? 'bg-emerald-50 dark:bg-emerald-500/12 border-emerald-300 dark:border-emerald-500/40'
                            : 'bg-blue-50 dark:bg-blue-500/12 border-blue-300 dark:border-blue-500/40'
                      }`}
                    >
                      <div className="font-display font-extrabold text-sm flex items-center gap-1.5">
                        {flag.type === 'warning' && <AlertTriangle className="w-4 h-4 text-amber-600" />}
                        {flag.type === 'strength' && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                        {flag.title}
                      </div>
                      <p className="text-slate-700 dark:text-slate-200 leading-relaxed">{flag.detail}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Interactive Charts Grid */}
            <div className="grid lg:grid-cols-2 gap-5">
              {/* 4-Modality Memory Chart */}
              <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-extrabold text-base">
                    Слуховая · Зрительная · Образная память
                  </h3>
                  <button
                    type="button"
                    onClick={() => onLaunchDiagnostic('diag-modality')}
                    className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                  >
                    {latestModality ? 'Повторить' : 'Пройти →'}
                  </button>
                </div>
                {latestModality ? (
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={modalityChartData} barGap={6}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                        <XAxis dataKey="name" tick={{ fontSize: 11, fontWeight: 700 }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar dataKey="Ребёнок" fill="#2563eb" radius={[8, 8, 0, 0]} />
                        <Bar dataKey="Норма" fill="#94a3b8" radius={[8, 8, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 py-14 text-center">
                    Пройдите тест «Каналы памяти», чтобы увидеть сравнение слуха, зрения и образов.
                  </p>
                )}
              </div>

              {/* Emotion & Self-Esteem Chart */}
              <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-extrabold text-base">
                    Эмоциональный профиль и самооценка
                  </h3>
                  <button
                    type="button"
                    onClick={() => onLaunchDiagnostic('diag-emotion')}
                    className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                  >
                    {latestEmotion ? 'Повторить' : 'Пройти →'}
                  </button>
                </div>
                {latestEmotion ? (
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={emotionChartData}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                        <XAxis dataKey="name" tick={{ fontSize: 11, fontWeight: 700 }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                        <Tooltip formatter={(v: number) => [`${v}%`, 'Уровень']} />
                        <Bar dataKey="val" radius={[8, 8, 0, 0]}>
                          {emotionChartData.map((e) => (
                            <Cell key={e.name} fill={e.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 py-14 text-center">
                    Пройдите тест «Эмоции и состояние», чтобы увидеть тревожность, ресурс и самооценку.
                  </p>
                )}
              </div>

              {/* Temperament Eysenck Quadrant */}
              <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-extrabold text-base">
                    Квадрант темперамента (Айзенк)
                  </h3>
                  <button
                    type="button"
                    onClick={() => onLaunchDiagnostic('diag-temperament')}
                    className="text-xs font-bold text-amber-600 hover:underline cursor-pointer"
                  >
                    {latestTemp ? 'Повторить' : 'Пройти →'}
                  </button>
                </div>
                {latestTemp ? (
                  <div className="grid sm:grid-cols-2 gap-4 items-center">
                    <EysenckQuadrantSvg
                      extraversion={latestTemp.extraversion}
                      neuroticism={latestTemp.neuroticism}
                      className="w-full max-w-[210px] mx-auto"
                    />
                    <div className="space-y-2 text-xs">
                      <div className="font-display font-extrabold text-sm">{latestTemp.label}</div>
                      {(['sanguine', 'choleric', 'phlegmatic', 'melancholic'] as TemperamentType[]).map((t) => (
                        <div key={t} className="flex justify-between items-center">
                          <span>{TEMPERAMENT_INFO[t].emoji} {TEMPERAMENT_INFO[t].name}</span>
                          <span className="font-mono-num font-bold">{latestTemp.shares[t]}%</span>
                        </div>
                      ))}
                      <div className="pt-2 border-t border-[var(--border-subtle)] text-[11px] text-slate-500">
                        L-шкала: <strong>{latestTemp.lieScale}%</strong>
                        {latestTemp.lieWarning ? ' (⚠️ повышена)' : ' (норма)'}
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 py-14 text-center">
                    Пройдите тест темперамента для построения 2D-профиля нервной системы.
                  </p>
                )}
              </div>

              {/* Klimov Radar */}
              <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-extrabold text-base">
                    Профиль интересов (Е. А. Климов)
                  </h3>
                  <button
                    type="button"
                    onClick={() => onLaunchDiagnostic('diag-career')}
                    className="text-xs font-bold text-emerald-600 hover:underline cursor-pointer"
                  >
                    {latestCareer ? 'Повторить' : 'Пройти →'}
                  </button>
                </div>
                {latestCareer ? (
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart data={careerRadarData} outerRadius="68%">
                        <PolarGrid stroke="rgba(148,163,184,0.35)" />
                        <PolarAngleAxis dataKey="sphere" tick={{ fontSize: 11, fontWeight: 700 }} />
                        <Radar dataKey="score" stroke="#059669" fill="#10b981" fillOpacity={0.3} strokeWidth={2.5} />
                        <Tooltip formatter={(v: number) => [`${v}%`, 'Склонность']} />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 py-14 text-center">
                    Пройдите тест профориентации для радара способностей и подбора профессий.
                  </p>
                )}
              </div>
            </div>

            {/* Dynamics Chart if >= 2 tests */}
            {dynamicsData.length >= 2 && (
              <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 space-y-2">
                <h3 className="font-display font-extrabold text-base">
                  Динамика показателей (повторные замеры)
                </h3>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={dynamicsData}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Line type="monotone" dataKey="Эмоции" stroke="#e11d48" strokeWidth={2.5} connectNulls />
                      <Line type="monotone" dataKey="Память" stroke="#2563eb" strokeWidth={2.5} connectNulls />
                      <Line type="monotone" dataKey="Мышление" stroke="#7c3aed" strokeWidth={2.5} connectNulls />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Synergetic Professions */}
            {synthesis.synergeticProfessions.length > 0 && (
              <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 space-y-4">
                <div>
                  <h3 className="font-display font-extrabold text-lg">
                    🎯 Топ-6 профессий и кружков (синергия интересов + памяти + темперамента)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Процент совпадения автоматически пересчитан с учётом всех пройденных методик
                  </p>
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {synthesis.synergeticProfessions.slice(0, 6).map((p) => (
                    <div
                      key={p.id}
                      className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] p-4 space-y-1.5"
                    >
                      <div className="flex justify-between gap-2 items-start">
                        <span className="font-display font-bold text-sm">
                          {p.emoji} {p.title}
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-600 text-white font-mono-num text-xs font-black">
                          {p.matchPct}%
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{p.shortDesc}</p>
                      <div className="text-[11px] text-slate-500">
                        <strong>Кружок ({child.ageGroup}):</strong> {p.clubsByAge[child.ageGroup]}
                      </div>
                      <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                        {p.reasonTags.join(' · ')}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 3-Column Actionable Recommendations */}
            <div className="grid lg:grid-cols-3 gap-4 text-xs">
              <div className="rounded-3xl bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/30 p-5 space-y-2">
                <h3 className="font-display font-black text-sm text-blue-800 dark:text-blue-200">
                  🩺 Детскому психологу
                </h3>
                <ul className="list-disc pl-4 space-y-1.5 leading-relaxed">
                  {(synthesis.psychologistPlan.length
                    ? synthesis.psychologistPlan
                    : ['Пройдите хотя бы один тест для получения протокола сопровождения.']
                  ).map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-3xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 p-5 space-y-2">
                <h3 className="font-display font-black text-sm text-emerald-800 dark:text-emerald-200">
                  👨‍👩‍👧 Родителям
                </h3>
                <ul className="list-disc pl-4 space-y-1.5 leading-relaxed">
                  {(synthesis.parentGuide.length
                    ? synthesis.parentGuide
                    : ['После прохождения тестов здесь появятся тёплые практические советы для семьи.']
                  ).map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-3xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 p-5 space-y-2">
                <h3 className="font-display font-black text-sm text-amber-800 dark:text-amber-200">
                  🏫 Педагогам и школе
                </h3>
                <ul className="list-disc pl-4 space-y-1.5 leading-relaxed">
                  {(synthesis.teacherGuide.length
                    ? synthesis.teacherGuide
                    : ['Здесь сформируются рекомендации по подаче материала и темпу уроков.']
                  ).map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Study Playbook + 4-Week Plan */}
            <div className="grid lg:grid-cols-2 gap-5">
              <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 space-y-3">
                <h3 className="font-display font-extrabold text-base">
                  📚 Как именно этому ребёнку легче учиться
                </h3>
                <div className="space-y-2.5 text-xs">
                  {synthesis.howToStudy.map((h) => (
                    <div key={h.subject} className="rounded-2xl bg-[var(--surface-subtle)] p-3.5">
                      <div className="font-display font-bold text-sm">{h.subject}</div>
                      <p className="text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">{h.strategy}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 space-y-3">
                <h3 className="font-display font-extrabold text-base">
                  🗓️ План сопровождения на 4 недели
                </h3>
                <div className="space-y-2.5 text-xs">
                  {synthesis.weeklyPlan.map((w) => (
                    <div key={w.week} className="rounded-2xl bg-[var(--surface-subtle)] p-3.5 space-y-0.5">
                      <div className="font-display font-bold text-sm text-indigo-600 dark:text-indigo-400">
                        {w.week}
                      </div>
                      <div><strong>Фокус:</strong> {w.focus}</div>
                      <div><strong>VANIA:</strong> {w.vaniaTools}</div>
                      <div className="text-slate-500"><strong>Вне экрана:</strong> {w.offlinePractice}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Editable Clinical Notes */}
            <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 space-y-2.5">
              <label className="font-display font-extrabold text-base block">
                ✍️ Заметки и очное наблюдение детского психолога (автосохраняются и попадают в Word/PDF/HTML/CSV)
              </label>
              <textarea
                rows={4}
                value={child.psychologistNotes}
                onChange={(e) => updateChild(child.id, { psychologistNotes: e.target.value })}
                placeholder="Поведение во время тестирования, контактность, эмоциональные реакции, темп, соматические жалобы, рекомендации по повторной встрече…"
                className="w-full rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] p-4 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">{DIAGNOSTIC_DISCLAIMER}</p>
          </div>
        )}

        {/* ==================== TAB 3: ARCHIVE, GROUP STATS & EXPORT ==================== */}
        {tab === 'archive' && (
          <div className="space-y-6">
            {/* Group Analytics across ALL children */}
            <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display font-extrabold text-lg flex items-center gap-2">
                    <Users className="w-5 h-5 text-indigo-500" />
                    Сводная статистика кабинета / класса
                  </h2>
                  <p className="text-xs text-slate-500">
                    Агрегированные показатели по всем карточкам детей в этом браузере
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      sound.tap();
                      downloadCabinetCsv(getBackupBundle());
                    }}
                    className="btn-tactile h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    Excel-таблица (.csv)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sound.tap();
                      downloadJsonBackup(getBackupBundle());
                    }}
                    className="btn-tactile h-10 px-4 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    Резервная копия (.json)
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="btn-tactile h-10 px-4 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    Импорт (.json)
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleImportJson}
                    className="hidden"
                  />
                </div>
              </div>

              {importMsg && (
                <div
                  className={`rounded-xl px-4 py-2.5 text-xs font-bold ${
                    importMsg.ok
                      ? 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                      : 'bg-rose-50 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {importMsg.text}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
                <div className="rounded-2xl bg-[var(--surface-subtle)] p-3.5">
                  <div className="font-mono-num font-black text-2xl">{children.length}</div>
                  <div className="text-[11px] font-bold text-slate-500">Карточек детей</div>
                </div>
                <div className="rounded-2xl bg-[var(--surface-subtle)] p-3.5">
                  <div className="font-mono-num font-black text-2xl">{groupStats.totalProtocols}</div>
                  <div className="text-[11px] font-bold text-slate-500">Всего протоколов</div>
                </div>
                <div className="rounded-2xl bg-[var(--surface-subtle)] p-3.5">
                  <div className="font-mono-num font-black text-2xl text-emerald-600">
                    {groupStats.avgEmo !== null ? `${groupStats.avgEmo}/100` : '—'}
                  </div>
                  <div className="text-[11px] font-bold text-slate-500">Ср. эмоц. индекс</div>
                </div>
                <div className="rounded-2xl bg-[var(--surface-subtle)] p-3.5">
                  <div className="font-mono-num font-black text-2xl text-blue-600">
                    {groupStats.avgAud !== null ? `${groupStats.avgAud}% / ${groupStats.avgFig}%` : '—'}
                  </div>
                  <div className="text-[11px] font-bold text-slate-500">Ср. слух / образы</div>
                </div>
                <div className="rounded-2xl bg-[var(--surface-subtle)] p-3.5">
                  <div className="font-mono-num font-black text-2xl text-rose-600">
                    {groupStats.supportCount}
                  </div>
                  <div className="text-[11px] font-bold text-slate-500">Зона поддержки</div>
                </div>
              </div>
            </div>

            {/* Active Child's Chronological Protocols */}
            <div className="rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 space-y-4">
              <h3 className="font-display font-extrabold text-lg">
                Протоколы ребёнка «{child.name}» ({historyRows.length})
              </h3>
              {historyRows.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-10">
                  У этого ребёнка пока нет пройденных протоколов. Перейдите во вкладку
                  «Диагностические тесты» и запустите первую методику!
                </p>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {historyRows.map((row) => (
                    <div
                      key={row.id}
                      className="py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm"
                    >
                      <div className="min-w-0">
                        <div className="font-display font-bold flex items-center gap-2 flex-wrap">
                          <span>{row.title}</span>
                          <span className="px-2 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 font-mono-num text-xs font-extrabold">
                            {row.score}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {new Date(row.timestamp).toLocaleString('ru-RU')} · {row.detail}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => exportSingleTest(row.payload, child, specialist, 'pdf')}
                          className="px-2.5 py-1.5 rounded-lg bg-[var(--surface-subtle)] text-[11px] font-bold hover:bg-slate-900 hover:text-white transition cursor-pointer"
                        >
                          PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => exportSingleTest(row.payload, child, specialist, 'doc')}
                          className="px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 text-[11px] font-bold hover:bg-blue-600 hover:text-white transition cursor-pointer"
                        >
                          Word
                        </button>
                        <button
                          type="button"
                          onClick={() => exportSingleTest(row.payload, child, specialist, 'html')}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold hover:bg-emerald-600 hover:text-white transition cursor-pointer"
                        >
                          HTML
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            sound.popBack();
                            deleteResult(row.kind, row.id);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="Удалить протокол"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ==================== CREATE / EDIT CHILD MODAL ==================== */}
      <AnimatePresence>
        {showChildModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setShowChildModal(null)}
          >
            <motion.form
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={submitChildModal}
              className="w-full max-w-md rounded-3xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display font-black text-xl">
                  {showChildModal === 'create' ? 'Новая карточка ребёнка' : 'Редактировать карточку'}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowChildModal(null)}
                  className="p-1.5 rounded-lg hover:bg-[var(--surface-subtle)] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3 text-sm">
                <div>
                  <label className="text-xs font-bold text-slate-500 block mb-1">
                    Имя / ФИО или анонимный код:
                  </label>
                  <input
                    type="text"
                    required
                    value={fName}
                    onChange={(e) => setFName(e.target.value)}
                    placeholder="Напр.: Максим К. или Ученик 4А-12"
                    className="w-full h-11 px-3.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="text-xs font-bold text-slate-500 block mb-1">Возраст:</label>
                    <input
                      type="number"
                      min={6}
                      max={15}
                      value={fAge}
                      onChange={(e) => setFAge(Number(e.target.value))}
                      className="w-full h-11 px-3 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] font-mono-num font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-500 block mb-1">Класс:</label>
                    <input
                      type="text"
                      value={fGrade}
                      onChange={(e) => setFGrade(e.target.value)}
                      placeholder="4А"
                      className="w-full h-11 px-3 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-500 block mb-1">Пол:</label>
                    <select
                      value={fGender}
                      onChange={(e) => setFGender(e.target.value as ChildProfile['gender'])}
                      className="w-full h-11 px-2 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-xs font-bold"
                    >
                      <option value="unspecified">—</option>
                      <option value="boy">Мальчик</option>
                      <option value="girl">Девочка</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500 block mb-1">
                    Запрос / повод диагностики:
                  </label>
                  <input
                    type="text"
                    value={fReason}
                    onChange={(e) => setFReason(e.target.value)}
                    placeholder="Напр.: профориентация, адаптация, трудности с заучиванием"
                    className="w-full h-11 px-3.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowChildModal(null)}
                  className="h-10 px-4 rounded-xl bg-[var(--surface-subtle)] font-display font-bold text-xs cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  className="btn-tactile h-10 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-display font-bold text-xs cursor-pointer"
                >
                  Сохранить
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
