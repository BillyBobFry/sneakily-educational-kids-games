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
  /** The biggest in the first wave. They only get bigger than this because an archer got stronger. */
  first: number
  /** How many different numbers are in each gang, for each wave. The very last one is the king. */
  waves: number[][]
  /** How many skeletons there are of each, when a gang has only one number. They come in crowds as archers get stronger. */
  crowds: number[]
  /** How far they walk in a second. */
  speed: number
}

/** Two numbers at a time all the way to 20, which is Year 1's work in England. Three come last. */
export const LEVELS: Level[] = [
  {
    posts: 2,
    archers: 3,
    from: 3,
    to: 14,
    first: 10,
    waves: [
      [1, 1],
      [1, 1],
      [1, 1, 1],
    ],
    crowds: [1, 2, 3],
    speed: 1.8,
  },
  {
    posts: 2,
    archers: 4,
    from: 4,
    to: 16,
    first: 10,
    waves: [
      [1, 1],
      [1, 1, 1],
      [1, 1, 1],
    ],
    crowds: [1, 2, 3],
    speed: 1.9,
  },
  {
    posts: 2,
    archers: 4,
    from: 3,
    to: 18,
    first: 10,
    waves: [
      [1, 2],
      [2, 1, 2],
      [2, 2, 1],
    ],
    crowds: [1, 2, 3],
    speed: 1.9,
  },
  {
    posts: 2,
    archers: 4,
    from: 8,
    to: 20,
    first: 15,
    waves: [
      [1, 1],
      [2, 1, 2],
      [2, 2, 1],
    ],
    crowds: [1, 2, 3],
    speed: 1.9,
  },
  {
    posts: 3,
    archers: 4,
    from: 5,
    to: 20,
    first: 20,
    waves: [
      [1, 1],
      [2, 1, 2],
      [2, 2, 1],
    ],
    crowds: [1, 2, 3],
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
  /** The archers for this wave, smallest first. No two are the same. */
  archers: number[]
  /** The gangs in this wave, in the order they march. */
  gangs: number[][]
  /**
   * What comes after it, for each archer that could be made twice as strong. Nobody can choose badly,
   * because the next skeletons are made for whoever was chosen. Empty after the last wave.
   */
  next: Map<number, Plan>
}

const whole = (random: Random, from: number, to: number) => from + Math.floor(random() * (to - from + 1))
const pick = <T>(random: Random, list: readonly T[]) => list[Math.floor(random() * list.length)]

/** The most ways of filling the places that can beat a gang, or it's too easy to do by luck. */
const LUCKY = 1 / 3
/** How much stronger an archer gets. */
export const TWICE = 2
/** Swaps one archer for the same one, only stronger. */
const stronger = (archers: readonly number[], chosen: number) => archers.map((n) => (n === chosen ? n * TWICE : n))
const inOrder = (archers: readonly number[]) => archers.toSorted((a, b) => a - b)

/**
 * A round of numbers. Every gang can be beaten, but never by whoever beat the gang before,
 * so there's always something to work out, and leaving the archers alone always goes wrong.
 */
export function makePlan(level: Level, random: Random): Plan {
  // Anybody bigger than this would be no use to anyone.
  const strongest = Math.min(level.first - 1, 10)
  for (;;) {
    const all = new Set<number>()
    while (all.size < level.archers) all.add(whole(random, 1, strongest))
    const archers = inOrder([...all])
    // Saves a lot of trying. Everybody has to be some use, and different from the rest, once they're stronger.
    if (archers.some((n) => all.has(n * TWICE) || n * TWICE + (n === archers[0] ? archers[1] : archers[0]) > level.to))
      continue
    const plan = planWave(level, random, archers)
    if (plan) return plan
  }
}

/**
 * The very first round, which starts the same way for everybody. The second gang only needs one archer moved,
 * and then anybody at all can get stronger.
 */
export function firstPlan(level: Level, random: Random): Plan {
  const archers = [1, 3, 4]
  const gangs = [[7], [5]]
  for (;;) {
    const next = planNext(level, random, { wave: 0, archers, gangs })
    if (next) return { archers, gangs, next }
  }
}

interface Before {
  wave: number
  archers: number[]
  gangs: number[][]
}

/** One wave, and everything that could come after it. Null if it doesn't work out. */
function planWave(level: Level, random: Random, archers: number[], before?: Before & { chosen: number }): Plan | null {
  const { posts, from, to, first, waves } = level
  const wave = before ? before.wave + 1 : 0
  const ways = lineUps(archers, posts)
  const numbers = Array.from({ length: (before ? to : first) - from + 1 }, (_, i) => from + i)
  const winners = new Map(numbers.map((n) => [n, ways.filter((way) => after(n, way) === 0)]))
  const beatable = numbers.filter((n) => winners.get(n)!.length)
  /** Somebody no archer can beat alone, so that matching numbers up is never enough. */
  const tough = beatable.filter((n) => !archers.includes(n))
  if (tough.length < 2) return null

  const gangs: number[][] = []
  // Whoever beat the last gang is still standing there, one of them stronger.
  const last = before?.gangs.at(-1)
  let done = last
    ? lineUps(before!.archers, posts)
        .filter((way) => beats(way, last))
        .map((way) => String(stronger(way, before!.chosen)))
    : []
  for (const [i, size] of waves[wave].entries()) {
    const king = wave === waves.length - 1 && i === waves[wave].length - 1
    const seen = gangs.slice(-2).flat()
    const choices = tough
      .filter((n) => !king || n >= tough.at(-2)!)
      .flatMap((n) => (size === 1 ? [[n]] : beatable.filter((m) => m !== n).map((m) => [n, m])))
      .map((gang) => ({
        gang,
        wins: winners.get(gang[0])!.filter((way) => gang.every((n) => winners.get(n)!.includes(way))),
      }))
      .filter(({ wins }) => wins.length > 0 && wins.length <= ways.length * LUCKY)
      .filter(({ wins }) => !wins.some((way) => done.includes(String(way))))
      // Whoever has just got stronger is always the one who's needed first.
      .filter(({ wins }) => i > 0 || !before || wins.every((way) => way.includes(before.chosen * TWICE)))
    if (!choices.length) return null
    const fresh = choices.filter(({ gang }) => !gang.some((n) => seen.includes(n)))
    const { gang, wins } = pick(random, fresh.length ? fresh : choices)
    gangs.push(size > 1 && random() < 0.5 ? gang.toReversed() : gang)
    done = wins.map(String)
  }
  if (wave === waves.length - 1) return { archers, gangs, next: new Map() }
  const next = planNext(level, random, { wave, archers, gangs })
  return next && { archers, gangs, next }
}

/**
 * Tries making each archer stronger. The first time, that must be anybody at all, because nobody wants to hear that
 * their favourite can't. After that some are as strong as they can be, but there are always at least two to choose from.
 */
function planNext(level: Level, random: Random, before: Before): Map<number, Plan> | null {
  const next = new Map<number, Plan>()
  for (const chosen of before.archers) {
    const archers = inOrder(stronger(before.archers, chosen))
    if (new Set(archers).size < archers.length) continue
    for (let tries = 0; tries < 6 && !next.has(chosen); tries++) {
      const plan = planWave(level, random, archers, { ...before, chosen })
      if (plan) next.set(chosen, plan)
    }
  }
  return next.size >= (before.wave ? 2 : before.archers.length) ? next : null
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
/** How far along the next gang stops, which is as soon as they've climbed out, until the one in front is dealt with. */
const WAIT_AT = 0.5
/**
 * How much of its speed a gang keeps after that. It hardly moves until there's a guess to go on, because the game is
 * working it out and not being quick (UX-201). It walks if the guess is wrong, with time to think again.
 * It charges if the guess is right, or once it's called, so nobody has to wait around. Nothing else says which it was.
 */
const PACE = { waiting: 0.1, wrong: 0.3, right: 1.5 }
/**
 * Seconds that the archers have to be left alone to count as a guess. The first one gets an answer quickly, and each
 * wrong one doubles the wait for that gang, or trying everybody in turn would win (UX-209). See `guesser` in players.ts.
 */
export const TELL = 2.5
/** How much of their speed they keep while the player is moving an archer. */
export const SLOW = 0.2
/** How much faster they go once there's nothing more to be done about them. */
const RUN = 1.7
/** How much faster everything goes when the player can't wait. */
const FAST = 2.2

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
  /** The right archers are waiting for it, so it stops creeping. */
  | { kind: 'run'; gang: number }
  | { kind: 'cleared'; wave: number }
  | { kind: 'won' | 'lost' }

export class Siege {
  /** Who's in each place, if anybody. */
  readonly posts: (number | null)[]
  /** This wave. It moves on when an archer is made stronger. */
  plan: Plan
  walkers: Walker[] = []
  guards = GUARDS
  wave = 0
  marching = false
  over: 'won' | 'lost' | null = null
  /** The player is moving somebody. */
  slow = false
  /** The player can't wait. */
  fast = false
  /** Nobody creeps up on a player who's still being shown what to do. */
  patient = false
  /** Between waves, waiting for the player to choose who to make stronger. */
  choosing = false
  /** The gang that the player has called on, so they stop creeping. */
  private called = -1
  /** Seconds since an archer moved, while there's a gang to get ready for. */
  private still = 0
  /** How many line-ups have been left alone for long enough, and turned out wrong for this gang. */
  private wrong = 0
  /** The archers as they are now are a wrong guess. */
  private guessed = false
  /** Whether anybody has moved since the last gang was called. Whoever was left standing there isn't a guess. */
  private moved = false
  /** What was left at the end, for those who got through. */
  private got = new Set<number>()

  constructor(
    readonly level: Level,
    plan: Plan,
    /** Goes up from 1 each time they lose, to make it gentler. */
    private readonly ease = 1,
  ) {
    this.plan = plan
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
    const longest = Math.max(...this.sizes(this.wave))
    return this.marks.at(-1)! - this.marks[0] + (longest - 1) * CLOSE + BREATHER * this.speed * this.ease
  }

  /** Everybody there is, on a place or not. */
  get archers() {
    return this.plan.archers
  }

  /** The gang to get ready for. */
  get coming() {
    return this.walkers.find((walker) => walker.state === 'march' && walker.passed === 0)?.gang ?? null
  }

  /** Who could be made stronger, while the player is choosing. */
  get offers() {
    return this.choosing ? [...this.plan.next.keys()] : []
  }

  /** How many are in each gang of a wave. The king comes alone. */
  private sizes(wave: number) {
    const { waves, crowds } = this.level
    return waves[wave].map((size, i) =>
      size > 1 || (wave === waves.length - 1 && i === waves[wave].length - 1) ? size : crowds[wave],
    )
  }

  /** Whether the player has somebody in every place. */
  get full() {
    return !this.posts.includes(null)
  }

  /** Whether the gang that's coming can be called on: once every place is full, and everybody else is past. */
  get ready() {
    if (this.over || this.choosing || this.coming === null || !this.full) return false
    return !this.marching || (this.called !== this.coming && this.clear)
  }

  /** Whether nobody is part of the way past the archers, so they can all be moved. */
  get clear() {
    const last = this.marks.length
    return this.walkers.every(({ state, passed }) => state !== 'march' || passed === 0 || passed === last)
  }

  /** How many there still are to beat, counting the waves to come. */
  get left() {
    const later = this.level.waves.flatMap((_, wave) =>
      wave > this.wave || (wave === this.wave && this.choosing) ? this.sizes(wave) : [],
    )
    const here = this.walkers.filter((walker) => walker.state === 'march').length
    return later.reduce((sum, size) => sum + size, here)
  }

  /** The next wave, waiting in a queue for as long as the player likes. */
  private line() {
    const before = this.level.waves.slice(0, this.wave).flat().length
    const sizes = this.sizes(this.wave)
    this.walkers = this.plan.gangs.flatMap((gang, i) =>
      Array.from({ length: sizes[i] }, (_, j) => {
        const n = gang[j % gang.length]
        return {
          id: (before + i) * 10 + j,
          n,
          left: n,
          at: -i * this.gap - j * CLOSE,
          gang: before + i,
          king: this.wave === this.level.waves.length - 1 && i === sizes.length - 1,
          passed: 0,
          state: 'march' as const,
        }
      }),
    )
  }

  /** Makes somebody twice as strong, wherever they are. Then the next wave turns up. */
  strengthen(archer: number) {
    const next = this.choosing && this.plan.next.get(archer)
    if (!next) return false
    const post = this.posts.indexOf(archer)
    if (post >= 0) this.posts[post] = archer * TWICE
    this.plan = next
    this.choosing = false
    this.line()
    return true
  }

  /** Puts an archer in a place. Whoever was there swaps, or goes back to wait. */
  put(archer: number, post: number) {
    this.still = 0
    this.moved = true
    this.guessed = false
    const from = this.posts.indexOf(archer)
    if (from >= 0) this.posts[from] = this.posts[post]
    this.posts[post] = archer
  }

  takeOff(archer: number) {
    this.still = 0
    this.moved = true
    this.guessed = false
    const from = this.posts.indexOf(archer)
    if (from >= 0) this.posts[from] = null
  }

  start() {
    if (!this.ready) return false
    this.called = this.coming!
    this.marching = true
    this.fast = false
    this.still = this.wrong = 0
    this.moved = this.guessed = false
    return true
  }

  /** How much of their speed those who are still coming keep. They all slow down together, so gangs never bunch up. */
  private pace(coming: number | null) {
    if (coming === null || coming === this.called) return 1
    if (this.walkers.find((walker) => walker.gang === coming)!.at < WAIT_AT) return this.fast ? FAST : 1
    if (!this.clear || this.patient) return 0
    return this.guessed ? PACE.wrong : PACE.waiting
  }

  /** How much of its speed the gang that's been called keeps. */
  private rush() {
    const first = this.walkers.find((walker) => walker.gang === this.called)
    return (this.fast ? FAST : 1) * (first?.passed === 0 ? PACE.right : 1)
  }

  /** How long the right archers have to be left alone for. */
  get wait() {
    return TELL * 2 ** this.wrong
  }

  /** Once the archers have been left alone for a moment, the gang that's coming runs if they'd beat it. */
  private runIn(dt: number): Happening[] {
    if (!this.ready || this.slow || this.patient || !this.moved || this.guessed) {
      this.still = 0
      return []
    }
    const before = this.still
    this.still += dt
    if (before >= this.wait || this.still < this.wait) return []
    const gang = this.walkers.filter((walker) => walker.gang === this.coming).map((walker) => walker.n)
    const { coming } = this
    const right = beats(
      this.posts.map((n) => n!),
      gang,
    )
    if (!right) {
      this.wrong++
      this.guessed = true
      return []
    }
    this.start()
    return [{ kind: 'run', gang: coming! }]
  }

  update(dt: number): Happening[] {
    if (!this.marching || this.over) return []
    const happened = this.runIn(dt)
    const { coming } = this
    const creep = this.pace(coming)
    const rush = this.rush()
    for (const walker of this.walkers) {
      if (walker.state !== 'march') continue
      const done = walker.passed === this.marks.length
      const waits = walker.passed === 0 && walker.gang !== this.called
      walker.at += this.speed * (waits ? creep : rush * (done ? RUN : 1)) * (this.slow ? SLOW : 1) * dt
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
      this.marching = this.fast = false
      happened.push({ kind: 'cleared', wave: this.wave })
      if (this.wave === this.level.waves.length - 1) {
        this.over = 'won'
        happened.push({ kind: 'won' })
      } else {
        this.wave++
        this.walkers = []
        this.choosing = true
      }
    }
    return happened
  }
}
