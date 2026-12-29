import { TRACK } from './siege'

/** Where everything stands. The path winds down an upright screen, and across a wide one. No graphics in here. */

export interface Place {
  x: number
  z: number
}

export interface Layout {
  /** The middle of the path, from where they climb out to the gate. */
  path: Place[]
  /** Where somebody this far along is, and which way they're facing. Null before they've climbed out. */
  at: (along: number) => (Place & { yaw: number }) | null
  /** The places for archers, and the bits of path beside them. */
  posts: Place[]
  marks: Place[]
  /** Where each archer waits. */
  bench: Place[]
  guards: Place[]
  keep: Place
}

/** Room between the places for archers and the middle of the path. */
const BESIDE = 2.1
const ROUND = 1.7
/** How far behind the first row everybody else waits. */
const LEAD = 4.4
/** Puts it all in the middle of the island, for each way up. */
const MIDDLE = { upright: 1.6, wide: 4.3 }

const away = (a: Place, b: Place) => Math.hypot(b.x - a.x, b.z - a.z)
const between = (a: Place, b: Place, t: number) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t })

/** Rounds off the corners. */
function smooth(corners: Place[]) {
  const path = [corners[0]]
  corners.slice(1, -1).forEach((corner, i) => {
    const from = between(corner, corners[i], ROUND / away(corner, corners[i]))
    const to = between(corner, corners[i + 2], ROUND / away(corner, corners[i + 2]))
    for (let t = 0; t <= 8; t++) path.push(between(between(from, corner, t / 8), between(corner, to, t / 8), t / 8))
  })
  return [...path, corners.at(-1)!]
}

/** The path goes back and forth, with an archer inside each bend. Before that there's a long row where they can all be seen coming. */
export function makeLayout(posts: 2 | 3, archers: number, upright: boolean): Layout {
  // Worked out for an upright screen, then turned on its side for a wide one.
  const [top, gap] = posts === 2 ? [-9.2, 5] : [-10, 4]
  // More room at the first bend, so whoever is creeping up doesn't cover the first archer's number.
  const rowAt = (row: number) => top + row * gap + (row ? 1.2 : 0)
  const bendAt = (row: number) => (rowAt(row) + rowAt(row + 1)) / 2 + (row ? 0 : 0.6)
  // Three places make it long, so it uses more of the width of an upright screen.
  const wide = upright && posts === 3 ? 4.3 : 3.4
  const turn = ({ x, z }: Place): Place =>
    upright ? { x, z: z + MIDDLE.upright } : { x: (z + MIDDLE.wide) * 1.35, z: -x * 0.92 }
  const side = (row: number) => (row % 2 ? 1 : -1) * wide
  const corners: Place[] = [
    { x: -wide - 3.2, z: top - LEAD },
    { x: wide, z: top - LEAD },
    { x: wide, z: top },
  ]
  for (let row = 0; row < posts; row++)
    corners.push({ x: side(row), z: rowAt(row) }, { x: side(row), z: rowAt(row + 1) })
  const end = { x: Math.sign(side(posts)) * 1.2, z: rowAt(posts) }
  corners.push(end)

  const path = smooth(corners.map(turn))
  const lengths = [0]
  for (const [i, point] of path.slice(1).entries()) lengths.push(lengths[i] + away(path[i], point))
  const total = lengths.at(-1)!
  const spot = (far: number) => {
    const i = Math.max(
      1,
      Math.min(
        path.length - 1,
        lengths.findIndex((length) => length >= far),
      ),
    )
    const [a, b] = [path[i - 1], path[i]]
    const t = (far - lengths[i - 1]) / (lengths[i] - lengths[i - 1])
    return { ...between(a, b, t), yaw: Math.atan2(b.x - a.x, b.z - a.z) }
  }

  const marks = Array.from({ length: posts }, (_, i) => turn({ x: side(i), z: bendAt(i) }))
  // Matches how far along the rules say things are with how far along this path they are.
  const nearest = (place: Place) => {
    let best = 0
    for (let far = 0; far <= total; far += 0.05) if (away(spot(far), place) < away(spot(best), place)) best = far
    return best
  }
  const track = TRACK[posts]
  const known = [
    { along: 0, far: nearest(turn({ x: 1.6, z: top })) },
    ...marks.map((mark, i) => ({ along: track.marks[i], far: nearest(mark) })),
    { along: track.gate, far: total },
  ]
  const at = (along: number) => {
    const next = Math.max(
      1,
      known.findIndex((point) => point.along >= along),
    )
    const [a, b] = along >= track.gate ? known.slice(-2) : [known[next - 1], known[next]]
    const far = a.far + ((along - a.along) / (b.along - a.along)) * (b.far - a.far)
    return far < 0.4 ? null : spot(Math.min(total, far))
  }

  const beyond = Math.sign(end.x)
  const bench = Array.from({ length: archers }, (_, i) =>
    // Beside the big button on an upright screen, and along the front of a wide one.
    upright
      ? { x: i % 2 ? -0.9 : -3.9, z: 6.4 + MIDDLE.upright + Math.floor(i / 2) * 3 }
      : { x: (i - (archers - 1) / 2) * 3 - 1, z: 7.4 },
  )
  const gate = turn(end)
  const guards = [
    { x: 0.9, z: 0 },
    { x: 0.3, z: -1.5 },
    { x: 0.3, z: 1.5 },
  ].map(({ x, z }) => (upright ? { x: gate.x + x * beyond, z: gate.z + z } : { x: gate.x + 0.9 + x, z: gate.z + z }))
  return {
    path,
    at,
    marks,
    posts: marks.map((_, i) => turn({ x: side(i) - Math.sign(side(i)) * BESIDE, z: bendAt(i) })),
    bench,
    guards,
    keep: upright ? { x: gate.x + 3.1 * beyond, z: gate.z - 0.3 } : { x: gate.x + 3.6, z: gate.z - 0.6 },
  }
}
