import { describe, expect, it } from 'vitest'
import { seeded } from '../../random'
import { players, playRound, winRate } from './players'
import { after, beats, firstPlan, hit, LEVELS, lineUps, makePlan, Siege, starsFor, TELL, type Plan } from './siege'

/** Every way a round could go, depending on who gets stronger. `chosen` is who got stronger to reach each wave. */
interface Step {
  plan: Plan
  chosen?: number
}
const routes = (plan: Plan, chosen?: number): Step[][] =>
  plan.next.size
    ? [...plan.next].flatMap(([n, later]) => routes(later, n).map((rest) => [{ plan, chosen }, ...rest]))
    : [[{ plan, chosen }]]

const plans = LEVELS.flatMap((level, i) => {
  const random = seeded(i + 1)
  return Array.from({ length: 40 }, () => ({ level, plan: makePlan(level, random) }))
})
const first = { level: LEVELS[0], plan: firstPlan(LEVELS[0], seeded(5)) }
const rounds = [...plans, first].flatMap(({ level, plan }) => routes(plan).map((steps) => ({ level, steps })))
const waves = rounds.flatMap(({ level, steps }) => steps.map((step, wave) => ({ level, wave, ...step })))

describe('hit', () => {
  it('takes away, unless it is more than is left', () => {
    expect(hit(7, 5)).toBe(2)
    expect(hit(2, 2)).toBe(0)
    expect(hit(2, 4)).toBe(2)
  })
  it('adds up along the path', () => {
    expect(after(7, [5, 2])).toBe(0)
    expect(after(7, [5, 4])).toBe(2)
    expect(after(5, [2, 5])).toBe(3)
  })
})

describe('makePlan', () => {
  it('can always be beaten, whoever gets stronger, but not by luck', () => {
    for (const { level, plan } of waves) {
      const ways = lineUps(plan.archers, level.posts)
      for (const gang of plan.gangs) {
        const wins = ways.filter((way) => beats(way, gang)).length
        expect(wins).toBeGreaterThan(0)
        expect(wins / ways.length).toBeLessThanOrEqual(1 / 3)
      }
    }
  })

  it('never lets the same archers beat two gangs running, even after one gets stronger', () => {
    for (const { level, steps } of rounds) {
      let before: string[] = []
      for (const { plan, chosen } of steps) {
        before = before.map((way) => String(way.split(',').map((n) => (Number(n) === chosen ? Number(n) * 2 : n))))
        const ways = lineUps(plan.archers, level.posts)
        for (const gang of plan.gangs) {
          const wins = ways.filter((way) => beats(way, gang)).map(String)
          expect(wins.filter((way) => before.includes(way))).toEqual([])
          before = wins
        }
      }
    }
  })

  it('needs whoever has just got stronger straight away', () => {
    const stronger = waves.filter(({ chosen }) => chosen)
    expect(stronger.length).toBeGreaterThan(0)
    for (const { level, plan, chosen } of stronger) {
      const wins = lineUps(plan.archers, level.posts).filter((way) => beats(way, plan.gangs[0]))
      expect(wins.every((way) => way.includes(chosen! * 2))).toBe(true)
    }
  })

  it('always leaves a choice of who gets stronger', () => {
    const early = waves.filter(({ level, wave }) => wave < level.waves.length - 1)
    expect(Math.min(...early.map(({ plan }) => plan.next.size))).toBeGreaterThanOrEqual(2)
  })

  it('has somebody in every gang that no archer can beat alone', () => {
    for (const { plan } of waves)
      for (const gang of plan.gangs) expect(gang.some((n) => !plan.archers.includes(n))).toBe(true)
  })

  it('stays in range, with archers who are all different', () => {
    for (const { plan, level, wave } of waves) {
      expect(new Set(plan.archers).size).toBe(level.archers)
      expect(plan.gangs.flat().every((n) => n >= level.from && n <= level.to)).toBe(true)
      expect(plan.gangs.map((gang) => gang.length)).toEqual(level.waves[wave])
    }
  })

  it('starts the very first round gently, and then lets anybody get stronger', () => {
    expect(first.plan.gangs).toEqual([[7], [5]])
    expect([...first.plan.next.keys()]).toEqual(first.plan.archers)
  })

  it('only needs two numbers at a time until the last level', () => {
    expect(LEVELS.slice(0, -1).every(({ posts }) => posts === 2)).toBe(true)
  })
})

describe('Siege', () => {
  const [level] = LEVELS
  const later = (archers: number[], gangs: number[][]): Plan => ({ archers, gangs, next: new Map() })
  const plan: Plan = {
    archers: [1, 2, 5],
    gangs: [[7], [6]],
    next: new Map([
      [2, later([1, 4, 5], [[9], [5]])],
      [5, later([1, 2, 10], [[12], [11]])],
    ]),
  }
  const start = () => {
    const siege = new Siege(level, plan)
    siege.put(5, 0)
    siege.put(2, 1)
    return siege
  }
  const until = (siege: Siege, kind: string) => {
    for (let i = 0; i < 4000; i++) {
      const found = siege.update(0.05).find((happening) => happening.kind === kind)
      if (found) return found
    }
    throw new Error(`Never ${kind}`)
  }

  it('waits for as long as the player likes, and for every place to be full', () => {
    const siege = start()
    siege.takeOff(2)
    expect(siege.start()).toBe(false)
    expect(siege.update(100)).toEqual([])
    siege.put(2, 1)
    expect(siege.start()).toBe(true)
  })

  it('beats a skeleton whose number is made exactly, and lets the next one through', () => {
    const siege = start()
    siege.start()
    expect(until(siege, 'hit')).toMatchObject({ archer: 5, before: 7, left: 2 })
    expect(until(siege, 'hit')).toMatchObject({ archer: 2, before: 2, left: 0 })
    expect(until(siege, 'clang')).toMatchObject({ archer: 2, left: 1 })
    expect(until(siege, 'through')).toMatchObject({ bonk: true })
    expect(siege.guards).toBe(2)
    expect(siege.wave).toBe(1)
    expect(siege.marching).toBe(false)
  })

  it('takes one knight for a whole gang', () => {
    const siege = new Siege(level, { ...plan, gangs: [[4, 8]] })
    siege.put(5, 0)
    siege.put(1, 1)
    siege.start()
    until(siege, 'cleared')
    expect(siege.guards).toBe(2)
  })

  it('swaps two archers, or sends one back to wait', () => {
    const siege = start()
    siege.put(5, 1)
    expect(siege.posts).toEqual([2, 5])
    siege.put(1, 0)
    expect(siege.posts).toEqual([1, 5])
  })

  /** Up to where the second gang has to be got ready for. */
  const second = () => {
    const siege = start()
    siege.start()
    until(siege, 'hit')
    until(siege, 'hit')
    return siege
  }
  const comes = (siege: Siege, call: boolean) => {
    let seconds = 0
    while (siege.walkers[1].passed === 0) {
      if (call) siege.start()
      siege.update(0.05)
      seconds += 0.05
    }
    return seconds
  }

  it('leaves plenty of time to think, unless the player calls the next gang', () => {
    expect(comes(second(), false)).toBeGreaterThan(30)
    expect(comes(second(), true)).toBeLessThan(5)
  })

  it('keeps the next gang at the far end until the one in front has been dealt with', () => {
    /** How far along the next gang ever got while there was still somebody between the archers. */
    const nearest = LEVELS.map((each) => {
      const siege = new Siege(each, makePlan(each, seeded(8)))
      siege.archers.slice(0, each.posts).forEach((n, i) => siege.put(n, i))
      siege.start()
      let near = -Infinity
      for (let i = 0; i < 4000 && siege.wave === 0 && !siege.over; i++) {
        siege.update(0.05)
        const fighting = siege.walkers.find(
          ({ state, passed }) => state === 'march' && passed > 0 && passed < each.posts,
        )
        const next = siege.walkers.find(({ gang }) => fighting && gang > fighting.gang)
        if (next) near = Math.max(near, next.at / siege.marks[0])
      }
      return near
    })
    expect(Math.max(...nearest)).toBeLessThan(0.1)
  })

  it('has three speeds: nobody has guessed yet, a wrong guess, and a right one', () => {
    const none = comes(second(), false)
    const guess = (n: number) => {
      const siege = second()
      siege.put(n, 1)
      return comes(siege, false)
    }
    const wrong = second()
    // The other way round doesn't beat a 6 either.
    wrong.put(5, 1)
    expect(none).toBeGreaterThan(40)
    const walked = comes(wrong, false)
    expect(walked).toBeGreaterThan(12)
    expect(walked).toBeLessThan(none / 2)
    expect(guess(1)).toBeLessThan(TELL + 5)
  })

  it('hardly moves again as soon as a wrong guess is changed', () => {
    const siege = second()
    siege.put(5, 1)
    const far = (seconds: number) => {
      const [, next] = siege.walkers
      const from = next.at
      for (let i = 0; i < seconds / 0.05; i++) siege.update(0.05)
      return next.at - from
    }
    far(TELL + 0.1)
    const walking = far(1)
    siege.put(2, 1)
    expect(far(1)).toBeLessThan(walking / 2)
  })

  it('makes a gang run once the right archers have been left alone, and keeps quiet about the wrong ones', () => {
    const wrong = second()
    const kinds = new Set<string>()
    while (wrong.walkers[1].passed === 0) for (const { kind } of wrong.update(0.05)) kinds.add(kind)
    expect(kinds).not.toContain('run')
    const right = second()
    right.put(1, 1)
    let seconds = 0
    while (!right.update(0.05).some(({ kind }) => kind === 'run')) seconds += 0.05
    expect(seconds).toBeCloseTo(TELL, 0)
    expect(comes(right, false)).toBeLessThan(5)
  })

  it('makes an archer stronger without moving them, then sends whoever that was planned for', () => {
    const siege = start()
    siege.start()
    until(siege, 'cleared')
    expect(siege.offers).toEqual([2, 5])
    expect(siege.start()).toBe(false)
    expect(siege.strengthen(1)).toBe(false)
    expect(siege.strengthen(5)).toBe(true)
    expect(siege.posts).toEqual([10, 2])
    expect(siege.archers).toEqual([1, 2, 10])
    expect(siege.walkers[0].n).toBe(12)
    // Two of each by the second wave.
    expect(siege.walkers.filter(({ gang }) => gang === siege.coming)).toHaveLength(2)
  })

  it('counts everybody still to come, whoever gets stronger', () => {
    const siege = start()
    const all = siege.left
    siege.start()
    until(siege, 'cleared')
    const left = siege.left
    expect(left).toBe(all - 2)
    siege.strengthen(2)
    expect(siege.left).toBe(left)
  })
})

describe('pretend players', () => {
  it.each(LEVELS.map((level, i) => ({ level, number: i + 1 })))(
    'level $number is won by thinking',
    ({ level, number }) => {
      const rate = (name: keyof typeof players) => winRate(level, players[name], seeded(number * 7))
      expect(rate('understands')).toBeGreaterThan(0.95)
      // Taking a long time costs nothing.
      expect(rate('careful')).toBeGreaterThan(0.85)
      expect(rate('learning')).toBeGreaterThan(0.5)
      expect(rate('random')).toBeLessThan(0.12)
      expect(rate('biggest')).toBe(0)
      expect(rate('lazy')).toBeLessThan(0.05)
      // Trying everybody until the skeletons run.
      expect(rate('guesser')).toBeLessThan(number === 1 ? 0.45 : 0.1)
      // Waiting to see what's left, then finding the same number. Easier with only three archers.
      expect(rate('matcher')).toBeLessThan(number === 1 ? 0.8 : 0.35)
    },
  )

  it('gets through a round in a couple of minutes', () => {
    for (const level of LEVELS) expect(playRound(level, players.understands, seeded(3)).seconds).toBeLessThan(150)
  })
})

it('always gives a star for winning', () => {
  expect([3, 2, 1].map(starsFor)).toEqual([3, 2, 1])
})
