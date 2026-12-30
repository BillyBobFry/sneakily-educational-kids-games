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
  | 'candy'
  | 'egg'

export interface Prize {
  /** The id of the level it's for. */
  level: string
  name: PrizeName
  kind: 'helmet' | 'sword'
  /** Which one it is in the knight's model, such as `helmet5`. This is what gets saved. */
  part: number
}

/** In the order of the levels. Beating the last level of pairs wins the king's own crown. */
export const PRIZES: Prize[] = [
  { level: 'slash-3', name: 'candy', kind: 'sword', part: 5 },
  { level: 'slash-4', name: 'egg', kind: 'helmet', part: 7 },
  { level: 'slash-5', name: 'fire', kind: 'sword', part: 2 },
  { level: 'slash-6', name: 'horns', kind: 'helmet', part: 1 },
  { level: 'slash-8', name: 'ice', kind: 'sword', part: 3 },
  { level: 'slash-10', name: 'dragon', kind: 'helmet', part: 5 },
  { level: 'slash-11', name: 'fish', kind: 'sword', part: 6 },
  { level: 'slash-14', name: 'samurai', kind: 'helmet', part: 3 },
  { level: 'slash-20', name: 'crown', kind: 'helmet', part: 4 },
  { level: 'slash-threes-10', name: 'lightning', kind: 'sword', part: 4 },
  { level: 'slash-threes-13', name: 'cone', kind: 'helmet', part: 6 },
  { level: 'slash-threes-16', name: 'gold', kind: 'sword', part: 1 },
]

/** Everything of a kind the player has, starting with the plain one. `beaten` has the ids of the levels they've beaten. */
export const owned = (kind: Prize['kind'], beaten: readonly string[]) => [
  0,
  ...PRIZES.filter(({ level }) => beaten.includes(level))
    .filter((prize) => prize.kind === kind)
    .map((prize) => prize.part),
]

/** The colour of the slash for each sword, so that a new one shows in the fight too. */
export const SLASHES = ['#ffd23f', '#ffc21a', '#ff6a1f', '#4fc0ff', '#fff27a', '#ff6275', '#ff9a3d']
