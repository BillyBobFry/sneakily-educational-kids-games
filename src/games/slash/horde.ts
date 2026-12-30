import type { BondStep } from '../../curriculum'
import type { Random } from '../../random'

/** The numbers: who marches in, and which of them add up. No graphics in here. */

/** The number to make. It stays the same for a whole round, and after losing. */
export const targetFor = ({ targets }: BondStep, wins: number) => targets[wins % targets.length]

export type Verdict = 'more' | 'made' | 'over'
export const judge = (total: number, target: number): Verdict =>
  total === target ? 'made' : total > target ? 'over' : 'more'

export const sum = (numbers: readonly number[]) => numbers.reduce((total, n) => total + n, 0)

/** What's left to make after the first number, and after one of the others too if it can take three. */
function gaps([first, ...others]: readonly number[], target: number, size: number) {
  const left = target - first
  return size === 2 ? [left] : [left, ...others.map((n) => left - n)]
}

/** Whether the first number can make the target with one other, or with up to two if it can take three. */
export function solvable(numbers: readonly number[], target: number, size: number) {
  const [first, ...others] = numbers
  if (first === undefined) return false
  if (others.includes(target - first)) return true
  return size > 2 && others.some((a, i) => others.some((b, j) => i < j && first + a + b === target))
}

/**
 * Everybody who has nobody to go with, nearest first. In pairs, each can only go with one
 * other, so of two 3s and a 7 making ten, the further 3 is left over.
 */
export function lonely(numbers: readonly number[], target: number, size: number) {
  if (size > 2)
    return numbers.filter((n, i) => !solvable([n, ...numbers.filter((_, other) => other !== i)], target, size))
  const left: number[] = []
  for (const n of numbers) {
    const partner = left.indexOf(target - n)
    if (partner < 0) left.push(n)
    else left.splice(partner, 1)
  }
  return left
}

const whole = (random: Random, from: number, to: number) => from + Math.floor(random() * (to - from + 1))

/**
 * The next skeleton's number. `numbers` are those already marching, nearest first.
 * If anybody has nobody to go with, the next one always goes with them, nearest first.
 */
export function nextNumber(numbers: readonly number[], target: number, { most, size }: BondStep, random: Random) {
  const top = Math.min(most, target - 1)
  // Any smaller, and nobody would be big enough to go with it.
  const least = Math.max(1, target - top * (size - 1))
  const [alone] = lonely(numbers, target, size)
  if (alone !== undefined) {
    const others = numbers.toSpliced(numbers.indexOf(alone), 1)
    const fits = gaps([alone, ...others], target, size).filter((n) => n >= 1 && n <= top)
    if (fits.length) return fits[Math.floor(random() * fits.length)]
    // It takes three, so this is the second of them, and leaves something that can be the third.
    return whole(random, Math.max(least, target - alone - top), top)
  }
  // Not a third of the same number, because then there's less to think about.
  let n = whole(random, least, top)
  for (let tries = 0; tries < 8 && numbers.filter((other) => other === n).length > 1; tries++)
    n = whole(random, least, top)
  return n
}

/**
 * How much of their speed they keep, from 0 (just arrived) to 1 (at the knights).
 * They creep the last stretch, because the game is working it out and not being quick (UX-201).
 * They never quite stop, so it can still be lost.
 */
export const pace = (along: number) => 1 - 0.85 * Math.min(1, Math.max(0, (along - 0.4) / 0.6))

/** How far everybody hops after going over: those in the slash, and those who weren't. Far enough that guessing loses. */
export const HOP = { slashed: 2.8, others: 1.9 }

/** How far a long slash blows everybody else back. A pair doesn't. */
export const gust = (slashed: number) => Math.max(0, slashed - 2) * 1.8

/** One for each knight still standing. */
export const starsFor = (knights: number) => Math.max(1, Math.min(3, knights))
