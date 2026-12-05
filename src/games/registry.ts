import { missingWords, poemRecall, textRecall, wordOrder } from './textGames';
import { gridMemory, memoryCards, simon } from './memoryGames';
import type { GameDef } from './types';

export const GAMES: GameDef[] = [
  wordOrder,
  missingWords,
  textRecall,
  poemRecall,
  memoryCards,
  simon,
  gridMemory,
];

export const GAMES_BY_ID: Record<string, GameDef> = Object.fromEntries(GAMES.map((g) => [g.id, g]));

export const TEXT_GAMES = GAMES.filter((g) => g.section === 'text');
export const MEMORY_GAMES = GAMES.filter((g) => g.section === 'memory');
