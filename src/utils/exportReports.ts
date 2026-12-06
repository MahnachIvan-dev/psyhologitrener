import type {
  ChildProfile,
  SingleReportPayload,
  SpecialistMeta,
} from '../types/psych';
import type { PsychBackupBundle } from '../store/usePsychStore';
import {
  KLIMOV_META,
  MODALITY_AGE_NORMS,
  MOOD_COLORS,
} from '../data/psychTestsData';
import {
  buildComprehensiveSynthesis,
  interpretEmotion,
  interpretModality,
  interpretTemperament,
  interpretThinking,
  scoreToStanine,
  type ChildDossierData,
} from './psychReportEngine';

/**
 * Оформление документов соответствует требованиям делопроизводства и вузовских стандартов
 * Республики Беларусь (СТБ 6.38-2016, правила оформления психологических заключений
 * БГПУ им. М. Танка, БГУ, СППС учреждений образования РБ):
 * — лист A4 (210×297 мм), поля: левое 30 мм, правое 15 мм, верхнее 20 мм, нижнее 20 мм;
 * — шрифт Times New Roman, 14 pt (таблицы — 12 pt, сноски — 11 pt), цвет строго чёрный;
 * — межстрочный интервал 1,5 (в таблицах — 1,15), абзацный отступ 1,25 см, по ширине;
 * — без логотипов, чёрных плашек, декоративных пиктограмм и эмодзи;
 * — подписи таблиц: «Таблица N — Название» (сверху слева, без точки в конце);
 * — подписи рисунков: «Рисунок N — Название» (снизу по центру, без точки в конце).
 */

const FORMAL_DISCLAIMER =
  'Настоящее заключение носит первичный (скрининговый) психолого-педагогический характер, ' +
  'не является медицинским (клиническим) диагнозом и подлежит интерпретации исключительно ' +
  'педагогом-психологом (психологом) в совокупности с данными очного наблюдения, беседы, ' +
  'анамнеза и анализа продуктов деятельности ребёнка. Сведения являются конфиденциальными ' +
  'и подлежат хранению в соответствии с требованиями Закона Республики Беларусь ' +
  '«О защите персональных данных» и Этического кодекса психолога.';

const RU_MONTHS_GEN = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
];

/** Removes decorative emojis & variation selectors so exported documents stay strictly formal */
function stripEmoji(str: string): string {
  return str
    .replace(
      /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0E}\u{FE0F}\u{200D}]/gu,
      ''
    )
    .replace(/\bVANIA\b/g, 'интерактивный комплекс')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function esc(str: string | number | undefined | null): string {
  return stripEmoji(String(str ?? ''))
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escRawText(str: string | number | undefined | null): string {
  return stripEmoji(String(str ?? ''))
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeFileSlug(name: string): string {
  const cleaned = stripEmoji(name)
    .toLowerCase()
    .replace(/[^a-zа-яё0-9_-]+/gi, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || 'obsleduemyj';
}

function dateStamp(ts = Date.now()): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function officialRuDate(ts = Date.now()): string {
  const d = new Date(ts);
  const day = String(d.getDate()).padStart(2, '0');
  const month = RU_MONTHS_GEN[d.getMonth()];
  return `«${day}» ${month} ${d.getFullYear()} г.`;
}

function shortRuDate(ts = Date.now()): string {
  const d = new Date(ts);
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(
    2,
    '0'
  )}.${d.getFullYear()}`;
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/** Word-safe & monochrome grayscale indicator bar rendered inside table cells */
function monoScaleCell(pct: number): string {
  const w = Math.max(0, Math.min(100, Math.round(pct)));
  return `<table cellpadding="0" cellspacing="0" style="width:100%;border:0.5pt solid #000;border-collapse:collapse;margin:0;height:8pt;">
    <tr>
      <td style="width:${w}%;background:#333333;border:none;padding:0;height:8pt;font-size:1pt;line-height:1pt;">&nbsp;</td>
      ${w < 100 ? `<td style="width:${100 - w}%;background:#ffffff;border:none;padding:0;height:8pt;font-size:1pt;line-height:1pt;">&nbsp;</td>` : ''}
    </tr>
  </table>`;
}

/** Strict monochrome academic SVG bar chart (HTML / PDF) */
function svgMonoModalityChart(
  rows: Array<{ label: string; child: number; norm: number }>
): string {
  const width = 540;
  const height = 210;
  const padL = 42;
  const padR = 16;
  const padT = 22;
  const padB = 46;
  const chartW = width - padL - padR;
  const chartH = height - padT - padB;
  const groupW = chartW / rows.length;
  const barW = Math.min(34, groupW * 0.3);

  const gridLines = [0, 25, 50, 75, 100]
    .map((v) => {
      const y = padT + chartH - (v / 100) * chartH;
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${width - padR}" y2="${y.toFixed(1)}" stroke="${v === 0 ? '#000' : '#999'}" stroke-width="${v === 0 ? '1' : '0.6'}" ${v === 0 ? '' : 'stroke-dasharray="3 3"'} />
        <text x="${padL - 6}" y="${(y + 3).toFixed(1)}" text-anchor="end" font-family="Times New Roman, serif" font-size="10" fill="#000">${v}</text>`;
    })
    .join('');

  const bars = rows
    .map((r, i) => {
      const gx = padL + i * groupW + groupW / 2;
      const hChild = (Math.max(0, Math.min(100, r.child)) / 100) * chartH;
      const hNorm = (Math.max(0, Math.min(100, r.norm)) / 100) * chartH;
      const yChild = padT + chartH - hChild;
      const yNorm = padT + chartH - hNorm;
      return `
        <rect x="${(gx - barW - 2).toFixed(1)}" y="${yChild.toFixed(1)}" width="${barW.toFixed(1)}" height="${hChild.toFixed(1)}" fill="#262626" stroke="#000" stroke-width="0.7" />
        <text x="${(gx - barW / 2 - 2).toFixed(1)}" y="${(yChild - 4).toFixed(1)}" text-anchor="middle" font-family="Times New Roman, serif" font-size="9.5" font-weight="bold" fill="#000">${r.child}%</text>
        <rect x="${(gx + 2).toFixed(1)}" y="${yNorm.toFixed(1)}" width="${barW.toFixed(1)}" height="${hNorm.toFixed(1)}" fill="#d9d9d9" stroke="#000" stroke-width="0.7" />
        <text x="${(gx + barW / 2 + 2).toFixed(1)}" y="${(yNorm - 4).toFixed(1)}" text-anchor="middle" font-family="Times New Roman, serif" font-size="9" fill="#000">${r.norm}%</text>
        <text x="${gx.toFixed(1)}" y="${height - 26}" text-anchor="middle" font-family="Times New Roman, serif" font-size="10.5" fill="#000">${esc(r.label)}</text>`;
    })
    .join('');

  return `<svg width="540" height="210" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" style="display:block;margin:8pt auto 4pt;max-width:100%;background:#fff;">
    <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + chartH}" stroke="#000" stroke-width="1" />
    ${gridLines}
    ${bars}
    <rect x="${padL + 115}" y="${height - 13}" width="11" height="8" fill="#262626" stroke="#000" stroke-width="0.7" />
    <text x="${padL + 131}" y="${height - 6}" font-family="Times New Roman, serif" font-size="9.5" fill="#000">Показатель обследуемого</text>
    <rect x="${padL + 275}" y="${height - 13}" width="11" height="8" fill="#d9d9d9" stroke="#000" stroke-width="0.7" />
    <text x="${padL + 291}" y="${height - 6}" font-family="Times New Roman, serif" font-size="9.5" fill="#000">Возрастная норма</text>
  </svg>`;
}

/** Strict monochrome academic SVG 2D Eysenck Temperament Quadrant (HTML / PDF) */
function svgEysenckMonoChart(extraversion: number, neuroticism: number): string {
  const cx = 36 + (extraversion / 100) * 188;
  const cy = 28 + ((100 - neuroticism) / 100) * 188;
  return `<svg width="260" height="246" viewBox="0 0 260 246" xmlns="http://www.w3.org/2000/svg" style="display:block;margin:8pt auto 4pt;background:#ffffff;">
    <rect x="36" y="28" width="188" height="188" fill="#ffffff" stroke="#000000" stroke-width="1" />
    <circle cx="130" cy="122" r="94" fill="none" stroke="#666666" stroke-width="0.7" stroke-dasharray="4 3" />
    <line x1="130" y1="22" x2="130" y2="222" stroke="#000000" stroke-width="1.1" />
    <line x1="30" y1="122" x2="230" y2="122" stroke="#000000" stroke-width="1.1" />
    <text x="83" y="52" text-anchor="middle" font-family="Times New Roman, serif" font-size="9.5" font-weight="bold" fill="#000">МЕЛАНХОЛИК</text>
    <text x="177" y="52" text-anchor="middle" font-family="Times New Roman, serif" font-size="9.5" font-weight="bold" fill="#000">ХОЛЕРИК</text>
    <text x="83" y="200" text-anchor="middle" font-family="Times New Roman, serif" font-size="9.5" font-weight="bold" fill="#000">ФЛЕГМАТИК</text>
    <text x="177" y="200" text-anchor="middle" font-family="Times New Roman, serif" font-size="9.5" font-weight="bold" fill="#000">САНГВИНИК</text>
    <text x="130" y="15" text-anchor="middle" font-family="Times New Roman, serif" font-size="9" fill="#000">Эмоциональная нестабильность (N↑)</text>
    <text x="130" y="236" text-anchor="middle" font-family="Times New Roman, serif" font-size="9" fill="#000">Эмоциональная стабильность (N↓)</text>
    <text x="14" y="122" text-anchor="middle" font-family="Times New Roman, serif" font-size="9" fill="#000" transform="rotate(-90 14 122)">Интроверсия</text>
    <text x="246" y="122" text-anchor="middle" font-family="Times New Roman, serif" font-size="9" fill="#000" transform="rotate(90 246 122)">Экстраверсия</text>
    <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="9" fill="none" stroke="#000000" stroke-width="1" />
    <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4.2" fill="#000000" />
    <text x="${(cx + 12).toFixed(1)}" y="${(cy - 6).toFixed(1)}" font-family="Times New Roman, serif" font-size="8.5" fill="#000">E=${extraversion}; N=${neuroticism}</text>
  </svg>`;
}

/** Official Belarusian academic & SPSC document CSS (СТБ 6.38-2016 / ВАК РБ / БГПУ / БГУ) */
const REPORT_BY_STANDARD_CSS = `
  @page {
    size: A4 portrait;
    margin: 20mm 15mm 20mm 30mm;
    @bottom-center {
      content: counter(page);
      font-family: "Times New Roman", Times, serif;
      font-size: 12pt;
      color: #000000;
    }
  }
  @page WordSection1 {
    size: 21.0cm 29.7cm;
    margin: 2.0cm 1.5cm 2.0cm 3.0cm;
    mso-header-margin: 1.0cm;
    mso-footer-margin: 1.2cm;
    mso-paper-source: 0;
  }
  div.WordSection1 {
    page: WordSection1;
  }
  * {
    box-sizing: border-box;
  }
  body {
    font-family: "Times New Roman", Times, "Liberation Serif", Georgia, serif;
    font-size: 14pt;
    line-height: 1.5;
    color: #000000;
    background: #e5e7eb;
    margin: 0;
    padding: 18px;
  }
  .toolbar {
    width: 210mm;
    max-width: 100%;
    margin: 0 auto 12px;
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    font-family: Arial, sans-serif;
  }
  .btn-print {
    background: #ffffff;
    color: #000000;
    border: 1px solid #000000;
    padding: 8px 16px;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
  }
  .btn-print:hover {
    background: #f3f4f6;
  }
  .sheet {
    width: 210mm;
    max-width: 100%;
    min-height: 297mm;
    margin: 0 auto;
    background: #ffffff;
    padding: 20mm 15mm 20mm 30mm;
    box-shadow: 0 2px 12px rgba(0, 0, 0, 0.14);
  }
  .word-body {
    background: #ffffff;
    padding: 0;
  }
  .word-sheet {
    width: auto;
    min-height: auto;
    padding: 0;
    box-shadow: none;
  }
  .conf-stamp {
    text-align: right;
    font-size: 11pt;
    line-height: 1.2;
    font-style: italic;
    margin: 0 0 10pt 0;
  }
  .org-header {
    text-align: center;
    font-size: 12pt;
    line-height: 1.25;
    margin: 0 0 14pt 0;
    padding-bottom: 6pt;
    border-bottom: 1pt solid #000000;
  }
  .org-name {
    font-weight: bold;
    text-transform: uppercase;
  }
  .doc-title {
    text-align: center;
    font-size: 14pt;
    font-weight: bold;
    text-transform: uppercase;
    line-height: 1.3;
    margin: 14pt 0 4pt 0;
    letter-spacing: 0.03em;
  }
  .doc-subtitle {
    text-align: center;
    font-size: 13pt;
    line-height: 1.25;
    margin: 0 0 8pt 0;
  }
  .doc-reg {
    text-align: center;
    font-size: 12pt;
    line-height: 1.25;
    margin: 0 0 14pt 0;
  }
  h2 {
    font-size: 14pt;
    font-weight: bold;
    line-height: 1.3;
    margin: 14pt 0 6pt 0;
    text-indent: 1.25cm;
    text-align: left;
    page-break-after: avoid;
    color: #000000;
  }
  h3 {
    font-size: 14pt;
    font-weight: bold;
    line-height: 1.3;
    margin: 10pt 0 4pt 0;
    text-indent: 1.25cm;
    text-align: left;
    page-break-after: avoid;
    color: #000000;
  }
  p.body {
    margin: 0 0 6pt 0;
    text-indent: 1.25cm;
    text-align: justify;
    line-height: 1.5;
  }
  p.noindent {
    margin: 0 0 6pt 0;
    text-indent: 0;
    text-align: justify;
    line-height: 1.5;
  }
  ol, ul {
    margin: 2pt 0 8pt 0;
    padding-left: 1.75cm;
    text-align: justify;
  }
  li {
    margin: 2pt 0;
    line-height: 1.4;
  }
  .tbl-caption {
    font-size: 12pt;
    line-height: 1.2;
    text-align: left;
    text-indent: 0;
    margin: 10pt 0 4pt 0;
    page-break-after: avoid;
  }
  .fig-caption {
    font-size: 12pt;
    line-height: 1.2;
    text-align: center;
    text-indent: 0;
    margin: 3pt 0 10pt 0;
    page-break-before: avoid;
  }
  table.gost {
    width: 100%;
    border-collapse: collapse;
    margin: 0 0 8pt 0;
    font-size: 12pt;
    line-height: 1.15;
    mso-border-alt: solid windowtext .5pt;
  }
  table.gost th,
  table.gost td {
    border: 0.75pt solid #000000;
    padding: 4pt 6pt;
    vertical-align: top;
    text-align: left;
    color: #000000;
  }
  table.gost th {
    font-weight: bold;
    text-align: center;
    background: #f2f2f2;
  }
  table.gost td.num,
  table.gost td.center {
    text-align: center;
  }
  table.passport td.lbl {
    width: 38%;
    font-weight: bold;
  }
  .notes-box {
    border: 0.75pt solid #000000;
    padding: 6pt 9pt;
    font-size: 13pt;
    line-height: 1.4;
    white-space: pre-wrap;
    margin: 4pt 0 8pt 0;
    min-height: 36pt;
  }
  .blank-line {
    border-bottom: 0.5pt solid #000000;
    height: 18pt;
    margin: 3pt 0;
  }
  .note-block {
    margin-top: 14pt;
    padding: 6pt 8pt;
    border: 0.5pt solid #000000;
    font-size: 10.5pt;
    line-height: 1.25;
    text-align: justify;
    page-break-inside: avoid;
  }
  table.sigs {
    width: 100%;
    border-collapse: collapse;
    margin-top: 22pt;
    font-size: 12pt;
    line-height: 1.3;
    page-break-inside: avoid;
  }
  table.sigs td {
    border: none;
    padding: 6pt 2pt;
    vertical-align: bottom;
  }
  .sig-hint {
    font-size: 9pt;
    text-align: center;
    font-style: italic;
  }
  @media print {
    body {
      background: #ffffff;
      padding: 0;
      margin: 0;
    }
    .toolbar {
      display: none !important;
    }
    .sheet {
      width: auto;
      min-height: auto;
      margin: 0;
      padding: 0;
      box-shadow: none;
    }
  }
`;

function buildUsedMethodsList(data: ChildDossierData): string[] {
  const list: string[] = [];
  if (data.emotion) {
    list.push(
      `Комплексный скрининг эмоционального состояния: модификация цветового теста М. Люшера (8 цветов), опросник эмоционального благополучия и школьной тревожности (на основе шкал Б. Филлипса), шкала самооценки Т. Дембо — С. Я. Рубинштейн (${shortRuDate(data.emotion.timestamp)}).`
    );
  }
  if (data.modality) {
    list.push(
      `Мультимодальная диагностика кратковременной памяти (слухоречевая, зрительно-знаковая, наглядно-образная и комбинированная пробы на основе методик А. Р. Лурия, А. Н. Бернштейна и теории двойного кодирования А. Пайвио) (${shortRuDate(data.modality.timestamp)}).`
    );
  }
  if (data.capacity) {
    list.push(
      `Оценка объёма кратковременной памяти (зрительно-пространственная сетка, запоминание слов по А. Р. Лурия, ряд цифр по Дж. Миллеру 7±2) (${shortRuDate(data.capacity.timestamp)}).`
    );
  }
  if (data.temperament) {
    list.push(
      `Опросник определения типа темперамента и свойств нервной системы (детский адаптированный вариант на основе Г. Айзенка EPQ-J и типологии ВНД И. П. Павлова со шкалой социальной желательности L) (${shortRuDate(data.temperament.timestamp)}).`
    );
  }
  if (data.thinking) {
    list.push(
      `Скрининг мышления и произвольного внимания (словесно-логические аналогии, наглядно-образные матрицы по типу прогрессивных матриц Дж. Равена, проба словесно-цветовой интерференции Дж. Струпа) (${shortRuDate(data.thinking.timestamp)}).`
    );
  }
  if (data.career) {
    list.push(
      `Диагностика профессиональных склонностей и способностей (на основе дифференциально-диагностического опросника Е. А. Климова, типологии Дж. Холланда RIASEC и модели множественного интеллекта Г. Гарднера) (${shortRuDate(data.career.timestamp)}).`
    );
  }
  return list;
}

/**
 * Формирует официальное психологическое заключение (HTML / PDF / Microsoft Word .doc)
 * строго по нормам делопроизводства и вузов Республики Беларусь, без логотипов и эмодзи.
 */
export function buildFullDossierHtml(
  data: ChildDossierData,
  specialist: SpecialistMeta,
  forWord = false,
  singleTestTitle?: string
): string {
  const { child, emotion, modality, temperament, career, thinking, capacity } = data;
  const syn = buildComprehensiveSynthesis(data);
  const methods = buildUsedMethodsList(data);

  const genderLabel =
    child.gender === 'boy' ? 'мужской' : child.gender === 'girl' ? 'женский' : 'не указан';

  let tblNum = 0;
  let figNum = 0;
  const nextTbl = (title: string) =>
    `<div class="tbl-caption">Таблица ${++tblNum} — ${esc(title)}</div>`;
  const nextFig = (title: string) =>
    `<div class="fig-caption">Рисунок ${++figNum} — ${esc(title)}</div>`;

  const bodyParts: string[] = [];

  // 1. Общие сведения (паспортная часть)
  bodyParts.push(`
    <h2>1. Общие сведения об обследуемом</h2>
    ${nextTbl('Паспортные данные обследуемого и условия диагностики')}
    <table class="gost passport">
      <tr>
        <td class="lbl">Ф.И.О. (или шифр обследуемого)</td>
        <td>${esc(child.name)}</td>
      </tr>
      <tr>
        <td class="lbl">Возраст (возрастная группа норм)</td>
        <td>${child.ageYears} лет (группа норм: ${esc(child.ageGroup)} лет)</td>
      </tr>
      <tr>
        <td class="lbl">Класс / группа</td>
        <td>${esc(child.grade || 'не указан')}</td>
      </tr>
      <tr>
        <td class="lbl">Пол</td>
        <td>${esc(genderLabel)}</td>
      </tr>
      <tr>
        <td class="lbl">Дата составления документа</td>
        <td>${esc(officialRuDate())}</td>
      </tr>
      <tr>
        <td class="lbl">Причина обращения (запрос)</td>
        <td>${esc(child.referralReason || 'Плановая психолого-педагогическая диагностика')}</td>
      </tr>
      <tr>
        <td class="lbl">Педагог-психолог (специалист)</td>
        <td>${esc(specialist.psychologistName || '____________________________________')}</td>
      </tr>
      <tr>
        <td class="lbl">Объём выполненного обследования</td>
        <td>${syn.completedCount} из ${syn.totalBatteryCount} методик базовой батареи</td>
      </tr>
    </table>
  `);

  // 2. Методики
  bodyParts.push(`
    <h2>2. Использованный диагностический инструментарий</h2>
    ${
      methods.length > 0
        ? `<ol>${methods.map((m) => `<li>${esc(m)}</li>`).join('')}</ol>`
        : `<p class="body">На дату формирования документа диагностические методики не пройдены.</p>`
    }
  `);

  // 3. Особенности поведения (заметки)
  bodyParts.push(`
    <h2>3. Особенности поведения в процессе обследования</h2>
    ${
      child.psychologistNotes.trim()
        ? `<div class="notes-box">${escRawText(child.psychologistNotes.trim())}</div>`
        : `<p class="noindent" style="font-size:12pt;color:#000;"><em>Заполняется специалистом по итогам очного наблюдения (контактность, отношение к заданиям, темп, утомляемость, эмоциональные реакции):</em></p>
           <div class="blank-line"></div>
           <div class="blank-line"></div>`
    }
  `);

  // 4. Сводная таблица количественных показателей
  const summaryRows: string[] = [];
  if (emotion) {
    const st = scoreToStanine(emotion.balanceIndex);
    summaryRows.push(`
      <tr>
        <td>Эмоциональное благополучие (интегральный индекс)</td>
        <td class="num">${emotion.balanceIndex} / 100</td>
        <td class="num">${st.stanine}</td>
        <td>${esc(emotion.levelLabel)} (тревожность: ${emotion.scales.anxiety}%)</td>
      </tr>`);
  }
  if (modality) {
    const st = scoreToStanine(modality.overallIndex);
    summaryRows.push(`
      <tr>
        <td>Мультимодальная память (общий индекс)</td>
        <td class="num">${modality.overallIndex}%</td>
        <td class="num">${st.stanine}</td>
        <td>Ведущий канал: ${esc(modality.dominantLabel)}</td>
      </tr>`);
  }
  if (capacity) {
    const st = scoreToStanine(capacity.totalScore);
    summaryRows.push(`
      <tr>
        <td>Объём кратковременной памяти (индекс Миллера)</td>
        <td class="num">${capacity.totalScore} / 100</td>
        <td class="num">${st.stanine}</td>
        <td>${esc(capacity.levelLabel)} (индекс Миллера: ${capacity.millerIndex})</td>
      </tr>`);
  }
  if (temperament) {
    summaryRows.push(`
      <tr>
        <td>Тип темперамента (Г. Айзенк / И. П. Павлов)</td>
        <td class="num">E=${temperament.extraversion}; N=${temperament.neuroticism}</td>
        <td class="num">—</td>
        <td>${esc(temperament.label)} (L-шкала: ${temperament.lieScale}%${temperament.lieWarning ? ', повышена' : ', норма'})</td>
      </tr>`);
  }
  if (thinking) {
    const st = scoreToStanine(thinking.cognitiveIndex);
    summaryRows.push(`
      <tr>
        <td>Мышление и произвольное внимание (тест Струпа)</td>
        <td class="num">${thinking.cognitiveIndex} / 100</td>
        <td class="num">${st.stanine}</td>
        <td>${esc(thinking.levelLabel)} (импульсивность: ${esc(thinking.impulsivityFlag)})</td>
      </tr>`);
  }
  if (career) {
    summaryRows.push(`
      <tr>
        <td>Профессиональная направленность (ДДО / RIASEC)</td>
        <td class="num">${esc(career.hollandCode)}</td>
        <td class="num">—</td>
        <td>Ведущая сфера: ${esc(KLIMOV_META[career.topSphere].name)}</td>
      </tr>`);
  }

  bodyParts.push(`
    <h2>4. Сводные результаты психодиагностического обследования</h2>
    ${
      summaryRows.length > 0
        ? `${nextTbl('Сводные количественные и качественные показатели обследования')}
           <table class="gost">
             <tr>
               <th style="width:36%;">Диагностируемая сфера</th>
               <th style="width:16%;">Показатель</th>
               <th style="width:10%;">Стенайн (1–9)</th>
               <th style="width:38%;">Качественная характеристика</th>
             </tr>
             ${summaryRows.join('')}
           </table>`
        : `<p class="body">Количественные результаты отсутствуют.</p>`
    }
  `);

  // 5. Детальный анализ по отдельным методикам
  let subIdx = 0;
  const subParts: string[] = [];

  if (emotion) {
    subIdx++;
    const c = interpretEmotion(emotion);
    const orderedColors = emotion.colorOrder
      .map((cid, i) => {
        const mc = MOOD_COLORS.find((x) => x.id === cid);
        return mc ? `${i + 1} — ${stripEmoji(mc.name)}` : '';
      })
      .filter(Boolean)
      .join('; ');

    subParts.push(`
      <h3>5.${subIdx}. Эмоциональное состояние, тревожность и самооценка (${shortRuDate(emotion.timestamp)})</h3>
      <p class="body">${esc(c.headline)}. ${esc(c.psychologistSummary)}</p>
      ${nextTbl('Показатели шкал эмоциональной сферы')}
      <table class="gost">
        <tr>
          <th style="width:48%;">Шкала</th>
          <th style="width:14%;">Значение, %</th>
          <th style="width:38%;">Графический профиль</th>
        </tr>
        <tr>
          <td>Эмоциональный фон (жизнерадостность)</td>
          <td class="num">${emotion.scales.mood}</td>
          <td>${monoScaleCell(emotion.scales.mood)}</td>
        </tr>
        <tr>
          <td>Уровень тревожности (ниже — благоприятнее)</td>
          <td class="num">${emotion.scales.anxiety}</td>
          <td>${monoScaleCell(emotion.scales.anxiety)}</td>
        </tr>
        <tr>
          <td>Эмоциональная саморегуляция</td>
          <td class="num">${emotion.scales.regulation}</td>
          <td>${monoScaleCell(emotion.scales.regulation)}</td>
        </tr>
        <tr>
          <td>Энергетический ресурс (работоспособность)</td>
          <td class="num">${emotion.scales.energy}</td>
          <td>${monoScaleCell(emotion.scales.energy)}</td>
        </tr>
        <tr>
          <td>Самооценка — средний балл (${esc(emotion.selfEsteem.profileLabel)})</td>
          <td class="num">${emotion.selfEsteem.average}</td>
          <td>${monoScaleCell(emotion.selfEsteem.average)}</td>
        </tr>
      </table>
      ${nextTbl('Профиль самооценки по методике Т. Дембо — С. Я. Рубинштейн (0–100 баллов)')}
      <table class="gost">
        <tr>
          <th>Ум и способности</th>
          <th>Смелость и уверенность</th>
          <th>Дружба и общение</th>
          <th>Счастье и настроение</th>
          <th>Среднее значение</th>
        </tr>
        <tr>
          <td class="num">${emotion.selfEsteem.intellect}</td>
          <td class="num">${emotion.selfEsteem.confidence}</td>
          <td class="num">${emotion.selfEsteem.friendship}</td>
          <td class="num">${emotion.selfEsteem.happiness}</td>
          <td class="num"><strong>${emotion.selfEsteem.average}</strong></td>
        </tr>
      </table>
      <p class="body"><em>Ряд цветовых предпочтений (от наиболее предпочитаемого к отвергаемому):</em> ${esc(orderedColors)}.</p>
    `);
  }

  if (modality) {
    subIdx++;
    const c = interpretModality(modality);
    const norm = MODALITY_AGE_NORMS[modality.ageGroup];
    const diffStr = (v: number, n: number) => (v - n >= 0 ? `+${v - n}` : `${v - n}`);

    subParts.push(`
      <h3>5.${subIdx}. Мультимодальная память (${shortRuDate(modality.timestamp)})</h3>
      <p class="body">${esc(c.headline)}. ${esc(c.psychologistSummary)}</p>
      ${nextTbl(`Результаты исследования каналов памяти (возрастная норма ${modality.ageGroup} лет)`)}
      <table class="gost">
        <tr>
          <th style="width:38%;">Канал (модальность) памяти</th>
          <th style="width:14%;">Точность</th>
          <th style="width:12%;">Результат, %</th>
          <th style="width:12%;">Норма, %</th>
          <th style="width:12%;">Откл., п.п.</th>
          <th style="width:12%;">Профиль</th>
        </tr>
        <tr>
          <td>Слухоречевая память${modality.auditoryFallbackVisual ? ' (виз. предъявление)' : ''}</td>
          <td class="num">${modality.auditoryHits} / ${modality.auditoryTotal}</td>
          <td class="num">${modality.auditoryPct}</td>
          <td class="num">${norm.auditory}</td>
          <td class="num">${diffStr(modality.auditoryPct, norm.auditory)}</td>
          <td>${monoScaleCell(modality.auditoryPct)}</td>
        </tr>
        <tr>
          <td>Зрительно-знаковая память (фигуры)</td>
          <td class="num">${modality.visualHits} / ${modality.visualTotal}</td>
          <td class="num">${modality.visualPct}</td>
          <td class="num">${norm.visual}</td>
          <td class="num">${diffStr(modality.visualPct, norm.visual)}</td>
          <td>${monoScaleCell(modality.visualPct)}</td>
        </tr>
        <tr>
          <td>Наглядно-образная память (иллюстрации)</td>
          <td class="num">${modality.figurativeHits} / ${modality.figurativeTotal}</td>
          <td class="num">${modality.figurativePct}</td>
          <td class="num">${norm.figurative}</td>
          <td class="num">${diffStr(modality.figurativePct, norm.figurative)}</td>
          <td>${monoScaleCell(modality.figurativePct)}</td>
        </tr>
        <tr>
          <td>Комбинированная (образ + слово)</td>
          <td class="num">${modality.combinedHits} / ${modality.combinedTotal}</td>
          <td class="num">${modality.combinedPct}</td>
          <td class="num">${norm.combined}</td>
          <td class="num">${diffStr(modality.combinedPct, norm.combined)}</td>
          <td>${monoScaleCell(modality.combinedPct)}</td>
        </tr>
      </table>
      ${
        forWord
          ? ''
          : `${svgMonoModalityChart([
              { label: 'Слуховая', child: modality.auditoryPct, norm: norm.auditory },
              { label: 'Зрительная', child: modality.visualPct, norm: norm.visual },
              { label: 'Образная', child: modality.figurativePct, norm: norm.figurative },
              { label: 'Комбинир.', child: modality.combinedPct, norm: norm.combined },
            ])}
            ${nextFig('Сопоставление показателей каналов памяти обследуемого с возрастной нормой')}`
      }
      <p class="body">Дополнительные параметры: эффект двойного кодирования — ${modality.doubleCodingGain >= 0 ? `+${modality.doubleCodingGain}` : modality.doubleCodingGain} п.п.; общее число ложных тревог — ${modality.totalFalseAlarms}; количество повторных прослушиваний аудиоряда — ${modality.auditoryReplays}.</p>
    `);
  }

  if (capacity) {
    subIdx++;
    subParts.push(`
      <h3>5.${subIdx}. Объём кратковременной памяти (${shortRuDate(capacity.timestamp)})</h3>
      ${nextTbl('Количественные показатели объёма кратковременной памяти')}
      <table class="gost">
        <tr>
          <th>Общий индекс</th>
          <th>Уровень</th>
          <th>Зрительная сетка</th>
          <th>Слова (А. Р. Лурия)</th>
          <th>Ряд цифр (Дж. Миллер)</th>
          <th>Индекс Миллера</th>
        </tr>
        <tr>
          <td class="num"><strong>${capacity.totalScore} / 100</strong></td>
          <td class="center">${esc(capacity.levelLabel)}</td>
          <td class="num">${capacity.visualSpan} кл.</td>
          <td class="num">${capacity.wordSpan} / ${capacity.wordTotal}</td>
          <td class="num">${capacity.digitSpan} цифр</td>
          <td class="num"><strong>${capacity.millerIndex}</strong></td>
        </tr>
      </table>
    `);
  }

  if (temperament) {
    subIdx++;
    const c = interpretTemperament(temperament);
    subParts.push(`
      <h3>5.${subIdx}. Темперамент и свойства нервной системы (${shortRuDate(temperament.timestamp)})</h3>
      <p class="body">Ведущий профиль темперамента: <strong>${esc(temperament.label)}</strong>. Экстраверсия (E) = ${temperament.extraversion} баллов, эмоциональная чувствительность / нейротизм (N) = ${temperament.neuroticism} баллов, эмоциональная стабильность = ${temperament.stability} баллов. Среднее время ответа на утверждение — ${(temperament.avgAnswerMs / 1000).toFixed(1)} с.</p>
      <p class="body">Шкала искренности (социальной желательности, L): <strong>${temperament.lieScale}%</strong>${temperament.lieWarning ? ' — показатель повышен; при интерпретации необходимо учитывать тенденцию обследуемого к социально одобряемым ответам.' : ' — находится в пределах допустимой нормы, ответы можно считать достоверными.'}</p>
      ${nextTbl('Структура темперамента и характеристики высшей нервной деятельности')}
      <table class="gost">
        <tr>
          <th style="width:42%;">Компонент темперамента</th>
          <th style="width:16%;">Доля, %</th>
          <th style="width:42%;">Графический профиль</th>
        </tr>
        <tr><td>Сангвинический</td><td class="num">${temperament.shares.sanguine}</td><td>${monoScaleCell(temperament.shares.sanguine)}</td></tr>
        <tr><td>Холерический</td><td class="num">${temperament.shares.choleric}</td><td>${monoScaleCell(temperament.shares.choleric)}</td></tr>
        <tr><td>Флегматический</td><td class="num">${temperament.shares.phlegmatic}</td><td>${monoScaleCell(temperament.shares.phlegmatic)}</td></tr>
        <tr><td>Меланхолический</td><td class="num">${temperament.shares.melancholic}</td><td>${monoScaleCell(temperament.shares.melancholic)}</td></tr>
      </table>
      <p class="body">Свойства нервной системы (ориентировочно, по И. П. Павлову): сила — ${esc(temperament.nervousSystem.strength)}; уравновешенность — ${esc(temperament.nervousSystem.balance)}; подвижность — ${esc(temperament.nervousSystem.mobility)}.</p>
      ${
        c.keyFindings.length > 2
          ? `<ul>${c.keyFindings.slice(2).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`
          : ''
      }
      ${
        forWord
          ? ''
          : `${svgEysenckMonoChart(temperament.extraversion, temperament.neuroticism)}
             ${nextFig('Расположение профиля обследуемого в двухфакторной модели Г. Айзенка')}`
      }
    `);
  }

  if (thinking) {
    subIdx++;
    const c = interpretThinking(thinking);
    subParts.push(`
      <h3>5.${subIdx}. Мышление, логика и произвольное внимание (${shortRuDate(thinking.timestamp)})</h3>
      <p class="body">${esc(c.headline)}. Интегральный когнитивный индекс составляет ${thinking.cognitiveIndex} из 100 баллов (${esc(thinking.levelLabel)}).</p>
      ${nextTbl('Результаты субтестов мышления и пробы Дж. Струпа')}
      <table class="gost">
        <tr>
          <th style="width:44%;">Субтест</th>
          <th style="width:16%;">Выполнение</th>
          <th style="width:14%;">Точность, %</th>
          <th style="width:26%;">Профиль</th>
        </tr>
        <tr>
          <td>Словесно-логические аналогии</td>
          <td class="num">${thinking.verbalCorrect} / ${thinking.verbalTotal}</td>
          <td class="num">${thinking.verbalLogicPct}</td>
          <td>${monoScaleCell(thinking.verbalLogicPct)}</td>
        </tr>
        <tr>
          <td>Наглядно-образные матрицы</td>
          <td class="num">${thinking.visualCorrect} / ${thinking.visualTotal}</td>
          <td class="num">${thinking.visualMatrixPct}</td>
          <td>${monoScaleCell(thinking.visualMatrixPct)}</td>
        </tr>
        <tr>
          <td>Тормозной контроль внимания (тест Струпа)</td>
          <td class="num">ошибок: ${thinking.stroopErrors}</td>
          <td class="num">${thinking.stroopAccuracyPct}</td>
          <td>${monoScaleCell(thinking.stroopAccuracyPct)}</td>
        </tr>
      </table>
      <p class="body">Временные параметры пробы Дж. Струпа: среднее время реакции в конгруэнтных пробах — ${thinking.stroopCongruentMs} мс, в неконгруэнтных (конфликтных) пробах — ${thinking.stroopIncongruentMs} мс, величина интерференции — +${thinking.stroopInterferenceMs} мс. Выраженность импульсивности: ${esc(thinking.impulsivityFlag)}.</p>
    `);
  }

  if (career) {
    subIdx++;
    const profs = syn.synergeticProfessions;
    subParts.push(`
      <h3>5.${subIdx}. Профессиональные склонности и способности (${shortRuDate(career.timestamp)})</h3>
      <p class="body">Ведущая сфера интересов по Е. А. Климову: <strong>${esc(KLIMOV_META[career.topSphere].name)}</strong> (${career.klimov[career.topSphere]}%); дополнительная сфера — ${esc(KLIMOV_META[career.secondSphere].name)} (${career.klimov[career.secondSphere]}%). Трёхбуквенный код профессиональной направленности по Дж. Холланду (RIASEC): <strong>${esc(career.hollandCode)}</strong>.</p>
      ${nextTbl('Выраженность склонностей к профессиональным сферам (Е. А. Климов)')}
      <table class="gost">
        <tr>
          <th style="width:46%;">Сфера деятельности</th>
          <th style="width:16%;">Выраженность, %</th>
          <th style="width:38%;">Графический профиль</th>
        </tr>
        ${(Object.keys(KLIMOV_META) as Array<keyof typeof KLIMOV_META>)
          .map(
            (k) => `
            <tr>
              <td>${esc(KLIMOV_META[k].name)}</td>
              <td class="num">${career.klimov[k]}</td>
              <td>${monoScaleCell(career.klimov[k])}</td>
            </tr>`
          )
          .join('')}
      </table>
      ${nextTbl(`Наиболее подходящие направления и виды дополнительной занятости (${child.ageGroup} лет)`)}
      <table class="gost">
        <tr>
          <th style="width:5%;">№</th>
          <th style="width:32%;">Направление / профессия</th>
          <th style="width:11%;">Соотв., %</th>
          <th style="width:24%;">Опорные учебные предметы</th>
          <th style="width:28%;">Рекомендуемые объединения по интересам</th>
        </tr>
        ${profs
          .slice(0, 6)
          .map(
            (p, idx) => `
            <tr>
              <td class="num">${idx + 1}</td>
              <td><strong>${esc(p.title)}</strong><br/><span style="font-size:10pt;">(${esc(p.reasonTags.join(', '))})</span></td>
              <td class="num">${p.matchPct}%</td>
              <td>${esc(p.schoolSubjects.join(', '))}</td>
              <td>${esc(p.clubsByAge[child.ageGroup])}</td>
            </tr>`
          )
          .join('')}
      </table>
    `);
  }

  if (subParts.length > 0) {
    bodyParts.push(`
      <h2>5. Анализ результатов по отдельным методикам</h2>
      ${subParts.join('\n')}
    `);
  }

  // 6. Обобщённое заключение + межметодические гипотезы
  const flagKindLabel = (t: string) =>
    t === 'warning'
      ? 'Зона повышенного внимания'
      : t === 'strength'
        ? 'Ресурсная характеристика'
        : 'Диагностическая гипотеза';

  bodyParts.push(`
    <h2>6. Обобщённое психологическое заключение</h2>
    <p class="body">${esc(syn.executiveSummary)}</p>
    <p class="body"><strong>Опорные ресурсы (сильные стороны):</strong></p>
    <ul>
      ${syn.strengths.map((s) => `<li>${esc(s)}</li>`).join('')}
    </ul>
    <p class="body"><strong>Зоны внимания и потенциального роста:</strong></p>
    <ul>
      ${(syn.attentionZones.length
        ? syn.attentionZones
        : ['Выраженных зон риска по результатам выполненных методик не выявлено.']
      )
        .map((s) => `<li>${esc(s)}</li>`)
        .join('')}
    </ul>
    ${
      syn.flags.length > 0
        ? `<p class="body"><strong>Межметодические (кросс-тестовые) закономерности и гипотезы:</strong></p>
           <ul>
             ${syn.flags
               .map(
                 (f) =>
                   `<li><strong>${esc(f.title)}</strong> (${flagKindLabel(f.type)}): ${esc(f.detail)}</li>`
               )
               .join('')}
           </ul>`
        : ''
    }
  `);

  // 7. Психолого-педагогические рекомендации
  bodyParts.push(`
    <h2>7. Психолого-педагогические рекомендации</h2>
    <h3>7.1. Педагогу-психологу (направления сопровождения)</h3>
    <ul>
      ${(syn.psychologistPlan.length
        ? syn.psychologistPlan
        : ['Для составления развёрнутой программы сопровождения рекомендуется завершить полную диагностическую батарею.']
      )
        .map((x) => `<li>${esc(x)}</li>`)
        .join('')}
    </ul>

    <h3>7.2. Родителям (законным представителям)</h3>
    <ul>
      ${(syn.parentGuide.length
        ? syn.parentGuide
        : ['Поддерживать учебную мотивацию ребёнка в доброжелательной атмосфере без интеллектуальных перегрузок.']
      )
        .map((x) => `<li>${esc(x)}</li>`)
        .join('')}
    </ul>

    <h3>7.3. Педагогическим работникам</h3>
    <ul>
      ${(syn.teacherGuide.length
        ? syn.teacherGuide
        : ['Учитывать индивидуальный темп деятельности и ведущий канал восприятия учащегося.']
      )
        .map((x) => `<li>${esc(x)}</li>`)
        .join('')}
    </ul>

    <h3>7.4. Индивидуальные приёмы организации учебной деятельности</h3>
    ${nextTbl('Рекомендуемые стратегии запоминания и усвоения учебного материала')}
    <table class="gost">
      <tr>
        <th style="width:28%;">Вид учебной задачи</th>
        <th style="width:72%;">Рекомендуемая стратегия работы</th>
      </tr>
      ${syn.howToStudy
        .map(
          (r) => `
          <tr>
            <td><strong>${esc(r.subject)}</strong></td>
            <td>${esc(r.strategy)}</td>
          </tr>`
        )
        .join('')}
    </table>
  `);

  // 8. План сопровождения на 4 недели
  bodyParts.push(`
    <h2>8. Примерный план развивающего сопровождения (4 недели)</h2>
    ${nextTbl('Этапный план коррекционно-развивающей и профилактической работы')}
    <table class="gost">
      <tr>
        <th style="width:15%;">Этап</th>
        <th style="width:25%;">Целевой фокус</th>
        <th style="width:30%;">Интерактивные упражнения</th>
        <th style="width:30%;">Очная работа / домашняя практика</th>
      </tr>
      ${syn.weeklyPlan
        .map(
          (w) => `
          <tr>
            <td class="center"><strong>${esc(w.week)}</strong></td>
            <td>${esc(w.focus)}</td>
            <td>${esc(w.vaniaTools)}</td>
            <td>${esc(w.offlinePractice)}</td>
          </tr>`
        )
        .join('')}
    </table>
  `);

  // 9. Прогноз и повторная диагностика
  bodyParts.push(`
    <h2>9. Рекомендуемые сроки повторной диагностики</h2>
    <p class="body">Контрольное (повторное) обследование для оценки динамики показателей рекомендуется провести через 4–8 недель (планируемая дата: «_____» ________________ 20___ г.).</p>
  `);

  const orgName = specialist.organization.trim();
  const specName = specialist.psychologistName.trim();
  const docHeading = singleTestTitle
    ? 'ПРОТОКОЛ ПСИХОДИАГНОСТИЧЕСКОГО ОБСЛЕДОВАНИЯ'
    : 'ПСИХОЛОГИЧЕСКОЕ ЗАКЛЮЧЕНИЕ';
  const docSub = singleTestTitle
    ? `Методика: ${singleTestTitle}`
    : 'по результатам первичной (скрининговой) психодиагностики';

  const wordHeaderXml = forWord
    ? `<!--[if gte mso 9]>
  <xml>
    <w:WordDocument>
      <w:View>Print</w:View>
      <w:Zoom>100</w:Zoom>
      <w:DoNotOptimizeForBrowser/>
    </w:WordDocument>
  </xml>
  <![endif]-->`
    : '';

  const wordNs = forWord
    ? ' xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"'
    : '';

  return `<!DOCTYPE html>
<html lang="ru"${wordNs}>
<head>
  <meta charset="UTF-8" />
  <title>${esc(docHeading)} — ${esc(child.name)}</title>
  ${wordHeaderXml}
  <style>${REPORT_BY_STANDARD_CSS}</style>
</head>
<body class="${forWord ? 'word-body' : ''}">
  ${
    forWord
      ? ''
      : `<div class="toolbar">
          <button class="btn-print" onclick="window.print()">Печать / Сохранить в PDF (A4)</button>
        </div>`
  }
  <div class="sheet WordSection1 ${forWord ? 'word-sheet' : ''}">
    <div class="conf-stamp">Конфиденциально</div>

    <div class="org-header">
      <div class="org-name">${
        orgName
          ? esc(orgName)
          : '_________________________________________________________________'
      }</div>
      ${
        orgName
          ? ''
          : '<div style="font-size:9pt;font-style:italic;">(наименование учреждения образования / организации)</div>'
      }
      <div style="margin-top:2pt;">Социально-педагогическая и психологическая служба (кабинет педагога-психолога)</div>
    </div>

    <div class="doc-title">${esc(docHeading)}</div>
    <div class="doc-subtitle">${esc(docSub)}</div>
    <div class="doc-reg">Регистрационный № _________ &nbsp;&nbsp;&nbsp; ${esc(officialRuDate())}</div>

    ${bodyParts.join('\n')}

    <div class="note-block">
      <strong>Примечание.</strong> ${esc(FORMAL_DISCLAIMER)}
    </div>

    <table class="sigs">
      <tr>
        <td style="width:36%;">Педагог-психолог</td>
        <td style="width:28%;border-bottom:0.5pt solid #000;">&nbsp;</td>
        <td style="width:4%;">&nbsp;</td>
        <td style="width:32%;border-bottom:0.5pt solid #000;text-align:center;">${specName ? esc(specName) : '&nbsp;'}</td>
      </tr>
      <tr>
        <td></td>
        <td class="sig-hint">(подпись)</td>
        <td></td>
        <td class="sig-hint">(инициалы, фамилия)</td>
      </tr>
      <tr>
        <td colspan="4" style="padding-top:10pt;">Дата составления: ${esc(officialRuDate())}</td>
      </tr>
      <tr>
        <td style="padding-top:12pt;">С рекомендациями ознакомлен(а)<br/><span style="font-size:10pt;">(законный представитель):</span></td>
        <td style="border-bottom:0.5pt solid #000;">&nbsp;</td>
        <td>&nbsp;</td>
        <td style="border-bottom:0.5pt solid #000;">&nbsp;</td>
      </tr>
      <tr>
        <td></td>
        <td class="sig-hint">(подпись, дата)</td>
        <td></td>
        <td class="sig-hint">(инициалы, фамилия)</td>
      </tr>
    </table>
  </div>
</body>
</html>`;
}

export function downloadFullHtmlReport(
  data: ChildDossierData,
  specialist: SpecialistMeta,
  singleTestTitle?: string
): void {
  const html = buildFullDossierHtml(data, specialist, false, singleTestTitle);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const prefix = singleTestTitle ? 'protokol' : 'psihologicheskoe_zaklyuchenie';
  triggerDownload(blob, `${prefix}_${safeFileSlug(data.child.name)}_${dateStamp()}.html`);
}

export function downloadFullDocReport(
  data: ChildDossierData,
  specialist: SpecialistMeta,
  singleTestTitle?: string
): void {
  const html = buildFullDossierHtml(data, specialist, true, singleTestTitle);
  const blob = new Blob(['\uFEFF', html], { type: 'application/msword;charset=utf-8' });
  const prefix = singleTestTitle ? 'protokol' : 'psihologicheskoe_zaklyuchenie';
  triggerDownload(blob, `${prefix}_${safeFileSlug(data.child.name)}_${dateStamp()}.doc`);
}

export function printFullPdfReport(
  data: ChildDossierData,
  specialist: SpecialistMeta,
  singleTestTitle?: string
): void {
  const html = buildFullDossierHtml(data, specialist, false, singleTestTitle);
  const win = window.open('', '_blank', 'width=940,height=800');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    window.setTimeout(() => win.print(), 350);
    return;
  }
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow?.document;
  if (doc) {
    doc.open();
    doc.write(html);
    doc.close();
    iframe.contentWindow?.focus();
    window.setTimeout(() => {
      iframe.contentWindow?.print();
      window.setTimeout(() => document.body.removeChild(iframe), 1000);
    }, 350);
  }
}

export function downloadFullTxtReport(
  data: ChildDossierData,
  specialist: SpecialistMeta,
  singleTestTitle?: string
): void {
  const { child, emotion, modality, temperament, career, thinking, capacity } = data;
  const syn = buildComprehensiveSynthesis(data);
  const methods = buildUsedMethodsList(data);
  const genderLabel =
    child.gender === 'boy' ? 'мужской' : child.gender === 'girl' ? 'женский' : 'не указан';

  const clean = (s: string) => stripEmoji(s);
  const heading = singleTestTitle
    ? 'ПРОТОКОЛ ПСИХОДИАГНОСТИЧЕСКОГО ОБСЛЕДОВАНИЯ'
    : 'ПСИХОЛОГИЧЕСКОЕ ЗАКЛЮЧЕНИЕ';

  const lines: string[] = [
    '                                                      Конфиденциально',
    '',
    clean(
      specialist.organization.trim() ||
        '____________________________________________________________________'
    ),
    'Социально-педагогическая и психологическая служба (кабинет педагога-психолога)',
    '------------------------------------------------------------------------',
    '',
    heading,
    singleTestTitle
      ? `Методика: ${clean(singleTestTitle)}`
      : 'по результатам первичной (скрининговой) психодиагностики',
    `Регистрационный № ______ от ${officialRuDate()}`,
    '',
    '1. ОБЩИЕ СВЕДЕНИЯ ОБ ОБСЛЕДУЕМОМ',
    `Ф.И.О. (шифр):          ${clean(child.name)}`,
    `Возраст / группа норм:  ${child.ageYears} лет (${child.ageGroup} лет)`,
    `Класс / группа:         ${clean(child.grade || 'не указан')}`,
    `Пол:                    ${genderLabel}`,
    `Запрос:                 ${clean(child.referralReason || 'Плановая диагностика')}`,
    `Педагог-психолог:       ${clean(specialist.psychologistName || '________________________')}`,
    `Выполнено методик:      ${syn.completedCount} из ${syn.totalBatteryCount}`,
    '',
    '2. ИСПОЛЬЗОВАННЫЙ ДИАГНОСТИЧЕСКИЙ ИНСТРУМЕНТАРИЙ',
  ];

  if (methods.length > 0) {
    methods.forEach((m, i) => lines.push(`${i + 1}. ${clean(m)}`));
  } else {
    lines.push('Методики не пройдены.');
  }

  lines.push('');
  lines.push('3. ОСОБЕННОСТИ ПОВЕДЕНИЯ В ПРОЦЕССЕ ОБСЛЕДОВАНИЯ');
  lines.push(
    child.psychologistNotes.trim()
      ? clean(child.psychologistNotes.trim())
      : '________________________________________________________________________'
  );

  lines.push('');
  lines.push('4. РЕЗУЛЬТАТЫ ПО ОТДЕЛЬНЫМ МЕТОДИКАМ');

  if (emotion) {
    const c = interpretEmotion(emotion);
    lines.push('');
    lines.push(`Эмоциональное состояние и самооценка (${shortRuDate(emotion.timestamp)}):`);
    lines.push(`  Индекс благополучия: ${emotion.balanceIndex}/100 (стенайн ${scoreToStanine(emotion.balanceIndex).stanine}/9), уровень: ${clean(emotion.levelLabel)}.`);
    lines.push(`  Шкалы: фон — ${emotion.scales.mood}%, тревожность — ${emotion.scales.anxiety}%, регуляция — ${emotion.scales.regulation}%, энергия — ${emotion.scales.energy}%.`);
    lines.push(`  Самооценка (Дембо — Рубинштейн): ${emotion.selfEsteem.average}/100 (${clean(emotion.selfEsteem.profileLabel)}) [ум: ${emotion.selfEsteem.intellect}; уверенность: ${emotion.selfEsteem.confidence}; дружба: ${emotion.selfEsteem.friendship}; счастье: ${emotion.selfEsteem.happiness}].`);
    c.keyFindings.forEach((f) => lines.push(`  - ${clean(f)}`));
  }
  if (modality) {
    const c = interpretModality(modality);
    const norm = MODALITY_AGE_NORMS[modality.ageGroup];
    lines.push('');
    lines.push(`Мультимодальная память (${shortRuDate(modality.timestamp)}):`);
    lines.push(`  Слухоречевая: ${modality.auditoryPct}% (норма ${norm.auditory}%, ${modality.auditoryHits}/${modality.auditoryTotal}).`);
    lines.push(`  Зрительно-знаковая: ${modality.visualPct}% (норма ${norm.visual}%, ${modality.visualHits}/${modality.visualTotal}).`);
    lines.push(`  Наглядно-образная: ${modality.figurativePct}% (норма ${norm.figurative}%, ${modality.figurativeHits}/${modality.figurativeTotal}).`);
    lines.push(`  Комбинированная: ${modality.combinedPct}% (норма ${norm.combined}%, ${modality.combinedHits}/${modality.combinedTotal}).`);
    lines.push(`  Эффект двойного кодирования: ${modality.doubleCodingGain >= 0 ? `+${modality.doubleCodingGain}` : modality.doubleCodingGain} п.п.; ведущий канал: ${clean(modality.dominantLabel)}.`);
    c.keyFindings.forEach((f) => lines.push(`  - ${clean(f)}`));
  }
  if (capacity) {
    lines.push('');
    lines.push(`Объём кратковременной памяти (${shortRuDate(capacity.timestamp)}):`);
    lines.push(`  Индекс: ${capacity.totalScore}/100 (${clean(capacity.levelLabel)}), индекс Миллера: ${capacity.millerIndex}.`);
    lines.push(`  Зрительная сетка: ${capacity.visualSpan} кл.; слова (Лурия): ${capacity.wordSpan}/${capacity.wordTotal}; ряд цифр: ${capacity.digitSpan}.`);
  }
  if (temperament) {
    const c = interpretTemperament(temperament);
    lines.push('');
    lines.push(`Темперамент и свойства нервной системы (${shortRuDate(temperament.timestamp)}):`);
    lines.push(`  Профиль: ${clean(temperament.label)} (E=${temperament.extraversion}, N=${temperament.neuroticism}, L=${temperament.lieScale}%).`);
    lines.push(`  Доли: сангвиник ${temperament.shares.sanguine}%, холерик ${temperament.shares.choleric}%, флегматик ${temperament.shares.phlegmatic}%, меланхолик ${temperament.shares.melancholic}%.`);
    c.keyFindings.forEach((f) => lines.push(`  - ${clean(f)}`));
  }
  if (thinking) {
    const c = interpretThinking(thinking);
    lines.push('');
    lines.push(`Мышление и произвольное внимание (${shortRuDate(thinking.timestamp)}):`);
    lines.push(`  Когнитивный индекс: ${thinking.cognitiveIndex}/100 (${clean(thinking.levelLabel)}).`);
    lines.push(`  Аналогии: ${thinking.verbalLogicPct}% (${thinking.verbalCorrect}/${thinking.verbalTotal}); матрицы: ${thinking.visualMatrixPct}% (${thinking.visualCorrect}/${thinking.visualTotal}); Струп: ${thinking.stroopAccuracyPct}% (ошибок: ${thinking.stroopErrors}, интерференция: +${thinking.stroopInterferenceMs} мс, импульсивность: ${clean(thinking.impulsivityFlag)}).`);
    c.keyFindings.forEach((f) => lines.push(`  - ${clean(f)}`));
  }
  if (career) {
    lines.push('');
    lines.push(`Профессиональные склонности и способности (${shortRuDate(career.timestamp)}):`);
    lines.push(`  Ведущая сфера (Е. А. Климов): ${clean(KLIMOV_META[career.topSphere].name)}; код Дж. Холланда: ${career.hollandCode}.`);
    syn.synergeticProfessions.slice(0, 6).forEach((p, idx) => {
      lines.push(`  ${idx + 1}. ${clean(p.title)} — ${p.matchPct}% (объединения по интересам: ${clean(p.clubsByAge[child.ageGroup])}).`);
    });
  }

  lines.push('');
  lines.push('5. ОБОБЩЁННОЕ ПСИХОЛОГИЧЕСКОЕ ЗАКЛЮЧЕНИЕ');
  lines.push(clean(syn.executiveSummary));
  if (syn.flags.length > 0) {
    lines.push('');
    lines.push('Межметодические закономерности и гипотезы:');
    syn.flags.forEach((f) => lines.push(`  - ${clean(f.title)}: ${clean(f.detail)}`));
  }

  lines.push('');
  lines.push('6. ПСИХОЛОГО-ПЕДАГОГИЧЕСКИЕ РЕКОМЕНДАЦИИ');
  lines.push('6.1. Педагогу-психологу:');
  syn.psychologistPlan.forEach((r) => lines.push(`  - ${clean(r)}`));
  lines.push('6.2. Родителям (законным представителям):');
  syn.parentGuide.forEach((r) => lines.push(`  - ${clean(r)}`));
  lines.push('6.3. Педагогическим работникам:');
  syn.teacherGuide.forEach((r) => lines.push(`  - ${clean(r)}`));
  lines.push('6.4. Индивидуальные приёмы организации учебной деятельности:');
  syn.howToStudy.forEach((h) => lines.push(`  - ${clean(h.subject)}: ${clean(h.strategy)}`));

  lines.push('');
  lines.push('7. ПРИМЕРНЫЙ ПЛАН СОПРОВОЖДЕНИЯ (4 НЕДЕЛИ)');
  syn.weeklyPlan.forEach((w) =>
    lines.push(
      `  ${clean(w.week)}: ${clean(w.focus)} | Упражнения: ${clean(w.vaniaTools)} | Очная практика: ${clean(w.offlinePractice)}`
    )
  );

  lines.push('');
  lines.push(`ПРИМЕЧАНИЕ: ${FORMAL_DISCLAIMER}`);
  lines.push('');
  lines.push(
    `Педагог-психолог _____________________ / ${clean(specialist.psychologistName || '________________')} /`
  );
  lines.push(`Дата составления: ${officialRuDate()}`);
  lines.push(
    'С рекомендациями ознакомлен(а) (законный представитель): ______________ / ________________ /'
  );

  const blob = new Blob(['\uFEFF', lines.join('\r\n')], {
    type: 'text/plain;charset=utf-8',
  });
  const prefix = singleTestTitle ? 'protokol' : 'psihologicheskoe_zaklyuchenie';
  triggerDownload(blob, `${prefix}_${safeFileSlug(child.name)}_${dateStamp()}.txt`);
}

function csvCell(v: unknown): string {
  const s = stripEmoji(String(v ?? '')).replace(/"/g, '""');
  return `"${s}"`;
}

/** Excel-compatible Russian CSV (UTF-8 BOM + semicolon separator) for all children in cabinet */
export function downloadCabinetCsv(bundle: PsychBackupBundle): void {
  const headers = [
    'Ф.И.О. / шифр',
    'Возраст',
    'Группа норм',
    'Класс / группа',
    'Эмоц. индекс',
    'Эмоц. уровень',
    'Фон, %',
    'Тревожность, %',
    'Регуляция, %',
    'Энергия, %',
    'Самооценка',
    'Слуховая память, %',
    'Зрительная память, %',
    'Образная память, %',
    'Комбинированная память, %',
    'Ведущий канал',
    'Темперамент',
    'Экстраверсия (E)',
    'Нейротизм (N)',
    'Шкала искренности (L), %',
    'Когнитивный индекс',
    'Слов. логика, %',
    'Матрицы, %',
    'Тест Струпа, %',
    'Интерференция Струпа, мс',
    'Импульсивность',
    'Ведущая сфера (Климов)',
    'Код Холланда (RIASEC)',
    'Приоритетное направление',
    'Наблюдения психолога',
  ];

  const rows = bundle.children.map((ch) => {
    const emo = bundle.emotionResults.find((r) => r.childId === ch.id);
    const mod = bundle.modalityResults.find((r) => r.childId === ch.id);
    const tmp = bundle.temperamentResults.find((r) => r.childId === ch.id);
    const thk = bundle.thinkingResults.find((r) => r.childId === ch.id);
    const car = bundle.careerResults.find((r) => r.childId === ch.id);

    return [
      ch.name,
      ch.ageYears,
      ch.ageGroup,
      ch.grade,
      emo?.balanceIndex ?? '',
      emo?.levelLabel ?? '',
      emo?.scales.mood ?? '',
      emo?.scales.anxiety ?? '',
      emo?.scales.regulation ?? '',
      emo?.scales.energy ?? '',
      emo ? `${emo.selfEsteem.average} (${emo.selfEsteem.profileLabel})` : '',
      mod?.auditoryPct ?? '',
      mod?.visualPct ?? '',
      mod?.figurativePct ?? '',
      mod?.combinedPct ?? '',
      mod?.dominantLabel ?? '',
      tmp?.label ?? '',
      tmp?.extraversion ?? '',
      tmp?.neuroticism ?? '',
      tmp?.lieScale ?? '',
      thk?.cognitiveIndex ?? '',
      thk?.verbalLogicPct ?? '',
      thk?.visualMatrixPct ?? '',
      thk?.stroopAccuracyPct ?? '',
      thk?.stroopInterferenceMs ?? '',
      thk?.impulsivityFlag ?? '',
      car ? KLIMOV_META[car.topSphere].name : '',
      car?.hollandCode ?? '',
      car?.topProfessions[0]?.title ?? '',
      ch.psychologistNotes.replace(/\s+/g, ' ').trim(),
    ]
      .map(csvCell)
      .join(';');
  });

  const csv = [headers.map(csvCell).join(';'), ...rows].join('\r\n');
  const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' });
  triggerDownload(blob, `svodnaya_vedomost_psihologa_${dateStamp()}.csv`);
}

export function downloadJsonBackup(
  bundle: PsychBackupBundle,
  filenamePrefix = 'baza_psihodiagnostiki'
): void {
  const json = JSON.stringify(bundle, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  triggerDownload(blob, `${filenamePrefix}_${dateStamp()}.json`);
}

const SINGLE_TEST_TITLES: Record<SingleReportPayload['kind'], string> = {
  emotion: 'Скрининг эмоционального состояния, тревожности и самооценки',
  modality: 'Мультимодальная диагностика кратковременной памяти',
  temperament: 'Диагностика типа темперамента и свойств нервной системы',
  career: 'Диагностика профессиональных склонностей и способностей',
  thinking: 'Скрининг мышления и произвольного внимания (тест Струпа)',
};

/** Быстрый экспорт протокола одной методики в официальном формате (без логотипов) */
export function exportSingleTest(
  payload: SingleReportPayload,
  child: ChildProfile,
  specialist: SpecialistMeta,
  format: 'html' | 'doc' | 'txt' | 'pdf'
): void {
  const dossier: ChildDossierData = { child };
  if (payload.kind === 'emotion') dossier.emotion = payload.record;
  if (payload.kind === 'modality') dossier.modality = payload.record;
  if (payload.kind === 'temperament') dossier.temperament = payload.record;
  if (payload.kind === 'career') dossier.career = payload.record;
  if (payload.kind === 'thinking') dossier.thinking = payload.record;

  const title = SINGLE_TEST_TITLES[payload.kind];

  if (format === 'html') downloadFullHtmlReport(dossier, specialist, title);
  else if (format === 'doc') downloadFullDocReport(dossier, specialist, title);
  else if (format === 'txt') downloadFullTxtReport(dossier, specialist, title);
  else printFullPdfReport(dossier, specialist, title);
}
