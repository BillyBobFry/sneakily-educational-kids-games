import type { Random } from '../../random'

/**
 * The numbers: who marches, which archers there are, and what happens as one passes the other.
 * No graphics in here, so whole rounds can be played by pretend players. See players.ts.
 */

export interface Level {
  /** How many places there are for archers. Nobody is hit more times than this. */
  posts: 2 | 3
  /** How many archers there are to choose from. */
  archers: number
  /** The smallest and biggest numbers on a skeleton. */
  from: number
  to: number
  /** How many skeletons are in each gang, for each wave. The very last one is the king. */
  waves: number[][]
  /** How far they walk in a second. */
  speed: number
}

/** Two numbers at a time all the way to 20, which is Year 1's work in England. Three come last. */
export const LEVELS: Level[] = [
  {
    posts: 2,
    archers: 3,
    from: 3,
    to: 8,
    waves: [
      [1, 1],
      [1, 1],
      [1, 1, 1],
    ],
    speed: 1.8,
  },
  {
    posts: 2,
    archers: 4,
    from: 4,
    to: 10,
    waves: [
      [1, 1],
      [1, 1, 1],
      [1, 1, 1],
    ],
    speed: 1.9,
  },
  {
    posts: 2,
    archers: 4,
    from: 3,
    to: 10,
    waves: [
      [1, 2],
      [2, 1, 2],
      [2, 2, 1],
    ],
    speed: 1.9,
  },
  {
    posts: 2,
    archers: 4,
    from: 8,
    to: 20,
    waves: [
      [1, 1],
      [2, 1, 2],
      [2, 2, 1],
    ],
    speed: 1.9,
  },
  {
    posts: 3,
    archers: 4,
    from: 5,
    to: 20,
    waves: [
      [1, 1],
      [2, 1, 2],
      [2, 2, 1],
    ],
    speed: 2.1,
  },
]
export const levelAt = (level: number) => LEVELS[Math.min(level, LEVELS.length - 1)]

/** One arrow. If it's bigger than what's left, it bounces off and does nothing. */
export const hit = (left: number, archer: number) => (archer > left ? left : left - archer)

/** What's left of somebody after passing these archers, in order. */
export const after = (n: number, archers: readonly number[]) => archers.reduce(hit, n)

/** Whether these archers beat a whole gang. */
export const beats = (archers: readonly number[], gang: readonly number[]) => gang.every((n) => after(n, archers) === 0)

/** Every way to fill the places. */
export function lineUps(archers: readonly number[], posts: number): number[][] {
  if (posts === 0) return [[]]
  return archers.flatMap((n) =>
    lineUps(
      archers.filter((other) => other !== n),
      posts - 1,
    ).map((rest) => [n, ...rest]),
  )
}

export interface Plan {
  /** The archers for this whole round, smallest first. No two are the same. */
  archers: number[]
  /** The gangs in each wave, in the order they march. */
  waves: number[][][]
}

const whole = (random: Random, from: number, to: number) => from + Math.floor(random() * (to - from + 1))
const pick = <T>(random: Random, list: readonly T[]) => list[Math.floor(random() * list.length)]

/** The most ways of filling the places that can beat a gang, or it's too easy to do by luck. */
const LUCKY = 1 / 3

/**
 * A round of numbers. Every gang can be beaten, but never by whoever beat the gang before,
 * so there's always something to work out, and leaving the archers alone always goes wrong.
 */
export function makePlan(level: Level, random: Random): Plan {
  for (;;) {
    const plan = tryPlan(level, random)
    if (plan) return plan
  }
}

function tryPlan({ posts, archers: count, from, to, waves }: Level, random: Random): Plan | null {
  const all = new Set<number>()
  // Anybody bigger than this would be no use to anyone.
  const strongest = Math.min(to - 1, 10)
  while (all.size < count) all.add(whole(random, 1, strongest))
  const archers = [...all].toSorted((a, b) => a - b)
  const ways = lineUps(archers, posts)
  const biggest = ways.filter((way) => archers.slice(-posts).every((n) => way.includes(n)))

  const numbers = Array.from({ length: to - from + 1 }, (_, i) => from + i)
  /** Somebody no archer can beat alone, so that matching numbers up is never enough. */
  const tough = numbers.filter((n) => !all.has(n) && ways.some((way) => after(n, way) === 0))
  if (tough.length < 3) return null
  const sizes = waves.flat()
  const gangs: number[][] = []
  let before: number[][] = []
  for (const [i, size] of sizes.entries()) {
    const last = i === sizes.length - 1
    const seen = gangs.slice(-2).flat()
    const choices = tough
      // The king is one of the two biggest.
      .filter((n) => !last || n >= tough.at(-2)!)
      .flatMap((n) => (size === 1 ? [[n]] : numbers.filter((m) => m !== n).map((m) => [n, m])))
      .map((gang) => ({ gang, wins: ways.filter((way) => beats(way, gang)) }))
      .filter(({ wins }) => wins.length > 0 && wins.length <= ways.length * LUCKY)
      .filter(({ wins }) => !wins.some((way) => before.includes(way)))
    if (!choices.length) return null
    const fresh = choices.filter(({ gang }) => !gang.some((n) => seen.includes(n)))
    const { gang, wins } = pick(random, fresh.length ? fresh : choices)
    gangs.push(size > 1 && random() < 0.5 ? gang.toReversed() : gang)
    before = wins
  }
  // Nobody can win by always choosing the biggest, or by finding one line-up that's good enough.
  const most = (some: number[][]) => Math.max(...some.map((way) => gangs.filter((gang) => beats(way, gang)).length))
  if (most(biggest) > gangs.length - GUARDS - 1 || most(biggest) > 2) return null
  if (most(ways) > gangs.length - GUARDS) return null
  // Something for everybody to do.
  const useful = ways.filter((way) => gangs.some((gang) => beats(way, gang)))
  if (!archers.every((n) => useful.some((way) => way.includes(n)))) return null

  let next = 0
  return { archers, waves: waves.map((wave) => wave.map(() => gangs[next++])) }
}

// ---- The march ----

/** How many knights guard the gate. A gang that gets through costs one, however many are in it. */
export const GUARDS = 3
/** One for each knight still standing. */
export const starsFor = (guards: number) => Math.max(1, Math.min(3, guards))

/** How far along the path the archers and the gate are, from the front of the queue. layout.ts makes a path to match. */
export const TRACK = {
  2: { marks: [8.4, 18.6], gate: 25 },
  3: { marks: [7.9, 17.1, 26.5], gate: 32.4 },
} as const
/** How close together a gang walks. */
export const CLOSE = 2.3
/** Seconds between a gang passing the last archer and the next one reaching the first, at the very least. */
const BREATHER = 2.5
/**
 * How far before the first archer they start to creep, and how much of their speed they keep.
 * The game is working it out and not being quick, so there's always time (UX-201).
 * Whoever is ready can call them on instead, so nobody has to wait either.
 */
const CREEP = { from: 5, speed: 0.13 }
/** How much of their speed they keep while the player is moving an archer. */
export const SLOW = 0.2
/** How much faster they go once there's nothing more to be done about them. */
const RUN = 1.7

export interface Walker {
  id: number
  n: number
  left: number
  /** How far along the path. Those in the queue start behind the front, so below 0. */
  at: number
  gang: number
  king: boolean
  /** How many archers they've passed. */
  passed: number
  state: 'march' | 'beaten' | 'through'
}

export type Happening =
  | { kind: 'hit' | 'clang'; walker: Walker; post: number; archer: number; before: number; left: number }
  /** Past the last archer, with some left. */
  | { kind: 'missed'; walker: Walker }
  /** At the gate. `bonk` is false for the rest of a gang, who don't do any more harm. */
  | { kind: 'through'; walker: Walker; bonk: boolean }
  | { kind: 'cleared'; wave: number }
  | { kind: 'won' | 'lost' }

export class Siege {
  /** Who's in each place, if anybody. */
  readonly posts: (number | null)[]
  walkers: Walker[] = []
  guards = GUARDS
  wave = 0
  marching = false
  over: 'won' | 'lost' | null = null
  /** The player is moving somebody. */
  slow = false
  /** The gang that the player has called on, so they stop creeping. */
  private called = -1
  /** What was left at the end, for those who got through. */
  private got = new Set<number>()

  constructor(
    readonly level: Level,
    readonly plan: Plan,
    /** Goes up from 1 each time they lose, to make it gentler. */
    private readonly ease = 1,
  ) {
    this.posts = Array.from({ length: level.posts }, () => null)
    this.line()
  }

  get marks(): readonly number[] {
    return TRACK[this.level.posts].marks
  }

  get speed() {
    return this.level.speed / this.ease
  }

  /** How far one gang walks behind another. By then the one in front has passed everybody. */
  get gap() {
    return this.marks.at(-1)! - this.marks[0] + BREATHER * this.speed * this.ease
  }

  /** Everybody there is, on a place or not. */
  get archers() {
    return this.plan.archers
  }

  /** The gang to get ready for. */
  get coming() {
    return this.walkers.find((walker) => walker.state === 'march' && walker.passed === 0)?.gang ?? null
  }

  /** Whether the gang that's coming can be called on: once every place is full, and everybody else is past. */
  get ready() {
    if (this.over || this.slow || this.coming === null || this.posts.includes(null)) return false
    return !this.marching || (this.called !== this.coming && this.clear)
  }

  /** Whether nobody is part of the way past the archers, so they can all be moved. */
  get clear() {
    const last = this.marks.length
    return this.walkers.every(({ state, passed }) => state !== 'march' || passed === 0 || passed === last)
  }

  /** How many there still are to beat, counting the waves to come. */
  get left() {
    const later = this.plan.waves.slice(this.wave + 1).flat(2).length
    return later + this.walkers.filter((walker) => walker.state === 'march').length
  }

  /** The next wave, waiting in a queue for as long as the player likes. */
  private line() {
    const gangs = this.plan.waves[this.wave]
    const before = this.plan.waves.slice(0, this.wave).flat().length
    this.walkers = gangs.flatMap((gang, i) =>
      gang.map((n, j) => ({
        id: (before + i) * 10 + j,
        n,
        left: n,
        at: -i * this.gap - j * CLOSE,
        gang: before + i,
        king: this.wave === this.plan.waves.length - 1 && i === gangs.length - 1,
        passed: 0,
        state: 'march' as const,
      })),
    )
  }

  /** Puts an archer in a place. Whoever was there swaps, or goes back to wait. */
  put(archer: number, post: number) {
    const from = this.posts.indexOf(archer)
    if (from >= 0) this.posts[from] = this.posts[post]
    this.posts[post] = archer
  }

  takeOff(archer: number) {
    const from = this.posts.indexOf(archer)
    if (from >= 0) this.posts[from] = null
  }

  start() {
    if (!this.ready) return false
    this.called = this.coming!
    this.marching = true
    return true
  }

  /** How fast those who are still coming walk. They all slow down together, so gangs never bunch up. */
  private pace(coming: number | null) {
    if (coming === null || coming === this.called) return 1
    const first = this.walkers.find((walker) => walker.gang === coming)!
    return first.at > this.marks[0] - CREEP.from ? CREEP.speed : 1
  }

  update(dt: number): Happening[] {
    if (!this.marching || this.over) return []
    const happened: Happening[] = []
    const { coming } = this
    const creep = this.pace(coming)
    for (const walker of this.walkers) {
      if (walker.state !== 'march') continue
      const done = walker.passed === this.marks.length
      const waits = walker.passed === 0 && walker.gang !== this.called
      walker.at += this.speed * (done ? RUN : waits ? creep : 1) * (this.slow ? SLOW : 1) * dt
      while (walker.passed < this.marks.length && walker.at >= this.marks[walker.passed]) {
        const post = walker.passed++
        // The rest of a gang keeps up with whoever is in front.
        this.called = walker.gang
        const archer = this.posts[post]
        if (archer !== null) {
          const before = walker.left
          walker.left = hit(before, archer)
          const kind = walker.left === before ? 'clang' : 'hit'
          happened.push({ kind, walker, post, archer, before, left: walker.left })
        }
        if (walker.left === 0) {
          walker.state = 'beaten'
          break
        }
        if (walker.passed === this.marks.length) happened.push({ kind: 'missed', walker })
      }
      if (walker.state === 'march' && walker.at >= TRACK[this.level.posts].gate) {
        walker.state = 'through'
        const bonk = !this.got.has(walker.gang)
        this.got.add(walker.gang)
        if (bonk) this.guards--
        happened.push({ kind: 'through', walker, bonk })
        if (this.guards === 0) {
          this.over = 'lost'
          return [...happened, { kind: 'lost' }]
        }
      }
    }
    if (this.walkers.every((walker) => walker.state !== 'march')) {
      this.marching = false
      happened.push({ kind: 'cleared', wave: this.wave })
      if (this.wave === this.plan.waves.length - 1) {
        this.over = 'won'
        happened.push({ kind: 'won' })
      } else {
        this.wave++
        this.line()
      }
    }
    return happened
  }
}
