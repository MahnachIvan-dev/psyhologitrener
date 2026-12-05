import { loadSave, patchSave, resetSave, totalStars, type Age } from '../core/save';
import { sfx } from '../core/sfx';
import { el, starsHtml } from '../core/util';
import { MEMORY_GAMES, TEXT_GAMES } from '../games/registry';
import type { GameDef } from '../games/types';
import { logoHtml } from './logo';

const AGES: { id: Age; label: string }[] = [
  { id: '6-8', label: '6–8 лет' },
  { id: '9-12', label: '9–12 лет' },
  { id: '13-15', label: '13–15 лет' },
];

const CARD_TINTS: Record<string, string> = {
  'word-order': 'rgba(124,92,255,.18)',
  'missing-words': 'rgba(34,211,238,.16)',
  'text-recall': 'rgba(255,77,157,.16)',
  'poem-recall': 'rgba(255,200,87,.16)',
  'memory-cards': 'rgba(52,211,153,.16)',
  simon: 'rgba(124,92,255,.16)',
  'grid-memory': 'rgba(34,211,238,.16)',
};

function cardHtml(game: GameDef, save: ReturnType<typeof loadSave>): string {
  const stars = save.stars[game.id] ?? 0;
  return `
    <button class="game-card" data-game="${game.id}" style="--icon-bg:${CARD_TINTS[game.id] ?? 'rgba(124,92,255,.18)'}">
      <span class="card-icon">${game.icon}</span>
      <span class="card-title">${game.title}</span>
      <span class="card-desc">${game.desc}</span>
      <span class="card-foot">
        <span class="card-stars">${starsHtml(stars)}</span>
        <span class="play">Играть →</span>
      </span>
    </button>`;
}

export function mountHome(root: HTMLElement): void {
  const save = loadSave();

  const deco = el('div', 'bg-deco', '<i class="blob blob-1"></i><i class="blob blob-2"></i><i class="blob blob-3"></i>');

  const screen = el('div', 'screen active');
  screen.innerHTML = `
    <div class="container">
      <header class="top">
        ${logoHtml()}
        <div class="stars-total" title="Всего звёзд">⭐ <span>${totalStars()}</span></div>
      </header>

      <section class="hero">
        <div class="badge">🧠 тренажёр памяти</div>
        <h1>Запоминай <em>тексты</em> легко<br>и с интересом</h1>
        <p class="sub">
          Собирай слова в предложения, запоминай стихи и пересказывай тексты.
          Игры на память сделают занятия весёлыми — для детей 6–15 лет.
        </p>
        <div class="age-picker">
          <span class="age-label">Выбери свой возраст</span>
          <div class="age-chips">
            ${AGES.map(
              (a) =>
                `<button class="age-chip${save.age === a.id ? ' active' : ''}" data-age="${a.id}">${a.label}</button>`,
            ).join('')}
          </div>
        </div>
      </section>

      <h2 class="section-title"><span class="accent"></span>✍️ Тренировка текстов</h2>
      <div class="cards">${TEXT_GAMES.map((g) => cardHtml(g, save)).join('')}</div>

      <h2 class="section-title"><span class="accent"></span>🧠 Мини-игры памяти</h2>
      <div class="cards">${MEMORY_GAMES.map((g) => cardHtml(g, save)).join('')}</div>

      <footer class="foot">
        <span class="brand">VANIA</span>
        <span>Тренажёр памяти · сделано с ❤️ для юных читателей</span>
        <button class="btn danger" id="reset-progress" style="padding:9px 16px;font-size:13.5px">
          Сбросить прогресс
        </button>
      </footer>
    </div>`;

  root.innerHTML = '';
  root.append(deco, screen);

  // выбор возраста
  screen.querySelectorAll<HTMLButtonElement>('.age-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      sfx.play('tap');
      screen.querySelectorAll('.age-chip').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      patchSave({ age: chip.dataset.age as Age });
    });
  });

  // карточки игр
  screen.querySelectorAll<HTMLButtonElement>('.game-card').forEach((card) => {
    card.addEventListener('pointermove', (ev) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${ev.clientX - r.left}px`);
      card.style.setProperty('--my', `${ev.clientY - r.top}px`);
    });
    card.addEventListener('click', () => {
      sfx.play('place');
      location.hash = `#/play/${card.dataset.game}`;
    });
  });

  // сброс прогресса
  screen.querySelector('#reset-progress')?.addEventListener('click', () => {
    if (confirm('Сбросить все звёзды и настройки?')) {
      resetSave();
      mountHome(root);
    }
  });
}
