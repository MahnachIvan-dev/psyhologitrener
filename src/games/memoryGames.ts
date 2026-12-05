import { burst } from '../core/confetti';
import { sfx } from '../core/sfx';
import { clamp, el, pick, ratioToStars, wait } from '../core/util';
import type { GameDef, GameResult, GameCtx } from './types';

const EMOJI = [
  '🐶', '🐱', '🦊', '🐻', '🐼', '🐸', '🐵', '🦁',
  '🍎', '🍌', '🍓', '🥕', '⚽', '🎲', '🚗', '🚀',
  '🌟', '🎈', '🐟', '🦋', '🌙', '🌈', '🔑', '🎁',
];

function shuffle<T>(a: T[]): T[] {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

/** Мемори: найди одинаковые пары карточек. */
export const memoryCards: GameDef = {
  id: 'memory-cards',
  title: 'Мемори',
  icon: '🃏',
  desc: 'Классическая игра на память: запомни, где лежат одинаковые картинки, и открой все пары.',
  howto:
    'Переворачивай по две карточки и запоминай их расположение. Найди все пары за как можно меньшее число ходов.',
  section: 'memory',
  rounds: 1,
  async run(ctx: GameCtx): Promise<GameResult> {
    const pairs = ctx.age === '6-8' ? 4 : ctx.age === '9-12' ? 6 : 8;
    const cols = 4;
    const rows = (pairs * 2) / cols;

    const pool = EMOJI.slice();
    const chosen: string[] = [];
    for (let i = 0; i < pairs; i++) {
      const idx = pick(pool);
      chosen.push(pool.splice(idx, 1)[0]);
    }
    const deck = shuffle([...chosen, ...chosen]);

    ctx.setRound(`${pairs} пар`);
    ctx.setSub('Найди все одинаковые пары');

    const stats = el('div', 'memo-stats');
    const movesEl = el('span', '', 'Ходы: <b>0</b>');
    const foundEl = el('span', '', `Найдено: <b>0/${pairs}</b>`);
    stats.append(movesEl, foundEl);

    const grid = el('div', 'memo-grid');
    grid.style.gridTemplateColumns = `repeat(${cols}, auto)`;
    grid.style.gridTemplateRows = `repeat(${rows}, auto)`;

    ctx.body.innerHTML = '';
    ctx.body.append(stats, grid);

    let moves = 0;
    let found = 0;
    let first: number | null = null;
    let lock = false;
    let finish!: () => void;

    const done = new Promise<GameResult>((resolve) => {
      finish = () => {
        const optimal = pairs * 2;
        const ratio = clamp((2 * optimal) / (moves + optimal), 0, 1);
        burst(0.5, 0.5, 80);
        sfx.play(ratioToStars(ratio) >= 2 ? 'win' : 'correct');
        resolve({ points: ratio, correct: pairs, total: pairs });
      };
    });

    const cardEls: HTMLElement[] = deck.map((emoji, i) => {
      const card = el('button', 'memo-card');
      card.type = 'button';
      card.setAttribute('aria-label', 'карточка');
      card.innerHTML = `<span class="face back">V</span><span class="face front">${emoji}</span>`;
      card.addEventListener('click', () => {
        if (lock || card.classList.contains('flipped') || card.classList.contains('matched')) return;
        sfx.play('flip');
        card.classList.add('flipped');
        if (first === null) {
          first = i;
          return;
        }
        moves++;
        movesEl.innerHTML = `Ходы: <b>${moves}</b>`;
        const a = first;
        first = null;
        lock = true;
        const match = deck[a] === deck[i];
        if (match) {
          void wait(380).then(() => {
            cardEls[a].classList.add('matched');
            card.classList.add('matched');
            found++;
            foundEl.innerHTML = `Найдено: <b>${found}/${pairs}</b>`;
            sfx.play('correct');
            lock = false;
            if (found === pairs) {
              void wait(420).then(finish);
            }
          });
        } else {
          void wait(650).then(() => {
            cardEls[a].classList.add('mismatch');
            card.classList.add('mismatch');
            sfx.play('wrong');
            void wait(420).then(() => {
              cardEls[a].classList.remove('flipped', 'mismatch');
              card.classList.remove('flipped', 'mismatch');
              lock = false;
            });
          });
        }
      });
      grid.appendChild(card);
      return card;
    });

    void cardEls;
    return done;
  },
};

/** Саймон: запомни и повтори нарастающую последовательность цветов и звуков. */
export const simon: GameDef = {
  id: 'simon',
  title: 'Повтори ритм',
  icon: '🎵',
  desc: 'Запомни последовательность вспышек и звуков, а потом повтори её — от короткой к длинной.',
  howto:
    'Смотри и слушай: подсвеченные плитки звучат по очереди. Повтори последовательность, нажимая на плитки в том же порядке.',
  section: 'memory',
  rounds: 4,
  async run(ctx: GameCtx): Promise<GameResult> {
    const base = ctx.age === '6-8' ? 2 : ctx.age === '9-12' ? 3 : 4;
    const total = 4;
    let pts = 0;
    let correct = 0;
    let played = 0;

    const status = el('div', 'status-line info', 'Смотри и запоминай…');
    const dots = el('div', 'simon-seq');
    const padsWrap = el('div', 'simon-pads');
    const pads = [0, 1, 2, 3].map((i) => {
      const p = el('button', 'simon-pad');
      p.type = 'button';
      p.dataset.i = String(i);
      p.setAttribute('aria-label', `Плитка ${i + 1}`);
      padsWrap.appendChild(p);
      return p;
    });

    ctx.body.innerHTML = '';
    const wrap = el('div', 'simon-wrap');
    wrap.append(status, dots, padsWrap);
    ctx.body.appendChild(wrap);

    let inputOn = false;
    let expected: number[] = [];
    let pos = 0;
    let finish!: () => void;
    const done = new Promise<void>((resolve) => {
      finish = resolve;
    });

    async function lit(i: number, ms: number): Promise<void> {
      pads[i].classList.add('lit');
      await wait(ms);
      pads[i].classList.remove('lit');
    }

    async function playSequence(seq: number[]): Promise<void> {
      inputOn = false;
      status.textContent = 'Смотри и запоминай…';
      status.className = 'status-line info';
      await wait(420);
      const pace = clamp(540 - seq.length * 25 - (ctx.age === '13-15' ? 60 : 0), 300, 540);
      for (const i of seq) {
        void lit(i, Math.round(pace * 0.62));
        sfx.play('note', i);
        await wait(pace);
      }
      await wait(240);
    }

    async function startRound(r: number): Promise<void> {
      expected = Array.from({ length: base + r }, () => Math.floor(Math.random() * 4));
      ctx.setRound(`Раунд ${r + 1} / ${total}`);
      ctx.setSub(`Длина последовательности: ${expected.length}`);
      dots.innerHTML = expected.map(() => '<i></i>').join('');
      pos = 0;
      await playSequence(expected);
      status.textContent = 'Повторяй!';
      status.className = 'status-line info';
      inputOn = true;
    }

    async function endRound(success: boolean): Promise<void> {
      inputOn = false;
      played++;
      if (success) {
        pts++;
        correct++;
      }
      if (played >= total) {
        finish();
        return;
      }
      await wait(success ? 950 : 2400);
      await startRound(played);
    }

    pads.forEach((p, i) => {
      p.addEventListener('click', () => {
        if (!inputOn) return;
        void lit(i, 240);
        sfx.play('note', i);
        if (expected[pos] === i) {
          pos++;
          (dots.children[pos - 1] as HTMLElement | undefined)?.classList.add('done');
          if (pos === expected.length) {
            inputOn = false;
            sfx.play('correct');
            status.textContent = 'Верно! 🎉';
            status.className = 'status-line ok';
            burst(0.5, 0.5, 55);
            void endRound(true);
          }
        } else {
          inputOn = false;
          p.classList.add('bad');
          sfx.play('fail');
          status.textContent = 'Мимо! Показываем ещё раз…';
          status.className = 'status-line bad';
          void wait(1100)
            .then(() => playSequence(expected))
            .then(() => endRound(false));
        }
      });
    });

    await startRound(0);
    await done;
    return { points: pts / total, correct, total };
  },
};

/** Запомни места: подсвеченные клетки нужно найти снова. */
export const gridMemory: GameDef = {
  id: 'grid-memory',
  title: 'Запомни места',
  icon: '🎯',
  desc: 'Запомни, какие клетки загорелись, и нажми на них снова — когда их станет больше, станет сложнее.',
  howto:
    'Смотри: несколько клеток загорятся по очереди. Запомни их расположение и нажми на эти же клетки, когда они погаснут.',
  section: 'memory',
  rounds: 4,
  async run(ctx: GameCtx): Promise<GameResult> {
    const size = ctx.age === '6-8' ? 3 : 4;
    const base = ctx.age === '13-15' ? 4 : 3;
    const total = 4;
    let pts = 0;
    let correct = 0;
    let played = 0;

    const status = el('div', 'status-line info', 'Смотри, какие клетки горят…');
    const grid = el('div', 'grid-mem');
    grid.style.gridTemplateColumns = `repeat(${size}, auto)`;

    const cells: HTMLElement[] = [];
    for (let i = 0; i < size * size; i++) {
      const c = el('button', 'grid-cell');
      c.type = 'button';
      c.setAttribute('aria-label', `Клетка ${i + 1}`);
      cells.push(c);
      grid.appendChild(c);
    }

    ctx.body.innerHTML = '';
    const wrap = el('div', 'simon-wrap');
    wrap.append(status, grid);
    ctx.body.appendChild(wrap);

    let litSet = new Set<number>();
    let phase: 'show' | 'input' | 'over' = 'show';
    let finish!: () => void;
    const done = new Promise<void>((resolve) => {
      finish = resolve;
    });

    async function reveal(): Promise<void> {
      const list = Array.from(litSet);
      for (const i of list) {
        cells[i].classList.add('lit');
        await wait(170);
      }
      await wait(520);
      for (const i of list) cells[i].classList.remove('lit');
    }

    async function startRound(r: number): Promise<void> {
      const n = clamp(base + r, 2, size * size - 1);
      ctx.setRound(`Раунд ${r + 1} / ${total}`);
      ctx.setSub(`Нужно запомнить клеток: ${n}`);
      phase = 'show';
      for (const c of cells) c.classList.remove('lit', 'found', 'bad');
      litSet = new Set(shuffle(Array.from({ length: size * size }, (_, i) => i)).slice(0, n));

      status.textContent = 'Смотри, какие клетки горят…';
      status.className = 'status-line info';
      await wait(350);
      for (const i of litSet) {
        cells[i].classList.add('lit');
        await wait(clamp(540 - r * 50, 280, 540));
      }
      await wait(clamp(750 - r * 70, 380, 750));
      for (const i of litSet) cells[i].classList.remove('lit');
      status.textContent = 'Твоя очередь — нажимай!';
      status.className = 'status-line info';
      phase = 'input';
    }

    async function endRound(success: boolean): Promise<void> {
      phase = 'over';
      played++;
      if (success) {
        pts++;
        correct++;
      }
      if (played >= total) {
        finish();
        return;
      }
      await wait(success ? 950 : 2500);
      await startRound(played);
    }

    cells.forEach((c, i) => {
      c.addEventListener('click', () => {
        if (phase !== 'input') return;
        if (litSet.has(i)) {
          c.classList.remove('lit');
          c.classList.add('found');
          litSet.delete(i);
          sfx.play('tap');
          if (litSet.size === 0) {
            sfx.play('correct');
            burst(0.5, 0.5, 60);
            status.textContent = 'Все места найдены! 🎉';
            status.className = 'status-line ok';
            void endRound(true);
          }
        } else {
          c.classList.add('bad');
          sfx.play('fail');
          status.textContent = 'Не та клетка! Показываем ещё раз…';
          status.className = 'status-line bad';
          void wait(850)
            .then(() => reveal())
            .then(() => endRound(false));
        }
      });
    });

    await startRound(0);
    await done;
    return { points: pts / total, correct, total };
  },
};
