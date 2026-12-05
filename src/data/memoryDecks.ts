export type MemoryDeckId = 'icons' | 'antonyms' | 'english' | 'facts';

export interface MemoryPairDef {
  id: string;
  a: string;
  b: string;
  subA?: string;
  subB?: string;
  color: string;
}

export interface MemoryDeckMeta {
  id: MemoryDeckId;
  title: string;
  subtitle: string;
  badge: string;
  pairs: MemoryPairDef[];
}

export const MEMORY_DECKS: MemoryDeckMeta[] = [
  {
    id: 'icons',
    title: 'Образы и символы',
    subtitle: 'Классические яркие пары для всех возрастов',
    badge: '6–15 лет',
    pairs: [
      { id: 'i1', a: '🚀', b: '🚀', subA: 'Ракета', subB: 'Ракета', color: 'from-blue-500 to-indigo-600' },
      { id: 'i2', a: '🧭', b: '🧭', subA: 'Компас', subB: 'Компас', color: 'from-amber-500 to-orange-600' },
      { id: 'i3', a: '🦊', b: '🦊', subA: 'Лис', subB: 'Лис', color: 'from-orange-500 to-rose-600' },
      { id: 'i4', a: '🪐', b: '🪐', subA: 'Сатурн', subB: 'Сатурн', color: 'from-violet-500 to-indigo-600' },
      { id: 'i5', a: '🌿', b: '🌿', subA: 'Росток', subB: 'Росток', color: 'from-emerald-500 to-teal-600' },
      { id: 'i6', a: '⚡', b: '⚡', subA: 'Молния', subB: 'Молния', color: 'from-yellow-500 to-amber-600' },
      { id: 'i7', a: '🦉', b: '🦉', subA: 'Сова', subB: 'Сова', color: 'from-slate-600 to-slate-800' },
      { id: 'i8', a: '🎸', b: '🎸', subA: 'Гитара', subB: 'Гитара', color: 'from-rose-500 to-pink-600' },
      { id: 'i9', a: '🏔️', b: '🏔️', subA: 'Вершина', subB: 'Вершина', color: 'from-cyan-500 to-blue-600' },
      { id: 'i10', a: '⛵', b: '⛵', subA: 'Парус', subB: 'Парус', color: 'from-sky-500 to-blue-600' },
      { id: 'i11', a: '🔬', b: '🔬', subA: 'Микроскоп', subB: 'Микроскоп', color: 'from-teal-500 to-cyan-600' },
      { id: 'i12', a: '🎯', b: '🎯', subA: 'Цель', subB: 'Цель', color: 'from-red-500 to-rose-600' },
    ],
  },
  {
    id: 'antonyms',
    title: 'Слова-антонимы',
    subtitle: 'Найди противоположные по смыслу слова',
    badge: 'Речь',
    pairs: [
      { id: 'a1', a: 'Смелый', b: 'Робкий', color: 'from-blue-500 to-sky-600' },
      { id: 'a2', a: 'Рассвет', b: 'Закат', color: 'from-amber-500 to-orange-600' },
      { id: 'a3', a: 'Тишина', b: 'Грохот', color: 'from-indigo-500 to-violet-600' },
      { id: 'a4', a: 'Щедрый', b: 'Жадный', color: 'from-emerald-500 to-teal-600' },
      { id: 'a5', a: 'Зной', b: 'Стужа', color: 'from-rose-500 to-orange-500' },
      { id: 'a6', a: 'Вершина', b: 'Пропасть', color: 'from-cyan-500 to-blue-600' },
      { id: 'a7', a: 'Правда', b: 'Ложь', color: 'from-slate-600 to-slate-800' },
      { id: 'a8', a: 'Быстрый', b: 'Медленный', color: 'from-teal-500 to-emerald-600' },
      { id: 'a9', a: 'Друг', b: 'Недруг', color: 'from-violet-500 to-indigo-600' },
      { id: 'a10', a: 'Начало', b: 'Финал', color: 'from-pink-500 to-rose-600' },
      { id: 'a11', a: 'Север', b: 'Юг', color: 'from-sky-500 to-cyan-600' },
      { id: 'a12', a: 'Твёрдый', b: 'Мягкий', color: 'from-orange-500 to-amber-600' },
    ],
  },
  {
    id: 'english',
    title: 'English ↔ Русский',
    subtitle: 'Запоминай полезные английские слова в игре',
    badge: 'EN / RU',
    pairs: [
      { id: 'e1', a: 'Memory', b: 'Память', subA: 'EN', subB: 'RU', color: 'from-blue-500 to-indigo-600' },
      { id: 'e2', a: 'Journey', b: 'Путешествие', subA: 'EN', subB: 'RU', color: 'from-emerald-500 to-teal-600' },
      { id: 'e3', a: 'Courage', b: 'Смелость', subA: 'EN', subB: 'RU', color: 'from-amber-500 to-orange-600' },
      { id: 'e4', a: 'Forest', b: 'Лес', subA: 'EN', subB: 'RU', color: 'from-green-500 to-emerald-600' },
      { id: 'e5', a: 'Cloud', b: 'Облако', subA: 'EN', subB: 'RU', color: 'from-sky-500 to-cyan-600' },
      { id: 'e6', a: 'Dream', b: 'Мечта', subA: 'EN', subB: 'RU', color: 'from-violet-500 to-indigo-600' },
      { id: 'e7', a: 'Bridge', b: 'Мост', subA: 'EN', subB: 'RU', color: 'from-slate-600 to-slate-800' },
      { id: 'e8', a: 'Star', b: 'Звезда', subA: 'EN', subB: 'RU', color: 'from-yellow-500 to-amber-600' },
      { id: 'e9', a: 'Wisdom', b: 'Мудрость', subA: 'EN', subB: 'RU', color: 'from-indigo-500 to-blue-600' },
      { id: 'e10', a: 'Ocean', b: 'Океан', subA: 'EN', subB: 'RU', color: 'from-cyan-500 to-blue-600' },
      { id: 'e11', a: 'Victory', b: 'Победа', subA: 'EN', subB: 'RU', color: 'from-rose-500 to-red-600' },
      { id: 'e12', a: 'Science', b: 'Наука', subA: 'EN', subB: 'RU', color: 'from-teal-500 to-emerald-600' },
    ],
  },
  {
    id: 'facts',
    title: 'Факты и формулы',
    subtitle: 'Столицы, химия, умножение и авторы',
    badge: 'Эрудиция',
    pairs: [
      { id: 'f1', a: 'H₂O', b: 'Вода', subA: 'Химия', subB: 'Вещество', color: 'from-cyan-500 to-blue-600' },
      { id: 'f2', a: '7 × 8', b: '56', subA: 'Матем.', subB: 'Ответ', color: 'from-blue-500 to-indigo-600' },
      { id: 'f3', a: '«Парус»', b: 'Лермонтов', subA: 'Стих', subB: 'Автор', color: 'from-indigo-500 to-violet-600' },
      { id: 'f4', a: '«Берёза»', b: 'Есенин', subA: 'Стих', subB: 'Автор', color: 'from-emerald-500 to-teal-600' },
      { id: 'f5', a: 'Франция', b: 'Париж', subA: 'Страна', subB: 'Столица', color: 'from-rose-500 to-pink-600' },
      { id: 'f6', a: 'Япония', b: 'Токио', subA: 'Страна', subB: 'Столица', color: 'from-red-500 to-orange-600' },
      { id: 'f7', a: '9 × 6', b: '54', subA: 'Матем.', subB: 'Ответ', color: 'from-amber-500 to-orange-600' },
      { id: 'f8', a: 'O₂', b: 'Кислород', subA: 'Химия', subB: 'Газ', color: 'from-sky-500 to-teal-600' },
      { id: 'f9', a: '1961 год', b: 'Гагарин', subA: 'Дата', subB: 'Космос', color: 'from-slate-600 to-blue-800' },
      { id: 'f10', a: 'S = a × b', b: 'Площадь', subA: 'Формула', subB: 'Прямоуг.', color: 'from-violet-500 to-purple-600' },
      { id: 'f11', a: 'Юпитер', b: 'Крупнейшая', subA: 'Планета', subB: 'Факт', color: 'from-orange-500 to-amber-600' },
      { id: 'f12', a: 'Байкал', b: 'Глубочайшее', subA: 'Озеро', subB: 'Факт', color: 'from-teal-500 to-cyan-600' },
    ],
  },
];

/** Vivid concrete Russian words for the Word Chain Working-Memory Trainer */
export const VIVID_WORDS_BANK: string[] = [
  'компас', 'ласточка', 'фонарь', 'вершина', 'парус', 'бинокль', 'снежинка',
  'янтарь', 'рюкзак', 'комета', 'маяк', 'яблоко', 'мост', 'гитара', 'дельфин',
  'барабан', 'ключ', 'радуга', 'черепаха', 'глобус', 'перо', 'шахматы',
  'телескоп', 'одуванчик', 'ракета', 'берёза', 'корабль', 'зонтик', 'кристалл',
  'сверчок', 'водопад', 'карандаш', 'штурвал', 'сова', 'мандарин', 'вулкан',
  'велосипед', 'облако', 'колокол', 'книга', 'лисица', 'самолёт', 'якорь',
  'орех', 'медаль', 'часы', 'робот', 'скрипка', 'палатка', 'зебра',
];
