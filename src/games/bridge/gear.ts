/** Everything a player can choose for their knight, and how it is won. */

export const colours = ['#e63950', '#2f7de1', '#2fae66', '#8b46d6', '#ff7a1a', '#18b3b3', '#ff5fa8', '#3a3f58']
export const skins = ['#ffd9b8', '#f2bd92', '#d29566', '#a86d43', '#7a4b2d']
/** Giants always wear gold, so tens stand out from ones. */
export const GIANT_COLOUR = '#ffbf1f'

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
