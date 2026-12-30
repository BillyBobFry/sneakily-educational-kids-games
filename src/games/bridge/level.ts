import type { NumberStep, SkillId } from '../../curriculum'
import type { Random } from '../../random'

/** Level rules and generation. No graphics in here, so it can all be tested. */

/**
 * How a gate looks. skeletons are fought one by one, a boss is a single big skeleton
 * that takes several hits, and a cage holds friends to rescue.
 */
export type Look = 'number' | 'dots' | 'skeletons' | 'boss' | 'cage'
export type Op = { kind: 'add'; n: number; look: Look } | { kind: 'take'; n: number; look: Look } | { kind: 'double' }

export type Lane = Op[]
export type Side = 0 | 1

export interface Row {
  skill: SkillId
  lanes: [Lane, Lane]
  /** skeletons who charge at the crowd just after this row, whichever lane it took. */
  ambush: number
}

export interface Level {
  start: number
  rows: Row[]
  /** How many are needed to knock the castle down. */
  castle: number
  /** The most it is possible to arrive with. */
  best: number
}

export function applyOp(count: number, op: Op): number {
  if (op.kind === 'add') return count + op.n
  if (op.kind === 'take') return count - op.n
  return count * 2
}

export function applyLane(count: number, lane: Lane): number {
  return lane.reduce(applyOp, count)
}

/** Takes one side of a row, then fights off its ambush. */
export function applyRow(count: number, row: Row, side: Side): number {
  return applyLane(count, row.lanes[side]) - row.ambush
}

/** The better lane for this many, or null if they come out the same. */
export function betterSide(count: number, row: Row): Side | null {
  const [a, b] = row.lanes.map((lane) => applyLane(count, lane))
  return a === b ? null : a > b ? 0 : 1
}

const int = (r: Random, min: number, max: number) => min + Math.floor(r() * (max - min + 1))

function shuffled<T>(r: Random, items: T[]): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = int(r, 0, i)
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** Two different numbers from min to max, smaller first. */
function pair(r: Random, min: number, max: number): [number, number] {
  const a = int(r, min, max - 1)
  return [a, int(r, a + 1, max)]
}

const add = (n: number, look: Look = 'number'): Op => ({ kind: 'add', n, look })
const take = (n: number, look: Look = 'number'): Op => ({ kind: 'take', n, look })

/** Makes the two lanes for a skill. `count` is how many a perfect player has here. */
function makeLanes(skill: SkillId, count: number, step: NumberStep, r: Random): [Lane, Lane] {
  const max = step.maxChange
  const gang = (n: number) => take(n, n >= 3 && r() < 0.4 ? 'boss' : 'skeletons')
  switch (skill) {
    case 'compare-pictures': {
      const [a, b] = pair(r, 1, Math.min(max, 6))
      return [[add(a, 'dots')], [add(b, 'dots')]]
    }
    case 'compare-adds': {
      const [a, b] = pair(r, 1, max)
      return [[add(a)], [add(b)]]
    }
    case 'add-or-take': {
      // The bigger number is on the "take away" side, so the sign matters.
      const [a, b] = pair(r, 1, Math.min(max, 6))
      return [[add(a)], [take(b)]]
    }
    case 'compare-takes': {
      const [a, b] = pair(r, 1, Math.min(max, 6))
      return [[take(a)], [take(b)]]
    }
    case 'fight-fewer': {
      const [a, b] = pair(r, 1, step.maxFight)
      return [[gang(a)], [gang(b)]]
    }
    case 'fight-to-rescue': {
      // The fight costs some, but the friends in the cage make up for it.
      const fight = int(r, 1, step.maxFight - 1)
      // Only so many fit in a cage.
      const freed = int(r, fight + 1, Math.min(max, 10))
      const net = freed - fight
      const other = Math.max(1, net + (r() < 0.6 ? -1 : 1) * int(r, 1, 2))
      const rescue: Lane = [gang(fight), add(freed, 'cage')]
      const fight2 = int(r, 1, step.maxFight - 1)
      // Sometimes there is a cage on both sides.
      if (r() < 0.35 && fight2 + other <= Math.min(max, 10)) {
        return [rescue, [gang(fight2), add(fight2 + other, 'cage')]]
      }
      return [rescue, [add(other)]]
    }
    case 'add-in-steps': {
      // The single gate beats either small gate alone, so they must be put together.
      const a = int(r, 1, Math.max(1, Math.floor(max / 2)))
      const b = int(r, 2, Math.max(2, Math.floor(max / 2)))
      const single = r() < 0.6 ? a + b - 1 : a + b + int(r, 1, 2)
      return [[add(a), add(b)], [add(Math.max(1, single))]]
    }
    case 'add-then-take': {
      const up = int(r, 4, max)
      const down = int(r, 1, up - 2)
      const net = up - down
      const other = net + (r() < 0.5 ? -1 : 1) * int(r, 1, 2)
      return [[add(up), take(down)], [add(Math.max(1, other))]]
    }
    case 'add-tens': {
      // A gate of whole tens, and then a few lost, against one number close to what's left.
      const tens = 10 * int(r, 1, Math.floor(max / 10))
      const down = int(r, 1, 5)
      const other = tens - down + (r() < 0.5 ? -1 : 1) * int(r, 1, 2)
      return [[add(tens), take(down)], [add(Math.min(max, other))]]
    }
    case 'double-or-add': {
      // The add gate is close to what doubling gives, on either side of it.
      const other = count + (r() < 0.5 ? -1 : 1) * int(r, 1, 2)
      return [[{ kind: 'double' }], [add(Math.min(max, Math.max(1, other)))]]
    }
  }
}

/** Where every possible route ends up, or null if a route would run out or overflow. */
export function allResults(start: number, rows: Row[], maxTotal = Infinity): number[] | null {
  let counts = [start]
  for (const row of rows) {
    const next: number[] = []
    for (const count of counts) {
      for (const lane of row.lanes) {
        let c = count
        for (const op of lane) {
          c = applyOp(c, op)
          if (c < 1 || c > maxTotal) return null
        }
        c -= row.ambush
        if (c < 1) return null
        next.push(c)
      }
    }
    counts = next
  }
  return counts
}

const biggestNumeral = (lane: Lane) => Math.max(...lane.map((op) => (op.kind === 'double' ? 2 : op.n)))

/** What you get by always picking the biggest number on show without thinking. */
export function biggestNumeralResult(start: number, rows: Row[]): number {
  return rows.reduce((count, row) => {
    const side = biggestNumeral(row.lanes[0]) > biggestNumeral(row.lanes[1]) ? 0 : 1
    return applyRow(count, row, side)
  }, start)
}

/** Where you end up making the best choice every time except at one row. */
export function oneMistakeResults(start: number, rows: Row[]): number[] {
  return rows.map((_, mistake) =>
    rows.reduce((count, row, i) => {
      const best = betterSide(count, row) ?? 0
      return applyRow(count, row, i === mistake ? ((1 - best) as Side) : best)
    }, start),
  )
}

/** At most this share of routes may win, so guessing usually fails. */
export const MAX_LUCKY_ROUTES = 0.4

/** Rows where both lanes make the crowd smaller. */
const LOSING: SkillId[] = ['compare-takes', 'fight-fewer']

/** Mixes the step's skills, with only so many losing rows, so that crowds mostly grow. */
function pickSkills(step: NumberStep, r: Random): SkillId[] {
  const falls = shuffled(
    r,
    step.skills.filter((s) => LOSING.includes(s)),
  )
  const losing = Array.from({ length: falls.length && (step.shrinking ?? 1) }, (_, i) => falls[i % falls.length])
  const growing = step.skills.filter((s) => !LOSING.includes(s))
  const picked = [...losing]
  while (picked.length < step.choices) picked.push(...shuffled(r, growing))
  return shuffled(r, picked.slice(0, step.choices))
}

function tryLevel(step: NumberStep, r: Random): Level | null {
  const start = int(r, ...step.start)
  const rows: Row[] = []
  const goodSides: Side[] = []
  // Ambushes come between choices, never right before the castle.
  const ambushRows = shuffled(
    r,
    Array.from({ length: step.choices - 1 }, (_, i) => i),
  )
  const ambushed = new Set(ambushRows.slice(0, step.ambushes))
  let count = start
  for (const skill of pickSkills(step, r)) {
    const lanes = makeLanes(skill, count, step, r)
    if (r() < 0.5) lanes.reverse()
    if (lanes.flat().some((op) => op.kind !== 'double' && op.n > step.maxChange)) return null
    const ambush = ambushed.has(rows.length) ? int(r, 1, Math.max(2, step.maxFight - 2)) : 0
    const row: Row = { skill, lanes, ambush }
    const side = betterSide(count, row)
    if (side === null) return null
    rows.push(row)
    goodSides.push(side)
    count = applyRow(count, row, side)
  }

  // Always tapping the same side should never be the answer.
  if (new Set(goodSides).size === 1) return null

  const results = allResults(start, rows, step.maxTotal)
  if (!results) return null
  const best = Math.max(...results)

  // As kind a castle as we can make while guessing still doesn't pay. Any one
  // mistake must be forgiven, however big, and often a second one is too.
  const kindest = Math.min(...oneMistakeResults(start, rows))
  const mustBeat = biggestNumeralResult(start, rows)
  for (let castle = Math.max(start + 2, mustBeat + 1); castle <= kindest; castle++) {
    const winners = results.filter((n) => n >= castle).length
    if (winners / results.length <= MAX_LUCKY_ROUTES) return { start, rows, castle, best }
  }
  return null
}

export function makeLevel(step: NumberStep, r: Random): Level {
  for (let i = 0; i < 20000; i++) {
    const level = tryLevel(step, r)
    if (level) return level
  }
  throw new Error(`Could not make a level for ${step.id}`)
}

/** One star for winning, up to three for making the best choices. */
export function stars(level: Level, count: number): 0 | 1 | 2 | 3 {
  if (count < level.castle) return 0
  if (count === level.best) return 3
  return count >= (level.castle + level.best) / 2 ? 2 : 1
}
