import * as THREE from 'three'
import { sfx, speak } from '../../audio'
import { seeded } from '../../random'
import { words } from '../../settings'
import { emptyLineUp, type Art, type Wanted } from '../../world/art'
import { Effects, FLAMES } from '../../world/effects'
import type { Figure } from '../../world/figure'
import { buildIsland, type Track } from '../../world/island'
import { Label } from '../../world/label'
import { colours, skins } from '../../world/looks'
import { Outdoors } from '../../world/outdoors'
import { Script } from '../../world/script'
import { dressBrute, dressFoe } from '../../world/skeletons'
import { Stage } from '../../world/stage'
import { frame, type Spot } from './camera'
import { makeLayout, type Layout, type Place } from './layout'
import { BOWS, owned, ownedBows, type BowName, type PrizeName } from './prizes'
import { beaten, currentStep, levels, progress, save, won } from './progress'
import { firstPlan, makePlan, SETTLE, Siege, starsFor, toShow, type Happening, type Round, type Walker } from './siege'

export const wanted: Wanted = { characters: ['knight', 'foe', 'brute'], scenery: ['forest', 'tools', 'bridge'] }

export type Phase = 'title' | 'play' | 'won' | 'lost' | 'over'
export type Ending =
  | { won: true; stars: number; levelUp: boolean; prizes: (PrizeName | BowName)[] }
  | { won: false; left: number }
/** What to show near the top: what an arrow did, how many were left, or that it was too big. */
export type News =
  | { kind: 'sum'; from: number; off: number; left: number }
  | { kind: 'missed'; from: number; off: number; left: number }
  | { kind: 'big'; archer: number }
  | { kind: 'start' }
  /** Who gets stronger? Stays up until somebody does. */
  | { kind: 'power' }
  /** What they got. */
  | { kind: 'arrows' }

/** Whether the big button can call the next gang. It's away while there's something to pick. */
export type Big = 'go' | 'off' | 'away'

/** What a big arrow points at. */
export interface Guide {
  step: 'pick' | 'put' | 'power' | 'move'
  at: Spot
  archer?: number
}

interface Events {
  phase: (phase: Phase) => void
  /** How many skeletons there still are to stop. */
  goal: (left: number) => void
  news: (news: News | null) => void
  big: (big: Big) => void
  over: (ending: Ending) => void
}

/** One skeleton in a gang. */
interface Bones extends Spot {
  figure: Figure
  yaw: number
  /** Where they walk, from the front and the middle of the gang. */
  back: number
  side: number
  /** Seconds until they're thrown in the air, once they're beaten. */
  wait: number
  vx: number
  vy: number
  vz: number
  gone: boolean
}
/** A gang, with one number over all of them. */
interface Foe extends Place {
  walker: Walker
  crew: Bones[]
  label: Label
  /** What the number over their heads says. It changes when the arrow lands. */
  shown: number
  state: 'march' | 'flying' | 'raid' | 'dance' | 'gone'
  time: number
  swell: number
  /** The last arrow that did something. */
  last: { from: number; off: number }
}
interface Archer extends Spot {
  n: number
  /** Whether they've gone gold, and seconds since then. */
  gold: boolean
  glory: number
  /** What they'd get, over their head while the player is choosing. */
  offer: Label
  figure: Figure
  label: Label
  yaw: number
  swell: number
  /** Jumping from one place to another. */
  hop: { from: Spot; time: number } | null
  going: Place
  /** Seconds since they last shot. */
  shot: number
}
interface Guard extends Spot {
  figure: Figure
  state: 'here' | 'flying' | 'gone'
  time: number
}
interface Press {
  x: number
  y: number
  archer: Archer
  /** They were already picked before this press. */
  was: boolean
  moved: boolean
}

const RADIUS = 15.5
/** How a gang bunches up: how far back each one is, and how far to the side. */
const BUNCH = {
  1: [[0, 0]],
  2: [
    [0, -0.45],
    [0.75, 0.45],
  ],
  3: [
    [0, 0],
    [1.05, -0.6],
    [1.15, 0.6],
  ],
} as Record<number, [number, number][]>
/** Seconds for a boom to jump from one gang to the next. */
const JUMP = 0.45
const SIZE = { archer: 1.6, foe: 1.5, king: 2.1, guard: 1.3 }
/** How high up the numbers are, for somebody of size 1. */
const TALL = 2.65
/** Numbers are never smaller than this many pixels across. */
const LEGIBLE = 46
/** The height of the stands for archers. */
const STAND = 0.4
/** Seconds an arrow takes. The same as in effects.ts. */
const FLIGHT = 0.4
/** Seconds that a sum stays up, and one about somebody who got past. */
const READ = 2.2
const READ_MISSED = 3
/** How many seconds with nothing touched before an arrow gives a nudge (UX-209). */
const NUDGE = 10
/** The same, for choosing who gets stronger. It points at everybody in turn, so it can come sooner. */
const NUDGE_POWER = 4
/** Seconds for each of them, when an arrow points at everybody in turn. */
const TURN = 1.3
/** How much bigger somebody gets when they go gold. */
const GROW = 0.3
/** Seconds of showing off after getting stronger. */
const GLORY = 1.1
/** Moving less than this many pixels is a tap. */
const TAP = 12
/** How far above a finger the archer is, so that it can be seen. */
const LIFT = 46
/** How near a finger has to be, in pixels, however small the screen makes things. */
const REACH = { archer: 46, post: 76 }

const chest = ({ x, z }: Place): Spot => ({ x, y: 1.2, z })

export class BonesGame {
  phase: Phase = 'title'
  readonly stage: Stage
  siege!: Siege
  foes: Foe[] = []
  archers: Archer[] = []
  layout!: Layout
  /** Who the player has picked up. */
  held: Archer | null = null
  /** Which place the keyboard is pointing at. */
  aim: number | null = null

  private art!: Art
  private outdoors!: Outdoors
  private island!: ReturnType<typeof buildIsland>
  private effects!: Effects
  private keep!: THREE.Mesh
  private readonly labels = new THREE.Group()
  private readonly places = new THREE.Group()
  private stands: { ring: THREE.Mesh; glow: THREE.MeshBasicMaterial }[] = []
  private guards: Guard[] = []
  private lineUp = emptyLineUp()
  private readonly script = new Script()
  private readonly random = seeded(Math.floor(Math.random() * 1e9))

  private plan: Round | null = null
  private planned?: string
  private built = ''
  private time = 0
  private freeze = 0
  private losses = 0
  private dressed = 0
  private admiring = false
  /** Seconds left of holding their bows up, to show off a different one. */
  private flaunting = 0
  /** Nobody new turns up until the last wave has finished falling over. */
  private pause = 0
  private big: Big = 'off'
  /** The player is choosing who to make stronger. */
  private choosing = false
  /** The last thing said about a gang, so a crowd doesn't say it over and over. */
  private said = ''
  private pressed: Press | null = null
  private finger: { x: number; y: number } | null = null
  private reading = 0
  private important = false
  private idle = 0
  /** Seconds since somebody was put somewhere, or since the next gang turned up if that was later. */
  private landed = 0
  /** Seconds that the next gang has stood still, waiting for somebody to move. */
  private stood = 0
  /** How much bigger to draw numbers on a small screen. */
  private zoom = 1
  private view = { key: '', from: [0, 20, 20] as [number, number, number], to: [0, 0, 0] as [number, number, number] }

  constructor(
    canvas: HTMLCanvasElement,
    private readonly events: Events,
  ) {
    this.stage = new Stage(canvas, (aspect) => (aspect < 1 ? 46 : 38))
  }

  useArt(art: Art) {
    const { scene, renderer } = this.stage
    this.art = art
    this.outdoors = new Outdoors(scene, renderer, art)
    this.siege = this.newSiege()
    this.layout = this.lay()
    this.island = buildIsland(this.outdoors, art, seeded(9), { radius: RADIUS, sky: 'day', track: this.track() })
    const { clang, pow } = words().bones
    this.effects = new Effects([...pow, clang, words().bones.power, words().bones.boom], art.props)
    this.keep = art.props.one('keep')
    this.keep.scale.setScalar(0.36)
    scene.add(art.group, this.effects.group, this.labels, this.places, this.keep)
    this.toTitle()
    this.placeCamera()
    this.stage.cut()
  }

  // ---- Building the place ----

  private lay() {
    return makeLayout(this.siege.level.posts, this.siege.archers.length, this.stage.upright)
  }

  private track(): Track {
    const { path, marks, posts } = this.layout
    return {
      path,
      width: 2,
      // A line across the path beside each archer, where the arrow will land.
      stripes: marks.map((mark, i) => {
        const [x, z] = [(mark.x - posts[i].x) / 2.1, (mark.z - posts[i].z) / 2.1]
        return {
          from: { x: mark.x - x * 0.85, z: mark.z - z * 0.85 },
          to: { x: mark.x + x * 0.85, z: mark.z + z * 0.85 },
        }
      }),
    }
  }

  /** Puts everything where it goes, if the level or the shape of the screen has changed. */
  private build() {
    const key = `${this.siege.level.posts} ${this.siege.archers.length} ${this.stage.upright}`
    if (this.built === key) return
    const turned = this.built !== ''
    this.built = key
    this.layout = this.lay()
    if (turned) this.island.wear(this.track(), seeded(4))
    const { keep, posts, bench } = this.layout
    // The model's middle isn't at its own middle.
    this.keep.position.set(keep.x, 0, keep.z + 6.4 * 0.36)

    for (const old of this.places.children.slice()) this.places.remove(old)
    const wood = new THREE.MeshStandardMaterial({ color: '#a86a35', roughness: 0.9 })
    const top = new THREE.MeshStandardMaterial({ color: '#d9a05b', roughness: 0.9 })
    this.stands = posts.map(({ x, z }) => {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.22, STAND, 28), [wood, top, wood])
      drum.position.set(x, STAND / 2, z)
      drum.castShadow = drum.receiveShadow = true
      const glow = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.17, 0.1, 8, 36).rotateX(Math.PI / 2), glow)
      ring.position.set(x, STAND, z)
      this.places.add(drum, ring)
      return { ring, glow }
    })
    for (const { x, z } of bench) {
      const patch = new THREE.Mesh(
        new THREE.CircleGeometry(1.05, 28).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: '#3f8f35', roughness: 1 }),
      )
      patch.position.set(x, 0.02, z)
      patch.receiveShadow = true
      this.places.add(patch)
    }
    for (const archer of this.archers) this.send(archer)
    this.layout.guards.forEach((home, i) => {
      const guard = this.guards[i]
      if (guard?.state === 'here') Object.assign(guard, home)
    })
  }

  // ---- Starting and finishing ----

  private newSiege() {
    const level = levels.currentId()
    // The same skeletons again after losing.
    if (!this.plan || this.planned !== level) {
      // The gentle first gangs only fit the first level. A child in a later year is shown how on the level they start with.
      const gentle = this.teaching && levels.current() === 0
      this.plan = gentle ? firstPlan(currentStep(), this.random) : makePlan(currentStep(), this.random)
      this.planned = level
    }
    const siege = new Siege(currentStep(), this.plan, 1 + Math.min(3, this.losses) * 0.12)
    return siege
  }

  /** Until they've won for the first time, whichever level that's on. */
  get teaching() {
    return !progress.taught && levels.current() <= levels.start()
  }

  /** The line-ups for arrows to show, if they should show exactly what to do. */
  private get shown() {
    return toShow(this.siege, { teaching: this.teaching, blasted: progress.blasted })
  }

  private newRound() {
    this.siege = this.newSiege()
    this.script.stop()
    this.foes = []
    this.held = this.pressed = this.finger = null
    this.aim = null
    this.admiring = this.choosing = false
    this.said = ''
    this.pause = this.idle = this.landed = this.stood = this.freeze = 0
    this.tell(null)
    this.labels.clear()
    this.archers = this.siege.archers.map((n) => {
      const label = new Label('friend', 1.75)
      const offer = new Label('blast', 1.2)
      this.labels.add(label.sprite, offer.sprite)
      return {
        n,
        label,
        offer,
        gold: false,
        glory: 9,
        figure: this.art.figure('knight').play('idle'),
        x: 0,
        y: 0,
        z: 0,
        yaw: 0,
        swell: 0,
        hop: null,
        going: { x: 0, z: 0 },
        shot: 9,
      }
    })
    this.guards = [0, 1, 2].map(() => ({
      figure: this.art.figure('knight').play('idle'),
      state: 'here' as const,
      time: 0,
      x: 0,
      y: 0,
      z: 0,
    }))
    this.built &&= 'again'
    this.build()
    for (const archer of this.archers) {
      Object.assign(archer, this.home(archer), { hop: null })
    }
    this.dress()
    this.events.goal(this.siege.left)
  }

  /** Puts on whatever the player has chosen. Everybody wears the hat, because it's funnier. */
  dress() {
    const { colour, skin } = progress
    const hats = owned(beaten())
    const helmet = hats.includes(progress.helmet) ? progress.helmet : 0
    const { bow } = this
    const everybody = [
      ...this.archers.map(({ figure, gold }) => ({ figure, gear: [`bow${bow}`, gold ? 'cape' : 'quiver'] })),
      ...this.guards.map(({ figure }) => ({ figure, gear: ['sword0', 'shield0'] })),
    ]
    for (const { figure, gold } of this.archers) figure.gold = gold
    everybody.forEach(({ figure, gear }, i) => {
      figure.wearing = new Set(['body', 'tabard', 'skirt', `helmet${helmet}`, `crest${helmet}`, ...gear])
      figure.team.set(colours[colour % colours.length])
      figure.skin.set(skins[(skin + i) % skins.length])
    })
  }

  /** Everybody holds their bow up for a moment, because it's hard to see down by their side. */
  flaunt() {
    this.flaunting = 1.6
  }

  /** Which bow the player has chosen, if it's theirs. */
  private get bow() {
    return ownedBows(progress.wins).includes(progress.bow) ? progress.bow : 0
  }

  private go(phase: Phase) {
    this.phase = phase
    this.big = 'off'
    this.events.big('off')
    this.events.phase(phase)
  }

  toTitle() {
    this.newRound()
    this.go('title')
    for (const archer of this.archers) {
      archer.going = this.pose(archer)
      Object.assign(archer, archer.going, { hop: null, y: 0 })
    }
  }

  play() {
    this.go('play')
    for (const archer of this.archers) this.send(archer)
    sfx.bugle()
    // An arrow says what to do instead.
    if (this.teaching) return
    this.tell({ kind: 'start' })
    speak(words().bones.say.start)
  }

  next() {
    this.newRound()
    this.play()
  }

  // ---- Moving archers ----

  private home(archer: Archer): Place {
    const post = this.siege.posts.indexOf(archer.n)
    return post >= 0 ? this.layout.posts[post] : this.layout.bench[this.archers.indexOf(archer)]
  }

  private isPosted(archer: Archer) {
    return this.siege.posts.includes(archer.n)
  }

  /** Jumps to wherever they should be. */
  private send(archer: Archer) {
    archer.going = this.phase === 'play' ? this.home(archer) : this.pose(archer)
    if (Math.hypot(archer.x - archer.going.x, archer.z - archer.going.z) < 0.05) return
    archer.hop = { from: { x: archer.x, y: archer.y, z: archer.z }, time: 0 }
  }

  /** For the title, and for cheering at the end. */
  private pose(archer: Archer): Place {
    const i = this.archers.indexOf(archer)
    const n = this.archers.length
    const middle = (n - 1) / 2
    const wide = this.stage.upright ? 1.35 : 1.6
    return { x: (i - middle) * wide, z: 7.5 + (n % 2 ? 0.7 - Math.abs(i - middle) * 0.9 : i % 2 ? -0.9 : 0.6) }
  }

  /** Which archer is under a finger, if any is near enough. Whoever is nearest wins. */
  private archerAt(at: { x: number; y: number }) {
    const near = this.archers
      .map((archer) => ({
        archer,
        far: Math.min(...[0.7, TALL * SIZE.archer].map((up) => this.reach(archer.going, up + this.floor(archer), at))),
      }))
      .toSorted((a, b) => a.far - b.far)[0]
    return near && near.far < REACH.archer ? near.archer : null
  }

  private postAt(at: { x: number; y: number }) {
    const near = this.layout.posts
      .map((post, i) => ({ i, far: Math.min(this.reach(post, STAND, at), this.reach(post, 1.6, at)) }))
      .toSorted((a, b) => a.far - b.far)[0]
    return near.far < REACH.post ? near.i : null
  }

  private reach(place: Place, up: number, at: { x: number; y: number }) {
    const seen = this.stage.onPage(place.x, up, place.z)
    return Math.hypot(seen.x - at.x, seen.y - at.y)
  }

  private floor(archer: Archer) {
    return this.isPosted(archer) ? STAND : 0
  }

  /** A finger on the screen, or null when it lifts. Tap somebody and then a place, or drag them there. */
  point(at: { x: number; y: number } | null) {
    if (this.phase !== 'play') return
    this.idle = 0
    if (this.choosing) {
      const archer = at && !this.pressed ? this.archerAt(at) : null
      if (archer) this.strengthen(archer)
      return
    }
    const { pressed, held } = this
    if (at && !pressed) {
      const post = this.postAt(at)
      const archer = this.archerAt(at)
      // With somebody picked, a place wins, even if there's somebody on it already.
      if (held && post !== null && archer !== held && !(archer && !this.isPosted(archer))) {
        this.put(held, post)
        return
      }
      if (!archer) {
        if (post !== null) sfx.pop()
        return
      }
      this.pressed = { ...at, archer, was: held === archer, moved: false }
      this.finger = at
      if (held !== archer) this.pick(archer)
      return
    }
    if (at && pressed) {
      if (Math.hypot(at.x - pressed.x, at.y - pressed.y) > TAP) pressed.moved = true
      this.finger = at
      return
    }
    this.pressed = null
    if (!pressed || held !== pressed.archer) return
    if (pressed.moved) {
      const last = this.finger!
      const post = this.postAt(last) ?? this.postAt({ x: last.x, y: last.y - LIFT })
      if (post !== null) this.put(held, post)
      else {
        // Dropped nowhere near a place, so they go back to where they wait.
        this.siege.takeOff(held.n)
        this.drop()
        sfx.leave()
      }
    } else if (pressed.was) {
      this.drop()
      sfx.leave()
    }
  }

  private pick(archer: Archer) {
    if (this.held) this.drop()
    this.held = archer
    archer.swell = 1
    this.aim = null
    sfx.pick()
    speak(String(archer.n))
  }

  private drop() {
    const { held } = this
    this.held = this.aim = null
    if (held) this.send(held)
  }

  private put(archer: Archer, post: number) {
    this.siege.put(archer.n, post)
    this.held = this.pressed = this.aim = null
    this.idle = this.landed = 0
    // Whoever was there has to move too.
    for (const each of this.archers) this.send(each)
    sfx.boing()
  }

  /** For a keyboard: pick by number, point at a place, then put them there. */
  pickByNumber(n: number) {
    if (this.phase !== 'play') return
    const archer = this.archers.find((each) => each.n === n)
    if (!archer) return
    if (this.choosing) {
      this.strengthen(archer)
      return
    }
    if (archer === this.held) {
      this.drop()
      return
    }
    this.pick(archer)
    const empty = this.siege.posts.indexOf(null)
    this.aim = Math.max(0, empty)
  }

  turn(by: number) {
    if (this.held) this.aim = ((this.aim ?? 0) + by + this.siege.posts.length) % this.siege.posts.length
  }

  place() {
    if (this.held && this.aim !== null) this.put(this.held, this.aim)
  }

  letGo() {
    if (this.held) this.drop()
  }

  /** Whether the gang that's coming has turned up. */
  private get here() {
    const { coming } = this.siege
    return this.pause === 0 && this.foes.some((foe) => foe.state === 'march' && foe.walker.gang === coming)
  }

  /** Whether the player can call the gang that's coming. */
  private get waiting() {
    return this.siege.callable && this.here
  }

  /** The big button calls the next gang, once somebody has moved, and does nothing else. Whoever is picked up goes back first. */
  call() {
    if (this.phase !== 'play' || this.choosing || !this.waiting) return
    this.letGo()
    this.pressed = null
    this.siege.slow = false
    this.idle = 0
    if (this.siege.start()) sfx.bugle()
  }

  // ---- Showing how to play ----

  /** The next thing to do, for a big arrow to point at. */
  get guide(): Guide | null {
    const { siege } = this
    if (this.phase !== 'play') return null
    if (this.choosing) {
      // The first time is something new. After that it's only a nudge (UX-209).
      if (!(this.teaching && siege.wave === 1) && this.idle < NUDGE_POWER) return null
      return { step: 'power', at: this.each(siege.offers, this.idle) }
    }
    if (!siege.waiting || !siege.clear || this.pause > 0) return null
    const { shown } = this
    if (!shown.length) {
      // Nobody comes until somebody moves, and they may not know that. It never says who (UX-209).
      const stuck = siege.full ? this.stood : this.idle
      return stuck > NUDGE && !this.held ? { step: 'move', at: this.each(siege.archers, stuck) } : null
    }
    // Not until they've seen how the last one went.
    const watching = this.reading > 0 || this.foes.some(({ walker }) => walker.state !== 'march')
    return siege.marching && watching ? null : this.move(shown)
  }

  /** Above everybody in turn, so that it doesn't say which of them is best (UX-209). */
  private each(numbers: readonly number[], time: number) {
    const n = numbers[Math.floor(time / TURN) % numbers.length]
    return this.over(this.archers.find((archer) => archer.n === n)!)
  }

  /** The next move towards one of these line-ups, whichever takes the fewest. */
  private move(ways: number[][]): Guide | null {
    const { siege, held } = this
    const missing = (way: number[]) => way.filter((n, i) => siege.posts[i] !== n).length
    const [way] = ways.toSorted((a, b) => missing(a) - missing(b))
    const post = way.findIndex((n, i) => siege.posts[i] !== n)
    if (post < 0) return null
    if (held?.n === way[post]) {
      const { x, z } = this.layout.posts[post]
      const there = this.archers.find((each) => each.n === siege.posts[post])
      return { step: 'put', at: there ? this.over(there) : { x, y: STAND + 0.3, z } }
    }
    const archer = this.archers.find((each) => each.n === way[post])!
    return { step: 'pick', at: this.over(archer), archer: archer.n }
  }

  /** Just above somebody's number. */
  private over(archer: Archer): Spot {
    return { ...archer.going, y: this.floor(archer) + this.tall(archer) + 0.9 * this.zoom }
  }

  /** The sum to show along with the arrows: who's coming, and who's in each place. */
  get lesson(): { foe: number; archers: (number | null)[] } | null {
    if (this.choosing || !this.shown.length || !this.guide) return null
    return { foe: this.siege.number!, archers: this.siege.posts }
  }

  // ---- Getting stronger ----

  private offer() {
    this.choosing = true
    this.idle = 0
    this.letGo()
    this.pressed = null
    sfx.charge()
    this.tell({ kind: 'power' })
    speak(words().bones.say.power)
  }

  private strengthen(archer: Archer) {
    const { n } = archer
    archer.swell = 1
    if (!this.siege.strengthen(n)) {
      sfx.pop()
      return
    }
    this.choosing = false
    archer.gold = true
    archer.label.blasts = 1
    archer.glory = 0
    this.idle = 0
    // Long enough to enjoy it before anybody else turns up.
    this.pause = 1.9
    this.dress()
    const { x, y, z } = archer
    this.effects.pow(x, y + 2.4, z, 5, words().bones.power)
    this.effects.burst(x, y + 1, z, 50, 6)
    this.effects.explode(x, y + 1, z, 1.4)
    this.effects.sparkle(x, y + 2, z, 24, 2, ['#ffd23f', '#fff7c0', '#ff9a3c'])
    this.stage.shake(0.25)
    sfx.giant()
    this.tell({ kind: 'arrows' })
    speak(words().bones.say.arrows)
    this.events.goal(this.siege.left)
  }

  // ---- What the rules say has happened ----

  private happen(happening: Happening) {
    switch (happening.kind) {
      case 'hit':
      case 'clang':
        this.shoot(happening)
        break
      case 'missed': {
        const foe = this.foes.find((each) => each.walker === happening.walker)!
        void this.script.wait(FLIGHT + 0.25).then(() => this.missed(foe))
        break
      }
      case 'through':
        this.raid(this.foes.find((each) => each.walker === happening.walker)!)
        break
      case 'cleared':
        // A boom takes a while to get to everybody.
        this.pause += 1.4
        break
      case 'boom':
        this.pause = happening.others.length * JUMP
        // Once the arrow has landed.
        void this.script.wait(FLIGHT + 0.02).then(() => this.explode(happening))
        break
      case 'run':
        sfx.bugle()
        for (const foe of this.foes)
          if (foe.walker.gang === happening.gang) {
            foe.swell = 1
            for (const { x, z } of foe.crew) this.effects.dust(x, 0, z, 5, 1.3)
          }
        break
      case 'won':
        void this.script.wait(FLIGHT + 0.05).then(() => this.win())
        break
      case 'lost':
        this.lose()
    }
  }

  private shoot({ kind, walker, archer: n, before, left }: Extract<Happening, { archer: number }>) {
    const foe = this.foes.find((each) => each.walker === walker)!
    const archer = this.archers.find((each) => each.n === n)!
    archer.yaw = Math.atan2(foe.x - archer.x, foe.z - archer.z)
    archer.shot = 0
    archer.figure.play('shoot', { loop: false, restart: true, fade: 0.03 })
    sfx.arrow()
    const from = { x: archer.x, y: archer.y + 1.3, z: archer.z }
    const land = () => {
      // Already blown up by somebody else.
      if (foe.state !== 'march') return
      if (kind === 'hit') this.land(foe, n, before, left)
      else this.bounce(foe, n)
    }
    const { bow } = this
    // An arrow each, but it's one number, so only the first one counts.
    foe.crew.forEach((bones, i) => {
      // Follows them, because they don't stop walking.
      const to = Object.defineProperties({} as Spot, {
        x: { get: () => bones.x },
        y: { get: () => bones.y + 1.2 },
        z: { get: () => bones.z },
      })
      this.effects.shoot(from, to, i ? () => {} : land, {
        size: archer.gold ? 1.7 : 1,
        look: bow,
        trail: archer.gold ? FLAMES : BOWS.find(({ part }) => part === bow)?.trail,
      })
    })
  }

  /** One gang goes down, and it jumps along the path to all the others. */
  private explode({ walker, others }: Extract<Happening, { kind: 'boom' }>) {
    const first = this.foes.find((foe) => foe.walker === walker)!
    const rest = others.flatMap((each) => this.foes.find((foe) => foe.walker === each) ?? [])
    if (rest.length && !progress.blasted) save({ blasted: true })
    this.blast(first, rest.length ? 1 : 0.7)
    speak(words().bones.say.boom)
    rest.forEach((foe, i) => {
      const from = { ...(rest[i - 1] ?? first), y: 1.5 }
      void this.script.wait(i * JUMP).then(() =>
        this.effects.shoot(
          { x: from.x, y: from.y, z: from.z },
          chest(foe),
          () => {
            this.blast(foe, 0.85)
            this.bonk(foe)
          },
          { size: 3, look: this.bow, trail: FLAMES },
        ),
      )
    })
  }

  private blast({ x, z }: Place, size: number) {
    this.effects.explode(x, 1.2, z, 2.6 * size)
    // Nearer the middle, so it isn't cut off by the edge of a phone.
    this.effects.pow(x * 0.55, 3.4, z, 7 * size, words().bones.boom)
    this.effects.burst(x, 1.6, z, 70, 10)
    this.stage.shake(0.6 * size)
    this.freeze = 0.14
    sfx.crash(true)
    sfx.giant()
  }

  /** The arrow takes its number off. */
  private land(foe: Foe, off: number, from: number, left: number) {
    const { x, y, z } = chest(foe)
    foe.shown = left
    foe.swell = 1
    foe.last = { from, off }
    for (const { figure } of foe.crew) figure.flash = 1
    this.effects.impact(x, y, z, left ? 1.2 : 2)
    this.tell({ kind: 'sum', from, off, left })
    this.say(foe, words().bones.say.sum(from, off, left))
    if (left) {
      sfx.crash(false)
      for (const { figure } of foe.crew) figure.play('hit', { loop: false, restart: true, fade: 0.03, speed: 1.6 })
    } else this.bonk(foe)
  }

  /** Down to nothing, so off they go. */
  private bonk(foe: Foe) {
    const { king } = foe.walker
    const { x, z } = foe
    const { pow } = words().bones
    this.effects.pow(x, 2.6, z, king ? 6 : 3.6, pow[Math.floor(Math.random() * pow.length)])
    this.effects.burst(x, 1.6, z, king ? 90 : 26, king ? 9 : 5)
    this.effects.dust(x, 0, z, 10, 1.6)
    this.stage.shake(king ? 0.4 : 0.2)
    this.freeze = king ? 0.16 : 0.07
    sfx.clang()
    sfx.crash(true)
    // Whichever way is quickest to the sea, one after another.
    foe.crew.forEach((bones, i) => {
      const out = Math.hypot(bones.x, bones.z) || 1
      const speed = (RADIUS + 5 - out) / 1.5
      Object.assign(bones, {
        wait: i * 0.1,
        vx: (bones.x / out) * speed + (Math.random() - 0.5) * 3,
        vz: (bones.z / out) * speed,
        vy: 11 + Math.random() * 2,
      })
    })
    Object.assign(foe, { state: 'flying', time: 0 })
    this.events.goal(this.siege.left)
  }

  /** Too big, so it bounces off and nothing changes. */
  private bounce(foe: Foe, archer: number) {
    const { x, y, z } = chest(foe)
    this.effects.impact(x, y, z, 0.8)
    this.effects.pow(x, y + 1.2, z, 3, words().bones.clang)
    sfx.clang()
    for (const { figure } of foe.crew) figure.play('taunt', { loop: false, restart: true, fade: 0.05, speed: 2 })
    this.tell({ kind: 'big', archer })
    this.say(foe, words().bones.big(archer))
  }

  /** Past everybody, with some left. */
  private missed(foe: Foe) {
    if (this.phase !== 'play' || foe.state === 'flying') return
    foe.swell = 1
    sfx.laugh()
    this.tell({ kind: 'missed', ...foe.last, left: foe.shown })
    this.say(foe, words().bones.some(foe.shown))
  }

  /** They get to the gate. */
  private raid(foe: Foe) {
    foe.state = 'raid'
    foe.time = 0
    for (const { figure } of foe.crew) figure.play('chop', { loop: false, restart: true, fade: 0.05, speed: 1.8 })
    this.events.goal(this.siege.left)
    const guard = this.guards.findLast((each) => each.state === 'here')
    if (!guard) return
    guard.state = 'flying'
    guard.time = 0
    this.effects.impact(guard.x, 1.3, guard.z, 1.8)
    this.effects.pow(guard.x, 1.9, guard.z, 3, words().bones.pow[1])
    this.stage.shake(0.3)
    this.freeze = 0.08
    sfx.crash(true)
  }

  /** Says something about somebody, unless it has just been said about one of their gang. */
  private say(foe: Foe, line: string) {
    const said = `${foe.walker.gang} ${line}`
    if (said !== this.said) speak(line)
    this.said = said
  }

  /** Shows something near the top. What went wrong stays up long enough to read. */
  private tell(news: News | null) {
    if (news?.kind === 'sum' && this.important && this.reading > READ_MISSED - 1.6) return
    this.important = news?.kind === 'missed'
    this.reading = !news ? 0 : news.kind === 'power' ? Infinity : this.important ? READ_MISSED : READ
    this.events.news(news)
  }

  private win() {
    this.losses = 0
    if (this.teaching) save({ taught: true })
    // A new set of skeletons next time.
    this.plan = null
    this.letGo()
    sfx.win()
    const lines = words().bones.won
    speak(lines[progress.wins % lines.length])
    this.go('won')
    for (const archer of this.archers) this.send(archer)
    this.effects.burst(0, 1.5, 7.5, 60, 7)
    void this.script.wait(2.4).then(() => this.finish())
  }

  private lose() {
    this.losses++
    this.letGo()
    sfx.laugh()
    this.go('lost')
    speak(words().bones.say.left(this.siege.left))
    void this.script.wait(1.9).then(() => this.finish())
  }

  private finish() {
    const happy = this.phase === 'won'
    this.go('over')
    if (!happy) {
      this.events.over({ won: false, left: this.siege.left })
      return
    }
    const { levelUp, prize, bow } = won()
    const prizes = [prize, bow].flatMap((each) => each?.name ?? [])
    if (prizes.length) {
      this.admiring = true
      this.dress()
      for (const { x, z } of this.archers) this.effects.sparkle(x, 2.4, z, 16, 1.4)
      this.effects.burst(0, 3, 7.5, 60, 6)
      speak(words().bones.say.prize(prizes))
    }
    this.events.over({ won: true, stars: starsFor(this.siege.guards), levelUp, prizes })
  }

  // ---- Every frame ----

  update(elapsed: number) {
    // Everything stops for a blink when somebody is bonked, which makes it feel heavier.
    this.freeze = Math.max(0, this.freeze - elapsed)
    const dt = this.freeze > 0 ? elapsed * 0.08 : elapsed
    this.time += dt
    this.flaunting = this.phase === 'title' ? Math.max(0, this.flaunting - elapsed) : 0
    this.lineUp = emptyLineUp()
    this.build()

    if (this.phase === 'play') {
      this.idle += elapsed
      this.landed = this.here ? this.landed + elapsed : 0
      this.siege.slow = this.held !== null
      this.siege.hidden = !this.here
      for (const happening of this.siege.update(dt)) this.happen(happening)
      this.pause = Math.max(0, this.pause - dt)
      if (this.siege.choosing && !this.choosing && this.pause === 0) this.offer()
      this.siege.patient = this.shown.length > 0
      this.arrivals()
      this.stood = this.siege.untouched && this.here && !this.held ? this.stood + elapsed : 0
      this.checkBig()
      if (this.reading > 0) {
        this.reading -= elapsed
        if (this.reading <= 0) this.tell(null)
      }
    }
    this.script.update(dt)
    for (const foe of this.foes) this.moveFoe(foe, dt)
    this.foes = this.foes.filter((foe) => foe.state !== 'gone')
    for (const archer of this.archers) this.moveArcher(archer, dt, elapsed)
    this.guards.forEach((guard, i) => this.moveGuard(guard, i, dt))
    this.stands.forEach(({ ring, glow }, i) => {
      const open = this.phase === 'play' && this.held !== null
      const pointed = this.aim === i
      glow.color.set(open ? '#ffd23f' : '#fff3d6')
      ring.scale.setScalar(open ? (pointed ? 1.35 : 1.12 + Math.sin(this.time * 6) * 0.07) : 1)
    })
    this.effects.update(dt)
    this.placeCamera()
    this.stage.update(elapsed, 5)
  }

  /** Anybody who has just come into sight. */
  private arrivals() {
    if (this.pause > 0 || this.siege.over) return
    for (const walker of this.siege.walkers) {
      if (walker.state !== 'march' || this.foes.some((foe) => foe.walker === walker)) continue
      const at = this.layout.at(walker.at)
      if (!at) continue
      const { king } = walker
      const label = new Label(king ? 'boss' : 'foe', king ? 2.5 : 2)
      this.labels.add(label.sprite)
      const crew = BUNCH[walker.size].map(([back, side]) => ({
        // Never by number, so that it has to be read (UX-209).
        figure: king ? dressBrute(this.art, true) : dressFoe(this.art, this.dressed++),
        ...at,
        y: 0,
        back,
        side,
        wait: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        gone: false,
      }))
      this.foes.push({
        walker,
        crew,
        label,
        shown: walker.left,
        x: at.x,
        z: at.z,
        state: 'march',
        time: 0,
        swell: 0,
        last: { from: 0, off: 0 },
      })
      this.effects.poof(at.x, 0.8, at.z, king ? 2 : 1.4)
      if (king) {
        this.stage.shake(0.3)
        sfx.giant()
      } else sfx.pop()
    }
  }

  private checkBig() {
    const { siege } = this
    // It doesn't light up for the moment before the right archers set the gang off by themselves.
    const settled = this.landed > SETTLE + 0.1
    const big = siege.choosing ? 'away' : this.waiting && settled ? 'go' : 'off'
    if (big !== this.big) this.events.big(big)
    this.big = big
  }

  private moveFoe(foe: Foe, dt: number) {
    const { walker, crew, label } = foe
    const { king } = walker
    const size = king ? SIZE.king : SIZE.foe
    foe.time += dt
    foe.swell = Math.max(0, foe.swell - dt * 3)
    if (foe.state === 'raid' && foe.time > 0.55) {
      const lost = this.phase === 'lost' || this.phase === 'over'
      foe.state = lost ? 'dance' : 'gone'
      if (!lost) this.effects.poof(foe.x, 0.8, foe.z, 1.5)
    }
    for (const bones of crew) if (!bones.gone) this.moveBones(foe, bones, size, dt)
    if (crew.every(({ gone }) => gone)) foe.state = 'gone'
    if (foe.state === 'gone') {
      this.labels.remove(label.sprite)
      return
    }
    const at = this.layout.at(walker.at)
    if (at && foe.state === 'march') Object.assign(foe, { x: at.x, z: at.z })
    label.sprite.visible = this.phase === 'play' && (foe.state === 'march' || foe.state === 'raid')
    if (label.sprite.visible)
      label.show(String(foe.shown), foe.x, TALL * size + (king ? 0.4 : 0.1), foe.z, (1 + foe.swell * 0.5) * this.zoom)
  }

  private moveBones(foe: Foe, bones: Bones, size: number, dt: number) {
    const { figure } = bones
    const i = foe.crew.indexOf(bones)
    if (foe.state === 'march') {
      const at = this.layout.at(foe.walker.at - bones.back)
      // Still climbing out.
      if (!at) return
      const before = { x: bones.x, z: bones.z }
      bones.yaw += Math.atan2(Math.sin(at.yaw - bones.yaw), Math.cos(at.yaw - bones.yaw)) * Math.min(1, dt * 10)
      bones.x = at.x + Math.cos(bones.yaw) * bones.side
      bones.z = at.z - Math.sin(bones.yaw) * bones.side
      const speed = Math.hypot(bones.x - before.x, bones.z - before.z) / Math.max(dt, 0.001)
      const busy = (figure.playing === 'hit' || figure.playing === 'taunt') && figure.progress < 0.8
      if (!busy) {
        if (speed > 0.02) figure.play('run', { fade: 0.2, speed: 0.12 + speed * 0.27 })
        else figure.play((foe.walker.gang + i) % 2 ? 'bored' : 'idle', { fade: 0.2 })
      }
    } else if (foe.state === 'flying' && foe.time > bones.wait) {
      bones.x += bones.vx * dt
      bones.y += bones.vy * dt
      bones.z += bones.vz * dt
      bones.vy -= 17 * dt
      figure.play('air', { fade: 0.05, speed: 3 })
      figure.tumble = -(foe.time - bones.wait) * 11
      if (bones.y < -3) {
        this.effects.splash(bones.x, bones.z)
        sfx.splash()
        bones.gone = true
        return
      }
    } else if (foe.state === 'dance') {
      bones.yaw = 0
      figure.play('taunt', { fade: 0.15 })
    } else if (foe.state === 'gone') return
    figure.x = bones.x
    figure.y = bones.y
    figure.z = bones.z
    figure.yaw = bones.yaw
    figure.scale = size * (foe.state === 'march' ? Math.min(1, 0.2 + foe.time * 4) : 1)
    figure.update(dt)
    this.lineUp[foe.walker.king ? 'brute' : 'foe'].push(figure)
  }

  /** They're bigger once they're gold. */
  private size({ gold, glory }: Archer) {
    // Springs up past the new size, then settles.
    const t = Math.min(1, glory / 0.5)
    return SIZE.archer * (1 + (gold ? GROW * (t + Math.sin(t * Math.PI) * 1.6) : 0))
  }

  private tall(archer: Archer) {
    return TALL * SIZE.archer * (1 + (archer.gold ? GROW : 0))
  }

  private moveArcher(archer: Archer, dt: number, elapsed: number) {
    const { figure, going } = archer
    archer.glory += elapsed
    const offered = this.choosing && this.siege.offers.includes(archer.n)
    const picked = this.held === archer
    archer.shot += dt
    archer.swell = Math.max(0, archer.swell - elapsed * 4)
    const playing = this.phase === 'play'
    const floor = playing ? this.floor(archer) : 0
    const { pressed, finger } = this
    if (picked && pressed?.moved && finger) {
      const at = this.stage.onGround(finger.x, finger.y - LIFT)
      if (at) {
        const quick = 1 - Math.exp(-elapsed * 22)
        archer.x += (at.x - archer.x) * quick
        archer.z += (at.z - archer.z) * quick
      }
      archer.y += (1 - archer.y) * Math.min(1, elapsed * 14)
      archer.hop = null
      figure.play('air', { fade: 0.1, speed: 1.2 })
    } else if (archer.hop) {
      archer.hop.time += elapsed
      const t = Math.min(1, archer.hop.time / 0.38)
      const { from } = archer.hop
      archer.x = from.x + (going.x - from.x) * t
      archer.z = from.z + (going.z - from.z) * t
      archer.y = from.y + (floor - from.y) * t + Math.sin(t * Math.PI) * 2.2
      figure.tumble = t * Math.PI * 2
      figure.play('air', { fade: 0.05, speed: 2 })
      if (t === 1) {
        archer.hop = null
        figure.tumble = 0
        this.effects.dust(archer.x, archer.y, archer.z, 6, 1.1)
      }
    } else {
      archer.x = going.x
      archer.z = going.z
      const showing = archer.glory < GLORY
      const spring = offered ? Math.abs(Math.sin(this.time * 4 + going.x)) * 0.4 : 0
      archer.y = floor + (picked ? Math.abs(Math.sin(this.time * 7)) * 0.45 : spring)
      if (showing) archer.y += Math.sin((archer.glory / GLORY) * Math.PI) * 1.4
      const posted = playing && this.isPosted(archer)
      if (showing) {
        archer.yaw = (archer.glory / GLORY) ** 0.6 * Math.PI * 6
        figure.play('cheer', { fade: 0.1 })
      } else if (posted) {
        const mark = this.layout.marks[this.siege.posts.indexOf(archer.n)]
        const foe = this.foes.find(
          (each) => each.state === 'march' && Math.hypot(each.x - mark.x, each.z - mark.z) < 3.4,
        )
        const to = foe && !foe.shown ? mark : (foe ?? mark)
        const yaw = Math.atan2(to.x - archer.x, to.z - archer.z)
        archer.yaw += Math.atan2(Math.sin(yaw - archer.yaw), Math.cos(yaw - archer.yaw)) * Math.min(1, dt * 9)
        if (archer.shot > 0.55) figure.play(this.siege.marching ? 'aim' : 'idle', { fade: 0.2 })
      } else {
        archer.yaw += (0 - archer.yaw) * Math.min(1, dt * 9)
        const happy = this.flaunting > 0 || this.phase === 'won' || (this.phase === 'over' && this.siege.over === 'won')
        figure.play(happy ? 'cheer' : 'idle', { fade: 0.2 })
      }
    }
    figure.x = archer.x
    figure.y = archer.y
    figure.z = archer.z
    figure.yaw = archer.yaw
    figure.scale = this.size(archer) * (picked ? 1.12 : 1)
    figure.update(elapsed)
    // Out of the way after losing, so that the skeletons can be seen laughing.
    const lost = this.phase === 'lost' || (this.phase === 'over' && this.siege.over === 'lost')
    if (!lost || this.isPosted(archer)) this.lineUp.knight.push(figure)
    archer.label.kind = picked ? 'picked' : 'friend'
    archer.label.sprite.visible = playing
    if (playing)
      archer.label.show(
        String(archer.n),
        archer.x,
        archer.y + this.tall(archer),
        archer.z,
        ((picked ? 1.2 : 1) + archer.swell * 0.25) * this.zoom,
      )
    archer.offer.sprite.visible = playing && offered
    if (offered) {
      // Beside their number. Over the corner on a small screen, clear of whoever is next.
      const tight = this.zoom > 1.15
      const [right, up, size] = tight ? [0.95, 0.85, 0.6] : [1.35, 0, 1]
      archer.offer.show(
        '',
        archer.x + right * this.zoom,
        archer.y + this.tall(archer) + up * this.zoom,
        archer.z,
        size * (1 + Math.sin(this.time * 6) * 0.07) * this.zoom,
      )
    }
    // Gold never stops twinkling.
    if (archer.gold && !picked && Math.random() < elapsed * 5)
      this.effects.sparkle(archer.x, archer.y + 1.5, archer.z, 1, 1.4, ['#ffd23f'])
  }

  private moveGuard(guard: Guard, i: number, dt: number) {
    const { figure } = guard
    guard.time += dt
    if (guard.state === 'gone') return
    if (guard.state === 'flying') {
      const { keep } = this.layout
      guard.x += Math.sign(keep.x - guard.x || 1) * 5 * dt
      guard.z += 4 * dt
      guard.y = 10 * guard.time - 9 * guard.time ** 2
      figure.tumble = guard.time * 9
      figure.play('air', { fade: 0.05, speed: 3 })
      if (guard.y < -3) guard.state = 'gone'
    } else {
      Object.assign(guard, this.layout.guards[i])
      const end = this.layout.at(this.siege.marks.at(-1)! + 3)!
      figure.yaw = Math.atan2(end.x - guard.x, end.z - guard.z)
      figure.play(this.phase === 'won' ? 'cheer' : 'idle', { fade: 0.25 })
    }
    figure.x = guard.x
    figure.y = guard.y
    figure.z = guard.z
    figure.scale = SIZE.guard
    figure.update(dt)
    this.lineUp.knight.push(figure)
  }

  // ---- Drawing ----

  /** Fits the whole path between the buttons, on any screen. */
  private fit() {
    const { innerWidth: width, innerHeight: height } = window
    const key = `${this.built} ${width} ${height}`
    const { view, layout, stage } = this
    if (view.key !== key) {
      const { upright, sideways } = stage
      const all: Spot[] = [
        // They walk on from the side of an upright screen.
        ...(upright ? layout.path.filter(({ x }) => Math.abs(x) < 4.8) : layout.path).flatMap(({ x, z }) => [
          { x, y: 0, z },
          { x, y: 4.9, z },
        ]),
        ...layout.bench.flatMap(({ x, z }) => [
          { x: x - 1, y: 0, z: z + 0.9 },
          { x: x + 1, y: 4.9, z },
        ]),
        { ...layout.keep, y: 2 },
      ]
      if (upright) all.push({ x: 4.4, y: 0, z: 0 }, { x: -4.4, y: 0, z: 0 })
      const clear = upright
        ? { top: 164, right: 6, bottom: 8, left: 6 }
        : sideways
          ? { top: 82, right: 70, bottom: 6, left: 70 }
          : { top: 92, right: 110, bottom: 24, left: 90 }
      const { from, to } = frame(all, { fov: stage.camera.fov, width, height }, upright ? 1.02 : 0.92, clear)
      Object.assign(view, { key, from, to })
      const away = Math.hypot(...from.map((n, i) => n - to[i]))
      const pixels = height / (2 * away * Math.tan((stage.camera.fov / 2) * THREE.MathUtils.DEG2RAD))
      this.zoom = Math.max(1, LEGIBLE / (1.75 * pixels))
    }
    stage.look(view.from, view.to)
  }

  private placeCamera() {
    const { stage } = this
    const { upright, sideways } = stage
    /** How much shorter this screen is than a tall phone. */
    const short = Math.max(0, stage.camera.aspect - 0.47) * 22
    if (this.phase === 'play') this.fit()
    else if (this.phase === 'title' || this.phase === 'won' || (this.phase === 'over' && this.siege.over === 'won')) {
      const beside = sideways && this.phase !== 'title' ? 3 : 0
      const close = this.admiring ? 0.85 : 1
      const back = (upright ? 12.5 + short : 11) * close
      const sway = this.phase === 'title' ? Math.sin(this.time * 0.3) * 1.2 : 0
      stage.look([beside + sway, 3, 7.5 + back], [beside, upright ? 1.7 - short * 0.2 : 1.3, 7.5])
    } else {
      // At the gate, to see who's laughing.
      const { x, z } = this.layout.at(99)!
      const beside = sideways ? 3.5 : 0
      const back = upright ? 10 + short : 8.5
      stage.look([x + beside, 4.5, z + back], [x + beside, upright ? 0.4 : 1, z])
    }
  }

  render() {
    const { stage } = this
    this.art.draw(this.lineUp)
    this.effects.draw(stage.camera)
    this.outdoors.update(this.time, stage.from, stage.to)
    stage.render()
  }
}
