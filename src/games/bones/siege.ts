import type { TakeAwayStep } from '../../curriculum'
import type { Random } from '../../random'

/**
 * The numbers: who marches, which archers there are, and what happens as one passes the other.
 * No graphics in here, so whole rounds can be played by pretend players. See players.ts.
 */

/** How many skeletons there are in each gang, for each wave. They share one number. */
const CROWD = [1, 2, 3]

/** One arrow. If it's bigger than what's left, it bounces off and does nothing. */
export const hit = (left: number, archer: number) => (archer > left ? left : left - archer)

/** What's left of somebody after passing these archers, in order. */
export const after = (n: number, archers: readonly number[]) => archers.reduce(hit, n)

/** Whether these archers beat a gang. It must come to exactly nothing. */
export const beats = (archers: readonly number[], n: number) => after(n, archers) === 0

/** Whether these archers beat a gang with a gold one's help, which blows up everybody else as well. */
export function booms(archers: readonly number[], n: number, gold: ReadonlySet<number>) {
  let left = n
  let helped = false
  for (const archer of archers) {
    const now = hit(left, archer)
    // Bouncing off is no help.
    if (now !== left && gold.has(archer)) helped = true
    left = now
    if (left === 0) return helped
  }
  return false
}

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

export interface Round {
  /** The archers for this whole round, smallest first. No two are the same. */
  archers: number[]
  /**
   * The number on each gang in each wave, in the order they march. The king is at the very end.
   * They're the same whoever goes gold, so that a gold archer is a gift and never a demand:
   * every round can be won without using one.
   */
  waves: number[][]
}

const pick = <T>(random: Random, list: readonly T[]) => list[Math.floor(random() * list.length)]

/** The most ways of filling the places that can beat a gang, or it's too easy to do by luck. */
const LUCKY = 1 / 3
/** A gang that can be beaten in two ways has to be a bit luckier. */
const LUCKIER = 1 / 2

/** Whether a gang can be beaten both with and without each archer, so whoever is gold there's a plain way and a boom. */
export function twoWays(n: number, archers: readonly number[], posts: number) {
  const ways = lineUps(archers, posts).filter((way) => beats(way, n))
  return archers.every((archer) => {
    const helped = ways.filter((way) => booms(way, n, new Set([archer]))).length
    return helped > 0 && helped < ways.length
  })
}

/**
 * A round of numbers. Every gang can be beaten, but never by whoever beat the gang before,
 * so there's always something to work out, and leaving the archers alone always goes wrong.
 */
export function makePlan(level: TakeAwayStep, random: Random): Round {
  // Anybody bigger than this would be no use to anyone.
  const strongest = Math.min(level.to - 1, 10)
  for (;;) {
    const all = new Set<number>()
    while (all.size < level.archers) all.add(1 + Math.floor(random() * strongest))
    const archers = [...all].toSorted((a, b) => a - b)
    const waves = makeWaves(level, random, archers)
    if (waves) return { archers, waves }
  }
}

/** The very first round, which starts the same way for everybody. The second gang only needs one archer moved. */
export function firstPlan(level: TakeAwayStep, random: Random): Round {
  const archers = [1, 3, 5, 7]
  for (;;) {
    const waves = makeWaves(level, random, archers, [4, 6])
    if (waves) return { archers, waves }
  }
}

/** What some archers can do on a level. */
interface Chances {
  ways: number[][]
  /** The line-ups that beat each number. */
  winners: (n: number) => number[][]
  /** Numbers for gangs. `double` can be made with or without anybody, and `single` can't. */
  numbers: number[]
  double: number[]
  single: number[]
}
/** There are only a few hundred sets of archers, and they come up again and again, so each is only worked out once. */
const worked = new Map<string, Chances | null>()

/** Null if they can't make enough numbers. */
function workOut({ posts, from, to }: TakeAwayStep, archers: number[]): Chances | null {
  const ways = lineUps(archers, posts)
  const known = new Map<number, number[][]>()
  const winners = (n: number) => {
    const wins = known.get(n) ?? ways.filter((way) => beats(way, n))
    known.set(n, wins)
    return wins
  }
  const luck = (n: number) => winners(n).length / ways.length
  const all = Array.from({ length: to - from + 1 }, (_, i) => from + i)
    // Nobody that one archer can beat alone, or matching numbers up would be enough.
    .filter((n) => !archers.includes(n) && luck(n) > 0)
  const numbers = all.filter((n) => luck(n) <= LUCKY)
  if (numbers.length < 4) return null
  const double = all.filter((n) => luck(n) <= LUCKIER && twoWays(n, archers, posts))
  const single = numbers.filter((n) => !double.includes(n))
  return double.length ? { ways, winners, numbers, double, single } : null
}

/** Null if it doesn't work out. */
function makeWaves(level: TakeAwayStep, random: Random, archers: number[], first?: number[]): number[][] | null {
  const key = [level.posts, level.from, level.to, archers].join(' ')
  if (!worked.has(key)) worked.set(key, workOut(level, archers))
  const chances = worked.get(key)
  if (!chances) return null
  const { ways, winners, numbers, double, single } = chances

  const waves: number[][] = first ? [first] : []
  for (let wave = waves.length; wave < level.waves.length; wave++) {
    const gangs: number[] = []
    const king = wave === level.waves.length - 1
    const last = waves.at(-1) ?? []
    for (let i = 0; i < level.waves[wave] + (king ? 1 : 0); i++) {
      const boss = i === level.waves[wave]
      // A boom could have cleared the path after any of these, so none of them can leave the right archers behind.
      const before = i === 0 ? last : boss ? gangs : gangs.slice(-1)
      const done = new Set(before.flatMap(winners))
      // The first gang after somebody goes gold always has a boom to find, and a plain way too.
      const choices = (wave === 0 ? single : wave === 1 && i === 0 ? double : numbers)
        .filter((n) => !boss || n >= numbers.at(-3)!)
        .filter((n) => !winners(n).some((way) => done.has(way)))
      if (!choices.length) return null
      const fresh = choices.filter((n) => !gangs.includes(n))
      gangs.push(pick(random, fresh.length ? fresh : choices))
    }
    waves.push(gangs)
  }
  // Whichever two are gold by the end, there's a boom to find then as well.
  const pairs = lineUps(archers, 2).map((pair) => new Set(pair))
  const end = waves.at(-1)!.slice(0, -1)
  return pairs.every((gold) => end.some((n) => ways.some((way) => booms(way, n, gold)))) ? waves : null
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
/** How far one gang walks behind another. They're all in sight, a long way from the archers. */
export const GAP = 5
/** The king only turns up once everybody else has gone, from behind here, and faster than the others walk. */
const KING_FROM = -15
const STRIDE = 1.7
/** Where the next gang stops until the one in front is dealt with: round the corner from the archers, a long way back. */
const WAIT_AT = -2.4
/**
 * How much of its speed a gang keeps after that. It stands still until somebody has moved, because the game is working
 * it out and not being quick (UX-201). Then it hardly moves until there's a guess to go on. It walks if the guess is
 * wrong, with time to think again.
 * It charges as soon as the archers are right, or once it's called, so nobody has to wait around.
 */
const PACE = { waiting: 0.1, guessed: 0.3, right: 1.5 }
/** Seconds until a gang sets off by itself, once the right archers are waiting for it. Just long enough for them to land. */
export const SETTLE = 0.4
/**
 * Seconds that archers have to be left alone before the gang walks up to them. It's also how long the right ones wait after one
 * wrong guess. After two, the gang walks up to whoever is there and nothing says whether they're right, or trying
 * everybody in turn would win (UX-209). See `guesser` in players.ts. The player can always call the gang instead.
 */
export const TELL = 2.5
/**
 * The same, when nobody has moved at all. Archers who let the last gang past are sometimes right for the next one, and
 * a player who has noticed can't call it, so it comes by itself.
 */
export const LEFT = 8
/** How much of their speed they keep while the player is moving an archer. */
export const SLOW = 0.2
/** How much faster they go once there's nothing more to be done about them. */
const RUN = 1.7

/** A gang, who walk in a bunch and share a number. The king is a gang of one. */
export interface Walker {
  n: number
  left: number
  /** How many skeletons there are in the gang. */
  size: number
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
  /** A gold archer helped to beat a gang, so all the others go too. */
  | { kind: 'boom'; walker: Walker; others: Walker[] }
  /** At the gate, where they bonk a knight. */
  | { kind: 'through'; walker: Walker }
  /** The right archers are waiting for it, or the player has been slow and sure, so it sets off by itself. */
  | { kind: 'run'; gang: number }
  | { kind: 'cleared'; wave: number }
  | { kind: 'won' | 'lost' }

export class Siege {
  /** Who's in each place, if anybody. */
  readonly posts: (number | null)[]
  readonly archers: readonly number[]
  /** Who has gone gold. */
  readonly gold = new Set<number>()
  walkers: Walker[] = []
  guards = GUARDS
  wave = 0
  marching = false
  over: 'won' | 'lost' | null = null
  /** The player is moving somebody. */
  slow = false
  /** Nobody creeps up on a player who's still being shown what to do. */
  patient = false
  /** The gang that's coming can't be seen yet, so it doesn't set off by itself. */
  hidden = false
  /** Between waves, waiting for the player to choose who to make stronger. */
  choosing = false
  /** The gang that the player has called on, so they stop creeping. */
  private called = -1
  /** Seconds since an archer moved, while there's a gang to get ready for. */
  private still = 0
  /** How many wrong line-ups have filled every place, for the gang that's coming. */
  private tried: number
  /** The places that have been changed since the last wrong guess. */
  private readonly changed = new Set<number>()
  /** After one wrong guess, they left another one half made, for long enough to see that it's wrong as it is. */
  private paused = false
  /** The archers as they are now are a wrong guess. */
  private guessed = false
  /** Whether anybody has moved for the gang that's coming. Whoever was left standing there isn't a guess. */
  private moved = false
  /** Whether anybody was put up for the gang that's coming before it could be seen. It isn't a guess, but it might be right. */
  private early = false

  constructor(
    readonly level: TakeAwayStep,
    private readonly plan: Round,
    /** Goes up from 1 each time they lose, to make it gentler. */
    private readonly ease = 1,
  ) {
    this.archers = plan.archers
    this.posts = Array.from({ length: level.posts }, () => null)
    // Every place starts empty, so the first full line-up is a whole guess.
    this.tried = level.posts - 1
    this.walkers = this.gangs(0)
  }

  get marks(): readonly number[] {
    return TRACK[this.level.posts].marks
  }

  get speed() {
    return this.level.speed / this.ease
  }

  /** The gang to get ready for. */
  get coming() {
    return this.walkers.find((walker) => walker.state === 'march' && walker.passed === 0)?.gang ?? null
  }

  /** Whether there's a gang to get ready for that hasn't set off yet. */
  get waiting() {
    return this.coming !== null && this.called !== this.coming
  }

  /** The number on the gang to get ready for. */
  get number() {
    return this.walkers.find((walker) => walker.gang === this.coming)?.n ?? null
  }

  /** Who could go gold, while the player is choosing. */
  get offers() {
    return this.choosing ? this.archers.filter((n) => !this.gold.has(n)) : []
  }

  /** Whether the player has somebody in every place. */
  get full() {
    return !this.posts.includes(null)
  }

  /** Whether the gang that's coming can be called on: once every place is full, and everybody else is past. */
  get ready() {
    if (this.over || this.choosing || this.coming === null || !this.full) return false
    return !this.marching || (this.waiting && this.clear)
  }

  /** Whether nobody is part of the way past the archers, so they can all be moved. */
  get clear() {
    const last = this.marks.length
    return this.walkers.every(({ state, passed }) => state !== 'march' || passed === 0 || passed === last)
  }

  /** How many skeletons there still are to beat, counting the waves to come. */
  get left() {
    const here = this.walkers.filter((walker) => walker.state === 'march')
    const next = this.choosing ? this.wave : this.wave + 1
    const later = this.plan.waves.flatMap((_, wave) => (wave >= next ? this.gangs(wave) : []))
    return [...here, ...later].reduce((sum, { size }) => sum + size, 0)
  }

  /** A wave, waiting in a queue for as long as the player likes. */
  private gangs(wave: number): Walker[] {
    const before = this.plan.waves.slice(0, wave).flat().length
    const last = wave === this.plan.waves.length - 1
    return this.plan.waves[wave].map((n, i, all) => {
      const king = last && i === all.length - 1
      return {
        n,
        left: n,
        king,
        size: king ? 1 : CROWD[wave],
        // The king is nowhere to be seen yet.
        at: king ? -Infinity : WAIT_AT - i * GAP,
        gang: before + i,
        passed: 0,
        state: 'march' as const,
      }
    })
  }

  /** Turns somebody gold. Then the next wave turns up. */
  strengthen(archer: number) {
    if (!this.offers.includes(archer)) return false
    this.gold.add(archer)
    this.choosing = false
    this.forget()
    this.walkers = this.gangs(this.wave)
    return true
  }

  /** Puts an archer in a place. Whoever was there swaps, or goes back to wait. */
  put(archer: number, post: number) {
    // Picked up and put straight back, which changes nothing (UX-204).
    if (this.posts[post] === archer) return
    const from = this.posts.indexOf(archer)
    if (from >= 0) this.posts[from] = this.posts[post]
    this.posts[post] = archer
    this.shuffled(post, Math.max(from, post))
  }

  takeOff(archer: number) {
    const from = this.posts.indexOf(archer)
    if (from < 0) return
    this.posts[from] = null
    this.shuffled(from, from)
  }

  /** The player has changed this place, and nobody further along than `last` has moved. */
  private shuffled(post: number, last: number) {
    // It was for a gang who still have to pass there, or it was before anybody could see who's next.
    const passing = this.walkers.some(({ state, passed }) => state === 'march' && passed > 0 && passed <= last)
    if (!this.waiting || passing) return
    if (this.hidden) {
      this.early = true
      return
    }
    this.still = 0
    this.moved = true
    this.guessed = false
    // It wasn't half made after all, because they've changed the same place again. That makes two wrong guesses.
    if (this.paused && !this.sure && this.changed.has(post)) {
      this.tried = 2 * this.posts.length
      this.paused = false
    }
    this.changed.add(post)
    const { wrong } = this
    if (this.full && !this.right) this.tried++
    if (this.wrong > wrong && !this.paused) this.changed.clear()
  }

  /**
   * How many wrong guesses that makes. Archers move one at a time, so there are wrong line-ups on the way to the one the
   * player means, and it takes as many as there are places to make a guess.
   */
  private get wrong() {
    return Math.floor(this.tried / this.posts.length)
  }

  /**
   * They've finished a guess that they left half made. The gang comes for it whether it's right or wrong. Taking a long
   * time over it would otherwise be a way to try more archers, or would stop the right ones from ever being enough.
   */
  private get sure() {
    return this.paused && !this.patient && this.changed.size === this.posts.length
  }

  /** Nobody has moved or guessed for the gang that's coming yet. */
  private forget() {
    this.still = this.tried = 0
    this.changed.clear()
    this.moved = this.early = this.guessed = this.paused = false
  }

  /**
   * Whether the player can call the next gang. Somebody has to move first, because whoever beat the last gang never
   * beats the next.
   */
  get callable() {
    return this.ready && (this.early || !this.untouched)
  }

  /** The player calls the next gang, without waiting for it to set off by itself. */
  start() {
    if (!this.callable) return false
    this.march()
    return true
  }

  private march() {
    this.marching = true
    this.send(this.coming!)
  }

  /** Whether the archers would beat the gang that's coming. */
  private get right() {
    return (
      this.full &&
      beats(
        this.posts.map((n) => n!),
        this.number!,
      )
    )
  }

  /** Off this gang goes. */
  private send(gang: number) {
    this.called = gang
    this.forget()
  }

  /** Whether nobody has moved since the last gang went. The next one stands still until they do. */
  get untouched() {
    return (this.marching || this.wave > 0) && !this.over && this.waiting && this.clear && !this.moved
  }

  /** The gangs who haven't been called yet, with the next one first. */
  private get queue() {
    return this.walkers.filter(({ state, passed, gang }) => state === 'march' && passed === 0 && gang !== this.called)
  }

  /** How much of its speed a gang in the queue keeps. Only the first one creeps, so the others stay a long way off. */
  private pace(walker: Walker, place: number) {
    if (walker.at < WAIT_AT - place * GAP) return walker.king ? STRIDE : 1
    if (place > 0 || walker.gang !== this.coming || !this.clear || this.patient || !this.moved) return 0
    return this.guessed ? PACE.guessed : PACE.waiting
  }

  /** How much of its speed the gang that's been called keeps. */
  private rush() {
    const first = this.walkers.find((walker) => walker.gang === this.called)
    return first?.passed === 0 ? PACE.right : 1
  }

  /** How long the right archers have to be left alone for. */
  get wait() {
    if (!this.moved) return this.early ? SETTLE : LEFT
    if (this.patient || this.wrong === 0) return SETTLE
    // There's no more to find out from the ones they stopped at, only from changing another.
    if (this.paused) return this.guessed ? Infinity : TELL
    return this.wrong === 1 ? TELL : Infinity
  }

  /** The gang that's coming sets off by itself as soon as the right archers are waiting for it. */
  private runIn(dt: number): Happening[] {
    if (!this.ready || this.slow || this.hidden || this.guessed) {
      this.still = 0
      return []
    }
    this.still += dt
    const { coming, moved } = this
    if ((this.right || this.sure) && this.still >= this.wait) {
      this.march()
      return [{ kind: 'run', gang: coming! }]
    }
    // Whoever was left standing there isn't a guess.
    if (moved && this.still >= TELL) {
      this.guessed = true
      if (!this.right && this.wrong === 1 && this.changed.size > 0) {
        if (this.changed.size < this.posts.length) this.paused = true
        else this.tried = 2 * this.posts.length
      }
    }
    return []
  }

  /** Everybody else on the path goes too, even whoever has already got past. The king isn't there yet. */
  private explode(walker: Walker): Happening {
    const others = this.walkers.filter((each) => each.state === 'march' && !each.king)
    for (const each of others) each.state = 'beaten'
    return { kind: 'boom', walker, others }
  }

  update(dt: number): Happening[] {
    if (this.over) return []
    const happened = this.runIn(dt)
    // A new wave stands still until somebody moves, and the first one until every place is full.
    if (this.moved && this.full && this.coming !== null) this.marching = true
    if (!this.marching) return happened
    const { queue } = this
    const rush = this.rush()
    for (const walker of this.walkers) {
      if (walker.state !== 'march') continue
      const done = walker.passed === this.marks.length
      const place = queue.indexOf(walker)
      walker.at +=
        this.speed * (place >= 0 ? this.pace(walker, place) : rush * (done ? RUN : 1)) * (this.slow ? SLOW : 1) * dt
      while (walker.passed < this.marks.length && walker.at >= this.marks[walker.passed]) {
        const post = walker.passed++
        // It got here by itself, after a wrong guess.
        if (this.called !== walker.gang) this.send(walker.gang)
        const archer = this.posts[post]
        if (archer !== null) {
          const before = walker.left
          walker.left = hit(before, archer)
          const kind = walker.left === before ? 'clang' : 'hit'
          happened.push({ kind, walker, post, archer, before, left: walker.left })
        }
        if (walker.left === 0) {
          walker.state = 'beaten'
          const archers = this.posts.map((n) => n ?? Infinity)
          if (booms(archers, walker.n, this.gold)) happened.push(this.explode(walker))
          break
        }
        if (walker.passed === this.marks.length) happened.push({ kind: 'missed', walker })
      }
      if (walker.state === 'march' && walker.at >= TRACK[this.level.posts].gate) {
        walker.state = 'through'
        this.guards--
        happened.push({ kind: 'through', walker })
        if (this.guards === 0) {
          this.over = 'lost'
          return [...happened, { kind: 'lost' }]
        }
      }
    }
    const here = this.walkers.filter((walker) => walker.state === 'march')
    // Here comes the king.
    if (here.length === 1 && here[0].king) here[0].at = Math.max(here[0].at, KING_FROM)
    if (!here.length) {
      this.marching = false
      happened.push({ kind: 'cleared', wave: this.wave })
      if (this.wave === this.plan.waves.length - 1) {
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

/**
 * The line-ups that arrows should show how to make, for somebody who's learning. There are none once it's up to them.
 * That's everything that beats the first wave, and then how to make a boom in the second, until they've made one.
 * The last wave and the king are never shown, so there's always something to work out (UX-209).
 */
export function toShow({ wave, number, archers, posts, gold }: Siege, player: { teaching: boolean; blasted: boolean }) {
  if (number === null || !player.teaching) return []
  const ways = (works: (way: number[]) => boolean) => lineUps(archers, posts.length).filter(works)
  if (wave === 0) return ways((way) => beats(way, number))
  if (wave === 1 && !player.blasted) return ways((way) => booms(way, number, gold))
  return []
}
