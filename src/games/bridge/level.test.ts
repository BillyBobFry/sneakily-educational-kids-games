import { describe, expect, it } from 'vitest'
import { allSteps, curricula } from '../../curriculum'
import {
  MAX_LUCKY_ROUTES,
  allResults,
  applyLane,
  betterSide,
  biggestNumeralResult,
  makeLevel,
  seeded,
  stars,
} from './level'

for (const curriculum of curricula) {
  for (const step of allSteps(curriculum)) {
    describe(`${curriculum.id}: ${step.label}`, () => {
      const levels = Array.from({ length: 200 }, (_, seed) => makeLevel(step, seeded(seed)))

      it('can always be won by making the better choice each time', () => {
        for (const level of levels) {
          const count = level.rows.reduce(
            (n, row) => applyLane(n, row.lanes[betterSide(n, row) ?? 0]),
            level.start,
          )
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

      it('is rarely won by guessing', () => {
        for (const level of levels) {
          const results = allResults(level.start, level.rows)!
          const winners = results.filter((n) => n >= level.castle)
          expect(winners.length / results.length).toBeLessThanOrEqual(MAX_LUCKY_ROUTES)
        }
      })

      it('is not won by picking the biggest number or sticking to one side', () => {
        for (const level of levels) {
          expect(biggestNumeralResult(level.start, level.rows)).toBeLessThan(level.castle)
          const oneSided = [0, 1].map((s) =>
            level.rows.reduce((n, row) => applyLane(n, row.lanes[s]), level.start),
          )
          expect(Math.max(...oneSided)).toBeLessThan(level.best)
        }
      })

      it('asks for a crowd that has grown', () => {
        for (const level of levels) {
          expect(level.castle).toBeGreaterThanOrEqual(level.start + 3)
        }
      })

      it('never demands a perfect run', () => {
        for (const level of levels) expect(level.castle).toBeLessThan(level.best)
      })

      it('uses every skill across a set of levels', () => {
        const used = new Set(levels.flatMap((l) => l.rows.map((row) => row.skill)))
        expect([...used].sort()).toEqual([...step.skills].sort())
      })

      it('offers plenty of variety', () => {
        expect(new Set(levels.map((l) => JSON.stringify(l))).size).toBeGreaterThan(100)
      })
    })
  }
}
