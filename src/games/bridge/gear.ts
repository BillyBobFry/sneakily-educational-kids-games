/** Everything a player can choose for their knight, and how it is won. */

/** Giants always wear gold, so tens stand out from ones. */
export const GIANT_COLOUR = '#ffbf1f'

/** What everyone in the player's army has on. */
export const UNIFORM = ['body', 'cape', 'tabard', 'skirt']

export interface Reward {
  wins: number
  kind: 'helmet' | 'sword'
  index: number
}

/** Helmets and swords take turns, coming quickly at first. */
export const rewards: Reward[] = [
  { wins: 1, kind: 'sword', index: 1 },
  { wins: 2, kind: 'helmet', index: 1 },
  { wins: 3, kind: 'sword', index: 2 },
  { wins: 5, kind: 'helmet', index: 2 },
  { wins: 7, kind: 'sword', index: 3 },
  { wins: 9, kind: 'helmet', index: 3 },
  { wins: 11, kind: 'sword', index: 4 },
  { wins: 13, kind: 'helmet', index: 4 },
  { wins: 15, kind: 'sword', index: 5 },
  { wins: 18, kind: 'helmet', index: 5 },
  { wins: 21, kind: 'sword', index: 6 },
  { wins: 24, kind: 'helmet', index: 6 },
  { wins: 27, kind: 'helmet', index: 7 },
]

/** How many of a kind the player has, counting the one they start with. */
export const owned = (kind: Reward['kind'], wins: number) =>
  1 + rewards.filter((r) => r.kind === kind && r.wins <= wins).length
