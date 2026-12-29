import type { Random } from '../../random'

/**
 * What's buried where. No graphics in here, so it can be tested on its own.
 * One unit is about the size of the dog. The grass is at 0, and y goes down.
 */

/** What a crate does. The locale says which word is written on it. */
export type Surprise =
  | 'bones'
  | 'boom'
  | 'giant'
  | 'fast'
  | 'rocket'
  | 'friend'
  | 'bugs'
  | 'fog'
  | 'mud'
  | 'sleep'
  | 'smell'
/** Two crates side by side: the helpful one, then the trouble. Opening one makes the other run away. */
export type Twins = [Surprise, Surprise]
export type Animal = 'cat' | 'pig' | 'hen' | 'fox' | 'rat' | 'bat'
export interface Rescue {
  word: string
  looks: Animal
}

export interface DigWords {
  easy: Twins[]
  alike: Twins[]
  rescues: Rescue[]
  spare: { vowels: string; others: string }
}

export interface Spot {
  x: number
  y: number
}
export interface Rock extends Spot {
  r: number
}
export interface CratePlan extends Spot {
  surprise: Surprise
  helps: boolean
  /** Which two belong together. */
  pair: number
}
export interface Ground {
  depth: number
  rescue: Rescue
  crates: CratePlan[]
  letters: (Spot & { letter: string })[]
  rocks: Rock[]
  bones: Spot[]
  door: Spot
}

export const WIDTH = 16
/** Half the size of a crate and of the door. */
export const CRATE = { w: 1, h: 0.68 }
export const DOOR = { w: 1.7, h: 1.6 }
/** The bottom of the ground, where the door and its letters are. */
const LETTERS = 8.5
const ROW = 3.7
const FIRST_ROW = 3.9
/** Room for even the biggest paws to get between two things. */
export const GAP = 1.9

/** How many bones the next, bigger paws need. */
export const bonesNeeded = (paws: number) => 10 + 6 * paws
export const MOST_PAWS = 8

export function shuffled<T>(items: readonly T[], random: Random): T[] {
  const left = [...items]
  for (let i = left.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[left[i], left[j]] = [left[j], left[i]]
  }
  return left
}

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y)

export function makeGround(level: number, words: DigWords, random: Random): Ground {
  const between = (from: number, to: number) => from + (to - from) * random()
  const rescue = words.rescues[level % words.rescues.length]

  // ---- Crates, two to a row ----

  const rows = Math.min(4 + Math.floor(level / 2), 6)
  const depth = FIRST_ROW + rows * ROW + LETTERS
  // The first level is all easy ones, and each level after that has one more that looks alike.
  const lookalikes = shuffled(words.alike, random).slice(0, Math.min(level, rows - 1))
  const used = new Set(lookalikes.map(([helps]) => helps))
  const easy = shuffled(words.easy, random)
  const fresh = easy.filter(([helps]) => !used.has(helps))
  const rest = [...fresh, ...easy.filter((twins) => !fresh.includes(twins))].slice(0, rows - lookalikes.length)
  const crates: CratePlan[] = [...rest, ...lookalikes].flatMap((twins, pair) => {
    // The first two are either side of the way down, so there's a choice to make straight away.
    const x = pair === 0 ? WIDTH / 2 : between(4, WIDTH - 4)
    const y = FIRST_ROW + pair * ROW + between(-0.35, 0.35)
    const swap = random() < 0.5
    return twins.map((surprise, i) => ({
      surprise,
      helps: i === 0,
      pair,
      x: x + ((i === 0) === swap ? 1.9 : -1.9),
      y,
    }))
  })

  // ---- The door, with the letters of its word nearby ----

  const door = { x: WIDTH / 2, y: depth - DOOR.h }
  const not = (letters: string) => letters.split('').filter((letter) => !rescue.word.includes(letter))
  const tiles = shuffled(
    [
      ...rescue.word.split(''),
      ...shuffled(not(words.spare.vowels), random).slice(0, 1),
      ...shuffled(not(words.spare.others), random).slice(0, 2),
    ],
    random,
  )
  // Three to a row, wobbled about, and clear of the door.
  const spots: Spot[] = [
    { x: 3, y: depth - 7 },
    { x: 8, y: depth - 7.4 },
    { x: 13, y: depth - 7 },
    { x: 1.9, y: depth - 3.6 },
    { x: 14.1, y: depth - 3.6 },
    ...(random() < 0.5 ? [{ x: 2.8, y: depth - 1 }] : [{ x: 13.2, y: depth - 1 }]),
  ]
  const letters = tiles.map((letter, i) => {
    const spot = spots[i % spots.length]
    return { letter, x: spot.x + between(-0.4, 0.4), y: spot.y + between(-0.35, 0.35) }
  })

  // ---- Rocks, wherever there's still room to get round them ----

  const start = { x: WIDTH / 2, y: 0 }
  const rocks: Rock[] = []
  const wanted = 9 + rows
  for (let tries = 0; rocks.length < wanted && tries < 600; tries++) {
    const r = between(0.6, 1)
    const rock = { r, x: between(r, WIDTH - r), y: between(2, depth - LETTERS - 0.5) }
    const side = Math.min(rock.x - r, WIDTH - rock.x - r)
    const clear =
      (side < 0.3 || side > GAP) &&
      apart(rock, start) > 3 &&
      crates.every((crate) => apart(rock, crate) > r + CRATE.w + GAP - 0.4) &&
      rocks.every((other) => apart(rock, other) > r + other.r + GAP)
    if (clear) rocks.push(rock)
  }

  // ---- Bones, in trails that are nice to follow ----

  const free = (spot: Spot) =>
    spot.x > 0.8 &&
    spot.x < WIDTH - 0.8 &&
    spot.y > 0.8 &&
    spot.y < depth - 0.8 &&
    crates.every((c) => Math.abs(c.x - spot.x) > CRATE.w + 0.45 || Math.abs(c.y - spot.y) > CRATE.h + 0.45) &&
    rocks.every((rock) => apart(rock, spot) > rock.r + 0.5) &&
    letters.every((letter) => apart(letter, spot) > 1.1) &&
    (Math.abs(door.x - spot.x) > DOOR.w + 0.8 || Math.abs(door.y - spot.y) > DOOR.h + 1.2)
  // The first few are straight down, to get the digging started.
  const bones: Spot[] = [1.4, 2.1, 2.8].map((y) => ({ x: start.x, y })).filter(free)
  const trails = rows * 2 + 4
  for (let trail = 0, tries = 0; trail < trails && tries < 300; tries++) {
    // Spread evenly from top to bottom.
    const from = { x: between(1, WIDTH - 1), y: 1.5 + ((trail + random()) / trails) * (depth - 3) }
    let angle = random() * Math.PI * 2
    const bend = between(-0.45, 0.45)
    const line: Spot[] = []
    for (let i = 0; i < 5; i++) {
      line.push({ ...from })
      from.x += Math.cos(angle) * 0.75
      from.y += Math.sin(angle) * 0.75
      angle += bend
    }
    const good = line.filter((spot) => free(spot) && bones.every((bone) => apart(bone, spot) > 0.6))
    if (good.length < 3) continue
    bones.push(...good)
    trail++
  }

  return { depth, rescue, crates, letters, rocks, bones, door }
}

/** Where a letter belongs in a word that is partly spelt, or -1 if it isn't wanted. */
export const slotFor = (word: string, filled: readonly boolean[], letter: string) =>
  word.split('').findIndex((wanted, i) => wanted === letter && !filled[i])

/** One star for the rescue, one for finding plenty of bones, and one for choosing well. */
export function starsFor(found: number, buried: number, helped: number, trouble: number) {
  return 1 + (found >= buried / 2 ? 1 : 0) + (helped > trouble ? 1 : 0)
}
