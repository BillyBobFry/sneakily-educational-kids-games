import type { GameInfo } from '../info'
import { levels, resetProgress } from './progress'

export const slash: GameInfo = {
  id: 'skeleton-slash',
  picture: 'art/skeleton-slash.webp',
  name: (words) => words.slash.title,
  about: (words) => words.slash.about,
  levels,
  reset: resetProgress,
}
