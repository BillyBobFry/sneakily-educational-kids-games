import { describe, expect, it } from 'vitest'
import { bonds } from '../../curriculum/steps'
import { seeded } from '../../random'
import { gust, judge, lonely, nextNumber, pace, solvable, starsFor, targetFor } from './horde'

/** Every level once, however many countries use it. */
const LEVELS = Object.values(bonds)

describe('nextNumber', () => {
  const random = seeded(2)
  const crowds = LEVELS.flatMap((level) =>
    level.targets.flatMap((target) =>
      Array.from({ length: 200 }, () => {
        const numbers: number[] = []
        while (numbers.length < level.crowd) numbers.push(nextNumber(numbers, target, level, random))
        return { target, level, numbers }
      }),
    ),
  )
  const pairs = crowds.filter(({ level }) => level.size === 2)
  const threes = crowds.filter(({ level }) => level.size === 3)

  it('always has a pair for the nearest one, from the second skeleton on', () => {
    const stuck = pairs.filter(({ numbers: [first, ...others], target }) => !others.includes(target - first))
    expect(stuck).toEqual([])
    const late = pairs.filter(({ numbers, target }) => !solvable(numbers.slice(0, 2), target, 2))
    expect(late).toEqual([])
  })

  it('never leaves more than one with nobody to go with, and the next to arrive goes with them', () => {
    const alone = crowds.map(({ numbers, target, level }) =>
      numbers.map((_, i) => lonely(numbers.slice(0, i + 1), target, level.size).length),
    )
    const inPairs = alone.filter((_, i) => crowds[i].level.size === 2)
    expect(inPairs.every((counts) => counts.every((count, i) => count === (i + 1) % 2))).toBe(true)
  })

  it('finds partners for stragglers one by one, however many are left', () => {
    const level = LEVELS.find(({ targets }) => targets[0] === 10)!
    const numbers = [3, 3, 7, 1, 8]
    const sent = Array.from({ length: 3 }, () => {
      const n = nextNumber(numbers, 10, level, random)
      numbers.push(n)
      return n
    })
    expect(sent).toEqual([7, 9, 2])
    expect(lonely(numbers, 10, 2)).toEqual([])
  })

  it('can always be done with three at most on the later levels, which mostly need all three', () => {
    expect(threes.filter(({ numbers, target }) => !solvable(numbers, target, 3))).toEqual([])
    const paired = threes.filter(({ numbers, target }) => solvable(numbers, target, 2))
    expect(paired.length / threes.length).toBeLessThan(0.5)
  })

  it('never sends the answer by itself, or a number that nobody could go with', () => {
    const wrong = crowds.filter(({ numbers, target, level: { most, size } }) =>
      numbers.some((n) => n < 1 || n >= target || n > most || n + most * (size - 1) < target),
    )
    expect(wrong).toEqual([])
  })

  it('sends a mixture', () => {
    expect(crowds.filter(({ numbers }) => new Set(numbers).size < 2)).toEqual([])
  })
})

describe('solvable', () => {
  it('needs the first number', () => {
    expect(solvable([7, 5, 3], 10, 2)).toBe(true)
    expect(solvable([1, 7, 3], 10, 2)).toBe(false)
    expect(solvable([], 10, 2)).toBe(false)
  })

  it('only counts three numbers when it can take three', () => {
    expect(solvable([4, 1, 5], 10, 2)).toBe(false)
    expect(solvable([4, 1, 5], 10, 3)).toBe(true)
    expect(solvable([4, 1, 2, 3], 10, 3)).toBe(false)
  })
})

describe('pace', () => {
  it('only ever slows down on the way in, and never stops', () => {
    const paces = Array.from({ length: 21 }, (_, i) => pace(i / 20))
    expect(paces[0]).toBe(1)
    expect(paces).toEqual(paces.toSorted((a, b) => b - a))
    expect(paces.at(-1)).toBeGreaterThan(0.1)
    expect(paces.at(-1)).toBeLessThan(0.2)
  })
})

describe('targetFor', () => {
  it('moves on after winning, and goes through them all', () => {
    for (const level of LEVELS) expect(level.targets.map((_, wins) => targetFor(level, wins))).toEqual(level.targets)
  })
})

it('knows too few, enough and too many', () => {
  expect([9, 10, 11].map((n) => judge(n, 10))).toEqual(['more', 'made', 'over'])
})

it('rewards longer slashes', () => {
  expect(gust(2)).toBe(0)
  expect(gust(4)).toBeGreaterThan(gust(3))
})

it('always gives a star for winning', () => {
  expect([3, 2, 1].map(starsFor)).toEqual([3, 2, 1])
})
