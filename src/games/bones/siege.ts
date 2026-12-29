import type { Random } from '../../random'

/**
 * The numbers: who marches, which archers there are, and what happens as one passes the other.
 * No graphics in here, so whole rounds can be played by pretend players. See players.ts.
 */

/**
 * `one` is a crowd who all have the same number. `both` is two different numbers, so either will do for a boom.
 * A `horde` is led by somebody who can be beaten, with a giant and others who never could be. Only a boom gets rid of them.
 * The `king` comes last, on his own.
 */
export type Gang = 'one' | 'both' | 'horde' | 'king'

export interface Level {
  /** How many places there are for archers. Nobody is hit more times than this. */
  posts: 2 | 3
  /** How many archers there are to choose from. */
  archers: number
  /** The smallest and biggest numbers on a skeleton that has to be beaten. */
  from: number
  to: number
  /** The gangs in each wave. An archer gets stronger after every wave but the last. */
  waves: Gang[][]
  /** How far they walk in a second. */
  speed: number
}

/** Two numbers at a time all the way to 20, which is Year 1's work in England. Three come last. */
export const LEVELS: Level[] = [
  {
    posts: 2,
    archers: 3,
    from: 3,
    to: 10,
    waves: [
      ['one', 'one'],
      ['horde', 'one'],
      ['horde', 'horde', 'king'],
    ],
    speed: 1.8,
  },
  {
    posts: 2,
    archers: 4,
    from: 4,
    to: 10,
    waves: [
      ['one', 'one'],
      ['horde', 'one', 'horde'],
      ['horde', 'one', 'king'],
    ],
    speed: 1.9,
  },
  {
    posts: 2,
    archers: 4,
    from: 3,
    to: 10,
    waves: [
      ['one', 'one'],
      ['horde', 'both', 'horde'],
      ['horde', 'one', 'king'],
    ],
    speed: 1.9,
  },
  {
    posts: 2,
    archers: 4,
    from: 8,
    to: 20,
    waves: [
      ['one', 'one'],
      ['horde', 'both', 'horde'],
      ['horde', 'one', 'king'],
    ],
    speed: 1.9,
  },
  {
    posts: 3,
    archers: 4,
    from: 5,
    to: 20,
    waves: [
      ['one', 'one'],
      ['horde', 'both', 'horde'],
      ['horde', 'one', 'king'],
    ],
    speed: 2.1,
  },
]
/** How many skeletons there are in each kind of gang, for each wave. */
const SIZES: Record<Gang, number[]> = { one: [1, 2, 3], both: [2, 2, 2], horde: [3, 3, 4], king: [1, 1, 1] }
/** Far too big for anybody to beat with a sum, for each wave. */
const GIANTS = [[30], [30, 40, 50], [100]]
export const levelAt = (level: number) => LEVELS[Math.min(level, LEVELS.length - 1)]

/** One arrow. If it's bigger than what's left, it bounces off and does nothing. */
export const hit = (left: number, archer: number) => (archer > left ? left : left - archer)

/** What's left of somebody after passing these archers, in order. */
export const after = (n: number, archers: readonly number[]) => archers.reduce(hit, n)

/** How many times each archer has been made stronger. 1 is boom arrows, and 2 is mega ones. */
export type Power = ReadonlyMap<number, number>
const NOBODY: Power = new Map()

/** How big a boom there is when these archers beat somebody: 0 for none, 1 for their gang, 2 for the next one as well. */
export function boom(n: number, archers: readonly number[], power: Power) {
  let left = n
  let size = 0
  for (const archer of archers) {
    const now = hit(left, archer)
    if (now !== left) size = Math.max(size, power.get(archer) ?? 0)
    left = now
    if (left === 0) return size
  }
  return 0
}

/** Whether these archers beat a whole gang: everybody in it, or anybody at all if that makes a boom. */
export const beats = (archers: readonly number[], gang: readonly number[], power = NOBODY) =>
  gang.every((n) => after(n, archers) === 0) || gang.some((n) => boom(n, archers, power) > 0)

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
  /** The gangs in this wave, in the order they march. */
  gangs: number[][]
  /** What comes after it, for each archer who could be made stronger. Empty after the last wave. */
  next: Map<number, Plan>
}
export interface Round extends Plan {
  /** The archers for this whole round, smallest first. No two are the same. */
  archers: number[]
}

const whole = (random: Random, from: number, to: number) => from + Math.floor(random() * (to - from + 1))
const pick = <T>(random: Random, list: readonly T[]) => list[Math.floor(random() * list.length)]

/** The most ways of filling the places that can beat a gang, or it's too easy to do by luck. */
const LUCKY = 1 / 3
export const stronger = (power: Power, archer: number): Power =>
  new Map(power).set(archer, (power.get(archer) ?? 0) + 1)

/**
 * A round of numbers. Every gang can be beaten, but never by whoever beat the gang before,
 * so there's always something to work out, and leaving the archers alone always goes wrong.
 */
export function makePlan(level: Level, random: Random): Round {
  // Anybody bigger than this would be no use to anyone.
  const strongest = Math.min(level.to - 1, 10)
  for (;;) {
    const all = new Set<number>()
    while (all.size < level.archers) all.add(whole(random, 1, strongest))
    const archers = [...all].toSorted((a, b) => a - b)
    if (!everybodyMatters(level, archers)) continue
    const plan = planWave(level, random, archers, { wave: 0, power: NOBODY, last: [] })
    if (plan) return { archers, ...plan }
  }
}

/** Whether each archer helps to beat at least two numbers, so that anybody is worth making stronger. Saves a lot of trying. */
const everybodyMatters = ({ posts, from, to }: Level, archers: number[]) =>
  archers.every((archer) => {
    const sums = lineUps(archers, posts)
      .filter((way) => way.includes(archer))
      .map((way) => way.reduce((sum, n) => sum + n, 0))
    return new Set(sums.filter((n) => n >= from && n <= to && !archers.includes(n))).size >= 2
  })

/** The very first round, which starts the same way for everybody. The second gang only needs one archer moved. */
export function firstPlan(level: Level, random: Random): Round {
  const archers = [1, 3, 5]
  const gangs = [[8], [6]]
  for (;;) {
    const next = planNext(level, random, archers, { wave: 0, power: NOBODY, last: gangs[1] })
    if (next) return { archers, gangs, next }
  }
}

interface Sofar {
  wave: number
  power: Power
  /** The last gang of the wave before. */
  last: number[]
}

/** One wave, and everything that could come after it. Null if it doesn't work out. */
function planWave(level: Level, random: Random, archers: number[], { wave, power, last }: Sofar): Plan | null {
  const { posts, from, to, waves } = level
  const ways = lineUps(archers, posts)
  const numbers = Array.from({ length: to - from + 1 }, (_, i) => from + i)
  const beatable = numbers.filter((n) => ways.some((way) => after(n, way) === 0))
  /** Somebody no archer can beat alone, so that matching numbers up is never enough. */
  const tough = beatable.filter((n) => !archers.includes(n))
  if (tough.length < 2) return null
  const hopeless = numbers.filter((n) => !beatable.includes(n))
  const winners = (gang: number[]) => ways.filter((way) => beats(way, gang, power))

  const gangs: number[][] = []
  let done = last.length ? winners(last) : []
  /** A mega boom could skip a gang, so then it can't be whoever beat the one before that either. */
  const mega = [...power.values()].some((size) => size > 1)
  let earlier: number[][] = []
  for (const kind of waves[wave]) {
    const seen = [...last, ...gangs.slice(-2).flat()]
    const [giants, size] = [GIANTS[wave], SIZES[kind][wave]]
    const followers = () => [
      pick(random, giants),
      ...Array.from({ length: size - 2 }, () => pick(random, hopeless.length ? hopeless : giants)),
    ]
    const choices = tough
      // One of the biggest, if there are enough to choose from.
      .filter((n) => kind !== 'king' || tough.length < 4 || n >= tough.at(-2)!)
      .flatMap((n) => {
        if (kind === 'both') return beatable.filter((m) => m !== n).map((m) => [n, m])
        return kind === 'horde' ? [[n, ...followers()]] : [[n]]
      })
      .map((gang) => ({ gang, wins: winners(gang) }))
      .filter(({ wins }) => wins.length > 0 && wins.length <= ways.length * LUCKY)
      .filter(({ wins }) => !wins.some((way) => done.includes(way) || earlier.includes(way)))
    if (!choices.length) return null
    const fresh = choices.filter(({ gang }) => !gang.some((n) => n <= to && seen.includes(n)))
    const { gang, wins } = pick(random, fresh.length ? fresh : choices)
    gangs.push(kind === 'both' && random() < 0.5 ? gang.toReversed() : gang)
    if (mega && gangs.length > 1) earlier = done
    done = wins
  }
  if (wave === waves.length - 1) return { gangs, next: new Map() }
  const next = planNext(level, random, archers, { wave, power, last: gangs.at(-1)! })
  return next && { gangs, next }
}

/** Tries making each archer stronger. It must work for anybody, because nobody wants to hear that their favourite can't. */
function planNext(level: Level, random: Random, archers: number[], sofar: Sofar): Map<number, Plan> | null {
  const next = new Map<number, Plan>()
  for (const chosen of archers) {
    const then = { ...sofar, wave: sofar.wave + 1, power: stronger(sofar.power, chosen) }
    let plan: Plan | null = null
    for (let tries = 0; tries < 6 && !plan; tries++) plan = planWave(level, random, archers, then)
    if (!plan) return null
    next.set(chosen, plan)
  }
  return next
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
/** Seconds between the back of one gang and the front of the next. */
const BREATHER = 1.5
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
  /** A gold archer helped to beat somebody, so these go too. `mega` is when it reaches the next gang. */
  | { kind: 'boom'; walker: Walker; others: Walker[]; mega: boolean }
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
  readonly archers: readonly number[]
  /** How strong each archer is. */
  power: Power = NOBODY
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
    plan: Round,
    /** Goes up from 1 each time they lose, to make it gentler. */
    private readonly ease = 1,
  ) {
    this.plan = plan
    this.archers = plan.archers
    this.posts = Array.from({ length: level.posts }, () => null)
    this.line()
  }

  get marks(): readonly number[] {
    return TRACK[this.level.posts].marks
  }

  get speed() {
    return this.level.speed / this.ease
  }

  /** How far one gang walks behind another. They all wait at the far end, so they're in sight before they're needed. */
  get gap() {
    return Math.max(...this.sizes(this.wave)) * CLOSE + BREATHER * this.speed * this.ease
  }

  /** The gang to get ready for. */
  get coming() {
    return this.walkers.find((walker) => walker.state === 'march' && walker.passed === 0)?.gang ?? null
  }

  /** Who could be made stronger, while the player is choosing. */
  get offers() {
    return this.choosing ? [...this.plan.next.keys()] : []
  }

  /** How many are in each gang of a wave. */
  private sizes(wave: number) {
    return this.level.waves[wave].map((kind) => SIZES[kind][wave])
  }

  /** What kind of gang the player has to get ready for. */
  get kind(): Gang | null {
    const { coming } = this
    return coming === null ? null : this.level.waves.flat()[coming]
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
          king: this.level.waves[this.wave][i] === 'king',
          passed: 0,
          state: 'march' as const,
        }
      }),
    )
  }

  /** Gives somebody boom arrows, or mega ones if they have those already. Then the next wave turns up. */
  strengthen(archer: number) {
    const next = this.choosing && this.plan.next.get(archer)
    if (!next) return false
    this.power = stronger(this.power, archer)
    this.plan = next
    this.choosing = false
    this.line()
    return true
  }

  /** Whether these archers would beat a gang, with whatever arrows they have. */
  wins(archers: readonly number[], gang: readonly number[]) {
    return beats(archers, gang, this.power)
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
    const right = this.wins(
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

  /** Whether somebody further back is about to blow up the whole gang, so it doesn't matter who gets past. */
  private saved({ gang }: Walker) {
    const now = this.posts.map((n) => n ?? Infinity)
    return this.walkers.some(
      (each) =>
        each.gang === gang &&
        each.state === 'march' &&
        each.passed < this.marks.length &&
        boom(each.n, now, this.power) > 0,
    )
  }

  /** Everybody else in the gang goes too. A mega one also reaches the gang behind, but never the king. */
  private explode(walker: Walker, mega: boolean): Happening {
    const others = this.walkers.filter(
      (each) =>
        each.state === 'march' && (each.gang === walker.gang || (mega && each.gang === walker.gang + 1 && !each.king)),
    )
    for (const each of others) each.state = 'beaten'
    return { kind: 'boom', walker, others, mega: others.some((each) => each.gang !== walker.gang) }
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
          const size = boom(
            walker.n,
            this.posts.map((n) => n ?? Infinity),
            this.power,
          )
          if (size) happened.push(this.explode(walker, size > 1))
          break
        }
        if (walker.passed === this.marks.length && !this.saved(walker)) happened.push({ kind: 'missed', walker })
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
