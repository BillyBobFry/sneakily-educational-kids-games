import { describe, expect, it } from 'vitest'
import { allSteps, curricula } from '../../curriculum'
import { takingAway } from '../../curriculum/steps'
import { seeded } from '../../random'
import { call, players, playRound, winRate } from './players'
import {
  after,
  beats,
  booms,
  firstPlan,
  hit,
  lineUps,
  makePlan,
  Siege,
  starsFor,
  LEFT,
  SETTLE,
  TELL,
  toShow,
  twoWays,
  type Happening,
  type Round,
} from './siege'

/** Every level once, however many countries use it. */
const LEVELS = Object.values(takingAway)
const plans = LEVELS.flatMap((level, i) => {
  const random = seeded(i + 1)
  return Array.from({ length: 150 }, () => ({ level, plan: makePlan(level, random) }))
})
const first = { level: LEVELS[0], plan: firstPlan(LEVELS[0], seeded(5)) }
const rounds = [...plans, first].map(({ level, plan }) => {
  const ways = lineUps(plan.archers, level.posts)
  return { level, ...plan, ways, winners: (n: number) => ways.filter((way) => beats(way, n)) }
})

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

describe('booms', () => {
  const gold = new Set([3, 5])
  it('needs a gold archer to have helped, and an exact sum', () => {
    expect(booms([3, 4], 7, gold)).toBe(true)
    expect(booms([2, 4], 6, gold)).toBe(false)
    expect(booms([3, 4], 8, gold)).toBe(false)
    // The 5 bounces off, so it hasn't helped.
    expect(booms([5, 4], 4, gold)).toBe(false)
  })
})

describe('makePlan', () => {
  it('has a plain sum for every gang, but not one to find by luck', () => {
    for (const { waves, ways, winners } of rounds)
      waves.forEach((gangs, wave) =>
        gangs.forEach((n, i) => {
          const luck = winners(n).length / ways.length
          expect(luck).toBeGreaterThan(0)
          expect(luck).toBeLessThanOrEqual(wave === 1 && i === 0 ? 1 / 2 : 1 / 3)
        }),
      )
  })

  it('never lets the same archers beat two gangs running, even when a boom has skipped some', () => {
    for (const { waves, winners } of rounds) {
      const share = (a: number, b: number) => winners(a).some((way) => winners(b).includes(way))
      waves
        .flat()
        .slice(1)
        .forEach((n, i) => expect(share(n, waves.flat()[i])).toBe(false))
      waves.slice(1).forEach(([n], i) => expect(waves[i].some((before) => share(n, before))).toBe(false))
      const [king, ...others] = waves.at(-1)!.toReversed()
      expect(others.some((n) => share(n, king))).toBe(false)
    }
  })

  it('starts the second wave with a number that can be made with or without whoever is gold', () => {
    for (const { waves, archers, level } of rounds) expect(twoWays(waves[1][0], archers, level.posts)).toBe(true)
  })

  it('has a boom to find in the last wave, whichever two are gold', () => {
    for (const { waves, archers, ways } of rounds)
      for (const pair of lineUps(archers, 2))
        expect(
          waves
            .at(-1)!
            .slice(0, -1)
            .some((n) => ways.some((way) => booms(way, n, new Set(pair)))),
        ).toBe(true)
  })

  it('has nobody that one archer can beat alone', () => {
    for (const { waves, archers } of rounds) expect(waves.flat().some((n) => archers.includes(n))).toBe(false)
  })

  it('stays in range, with archers who are all different', () => {
    for (const { waves, archers, level } of rounds) {
      expect(new Set(archers).size).toBe(level.archers)
      expect(waves.flat().every((n) => n >= level.from && n <= level.to)).toBe(true)
      const [a, b, c] = level.waves
      expect(waves.map((gangs) => gangs.length)).toEqual([a, b, c + 1])
    }
  })

  it('starts the very first round gently', () => {
    expect(first.plan.waves[0]).toEqual([4, 6])
  })

  it.each(curricula)('never goes back to two numbers after needing three, in $label', (curriculum) => {
    const posts = allSteps(curriculum, 'takingAway').map((level) => level.posts)
    expect(posts).toEqual(posts.toSorted((a, b) => a - b))
  })
})

describe('Siege', () => {
  const [level] = LEVELS
  const plan: Round = {
    archers: [1, 2, 5, 6],
    waves: [
      [7, 6],
      [7, 3, 8],
      [8, 3, 11],
    ],
  }
  const start = (round = plan) => {
    const siege = new Siege(level, round)
    siege.put(5, 0)
    siege.put(2, 1)
    return siege
  }
  /** Plays until something happens, calling each gang as soon as it can come. */
  const until = (siege: Siege, kind: string, calls = true) => {
    for (let i = 0; i < 4000; i++) {
      if (calls && siege.marching) call(siege)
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
    expect(until(siege, 'through')).toMatchObject({ walker: { n: 6, left: 1 } })
    expect(siege.guards).toBe(2)
    expect(siege.wave).toBe(1)
    expect(siege.marching).toBe(false)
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
  const comes = (siege: Siege, calls: boolean) => {
    let seconds = 0
    while (siege.walkers[1].passed === 0) {
      if (calls) call(siege)
      siege.update(0.05)
      seconds += 0.05
    }
    return seconds
  }

  it('stands still until somebody moves, unless the player calls the next gang', () => {
    const siege = second()
    // Long enough for it to get to where it waits.
    for (let i = 0; i < 400; i++) siege.update(0.05)
    const [, next] = siege.walkers
    const from = next.at
    expect(siege.untouched).toBe(true)
    for (let i = 0; i < 4000; i++) siege.update(0.05)
    expect(next.at).toBe(from)
    siege.put(5, 1)
    expect(siege.untouched).toBe(false)
    siege.update(0.05)
    expect(next.at).toBeGreaterThan(from)
    expect(comes(second(), true)).toBeLessThan(5)
  })

  it('can’t be called until somebody moves', () => {
    const siege = second()
    for (let i = 0; i < 400; i++) siege.update(0.05)
    expect(siege.callable).toBe(false)
    expect(siege.start()).toBe(false)
    // Nor can a new wave.
    until(siege, 'cleared')
    siege.strengthen(5)
    expect(siege.callable).toBe(false)
    siege.put(1, 1)
    expect(siege.callable).toBe(true)
    expect(siege.start()).toBe(true)
  })

  it('comes by itself if the archers who let the last gang past are right for this one', () => {
    // 5 and 2 let the 6 past, and then beat the 7: in the same wave, and in the next.
    for (const waves of [
      [
        [8, 6, 7],
        [7, 3, 8],
        [8, 3, 11],
      ],
      [
        [8, 6],
        [7, 3, 8],
        [8, 3, 11],
      ],
    ]) {
      const siege = start({ archers: [1, 2, 5, 6], waves })
      siege.start()
      until(siege, 'missed')
      until(siege, 'missed')
      if (waves[0].length === 2) {
        until(siege, 'cleared')
        siege.strengthen(6)
      }
      expect(siege.number).toBe(7)
      expect(siege.callable).toBe(false)
      let seconds = 0
      while (seconds < 60 && !siege.update(0.05).some(({ kind }) => kind === 'run')) seconds += 0.05
      expect(seconds).toBeLessThan(LEFT + 1)
      expect(until(siege, 'hit', false)).toMatchObject({ archer: 5, before: 7, left: 2 })
    }
  })

  it('stands still again after a gang that got past by itself', () => {
    const three: Round = {
      archers: [1, 2, 5, 6],
      waves: [
        [7, 6, 8],
        [7, 3, 8],
        [8, 3, 11],
      ],
    }
    const siege = start(three)
    siege.start()
    until(siege, 'hit')
    until(siege, 'hit')
    // A wrong guess, so it walks up without being called.
    siege.put(5, 1)
    until(siege, 'through', false)
    for (let i = 0; i < 400; i++) siege.update(0.05)
    const from = siege.walkers[2].at
    expect(siege.untouched).toBe(true)
    for (let i = 0; i < 400; i++) siege.update(0.05)
    expect(siege.walkers[2].at).toBe(from)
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

  /** Seconds until a gang sets off by itself, or null if it never says. */
  const goes = (siege: Siege) => {
    for (let seconds = 0; seconds < 60; seconds += 0.05) {
      if (siege.update(0.05).some(({ kind }) => kind === 'run')) return seconds
      if (siege.over || siege.walkers.some(({ gang, passed }) => gang === siege.coming && passed > 0)) return null
    }
    return null
  }

  it('starts every wave by itself, as soon as the archers are right', () => {
    const siege = start()
    expect(goes(siege)).toBeCloseTo(SETTLE, 0)
    until(siege, 'cleared')
    siege.strengthen(5)
    // Beats the 7 without the 5 and 2, who were there before.
    siege.put(1, 0)
    siege.put(6, 1)
    expect(goes(siege)).toBeCloseTo(SETTLE, 0)
  })

  it('doesn’t start until every place is full, and walks up to the wrong archers', () => {
    const siege = new Siege(level, plan)
    siege.put(5, 0)
    siege.update(60)
    expect(siege.marching).toBe(false)
    siege.put(1, 1)
    const from = siege.walkers[0].at
    for (let i = 0; i < 100; i++) siege.update(0.05)
    expect(siege.callable).toBe(true)
    expect(siege.walkers[0].at).toBeGreaterThan(from)
    expect(until(siege, 'missed', false)).toMatchObject({ walker: { n: 7, left: 1 } })
  })

  describe('after a wrong guess', () => {
    type Move = [archer: number, post: number]
    /** Seconds until the second gang goes, after some wrong guesses. 5 and 2 are there already, and 1 and 5 beat the 6. */
    const finds = (guesses: Move[][], pause: number) => {
      const siege = second()
      for (const guess of [
        ...guesses,
        [
          [1, 0],
          [5, 1],
        ] as Move[],
      ]) {
        for (let i = 0; i < pause / 0.05; i++) siege.update(0.05)
        for (const [archer, post] of guess) siege.put(archer, post)
      }
      return goes(siege)
    }
    // Two moves each, so there's a wrong line-up on the way there, and on the way to the next.
    const one: Move[] = [
      [1, 0],
      [2, 0],
    ]
    const two: Move[] = [
      [5, 1],
      [2, 1],
    ]

    it.each([0, 4])('takes a moment after one, and never says after two, with %s seconds between them', (pause) => {
      expect(finds([], pause)).toBeCloseTo(SETTLE, 0)
      expect(finds([one], pause)).toBeCloseTo(TELL, 0)
      expect(finds([one, two], pause)).toBe(null)
    })

    it('never minds how long the first guess takes', () => {
      const siege = second()
      siege.put(1, 0)
      for (let i = 0; i < 80; i++) siege.update(0.05)
      // Wrong again, and then right.
      siege.put(6, 1)
      for (let i = 0; i < 80; i++) siege.update(0.05)
      siege.put(5, 1)
      expect(goes(siege)).toBeCloseTo(TELL, 0)
    })

    /** Makes one whole wrong guess and then these moves, thinking for a long time before each. */
    const slowly = (moves: Move[]) => {
      const siege = second()
      for (const [archer, post] of [...one, ...moves]) {
        for (let i = 0; i < 80; i++) siege.update(0.05)
        siege.put(archer, post)
      }
      return siege
    }

    it('never minds how long it takes to put it right', () => {
      // 1 and 2 are wrong on the way, and then 1 and 5 are right.
      expect(
        goes(
          slowly([
            [1, 0],
            [5, 1],
          ]),
        ),
      ).toBeCloseTo(TELL, 0)
    })

    it('comes for whoever is there after that, right or wrong, so that it says nothing', () => {
      const siege = slowly([
        [1, 0],
        [6, 1],
      ])
      expect(goes(siege)).toBeCloseTo(TELL, 0)
      expect(until(siege, 'missed', false)).toMatchObject({ walker: { n: 6 } })
    })

    it('forgets all that when the next gang turns up', () => {
      const siege = slowly([
        [1, 0],
        [5, 1],
      ])
      until(siege, 'cleared', false)
      siege.strengthen(6)
      // One wrong guess for the 7, and then 2 and 5 are right.
      for (const archer of [6, 1, 2]) siege.put(archer, 0)
      expect(goes(siege)).toBeCloseTo(TELL, 0)
    })

    it('never comes for the wrong ones while the player is being shown what to do', () => {
      const siege = second()
      siege.patient = true
      for (const [archer, post] of [...one, [1, 0], [6, 1]]) {
        for (let i = 0; i < 80; i++) siege.update(0.05)
        siege.put(archer, post)
      }
      const { at } = siege.walkers[1]
      expect(goes(siege)).toBe(null)
      expect(siege.walkers[1].at).toBe(at)
    })

    it.each([0.5, 2, 4])('always lets one honest mistake be put right, on every level, %s seconds a move', (pause) => {
      const random = seeded(12)
      const pick = <T>(from: T[]) => from[Math.floor(random() * from.length)]
      const stuck = plans.filter(({ level: each, plan: round }) => {
        const siege = new Siege(each, round)
        const ways = lineUps(round.archers, each.posts)
        const n = siege.number!
        // Archers on the way to somewhere else can happen to be right, and then the gang has gone.
        let gone = false
        const change = (want: number[]) =>
          want.forEach((archer, post) => {
            if (siege.posts[post] === archer) return
            for (let i = 0; i < pause / 0.05; i++)
              if (siege.update(0.05).some(({ kind }) => kind === 'run')) gone = true
            siege.put(archer, post)
          })
        change(pick(ways.filter((way) => !beats(way, n))))
        change(pick(ways.filter((way) => beats(way, n))))
        return !gone && goes(siege) === null
      })
      expect(stuck).toEqual([])
    })

    it('never says after trying two in the same place', () => {
      // 1 and 5 are right, but 1 and 2 were left there, and then 6 and 2.
      const siege = slowly([
        [1, 0],
        [6, 0],
        [1, 0],
        [5, 1],
      ])
      expect(goes(siege)).toBe(null)
    })

    it.each([0, 1])('doesn’t count somebody who was moved for the gang before, after %s hits', (hits) => {
      const siege = start()
      siege.put(6, 1)
      siege.start()
      if (hits) until(siege, 'hit')
      // For the 7, who still have to pass there.
      siege.put(2, 1)
      until(siege, 'hit')
      if (!hits) until(siege, 'hit')
      const next = siege.walkers[1]
      for (let i = 0; i < 400; i++) siege.update(0.05)
      const from = next.at
      for (let i = 0; i < 400; i++) siege.update(0.05)
      expect(siege.untouched).toBe(true)
      expect(next.at).toBe(from)
      for (const [archer, post] of one) siege.put(archer, post)
      siege.put(1, 0)
      siege.put(5, 1)
      expect(goes(siege)).toBeCloseTo(TELL, 0)
    })

    it('doesn’t count a swap with somebody who the gang before still has to pass', () => {
      const siege = start()
      siege.put(6, 0)
      siege.put(2, 1)
      siege.start()
      until(siege, 'hit')
      siege.put(2, 0)
      expect(siege.posts).toEqual([2, 6])
      until(siege, 'missed')
      for (let i = 0; i < 400; i++) siege.update(0.05)
      expect(siege.untouched).toBe(true)
    })

    it('counts somebody who was moved early for the next gang', () => {
      const siege = start({ archers: [1, 2, 5, 6], waves: [[7, 3, 8], ...plan.waves.slice(1)] })
      siege.start()
      until(siege, 'hit')
      // The 7 have passed there already. 1 and 2 beat the 3.
      siege.put(1, 0)
      until(siege, 'hit')
      expect(siege.untouched).toBe(false)
      expect(goes(siege)).toBeLessThan(LEFT / 2)
    })
  })

  it('takes no notice of somebody put straight back where they were', () => {
    const siege = second()
    for (let i = 0; i < 5; i++) {
      siege.put(5, 0)
      siege.takeOff(6)
    }
    expect(siege.untouched).toBe(true)
    siege.put(1, 1)
    expect(goes(siege)).toBeCloseTo(SETTLE, 0)
  })

  it('stands still for a new wave, even if somebody moved while the last gang was flying', () => {
    // 6 and 1 beat the 7 who comes next, and 6 and 2 don't.
    for (const other of [1, 2]) {
      const siege = start()
      siege.start()
      until(siege, 'cleared')
      siege.put(6, 0)
      siege.put(other, 1)
      siege.strengthen(5)
      expect(siege.untouched).toBe(true)
      const { at } = siege.walkers[0]
      for (let i = 0; i < 100; i++) siege.update(0.05)
      expect(siege.walkers[0].at).toBe(at)
    }
  })

  it('answers straight away while they’re being shown, however many guesses it takes', () => {
    const siege = second()
    siege.patient = true
    for (const archer of [6, 1, 2, 5]) siege.put(archer, 0)
    siege.put(1, 1)
    expect(goes(siege)).toBeCloseTo(SETTLE, 0)
  })

  describe('when archers are put up before the gang can be seen', () => {
    /** A new wave, with a 7 on its way. */
    const early = (moves: [archer: number, post: number][]) => {
      const siege = start()
      siege.start()
      until(siege, 'cleared')
      siege.strengthen(6)
      siege.hidden = true
      for (const [archer, post] of moves) siege.put(archer, post)
      for (let i = 0; i < 40; i++) expect(siege.update(0.05)).toEqual([])
      siege.hidden = false
      return siege
    }

    it('charges as soon as it can be seen, if they’re right', () => {
      const siege = early([
        [6, 0],
        [1, 1],
      ])
      expect(goes(siege)).toBeCloseTo(SETTLE, 0)
    })

    it('stands still if they’re wrong, and can be called, and doesn’t count it', () => {
      const siege = early([
        [1, 0],
        [6, 0],
        [1, 0],
        [6, 0],
      ])
      const { at } = siege.walkers[0]
      for (let i = 0; i < 400; i++) siege.update(0.05)
      expect(siege.untouched).toBe(true)
      expect(siege.walkers[0].at).toBe(at)
      expect(siege.callable).toBe(true)
      siege.put(1, 1)
      expect(goes(siege)).toBeCloseTo(SETTLE, 0)
    })
  })

  it('walks after a wrong guess, and charges after a right one', () => {
    const guess = (n: number) => {
      const siege = second()
      siege.put(n, 1)
      return comes(siege, false)
    }
    const wrong = second()
    // The other way round doesn't beat a 6 either.
    wrong.put(5, 1)
    expect(comes(wrong, false)).toBeGreaterThan(12)
    expect(guess(1)).toBeLessThan(SETTLE + 5)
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
    wrong.put(5, 1)
    const kinds = new Set<string>()
    while (wrong.walkers[1].passed === 0) for (const { kind } of wrong.update(0.05)) kinds.add(kind)
    expect(kinds).not.toContain('run')
    const right = second()
    right.put(1, 1)
    let seconds = 0
    while (!right.update(0.05).some(({ kind }) => kind === 'run')) seconds += 0.05
    expect(seconds).toBeCloseTo(SETTLE, 1)
    expect(comes(right, false)).toBeLessThan(5)
  })

  /** Up to the start of the second wave, with somebody gold. */
  const upgraded = (archer: number) => {
    const siege = start()
    siege.start()
    until(siege, 'cleared')
    expect(siege.strengthen(archer)).toBe(true)
    return siege
  }

  it('turns an archer gold without changing their number, moving them, or changing who comes next', () => {
    const siege = start()
    siege.start()
    until(siege, 'cleared')
    expect(siege.offers).toEqual([1, 2, 5, 6])
    expect(siege.start()).toBe(false)
    expect(siege.strengthen(5)).toBe(true)
    expect(siege.strengthen(6)).toBe(false)
    expect(siege.posts).toEqual([5, 2])
    expect([...siege.gold]).toEqual([5])
    expect(siege.walkers.map(({ n }) => n)).toEqual(plan.waves[1])
  })

  it('blows up the whole path when somebody gold helps', () => {
    const siege = upgraded(5)
    siege.start()
    const { others } = until(siege, 'boom') as Extract<Happening, { kind: 'boom' }>
    expect(others.map(({ n }) => n)).toEqual([3, 8])
    expect(siege.choosing).toBe(true)
    expect(siege.guards).toBe(2)
    expect(siege.offers).toEqual([1, 2, 6])
  })

  it('just carries on when the sum is right without anybody gold', () => {
    const siege = upgraded(5)
    siege.put(1, 0)
    siege.put(6, 1)
    siege.start()
    expect(until(siege, 'hit')).toMatchObject({ archer: 1, left: 6 })
    expect(until(siege, 'hit')).toMatchObject({ archer: 6, left: 0 })
    expect(siege.guards).toBe(2)
    expect(siege.walkers.filter(({ state }) => state === 'march').map(({ n }) => n)).toEqual([3, 8])
  })

  it('never blows up the king, who comes on his own once everybody else has gone', () => {
    const siege = upgraded(5)
    siege.start()
    until(siege, 'cleared')
    siege.strengthen(2)
    siege.put(2, 0)
    siege.put(6, 1)
    siege.start()
    const king = siege.walkers.at(-1)!
    expect(king.at).toBeLessThan(-100)
    until(siege, 'boom')
    expect(siege.left).toBe(1)
    expect(siege.coming).toBe(king.gang)
    expect(siege.over).toBe(null)
    siege.update(0.05)
    expect(king.at).toBeGreaterThan(-100)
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

describe('toShow', () => {
  const learner = { teaching: true, blasted: false }
  /** Somebody who has got as far as a wave, with the smallest archers gold. */
  const reach = (level: (typeof LEVELS)[number], plan: Round, wave: number) => {
    const siege = new Siege(level, plan)
    while (siege.wave < wave) {
      siege.wave++
      siege.choosing = true
      siege.strengthen(siege.offers[0])
    }
    return siege
  }

  it('shows how to beat the first wave, but only to somebody new', () => {
    for (const { level, plan } of plans) {
      const siege = reach(level, plan, 0)
      const ways = toShow(siege, learner)
      expect(ways.length).toBeGreaterThan(0)
      expect(ways.every((way) => beats(way, siege.number!))).toBe(true)
      expect(toShow(siege, { teaching: false, blasted: false })).toEqual([])
    }
  })

  it('shows how to make a boom in the second wave, until they’ve made one', () => {
    for (const { level, plan } of plans) {
      const siege = reach(level, plan, 1)
      const ways = toShow(siege, learner)
      expect(ways.length).toBeGreaterThan(0)
      expect(ways.every((way) => booms(way, siege.number!, siege.gold))).toBe(true)
      expect(toShow(siege, { teaching: true, blasted: true })).toEqual([])
      // Nor to somebody who has already won, on any level, without ever making one.
      expect(toShow(siege, { teaching: false, blasted: false })).toEqual([])
    }
  })

  it('never shows the last wave or the king, even to somebody who has never made a boom', () => {
    for (const { level, plan } of plans) {
      const siege = reach(level, plan, 2)
      expect(toShow(siege, learner)).toEqual([])
      siege.walkers = siege.walkers.slice(-1)
      expect(siege.walkers[0].king).toBe(true)
      expect(toShow(siege, learner)).toEqual([])
    }
  })
})

describe('pretend players', () => {
  it.each(LEVELS.map((level, i) => ({ level, number: i + 1 })))(
    '$level.id is won by thinking',
    ({ level, number }) => {
      const rate = (name: keyof typeof players) => winRate(level, players[name], seeded(number * 7))
      expect(rate('understands')).toBeGreaterThan(0.95)
      // Taking a long time costs nothing.
      expect(rate('careful')).toBeGreaterThan(0.85)
      expect(rate('slow')).toBeGreaterThan(0.85)
      expect(rate('learning')).toBeGreaterThan(0.5)
      // Being gold is a gift and not a demand, so it's just as easy to win without ever using it.
      expect(rate('plain')).toBe(1)
      expect(rate('blaster')).toBe(1)
      expect(rate('random')).toBeLessThan(0.08)
      expect(rate('biggest')).toBe(0)
      // Always using whoever is gold, with anybody else.
      expect(rate('shiny')).toBeLessThan(0.1)
      // Trying everybody until the skeletons run, without ever trying the same thing twice.
      expect(rate('guesser')).toBeLessThan(0.2)
      // The same, but never giving up. Slow players have to be let off, and nothing can tell them apart.
      expect(rate('stubborn')).toBeLessThan(0.4)
      // Getting every wave started, and leaving the rest to luck. A boom can be enough on the short levels.
      const gangs = level.waves.reduce((total, n) => total + n, 0)
      expect(rate('lazy')).toBeLessThan(gangs < 9 ? 0.5 : 0.1)
      // Waiting to see what's left, then finding the same number. It takes quick hands, and it's still taking away.
      expect(rate('matcher')).toBeLessThan(0.8)
    },
    // Thousands of rounds, which takes a while on a slow computer.
    30_000,
  )

  it('gets through a round sooner with booms', () => {
    for (const level of LEVELS) {
      const long = (name: 'plain' | 'blaster') =>
        Array.from({ length: 10 }, (_, i) => playRound(level, players[name], seeded(i)).seconds).reduce((a, b) => a + b)
      expect(long('blaster')).toBeLessThan(long('plain') * 0.9)
    }
  })

  it('gets through a round in a couple of minutes', () => {
    for (const level of LEVELS) expect(playRound(level, players.understands, seeded(3)).seconds).toBeLessThan(150)
  })
})

it('always gives a star for winning', () => {
  expect([3, 2, 1].map(starsFor)).toEqual([3, 2, 1])
})
