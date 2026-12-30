import type { Trail } from '../../world/effects'

/** What a player wins for their archers: a silly hat for each level they beat, and new bows for winning. No graphics in here. */

export type PrizeName = 'horns' | 'egg' | 'cone' | 'dragon' | 'crown'

export interface Prize {
  /** The id of the level it's for. */
  level: string
  name: PrizeName
  /** Which helmet it is in the knight's model. This is what gets saved. */
  part: number
}

/** In the order of the levels. */
export const PRIZES: Prize[] = [
  { level: 'bones-1', name: 'horns', part: 1 },
  { level: 'bones-2', name: 'egg', part: 7 },
  { level: 'bones-3', name: 'cone', part: 6 },
  { level: 'bones-4', name: 'dragon', part: 5 },
  { level: 'bones-5', name: 'crown', part: 4 },
]

/** Every hat the player has, starting with the plain one. `beaten` has the ids of the levels they've beaten. */
export const owned = (beaten: readonly string[]) => [
  0,
  ...PRIZES.filter(({ level }) => beaten.includes(level)).map((prize) => prize.part),
]

export type BowName = 'ice' | 'candy' | 'fire' | 'bolt' | 'fish'

export interface Bow {
  /** How many rounds they've won, on any level, when they get it. */
  wins: number
  name: BowName
  /** Which bow it is in the knight's model, and which arrow goes with it. This is what gets saved. */
  part: number
  /** What its arrows leave behind them. Always thinner than a gold archer's flames. */
  trail: Trail
}

/** They come quickly at first. Any win counts, so there's still something to win after the last level. */
export const BOWS: Bow[] = [
  { wins: 1, name: 'ice', part: 1, trail: { tints: ['#ffffff', '#8fe0ff'], size: 0.16 } },
  { wins: 2, name: 'candy', part: 2, trail: { tints: ['#ffffff', '#ff6275'], size: 0.16 } },
  { wins: 3, name: 'fire', part: 3, trail: { tints: ['#ffd23f', '#ff7a2a'], size: 0.18 } },
  { wins: 5, name: 'bolt', part: 4, trail: { tints: ['#fffcc0', '#ffd91a'], size: 0.16 } },
  { wins: 7, name: 'fish', part: 5, trail: { tints: ['#ffffff', '#6fc8ff'], size: 0.16 } },
]

/** Every bow the player has, starting with the plain one. */
export const ownedBows = (wins: number) => [0, ...BOWS.filter((bow) => bow.wins <= wins).map((bow) => bow.part)]
