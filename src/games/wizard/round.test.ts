import { describe, expect, it } from 'vitest'
import { allSteps, curricula, getCurriculum } from '../../curriculum'
import { getLocale } from '../../locale'
import { enGB } from '../../locale/en-GB'
import { seeded } from '../../random'
import { KING, makePath, placeOf, Round, SPELLS, stars, type Problem } from './round'

const steps = allSteps(getCurriculum('england'), 'words')
/** Every country's levels, with the words for its own language. */
const rounds = curricula.flatMap((curriculum) =>
  allSteps(curriculum, 'words').flatMap((step) =>
    Array.from({ length: 200 }, (_, seed) => ({
      step,
      path: makePath(step, getLocale(curriculum.locale).wizard.problems, seeded(seed + 1)),
    })),
  ),
)

describe.each([
  ['en-GB', 'british'],
  ['en-US', 'american'],
])('the words in %s', (id, spelling) => {
  const { problems, say } = getLocale(id).wizard

  it.each(problems.map((p) => [p.start, p] as const))('%s only ever changes in one place', (_, problem) => {
    const words = [...Object.keys(problem.real), ...problem.madeUp]
    const place = placeOf(problem)
    for (const word of words) {
      expect(word).toMatch(/^[a-z]{3}$/)
      expect(word.slice(0, place) + word.slice(place + 1)).toBe(
        problem.start.slice(0, place) + problem.start.slice(place + 1),
      )
    }
    expect(new Set([problem.start, ...words]).size).toBe(words.length + 1)
    expect(words.length).toBeGreaterThanOrEqual(4)
    expect(words.length).toBeLessThanOrEqual(5)
    expect(words).toContain(problem.obstacle?.needs ?? words[0])
  })

  it('only calls a word made up if it isn’t in the dictionary', () => {
    const lists = import.meta.glob<string[]>('/node_modules/wordlist-english/{english,british,american}-words-*.json', {
      eager: true,
      import: 'default',
    })
    // Words that every country has, and words that only this one does.
    const mine = Object.entries(lists).filter(([path]) => path.includes('/english-') || path.includes(`/${spelling}-`))
    const dictionary = new Set(mine.flatMap(([, list]) => list))
    expect(dictionary.size).toBeGreaterThan(50_000)
    expect(problems.flatMap((p) => p.madeUp).filter((word) => dictionary.has(word))).toEqual([])
    expect(problems.flatMap((p) => Object.keys(p.real)).filter((word) => !dictionary.has(word))).toEqual([])
  })

  it('always says so when a word isn’t real, and never when it is', () => {
    for (const word of problems.flatMap((p) => p.madeUp)) expect(say.madeUp(word)).toMatch(/not a real word/)
    for (const word of problems.flatMap((p) => Object.keys(p.real))) {
      expect(say.made(word) + say.silly(word)).not.toMatch(/real/)
    }
  })

  it('can come from another language, with the same scenes', () => {
    const spanish: Problem = { start: 'gato', looks: 'bat', change: 'first', real: { pato: 'cat' }, madeUp: ['zato'] }
    const round = new Round([{ problem: spanish, letters: ['z', 'p'] }])
    expect([round.word('z'), round.cast('z')]).toEqual(['zato', 'monster'])
    expect([round.word('p'), round.cast('p')]).toEqual(['pato', 'win'])
    expect(placeOf({ ...spanish, change: 'last' })).toBe(3)
  })

  it('has something to say on arriving at each one', () => {
    for (const { start } of problems) expect(say.arrive(start)).toContain(start)
  })

  it('never makes a word we don’t want', () => {
    const all = problems.flatMap((p) => [p.start, ...Object.keys(p.real), ...p.madeUp])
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

  it('offers different letters, in an order that gives nothing away', () => {
    const firstIsReal = rounds.map(({ path }) => {
      for (const { letters } of path) expect(new Set(letters).size).toBe(letters.length)
      const round = new Round(path)
      return round.word(path[0].letters[0]) in path[0].problem.real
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
    const round = new Round(makePath(steps[0], enGB.wizard.problems, r))
    while (round.stop && round.spells > 0) {
      const { problem, letters } = round.stop
      const left = letters.filter((letter) => !round.spent.has(letter))
      const good = left.filter((letter) => {
        const word = round.word(letter)
        return problem.obstacle ? word === problem.obstacle.needs : word in problem.real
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
    const round = new Round(makePath(steps[0], enGB.wizard.problems, seeded(3)))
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
