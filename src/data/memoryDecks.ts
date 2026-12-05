export type MemoryDeckId = 'canvas' | 'icons' | 'antonyms' | 'english' | 'facts';

export type CanvasArtId =
  | 'rocket'
  | 'compass'
  | 'fox'
  | 'saturn'
  | 'crystal'
  | 'lighthouse'
  | 'owl'
  | 'sailboat'
  | 'lightning'
  | 'mountain'
  | 'sprout'
  | 'robot';

export interface MemoryPairDef {
  id: string;
  a: string;
  b: string;
  artId?: CanvasArtId;
  subA?: string;
  subB?: string;
  color: string;
}

export interface MemoryDeckMeta {
  id: MemoryDeckId;
  title: string;
  subtitle: string;
  badge: string;
  ageTag: '6-8' | '9-11' | '12-15' | 'all';
  pairs: MemoryPairDef[];
}

export const MEMORY_DECKS: MemoryDeckMeta[] = [
  {
    id: 'canvas',
    title: 'Крупные рисунки (Canvas)',
    subtitle: 'Большие чёткие векторные иллюстрации — не нужно вглядываться!',
    badge: 'HD Canvas',
    ageTag: 'all',
    pairs: [
      { id: 'c1', a: 'Ракета', b: 'Ракета', artId: 'rocket', color: 'from-blue-600 to-indigo-700' },
      { id: 'c2', a: 'Компас', b: 'Компас', artId: 'compass', color: 'from-amber-500 to-orange-600' },
      { id: 'c3', a: 'Лис', b: 'Лис', artId: 'fox', color: 'from-orange-500 to-rose-600' },
      { id: 'c4', a: 'Сатурн', b: 'Сатурн', artId: 'saturn', color: 'from-indigo-600 to-violet-700' },
      { id: 'c5', a: 'Кристалл', b: 'Кристалл', artId: 'crystal', color: 'from-cyan-500 to-blue-600' },
      { id: 'c6', a: 'Маяк', b: 'Маяк', artId: 'lighthouse', color: 'from-rose-600 to-red-700' },
      { id: 'c7', a: 'Сова', b: 'Сова', artId: 'owl', color: 'from-slate-700 to-indigo-900' },
      { id: 'c8', a: 'Парусник', b: 'Парусник', artId: 'sailboat', color: 'from-sky-500 to-blue-700' },
      { id: 'c9', a: 'Молния', b: 'Молния', artId: 'lightning', color: 'from-yellow-500 to-amber-600' },
      { id: 'c10', a: 'Вершина', b: 'Вершина', artId: 'mountain', color: 'from-teal-600 to-cyan-700' },
      { id: 'c11', a: 'Росток', b: 'Росток', artId: 'sprout', color: 'from-emerald-500 to-green-700' },
      { id: 'c12', a: 'Робот', b: 'Робот', artId: 'robot', color: 'from-blue-700 to-slate-800' },
    ],
  },
  {
    id: 'icons',
    title: 'Эмодзи-гиганты',
    subtitle: 'Максимально крупные яркие символы для быстрого старта',
    badge: '6–8 лет',
    ageTag: '6-8',
    pairs: [
      { id: 'i1', a: '🦁', b: '🦁', subA: 'Лев', subB: 'Лев', color: 'from-amber-500 to-orange-600' },
      { id: 'i2', a: '🐬', b: '🐬', subA: 'Дельфин', subB: 'Дельфин', color: 'from-cyan-500 to-blue-600' },
      { id: 'i3', a: '🦋', b: '🦋', subA: 'Бабочка', subB: 'Бабочка', color: 'from-sky-500 to-indigo-600' },
      { id: 'i4', a: '🍓', b: '🍓', subA: 'Клубника', subB: 'Клубника', color: 'from-rose-500 to-red-600' },
      { id: 'i5', a: '🦕', b: '🦕', subA: 'Динозавр', subB: 'Динозавр', color: 'from-emerald-500 to-teal-600' },
      { id: 'i6', a: '🌈', b: '🌈', subA: 'Радуга', subB: 'Радуга', color: 'from-violet-500 to-pink-500' },
      { id: 'i7', a: '🐼', b: '🐼', subA: 'Панда', subB: 'Панда', color: 'from-slate-600 to-slate-800' },
      { id: 'i8', a: '🎸', b: '🎸', subA: 'Гитара', subB: 'Гитара', color: 'from-rose-500 to-orange-500' },
      { id: 'i9', a: '⚽', b: '⚽', subA: 'Мяч', subB: 'Мяч', color: 'from-green-600 to-emerald-700' },
      { id: 'i10', a: '🌻', b: '🌻', subA: 'Подсолнух', subB: 'Подсолнух', color: 'from-yellow-500 to-amber-600' },
      { id: 'i11', a: '🐙', b: '🐙', subA: 'Осьминог', subB: 'Осьминог', color: 'from-fuchsia-500 to-rose-600' },
      { id: 'i12', a: '👑', b: '👑', subA: 'Корона', subB: 'Корона', color: 'from-amber-500 to-yellow-600' },
    ],
  },
  {
    id: 'antonyms',
    title: 'Слова-антонимы',
    subtitle: 'Найди противоположные по смыслу слова',
    badge: '9–11 лет',
    ageTag: '9-11',
    pairs: [
      { id: 'a1', a: 'Смелый', b: 'Робкий', color: 'from-blue-500 to-sky-600' },
      { id: 'a2', a: 'Рассвет', b: 'Закат', color: 'from-amber-500 to-orange-600' },
      { id: 'a3', a: 'Тишина', b: 'Грохот', color: 'from-indigo-500 to-violet-600' },
      { id: 'a4', a: 'Щедрый', b: 'Жадный', color: 'from-emerald-500 to-teal-600' },
      { id: 'a5', a: 'Зной', b: 'Стужа', color: 'from-rose-500 to-orange-500' },
      { id: 'a6', a: 'Вершина', b: 'Пропасть', color: 'from-cyan-500 to-blue-600' },
      { id: 'a7', a: 'Правда', b: 'Ложь', color: 'from-slate-600 to-slate-800' },
      { id: 'a8', a: 'Быстрый', b: 'Медленный', color: 'from-teal-500 to-emerald-600' },
      { id: 'a9', a: 'Друг', b: 'Враг', color: 'from-violet-500 to-indigo-600' },
      { id: 'a10', a: 'Начало', b: 'Финал', color: 'from-pink-500 to-rose-600' },
      { id: 'a11', a: 'Север', b: 'Юг', color: 'from-sky-500 to-cyan-600' },
      { id: 'a12', a: 'Твёрдый', b: 'Мягкий', color: 'from-orange-500 to-amber-600' },
    ],
  },
  {
    id: 'english',
    title: 'English ↔ Русский',
    subtitle: 'Запоминай полезные английские слова в игре',
    badge: '9–15 лет',
    ageTag: '9-11',
    pairs: [
      { id: 'e1', a: 'Memory', b: 'Память', subA: 'EN', subB: 'RU', color: 'from-blue-500 to-indigo-600' },
      { id: 'e2', a: 'Journey', b: 'Поездка', subA: 'EN', subB: 'RU', color: 'from-emerald-500 to-teal-600' },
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
    badge: '12–15 лет',
    ageTag: '12-15',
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
      { id: 'f11', a: 'Юпитер', b: 'Гигант', subA: 'Планета', subB: 'Крупнейшая', color: 'from-orange-500 to-amber-600' },
      { id: 'f12', a: 'Байкал', b: 'Озеро', subA: 'Россия', subB: 'Глубочайшее', color: 'from-teal-500 to-cyan-600' },
    ],
  },
];

/** Vivid concrete Russian words for vertical column Word Chain & Luria memory capacity test */
export const VIVID_WORDS_BANK: string[] = [
  'компас', 'ласточка', 'фонарь', 'вершина', 'парус', 'бинокль', 'снежинка',
  'янтарь', 'рюкзак', 'комета', 'маяк', 'яблоко', 'мост', 'гитара', 'дельфин',
  'барабан', 'ключ', 'радуга', 'черепаха', 'глобус', 'перо', 'шахматы',
  'телескоп', 'одуванчик', 'ракета', 'берёза', 'корабль', 'зонтик', 'кристалл',
  'сверчок', 'водопад', 'карандаш', 'штурвал', 'сова', 'мандарин', 'вулкан',
  'велосипед', 'облако', 'колокол', 'книга', 'лисица', 'самолёт', 'якорь',
  'орех', 'медаль', 'часы', 'робот', 'скрипка', 'палатка', 'зебра',
];
