import type { CapacityTestRecord, ExactAgeGroup } from '../types';
import type {
  CareerTestRecord,
  ChildProfile,
  EmotionTestRecord,
  HollandCode,
  KlimovSphere,
  MemoryChannel,
  ModalityMemoryRecord,
  ProfessionMatch,
  TemperamentTestRecord,
  ThinkingTestRecord,
} from '../types/psych';
import {
  DIAGNOSTIC_DISCLAIMER,
  HOLLAND_META,
  KLIMOV_META,
  MODALITY_AGE_NORMS,
  MOOD_COLORS,
  PROFESSIONS_CATALOG,
  TEMPERAMENT_INFO,
} from '../data/psychTestsData';

/** Converts a 0..100 score into a pediatric psychologist 1..9 stanine & label */
export function scoreToStanine(pct: number): { stanine: number; band: string } {
  const s = Math.max(1, Math.min(9, Math.round(1 + (pct / 100) * 8)));
  if (s >= 8) return { stanine: s, band: 'Высокий уровень (выше нормы)' };
  if (s >= 6) return { stanine: s, band: 'Выше среднего / уверенная норма' };
  if (s >= 4) return { stanine: s, band: 'Возрастная норма' };
  if (s >= 2) return { stanine: s, band: 'Ниже среднего (зона внимания)' };
  return { stanine: 1, band: 'Низкий уровень (требуется поддержка)' };
}

export interface TestConclusion {
  headline: string;
  kidSummary: string;
  psychologistSummary: string;
  keyFindings: string[];
  psychologistRecs: string[];
  parentRecs: string[];
  teacherRecs: string[];
}

// ============================================================================
// 1. EMOTION TEST INTERPRETATION
// ============================================================================

export function interpretEmotion(rec: EmotionTestRecord): TestConclusion {
  const firstColor = MOOD_COLORS.find((c) => c.id === rec.colorOrder[0]);
  const secondColor = MOOD_COLORS.find((c) => c.id === rec.colorOrder[1]);
  const lastColor = MOOD_COLORS.find((c) => c.id === rec.colorOrder[rec.colorOrder.length - 1]);

  const findings: string[] = [
    `Индекс эмоционального благополучия: ${rec.balanceIndex}/100 (${rec.levelLabel}).`,
    `Эмоциональный фон: ${rec.scales.mood}%, тревожность: ${rec.scales.anxiety}%, саморегуляция: ${rec.scales.regulation}%, энергетический ресурс: ${rec.scales.energy}%.`,
    `Самооценка по Дембо-Рубинштейн: ${rec.selfEsteem.average}/100 (${rec.selfEsteem.profileLabel}) — ум ${rec.selfEsteem.intellect}, смелость ${rec.selfEsteem.confidence}, дружба ${rec.selfEsteem.friendship}, счастье ${rec.selfEsteem.happiness}.`,
  ];
  if (firstColor && lastColor) {
    findings.push(
      `Цветовой выбор: предпочтены «${firstColor.name}»${secondColor ? ` и «${secondColor.name}»` : ''} (${firstColor.meaningFirst}); отвергнут «${lastColor.name}» (${lastColor.meaningLast}).`
    );
  }

  const psychRecs: string[] = [];
  const parentRecs: string[] = [];
  const teacherRecs: string[] = [];

  if (rec.scales.anxiety >= 62) {
    psychRecs.push(
      'Провести углублённую диагностику школьной/социальной тревожности (беседа, проективный рисунок «Я в школе» / «Кактус»). Обучить техникам заземления («5-4-3-2-1») и квадратному дыханию 4-4-4-4.'
    );
    parentRecs.push(
      'Снизьте оценочное давление дома. Обсуждайте ошибки как полезный опыт («Что помогло бы в следующий раз?»), введите спокойный вечерний ритуал перед сном без гаджетов за 40 минут.'
    );
    teacherRecs.push(
      'Предупреждайте о вызове к доске заранее, разрешите начинать ответ с места или в паре. Избегайте публичного сравнения с другими учениками.'
    );
  } else {
    psychRecs.push(
      'Уровень тревожности находится в адаптивном диапазоне. Поддерживать позитивный опыт публичных выступлений и самостоятельности.'
    );
    parentRecs.push(
      'Продолжайте поддерживать открытый диалог о чувствах: спрашивайте вечером не только «какие оценки?», но и «что сегодня порадовало, а что удивило?».'
    );
    teacherRecs.push(
      'Оптимально вовлекать ребёнка в групповые обсуждения и посильные ответственные поручения.'
    );
  }

  if (rec.scales.energy <= 45) {
    psychRecs.push(
      'Выявлены признаки сниженного энергетического ресурса / астенизации. Оценить режим сна, учебную и кружковую нагрузку; при сохранении жалоб на соматику (головные боли, боли в животе) — рекомендовать консультацию педиатра.'
    );
    parentRecs.push(
      'Проверьте режим сна (для 6–11 лет норма 9,5–11 часов, для 12–15 лет — 8,5–9,5 часов) и прогулок. По возможности временно сократите второстепенные кружки и добавьте «ничегонеделание» 30–40 мин в день.'
    );
    teacherRecs.push(
      'Соблюдать дозированный темп нагрузки, давать микропаузы каждые 15–20 минут, учитывать снижение продуктивности к последним урокам.'
    );
  }

  if (rec.scales.regulation <= 50) {
    psychRecs.push(
      'Включить в программу занятия по развитию эмоционального интеллекта и саморегуляции: «термометр эмоций», словарь чувств, ролевое проигрывание конфликтных ситуаций.'
    );
    parentRecs.push(
      'Называйте чувства ребёнка вслух («Вижу, ты сейчас очень злишься, потому что не получилось»). Сначала контейнирование эмоций, потом разбор правил.'
    );
  }

  if (rec.selfEsteem.profileLabel === 'заниженная') {
    psychRecs.push(
      'Заниженная самооценка по Дембо-Рубинштейн — маркер риска школьной дезадаптации. Рекомендован «дневник маленьких побед» и ситуации гарантированного успеха.'
    );
    parentRecs.push(
      'Хвалите конкретно за усилия и процесс, а не общими словами («Ты не сдался на третьей задаче — это круто!»).'
    );
  } else if (rec.selfEsteem.profileLabel === 'завышенная') {
    psychRecs.push(
      'Очень высокие отметки на шкале самооценки (возможно защитное завышение или возрастная норма для 6–8 лет). Сопоставить с очным наблюдением реакции на неуспех.'
    );
  }

  if (rec.scales.mood <= 45) {
    psychRecs.push(
      'Сниженный эмоциональный фон требует обязательной индивидуальной поддерживающей беседы детского психолога в спокойной обстановке и повторного замера через 2–3 недели.'
    );
  }

  const headline =
    rec.riskLevel === 'resource'
      ? 'Благополучный эмоциональный ресурс'
      : rec.riskLevel === 'attention'
        ? 'Умеренное напряжение — рекомендовано бережное внимание'
        : 'Выраженная эмоциональная нагрузка — нужна поддержка психолога';

  const kidSummary =
    rec.riskLevel === 'resource'
      ? 'У тебя сейчас хороший запас бодрости и светлого настроения! Ты неплохо понимаешь свои чувства и умеешь с ними дружить.'
      : rec.riskLevel === 'attention'
        ? 'Сейчас ты тратишь немало сил на учёбу и переживания — это абсолютно нормально! Чуть больше отдыха, прогулок и спокойных разговоров помогут быстро зарядиться.'
        : 'Похоже, в последнее время тебе бывает тревожно, грустно или очень устало. Ты не обязан(а) справляться со всем в одиночку — поговори с близким взрослым или психологом, вместе станет легче!';

  const psychologistSummary =
    `По итогам трёхкомпонентного скрининга (цветовая проекция + опросник состояния + шкала Дембо-Рубинштейн) ` +
    `общий индекс благополучия составил ${rec.balanceIndex}/100 (зона: «${rec.levelLabel}»). ` +
    `Ведущие маркеры: фон ${rec.scales.mood}%, тревожность ${rec.scales.anxiety}%, регуляция ${rec.scales.regulation}%, энергия ${rec.scales.energy}%. ` +
    `Самооценка: ${rec.selfEsteem.profileLabel} (${rec.selfEsteem.average}/100).`;

  return {
    headline,
    kidSummary,
    psychologistSummary,
    keyFindings: findings,
    psychologistRecs: psychRecs,
    parentRecs: parentRecs,
    teacherRecs: teacherRecs,
  };
}

// ============================================================================
// 2. MULTIMODAL MEMORY TEST INTERPRETATION
// ============================================================================

export function interpretModality(rec: ModalityMemoryRecord): TestConclusion {
  const norm = MODALITY_AGE_NORMS[rec.ageGroup];
  const findings: string[] = [
    `Слуховая память (слова на слух): ${rec.auditoryPct}% (${rec.auditoryHits}/${rec.auditoryTotal}, норма ${norm.auditory}%)${rec.auditoryFallbackVisual ? ' [выполнено с текстовой поддержкой без звука]' : ''}.`,
    `Зрительная знаковая память (геометрические фигуры): ${rec.visualPct}% (${rec.visualHits}/${rec.visualTotal}, норма ${norm.visual}%).`,
    `Образная память (иллюстрации Canvas): ${rec.figurativePct}% (${rec.figurativeHits}/${rec.figurativeTotal}, порядок: ${rec.figurativeOrderHits}, норма ${norm.figurative}%).`,
    `Комбинированная память (картинка + слово на слух): ${rec.combinedPct}% (${rec.combinedHits}/${rec.combinedTotal}, норма ${norm.combined}%). Эффект двойного кодирования: ${rec.doubleCodingGain >= 0 ? `+${rec.doubleCodingGain}` : rec.doubleCodingGain} п.п.`,
    `Суммарно ложных тревог (лишних выборов): ${rec.totalFalseAlarms}${rec.auditoryReplays > 0 ? `, повторных прослушиваний аудио: ${rec.auditoryReplays}` : ''}.`,
  ];

  const studyPlaybook: Record<MemoryChannel, { psych: string[]; parent: string[]; teacher: string[]; kid: string }> = {
    auditory: {
      kid: 'Твоя суперсила — уши и голос! Ты лучше всего запоминаешь то, что слышишь и проговариваешь вслух.',
      psych: [
        'Ведущая слухоречевая модальность. Опираться на вербализацию как сильный канал при коррекции и развитии зрительно-пространственного запоминания.',
        'Для выравнивания зрительной памяти подключить тренажёры VANIA: «Морской бой: память», «Матрица памяти» и «Мемори-пары (Canvas)».',
      ],
      parent: [
        'Учите стихи и правила вслух, с выражением, ритмом или пропеванием. Полезны аудиокниги и запись стиха на диктофон своим голосом.',
        'При подготовке изложения просите ребёнка сначала пересказать текст вам устно, своими словами.',
      ],
      teacher: [
        'Эффективны устные объяснения, хоровое проговаривание правил, мини-дискуссии и устные ответы перед письменной работой.',
      ],
    },
    visual: {
      kid: 'Твоя суперсила — глаз-фотоаппарат для схем, знаков и структур! Тебе проще запомнить то, что чётко написано или нарисовано.',
      psych: [
        'Ведущая зрительно-знаковая модальность. Хороший потенциал для работы с формулами, символами, картами и чтением.',
        'Для развития слухоречевой памяти рекомендовать: «Слова столбиком» с озвучкой, «Цепочка импульсов (Саймон)» и пересказ коротких аудиотекстов.',
      ],
      parent: [
        'Выписывайте трудные слова и формулы в столбик, используйте цветные маркеры, таблицы, карточки и интеллект-карты.',
        'Во время диктовки или устных просьб дублируйте важные шаги списком на стикере.',
      ],
      teacher: [
        'Обязательно дублировать устные инструкции на доске / слайде. Давать опорные конспекты, схемы и алгоритмы.',
      ],
    },
    figurative: {
      kid: 'Твоя суперсила — живое воображение и картинки! Когда слово превращается в яркий образ или мультфильм, ты запоминаешь его мгновенно.',
      psych: [
        'Ярко выраженная наглядно-образная (эйдетическая) память — мощный мнемонический ресурс! Обучать методу пиктограмм Лурия, «дворцу памяти» и образным ассоциациям.',
        'Подтягивать абстрактно-знаковую и слуховую память через перевод сухих понятий в зарисовки.',
      ],
      parent: [
        'Учите стихи и изложения методом «мультфильма в голове» или рисуйте к каждой строчке смешную иконку-пиктограмму.',
        'Новые иностранные слова запоминайте через яркие карточки с рисунками и смешные ассоциации.',
      ],
      teacher: [
        'Использовать иллюстрации, метафоры, сюжетные примеры, комиксы и пиктограммы при объяснении новых тем.',
      ],
    },
    balanced: {
      kid: 'У тебя универсальный мозг! Ты одинаково уверенно запоминаешь и на слух, и по схемам, и по ярким картинкам.',
      psych: [
        'Сбалансированный полимодальный профиль памяти — высокий адаптивный потенциал к разным форматам школьного обучения.',
        'Рекомендовано развивать максимальный объём рабочей памяти (метод чанкинга, «Таблицы Шульте PRO», «Тест объёма памяти»).',
      ],
      parent: [
        'Комбинируйте каналы: прочитали глазами → проговорили вслух → представили картинку → записали первые буквы.',
      ],
      teacher: [
        'Ребёнок гибко адаптируется к устным и письменным заданиям; эффективны проектные и комплексные форматы.',
      ],
    },
  };

  const pb = studyPlaybook[rec.dominantChannel];
  const psychRecs = [...pb.psych];
  if (rec.doubleCodingGain >= 10) {
    psychRecs.push(
      `Зафиксирован сильный эффект двойного кодирования (+${rec.doubleCodingGain} п.п., теория А. Пайвио): одновременная подача картинки и слова на слух драматически повышает продуктивность запоминания.`
    );
  }
  if (rec.totalFalseAlarms >= 5) {
    psychRecs.push(
      `Повышенное число ложных тревог (${rec.totalFalseAlarms}) указывает на возможную импульсивность узнавания, склонность к угадыванию или фонетические/зрительные смешения — сопоставить с тестом Струпа и темпераментом.`
    );
  }
  if (rec.auditoryPct < norm.auditory - 15) {
    psychRecs.push(
      `Слухоречевая память существенно ниже возрастной нормы (${rec.auditoryPct}% при норме ${norm.auditory}%). Проверить фонематический слух, исключить быструю истощаемость внимания на слух.`
    );
  }

  return {
    headline: `Ведущий канал: ${rec.dominantLabel}`,
    kidSummary: pb.kid,
    psychologistSummary:
      `Проведена 4-субтестовая мультимодальная проба (возрастная норма ${rec.ageGroup} лет). ` +
      `Интегральный индекс: ${rec.overallIndex}%. Профиль: слуховая ${rec.auditoryPct}%, зрительно-знаковая ${rec.visualPct}%, ` +
      `образная (картинки) ${rec.figurativePct}%, комбинированная ${rec.combinedPct}%. Доминирует: ${rec.dominantLabel}.`,
    keyFindings: findings,
    psychologistRecs: psychRecs,
    parentRecs: pb.parent,
    teacherRecs: pb.teacher,
  };
}

// ============================================================================
// 3. TEMPERAMENT INTERPRETATION
// ============================================================================

export function interpretTemperament(rec: TemperamentTestRecord): TestConclusion {
  const pInfo = TEMPERAMENT_INFO[rec.primary];
  const sInfo = TEMPERAMENT_INFO[rec.secondary];

  const findings = [
    `Итоговый профиль: ${rec.label}.`,
    `Доли типов: Сангвиник ${rec.shares.sanguine}%, Холерик ${rec.shares.choleric}%, Флегматик ${rec.shares.phlegmatic}%, Меланхолик ${rec.shares.melancholic}%.`,
    `Оси Айзенка: Экстраверсия ${rec.extraversion}/100, Эмоциональная чувствительность (нейротизм) ${rec.neuroticism}/100 (стабильность ${rec.stability}/100).`,
    `Свойства нервной системы (по Павлову): сила — ${rec.nervousSystem.strength}, уравновешенность — ${rec.nervousSystem.balance}, подвижность — ${rec.nervousSystem.mobility}.`,
    `Шкала искренности (L-шкала): ${rec.lieScale}/100${rec.lieWarning ? ' — ⚠️ ВНИМАНИЕ: повышена (возможна социальная желательность ответов!)' : ' (ответы достоверны)'}.`,
  ];

  const psychRecs = [pInfo.psychologistNotes];
  if (rec.shares[rec.secondary] >= 25) {
    psychRecs.push(
      `Заметный вклад вторичного типа — ${sInfo.name} (${rec.shares[rec.secondary]}%): в разных ситуациях (дома vs в школе) ребёнок гибко проявляет черты обоих типов.`
    );
  }
  if (rec.lieWarning) {
    psychRecs.push(
      '⚠️ L-шкала ≥ 70%: ребёнок стремился дать «правильные, социально одобряемые» ответы (может говорить о высокой потребности в одобрении или тревоге оценивания). Интерпретировать результаты осторожно и дополнить наблюдением.'
    );
  }

  return {
    headline: `${pInfo.emoji} ${rec.label}`,
    kidSummary: `${pInfo.tagline}! У тебя сочетаются черты типов «${pInfo.name}» (${rec.shares[rec.primary]}%) и «${sInfo.name}» (${rec.shares[rec.secondary]}%). Не бывает «плохих» темпераментов — каждый даёт свои уникальные таланты!`,
    psychologistSummary:
      `По адаптированной шкале Айзенка (EPQ-J) выявлен смешанный профиль «${rec.label}» ` +
      `(E=${rec.extraversion}, N=${rec.neuroticism}, L=${rec.lieScale}). Среднее время ответа: ${(rec.avgAnswerMs / 1000).toFixed(1)} сек.`,
    keyFindings: findings,
    psychologistRecs: psychRecs,
    parentRecs: [pInfo.parentTips, ...pInfo.studyTips.slice(0, 2)],
    teacherRecs: pInfo.studyTips,
  };
}

// ============================================================================
// 4. SYNERGETIC PROFESSION MATCHING & CAREER INTERPRETATION
// ============================================================================

export function computeSynergeticProfessions(
  klimov: Record<KlimovSphere, number>,
  holland: Record<HollandCode, number>,
  ageGroup: ExactAgeGroup,
  modality?: ModalityMemoryRecord,
  temperament?: TemperamentTestRecord
): ProfessionMatch[] {
  const ranked: ProfessionMatch[] = PROFESSIONS_CATALOG.map((prof) => {
    const k1 = klimov[prof.sphere] ?? 50;
    const k2 = prof.secondSphere ? klimov[prof.secondSphere] ?? k1 : k1;
    const h1 = holland[prof.holland[0]] ?? 50;
    const h2 = holland[prof.holland[1]] ?? 50;

    // Base interest fit (0..100)
    let score = k1 * 0.42 + k2 * 0.18 + h1 * 0.25 + h2 * 0.15;
    const reasonTags: string[] = [KLIMOV_META[prof.sphere].short];

    // Cross-test synergy bonuses!
    if (temperament && prof.idealTemperaments.includes(temperament.primary)) {
      score += 6;
      reasonTags.push(`подходит ${TEMPERAMENT_INFO[temperament.primary].name.toLowerCase()}у`);
    }
    if (modality && prof.idealMemory.includes(modality.dominantChannel)) {
      score += 6;
      const chMap: Record<MemoryChannel, string> = {
        auditory: 'слуховая память',
        visual: 'зрительная память',
        figurative: 'образная память',
        balanced: 'гибкая память',
      };
      reasonTags.push(`опора: ${chMap[modality.dominantChannel]}`);
    }

    const matchPct = Math.max(25, Math.min(99, Math.round(score)));
    return {
      id: prof.id,
      title: prof.title,
      emoji: prof.emoji,
      sphere: prof.sphere,
      holland: `${prof.holland[0]}${prof.holland[1]}`,
      matchPct,
      shortDesc: prof.shortDesc,
      schoolSubjects: prof.schoolSubjects,
      clubsByAge: prof.clubsByAge,
      reasonTags,
    };
  });

  // Sort strictly descending by matchPct
  ranked.sort((a, b) => b.matchPct - a.matchPct);
  // Keep ageGroup referenced cleanly (used by callers when displaying clubsByAge[ageGroup])
  void ageGroup;
  return ranked.slice(0, 8);
}

export function interpretCareer(rec: CareerTestRecord): TestConclusion {
  const topK = KLIMOV_META[rec.topSphere];
  const secK = KLIMOV_META[rec.secondSphere];
  const codeLetters = rec.hollandCode.split('') as HollandCode[];
  const hDesc = codeLetters.map((c) => `${c} (${HOLLAND_META[c]?.name ?? c})`).join(' · ');

  const ageCaveat =
    rec.ageGroup === '6-8'
      ? 'Для 6–8 лет профориентация отражает актуальные игровые интересы и ведущие задатки — важно давать ребёнку широкий кругозор и право пробовать разное.'
      : rec.ageGroup === '9-11'
        ? 'Для 9–11 лет профиль помогает подобрать увлекательные кружки, секции и школьные проекты без жёсткой фиксации на одной профессии.'
        : 'Для 12–15 лет результаты служат основой для выбора профильного класса, олимпиадных предметов и профессиональных проб.';

  return {
    headline: `${topK.emoji} ${topK.name} · код ${rec.hollandCode}`,
    kidSummary: `Тебя больше всего вдохновляют сферы «${topK.name}» и «${secK.name}»! Попробуй кружки и проекты из подборки профессий ниже — так ты быстрее найдёшь дело, от которого горят глаза.`,
    psychologistSummary:
      `По интегрированной методике (ДДО Е. А. Климова + RIASEC Дж. Холланда + Г. Гарднер) ведущие направления: ` +
      `«${topK.name}» (${rec.klimov[rec.topSphere]}%) и «${secK.name}» (${rec.klimov[rec.secondSphere]}%). ` +
      `Трёхбуквенный код Холланда: ${rec.hollandCode} (${hDesc}). ${ageCaveat}`,
    keyFindings: [
      `Ведущая сфера (Климов): ${topK.name} — ${rec.klimov[rec.topSphere]}%.`,
      `Вторая сфера: ${secK.name} — ${rec.klimov[rec.secondSphere]}%.`,
      `Код интересов (Холланд): ${rec.hollandCode} — ${hDesc}.`,
      `Топ-3 направления: ${rec.topProfessions.slice(0, 3).map((p) => `${p.title} (${p.matchPct}%)`).join(', ')}.`,
    ],
    psychologistRecs: [
      ageCaveat,
      'Обсудить с ребёнком 2–3 понравившиеся профессии: какие реальные задачи в них интересны, а какие вызывают сомнения.',
      'Сопоставить мотивационные интересы (что нравится) с реальными когнитивными ресурсами из тестов памяти и мышления (что получается легко).',
    ],
    parentRecs: [
      `Предложите пробные занятия в кружках: ${rec.topProfessions.slice(0, 2).map((p) => p.clubsByAge[rec.ageGroup]).join('; ')}.`,
      'Избегайте навязывания «единственно верной» профессии: поддерживайте любопытство и знакомьте с людьми разных специальностей.',
    ],
    teacherRecs: [
      `Опорные школьные предметы для мотивации: ${Array.from(new Set(rec.topProfessions.slice(0, 3).flatMap((p) => p.schoolSubjects))).slice(0, 5).join(', ')}.`,
      'Давайте творческие или исследовательские роли в классных проектах, совпадающие со сферой интересов ученика.',
    ],
  };
}

// ============================================================================
// 5. THINKING & STROOP ATTENTION INTERPRETATION
// ============================================================================

export function interpretThinking(rec: ThinkingTestRecord): TestConclusion {
  const stan = scoreToStanine(rec.cognitiveIndex);
  const psychRecs: string[] = [];
  if (rec.verbalLogicPct > rec.visualMatrixPct + 20) {
    psychRecs.push(
      'Преобладает словесно-логическое мышление над наглядно-образным. Рекомендовано развивать пространственный анализ (конструкторы, геометрия, «Морской бой», матрицы Равена).'
    );
  } else if (rec.visualMatrixPct > rec.verbalLogicPct + 20) {
    psychRecs.push(
      'Сильное невербальное (наглядно-образное) мышление! Поддерживать развитие речевых обобщений, пересказа («План изложения») и словесных аналогий.'
    );
  } else {
    psychRecs.push('Гармоничный баланс вербального и невербального (визуально-логического) мышления.');
  }

  if (rec.impulsivityFlag === 'повышенная') {
    psychRecs.push(
      `Зафиксирована повышенная импульсивность / выраженная интерференция Струпа (ошибок: ${rec.stroopErrors}, сдвиг: +${rec.stroopInterferenceMs} мс). Это скрининговый признак утомляемости или трудностей тормозного контроля (НЕ диагноз). Рекомендованы: красно-чёрная таблица Горбова-Шульте, «Найди лишнее слово», графические диктанты и очное наблюдение темпа работы.`
    );
  } else {
    psychRecs.push(
      `Произвольный тормозной контроль (проба Струпа) в норме: точность ${rec.stroopAccuracyPct}%, интерференция ${rec.stroopInterferenceMs} мс.`
    );
  }

  return {
    headline: `Когнитивный индекс: ${rec.cognitiveIndex}/100 (стенайн ${stan.stanine}/9)`,
    kidSummary:
      rec.cognitiveIndex >= 75
        ? 'Отличная работа! Твой мозг здорово находит закономерности, решает логические загадки и не попадается на хитрые ловушки цветов!'
        : 'Хороший результат! Логика и внимание — как мышцы: пара коротких игр в неделю сделают тебя намного быстрее и точнее.',
    psychologistSummary:
      `Скрининг мышления и управляющих функций (возраст ${rec.ageGroup} лет): словесная логика ${rec.verbalLogicPct}% ` +
      `(${rec.verbalCorrect}/${rec.verbalTotal}), визуальные матрицы ${rec.visualMatrixPct}% (${rec.visualCorrect}/${rec.visualTotal}), ` +
      `тест Струпа ${rec.stroopAccuracyPct}% (интерференция ${rec.stroopInterferenceMs} мс, импульсивность: ${rec.impulsivityFlag}).`,
    keyFindings: [
      `Словесно-логическое мышление (аналогии/понятия): ${rec.verbalLogicPct}% (${rec.verbalCorrect}/${rec.verbalTotal}).`,
      `Наглядно-образная логика (матрицы закономерностей): ${rec.visualMatrixPct}% (${rec.visualCorrect}/${rec.visualTotal}).`,
      `Тормозной контроль (Струп): точность ${rec.stroopAccuracyPct}%, конгруэнтные ${rec.stroopCongruentMs} мс vs конфликтные ${rec.stroopIncongruentMs} мс (+${rec.stroopInterferenceMs} мс).`,
      `Уровень импульсивности: ${rec.impulsivityFlag}.`,
    ],
    psychologistRecs: psychRecs,
    parentRecs: [
      'Играйте в настольные логические игры (шахматы, «Доббль», «Сет», «Барабашка», ребусы) — они прекрасно тренируют внимание и самоконтроль без ощущения «скучных уроков».',
      'Поощряйте рассуждение вслух: «А как ты догадался(лась)? Почему выбрал(а) этот вариант?»',
    ],
    teacherRecs: [
      rec.impulsivityFlag === 'повышенная'
        ? 'Напоминать проверять условие задания перед решением; сажать ближе к учителю, подальше от отвлекающих факторов.'
        : 'Предлагать нестандартные логические задачи и олимпиадные вопросы со звёздочкой.',
    ],
  };
}

// ============================================================================
// 6. CROSS-TEST COMPREHENSIVE SYNTHESIS (THE REAL PSYCHOLOGIST MAGIC!)
// ============================================================================

export interface CrossTestFlag {
  type: 'strength' | 'hypothesis' | 'warning';
  title: string;
  detail: string;
}

export interface WeeklyPlanStep {
  week: string;
  focus: string;
  vaniaTools: string;
  offlinePractice: string;
}

export interface ComprehensiveSynthesis {
  completedCount: number;
  totalBatteryCount: number;
  executiveSummary: string;
  flags: CrossTestFlag[];
  strengths: string[];
  attentionZones: string[];
  psychologistPlan: string[];
  parentGuide: string[];
  teacherGuide: string[];
  howToStudy: Array<{ subject: string; strategy: string }>;
  weeklyPlan: WeeklyPlanStep[];
  synergeticProfessions: ProfessionMatch[];
  disclaimer: string;
}

export interface ChildDossierData {
  child: ChildProfile;
  emotion?: EmotionTestRecord;
  modality?: ModalityMemoryRecord;
  temperament?: TemperamentTestRecord;
  career?: CareerTestRecord;
  thinking?: ThinkingTestRecord;
  capacity?: CapacityTestRecord;
}

export function buildComprehensiveSynthesis(
  data: ChildDossierData
): ComprehensiveSynthesis {
  const { child, emotion, modality, temperament, career, thinking, capacity } = data;
  const completedCount = [emotion, modality, temperament, career, thinking, capacity].filter(
    Boolean
  ).length;

  const flags: CrossTestFlag[] = [];
  const strengths: string[] = [];
  const attentionZones: string[] = [];
  const psychologistPlan: string[] = [];
  const parentGuide: string[] = [];
  const teacherGuide: string[] = [];

  // Cross-test intelligent pattern detection
  if (emotion && emotion.scales.anxiety >= 60 && modality && modality.auditoryPct < 60) {
    flags.push({
      type: 'hypothesis',
      title: 'Тревожно-аудиальное снижение',
      detail:
        'Повышенная тревожность сочетается со сниженным запоминанием на слух. При волнении рабочая память перегружается — ребёнок может «не слышать» устные инструкции учителя не из-за непослушания, а из-за эмоционального напряжения.',
    });
  }

  if (
    emotion &&
    emotion.selfEsteem.profileLabel === 'заниженная' &&
    ((thinking && thinking.cognitiveIndex >= 70) || (modality && modality.overallIndex >= 70))
  ) {
    flags.push({
      type: 'hypothesis',
      title: 'Синдром «неуверенного потенциала»',
      detail:
        'Когнитивные показатели уверенные/высокие, но субъективная самооценка занижена. Возможны перфекционизм, страх ошибки и завышенные ожидания окружения.',
    });
  }

  if (
    temperament &&
    (temperament.primary === 'choleric' || temperament.extraversion >= 68) &&
    ((thinking && thinking.impulsivityFlag === 'повышенная') ||
      (modality && modality.totalFalseAlarms >= 5))
  ) {
    flags.push({
      type: 'warning',
      title: 'Импульсивный темп деятельности',
      detail:
        'Высокая возбудимость/экстраверсия сочетается с поспешными ошибками или ложными тревогами. Интеллектуальный потенциал при этом может быть высоким — основная точка роста заключается в тренировке паузы и самопроверки.',
    });
  }

  if (temperament && temperament.lieWarning) {
    flags.push({
      type: 'warning',
      title: 'Повышена шкала искренности (L-шкала)',
      detail: `В тесте темперамента L=${temperament.lieScale}/100. Ребёнок склонен к социально желательным ответам — рекомендуется учитывать эффект «хочу понравиться взрослому».`,
    });
  }

  if (emotion && emotion.scales.energy <= 45) {
    flags.push({
      type: 'warning',
      title: 'Признаки утомления / истощения ресурса',
      detail:
        'Низкий энергетический балл может искусственно занижать результаты тестов памяти и внимания. Рекомендуется повторный замер когнитивных проб в утренние часы после полноценного отдыха.',
    });
  }

  if (modality && modality.doubleCodingGain >= 10) {
    flags.push({
      type: 'strength',
      title: `Сильный эффект двойного кодирования (+${modality.doubleCodingGain} п.п.)`,
      detail:
        'Совместное предъявление образа и слова резко улучшает запоминание. Это ключевой учебный инструмент для этого ребёнка!',
    });
  }

  if (modality && modality.overallIndex >= 75) {
    strengths.push(`Высокая продуктивность памяти (${modality.overallIndex}%, ведущий канал — ${modality.dominantLabel}).`);
  }
  if (capacity && capacity.totalScore >= 75) {
    strengths.push(`Объём кратковременной памяти выше нормы (${capacity.totalScore}/100, индекс Миллера ${capacity.millerIndex}).`);
  }
  if (thinking && thinking.cognitiveIndex >= 75) {
    strengths.push(`Сильный когнитивный и логический потенциал (${thinking.cognitiveIndex}/100).`);
  }
  if (emotion && emotion.riskLevel === 'resource') {
    strengths.push(`Благополучный эмоциональный фон и ресурс (${emotion.balanceIndex}/100).`);
  }
  if (temperament) {
    strengths.push(`Ресурсы темперамента (${TEMPERAMENT_INFO[temperament.primary].name}): ${TEMPERAMENT_INFO[temperament.primary].strengths[0].toLowerCase()}.`);
  }
  if (career) {
    strengths.push(`Чётко выраженный интерес к сфере «${KLIMOV_META[career.topSphere].name}» (код ${career.hollandCode}).`);
  }

  // Attention zones
  if (emotion && emotion.riskLevel !== 'resource') {
    attentionZones.push(`Эмоциональное состояние: «${emotion.levelLabel}» (тревожность ${emotion.scales.anxiety}%, энергия ${emotion.scales.energy}%).`);
  }
  if (modality) {
    const norm = MODALITY_AGE_NORMS[modality.ageGroup];
    if (modality.auditoryPct < norm.auditory - 10)
      attentionZones.push(`Слухоречевая память ниже возрастного ориентира (${modality.auditoryPct}% vs ${norm.auditory}%).`);
    if (modality.visualPct < norm.visual - 10)
      attentionZones.push(`Зрительно-знаковая память требует тренировки (${modality.visualPct}% vs ${norm.visual}%).`);
    if (modality.figurativePct < norm.figurative - 10)
      attentionZones.push(`Образно-ассоциативная память в зоне роста (${modality.figurativePct}% vs ${norm.figurative}%).`);
  }
  if (thinking && thinking.impulsivityFlag !== 'низкая') {
    attentionZones.push(`Произвольный контроль внимания (импульсивность: ${thinking.impulsivityFlag}, интерференция Струпа +${thinking.stroopInterferenceMs} мс).`);
  }
  if (capacity && capacity.totalScore < 58) {
    attentionZones.push(`Базовый объём оперативной памяти (${capacity.totalScore}/100) — эффективно расширяется методом чанкинга.`);
  }

  // Aggregate unique practical recommendations
  if (emotion) {
    const c = interpretEmotion(emotion);
    psychologistPlan.push(...c.psychologistRecs);
    parentGuide.push(...c.parentRecs);
    teacherGuide.push(...c.teacherRecs);
  }
  if (modality) {
    const c = interpretModality(modality);
    psychologistPlan.push(...c.psychologistRecs);
    parentGuide.push(...c.parentRecs);
    teacherGuide.push(...c.teacherRecs);
  }
  if (temperament) {
    const c = interpretTemperament(temperament);
    psychologistPlan.push(...c.psychologistRecs);
    parentGuide.push(...c.parentRecs);
    teacherGuide.push(...c.teacherRecs);
  }
  if (thinking) {
    const c = interpretThinking(thinking);
    psychologistPlan.push(...c.psychologistRecs);
    parentGuide.push(...c.parentRecs);
    teacherGuide.push(...c.teacherRecs);
  }
  if (career) {
    const c = interpretCareer(career);
    psychologistPlan.push(...c.psychologistRecs);
    parentGuide.push(...c.parentRecs);
    teacherGuide.push(...c.teacherRecs);
  }

  const dedup = (arr: string[]) => Array.from(new Set(arr)).slice(0, 7);

  // Personalized study playbook
  const ch: MemoryChannel = modality?.dominantChannel ?? 'balanced';
  const howToStudy: Array<{ subject: string; strategy: string }> = [
    {
      subject: 'Стихи наизусть',
      strategy:
        ch === 'auditory'
          ? 'Прочитать вслух 3 раза с ритмом и интонацией → тренажёр «Ритм и рифма» + «Исчезающий текст».'
          : ch === 'figurative'
            ? 'К каждой строфе представить яркий мультфильм / нарисовать 1 иконку → «Умное заучивание (4 шага)».'
            : 'Выучить строчки вертикальным столбиком («Конструктор слов» в столбик) → «Первые буквы».',
    },
    {
      subject: 'Изложения и пересказы',
      strategy:
        ch === 'visual'
          ? 'Выделить слова-маячки цветом и составить нумерованный план-схему → «План изложения».'
          : 'Прослушать текст дважды, нарисовать 4–5 кадров-пиктограмм сюжета и пересказать с опорой на маячки.',
    },
    {
      subject: 'Правила и иностранные слова',
      strategy:
        modality && modality.doubleCodingGain >= 5
          ? 'Используйте двойное кодирование: карточка с картинкой + произнесение слова вслух 3 раза (повтор: через 1 час → 24 часа → 7 дней).'
          : 'Короткие карточки по 5–7 слов в столбик + интервальное повторение 1–24–7.',
    },
    {
      subject: 'Темп и режим занятий',
      strategy:
        temperament?.primary === 'choleric' || temperament?.primary === 'sanguine'
          ? 'Блоки по 15–20 мин + активная 5-минутная разминка. Перед сдачей работы — правило «3 секунды на проверку».'
          : temperament?.primary === 'phlegmatic'
            ? 'Спокойный старт без спешки, блоки по 25–30 мин, предупреждать о смене предмета заранее.'
            : temperament?.primary === 'melancholic'
              ? 'Тихое рабочее место, мягкий свет, деление больших заданий на маленькие понятные шаги и частая поддержка.'
              : 'Оптимальный ритм «20 минут фокуса + 5 минут отдыха без экрана».',
    },
  ];

  // 4-week individualized development roadmap
  const weeklyPlan: WeeklyPlanStep[] = [
    {
      week: 'Неделя 1 · Адаптация и ресурс',
      focus: emotion && emotion.scales.anxiety >= 55 ? 'Снижение напряжения и укрепление уверенности' : 'Диагностика базового ритма и опора на сильный канал',
      vaniaTools: '«Мемори-пары 3D (Canvas)», «Слова столбиком» (5–7 мин/день)',
      offlinePractice: 'Дыхание 4-4-4-4 перед уроками, вечерний ритуал «3 хорошие вещи за день».',
    },
    {
      week: 'Неделя 2 · Прокачка памяти',
      focus: modality && modality.auditoryPct < modality.visualPct ? 'Усиление слухоречевой памяти' : 'Усиление зрительно-образной и пространственной памяти',
      vaniaTools: '«Морской бой: память», «Конструктор слов» (в столбик), «Цепочка импульсов»',
      offlinePractice: 'Метод пиктограмм Лурия: 8 слов → 8 быстрых рисунков → пересказ через 30 минут.',
    },
    {
      week: 'Неделя 3 · Внимание и самоконтроль',
      focus: 'Скорость чтения, периферическое зрение и снижение импульсивных ошибок',
      vaniaTools: '«Таблицы Шульте PRO» (с красной точкой), «Найди лишнее слово»',
      offlinePractice: 'Настольные игры на внимание (15 мин), правило «Стоп — подумай — ответь».',
    },
    {
      week: 'Неделя 4 · Закрепление и повторный замер',
      focus: 'Перенос навыков на реальные школьные тексты + оценка динамики',
      vaniaTools: '«Умное заучивание (4 шага)» на школьном стихе + повторный тест в Кабинете психолога',
      offlinePractice: 'Сравнение графиков с первым замером и обсуждение успехов с ребёнком и родителями.',
    },
  ];

  const synergeticProfessions = career
    ? computeSynergeticProfessions(
        career.klimov,
        career.holland,
        child.ageGroup,
        modality,
        temperament
      )
    : [];

  const parts: string[] = [
    `Профиль ребёнка «${child.name}» (${child.ageYears} лет, ${child.grade || `группа ${child.ageGroup} лет`}). Пройдено методик: ${completedCount} из 6.`,
  ];
  if (emotion) {
    parts.push(`Эмоциональное состояние: ${emotion.balanceIndex}/100 («${emotion.levelLabel}», тревожность ${emotion.scales.anxiety}%, самооценка ${emotion.selfEsteem.profileLabel}).`);
  }
  if (modality) {
    parts.push(`Ведущий канал запоминания: ${modality.dominantLabel} (слух ${modality.auditoryPct}%, зрение ${modality.visualPct}%, образы ${modality.figurativePct}%, комбо ${modality.combinedPct}%).`);
  }
  if (capacity) {
    parts.push(`Оперативный объём памяти: ${capacity.totalScore}/100 (индекс Миллера ${capacity.millerIndex}).`);
  }
  if (temperament) {
    parts.push(`Темперамент: ${temperament.label} (E=${temperament.extraversion}, N=${temperament.neuroticism}).`);
  }
  if (thinking) {
    parts.push(`Мышление и контроль внимания: ${thinking.cognitiveIndex}/100 (импульсивность: ${thinking.impulsivityFlag}).`);
  }
  if (career) {
    parts.push(`Профориентация: «${KLIMOV_META[career.topSphere].name}», код ${career.hollandCode}.`);
  }

  return {
    completedCount,
    totalBatteryCount: 6,
    executiveSummary: parts.join(' '),
    flags,
    strengths:
      strengths.length > 0
        ? strengths
        : ['Пройдите хотя бы 1–2 диагностических теста, чтобы сформировать перечень сильных сторон.'],
    attentionZones,
    psychologistPlan: dedup(psychologistPlan),
    parentGuide: dedup(parentGuide),
    teacherGuide: dedup(teacherGuide),
    howToStudy,
    weeklyPlan,
    synergeticProfessions,
    disclaimer: DIAGNOSTIC_DISCLAIMER,
  };
}
