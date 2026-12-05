import { burst } from '../core/confetti';
import { sfx } from '../core/sfx';
import { clamp, el, wait } from '../core/util';

/**
 * Фаза запоминания: карточка с текстом, таймер-полоса и кнопка «Готово».
 * Резолвится, когда время вышло или пользователь нажал «Готово».
 */
export function memorizePhase(
  root: HTMLElement,
  opts: {
    lines: string[]; // строки текста (для стихов) — или одно предложение
    ms: number;
    label?: string;
  },
): Promise<void> {
  return new Promise((resolve) => {
    const card = el('section', 'memorize');
    card.innerHTML = `<div class="mem-label">👁 Запоминай: ${opts.label ?? 'читай внимательно'}</div>`;

    const text = el('div', 'mem-text');
    let d = 0;
    opts.lines.forEach((line, li) => {
      const words = line.split(' ');
      for (const w of words) {
        const span = el('span', 'w', w);
        span.style.setProperty('--d', `${d.toFixed(2)}s`);
        d += 0.06;
        text.appendChild(span);
      }
      if (li < opts.lines.length - 1) {
        const br = el('span', 'w line-break', '&nbsp;');
        br.style.setProperty('--d', `${d.toFixed(2)}s`);
        text.appendChild(br);
      }
    });
    card.appendChild(text);

    const bar = el('div', 'mem-bar', '<i></i>');
    card.appendChild(bar);

    const actions = el('div', 'mem-actions');
    const doneBtn = el('button', 'btn', 'Готово, дальше →');
    actions.appendChild(doneBtn);
    card.appendChild(actions);

    root.innerHTML = '';
    root.appendChild(card);

    const fill = bar.querySelector('i') as HTMLElement;
    const ms = clamp(opts.ms, 2500, 16000);
    requestAnimationFrame(() => {
      fill.style.transition = `transform ${ms}ms linear`;
      fill.style.transform = 'scaleX(0)';
    });

    let done = false;
    const finish = (): void => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      doneBtn.disabled = true;
      sfx.play('tap');
      card.style.transition = 'opacity .3s ease, transform .3s ease';
      card.style.opacity = '0';
      card.style.transform = 'scale(.97)';
      void wait(300).then(() => {
        card.remove();
        resolve();
      });
    };
    const timer = setTimeout(finish, ms);
    doneBtn.addEventListener('click', finish);
  });
}

export interface BuildResult {
  attempts: number;
  points: number; // 1 — с первого раза, 0.5 — со второго, 0 — дальше
}

/**
 * Конструктор порядка: слоты + перемешанные фишки.
 * mode 'words' — отдельные слова, 'blocks' — предложения/строки.
 */
export function buildOrder(
  root: HTMLElement,
  opts: {
    items: string[];
    mode: 'words' | 'blocks';
    targetVisible?: boolean;
    onStatus?: (text: string, kind: 'ok' | 'bad' | 'info') => void;
  },
): Promise<BuildResult> {
  return new Promise((resolve) => {
    const { items, mode } = opts;
    const n = items.length;

    // Уникальные id = исходный индекс (дубликаты слов безопасны)
    const chips = items.map((label, id) => ({ id, label }));

    const wrap = el('div', 'build');
    let targetEl: HTMLElement | null = null;
    if (opts.targetVisible) {
      targetEl = el('div', 'target-peek', items.join(mode === 'words' ? ' ' : ' '));
      wrap.appendChild(targetEl);
    }

    const status = el('div', 'status-line info', 'Собери правильный порядок');
    const slots = el('div', `slots${mode === 'blocks' ? ' blocks' : ''}`);
    const pool = el('div', 'pool');

    const slotEls: HTMLElement[] = [];
    const chipEls: HTMLElement[] = [];
    const placed: (number | null)[] = Array(n).fill(null); // slot → chipId

    for (let i = 0; i < n; i++) {
      const slot = el('button', `slot${mode === 'blocks' ? ' blocks-slot' : ''}`);
      slot.type = 'button';
      slot.innerHTML = `<span class="slot-num">${i + 1}</span>`;
      slot.addEventListener('click', () => {
        const id = placed[i];
        if (id === null || locked) return;
        placed[i] = null;
        slot.classList.remove('filled');
        slot.textContent = '';
        slot.appendChild(numSpan(i + 1));
        chipEls[id].classList.remove('used');
        sfx.play('back');
      });
      slots.appendChild(slot);
      slotEls.push(slot);
    }

    function numSpan(i: number): HTMLElement {
      const s = el('span', 'slot-num', String(i));
      return s;
    }

    const order = shuffleIds(n);
    for (const id of order) {
      const chip = el('button', `chip${mode === 'blocks' ? ' blocks-chip' : ''}`, chips[id].label);
      chip.type = 'button';
      chip.addEventListener('click', () => {
        if (locked || chip.classList.contains('used')) return;
        const slotIdx = placed.indexOf(null);
        if (slotIdx === -1) return;
        placed[slotIdx] = id;
        chip.classList.add('used');
        const slot = slotEls[slotIdx];
        slot.classList.add('filled');
        slot.textContent = chips[id].label;
        sfx.play('place');
        if (!placed.includes(null)) void check();
      });
      pool.appendChild(chip);
      chipEls[id] = chip;
    }

    wrap.appendChild(status);
    wrap.appendChild(slots);
    wrap.appendChild(pool);

    const actions = el('div', 'build-actions');
    const resetBtn = el('button', 'btn ghost', 'Сбросить');
    resetBtn.addEventListener('click', () => {
      if (locked) return;
      clearAll();
      sfx.play('back');
    });
    actions.appendChild(resetBtn);
    wrap.appendChild(actions);

    root.innerHTML = '';
    root.appendChild(wrap);

    let attempts = 0;
    let locked = false;

    function clearAll(): void {
      for (let i = 0; i < n; i++) {
        placed[i] = null;
        slotEls[i].classList.remove('filled', 'correct', 'wrong');
        slotEls[i].textContent = '';
        slotEls[i].appendChild(numSpan(i + 1));
      }
      for (const c of chipEls) c.classList.remove('used');
    }

    function setStatus(text: string, kind: 'ok' | 'bad' | 'info'): void {
      status.textContent = text;
      status.className = `status-line ${kind}`;
      opts.onStatus?.(text, kind);
    }

    async function check(): Promise<void> {
      locked = true;
      attempts++;
      const wrongIdx: number[] = [];
      // Сравниваем текстом: повторяющиеся слова можно поставить любым «дубликатом» фишки
      for (let i = 0; i < n; i++) {
        const id = placed[i];
        if (id === null || chips[id].label !== items[i]) wrongIdx.push(i);
      }

      if (wrongIdx.length === 0) {
        setStatus('Верно! Отличная память 🎉', 'ok');
        for (const s of slotEls) s.classList.add('correct');
        sfx.play('correct');
        burst(0.5, 0.45, 70);
        await wait(850);
        const points = attempts === 1 ? 1 : attempts === 2 ? 0.5 : 0;
        resolve({ attempts, points });
        return;
      }

      sfx.play('wrong');
      for (const i of wrongIdx) slotEls[i].classList.add('wrong');
      slots.classList.add('shake');
      setStatus(attempts >= 3 ? 'Показываем правильный порядок…' : 'Ошибка — попробуй ещё раз!', 'bad');
      await wait(attempts >= 3 ? 700 : 950);
      slots.classList.remove('shake');

      if (attempts >= 3) {
        // Показываем правильный ответ
        for (let i = 0; i < n; i++) {
          placed[i] = i;
          const slot = slotEls[i];
          slot.classList.remove('wrong', 'filled');
          void slot.offsetWidth;
          slot.classList.add('filled', 'correct');
          slot.textContent = items[i];
          chipEls[i].classList.add('used');
        }
        await wait(1300);
        resolve({ attempts, points: 0 });
      } else {
        clearAll();
        locked = false;
        setStatus('Собери заново — ты справишься!', 'info');
      }
    }

    function shuffleIds(m: number): number[] {
      const a = Array.from({ length: m }, (_, i) => i);
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      // не даём совпасть с правильным порядком сразу
      if (a.every((v, i) => v === i)) [a[0], a[n - 1]] = [a[n - 1], a[0]];
      return a;
    }
  });
}

/** Сборка пропущенных слов: показываем → запоминаем → ставим варианты в пропуски. */
export function buildCloze(
  root: HTMLElement,
  item: { text: string; answer: string; options: string[] },
): Promise<BuildResult> {
  return new Promise((resolve) => {
    const parts = item.text.split('___');
    const wrap = el('div', 'cloze');
    const textEl = el('div', 'cloze-text');
    const blanks: HTMLElement[] = [];

    parts.forEach((part, i) => {
      textEl.appendChild(document.createTextNode(part.trim() ? part + ' ' : part));
      if (i < parts.length - 1) {
        const blank = el('button', 'blank', '·');
        blank.type = 'button';
        blank.addEventListener('click', () => {
          if (locked || !blank.classList.contains('filled')) return;
          // вернуть вариант в список
          const val = blank.dataset.val;
          blank.classList.remove('filled', 'correct', 'wrong');
          delete blank.dataset.val;
          blank.textContent = '·';
          const opt = optionEls.find((o) => o.dataset.val === val && !o.classList.contains('used'));
          if (opt) opt.classList.remove('used');
          sfx.play('back');
        });
        textEl.appendChild(blank);
        blanks.push(blank);
      }
    });

    const status = el('div', 'status-line info', 'Вставь подходящие слова');
    const pool = el('div', 'pool');

    const shuffled = shuffleArr(item.options);
    const optionEls: HTMLElement[] = [];
    for (const opt of shuffled) {
      const btn = el('button', 'chip', opt);
      btn.type = 'button';
      btn.dataset.val = opt;
      btn.addEventListener('click', () => {
        if (locked || btn.classList.contains('used')) return;
        const free = blanks.find((b) => !b.classList.contains('filled'));
        if (!free) return;
        free.classList.add('filled');
        free.dataset.val = opt;
        free.textContent = opt;
        btn.classList.add('used');
        sfx.play('place');
        if (blanks.every((b) => b.classList.contains('filled'))) void check();
      });
      pool.appendChild(btn);
      optionEls.push(btn);
    }

    const actions = el('div', 'build-actions');
    const resetBtn = el('button', 'btn ghost', 'Сбросить');
    resetBtn.addEventListener('click', () => {
      if (locked) return;
      clear();
      sfx.play('back');
    });
    actions.appendChild(resetBtn);

    wrap.appendChild(status);
    wrap.appendChild(textEl);
    wrap.appendChild(pool);
    wrap.appendChild(actions);

    root.innerHTML = '';
    root.appendChild(wrap);

    let attempts = 0;
    let locked = false;

    function clear(): void {
      for (const b of blanks) {
        b.classList.remove('filled', 'correct', 'wrong');
        delete b.dataset.val;
        b.textContent = '·';
      }
      for (const o of optionEls) o.classList.remove('used');
    }

    async function check(): Promise<void> {
      locked = true;
      attempts++;
      const wrong = blanks.filter((b) => b.dataset.val !== item.answer);

      if (wrong.length === 0) {
        for (const b of blanks) b.classList.add('correct');
        status.textContent = 'Верно! 🎉';
        status.className = 'status-line ok';
        sfx.play('correct');
        burst(0.5, 0.45, 65);
        await wait(850);
        resolve({ attempts, points: attempts === 1 ? 1 : attempts === 2 ? 0.5 : 0 });
        return;
      }

      sfx.play('wrong');
      for (const b of wrong) b.classList.add('wrong');
      wrap.classList.add('shake');
      status.textContent = attempts >= 3 ? `Правильный ответ: «${item.answer}»` : 'Не совсем — попробуй ещё!';
      status.className = 'status-line bad';
      await wait(attempts >= 3 ? 900 : 950);
      wrap.classList.remove('shake');

      if (attempts >= 3) {
        for (const b of blanks) {
          b.classList.remove('wrong', 'filled');
          void b.offsetWidth;
          b.classList.add('filled', 'correct');
          b.dataset.val = item.answer;
          b.textContent = item.answer;
        }
        await wait(1200);
        resolve({ attempts, points: 0 });
      } else {
        clear();
        locked = false;
        status.textContent = 'Вставь слова заново — ты справишься!';
        status.className = 'status-line info';
      }
    }

    function shuffleArr(a: string[]): string[] {
      const r = a.slice();
      for (let i = r.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [r[i], r[j]] = [r[j], r[i]];
      }
      return r;
    }
  });
}
