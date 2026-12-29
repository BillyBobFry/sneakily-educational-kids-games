import { describe, expect, it } from 'vitest'
import { seeded } from '../../random'
import { players, playRound, winRate } from './players'
import { after, beats, hit, LEVELS, lineUps, makePlan, Siege, starsFor } from './siege'

const plans = LEVELS.flatMap((level, i) => {
  const random = seeded(i + 1)
  return Array.from({ length: 200 }, () => ({ level, plan: makePlan(level, random) }))
})
const rounds = plans.map(({ level, plan }) => ({
  gangs: plan.waves.flat(),
  ways: lineUps(plan.archers, level.posts),
  plan,
  level,
}))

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
  it('can always be beaten, but not by luck', () => {
    for (const { gangs, ways } of rounds)
      for (const gang of gangs) {
        const wins = ways.filter((way) => beats(way, gang)).length
        expect(wins).toBeGreaterThan(0)
        expect(wins / ways.length).toBeLessThanOrEqual(1 / 3)
      }
  })

  it('never lets the same archers beat two gangs running', () => {
    for (const { gangs, ways } of rounds)
      gangs.slice(1).forEach((gang, i) => {
        expect(ways.filter((way) => beats(way, gang) && beats(way, gangs[i]))).toEqual([])
      })
  })

  it('has somebody in every gang that no archer can beat alone', () => {
    for (const { gangs, plan } of rounds)
      for (const gang of gangs) expect(gang.some((n) => !plan.archers.includes(n))).toBe(true)
  })

  it('stays in range, with archers who are all different', () => {
    for (const { gangs, plan, level } of rounds) {
      expect(new Set(plan.archers).size).toBe(level.archers)
      expect(gangs.flat().every((n) => n >= level.from && n <= level.to)).toBe(true)
      expect(plan.waves.map((wave) => wave.map((gang) => gang.length))).toEqual(level.waves)
    }
  })

  it('only needs two numbers at a time until the last level', () => {
    expect(LEVELS.slice(0, -1).every(({ posts }) => posts === 2)).toBe(true)
  })
})

describe('Siege', () => {
  const [level] = LEVELS
  const start = () => {
    const siege = new Siege(level, { archers: [1, 2, 5], waves: [[[7], [6]], [[3]]] })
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
    const siege = new Siege(level, { archers: [1, 2, 5], waves: [[[4, 8]], [[3]]] })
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

  it('leaves plenty of time to think, unless the player calls the next gang', () => {
    const wait = (call: boolean) => {
      const siege = start()
      siege.start()
      until(siege, 'hit')
      until(siege, 'hit')
      let seconds = 0
      while (siege.walkers[1].passed === 0) {
        if (call) siege.start()
        siege.update(0.05)
        seconds += 0.05
      }
      return seconds
    }
    expect(wait(false)).toBeGreaterThan(18)
    expect(wait(true)).toBeLessThan(5)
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
