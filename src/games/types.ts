import type { Age } from '../core/save';

export interface GameCtx {
  body: HTMLElement;
  age: Age;
  /** Обновляет плашку «Раунд x/y» в шапке. */
  setRound: (text: string) => void;
  /** Обновляет подзаголовок шапки. */
  setSub: (text: string) => void;
}

export interface GameResult {
  /** 0..1 — доля успеха, из неё считаются звёзды. */
  points: number;
  correct: number;
  total: number;
}

export interface GameDef {
  id: string;
  title: string;
  icon: string;
  desc: string;
  howto: string;
  section: 'text' | 'memory';
  rounds: number;
  run: (ctx: GameCtx) => Promise<GameResult>;
}
