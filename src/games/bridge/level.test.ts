import { describe, expect, it } from 'vitest'
import { numbers } from '../../curriculum/steps'
import {
  MAX_LUCKY_ROUTES,
  allResults,
  applyRow,
  betterSide,
  biggestNumeralResult,
  makeLevel,
  oneMistakeResults,
  stars,
} from './level'
import { seeded } from '../../random'

/** Every level once, however many countries use it. */
describe.each(Object.values(numbers))('$id: $label', (step) => {
  const levels = Array.from({ length: 200 }, (_, seed) => makeLevel(step, seeded(seed)))

  it('can always be won by making the better choice each time', () => {
    for (const level of levels) {
      const count = level.rows.reduce((n, row) => applyRow(n, row, betterSide(n, row) ?? 0), level.start)
      expect(count).toBe(level.best)
      expect(count).toBeGreaterThanOrEqual(level.castle)
      expect(stars(level, count)).toBe(3)
    }
  })

  it('keeps every route within the numbers for this step', () => {
    for (const level of levels) {
      expect(allResults(level.start, level.rows, step.maxTotal)).not.toBeNull()
      expect(level.rows).toHaveLength(step.choices)
    }
  })

  it('says how high its numbers go', () => {
    expect(step.label).toMatch(new RegExp(`up to ${step.maxTotal}$`))
  })

  it('is usually lost by guessing', () => {
    for (const level of levels) {
      const results = allResults(level.start, level.rows)!
      const winners = results.filter((n) => n >= level.castle)
      expect(winners.length / results.length).toBeLessThanOrEqual(MAX_LUCKY_ROUTES)
    }
  })

  it('is not won by picking the biggest number or sticking to one side', () => {
    for (const level of levels) {
      expect(biggestNumeralResult(level.start, level.rows)).toBeLessThan(level.castle)
      const oneSided = ([0, 1] as const).map((s) => level.rows.reduce((n, row) => applyRow(n, row, s), level.start))
      expect(Math.max(...oneSided)).toBeLessThan(level.best)
    }
  })

  it('asks for a crowd that has grown', () => {
    for (const level of levels) {
      expect(level.castle).toBeGreaterThanOrEqual(level.start + 2)
    }
  })

  it('forgives any one mistake', () => {
    for (const level of levels) {
      for (const count of oneMistakeResults(level.start, level.rows)) {
        expect(count).toBeGreaterThanOrEqual(level.castle)
      }
    }
  })

  it('always has something to fight', () => {
    for (const level of levels) {
      expect(level.rows.filter((row) => row.ambush > 0)).toHaveLength(step.ambushes)
    }
  })

  it('uses every skill across a set of levels', () => {
    const used = new Set(levels.flatMap((l) => l.rows.map((row) => row.skill)))
    expect([...used].toSorted()).toEqual([...step.skills].toSorted())
  })

  // With small numbers, the other rules can leave a skill with only one pair of gates.
  it('has several different choices for every skill', () => {
    const pairs = levels
      .flatMap((level) => level.rows)
      .map(({ skill, lanes }) => ({ skill, pair: JSON.stringify(lanes.map((l) => JSON.stringify(l)).toSorted()) }))
    const thin = step.skills.filter(
      (skill) => new Set(pairs.filter((row) => row.skill === skill).map(({ pair }) => pair)).size < 3,
    )
    expect(thin).toEqual([])
  })

  it('offers plenty of variety', () => {
    expect(new Set(levels.map((l) => JSON.stringify(l))).size).toBeGreaterThan(100)
  })
})

// With small numbers, the other rules can make the two small gates nearly always right, so nobody would need to add.
it.each(Object.values(numbers).filter(({ skills }) => skills.includes('add-in-steps')))(
  '$id does not always favour two small gates over one big one',
  (step) => {
    const better = Array.from({ length: 200 }, (_, seed) => makeLevel(step, seeded(seed))).flatMap((level) => {
      let count = level.start
      return level.rows.flatMap((row) => {
        const side = betterSide(count, row) ?? 0
        count = applyRow(count, row, side)
        return row.skill === 'add-in-steps' ? [row.lanes[side].length] : []
      })
    })
    const small = better.filter((gates) => gates === 2).length / better.length
    expect(small).toBeGreaterThan(0.25)
    expect(small).toBeLessThan(0.8)
  },
)
