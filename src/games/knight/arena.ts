import type { Random } from '../../random'

/**
 * The numbers: who turns up, and what happens when they meet. No graphics in here.
 * It never stops to ask anything. New skeletons and chests keep coming, for as long as the round lasts.
 */

export interface Spot {
  x: number
  z: number
}

/** The arena is round, with its middle at 0, 0. */
export const RADIUS = 10
export const START: Spot = { x: 0, z: 6 }
export const BOSS: Spot = { x: 0, z: -8 }
export const FIRST = 4
/** Losing a fight never leaves an army smaller than this. */
export const WEAKEST = 3

export interface Level {
  /** The boss's number at first, and when he has enough to attack. */
  boss: number
  full: number
  /** About the biggest number that's added in one go. It creeps up as the army grows. */
  most: number
  /** Seconds between skeletons who march off to join the boss, and how fast they walk. */
  every: number
  march: number
  /** How many others are about, how many can charge at once, and how fast. The army runs at 5.6. */
  crowd: number
  chargers: number
  charge: number
  /** The part of the army that runs away after losing a fight. */
  loss: number
}
export const LEVELS: Level[] = [
  { boss: 25, full: 55, most: 3, every: 5, march: 1.3, crowd: 4, chargers: 1, charge: 2.7, loss: 0.25 },
  { boss: 32, full: 60, most: 4, every: 4.7, march: 1.4, crowd: 4, chargers: 1, charge: 3, loss: 0.3 },
  { boss: 40, full: 70, most: 5, every: 4.4, march: 1.5, crowd: 5, chargers: 2, charge: 3.2, loss: 0.33 },
  { boss: 47, full: 78, most: 6, every: 4.2, march: 1.6, crowd: 5, chargers: 2, charge: 3.4, loss: 0.4 },
  { boss: 54, full: 86, most: 7, every: 4, march: 1.7, crowd: 6, chargers: 2, charge: 3.6, loss: 0.45 },
  { boss: 60, full: 94, most: 8, every: 3.8, march: 1.8, crowd: 6, chargers: 3, charge: 3.8, loss: 0.5 },
]
export const levelAt = (level: number) => LEVELS[Math.min(level, LEVELS.length - 1)]

const whole = (random: Random, from: number, to: number) =>
  from + Math.floor(random() * (Math.max(from, to) - from + 1))

const smaller = (strength: number, { most }: Level, random: Random) => {
  const top = Math.max(1, Math.min(strength - 1, most + Math.floor(strength / 10)))
  return whole(random, Math.ceil(top / 3), top)
}
/** Now and then it's a close thing. Mostly they're far bigger: a prize for later, for whoever grows in time. */
const bigger = (strength: number, random: Random) =>
  random() < 0.2 ? strength + whole(random, 1, 3) : Math.round(strength * (1.7 + random() * 0.9)) + 1

/** Another skeleton for the crowd. There's always somebody to beat, and some to keep away from. */
export function stranger(strength: number, others: readonly number[], level: Level, random: Random) {
  const beatable = others.filter((n) => n < strength).length
  const stronger = others.length - beatable
  // A small army needs more of a chance to get going again.
  if (beatable < (strength < 10 ? 2 : 1)) return smaller(strength, level, random)
  if (stronger < 2) return bigger(strength, random)
  return random() < 0.4 ? smaller(strength, level, random) : bigger(strength, random)
}

/** Someone on the way to join the boss. Now and then they're too strong to stop. */
export const recruit = (strength: number, level: Level, random: Random) =>
  random() < 0.75 ? smaller(strength, level, random) : strength + whole(random, 1, 3)

export type Prize = { double: true } | { double: false; plus: number }
export const opened = (strength: number, prize: Prize) => (prize.double ? strength * 2 : strength + prize.plus)

/** Two chests that land together. Opening one makes the other vanish. */
export interface Pair {
  prizes: [Prize, Prize]
  /** Which one somebody strong is standing by, if either. */
  guarded?: 0 | 1
}

export function chests(strength: number, random: Random): Pair {
  const plus = (n: number): Prize => ({ double: false, plus: n })
  const swap = random() < 0.5
  // Which is better depends on how many you have when you get there.
  if (strength <= 16 && random() < 0.55) {
    const prizes: [Prize, Prize] = [{ double: true }, plus(Math.max(2, Math.round(strength * (0.6 + random() * 0.9))))]
    return { prizes: swap ? [prizes[1], prizes[0]] : prizes }
  }
  // A few for nothing, or more if you dare. For a big army that's whole horses.
  const few = strength > 16 ? whole(random, 3, 6) : whole(random, 1, 3)
  const more = strength > 16 ? 10 : few + whole(random, 3, 5)
  return swap ? { prizes: [plus(few), plus(more)], guarded: 1 } : { prizes: [plus(more), plus(few)], guarded: 0 }
}

/** Ten people are worth a horse. */
export const army = (strength: number) => ({ horses: Math.floor(strength / 10), people: strength % 10 })

export type Clash = 'win' | 'same' | 'lose'
export const clash = (mine: number, theirs: number): Clash =>
  mine > theirs ? 'win' : mine === theirs ? 'same' : 'lose'

/** How many are left after losing a fight. */
export const beaten = (strength: number, { loss }: Level) =>
  Math.max(Math.min(strength, WEAKEST), strength - Math.max(1, Math.round(strength * loss)))

/** How many more were needed to beat the boss. */
export const missing = (strength: number, boss: number) => boss - strength + 1

export function starsFor(strength: number, boss: number) {
  if (strength >= boss * 1.5) return 3
  return strength >= boss * 1.2 ? 2 : 1
}
