export type Age = '6-8' | '9-12' | '13-15';

export interface SaveData {
  v: 1;
  age: Age;
  seenIntro: boolean;
  stars: Record<string, number>;
}

const KEY = 'vania.save.v1';

const DEFAULTS: SaveData = {
  v: 1,
  age: '9-12',
  seenIntro: false,
  stars: {},
};

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS, stars: {} };
    const data = JSON.parse(raw) as SaveData;
    if (data.v !== 1) return { ...DEFAULTS, stars: {} };
    return {
      v: 1,
      age: data.age ?? DEFAULTS.age,
      seenIntro: Boolean(data.seenIntro),
      stars: data.stars && typeof data.stars === 'object' ? data.stars : {},
    };
  } catch {
    return { ...DEFAULTS, stars: {} };
  }
}

export function writeSave(data: SaveData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* приватный режим — просто игнорируем */
  }
}

export function patchSave(patch: Partial<SaveData>): SaveData {
  const next = { ...loadSave(), ...patch };
  writeSave(next);
  return next;
}

export function saveGameStars(gameId: string, stars: number): number {
  const save = loadSave();
  const prev = save.stars[gameId] ?? 0;
  if (stars > prev) {
    save.stars[gameId] = stars;
    writeSave(save);
  }
  return Math.max(prev, stars);
}

export function totalStars(): number {
  return Object.values(loadSave().stars).reduce((a, b) => a + b, 0);
}

export function resetSave(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* noop */
  }
}

/** Множитель сложности по возрасту: младшим — больше времени, старшим — меньше. */
export function ageFactor(age: Age): number {
  switch (age) {
    case '6-8':
      return 1.3;
    case '9-12':
      return 1;
    case '13-15':
      return 0.78;
  }
}
