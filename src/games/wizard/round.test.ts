import { describe, expect, it } from 'vitest'
import { allSteps, getCurriculum } from '../../curriculum'
import { enGB } from '../../locale/en-GB'
import { seeded } from '../../random'
import { KING, makePath, placeOf, Round, SPELLS, stars } from './round'
import { sceneWords } from './scenes'

const { problems, say } = enGB.wizard
const steps = allSteps(getCurriculum('england'), 'words')
const rounds = steps.flatMap((step) =>
  Array.from({ length: 200 }, (_, seed) => ({ step, path: makePath(step, problems, seeded(seed + 1)) })),
)

describe('the words', () => {
  it.each(problems.map((p) => [p.start, p] as const))('%s only ever changes in one place', (_, problem) => {
    const words = [...problem.real, ...problem.madeUp]
    const place = placeOf(problem)
    for (const word of words) {
      expect(word).toMatch(/^[a-z]{3}$/)
      expect(word.slice(0, place) + word.slice(place + 1)).toBe(
        problem.start.slice(0, place) + problem.start.slice(place + 1),
      )
    }
    expect(new Set([problem.start, ...words]).size).toBe(6)
    expect(problem.real).toContain(problem.obstacle?.needs ?? problem.real[0])
  })

  it('has a scene for every real word', () => {
    expect(problems.flatMap((p) => p.real).filter((word) => !sceneWords.includes(word))).toEqual([])
  })

  it('has something to say on arriving at each one', () => {
    for (const { start } of problems) expect(say.arrive(start)).toContain(start)
  })

  it('never makes a word we don’t want', () => {
    const all = problems.flatMap((p) => [p.start, ...p.real, ...p.madeUp])
    const banned = ['gun', 'tit', 'fag', 'nob', 'sod', 'wog', 'jap', 'pox', 'cox', 'fat', 'bum', 'die', 'dum']
    expect(all.filter((word) => banned.includes(word))).toEqual([])
  })
})

describe('a path', () => {
  it('has four fights and two obstacles, starting with a fight', () => {
    for (const { path } of rounds) {
      expect(path.length).toBe(6)
      expect(new Set(path.map((stop) => stop.problem.start)).size).toBe(6)
      const obstacles = path.map((stop) => Boolean(stop.problem.obstacle))
      expect(obstacles.filter(Boolean).length).toBe(2)
      expect(obstacles[0]).toBe(false)
      expect(obstacles.some((is, i) => is && obstacles[i + 1])).toBe(false)
    }
  })

  it('offers five different letters, in an order that gives nothing away', () => {
    const firstIsReal = rounds.map(({ path }) => {
      for (const { letters } of path) expect(new Set(letters).size).toBe(5)
      const round = new Round(path)
      return path[0].problem.real.includes(round.word(path[0].letters[0]))
    })
    const share = firstIsReal.filter(Boolean).length / firstIsReal.length
    expect(share).toBeGreaterThan(0.4)
    expect(share).toBeLessThan(0.7)
  })
})

describe('a round', () => {
  /** Plays a whole round. `knows` is the chance of reading a word properly. */
  const play = (seed: number, knows: number) => {
    const r = seeded(seed + 1)
    const round = new Round(makePath(steps[0], problems, r))
    while (round.stop && round.spells > 0) {
      const { problem, letters } = round.stop
      const left = letters.filter((letter) => !round.spent.has(letter))
      const good = left.filter((letter) => {
        const word = round.word(letter)
        return problem.obstacle ? word === problem.obstacle.needs : problem.real.includes(word)
      })
      const pick = r() < knows ? good : left
      round.cast(pick[Math.floor(r() * pick.length)])
    }
    return round
  }
  const wins = (knows: number) =>
    Array.from({ length: 400 }, (_, seed) => play(seed, knows)).filter((round) => round.missing === 0).length / 400

  it('leaves three spells to spare when every word is right', () => {
    const round = play(1, 1)
    expect(round.stop).toBeUndefined()
    expect(round.spells).toBe(SPELLS - 6)
    expect(stars(round.spells - KING)).toBe(3)
  })

  it('rewards reading, not guessing', () => {
    expect(wins(0)).toBeLessThan(0.25)
    expect(wins(0.6)).toBeGreaterThan(0.75)
    expect(wins(0.8)).toBeGreaterThan(0.93)
  })

  it('never lets the same letter be cast twice, or runs out of ways through', () => {
    for (let seed = 0; seed < 200; seed++) {
      const round = play(seed, 0.2)
      expect(round.spells).toBeGreaterThanOrEqual(0)
      expect(round.missing > 0).toBe(round.stop !== undefined || round.spells < KING)
    }
  })

  it('says how many more spells it would have taken', () => {
    const round = new Round(makePath(steps[0], problems, seeded(3)))
    round.spells = 0
    expect(round.missing).toBe(6 + KING)
    round.at = 6
    round.spells = 1
    expect(round.missing).toBe(2)
  })

  it('gives stars for spells left over', () => {
    expect([0, 1, 2, 3, 6].map(stars)).toEqual([1, 2, 2, 3, 3])
  })
})
