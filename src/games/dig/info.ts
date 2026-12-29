import type { GameInfo } from '../info'
import { levels, resetProgress } from './progress'

/** Not in games/index.ts yet, so nothing links to it until it has been played and liked. */
export const dig: GameInfo = {
  id: 'dig-dog-dig',
  picture: 'art/dig-dog-dig.webp',
  name: (words) => words.dig.title,
  about: (words) => words.dig.about,
  levels,
  reset: resetProgress,
}
