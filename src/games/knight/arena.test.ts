import { describe, expect, it } from 'vitest'
import { seeded } from '../../random'
import {
  army,
  beaten,
  chests,
  clash,
  FIRST,
  gain,
  guardFor,
  LEVELS,
  missing,
  recruit,
  starsFor,
  stranger,
  weakened,
  WEAKEST,
  type Choice,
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
  const sent = LEVELS.flatMap((level) =>
    strengths.flatMap((strength) =>
      Array.from({ length: 12 }, () => {
        const pair = chests(strength, level, undefined, random)
        const worth = pair.prizes.map((prize) => gain(strength, prize))
        return { ...pair, strength, worth, best: worth[0] > worth[1] ? 0 : 1 }
      }),
    ),
  )
  const of = (choice: Choice) => sent.filter((pair) => pair.choice === choice)

  it('are always worth something, and never the same', () => {
    const growing = sent.filter(({ choice }) => choice !== 'boss')
    expect(growing.filter(({ worth: [a, b] }) => a === b || a < 1 || b < 1)).toEqual([])
  })

  it('are never the same choice twice running', () => {
    const again = strengths.map((strength) => chests(strength, LEVELS[0], 'ten', random).choice)
    // A big army on the first level has only one choice left, so it's allowed there.
    expect(again.slice(0, 10)).toEqual(Array.from({ length: 10 }, () => 'double'))
    expect(again.every(Boolean)).toBe(true)
  })

  it('put the guard by either one, so that it never gives the answer away', () => {
    const guarded = sent.filter((pair) => pair.guarded !== undefined)
    const better = guarded.filter((pair) => pair.guarded === pair.best)
    expect(better.length / guarded.length).toBeGreaterThan(0.4)
    expect(better.length / guarded.length).toBeLessThan(0.6)
  })

  it.each(['double', 'ten', 'sum'] as const)('make %s sometimes better and sometimes worse', (choice) => {
    const pairs = of(choice)
    const better = pairs.filter(({ prizes, best }) => prizes[best].kind === choice)
    expect(better.length / pairs.length).toBeGreaterThan(0.3)
    expect(better.length / pairs.length).toBeLessThan(0.7)
  })

  it('never leave the boss with nobody', () => {
    expect([25, 9, 3].map((boss) => weakened(boss, 9))).toEqual([16, WEAKEST, WEAKEST])
  })

  it('make up the next ten', () => {
    expect([7, 10, 17, 20].map((n) => n + gain(n, { kind: 'ten' }))).toEqual([10, 20, 20, 30])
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
