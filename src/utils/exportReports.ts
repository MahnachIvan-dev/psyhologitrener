import type {
  ChildProfile,
  SingleReportPayload,
  SpecialistMeta,
} from '../types/psych';
import type { PsychBackupBundle } from '../store/usePsychStore';
import {
  DIAGNOSTIC_DISCLAIMER,
  KLIMOV_META,
  MODALITY_AGE_NORMS,
  MOOD_COLORS,
  TEMPERAMENT_INFO,
} from '../data/psychTestsData';
import {
  buildComprehensiveSynthesis,
  interpretCareer,
  interpretEmotion,
  interpretModality,
  interpretTemperament,
  interpretThinking,
  type ChildDossierData,
} from './psychReportEngine';

function esc(str: string | number | undefined | null): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeFileSlug(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^a-zа-яё0-9_-]+/gi, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || 'rebenok';
}

function dateStamp(ts = Date.now()): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function ruDateTime(ts = Date.now()): string {
  return new Date(ts).toLocaleString('ru-RU', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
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

/** Inline SVG horizontal bar helper for crystal-clear offline HTML/PDF/Word reports */
function svgBarRow(label: string, value: number, color: string, norm?: number): string {
  const w = Math.max(0, Math.min(100, Math.round(value)));
  const normMark =
    norm !== undefined
      ? `<div style="position:absolute;left:${norm}%;top:-2px;bottom:-2px;width:2px;background:#0f172a;opacity:.55" title="Норма ${norm}%"></div>`
      : '';
  return `
    <div style="margin:7px 0;">
      <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700;margin-bottom:3px;color:#1e293b;">
        <span>${esc(label)}</span>
        <span style="font-family:monospace;">${w}%${norm !== undefined ? ` <span style="color:#64748b;font-weight:500;">(норма ${norm}%)</span>` : ''}</span>
      </div>
      <div style="position:relative;height:11px;background:#e2e8f0;border-radius:999px;overflow:visible;">
        <div style="height:100%;width:${w}%;background:${color};border-radius:999px;"></div>
        ${normMark}
      </div>
    </div>
  `;
}

/** Inline SVG 2D Eysenck Temperament Quadrant */
function svgEysenckChart(extraversion: number, neuroticism: number): string {
  const cx = 20 + (extraversion / 100) * 180;
  const cy = 20 + ((100 - neuroticism) / 100) * 180;
  return `
    <svg width="220" height="220" viewBox="0 0 220 220" xmlns="http://www.w3.org/2000/svg" style="display:block;border:1px solid #cbd5e1;border-radius:12px;background:#f8fafc;">
      <rect x="20" y="20" width="90" height="90" fill="#eef2ff" />
      <rect x="110" y="20" width="90" height="90" fill="#fef2f2" />
      <rect x="20" y="110" width="90" height="90" fill="#ecfdf5" />
      <rect x="110" y="110" width="90" height="90" fill="#fffbeb" />
      <line x1="110" y1="14" x2="110" y2="206" stroke="#475569" stroke-width="1.5" />
      <line x1="14" y1="110" x2="206" y2="110" stroke="#475569" stroke-width="1.5" />
      <text x="65" y="42" text-anchor="middle" font-size="9" font-weight="700" fill="#4338ca">МЕЛАНХОЛИК</text>
      <text x="155" y="42" text-anchor="middle" font-size="9" font-weight="700" fill="#b91c1c">ХОЛЕРИК</text>
      <text x="65" y="188" text-anchor="middle" font-size="9" font-weight="700" fill="#047857">ФЛЕГМАТИК</text>
      <text x="155" y="188" text-anchor="middle" font-size="9" font-weight="700" fill="#b45309">САНГВИНИК</text>
      <text x="110" y="11" text-anchor="middle" font-size="8" fill="#64748b">Чувствительность ↑</text>
      <text x="110" y="216" text-anchor="middle" font-size="8" fill="#64748b">Стабильность ↓</text>
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="10" fill="#2563eb" fill-opacity="0.22" />
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="5.5" fill="#2563eb" stroke="#ffffff" stroke-width="2" />
    </svg>
  `;
}

const REPORT_BASE_CSS = `
  @page { size: A4; margin: 13mm; }
  * { box-sizing: border-box; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "DejaVu Sans", Arial, sans-serif;
    color: #0f172a;
    background: #f1f5f9;
    margin: 0;
    padding: 20px;
    line-height: 1.5;
    font-size: 13px;
  }
  .page {
    max-width: 820px;
    margin: 0 auto;
    background: #ffffff;
    border-radius: 16px;
    padding: 28px 32px;
    box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08);
  }
  .toolbar {
    max-width: 820px;
    margin: 0 auto 14px;
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }
  .btn-print {
    background: #0f172a;
    color: #fff;
    border: none;
    border-radius: 10px;
    padding: 10px 18px;
    font-weight: 700;
    cursor: pointer;
    font-size: 13px;
  }
  .header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    border-bottom: 2px solid #0f172a;
    padding-bottom: 14px;
    margin-bottom: 18px;
    gap: 16px;
  }
  .brand {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    background: #050608;
    color: #fff;
    padding: 7px 14px;
    border-radius: 10px;
    font-weight: 900;
    letter-spacing: 0.14em;
    font-size: 15px;
  }
  h1 { font-size: 21px; margin: 8px 0 4px; color: #0f172a; }
  h2 {
    font-size: 15px;
    margin: 22px 0 10px;
    padding: 6px 12px;
    background: #f1f5f9;
    border-left: 4px solid #2563eb;
    border-radius: 0 8px 8px 0;
    color: #0f172a;
    page-break-after: avoid;
  }
  h3 { font-size: 13px; margin: 12px 0 6px; color: #1e293b; }
  .meta-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 8px 18px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 12px 16px;
    margin-bottom: 16px;
    font-size: 12px;
  }
  .kpi-row {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
    margin: 12px 0 16px;
  }
  .kpi {
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 10px 12px;
    background: #ffffff;
  }
  .kpi .lbl { font-size: 10px; text-transform: uppercase; color: #64748b; font-weight: 700; }
  .kpi .val { font-size: 19px; font-weight: 900; color: #0f172a; margin-top: 2px; }
  .kpi .sub { font-size: 11px; color: #475569; }
  .card {
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 13px 15px;
    margin: 10px 0;
    page-break-inside: avoid;
  }
  .flag-warning { background: #fff7ed; border-color: #fdba74; }
  .flag-hypothesis { background: #eff6ff; border-color: #93c5fd; }
  .flag-strength { background: #ecfdf5; border-color: #6ee7b7; }
  ul { margin: 6px 0 6px 18px; padding: 0; }
  li { margin: 4px 0; }
  table { width: 100%; border-collapse: collapse; margin: 10px 0; font-size: 12px; }
  th, td { border: 1px solid #cbd5e1; padding: 7px 9px; text-align: left; vertical-align: top; }
  th { background: #f1f5f9; font-weight: 700; }
  .pill {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 700;
    background: #e0e7ff;
    color: #3730a3;
  }
  .sig-row {
    display: flex;
    justify-content: space-between;
    margin-top: 28px;
    padding-top: 14px;
    border-top: 1px dashed #94a3b8;
    font-size: 12px;
    page-break-inside: avoid;
  }
  .disclaimer {
    margin-top: 20px;
    padding: 10px 12px;
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    font-size: 10.5px;
    color: #475569;
  }
  @media print {
    body { background: #ffffff; padding: 0; }
    .toolbar { display: none !important; }
    .page { box-shadow: none; padding: 0; max-width: none; border-radius: 0; }
  }
`;

const VANIA_LOGO_SVG = `
  <svg width="22" height="22" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
    <polygon points="38.5,9.85 50.46,31.38 26.54,31.38" fill="#ffffff" />
    <polygon points="38.5,54.15 26.54,32.62 50.46,32.62" fill="#ffffff" />
    <polygon points="25.5,33.25 37.46,54.78 13.54,54.78" fill="#ffffff" />
  </svg>
`;

/** Builds the complete self-contained HTML report for a child's full psychological dossier */
export function buildFullDossierHtml(
  data: ChildDossierData,
  specialist: SpecialistMeta,
  forWord = false
): string {
  const { child, emotion, modality, temperament, career, thinking, capacity } = data;
  const syn = buildComprehensiveSynthesis(data);

  const genderLabel =
    child.gender === 'boy' ? 'Мальчик' : child.gender === 'girl' ? 'Девочка' : 'Не указан';

  const sections: string[] = [];

  // Executive KPIs
  sections.push(`
    <div class="kpi-row">
      <div class="kpi">
        <div class="lbl">Эмоц. благополучие</div>
        <div class="val">${emotion ? `${emotion.balanceIndex}/100` : '—'}</div>
        <div class="sub">${emotion ? esc(emotion.levelLabel) : 'тест не пройден'}</div>
      </div>
      <div class="kpi">
        <div class="lbl">Ведущая память</div>
        <div class="val">${modality ? `${modality.overallIndex}%` : '—'}</div>
        <div class="sub">${modality ? esc(modality.dominantLabel) : 'тест не пройден'}</div>
      </div>
      <div class="kpi">
        <div class="lbl">Объём памяти (Миллер)</div>
        <div class="val">${capacity ? `${capacity.totalScore}/100` : '—'}</div>
        <div class="sub">${capacity ? `индекс ${capacity.millerIndex}` : 'тест не пройден'}</div>
      </div>
      <div class="kpi">
        <div class="lbl">Темперамент</div>
        <div class="val" style="font-size:15px;">${temperament ? esc(TEMPERAMENT_INFO[temperament.primary].name) : '—'}</div>
        <div class="sub">${temperament ? esc(temperament.label) : 'тест не пройден'}</div>
      </div>
      <div class="kpi">
        <div class="lbl">Мышление и Струп</div>
        <div class="val">${thinking ? `${thinking.cognitiveIndex}/100` : '—'}</div>
        <div class="sub">${thinking ? `импульсивность: ${esc(thinking.impulsivityFlag)}` : 'тест не пройден'}</div>
      </div>
      <div class="kpi">
        <div class="lbl">Профориентация</div>
        <div class="val">${career ? esc(career.hollandCode) : '—'}</div>
        <div class="sub">${career ? esc(KLIMOV_META[career.topSphere].name) : 'тест не пройден'}</div>
      </div>
    </div>

    <div class="card">
      <strong>Сводное резюме:</strong> ${esc(syn.executiveSummary)}
    </div>
  `);

  // Cross-test flags
  if (syn.flags.length > 0) {
    sections.push(`
      <h2>1. Кросс-тестовые закономерности и гипотезы психолога</h2>
      ${syn.flags
        .map(
          (f) => `
          <div class="card flag-${f.type}">
            <strong>${f.type === 'warning' ? '⚠️ ' : f.type === 'strength' ? '✅ ' : '🔍 '}${esc(f.title)}</strong>
            <div style="margin-top:4px;">${esc(f.detail)}</div>
          </div>`
        )
        .join('')}
    `);
  }

  // Emotion block
  if (emotion) {
    const c = interpretEmotion(emotion);
    const colorChips = emotion.colorOrder
      .map((cid, i) => {
        const mc = MOOD_COLORS.find((x) => x.id === cid);
        if (!mc) return '';
        return `<span style="display:inline-block;padding:2px 7px;margin:2px;border-radius:6px;background:${mc.hex};color:${mc.textLight ? '#fff' : '#0f172a'};font-size:11px;font-weight:700;">${i + 1}. ${esc(mc.name)}</span>`;
      })
      .join('');
    sections.push(`
      <h2>2. Эмоциональность, тревожность и самооценка (${ruDateTime(emotion.timestamp)})</h2>
      <div class="card">
        <p style="margin:0 0 8px;"><strong>${esc(c.headline)}</strong> — ${esc(c.psychologistSummary)}</p>
        ${svgBarRow('Эмоциональный фон (жизнерадостность)', emotion.scales.mood, '#10b981')}
        ${svgBarRow('Тревожность (ниже — спокойнее)', emotion.scales.anxiety, emotion.scales.anxiety >= 60 ? '#ef4444' : '#f59e0b')}
        ${svgBarRow('Эмоциональная саморегуляция', emotion.scales.regulation, '#2563eb')}
        ${svgBarRow('Энергетический ресурс', emotion.scales.energy, '#06b6d4')}
        <h3>Самооценка (лесенка Дембо-Рубинштейн) — ${esc(emotion.selfEsteem.profileLabel)} (${emotion.selfEsteem.average}/100)</h3>
        <table>
          <tr><th>Ум и способности</th><th>Смелость и уверенность</th><th>Дружба и общение</th><th>Счастье и настроение</th></tr>
          <tr><td><strong>${emotion.selfEsteem.intellect}</strong>/100</td><td><strong>${emotion.selfEsteem.confidence}</strong>/100</td><td><strong>${emotion.selfEsteem.friendship}</strong>/100</td><td><strong>${emotion.selfEsteem.happiness}</strong>/100</td></tr>
        </table>
        <h3>Ряд цветовых предпочтений (от любимого к отвергаемому):</h3>
        <div>${colorChips}</div>
      </div>
    `);
  }

  // Modality memory block
  if (modality) {
    const c = interpretModality(modality);
    const norm = MODALITY_AGE_NORMS[modality.ageGroup];
    sections.push(`
      <h2>3. Мультимодальная память: слух · зрение · образы (${ruDateTime(modality.timestamp)})</h2>
      <div class="card">
        <p style="margin:0 0 8px;"><strong>${esc(c.headline)}</strong> — ${esc(c.psychologistSummary)}</p>
        ${svgBarRow(`Слуховая память (${modality.auditoryHits}/${modality.auditoryTotal})${modality.auditoryFallbackVisual ? ' [текст. режим]' : ''}`, modality.auditoryPct, '#2563eb', norm.auditory)}
        ${svgBarRow(`Зрительно-знаковая память (${modality.visualHits}/${modality.visualTotal})`, modality.visualPct, '#0891b2', norm.visual)}
        ${svgBarRow(`Образная память — картинки (${modality.figurativeHits}/${modality.figurativeTotal})`, modality.figurativePct, '#8b5cf6', norm.figurative)}
        ${svgBarRow(`Комбинированная (картинка + звук, ${modality.combinedHits}/${modality.combinedTotal})`, modality.combinedPct, '#10b981', norm.combined)}
        <p style="font-size:12px;color:#334155;margin:8px 0 0;">
          <strong>Эффект двойного кодирования:</strong> ${modality.doubleCodingGain >= 0 ? `+${modality.doubleCodingGain}` : modality.doubleCodingGain} п.п. ·
          <strong>Ложных тревог:</strong> ${modality.totalFalseAlarms} ·
          <strong>Повторов аудио:</strong> ${modality.auditoryReplays}
        </p>
      </div>
    `);
  }

  // Capacity test block
  if (capacity) {
    sections.push(`
      <h2>3б. Объём кратковременной памяти (${ruDateTime(capacity.timestamp)})</h2>
      <table>
        <tr><th>Индекс (0–100)</th><th>Оценка</th><th>Зрительная сетка</th><th>Слова столбиком (Лурия)</th><th>Ряд цифр (Миллер)</th><th>Индекс Миллера</th></tr>
        <tr><td><strong>${capacity.totalScore}</strong></td><td>${esc(capacity.levelLabel)}</td><td>${capacity.visualSpan} кл.</td><td>${capacity.wordSpan} / ${capacity.wordTotal}</td><td>${capacity.digitSpan} цифр</td><td><strong>${capacity.millerIndex}</strong></td></tr>
      </table>
    `);
  }

  // Temperament block
  if (temperament) {
    const c = interpretTemperament(temperament);
    sections.push(`
      <h2>4. Темперамент и свойства нервной системы (${ruDateTime(temperament.timestamp)})</h2>
      <div class="card" style="display:flex;gap:18px;align-items:flex-start;flex-wrap:wrap;">
        <div style="flex:1;min-width:260px;">
          <p style="margin:0 0 8px;"><strong>${esc(temperament.label)}</strong></p>
          ${svgBarRow('Сангвиник', temperament.shares.sanguine, '#f59e0b')}
          ${svgBarRow('Холерик', temperament.shares.choleric, '#ef4444')}
          ${svgBarRow('Флегматик', temperament.shares.phlegmatic, '#10b981')}
          ${svgBarRow('Меланхолик', temperament.shares.melancholic, '#6366f1')}
          <ul>
            ${c.keyFindings.slice(2).map((x) => `<li>${esc(x)}</li>`).join('')}
          </ul>
        </div>
        ${forWord ? '' : `<div>${svgEysenckChart(temperament.extraversion, temperament.neuroticism)}</div>`}
      </div>
    `);
  }

  // Thinking block
  if (thinking) {
    const c = interpretThinking(thinking);
    sections.push(`
      <h2>5. Мышление, логика и произвольное внимание (${ruDateTime(thinking.timestamp)})</h2>
      <div class="card">
        <p style="margin:0 0 8px;"><strong>${esc(c.headline)}</strong></p>
        ${svgBarRow(`Словесно-логическое мышление (${thinking.verbalCorrect}/${thinking.verbalTotal})`, thinking.verbalLogicPct, '#4f46e5')}
        ${svgBarRow(`Наглядно-образные матрицы (${thinking.visualCorrect}/${thinking.visualTotal})`, thinking.visualMatrixPct, '#0891b2')}
        ${svgBarRow(`Тормозной контроль (тест Струпа, ошибок: ${thinking.stroopErrors})`, thinking.stroopAccuracyPct, '#10b981')}
        <p style="font-size:12px;margin:8px 0 0;">
          Реакция Струпа: обычные <strong>${thinking.stroopCongruentMs} мс</strong> vs конфликтные <strong>${thinking.stroopIncongruentMs} мс</strong>
          (интерференция <strong>+${thinking.stroopInterferenceMs} мс</strong>) · Импульсивность: <strong>${esc(thinking.impulsivityFlag)}</strong>.
        </p>
      </div>
    `);
  }

  // Career block
  if (career) {
    const profs = syn.synergeticProfessions;
    sections.push(`
      <h2>6. Профориентация, склонности и способности (${ruDateTime(career.timestamp)})</h2>
      <div class="card">
        <p style="margin:0 0 8px;">Ведущая сфера (Е. А. Климов): <strong>${esc(KLIMOV_META[career.topSphere].name)}</strong> · Код интересов Дж. Холланда: <span class="pill">${esc(career.hollandCode)}</span></p>
        ${(Object.keys(KLIMOV_META) as Array<keyof typeof KLIMOV_META>)
          .map((k) => svgBarRow(KLIMOV_META[k].name, career.klimov[k], KLIMOV_META[k].color))
          .join('')}
        <h3>Топ рекомендованных направлений и профессий (с учётом памяти и темперамента):</h3>
        <table>
          <tr><th>Профессия / направление</th><th>Совп.</th><th>Опорные предметы</th><th>Кружки (${esc(child.ageGroup)} лет)</th></tr>
          ${profs
            .slice(0, 6)
            .map(
              (p) => `
              <tr>
                <td><strong>${esc(p.title)}</strong><br/><span style="color:#64748b;font-size:11px;">${esc(p.reasonTags.join(' · '))}</span></td>
                <td><strong>${p.matchPct}%</strong></td>
                <td>${esc(p.schoolSubjects.join(', '))}</td>
                <td>${esc(p.clubsByAge[child.ageGroup])}</td>
              </tr>`
            )
            .join('')}
        </table>
      </div>
    `);
  }

  // Actionable Recommendations
  sections.push(`
    <h2>7. Сильные стороны, зоны внимания и рекомендации</h2>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
      <div class="card flag-strength">
        <h3 style="margin-top:0;">✅ Опорные ресурсы (сильные стороны)</h3>
        <ul>${syn.strengths.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
      </div>
      <div class="card flag-warning">
        <h3 style="margin-top:0;">🎯 Зоны внимания и роста</h3>
        <ul>${(syn.attentionZones.length ? syn.attentionZones : ['Выраженных зон риска по пройденным пробам не выявлено.']).map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
      </div>
    </div>

    <div class="card">
      <h3 style="margin-top:0;">🩺 Для детского психолога (протокол сопровождения)</h3>
      <ul>${(syn.psychologistPlan.length ? syn.psychologistPlan : ['Рекомендуется пройти диагностическую батарею для получения детальных рекомендаций.']).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      <h3>👨‍👩‍👧 Для родителей</h3>
      <ul>${(syn.parentGuide.length ? syn.parentGuide : ['Поддерживайте интерес к учёбе в игровой форме без перегрузки.']).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      <h3>🏫 Для педагогов</h3>
      <ul>${(syn.teacherGuide.length ? syn.teacherGuide : ['Учитывайте индивидуальный темп и ведущий канал восприятия ученика.']).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
    </div>

    <h2>8. Персональная стратегия запоминания и план на 4 недели</h2>
    <table>
      <tr><th>Задача</th><th>Рекомендуемый способ для этого ребёнка</th></tr>
      ${syn.howToStudy.map((r) => `<tr><td><strong>${esc(r.subject)}</strong></td><td>${esc(r.strategy)}</td></tr>`).join('')}
    </table>

    <table>
      <tr><th>Этап</th><th>Фокус работы</th><th>Тренажёры VANIA</th><th>Вне экрана / с психологом</th></tr>
      ${syn.weeklyPlan.map((w) => `<tr><td><strong>${esc(w.week)}</strong></td><td>${esc(w.focus)}</td><td>${esc(w.vaniaTools)}</td><td>${esc(w.offlinePractice)}</td></tr>`).join('')}
    </table>
  `);

  // Psychologist's own clinical notes
  if (child.psychologistNotes.trim()) {
    sections.push(`
      <h2>9. Личные заметки и наблюдение специалиста</h2>
      <div class="card" style="white-space:pre-wrap;background:#f8fafc;">${esc(child.psychologistNotes)}</div>
    `);
  }

  const wordNs = forWord
    ? ' xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"'
    : '';

  return `<!DOCTYPE html>
<html lang="ru"${wordNs}>
<head>
  <meta charset="UTF-8" />
  <title>Психологическое заключение — ${esc(child.name)}</title>
  <style>${REPORT_BASE_CSS}</style>
</head>
<body>
  ${
    forWord
      ? ''
      : `<div class="toolbar">
          <button class="btn-print" onclick="window.print()">🖨️ Печать / Сохранить в PDF</button>
        </div>`
  }
  <div class="page">
    <div class="header">
      <div>
        <div class="brand">${forWord ? '' : VANIA_LOGO_SVG}<span>VANIA</span></div>
        <h1>Психолого-педагогическое заключение</h1>
        <div style="color:#475569;font-size:12px;">${esc(specialist.organization || 'Кабинет детского психолога · VANIA')}</div>
      </div>
      <div style="text-align:right;font-size:11.5px;color:#475569;">
        <div><strong>Дата отчёта:</strong> ${esc(ruDateTime())}</div>
        <div><strong>Методик пройдено:</strong> ${syn.completedCount} из ${syn.totalBatteryCount}</div>
        <div><strong>ID карты:</strong> ${esc(child.id)}</div>
      </div>
    </div>

    <div class="meta-grid">
      <div><strong>Ребёнок (ФИО / код):</strong> ${esc(child.name)}</div>
      <div><strong>Возраст / группа:</strong> ${child.ageYears} лет (норма ${esc(child.ageGroup)} лет)</div>
      <div><strong>Класс:</strong> ${esc(child.grade || '—')}</div>
      <div><strong>Пол:</strong> ${esc(genderLabel)}</div>
      <div style="grid-column:1 / -1;"><strong>Запрос / повод диагностики:</strong> ${esc(child.referralReason || 'Плановая комплексная диагностика')}</div>
      <div style="grid-column:1 / -1;"><strong>Специалист:</strong> ${esc(specialist.psychologistName || '______________________________')}</div>
    </div>

    ${sections.join('\n')}

    <div class="sig-row">
      <div>
        <strong>Педагог-психолог:</strong> ${esc(specialist.psychologistName || '_______________________')}
      </div>
      <div>
        <strong>Подпись / печать:</strong> ___________________ &nbsp;&nbsp; <strong>Дата:</strong> ${esc(dateStamp())}
      </div>
    </div>

    <div class="disclaimer">
      <strong>Профессиональная оговорка:</strong> ${esc(DIAGNOSTIC_DISCLAIMER)}
    </div>
  </div>
</body>
</html>`;
}

export function downloadFullHtmlReport(data: ChildDossierData, specialist: SpecialistMeta): void {
  const html = buildFullDossierHtml(data, specialist, false);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  triggerDownload(blob, `VANIA_otchet_${safeFileSlug(data.child.name)}_${dateStamp()}.html`);
}

export function downloadFullDocReport(data: ChildDossierData, specialist: SpecialistMeta): void {
  const html = buildFullDossierHtml(data, specialist, true);
  const blob = new Blob(['\uFEFF', html], { type: 'application/msword;charset=utf-8' });
  triggerDownload(blob, `VANIA_zaklyuchenie_${safeFileSlug(data.child.name)}_${dateStamp()}.doc`);
}

export function printFullPdfReport(data: ChildDossierData, specialist: SpecialistMeta): void {
  const html = buildFullDossierHtml(data, specialist, false);
  const win = window.open('', '_blank', 'width=920,height=780');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    window.setTimeout(() => win.print(), 350);
    return;
  }
  // Safe hidden iframe fallback if popup blocker is active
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

export function downloadFullTxtReport(data: ChildDossierData, specialist: SpecialistMeta): void {
  const { child, emotion, modality, temperament, career, thinking, capacity } = data;
  const syn = buildComprehensiveSynthesis(data);
  const lines: string[] = [
    '====================================================================',
    '  VANIA · ПСИХОЛОГО-ПЕДАГОГИЧЕСКОЕ ЗАКЛЮЧЕНИЕ (КАБИНЕТ ПСИХОЛОГА)',
    '====================================================================',
    `Организация: ${specialist.organization || 'Кабинет детского психолога'}`,
    `Специалист:  ${specialist.psychologistName || 'не указан'}`,
    `Дата отчёта: ${ruDateTime()}`,
    '',
    `Ребёнок:     ${child.name}`,
    `Возраст:     ${child.ageYears} лет (группа норм ${child.ageGroup} лет), ${child.grade || '—'}`,
    `Запрос:      ${child.referralReason || '—'}`,
    '',
    '--- СВОДНОЕ РЕЗЮМЕ ---',
    syn.executiveSummary,
    '',
  ];

  if (emotion) {
    const c = interpretEmotion(emotion);
    lines.push('--- 1. ЭМОЦИОНАЛЬНОЕ СОСТОЯНИЕ И САМООЦЕНКА ---');
    lines.push(`Дата: ${ruDateTime(emotion.timestamp)}`);
    c.keyFindings.forEach((f) => lines.push(`• ${f}`));
    lines.push('');
  }
  if (modality) {
    const c = interpretModality(modality);
    lines.push('--- 2. МУЛЬТИМОДАЛЬНАЯ ПАМЯТЬ (СЛУХ / ЗРЕНИЕ / ОБРАЗЫ) ---');
    lines.push(`Дата: ${ruDateTime(modality.timestamp)}`);
    c.keyFindings.forEach((f) => lines.push(`• ${f}`));
    lines.push('');
  }
  if (capacity) {
    lines.push('--- 2б. ОБЪЁМ КРАТКОВРЕМЕННОЙ ПАМЯТИ ---');
    lines.push(`• Индекс: ${capacity.totalScore}/100 (${capacity.levelLabel}), Миллер: ${capacity.millerIndex}`);
    lines.push(`• Зрит. сетка: ${capacity.visualSpan}, Слова столбиком: ${capacity.wordSpan}/${capacity.wordTotal}, Цифры: ${capacity.digitSpan}`);
    lines.push('');
  }
  if (temperament) {
    const c = interpretTemperament(temperament);
    lines.push('--- 3. ТЕМПЕРАМЕНТ (АЙЗЕНК + ПАВЛОВ) ---');
    lines.push(`Дата: ${ruDateTime(temperament.timestamp)}`);
    c.keyFindings.forEach((f) => lines.push(`• ${f}`));
    lines.push('');
  }
  if (thinking) {
    const c = interpretThinking(thinking);
    lines.push('--- 4. МЫШЛЕНИЕ, ЛОГИКА И ПРОИЗВОЛЬНОЕ ВНИМАНИЕ (СТРУП) ---');
    lines.push(`Дата: ${ruDateTime(thinking.timestamp)}`);
    c.keyFindings.forEach((f) => lines.push(`• ${f}`));
    lines.push('');
  }
  if (career) {
    const c = interpretCareer(career);
    lines.push('--- 5. ПРОФОРИЕНТАЦИЯ И СПОСОБНОСТИ ---');
    lines.push(`Дата: ${ruDateTime(career.timestamp)}`);
    c.keyFindings.forEach((f) => lines.push(`• ${f}`));
    syn.synergeticProfessions.slice(0, 6).forEach((p, idx) => {
      lines.push(`  ${idx + 1}. ${p.title} — ${p.matchPct}% (кружки: ${p.clubsByAge[child.ageGroup]})`);
    });
    lines.push('');
  }

  if (syn.flags.length > 0) {
    lines.push('--- КРОСС-ТЕСТОВЫЕ ГИПОТЕЗЫ ---');
    syn.flags.forEach((f) => lines.push(`• [${f.type.toUpperCase()}] ${f.title}: ${f.detail}`));
    lines.push('');
  }

  lines.push('--- РЕКОМЕНДАЦИИ ДЛЯ ДЕТСКОГО ПСИХОЛОГА ---');
  syn.psychologistPlan.forEach((r) => lines.push(`• ${r}`));
  lines.push('');
  lines.push('--- РЕКОМЕНДАЦИИ ДЛЯ РОДИТЕЛЕЙ ---');
  syn.parentGuide.forEach((r) => lines.push(`• ${r}`));
  lines.push('');
  lines.push('--- РЕКОМЕНДАЦИИ ДЛЯ ПЕДАГОГОВ ---');
  syn.teacherGuide.forEach((r) => lines.push(`• ${r}`));
  lines.push('');
  lines.push('--- КАК ЛУЧШЕ УЧИТЬСЯ ---');
  syn.howToStudy.forEach((h) => lines.push(`• ${h.subject}: ${h.strategy}`));
  lines.push('');
  if (child.psychologistNotes.trim()) {
    lines.push('--- ЗАМЕТКИ ПСИХОЛОГА ---');
    lines.push(child.psychologistNotes.trim());
    lines.push('');
  }
  lines.push(`ОГОВОРКА: ${DIAGNOSTIC_DISCLAIMER}`);

  const blob = new Blob(['\uFEFF', lines.join('\r\n')], {
    type: 'text/plain;charset=utf-8',
  });
  triggerDownload(blob, `VANIA_protokol_${safeFileSlug(child.name)}_${dateStamp()}.txt`);
}

function csvCell(v: unknown): string {
  const s = String(v ?? '').replace(/"/g, '""');
  return `"${s}"`;
}

/** Excel-compatible Russian CSV (UTF-8 BOM + semicolon separator) for all children in cabinet */
export function downloadCabinetCsv(bundle: PsychBackupBundle): void {
  const headers = [
    'Ребёнок',
    'Возраст',
    'Группа норм',
    'Класс',
    'Эмоц. индекс',
    'Эмоц. зона',
    'Фон %',
    'Тревожность %',
    'Регуляция %',
    'Энергия %',
    'Самооценка',
    'Слуховая память %',
    'Зрительная память %',
    'Образная память %',
    'Комбо память %',
    'Ведущий канал',
    'Темперамент',
    'Экстраверсия',
    'Нейротизм',
    'L-шкала',
    'Мышление индекс',
    'Слов. логика %',
    'Матрицы %',
    'Струп %',
    'Струп интерференция мс',
    'Импульсивность',
    'Ведущая сфера (Климов)',
    'Код Холланда',
    'Топ-1 профессия',
    'Заметки психолога',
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
  triggerDownload(blob, `VANIA_statistika_psihologa_${dateStamp()}.csv`);
}

export function downloadJsonBackup(bundle: PsychBackupBundle, filenamePrefix = 'VANIA_baza_psihologa'): void {
  const json = JSON.stringify(bundle, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  triggerDownload(blob, `${filenamePrefix}_${dateStamp()}.json`);
}

/** Quick single-test export button shown immediately after finishing any diagnostic test */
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

  if (format === 'html') downloadFullHtmlReport(dossier, specialist);
  else if (format === 'doc') downloadFullDocReport(dossier, specialist);
  else if (format === 'txt') downloadFullTxtReport(dossier, specialist);
  else printFullPdfReport(dossier, specialist);
}
