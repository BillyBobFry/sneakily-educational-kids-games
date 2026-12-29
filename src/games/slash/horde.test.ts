import { describe, expect, it } from 'vitest'
import { seeded } from '../../random'
import { gust, judge, LEVELS, nextNumber, solvable, starsFor, targetAt } from './horde'

describe('nextNumber', () => {
  const random = seeded(2)
  /** A crowd that nobody fights, with the nearest one replaced now and then. */
  const crowds = LEVELS.flatMap(({ targets, most, crowd }) =>
    targets.flatMap((target) =>
      Array.from({ length: 200 }, () => {
        const numbers: number[] = []
        while (numbers.length < crowd) numbers.push(nextNumber(numbers, target, most, random))
        return { target, most, numbers }
      }),
    ),
  )

  it('always lets the nearest one be dealt with', () => {
    expect(crowds.filter(({ numbers, target }) => !solvable(numbers, target))).toEqual([])
  })

  it('never sends the answer by itself, or a number too big to use', () => {
    const wrong = crowds.filter(({ numbers, target, most }) => numbers.some((n) => n < 1 || n >= target || n > most))
    expect(wrong).toEqual([])
  })

  it('sends a mixture', () => {
    expect(crowds.filter(({ numbers }) => new Set(numbers).size < 2)).toEqual([])
  })
})

describe('solvable', () => {
  it('needs the first number', () => {
    expect(solvable([7, 5, 3], 10)).toBe(true)
    expect(solvable([1, 7, 3], 10)).toBe(false)
    expect(solvable([4, 1, 2, 3], 10)).toBe(true)
    expect(solvable([], 10)).toBe(false)
  })
})

describe('the king', () => {
  it('goes through all his numbers, each bigger than the last', () => {
    for (const level of LEVELS) {
      const seen = Array.from({ length: level.health }, (_, hits) => targetAt(level, level.health - hits))
      expect([...new Set(seen)]).toEqual(level.targets)
      expect(seen.toSorted((a, b) => a - b)).toEqual(seen)
    }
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
