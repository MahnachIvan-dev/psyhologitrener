/**
 * Смоук-тест: рендер главного экрана и экрана игры в jsdom.
 * Ловит ошибки времени выполнения (селекторы, шаблоны, роутинг).
 */
import { JSDOM } from 'jsdom';
import { readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const assetsDir = join(root, 'dist', 'assets');
const jsFile = readdirSync(assetsDir).find((f) => f.startsWith('index-') && f.endsWith('.js'));
if (!jsFile) {
  console.error('FAIL: dist bundle not found');
  process.exit(1);
}

const html = `<!doctype html>
<html lang="ru">
  <body>
    <div id="preloader" class="preloader"><canvas id="pre-canvas"></canvas><div id="pre-hint" class="pre-hint"></div></div>
    <div id="app" class="app" hidden><div id="screens"></div></div>
  </body>
</html>`;

const dom = new JSDOM(html, {
  url: 'http://localhost:4173/',
  pretendToBeVisual: true,
  runScripts: 'outside-only',
});

const w = dom.window;
const g = globalThis;
const set = (k, v) => {
  try {
    g[k] = v;
  } catch {
    Object.defineProperty(g, k, { value: v, configurable: true, writable: true });
  }
};
set('window', w);
set('document', w.document);
set('navigator', w.navigator);
set('location', w.location);
set('localStorage', w.localStorage);
set('HTMLElement', w.HTMLElement);
set('HTMLButtonElement', w.HTMLButtonElement);
set('HTMLCanvasElement', w.HTMLCanvasElement);
set('Node', w.Node);
set('Event', w.Event);
set('CustomEvent', w.CustomEvent);
set('getComputedStyle', w.getComputedStyle.bind(w));
set('requestAnimationFrame', w.requestAnimationFrame.bind(w));
set('cancelAnimationFrame', w.cancelAnimationFrame.bind(w));
if (!w.matchMedia) {
  w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
}
set('matchMedia', w.matchMedia);
// пробрасываем остальные объекты окна (MutationObserver, DOMParser и т.п.)
for (const k of Object.getOwnPropertyNames(w)) {
  if (k in g && g[k] === w[k]) continue;
  try {
    if (!(k in g)) g[k] = w[k];
  } catch {
    /* свойство только для чтения — пропускаем */
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = false;
const ok = (name, cond) => {
  console.log(`${cond ? '  ✓' : '  FAIL'} ${name}`);
  if (!cond) failed = true;
};

try {
  await import(join(assetsDir, jsFile));
  await sleep(500);

  console.log('— Главный экран —');
  ok('app стал видимым', !w.document.getElementById('app').hidden);
  ok('логотип VANIA', w.document.body.textContent.includes('VANIA'));
  ok('7 карточек игр', w.document.querySelectorAll('.game-card').length === 7);
  ok('выбор возраста (3 чипа)', w.document.querySelectorAll('.age-chip').length === 3);
  ok('секции «Тренировка текстов»', w.document.body.textContent.includes('Тренировка текстов'));
  ok('секции «Мини-игры памяти»', w.document.body.textContent.includes('Мини-игры памяти'));
  ok('прелоадер убран', !w.document.getElementById('preloader'));

  console.log('— Переход в игру —');
  w.location.hash = '#/play/word-order';
  w.dispatchEvent(new w.Event('hashchange'));
  await sleep(120);
  ok('экран игры активен', Boolean(w.document.querySelector('.game-intro')));
  ok('заголовок игры', w.document.body.textContent.includes('Порядок слов'));
  ok('кнопка «Начать»', Boolean(w.document.querySelector('#start-game')));

  console.log('— Запуск игры (фаза интро → рендер) —');
  w.document.querySelector('#start-game').click();
  await sleep(250);
  const body = w.document.querySelector('#game-body');
  ok('тело игры не пустое', Boolean(body && body.innerHTML.trim().length > 0));

  console.log('— Полный раунд «Порядок слов» —');
  const peek = w.document.querySelector('.target-peek');
  ok('предложение показано (9–12)', Boolean(peek));
  if (peek) {
    const words = peek.textContent.trim().split(/\s+/);
    for (const word of words) {
      const chip = Array.from(w.document.querySelectorAll('.pool .chip')).find(
        (c) => !c.classList.contains('used') && c.textContent === word,
      );
      if (!chip) {
        ok(`находится фишка «${word}»`, false);
        break;
      }
      chip.click();
      await sleep(30);
    }
    let sawVerdict = false;
    for (let t = 0; t < 30 && !sawVerdict; t++) {
      await sleep(80);
      const st = w.document.querySelector('.status-line');
      if (st && st.textContent.includes('Верно')) sawVerdict = true;
    }
    ok('проверка пройдена', sawVerdict);
    let round2 = false;
    for (let t = 0; t < 40 && !round2; t++) {
      await sleep(100);
      const rp = w.document.querySelector('#round-pill');
      if (rp && rp.textContent.includes('2 / 5')) round2 = true;
    }
    ok('раунд перешёл ко второму', round2);
  }

  console.log('— Возврат в меню —');
  w.location.hash = '#/';
  w.dispatchEvent(new w.Event('hashchange'));
  await sleep(120);
  ok('снова главное меню', Boolean(w.document.querySelector('.hero')));

  console.log('— Память-игра: мемори —');
  w.location.hash = '#/play/memory-cards';
  w.dispatchEvent(new w.Event('hashchange'));
  await sleep(120);
  w.document.querySelector('#start-game')?.click();
  await sleep(250);
  ok('12 карточек для 9–12 лет (6 пар)', w.document.querySelectorAll('.memo-card').length === 12);

  console.log('— Саймон —');
  w.location.hash = '#/play/simon';
  w.dispatchEvent(new w.Event('hashchange'));
  await sleep(120);
  w.document.querySelector('#start-game')?.click();
  await sleep(900);
  ok('4 плитки', w.document.querySelectorAll('.simon-pad').length === 4);

  console.log('— Grid memory —');
  w.location.hash = '#/play/grid-memory';
  w.dispatchEvent(new w.Event('hashchange'));
  await sleep(120);
  w.document.querySelector('#start-game')?.click();
  await sleep(600);
  ok('16 клеток для 9–12', w.document.querySelectorAll('.grid-cell').length === 16);

  console.log('— Смена возраста —');
  w.location.hash = '#/';
  w.dispatchEvent(new w.Event('hashchange'));
  await sleep(120);
  w.document.querySelector('[data-age="6-8"]')?.click();
  await sleep(80);
  ok('чип 6–8 активен', w.document.querySelector('[data-age="6-8"]').classList.contains('active'));
  ok('возраст сохранён', JSON.parse(w.localStorage.getItem('vania.save.v1')).age === '6-8');
} catch (err) {
  console.error('FAIL: exception', err);
  failed = true;
}

console.log(failed ? '\nSMOKE: FAILED' : '\nSMOKE: PASSED');
process.exit(failed ? 1 : 0);
