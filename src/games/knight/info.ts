import type { GameInfo } from '../info'
import { levels, resetProgress } from './progress'

/** Not in games/index.ts yet, so nothing links to it until it has been played and liked. */
export const knight: GameInfo = {
  id: 'number-knight',
  picture: 'art/number-knight.webp',
  name: (words) => words.knight.title,
  about: (words) => words.knight.about,
  levels,
  reset: resetProgress,
}
