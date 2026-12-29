import { describe, expect, it } from 'vitest'
import { seeded } from '../../random'
import { gust, judge, LEVELS, nextNumber, pace, solvable, starsFor, targetAt } from './horde'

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

  it('finds a pair for whoever is left after the king changes his number', () => {
    const changed = LEVELS.filter(({ size }) => size === 2).flatMap((level) =>
      level.targets.slice(1).flatMap((target, i) =>
        Array.from({ length: level.targets[i] - 1 }, (_, n) => {
          const numbers = [n + 1]
          numbers.push(nextNumber(numbers, target, level, random))
          return numbers[0] + numbers[1] === target
        }),
      ),
    )
    expect(new Set(changed)).toEqual(new Set([true]))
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
