import type { Curriculum } from '../curriculum'
import type { Levels } from '../levels'
import type { Locale } from '../locale'

/**
 * What the rest of the site needs to know about a game. The front page loads
 * this for every game, so it must never bring in the game itself.
 */
export interface GameInfo {
  /** The game's web address, and the name of its page: `<id>.html`. */
  id: string
  /** A 6 by 5 picture of the game, for choosing it. */
  picture: string
  name: (words: Locale) => string
  /** A few sentences for grown-ups about what the player does. Anything about one country's schools comes from the curriculum. */
  about: (words: Locale, curriculum: Curriculum) => string
  levels: Levels
  /** Deletes this game's levels, wins and prizes, but keeps the player's colour and face. */
  reset: () => void
}
