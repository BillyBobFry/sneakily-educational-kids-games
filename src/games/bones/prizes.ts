/** What a player wins for their archers: a silly hat for each level they beat. No graphics in here. */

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
