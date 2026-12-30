import { describe, expect, it } from 'vitest'
import { allSteps, curricula } from '../../curriculum'
import { makeLayout, type Place } from './layout'
import { TRACK } from './siege'

const far = (a: Place, b: Place) => Math.hypot(a.x - b.x, a.z - b.z)

const LEVELS = curricula.flatMap((curriculum) => allSteps(curriculum, 'takingAway'))

describe.each(LEVELS.flatMap((level) => [true, false].map((upright) => ({ ...level, upright }))))(
  '$posts places, $archers archers, upright: $upright',
  ({ posts, archers, upright }) => {
    const layout = makeLayout(posts, archers, upright)
    const { marks, gate } = TRACK[posts]

    it('brings them past each archer when the rules say so', () => {
      marks.forEach((along, i) => {
        expect(far(layout.at(along)!, layout.marks[i])).toBeLessThan(0.2)
        expect(far(layout.posts[i], layout.marks[i])).toBeLessThan(3)
      })
      expect(far(layout.at(gate)!, layout.path.at(-1)!)).toBeLessThan(0.1)
    })

    it('walks at a steady speed', () => {
      const steps = Array.from({ length: Math.floor(gate) }, (_, i) => far(layout.at(i)!, layout.at(i + 1)!))
      expect(Math.min(...steps)).toBeGreaterThan(0.6)
      expect(Math.max(...steps)).toBeLessThan(1.6)
    })

    it('keeps everything that can be touched well apart', () => {
      const all = [...layout.posts, ...layout.bench]
      const near = all.flatMap((a, i) => all.slice(i + 1).map((b) => far(a, b)))
      expect(Math.min(...near)).toBeGreaterThan(2.9)
    })
  },
)
