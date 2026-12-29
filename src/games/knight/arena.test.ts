import { describe, expect, it } from 'vitest'
import { seeded } from '../../random'
import { best, bumpedTo, clash, helperFor, LEVELS, makeArena, opened, RADIUS, starsFor, stuck } from './arena'

const arenas = Array.from({ length: 900 }, (_, i) => makeArena(i % LEVELS.length, seeded(i)))

describe('makeArena', () => {
  it('can always be won without a chest, by fighting the smallest first', () => {
    for (const { start, foes, boss } of arenas) {
      let strength = start
      for (const { strength: n } of foes.toSorted((a, b) => a.strength - b.strength)) {
        expect(clash(strength, n)).toBe('win')
        strength += n
      }
      expect(strength).toBeGreaterThan(boss)
    }
  })

  it('has some who are too strong at first, and at least one who is not', () => {
    for (const { start, foes, boss } of arenas) {
      expect(foes.some((foe) => foe.strength < start)).toBe(true)
      expect(boss).toBeGreaterThan(start * 2)
    }
    const early = arenas.filter(({ start, foes }) => foes.filter((foe) => foe.strength >= start).length >= 2)
    expect(early.length / arenas.length).toBeGreaterThan(0.8)
  })

  it('never lets one chest win it straight away', () => {
    for (const { start, boss, plus } of arenas) {
      expect(opened(start, 'double', plus)).toBeLessThan(boss)
      expect(opened(start, 'plus', plus)).toBeLessThan(boss)
    }
  })

  it('keeps the numbers right for the level, and everyone on dry land', () => {
    arenas.forEach(({ foes }, i) => {
      for (const { strength, x, z } of foes) {
        expect(strength).toBeGreaterThanOrEqual(1)
        expect(strength).toBeLessThanOrEqual(LEVELS[i % LEVELS.length].most)
        expect(Math.hypot(x, z)).toBeLessThan(RADIUS - 0.8)
      }
    })
  })
})

describe('chests', () => {
  it('double is worse at first, and better later', () => {
    expect(opened(3, 'plus', 4)).toBeGreaterThan(opened(3, 'double', 4))
    expect(opened(6, 'plus', 4)).toBeLessThan(opened(6, 'double', 4))
  })
})

describe('stuck', () => {
  it('is when nobody can be beaten', () => {
    expect(stuck(2, [2, 5], 20)).toBe(true)
    expect(stuck(3, [2, 5], 20)).toBe(false)
    expect(stuck(21, [], 20)).toBe(false)
  })
})

describe('losing', () => {
  it('costs 1, but never leaves anyone weaker than they began', () => {
    expect(bumpedTo(9, 3)).toBe(8)
    expect(bumpedTo(3, 3)).toBe(3)
  })

  it('always sends help that can be beaten', () => {
    const random = seeded(1)
    for (let strength = 3; strength < 60; strength++) expect(clash(strength, helperFor(strength, random))).toBe('win')
  })
})

describe('starsFor', () => {
  it('gives more for getting bigger', () => {
    const most = best(arenas[0])
    expect([most, most * 0.5, most * 0.3].map((n) => starsFor(n, most))).toEqual([3, 2, 1])
  })
})
