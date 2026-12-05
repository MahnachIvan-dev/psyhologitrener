import { grandFinale, starBurst } from '../core/confetti';
import { loadSave, saveGameStars, type Age } from '../core/save';
import { sfx } from '../core/sfx';
import { el, ratioToStars, wait } from '../core/util';
import { GAMES_BY_ID } from '../games/registry';
import type { GameCtx, GameResult } from '../games/types';

const RES_ICONS = ['💪', '🙂', '⭐', '🏆'];
const RES_TITLES = ['Ещё разок!', 'Неплохо!', 'Отлично!', 'Супер!'];
const RES_SUBS = [
  'Память тренируется — попробуй снова, получится!',
  'Хорошее начало, чуть-чуть больше внимания — и три звезды!',
  'Ты хорошо постарался. Самое время взять три звезды!',
  'Идеальная серия! Твоя память — чемпион!',
];

export function mountGame(root: HTMLElement, gameId: string): void {
  const def = GAMES_BY_ID[gameId];
  if (!def) {
    location.hash = '#/';
    return;
  }
  const age: Age = loadSave().age;

  const deco = el('div', 'bg-deco', '<i class="blob blob-1"></i><i class="blob blob-2"></i><i class="blob blob-3"></i>');
  const screen = el('div', 'screen active');

  screen.innerHTML = `
    <div class="game-top">
      <button class="icon-btn" id="go-back" aria-label="Назад">←</button>
      <div class="game-heading">
        <div class="game-title">${def.icon} ${def.title}</div>
        <div class="game-sub" id="game-sub">Возраст: ${age.replace('-', '–')} лет</div>
      </div>
      <div class="round-pill" id="round-pill">—</div>
    </div>
    <main class="game-body" id="game-body"></main>
    <div class="result-overlay" id="result-overlay" hidden></div>`;

  root.innerHTML = '';
  root.append(deco, screen);

  const body = screen.querySelector<HTMLElement>('#game-body')!;
  const roundPill = screen.querySelector<HTMLElement>('#round-pill')!;
  const subEl = screen.querySelector<HTMLElement>('#game-sub')!;
  const overlay = screen.querySelector<HTMLElement>('#result-overlay')!;

  screen.querySelector('#go-back')?.addEventListener('click', () => {
    sfx.play('back');
    location.hash = '#/';
  });

  // ===== Интро =====
  function showIntro(): void {
    roundPill.textContent = def.rounds > 1 ? `Раунд 1 / ${def.rounds}` : 'Игра';
    subEl.textContent = `Возраст: ${age.replace('-', '–')} лет`;
    body.innerHTML = `
      <div class="game-intro">
        <div class="intro-icon">${def.icon}</div>
        <h2>${def.title}</h2>
        <p class="intro-how">${def.howto}</p>
        <div class="intro-meta">
          <span>🎯 ${
            def.rounds > 1 ? `${def.rounds} ${def.rounds === 5 ? 'раундов' : 'раунда'}` : 'одна партия'
          }</span>
          <span>👶 ${age.replace('-', '–')} лет</span>
          <span>⭐ до 3 звёзд</span>
        </div>
        <button class="btn" id="start-game">Начать играть →</button>
      </div>`;
    body.querySelector<HTMLButtonElement>('#start-game')?.addEventListener('click', () => {
      sfx.play('place');
      void play();
    });
  }

  // ===== Игровой процесс =====
  async function play(): Promise<void> {
    const ctx: GameCtx = {
      body,
      age,
      setRound: (t) => {
        roundPill.textContent = t;
      },
      setSub: (t) => {
        subEl.textContent = t;
      },
    };

    let result: GameResult;
    try {
      result = await def.run(ctx);
    } catch (err) {
      console.error(err);
      showIntro();
      return;
    }

    const stars = ratioToStars(result.points);
    const best = saveGameStars(def.id, stars);

    // звук + конфетти
    if (stars >= 3) {
      sfx.play('win');
      starBurst();
      void wait(350).then(grandFinale);
    } else if (stars >= 1) {
      sfx.play('star');
      starBurst();
    } else {
      sfx.play('fail');
    }

    showResult(stars, best, result);
  }

  function showResult(stars: number, best: number, result: GameResult): void {
    overlay.hidden = false;
    overlay.innerHTML = `
      <div class="result-card">
        <div class="res-icon">${RES_ICONS[stars]}</div>
        <h3>${RES_TITLES[stars]}</h3>
        <div class="res-sub">${RES_SUBS[stars]}</div>
        <div class="res-stars">
          ${[0, 1, 2]
            .map(
              (i) =>
                `<span class="res-star${i < stars ? ' on' : ''}" style="--d:${(0.15 + i * 0.22).toFixed(2)}s">⭐</span>`,
            )
            .join('')}
        </div>
        <div class="res-stats">
          <span>Верных: <b>${result.correct} из ${result.total}</b></span>
          <span>Лучший результат: <b>⭐ ${best}</b></span>
        </div>
        <div class="res-actions">
          <button class="btn ghost" id="res-home">В меню</button>
          <button class="btn" id="res-again">Ещё раз ↻</button>
        </div>
      </div>`;

    overlay.querySelector('#res-home')?.addEventListener('click', () => {
      sfx.play('back');
      location.hash = '#/';
    });
    overlay.querySelector<HTMLButtonElement>('#res-again')?.addEventListener('click', () => {
      sfx.play('place');
      overlay.hidden = true;
      overlay.innerHTML = '';
      showIntro();
    });
  }

  showIntro();
}
