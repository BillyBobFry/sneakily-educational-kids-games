import type { Random } from '../../random'

/** The numbers: who is in the arena, and what happens when they meet. No graphics in here. */

export interface Spot {
  x: number
  z: number
}
export interface FoePlan extends Spot {
  strength: number
}
export interface Arena {
  start: number
  foes: FoePlan[]
  boss: number
  /** What the chest that adds is worth. */
  plus: number
}

/** The arena is round, with its middle at 0, 0. */
export const RADIUS = 10
export const START: Spot = { x: 0, z: 6.6 }
export const BOSS: Spot = { x: 0, z: -8 }
export const CHESTS: Record<Chest, Spot> = { plus: { x: -2.1, z: -3.6 }, double: { x: 2.1, z: -3.6 } }
export type Chest = 'plus' | 'double'

/** The biggest skeleton on each level, and the most the boss can be. */
export const LEVELS = [
  { most: 4, boss: 20 },
  { most: 5, boss: 24 },
  { most: 6, boss: 28 },
  { most: 8, boss: 32 },
  { most: 10, boss: 36 },
  { most: 12, boss: 40 },
]
const FOES = 8

export function makeArena(level: number, random: Random): Arena {
  const whole = (from: number, to: number) => from + Math.floor(random() * (to - from + 1))
  const { most, boss: cap } = LEVELS[Math.min(level, LEVELS.length - 1)]
  const start = whole(3, 4)

  // Follow one way through, so there always is one. Each skeleton is beatable by the time it's
  // reached, but several are too strong at first, so the order matters.
  let strength = start
  const used: number[] = []
  const numbers = Array.from({ length: FOES }, (_, i) => {
    const top = Math.min(most, strength - 1)
    const pick = () => (i % 3 === 0 ? whole(1, Math.min(3, top)) : whole(Math.max(1, Math.ceil(top * 0.6)), top))
    let n = pick()
    // Two of the same at most, or as close to that as small numbers allow.
    for (let tries = 0; used.filter((other) => other === n).length >= 2 && tries < 30; tries++)
      n = tries < 12 ? pick() : whole(1, top)
    used.push(n)
    strength += n
    return n
  })
  // Without a chest, that takes beating most of them. With a well-timed one, fewer.
  const boss = Math.min(cap, Math.round(start + (strength - start) * 0.85))
  const plus = whole(3, 5)

  // Two rings round the middle, clear of the player, the chests and the boss.
  const places: Spot[] = [
    { x: -3.4, z: 3 },
    { x: 0, z: 1.6 },
    { x: 3.4, z: 3 },
    { x: -6.3, z: 4.6 },
    { x: 6.3, z: 4.6 },
    { x: -6.8, z: 0 },
    { x: 6.8, z: 0 },
    { x: -5.6, z: -5.2 },
    { x: 5.6, z: -5.2 },
  ]
  for (let i = places.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[places[i], places[j]] = [places[j], places[i]]
  }
  const foes = numbers.map((n, i) => ({
    strength: n,
    x: places[i].x + random() - 0.5,
    z: places[i].z + random() - 0.5,
  }))
  return { start, foes, boss, plus }
}

export type Clash = 'win' | 'same' | 'lose'
export const clash = (mine: number, theirs: number): Clash =>
  mine > theirs ? 'win' : mine === theirs ? 'same' : 'lose'

/** Being bumped costs 1, but never leaves anyone weaker than they began. */
export const bumpedTo = (strength: number, start: number) => Math.max(start, strength - 1)

/** Who turns up to help: bigger each time, so that it's soon over however it's played. */
export const helperFor = (strength: number, random: Random) =>
  Math.max(1, Math.ceil((strength - 1) * (0.5 + random() * 0.5)))

export const opened = (strength: number, chest: Chest, plus: number) =>
  chest === 'double' ? strength * 2 : strength + plus

/** Nobody left can be beaten, so somebody new has to turn up. An unopened chest might not be enough. */
export const stuck = (strength: number, foes: readonly number[], boss: number) =>
  strength <= boss && !foes.some((foe) => foe < strength)

/** The most anyone could have: beat everybody, then double it. */
export const best = ({ start, foes }: Arena) => 2 * foes.reduce((sum, foe) => sum + foe.strength, start)

export function starsFor(strength: number, most: number) {
  if (strength >= most * 0.72) return 3
  return strength >= most * 0.45 ? 2 : 1
}
