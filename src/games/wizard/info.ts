import type { GameInfo } from '../info'
import { levels, resetProgress } from './progress'

export const wizard: GameInfo = {
  id: 'word-wizard',
  picture: 'art/word-wizard.webp',
  name: (words) => words.wizard.title,
  about: (words) => words.wizard.about,
  levels,
  reset: resetProgress,
}
