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
export const RADIUS = 14
export const START: Spot = { x: 0, z: 8 }
export const BOSS: Spot = { x: 0, z: -11.5 }
export const FIRST = 4
/** Losing a fight never leaves an army smaller than this. */
export const WEAKEST = 3

export interface Level {
  /** The boss's number at first, and when he has enough to attack. */
  boss: number
  full: number
  /** The most that anyone marching to the boss is worth. */
  most: number
  /** The biggest number on any skeleton but the boss. An army that outgrows this has nobody else to fear. */
  biggest: number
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
/** The first is easy to win, to find out what's going on. Each one after that needs a bit more thought. */
export const LEVELS: Level[] = [
  { boss: 20, full: 45, most: 4, biggest: 9, every: 5, march: 1.1, crowd: 5, chargers: 1, charge: 1.7, loss: 0.2 },
  { boss: 25, full: 50, most: 5, biggest: 13, every: 4.6, march: 1.2, crowd: 5, chargers: 1, charge: 1.9, loss: 0.25 },
  { boss: 32, full: 58, most: 6, biggest: 19, every: 4.1, march: 1.4, crowd: 6, chargers: 2, charge: 2.4, loss: 0.3 },
  { boss: 40, full: 66, most: 7, biggest: 27, every: 3.6, march: 1.6, crowd: 6, chargers: 2, charge: 2.8, loss: 0.35 },
  { boss: 48, full: 75, most: 8, biggest: 35, every: 3.2, march: 1.8, crowd: 7, chargers: 3, charge: 3.2, loss: 0.4 },
  { boss: 56, full: 84, most: 9, biggest: 45, every: 2.9, march: 2, crowd: 8, chargers: 3, charge: 3.6, loss: 0.5 },
]
export const levelAt = (level: number) => LEVELS[Math.min(level, LEVELS.length - 1)]

const whole = (random: Random, from: number, to: number) =>
  from + Math.floor(random() * (Math.max(from, to) - from + 1))

const smaller = (strength: number, { most }: Level, random: Random) => {
  const top = Math.max(1, Math.min(strength - 1, most))
  return whole(random, Math.ceil(top / 3), top)
}
const bigger = (strength: number, { biggest }: Level, random: Random) =>
  Math.min(biggest, strength + whole(random, 1, Math.max(3, strength)))

/** Another skeleton for the crowd. There's always somebody to beat, and at first some to keep away from. */
export function stranger(strength: number, others: readonly number[], level: Level, random: Random) {
  const beatable = others.filter((n) => n < strength).length
  const stronger = others.length - beatable
  // A big army has outgrown them all. They're worth a little more, but not enough to run away with it.
  if (strength > level.biggest) return whole(random, Math.ceil(level.most / 2), level.most + 2)
  if (beatable < 3) return smaller(strength, level, random)
  return stronger < 2 ? bigger(strength, level, random) : smaller(strength, level, random)
}

/** Someone on the way to join the boss. Always worth stopping, so never too strong to. */
export const recruit = (strength: number, level: Level, random: Random) => smaller(strength, level, random)

export type Prize = { double: true } | { double: false; plus: number }
export const opened = (strength: number, prize: Prize) => (prize.double ? strength * 2 : strength + prize.plus)

/** Two chests that land together. Opening one makes the other vanish. */
export interface Pair {
  prizes: [Prize, Prize]
  /** Which one somebody strong is standing by, if either. */
  guarded?: 0 | 1
}

export function chests(strength: number, { biggest }: Level, random: Random): Pair {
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
  const guarded = strength < biggest ? (swap ? 1 : 0) : undefined
  return { prizes: swap ? [plus(few), plus(more)] : [plus(more), plus(few)], guarded }
}

/** Who stands by the bigger number. Strong enough to be a risk, but no stronger than anyone else. */
export const guardFor = (strength: number, { biggest }: Level, random: Random) =>
  Math.min(biggest, strength + whole(random, 1, Math.max(2, strength * 0.3)))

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
