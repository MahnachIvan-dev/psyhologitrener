/**
 * Russian NLP & Text Analysis Helpers for VANIA Text Memorization Trainers.
 * Supports poems, school изложения (prose), factual notes, and custom user texts.
 */

import type { TextItem } from '../types';

export interface WordToken {
  index: number;
  raw: string;       // Original token with punctuation, e.g. "чудесный!"
  leading: string;   // Leading punctuation/quotes, e.g. "«"
  clean: string;     // Pure word without punctuation, e.g. "чудесный"
  trailing: string;  // Trailing punctuation, e.g. "!"
  isWord: boolean;
}

const STOP_WORDS = new Set([
  'и', 'в', 'во', 'не', 'что', 'он', 'на', 'я', 'с', 'со', 'как', 'а', 'то',
  'все', 'всё', 'она', 'так', 'его', 'но', 'да', 'ты', 'к', 'у', 'же', 'вы',
  'за', 'бы', 'по', 'только', 'ее', 'её', 'мне', 'было', 'вот', 'от', 'меня',
  'еще', 'ещё', 'нет', 'о', 'из', 'ему', 'теперь', 'когда', 'даже', 'ну',
  'вдруг', 'ли', 'если', 'уже', 'или', 'ни', 'быть', 'был', 'него', 'до',
  'вас', 'нибудь', 'опять', 'уж', 'вам', 'ведь', 'там', 'потом', 'себя',
  'ничего', 'ей', 'может', 'они', 'тут', 'где', 'есть', 'надо', 'ней', 'для',
  'мы', 'тебя', 'их', 'чем', 'была', 'сам', 'чтоб', 'без', 'будто', 'чего',
  'раз', 'тоже', 'себе', 'под', 'будет', 'ж', 'тогда', 'кто', 'этот', 'того',
  'потому', 'этого', 'какой', 'совсем', 'ним', 'здесь', 'этом', 'один',
  'почти', 'мой', 'тем', 'чтобы', 'нее', 'неё', 'при', 'над', 'об', 'про',
  'ко', 'через', 'после', 'перед', 'между', 'эта', 'эти', 'это', 'тут', 'очень',
  'свой', 'своей', 'свои', 'своих', 'наш', 'наша', 'наши', 'ваш', 'их', 'тот',
  'та', 'те', 'который', 'которая', 'которые', 'которых', 'моя', 'моём', 'моим',
]);

/** Common plausible swap dictionary for "Детектив подмен" across any Russian text */
const GLOBAL_SWAPS: Record<string, string[]> = {
  белая: ['серая', 'тонкая', 'юная'],
  белой: ['серой', 'синей', 'жёлтой'],
  белеет: ['темнеет', 'синеет', 'мелькает'],
  зелёный: ['высокий', 'могучий', 'старинный'],
  зеленеет: ['золотеет', 'розовеет', 'шелестит'],
  золотая: ['стальная', 'медная', 'серебряная'],
  золотом: ['серебром', 'инеем', 'янтарём'],
  серебром: ['золотом', 'жемчугом', 'хрусталём'],
  снег: ['дождь', 'град', 'иней'],
  снегом: ['инеем', 'пухом', 'пеплом'],
  мороз: ['ветер', 'туман', 'дождь'],
  солнце: ['небо', 'утро', 'облако'],
  солнышко: ['облачко', 'зёрнышко', 'окошко'],
  утро: ['вечер', 'небо', 'лето'],
  день: ['час', 'миг', 'год'],
  ночью: ['утром', 'днём', 'вечером'],
  днём: ['утром', 'ночью', 'вечером'],
  зима: ['весна', 'осень', 'метель'],
  весна: ['зима', 'осень', 'заря'],
  берёза: ['осина', 'рябина', 'сосна'],
  дуб: ['клён', 'вяз', 'кедр'],
  лес: ['сад', 'бор', 'луг'],
  моря: ['поля', 'неба', 'озера'],
  море: ['поле', 'небо', 'озеро'],
  парус: ['катер', 'берег', 'остров'],
  ветер: ['шторм', 'холод', 'ливень'],
  волны: ['тучи', 'птицы', 'ветви'],
  тучи: ['волны', 'горы', 'звёзды'],
  тучки: ['птички', 'ветки', 'звёзды'],
  окном: ['крыльцом', 'порогом', 'мостом'],
  севера: ['запада', 'востока', 'берега'],
  юг: ['запад', 'восток', 'край'],
  тихо: ['громко', 'быстро', 'робко'],
  громко: ['тихо', 'глухо', 'мягко'],
  быстро: ['медленно', 'тихо', 'плавно'],
  большой: ['малый', 'дальний', 'высокий'],
  старый: ['новый', 'юный', 'дальний'],
  старого: ['нового', 'высокого', 'дальнего'],
  чудесный: ['прекрасный', 'морозный', 'весёлый'],
  одинокий: ['далёкий', 'белоснежный', 'быстрый'],
  далёкой: ['чужой', 'высокой', 'широкой'],
  родном: ['чужом', 'дальнем', 'тихом'],
  кот: ['пёс', 'волк', 'лис'],
  учёный: ['пушистый', 'весёлый', 'седой'],
  сказку: ['песню', 'тайну', 'книгу'],
  песнь: ['сказку', 'речь', 'весть'],
  ласточка: ['синичка', 'бабочка', 'иволга'],
  грозу: ['весну', 'волну', 'метель'],
  мая: ['марта', 'июня', 'апреля'],
  первый: ['второй', 'резкий', 'громкий'],
  гром: ['дождь', 'ветер', 'свет'],
  земля: ['вода', 'трава', 'река'],
  звезда: ['луна', 'искра', 'волна'],
  время: ['слово', 'место', 'дело'],
  часы: ['весы', 'мосты', 'щиты'],
  свет: ['цвет', 'звук', 'след'],
  огонь: ['дым', 'свет', 'луч'],
  вода: ['трава', 'роса', 'река'],
  ручей: ['родник', 'поток', 'пруд'],
  ручья: ['пруда', 'моста', 'холма'],
  ёжик: ['зайчик', 'белка', 'барсук'],
  маяк: ['корабль', 'причал', 'остров'],
  маяка: ['причала', 'острова', 'замка'],
  космосе: ['небе', 'море', 'поле'],
  орбите: ['планете', 'станции', 'ракете'],
  растения: ['деревья', 'семена', 'цветы'],
  семена: ['листья', 'корни', 'плоды'],
  планет: ['звёзд', 'комет', 'лун'],
  восемь: ['семь', 'девять', 'шесть'],
  марс: ['венера', 'сатурн', 'меркурий'],
  юпитер: ['сатурн', 'нептун', 'уран'],
  сила: ['масса', 'скорость', 'форма'],
  клетка: ['ткань', 'капля', 'ветка'],
  сердце: ['солнце', 'слово', 'утро'],
  глаза: ['руки', 'крылья', 'звёзды'],
  счастья: ['солнца', 'славы', 'лета'],
  бури: ['тиши', 'волны', 'ночи'],
  покой: ['рассвет', 'восторг', 'простор'],
  направо: ['налево', 'назад', 'вперёд'],
  налево: ['направо', 'наверх', 'вперёд'],
  мгновенье: ['движенье', 'дыханье', 'виденье'],
  гений: ['ангел', 'ветер', 'образ'],
  красоты: ['тишины', 'чистоты', 'доброты'],
};

const FALLBACK_DISTRACTORS_RU = [
  'высокий', 'тихий', 'светлый', 'далёкий', 'ветер', 'облако', 'дорога',
  'утром', 'рядом', 'тепло', 'звезда', 'берег', 'голос', 'время', 'тайна',
  'осенний', 'свежий', 'чистый', 'быстрый', 'новый', 'искры', 'тропа',
  'окно', 'крылья', 'радость', 'огонь', 'камень', 'шелест', 'лучи', 'тени',
];

/** Normalizes Russian text for lenient comparison (case + ё -> е) */
export function normalizeWord(word: string): string {
  return word
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^а-яa-z0-9-]/gi, '')
    .trim();
}

/** Lightweight Russian suffix stemmer for smart retelling key-idea matching */
export function stemRussian(word: string): string {
  const w = normalizeWord(word);
  if (w.length <= 3) return w;
  if (/^\d+$/.test(w)) return w;

  const suffixes = [
    'иями', 'ями', 'ами', 'иях', 'ием', 'ией', 'ого', 'его', 'ому', 'ему',
    'ыми', 'ими', 'ость', 'ение', 'ание', 'ться', 'тся', 'ете', 'ите', 'ает',
    'яет', 'ует', 'ала', 'яла', 'ила', 'ела', 'али', 'яли', 'или', 'ели',
    'ова', 'ева', 'ную', 'ный', 'ная', 'ное', 'ные', 'ных', 'ным', 'ский',
    'ская', 'ское', 'ий', 'ый', 'ой', 'ая', 'яя', 'ое', 'ее', 'ые', 'ие',
    'ом', 'ем', 'ам', 'ям', 'ах', 'ях', 'ов', 'ев', 'ей', 'ию', 'ью', 'ии',
    'ья', 'ье', 'ьем', 'ьям', 'ец', 'ца', 'цу', 'це', 'цы', 'ок', 'ек',
    'ть', 'ти', 'ет', 'ит', 'ут', 'ют', 'ат', 'ят',
    'а', 'я', 'о', 'е', 'у', 'ю', 'ы', 'и', 'ь', 'й',
  ];

  for (const s of suffixes) {
    if (w.endsWith(s) && w.length - s.length >= 3) {
      return w.slice(0, w.length - s.length);
    }
  }
  return w;
}

/** Strips Russian fleeting vowels/soft-sign inside word endings for case matching (ручей/ручья, птенец/птенца) */
function consonantCore(word: string): string {
  const stem = stemRussian(word);
  return stem.replace(/[еоь]/g, '');
}

/** Tokenizes a line or paragraph preserving leading/trailing punctuation */
export function tokenizeWords(text: string): WordToken[] {
  const parts = text.trim().split(/\s+/).filter(Boolean);
  return parts.map((raw, index) => {
    const match = raw.match(/^([^а-яА-ЯёЁa-zA-Z0-9]*)([а-яА-ЯёЁa-zA-Z0-9-]+(?:['’][а-яА-ЯёЁa-zA-Z]+)*)([^а-яА-ЯёЁa-zA-Z0-9]*)$/);
    if (!match) {
      return {
        index,
        raw,
        leading: '',
        clean: raw,
        trailing: '',
        isWord: false,
      };
    }
    return {
      index,
      raw,
      leading: match[1] ?? '',
      clean: match[2] ?? raw,
      trailing: match[3] ?? '',
      isWord: (match[2] ?? '').length > 0,
    };
  });
}

/** Splits a TextItem into practice chunks (lines for poems, sentences for prose/facts) */
export function splitIntoUnits(item: TextItem): string[] {
  const raw = item.content.trim();
  if (item.category === 'poem') {
    return raw
      .split(/\n+/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
  }
  // Split paragraphs first, then split by sentence endings preserving quotes/abbreviations
  const lines = raw
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  const units: string[] = [];
  for (const line of lines) {
    const sentences = line
      .replace(/([.!?…]+)(\s+)(?=[А-ЯЁA-Z«"0-9])/g, '$1\u0000')
      .split('\u0000')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    units.push(...sentences);
  }
  return units.length > 0 ? units : [raw];
}

/** Splits text into paragraphs or poem stanzas (separated by blank line) */
export function splitIntoBlocks(item: TextItem): string[] {
  const blocks = item.content
    .trim()
    .split(/\n\s*\n+/)
    .map((b) => b.trim())
    .filter(Boolean);

  if (blocks.length >= 2) return blocks;

  // Fallback: group lines/sentences into clean blocks of 2-4 items
  const units = splitIntoUnits(item);
  if (units.length <= 4) return units;
  const chunkSize = item.category === 'poem' ? 2 : Math.max(2, Math.ceil(units.length / 4));
  const out: string[] = [];
  for (let i = 0; i < units.length; i += chunkSize) {
    out.push(units.slice(i, i + chunkSize).join(item.category === 'poem' ? '\n' : ' '));
  }
  return out;
}

/** Extracts top meaningful Russian anchor words for изложения & custom text previews */
export function extractAnchorWords(text: string, maxCount = 12): string[] {
  const tokens = tokenizeWords(text);
  const seenStems = new Set<string>();
  const scored: Array<{ word: string; score: number; pos: number }> = [];

  tokens.forEach((tok, pos) => {
    if (!tok.isWord) return;
    const norm = normalizeWord(tok.clean);
    if (norm.length < 3) return;
    if (STOP_WORDS.has(norm)) return;
    const stem = stemRussian(norm);
    if (seenStems.has(stem)) return;
    seenStems.add(stem);

    // Prefer longer nouns/verbs/adjectives & numeric facts
    const isNum = /\d/.test(norm);
    const isProper = pos > 0 && /^[А-ЯЁA-Z]/.test(tok.clean);
    const score = norm.length + (isNum ? 6 : 0) + (isProper ? 3 : 0);
    scored.push({ word: tok.clean, score, pos });
  });

  // Sort by informativeness, take top maxCount, then restore original reading order!
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, maxCount)
    .sort((a, b) => a.pos - b.pos)
    .map((s) => s.word);
}

/** Deterministic-friendly Fisher-Yates shuffle */
export function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Ensures a shuffled array differs from original order when length >= 2 */
export function shuffleDistinct<T>(arr: T[], keyFn: (x: T) => string): T[] {
  if (arr.length < 2) return [...arr];
  const orig = arr.map(keyFn).join('|');
  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate = shuffleArray(arr);
    if (candidate.map(keyFn).join('|') !== orig) return candidate;
  }
  // Rotate by 1 as guaranteed fallback
  return [...arr.slice(1), arr[0]];
}

/** Matches capitalization style of template word (Title, UPPER, lower) */
export function matchCase(template: string, replacement: string): string {
  if (!template) return replacement;
  if (template === template.toUpperCase() && template !== template.toLowerCase()) {
    return replacement.toUpperCase();
  }
  if (/^[А-ЯЁA-Z]/.test(template)) {
    return replacement.charAt(0).toUpperCase() + replacement.slice(1);
  }
  return replacement.toLowerCase();
}

/** Finds plausible swap replacement for a token in "Детектив подмен" */
export function findPlausibleSwap(
  cleanWord: string,
  item: TextItem,
  allTextWords: string[]
): string | null {
  const lower = cleanWord.toLowerCase();

  // 1. Check numbers (swap digits convincingly)
  if (/^\d{2,4}$/.test(cleanWord)) {
    const n = parseInt(cleanWord, 10);
    const delta = n > 100 ? (Math.random() > 0.5 ? 10 : -10) : (Math.random() > 0.5 ? 2 : -1);
    return String(Math.max(1, n + delta));
  }

  // 2. Check curated text swaps
  if (item.customSwaps) {
    const found = item.customSwaps.find(([orig]) => orig.toLowerCase() === lower);
    if (found) return matchCase(cleanWord, found[1]);
  }

  // 3. Check global Russian swap dictionary
  const dict = GLOBAL_SWAPS[lower];
  if (dict && dict.length > 0) {
    const pick = dict[Math.floor(Math.random() * dict.length)];
    return matchCase(cleanWord, pick);
  }

  // 4. Fallback: pick another word of similar length from the text or global list
  if (cleanWord.length >= 5 && !STOP_WORDS.has(normalizeWord(cleanWord))) {
    const pool = [...allTextWords, ...FALLBACK_DISTRACTORS_RU].filter(
      (w) =>
        normalizeWord(w) !== normalizeWord(cleanWord) &&
        Math.abs(w.length - cleanWord.length) <= 2 &&
        !STOP_WORDS.has(normalizeWord(w))
    );
    if (pool.length > 0) {
      const pick = pool[Math.floor(Math.random() * pool.length)];
      return matchCase(cleanWord, pick);
    }
  }

  return null;
}

/** Generates smart multiple-choice options for a target word */
export function buildWordChoices(
  targetClean: string,
  item: TextItem,
  count = 4
): string[] {
  const normTarget = normalizeWord(targetClean);
  const choices: string[] = [targetClean];
  const seen = new Set<string>([normTarget]);

  const tryAdd = (w: string) => {
    const n = normalizeWord(w);
    if (!n || seen.has(n)) return;
    seen.add(n);
    choices.push(matchCase(targetClean, w));
  };

  // Prefer semantic swap options first (makes exercise genuinely engaging!)
  const swapHit = GLOBAL_SWAPS[targetClean.toLowerCase()];
  if (swapHit) {
    shuffleArray(swapHit).forEach((s) => {
      if (choices.length < count) tryAdd(s);
    });
  }

  if (item.customSwaps) {
    const found = item.customSwaps.find(([o]) => o.toLowerCase() === targetClean.toLowerCase());
    if (found && choices.length < count) tryAdd(found[1]);
  }

  // Then similar-length words from same text
  const textWords = shuffleArray(
    tokenizeWords(item.content)
      .filter((t) => t.isWord && Math.abs(t.clean.length - targetClean.length) <= 3)
      .map((t) => t.clean)
  );
  for (const w of textWords) {
    if (choices.length >= count) break;
    tryAdd(w);
  }

  // Finally fallback distractors
  for (const w of shuffleArray(FALLBACK_DISTRACTORS_RU)) {
    if (choices.length >= count) break;
    tryAdd(w);
  }

  return shuffleArray(choices);
}

/** Creates distractor trap words for Word Order harder levels */
export function getTrapWords(sentence: string, item: TextItem, count: number): string[] {
  if (count <= 0) return [];
  const inSentence = new Set(
    tokenizeWords(sentence)
      .filter((t) => t.isWord)
      .map((t) => normalizeWord(t.clean))
  );
  const pool = shuffleArray([
    ...tokenizeWords(item.content)
      .filter((t) => t.isWord && t.clean.length >= 3)
      .map((t) => t.clean.toLowerCase()),
    ...FALLBACK_DISTRACTORS_RU,
  ]);

  const result: string[] = [];
  const picked = new Set<string>();
  for (const w of pool) {
    const n = normalizeWord(w);
    if (inSentence.has(n) || picked.has(n)) continue;
    picked.add(n);
    result.push(w);
    if (result.length >= count) break;
  }
  return result;
}

/** Turns a word into its first-letter skeleton: "чудесный" -> "ч_______" */
export function toFirstLetterMask(cleanWord: string, showCount = 1): string {
  if (cleanWord.length <= showCount) return cleanWord;
  const visible = cleanWord.slice(0, showCount);
  const hiddenLen = Math.min(cleanWord.length - showCount, 10);
  return `${visible}${'_'.repeat(hiddenLen)}`;
}

/** Computes word count & estimated reading time */
export function getTextStats(content: string): {
  words: number;
  lines: number;
  chars: number;
  readMinutes: number;
} {
  const words = tokenizeWords(content).filter((t) => t.isWord).length;
  const lines = content
    .trim()
    .split(/\n+/)
    .filter((l) => l.trim().length > 0).length;
  const readMinutes = Math.max(1, Math.ceil(words / 90));
  return { words, lines, chars: content.trim().length, readMinutes };
}

/** Evaluates a kid's retelling against anchor words using Russian stemming */
export function analyzeRetelling(
  userText: string,
  anchors: string[]
): {
  recalled: string[];
  missed: string[];
  score: number;
  wordCount: number;
} {
  const userTokens = tokenizeWords(userText).filter((t) => t.isWord);
  const userEntries = userTokens.map((t) => ({
    norm: normalizeWord(t.clean),
    stem: stemRussian(t.clean),
    core: consonantCore(t.clean),
  }));

  const recalled: string[] = [];
  const missed: string[] = [];

  for (const anchor of anchors) {
    const aNorm = normalizeWord(anchor);
    const aStem = stemRussian(anchor);
    const aCore = consonantCore(anchor);
    const matched = userEntries.some((u) => {
      if (u.norm === aNorm || u.stem === aStem) return true;
      if (aStem.length >= 3 && u.stem.length >= 3) {
        const minLen = Math.min(aStem.length, u.stem.length);
        const prefixLen = Math.min(4, minLen);
        if (
          minLen >= 3 &&
          (u.norm.startsWith(aStem) ||
            aNorm.startsWith(u.stem) ||
            (prefixLen >= 4 && aStem.slice(0, prefixLen) === u.stem.slice(0, prefixLen)))
        ) {
          return true;
        }
      }
      if (aCore.length >= 3 && u.core.length >= 3 && aCore === u.core) {
        return true;
      }
      return false;
    });
    if (matched) {
      recalled.push(anchor);
    } else {
      missed.push(anchor);
    }
  }

  const score = anchors.length > 0 ? Math.round((recalled.length / anchors.length) * 100) : 100;
  return {
    recalled,
    missed,
    score,
    wordCount: userTokens.length,
  };
}
