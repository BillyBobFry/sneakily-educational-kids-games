/** What a player wins for their archers: a silly hat for each level they beat. No graphics in here. */

export type PrizeName = 'horns' | 'egg' | 'cone' | 'dragon' | 'crown'

export interface Prize {
  name: PrizeName
  /** Which helmet it is in the knight's model. This is what gets saved. */
  part: number
}

/** In the order of the levels. */
export const PRIZES: Prize[] = [
  { name: 'horns', part: 1 },
  { name: 'egg', part: 7 },
  { name: 'cone', part: 6 },
  { name: 'dragon', part: 5 },
  { name: 'crown', part: 4 },
]

/** Every hat the player has, starting with the plain one. `beaten` is how many levels they've beaten. */
export const owned = (beaten: number) => [0, ...PRIZES.slice(0, beaten).map((prize) => prize.part)]
