import type { Random } from '../../random'

/** The numbers: who marches in, and which of them add up. No graphics in here. */

export interface Level {
  /** The numbers to make, in order. The king changes to the next one as he gets weaker. */
  targets: number[]
  /** The biggest number on a skeleton. */
  most: number
  /** How many skeletons have to hit the king. */
  health: number
  /** Seconds between new skeletons, how fast they march, and how many there can be at once. */
  every: number
  speed: number
  crowd: number
  /** With fewer than this, more come at once, so that there are always several to choose from. */
  few: number
}

/** Pairs that make small numbers first, then ten, then bigger totals that need three or more. */
export const LEVELS: Level[] = [
  { targets: [5], most: 4, health: 10, every: 3.8, speed: 0.5, crowd: 5, few: 4 },
  { targets: [6, 7], most: 5, health: 16, every: 3.8, speed: 0.52, crowd: 6, few: 4 },
  { targets: [8, 9], most: 7, health: 18, every: 3.8, speed: 0.54, crowd: 6, few: 5 },
  { targets: [10], most: 9, health: 18, every: 4, speed: 0.5, crowd: 7, few: 5 },
  { targets: [11, 12, 13], most: 9, health: 22, every: 3.8, speed: 0.55, crowd: 7, few: 5 },
  { targets: [14, 16, 18], most: 9, health: 26, every: 3.4, speed: 0.6, crowd: 8, few: 5 },
  { targets: [20], most: 10, health: 30, every: 2.9, speed: 0.68, crowd: 9, few: 6 },
]
export const levelAt = (level: number) => LEVELS[Math.min(level, LEVELS.length - 1)]

/** The number to make when the king has this much health left. */
export const targetAt = ({ targets, health }: Level, left: number) =>
  targets[Math.min(targets.length - 1, Math.max(0, Math.floor((1 - left / health) * targets.length)))]

export type Verdict = 'more' | 'made' | 'over'
export const judge = (total: number, target: number): Verdict =>
  total === target ? 'made' : total > target ? 'over' : 'more'

export const sum = (numbers: readonly number[]) => numbers.reduce((total, n) => total + n, 0)

/** Every total up to `most` that some of these numbers make, including none of them. */
function totals(numbers: readonly number[], most: number) {
  let found = new Set([0])
  for (const n of numbers) {
    const more = Array.from(found, (total) => total + n).filter((total) => total <= most)
    found = new Set([...found, ...more])
  }
  return found
}

/** Whether the first number, with any of the others, makes the target. */
export const solvable = ([first, ...others]: readonly number[], target: number) =>
  first !== undefined && totals(others, target - first).has(target - first)

const whole = (random: Random, from: number, to: number) => from + Math.floor(random() * (to - from + 1))

/**
 * The next skeleton's number. `numbers` are those already marching, nearest first.
 * The nearest can always be dealt with, as soon as there's room for whoever it needs.
 */
export function nextNumber(numbers: readonly number[], target: number, most: number, random: Random) {
  const top = Math.min(most, target - 1)
  const [first, ...others] = numbers
  if (first !== undefined && !solvable(numbers, target)) {
    const needs = [...totals(others, target - first)].map((total) => target - first - total)
    const fits = needs.filter((n) => n >= 1 && n <= top)
    // Too far off for one more to do it, so get closer.
    return fits.length ? fits[Math.floor(random() * fits.length)] : whole(random, Math.ceil(top / 2), top)
  }
  // Not a third of the same number, because then there's less to think about.
  let n = whole(random, 1, top)
  for (let tries = 0; tries < 8 && numbers.filter((other) => other === n).length > 1; tries++) n = whole(random, 1, top)
  return n
}

/** How far everybody hops after going over: those in the slash, and those who weren't. Far enough that guessing loses. */
export const HOP = { slashed: 2.8, others: 1.9 }

/** How far a long slash blows everybody else back. A pair doesn't. */
export const gust = (slashed: number) => Math.max(0, slashed - 2) * 1.8

/** One for each knight still standing. */
export const starsFor = (knights: number) => Math.max(1, Math.min(3, knights))
