/** What a player wins for their knight: one new thing for each level they beat. No graphics in here. */

export type PrizeName =
  | 'fire'
  | 'horns'
  | 'ice'
  | 'dragon'
  | 'fish'
  | 'samurai'
  | 'crown'
  | 'lightning'
  | 'cone'
  | 'gold'

export interface Prize {
  name: PrizeName
  kind: 'helmet' | 'sword'
  /** Which one it is in the knight's model, such as `helmet5`. This is what gets saved. */
  part: number
}

/** In the order of the levels. Beating the last level of pairs wins the king's own crown. */
export const PRIZES: Prize[] = [
  { name: 'fire', kind: 'sword', part: 2 },
  { name: 'horns', kind: 'helmet', part: 1 },
  { name: 'ice', kind: 'sword', part: 3 },
  { name: 'dragon', kind: 'helmet', part: 5 },
  { name: 'fish', kind: 'sword', part: 6 },
  { name: 'samurai', kind: 'helmet', part: 3 },
  { name: 'crown', kind: 'helmet', part: 4 },
  { name: 'lightning', kind: 'sword', part: 4 },
  { name: 'cone', kind: 'helmet', part: 6 },
  { name: 'gold', kind: 'sword', part: 1 },
]

/** Everything of a kind the player has, starting with the plain one. `beaten` is how many levels they've beaten. */
export const owned = (kind: Prize['kind'], beaten: number) => [
  0,
  ...PRIZES.slice(0, beaten)
    .filter((prize) => prize.kind === kind)
    .map((prize) => prize.part),
]

/** The colour of the slash for each sword, so that a new one shows in the fight too. */
export const SLASHES = ['#ffd23f', '#ffc21a', '#ff6a1f', '#4fc0ff', '#fff27a', '#ff6275', '#ff9a3d']
