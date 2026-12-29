import { describe, expect, it } from 'vitest'
import { seeded } from '../../random'
import {
  army,
  beaten,
  chests,
  clash,
  FIRST,
  guardFor,
  LEVELS,
  missing,
  opened,
  recruit,
  starsFor,
  stranger,
  WEAKEST,
} from './arena'

const strengths = Array.from({ length: 98 }, (_, i) => i + WEAKEST)

describe('stranger', () => {
  it('always leaves plenty to beat, and somebody to run from until the army has outgrown them', () => {
    const random = seeded(1)
    for (const level of LEVELS)
      for (const strength of strengths) {
        const crowd: number[] = []
        while (crowd.length < level.crowd) crowd.push(stranger(strength, crowd, level, random))
        const stronger = crowd.filter((n) => clash(strength, n) === 'lose').length
        expect(crowd.length - stronger).toBeGreaterThanOrEqual(3)
        expect(stronger > 0).toBe(strength < level.biggest)
        expect(Math.min(...crowd)).toBeGreaterThanOrEqual(1)
        expect(Math.max(...crowd)).toBeLessThanOrEqual(level.biggest)
      }
  })

  it('is never stronger than the boss', () => {
    for (const { boss, biggest } of LEVELS) expect(biggest).toBeLessThan(boss)
  })
})

describe('recruit', () => {
  it('can always be stopped', () => {
    const random = seeded(3)
    const sent = LEVELS.flatMap((level) =>
      strengths.map((strength) => clash(strength, recruit(strength, level, random))),
    )
    expect(new Set(sent)).toEqual(new Set(['win']))
  })
})

describe('guardFor', () => {
  it('is a risk, but no bigger than anybody else', () => {
    const random = seeded(7)
    for (const level of LEVELS)
      for (const strength of strengths.filter((n) => n < level.biggest)) {
        const guard = guardFor(strength, level, random)
        expect(guard).toBeGreaterThan(strength)
        expect(guard).toBeLessThanOrEqual(level.biggest)
      }
  })
})

describe('chests', () => {
  const random = seeded(4)
  const sent = strengths.flatMap((strength) =>
    Array.from({ length: 30 }, () => {
      const { prizes, guarded } = chests(strength, LEVELS[1], random)
      const worth = prizes.map((prize) => opened(strength, prize))
      return { prizes, guarded, worth, doubles: prizes.some((prize) => prize.double) }
    }),
  )

  it('are never two of the same', () => {
    const plain = sent.filter(({ doubles }) => !doubles)
    expect(plain.filter(({ worth: [a, b] }) => a === b)).toEqual([])
  })

  it('put the guard by the bigger number', () => {
    const wrong = sent.filter(({ guarded, worth }) => guarded !== undefined && worth[guarded] !== Math.max(...worth))
    expect(wrong).toEqual([])
  })

  it('make doubling sometimes better and sometimes worse', () => {
    const doubled = sent.filter(({ doubles }) => doubles)
    const better = doubled.filter(({ prizes, worth }) => {
      const [a, b] = worth
      return prizes[0].double ? a > b : b > a
    })
    const share = better.length / doubled.length
    expect(share).toBeGreaterThan(0.25)
    expect(share).toBeLessThan(0.85)
  })
})

describe('army', () => {
  it('swaps ten people for a horse', () => {
    expect(army(9)).toEqual({ horses: 0, people: 9 })
    expect(army(10)).toEqual({ horses: 1, people: 0 })
    expect(army(23)).toEqual({ horses: 2, people: 3 })
  })
})

describe('losing a fight', () => {
  it('always costs something, but never everybody', () => {
    for (const level of LEVELS)
      for (const strength of strengths) {
        const left = beaten(strength, level)
        expect(left).toBeGreaterThanOrEqual(WEAKEST)
        expect(left < strength || strength === WEAKEST).toBe(true)
      }
  })
})

describe('the boss', () => {
  it('is too strong at first, and gets stronger', () => {
    for (const { boss, full } of LEVELS) {
      expect(clash(FIRST * 2, boss)).toBe('lose')
      expect(full).toBeGreaterThan(boss)
      expect(full).toBeLessThan(100)
    }
  })

  it('needs beating by one', () => {
    expect(missing(20, 20)).toBe(1)
    expect(clash(17 + missing(17, 20), 20)).toBe('win')
  })

  it('gives more stars for a bigger army', () => {
    expect([30, 24, 21].map((n) => starsFor(n, 20))).toEqual([3, 2, 1])
  })
})
