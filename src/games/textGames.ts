import { ageFactor, type Age } from '../core/save';
import { clamp, pick, wait } from '../core/util';
import { buildCloze, buildOrder, memorizePhase } from '../ui/builder';
import { POEMS } from '../data/poems';
import { SENTENCES } from '../data/sentences';
import { TEXTS } from '../data/texts';
import type { GameDef, GameResult, GameCtx } from './types';

function memorizeMs(text: string, age: Age): number {
  return clamp((2800 + text.length * 52) * ageFactor(age), 3200, 14000);
}

/** Порядок слов: показываем предложение — собираем слова в правильном порядке. */
export const wordOrder: GameDef = {
  id: 'word-order',
  title: 'Порядок слов',
  icon: '🧩',
  desc: 'Собери слова в предложении — как в изложении. Сначала запомни, потом построй!',
  howto:
    'Смотри на предложение (или запомни его), а затем нажимай на слова в правильном порядке. Ошибёшься — попробуешь снова.',
  section: 'text',
  rounds: 5,
  async run(ctx: GameCtx): Promise<GameResult> {
    const set = SENTENCES[ctx.age];
    const used = new Set<number>();
    let pts = 0;
    let correct = 0;

    for (let r = 0; r < 5; r++) {
      ctx.setRound(`Раунд ${r + 1} / 5`);
      if (used.size >= set.order.length) used.clear();
      const idx = pick(set.order, used);
      used.add(idx);
      const sentence = set.order[idx];
      const words = sentence.split(' ');
      const showTarget = ctx.age !== '13-15';

      if (!showTarget) {
        ctx.setSub('Сначала запомни предложение');
        await memorizePhase(ctx.body, {
          lines: [sentence],
          ms: memorizeMs(sentence, ctx.age),
          label: 'предложение',
        });
      } else {
        ctx.setSub('Нажимай на слова по порядку');
      }

      const res = await buildOrder(ctx.body, {
        items: words,
        mode: 'words',
        targetVisible: showTarget,
      });
      pts += res.points;
      if (res.attempts === 1) correct++;
      await wait(320);
    }

    return { points: pts / 5, correct, total: 5 };
  },
};

/** Пропущенные слова: запомни целое предложение — восстанови пропуски. */
export const missingWords: GameDef = {
  id: 'missing-words',
  title: 'Пропущенные слова',
  icon: '✍️',
  desc: 'Запомни предложение с выделенным словом, а потом вставь его обратно в пропуск.',
  howto:
    'Внимательно прочитай предложение — одно слово спрячется. Затем выбери верные слова из вариантов и вставь их в пропуски.',
  section: 'text',
  rounds: 5,
  async run(ctx: GameCtx): Promise<GameResult> {
    const set = SENTENCES[ctx.age];
    const used = new Set<number>();
    let pts = 0;
    let correct = 0;

    for (let r = 0; r < 5; r++) {
      ctx.setRound(`Раунд ${r + 1} / 5`);
      ctx.setSub('Запомни слово в предложении');
      if (used.size >= set.cloze.length) used.clear();
      const idx = pick(set.cloze, used);
      used.add(idx);
      const item = set.cloze[idx];
      const full = item.text.replace('___', item.answer);

      await memorizePhase(ctx.body, {
        lines: [full],
        ms: memorizeMs(full, ctx.age),
        label: 'предложение с ключевым словом',
      });

      ctx.setSub('Вставь пропущенные слова');
      const res = await buildCloze(ctx.body, item);
      pts += res.points;
      if (res.attempts === 1) correct++;
      await wait(320);
    }

    return { points: pts / 5, correct, total: 5 };
  },
};

/** Собери текст: запомни абзац — расставь предложения по порядку. */
export const textRecall: GameDef = {
  id: 'text-recall',
  title: 'Собери текст',
  icon: '📖',
  desc: 'Прочитай короткий текст, запомни его, а затем собери предложения обратно — как пересказ.',
  howto:
    'Читай внимательно: через несколько секунд текст спрячется. Собери предложения в том порядке, в каком они были.',
  section: 'text',
  rounds: 3,
  async run(ctx: GameCtx): Promise<GameResult> {
    const texts = TEXTS[ctx.age];
    const used = new Set<number>();
    let pts = 0;
    let correct = 0;

    for (let r = 0; r < 3; r++) {
      ctx.setRound(`Текст ${r + 1} / 3`);
      if (used.size >= texts.length) used.clear();
      const idx = pick(texts, used);
      used.add(idx);
      const sentences = texts[idx];
      const joined = sentences.join(' ');

      ctx.setSub('Запомни текст');
      await memorizePhase(ctx.body, {
        lines: sentences,
        ms: memorizeMs(joined, ctx.age),
        label: 'текст для пересказа',
      });

      ctx.setSub('Собери предложения по порядку');
      const res = await buildOrder(ctx.body, {
        items: sentences,
        mode: 'blocks',
        targetVisible: false,
      });
      pts += res.points;
      if (res.attempts === 1) correct++;
      await wait(350);
    }

    return { points: pts / 3, correct, total: 3 };
  },
};

/** Стихотворение: запомни строки — восстанови порядок строк. */
export const poemRecall: GameDef = {
  id: 'poem-recall',
  title: 'Стихотворение',
  icon: '📜',
  desc: 'Запомни стихотворение, а потом собери его строки по порядку — от первой к последней.',
  howto:
    'Читай стих и запоминай строки. Когда оно спрячется — верни строки на свои места, сверху вниз.',
  section: 'text',
  rounds: 3,
  async run(ctx: GameCtx): Promise<GameResult> {
    const poems = POEMS[ctx.age];
    const used = new Set<number>();
    let pts = 0;
    let correct = 0;

    for (let r = 0; r < 3; r++) {
      ctx.setRound(`Стих ${r + 1} / 3`);
      if (used.size >= poems.length) used.clear();
      const idx = pick(poems, used);
      used.add(idx);
      const poem = poems[idx];
      const joined = poem.lines.join(' ');

      ctx.setSub(`Запомни: «${poem.title}»`);
      await memorizePhase(ctx.body, {
        lines: poem.lines,
        ms: memorizeMs(joined, ctx.age) * 1.05,
        label: poem.title,
      });

      ctx.setSub('Собери строки по порядку');
      const res = await buildOrder(ctx.body, {
        items: poem.lines,
        mode: 'blocks',
        targetVisible: false,
      });
      pts += res.points;
      if (res.attempts === 1) correct++;
      await wait(350);
    }

    return { points: pts / 3, correct, total: 3 };
  },
};
