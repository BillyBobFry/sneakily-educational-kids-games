import type { TakeAwayStep } from '../../curriculum'
import { seeded, type Random } from '../../random'
import { beats, booms, lineUps, makePlan, Siege, type Round } from './siege'

/** Pretend players, who play whole rounds in pretend real time. Only the tests use this. */

export interface Player {
  /** Seconds to work out what to do about a gang, and then to move each archer. */
  think: number
  move: number
  /** Who they want in each place for the gang that's coming, given everybody that could go there. */
  choose: (n: number, siege: Siege, random: Random) => number[]
  /** Who they make stronger. Anybody, if it doesn't say. */
  strengthen?: (offers: number[]) => number
  /** Never moves anybody after the first gang of a wave, and just calls the next one. */
  lazy?: boolean
  /** Never calls anybody on. */
  dawdles?: boolean
  /** Looks at what's left after the first arrow, and finds the same number for the next place. */
  matches?: boolean
  /** Tries anybody, waits to see whether the gang runs, and tries somebody new if it doesn't. Never calls anybody. */
  guesses?: boolean
  /** Tries somebody else even once the gang has stopped answering, instead of leaving it at that. */
  stubborn?: boolean
}

const anybody = (siege: Siege, random: Random) => {
  const ways = lineUps(siege.archers, siege.posts.length)
  return ways[Math.floor(random() * ways.length)]
}
const oneOf = (ways: number[][], random: Random) => ways[Math.floor(random() * ways.length)]
const winning = (n: number, siege: Siege) => lineUps(siege.archers, siege.posts.length).filter((way) => beats(way, n))
/** Gets it right this often, and otherwise puts anybody anywhere. */
const mostly =
  (often: number): Player['choose'] =>
  (n, siege, random) =>
    random() < often ? oneOf(winning(n, siege), random) : anybody(siege, random)

/** Always right, but keeps gold archers out of it whenever that's possible, or uses them whenever it is. */
const prefers =
  (gold: boolean): Player['choose'] =>
  (n, siege, random) => {
    const ways = winning(n, siege)
    const some = ways.filter((way) => booms(way, n, siege.gold) === gold)
    return oneOf(some.length ? some : ways, random)
  }
/** Always has somebody gold, with anybody else. */
const shiny: Player['choose'] = (_, siege, random) => {
  const ways = lineUps(siege.archers, siege.posts.length)
  const gold = ways.filter((way) => way.some((n) => siege.gold.has(n)))
  const some = gold.length ? gold : ways
  // Whoever was just there never wins twice, so they've learnt to change somebody.
  return oneOf(
    some.filter((way) => way.some((n) => !siege.posts.includes(n))),
    random,
  )
}
const biggest: Player['choose'] = (_, siege) => siege.archers.slice(-siege.posts.length).toReversed()

export const players = {
  understands: { think: 2, move: 1, choose: mostly(0.97) },
  careful: { think: 8, move: 3, choose: mostly(0.87), dawdles: true },
  slow: { think: 60, move: 3, choose: mostly(0.87), dawdles: true },
  learning: { think: 4, move: 2, choose: mostly(0.7) },
  random: { think: 0.5, move: 0.5, choose: (_, siege, random) => anybody(siege, random) },
  plain: { think: 2, move: 1, choose: prefers(false) },
  blaster: { think: 2, move: 1, choose: prefers(true) },
  shiny: { think: 0.5, move: 0.5, choose: shiny },
  biggest: { think: 0.5, move: 0.5, choose: biggest, strengthen: (offers) => Math.max(...offers) },
  lazy: { think: 2, move: 1, choose: mostly(1), lazy: true },
  guesser: {
    think: 0.5,
    move: 0.5,
    choose: (_, siege, random) => anybody(siege, random),
    dawdles: true,
    guesses: true,
  },
  stubborn: {
    think: 0.5,
    move: 0.5,
    choose: (_, siege, random) => anybody(siege, random),
    dawdles: true,
    guesses: true,
    stubborn: true,
  },
  matcher: { think: 0.3, move: 0.3, choose: (_, siege, random) => anybody(siege, random), matches: true },
} satisfies Record<string, Player>

const STEP = 0.05

/** Calls the next gang. Somebody who doesn't want to move anybody swaps two and swaps them back. */
export const call = (siege: Siege) => {
  const [first] = siege.posts
  if (siege.untouched && first !== null) {
    siege.put(first, 1)
    siege.put(first, 0)
  }
  return siege.start()
}

/** Plays a round. No knights left means they lost. */
export function playRound(level: TakeAwayStep, player: Player, random: Random, plan = makePlan(level, random)) {
  const siege = new Siege(level, plan)
  /** What's still to be done about each gang. */
  let thinking = { gang: -1, time: 0, want: [] as number[] }
  let moving = 0
  const planned = new Set<number>()
  /** For somebody who guesses: how long they've waited for an answer, and what they've tried. */
  let alone = 0
  let answer = 0
  const tried = new Set<string>()

  /** Moves the first archer who's in the wrong place. Says whether everybody is right. */
  const tidy = (want: number[]) => {
    const post = want.findIndex((n, i) => siege.posts[i] !== n)
    if (post >= 0) {
      siege.put(want[post], post)
      moving = player.move
      siege.slow = true
    }
    return want.every((n, i) => siege.posts[i] === n)
  }

  let seconds = 0
  for (; seconds < 1200 && !siege.over; seconds += STEP) {
    if (siege.choosing) {
      const { offers } = siege
      siege.strengthen(player.strengthen?.(offers) ?? offers[Math.floor(random() * offers.length)])
    }
    if (!siege.marching && !player.guesses) {
      // As long as they like, so this takes no time at all.
      const want = player.choose(siege.walkers[0].n, siege, random)
      while (!tidy(want));
      moving = 0
      siege.slow = false
      planned.add(siege.walkers[0].gang)
      thinking.gang = -1
      call(siege)
    }
    moving = Math.max(0, moving - STEP)
    siege.slow = moving > 0
    if (player.lazy) call(siege)
    if (moving === 0 && !player.lazy) {
      const between = siege.walkers.find(
        (walker) => walker.state === 'march' && walker.passed > 0 && walker.passed < siege.posts.length,
      )
      if (between) {
        const { passed, left } = between
        if (player.matches && siege.posts[passed] !== left && siege.archers.includes(left)) {
          siege.put(left, passed)
          moving = player.move
        }
      } else {
        const next = siege.walkers.find((walker) => walker.state === 'march' && walker.passed === 0)
        if (next && planned.has(next.gang)) {
          if (!player.dawdles) call(siege)
          // They thought everybody was right already. Nobody comes, so they think again.
          else if (siege.untouched) {
            planned.delete(next.gang)
            thinking.gang = -1
          }
        }
        if (next && !planned.has(next.gang)) {
          if (thinking.gang !== next.gang) {
            thinking = { gang: next.gang, time: player.think, want: player.choose(next.n, siege, random) }
            // Nobody guesses the same thing twice.
            while (tried.has(`${next.gang} ${thinking.want.join()}`))
              thinking.want = player.choose(next.n, siege, random)
          }
          thinking.time -= STEP
          if (thinking.time <= 0 && tidy(thinking.want)) planned.add(next.gang)
        }
      }
    }
    siege.update(STEP)
    if (player.guesses) {
      const { coming } = siege
      alone = coming !== null && siege.ready && planned.has(coming) && moving === 0 ? alone + STEP : 0
      // How long the right ones would take. After too many guesses there's never an answer, so they leave it at that.
      if (alone <= STEP || !player.stubborn) answer = siege.wait
      if (alone > answer + STEP) {
        tried.add(`${coming} ${siege.posts.join()}`)
        planned.delete(coming!)
        thinking.gang = -1
        alone = 0
      }
    }
  }
  return { guards: siege.over === 'won' ? siege.guards : 0, seconds }
}

/** Making a round takes longer than playing one, so everybody plays the same ones. */
const POOL = 60
const pools = new Map<TakeAwayStep, Round[]>()
const pool = (level: TakeAwayStep) => {
  const made = pools.get(level) ?? Array.from({ length: POOL }, (_, i) => makePlan(level, seeded(i * 31 + 7)))
  pools.set(level, made)
  return made
}

/** How often a player wins, from 0 to 1. */
export function winRate(level: TakeAwayStep, player: Player, random: Random, rounds = 150) {
  const plans = pool(level)
  let wins = 0
  for (let i = 0; i < rounds; i++) if (playRound(level, player, random, plans[i % POOL]).guards > 0) wins++
  return wins / rounds
}
