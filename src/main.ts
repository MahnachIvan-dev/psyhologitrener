import './styles/main.scss';

import '@fontsource/nunito/400.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import '@fontsource/michroma/400.css';

import { sfx } from './core/sfx';
import { runPreloader } from './preloader/preloader';
import { mountGame } from './ui/shell';
import { mountHome } from './ui/home';

const screens = document.getElementById('screens')!;

function route(): void {
  const hash = location.hash || '#/';
  const play = hash.match(/^#\/play\/([\w-]+)$/);
  if (play) {
    mountGame(screens, play[1]);
  } else {
    mountHome(screens);
  }
}

async function boot(): Promise<void> {
  // разблокировка аудио по первому жесту
  const unlock = (): void => {
    sfx.unlock();
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);

  // ранняя подгрузка шрифтов (важно для надписи VANIA в прелоадере)
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load('400 100px Michroma'),
        document.fonts.load('800 16px Nunito'),
      ]),
      new Promise((r) => setTimeout(r, 900)),
    ]);
  } catch {
    /* фолбэк-шрифты сойдут */
  }

  window.addEventListener('hashchange', route);
  route();

  const app = document.getElementById('app')!;
  app.hidden = false;

  await runPreloader();

  requestAnimationFrame(() => app.classList.add('ready'));
}

void boot();
