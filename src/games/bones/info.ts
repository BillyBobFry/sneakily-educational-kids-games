import type { GameInfo } from '../info'
import { levels, resetProgress } from './progress'

export const bones: GameInfo = {
  id: 'stop-the-bones',
  // Needs a picture of its own before it goes on the front page.
  picture: 'art/stop-the-bones.webp',
  name: (words) => words.bones.title,
  about: (words) => words.bones.about,
  levels,
  reset: resetProgress,
}
