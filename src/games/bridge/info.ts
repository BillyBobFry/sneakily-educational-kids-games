import type { GameInfo } from '../info'
import { levels, resetProgress } from './progress'

export const bridge: GameInfo = {
  id: 'knight-bridge',
  picture: 'art/knight-bridge.webp',
  name: (words) => words.bridge.title,
  about: (words) => words.bridge.about,
  levels,
  reset: resetProgress,
}
