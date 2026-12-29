import { describe, expect, it } from 'vitest'
import { seeded } from '../../random'
import { players, playRound, winRate } from './players'
import {
  after,
  beats,
  boom,
  firstPlan,
  hit,
  LEVELS,
  lineUps,
  makePlan,
  Siege,
  starsFor,
  stronger,
  TELL,
  type Happening,
  type Plan,
  type Power,
  type Round,
} from './siege'

/** Every way a round could go, depending on who gets stronger. */
interface Step {
  plan: Plan
  power: Power
}
const routes = (plan: Plan, power: Power = new Map()): Step[][] =>
  plan.next.size
    ? [...plan.next].flatMap(([n, later]) =>
        routes(later, stronger(power, n)).map((rest) => [{ plan, power }, ...rest]),
      )
    : [[{ plan, power }]]

const plans = LEVELS.flatMap((level, i) => {
  const random = seeded(i + 1)
  return Array.from({ length: 40 }, () => ({ level, plan: makePlan(level, random) }))
})
const first = { level: LEVELS[0], plan: firstPlan(LEVELS[0], seeded(5)) }
const rounds = [...plans, first].flatMap(({ level, plan }) =>
  routes(plan).map((steps) => ({ level, steps, archers: plan.archers, ways: lineUps(plan.archers, level.posts) })),
)
const waves = rounds.flatMap(({ steps, ...round }) => steps.map((step, wave) => ({ ...round, wave, ...step })))
const hordes = waves.flatMap(({ level, wave, plan, ...rest }) =>
  plan.gangs.filter((_, i) => level.waves[wave][i] === 'horde').map((gang) => ({ gang, level, ...rest })),
)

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

describe('boom', () => {
  const power = new Map([
    [3, 1],
    [5, 2],
  ])
  it('needs a gold archer to have helped, and an exact sum', () => {
    expect(boom(7, [3, 4], power)).toBe(1)
    expect(boom(9, [5, 4], power)).toBe(2)
    expect(boom(6, [2, 4], power)).toBe(0)
    expect(boom(8, [3, 4], power)).toBe(0)
    // The 5 bounces off, so it hasn't helped.
    expect(boom(4, [5, 4], power)).toBe(0)
  })
  it('beats a whole gang through any one of them', () => {
    expect(beats([3, 4], [7, 100])).toBe(false)
    expect(beats([3, 4], [7, 100], power)).toBe(true)
    expect(beats([3, 4], [9, 7], power)).toBe(true)
    expect(beats([2, 4], [6, 100], power)).toBe(false)
  })
})

describe('makePlan', () => {
  it('can always be beaten, whoever gets stronger, but not by luck', () => {
    for (const { ways, plan, power } of waves)
      for (const gang of plan.gangs) {
        const wins = ways.filter((way) => beats(way, gang, power)).length
        expect(wins).toBeGreaterThan(0)
        expect(wins / ways.length).toBeLessThanOrEqual(1 / 3)
      }
  })

  it('never lets the same archers beat two gangs running, even after one gets stronger', () => {
    for (const { ways, steps } of rounds) {
      const wins = steps.flatMap(({ plan, power }) =>
        plan.gangs.map((gang) => ways.filter((way) => beats(way, gang, power))),
      )
      wins.slice(1).forEach((these, i) => expect(these.filter((way) => wins[i].includes(way))).toEqual([]))
    }
  })

  it('has hordes that nobody could ever beat without a boom, so getting stronger is worth something', () => {
    expect(hordes.length).toBeGreaterThan(0)
    for (const { gang, ways, power, level } of hordes) {
      expect(ways.some((way) => beats(way, gang))).toBe(false)
      expect(ways.some((way) => beats(way, gang, power))).toBe(true)
      expect(Math.max(...gang)).toBeGreaterThan(level.to)
    }
  })

  it('puts whoever can be beaten at the front of a horde', () => {
    for (const { gang, ways, power } of hordes) expect(ways.some((way) => boom(gang[0], way, power))).toBe(true)
  })

  it('lets anybody at all get stronger', () => {
    const early = waves.filter(({ level, wave }) => wave < level.waves.length - 1)
    for (const { plan, archers } of early) expect([...plan.next.keys()]).toEqual(archers)
  })

  it('has somebody in every gang that no archer can beat alone', () => {
    for (const { plan, archers } of waves)
      for (const gang of plan.gangs) expect(gang.some((n) => !archers.includes(n))).toBe(true)
  })

  it('stays in range, with archers who are all different', () => {
    for (const { plan, archers, level, wave } of waves) {
      expect(new Set(archers).size).toBe(level.archers)
      expect(plan.gangs.every(([lead]) => lead >= level.from && lead <= level.to)).toBe(true)
      expect(plan.gangs).toHaveLength(level.waves[wave].length)
    }
  })

  it('starts the very first round gently', () => {
    expect(first.plan.gangs).toEqual([[8], [6]])
  })

  it('only needs two numbers at a time until the last level', () => {
    expect(LEVELS.slice(0, -1).every(({ posts }) => posts === 2)).toBe(true)
  })
})

describe('Siege', () => {
  const [level] = LEVELS
  const later = (gangs: number[][], next: Plan['next'] = new Map()): Plan => ({ gangs, next })
  const last = later([[7, 100, 9, 9], [7, 100, 9, 9], [6]])
  const plan: Round = {
    archers: [1, 2, 5],
    gangs: [[7], [6]],
    next: new Map([
      [2, later([[7, 40, 9], [6]], new Map([[2, last]]))],
      [5, later([[7, 40, 9], [6]], new Map([[5, last]]))],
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

  /** Up to the start of the second wave, with somebody stronger. */
  const upgraded = (archer: number) => {
    const siege = start()
    siege.start()
    until(siege, 'cleared')
    expect(siege.strengthen(archer)).toBe(true)
    return siege
  }

  it('makes an archer stronger without changing their number or moving them', () => {
    const siege = start()
    siege.start()
    until(siege, 'cleared')
    expect(siege.offers).toEqual([2, 5])
    expect(siege.start()).toBe(false)
    expect(siege.strengthen(1)).toBe(false)
    expect(siege.strengthen(5)).toBe(true)
    expect(siege.posts).toEqual([5, 2])
    expect(siege.power.get(5)).toBe(1)
    expect(siege.kind).toBe('horde')
  })

  it('blows up a whole horde with one sum', () => {
    const siege = upgraded(5)
    const { left } = siege
    siege.start()
    const { others, mega } = until(siege, 'boom') as Extract<Happening, { kind: 'boom' }>
    expect(others.map(({ n }) => n)).toEqual([40, 9])
    expect(mega).toBe(false)
    expect(siege.left).toBe(left - 3)
    expect(siege.guards).toBe(2)
  })

  it('takes the next gang too with a mega boom, but never the king', () => {
    const siege = upgraded(5)
    siege.start()
    until(siege, 'cleared')
    siege.strengthen(5)
    siege.start()
    const { others, mega } = until(siege, 'boom') as Extract<Happening, { kind: 'boom' }>
    expect(mega).toBe(true)
    expect(others).toHaveLength(7)
    expect(siege.left).toBe(1)
    expect(siege.kind).toBe('king')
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
      // Always using whoever is gold, with anybody else.
      expect(rate('shiny')).toBeLessThan(number === 1 ? 0.2 : 0.08)
      expect(rate('lazy')).toBeLessThan(0.05)
      // Trying everybody until the skeletons run.
      expect(rate('guesser')).toBeLessThan(number === 1 ? 0.45 : 0.2)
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
