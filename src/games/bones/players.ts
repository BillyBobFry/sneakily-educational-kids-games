import type { Random } from '../../random'
import { beats, lineUps, makePlan, Siege, type Level } from './siege'

/** Pretend players, who play whole rounds in pretend real time. Only the tests use this. */

export interface Player {
  /** Seconds to work out what to do about a gang, and then to move each archer. */
  think: number
  move: number
  /** Who they want in each place for the gang that's coming, given everybody that could go there. */
  choose: (gang: number[], siege: Siege, random: Random) => number[]
  /** Never touches anything after the first gang of a wave. */
  lazy?: boolean
  /** Never calls anybody on. */
  dawdles?: boolean
  /** Looks at what's left after the first arrow, and finds the same number for the next place. */
  matches?: boolean
}

const anybody = (siege: Siege, random: Random) => {
  const ways = lineUps(siege.archers, siege.posts.length)
  return ways[Math.floor(random() * ways.length)]
}
const right = (gang: number[], siege: Siege, random: Random) => {
  const ways = lineUps(siege.archers, siege.posts.length).filter((way) => beats(way, gang))
  return ways[Math.floor(random() * ways.length)]
}
/** Gets it right this often, and otherwise puts anybody anywhere. */
const mostly =
  (often: number): Player['choose'] =>
  (gang, siege, random) =>
    (random() < often ? right : (_: number[], ...rest: [Siege, Random]) => anybody(...rest))(gang, siege, random)

const biggest: Player['choose'] = (_, siege) => siege.archers.slice(-siege.posts.length).toReversed()

export const players = {
  understands: { think: 2, move: 1, choose: mostly(0.97) },
  careful: { think: 8, move: 3, choose: mostly(0.87), dawdles: true },
  learning: { think: 4, move: 2, choose: mostly(0.7) },
  random: { think: 0.5, move: 0.5, choose: (_, siege, random) => anybody(siege, random) },
  biggest: { think: 0.5, move: 0.5, choose: biggest },
  lazy: { think: 2, move: 1, choose: mostly(1), lazy: true },
  matcher: { think: 0.3, move: 0.3, choose: (_, siege, random) => anybody(siege, random), matches: true },
} satisfies Record<string, Player>

const STEP = 0.05

/** Plays a round. No knights left means they lost. */
export function playRound(level: Level, player: Player, random: Random) {
  const siege = new Siege(level, makePlan(level, random))
  /** What's still to be done about each gang. */
  let thinking = { gang: -1, time: 0, want: [] as number[] }
  let moving = 0
  const planned = new Set<number>()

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
    if (!siege.marching) {
      // As long as they like, so this takes no time at all.
      const next = siege.walkers.filter((walker) => walker.gang === siege.walkers[0].gang)
      const want = player.choose(
        next.map((walker) => walker.n),
        siege,
        random,
      )
      while (!tidy(want));
      moving = 0
      siege.slow = false
      planned.add(siege.walkers[0].gang)
      thinking.gang = -1
      siege.start()
    }
    moving = Math.max(0, moving - STEP)
    siege.slow = moving > 0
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
        if (next && planned.has(next.gang) && !player.dawdles) siege.start()
        if (next && !planned.has(next.gang)) {
          if (thinking.gang !== next.gang) {
            const gang = siege.walkers.filter((walker) => walker.gang === next.gang).map((walker) => walker.n)
            thinking = { gang: next.gang, time: player.think, want: player.choose(gang, siege, random) }
          }
          thinking.time -= STEP
          if (thinking.time <= 0 && tidy(thinking.want)) planned.add(next.gang)
        }
      }
    }
    siege.update(STEP)
  }
  return { guards: siege.over === 'won' ? siege.guards : 0, seconds }
}

/** How often a player wins, from 0 to 1. */
export function winRate(level: Level, player: Player, random: Random, rounds = 150) {
  let wins = 0
  for (let i = 0; i < rounds; i++) if (playRound(level, player, random).guards > 0) wins++
  return wins / rounds
}
