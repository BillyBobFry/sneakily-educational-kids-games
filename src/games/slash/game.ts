import * as THREE from 'three'
import { sfx, speak } from '../../audio'
import { seeded } from '../../random'
import { words } from '../../settings'
import { emptyLineUp, type Art, type Wanted } from '../../world/art'
import { Effects } from '../../world/effects'
import type { Figure } from '../../world/figure'
import { buildIsland } from '../../world/island'
import { Label } from '../../world/label'
import { colours, skins } from '../../world/looks'
import { Outdoors } from '../../world/outdoors'
import { dressBrute, dressFoe } from '../../world/skeletons'
import { Stage } from '../../world/stage'
import { gust, HOP, judge, levelAt, nextNumber, pace, solvable, starsFor, sum, targetAt, type Level } from './horde'
import { SLASHES, type Prize } from './prizes'
import { levels, progress, won } from './progress'
import { Trail, type Point } from './trail'

export const wanted: Wanted = { characters: ['knight', 'foe', 'brute'], scenery: ['forest'] }

export type Phase = 'title' | 'fight' | 'won' | 'lost' | 'over'
export type Ending = { won: true; stars: number; levelUp: boolean; prize?: Prize } | { won: false; left: number }

interface Events {
  phase: (phase: Phase) => void
  /** The number to make has changed. */
  goal: (target: number) => void
  /** How much the king has left, from 0 to 1. */
  health: (fraction: number) => void
  over: (ending: Ending) => void
}

interface Foe extends Point {
  n: number
  figure: Figure
  label: Label
  /** Which column it marches down. */
  lane: number
  /** `marked` is waiting for the sword, and `thrown` is on the way to the king. */
  state: 'march' | 'marked' | 'thrown' | 'flying' | 'raid' | 'gone'
  time: number
  age: number
  from: Point
  /** How far there still is to hop. */
  hop: number
  vx: number
  vy: number
  vz: number
  swell: number
}
interface Guard extends Point {
  figure: Figure
  home: Point
  state: 'here' | 'flying' | 'gone'
  time: number
  yaw: number
}
/** A finger on the screen. */
interface Press {
  x: number
  y: number
  /** Who it landed on, and whether they were already chosen. */
  foe?: Foe
  was: boolean
  /** Far enough to be a swipe and not a tap. */
  moved: boolean
  /** Everybody this swipe has been through. */
  caught: Foe[]
  /** The swipe is lost, so the rest of it does nothing. */
  spent: boolean
}
interface Strike {
  foes: Foe[]
  at: number
  time: number
  from: Point
}

const RADIUS = 13
const LANES = 4
/** Where they climb out, where the knights stand, and where the king does. */
const FAR = -6
const LINE = 6.2
const KING: Point = { x: 0, y: 0, z: -10 }
/** The least room between two in the same column. */
const ROOM = 2.5
const SIZE = 1.2
/** How high up the numbers are. */
const TALL = 2.4
/** How far from the knights a hop has to stop. */
const LAST = 0.8
/** Seconds to dash from one skeleton to the next. */
const DASH = 0.12
/** Seconds of seeing stars after going over. */
const DIZZY = 1.4
/** How far down the page the king's number has to stay, to be clear of the buttons. */
const TOP = 138
/** Moving less than this many pixels is a tap. */
const TAP = 14

const chest = ({ x, y, z }: Point): Point => ({ x, y: y + 1.1 * SIZE, z })

export class SlashGame {
  phase: Phase = 'title'
  readonly stage: Stage
  level!: Level
  foes: Foe[] = []
  /** Who the sword is going through, in order. */
  chain: Foe[] = []
  target = 0
  health = 0

  private art!: Art
  private outdoors!: Outdoors
  private effects!: Effects
  private readonly trail = new Trail()
  private readonly labels = new THREE.Group()
  private readonly myLabel = new Label('me', 2)
  private readonly kingLabel = new Label('boss', 2.8)
  private guards: Guard[] = []
  private king!: Figure
  private kingAt = { ...KING, vy: 0, gone: false, tumble: 0 }
  private lineUp = emptyLineUp()
  private readonly random = seeded(Math.floor(Math.random() * 1e9))

  private time = 0
  private freeze = 0
  /** Nothing marches until the player has made a move. */
  begun = false
  private nextFoe = 0
  /** They've just won something to wear. */
  private admiring = false
  private dressed = 0
  private strikes: Strike[] = []
  private returning: { time: number; from: Point } | null = null
  private dizzy = 0
  /** The total that was too many, for as long as the knight sees stars. */
  private spilt = 0
  private swell = 0
  private kingSwell = 0
  /** How many times in a row the king has won. The skeletons are then a little slower. */
  private losses = 0
  private ended = 0
  private last: { x: number; y: number } | null = null
  private pressed: Press | null = null

  constructor(
    canvas: HTMLCanvasElement,
    private readonly events: Events,
  ) {
    // Always wide enough for every column, however narrow the screen.
    this.stage = new Stage(canvas, (aspect) => {
      const fit = 2 * Math.atan(0.25 / aspect) * THREE.MathUtils.RAD2DEG
      return Math.max(38, Math.min(66, fit))
    })
  }

  useArt(art: Art) {
    const { scene, renderer } = this.stage
    this.art = art
    this.outdoors = new Outdoors(scene, renderer, art)
    buildIsland(this.outdoors, art, seeded(9), { radius: RADIUS, sky: 'sunset' })
    this.effects = new Effects(words().slash.pow, art.props)
    scene.add(art.group, this.effects.group, this.trail.group, this.labels)
    this.toTitle()
    this.placeCamera()
    this.stage.cut()
  }

  // ---- Starting and finishing ----

  private newRound() {
    this.level = levelAt(levels.current())
    this.health = this.level.health
    this.target = targetAt(this.level, this.health)
    this.foes = []
    this.chain = []
    this.strikes = []
    this.returning = this.last = this.pressed = null
    this.begun = false
    this.dizzy = this.swell = this.kingSwell = 0
    this.nextFoe = 1
    this.labels.clear()
    this.labels.add(this.myLabel.sprite, this.kingLabel.sprite)

    this.admiring = false
    this.guards = [0, -1.9, 1.9].map((x, i) => {
      const figure = this.art.figure('knight').play('idle')
      const home = { x, y: 0, z: LINE + (i ? 2.1 : 1.6) }
      return { ...home, home, figure, state: 'here' as const, time: 0, yaw: Math.PI }
    })
    this.dress()
    this.king = dressBrute(this.art, true)
    this.kingAt = { ...KING, vy: 0, gone: false, tumble: 0 }

    if (this.learning) {
      // The only two there are make the number, so there's nothing to get wrong.
      this.addFoe(2, 1, -0.5)
      this.addFoe(3, 2, 0.8)
    } else {
      const lanes = [1, 2, 0, 3]
      lanes.forEach((lane, i) => this.addFoe(this.pickNumber(), lane, 0.6 - i * 1.3))
    }
    this.events.goal(this.target)
    this.events.health(1)
  }

  /** Puts on whatever the player has chosen. The other two are plain, so that theirs stands out. */
  dress() {
    const { colour, skin } = progress
    this.guards.forEach(({ figure }, i) => {
      const { helmet, sword } = i ? { helmet: 0, sword: 0 } : progress
      const gear = ['cape', 'tabard', 'skirt', 'shield0', `helmet${helmet}`, `crest${helmet}`, `sword${sword}`]
      figure.wearing = new Set(['body', ...gear])
      figure.team.set(colours[(colour + i) % colours.length])
      figure.skin.set(skins[(skin + i) % skins.length])
    })
    this.trail.colour = SLASHES[progress.sword] ?? SLASHES[0]
  }

  /** The very first round, where a hand shows what to do. */
  get learning() {
    return levels.current() === 0 && progress.wins === 0
  }

  private go(phase: Phase) {
    this.phase = phase
    this.events.phase(phase)
  }

  toTitle() {
    this.newRound()
    this.go('title')
  }

  play() {
    this.go('fight')
    sfx.bugle()
    speak(words().slash.say.start(this.target))
  }

  next() {
    this.newRound()
    this.play()
  }

  // ---- Who's marching ----

  /** Goes up from 1 each time the king wins. */
  private get ease() {
    return 1 + Math.min(3, this.losses) * 0.15
  }

  private get marching() {
    return this.foes.filter((foe) => foe.state === 'march').toSorted((a, b) => b.z - a.z)
  }

  private pickNumber() {
    const numbers = this.marching.map((foe) => foe.n)
    return nextNumber(numbers, this.target, this.level, this.random)
  }

  private laneX(lane: number) {
    // On a wide screen the king's number and the goal are in the middle, so they keep to the sides (UX-206).
    const [inner, outer] = this.stage.upright ? [1.4, 3.6] : [4, 7.2]
    return (lane < LANES / 2 ? -1 : 1) * (lane === 0 || lane === LANES - 1 ? outer : inner)
  }

  private addFoe(n: number, lane: number, z: number) {
    const label = new Label('foe', 1.8)
    this.labels.add(label.sprite)
    const at = { x: this.laneX(lane), y: 0, z }
    this.foes.push({
      ...at,
      n,
      lane,
      label,
      // Never by number, so that it has to be read (UX-209).
      figure: dressFoe(this.art, this.dressed++),
      state: 'march',
      time: Math.random() * 6,
      age: this.begun ? 0 : 5,
      from: at,
      hop: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      swell: 0,
    })
    return at
  }

  private arrivals(dt: number) {
    if (!this.begun) return
    const { marching } = this
    this.nextFoe -= dt
    // Quicker when there's nothing useful to do, so that nobody is left waiting.
    const numbers = marching.map((foe) => foe.n)
    const stuck = !solvable(numbers, this.target, this.level.size)
    if (marching.length < this.level.few || stuck) this.nextFoe = Math.min(this.nextFoe, 0.7)
    // One more than usual if that's who they need.
    if (this.nextFoe > 0 || (marching.length >= this.level.crowd && !stuck)) return
    const free = Array.from({ length: LANES }, (_, lane) => lane).filter((lane) =>
      marching.every((foe) => foe.lane !== lane || foe.z > FAR + ROOM),
    )
    if (!free.length) return
    const lane = free[Math.floor(this.random() * free.length)]
    const { x, z } = this.addFoe(this.pickNumber(), lane, FAR + this.random() * 0.6)
    this.effects.poof(x, 0.8, z, 1.1)
    sfx.pop()
    // Fewer of them after losing, as well as slower.
    this.nextFoe = this.level.every * this.ease
  }

  /** Moves everybody back, without squashing them together. */
  private blowBack(far: number) {
    if (far <= 0) return
    sfx.whoosh()
    for (let lane = 0; lane < LANES; lane++) {
      let least = FAR - 0.5
      // Whoever is furthest back goes first.
      for (const foe of this.marching.toReversed()) {
        if (foe.lane !== lane) continue
        foe.hop = Math.min(0, Math.max(foe.z - far, least) - foe.z)
        least = foe.z + foe.hop + ROOM
        this.effects.dust(foe.x, 0, foe.z, 5, 1.2)
      }
    }
  }

  private moveFoe(foe: Foe, dt: number) {
    const { figure } = foe
    foe.time += dt
    foe.age += dt
    foe.swell = Math.max(0, foe.swell - dt * 4)
    let lift = 0
    if (foe.state === 'march') {
      if (this.begun && this.phase === 'fight') {
        const hop = Math.abs(foe.hop) < 0.02 ? foe.hop : foe.hop * (1 - Math.exp(-dt * 7))
        foe.hop -= hop
        lift = Math.min(0.7, Math.abs(foe.hop) * 0.6)
        // Nobody walks through whoever is in front.
        const ahead = this.foes.filter((other) => other.state === 'march' && other.lane === foe.lane && other.z > foe.z)
        const limit = Math.min(...ahead.map((other) => other.z - ROOM * 0.8), LINE + 1)
        const slow = pace((foe.z - FAR) / (LINE - FAR))
        const step = (this.level.speed / this.ease) * slow * dt
        foe.z = Math.max(foe.z + Math.min(0, hop), Math.min(limit, foe.z + hop + step))
        figure.play('run', { fade: 0.2, speed: 0.25 + 0.3 * slow })
      } else figure.play(foe.n % 2 ? 'bored' : 'idle', { fade: 0.2 })
      foe.x += (this.laneX(foe.lane) - foe.x) * Math.min(1, dt * 6)
      if (foe.z >= LINE) this.raid(foe)
    } else if (foe.state === 'marked') figure.play('flinch', { fade: 0.1 })
    else if (foe.state === 'thrown') this.throwAtKing(foe)
    else if (foe.state === 'flying') this.fly(foe, dt)
    else if (foe.state === 'raid' && foe.time > 0.5) {
      this.effects.poof(foe.x, 0.8, foe.z, 1.2)
      foe.state = 'gone'
    }
    if (foe.state === 'gone') {
      this.labels.remove(foe.label.sprite)
      return
    }
    figure.x = foe.x
    figure.y = foe.y + lift
    figure.z = foe.z
    figure.yaw = 0
    figure.scale = SIZE * Math.min(1, 0.2 + foe.age * 4)
    figure.update(dt)
    this.lineUp.foe.push(figure)
    const chosen = foe.state === 'marked' || this.chain.includes(foe)
    foe.label.kind = chosen ? 'chosen' : 'foe'
    foe.label.sprite.visible = this.phase === 'fight' && (foe.state === 'march' || foe.state === 'marked')
    if (foe.label.sprite.visible)
      foe.label.show(String(foe.n), foe.x, foe.y + lift + TALL * SIZE, foe.z, (chosen ? 1.18 : 1) + foe.swell * 0.35)
  }

  private fly(foe: Foe, dt: number) {
    foe.x += foe.vx * dt
    foe.y += foe.vy * dt
    foe.z += foe.vz * dt
    foe.vy -= 17 * dt
    foe.figure.play('air', { fade: 0.05, speed: 3 })
    foe.figure.tumble = -foe.time * 10
    if (foe.y > -3) return
    this.effects.splash(foe.x, foe.z)
    sfx.splash()
    foe.state = 'gone'
  }

  // ---- Choosing ----

  /** Whoever is under a spot on the page, if anyone is close enough. */
  private under(at: { x: number; y: number }, reach: number) {
    let best: Foe | undefined
    let least = Infinity
    for (const foe of this.marching) {
      const top = foe.y + TALL * SIZE
      const label = this.stage.onPage(foe.x, top, foe.z)
      const body = this.stage.onPage(foe.x, foe.y + 0.9, foe.z)
      const side = this.stage.onPage(foe.x + 1, top, foe.z)
      const far = Math.min(Math.hypot(label.x - at.x, label.y - at.y), Math.hypot(body.x - at.x, body.y - at.y))
      // Never smaller than a fingertip.
      if (far < least && far < Math.max(24, (side.x - label.x) * reach)) {
        best = foe
        least = far
      }
    }
    return best
  }

  point(at: { x: number; y: number } | null) {
    const { pressed } = this
    if (!at) {
      this.pressed = this.last = null
      if (!pressed || pressed.spent) return
      // Tapping somebody again lets them go, and so does tapping the ground.
      if (!pressed.moved && !pressed.foe) this.letGo()
      else if (!pressed.moved && pressed.was) this.unchoose(pressed.foe!)
      // A swipe has to make the number exactly, or it's over. Taps can carry on adding up.
      else if (!this.slash() && pressed.caught.length > 1) this.letGo()
      return
    }
    if (!pressed) {
      const foe = this.under(at, 1.05)
      const was = !!foe && this.chain.includes(foe)
      this.pressed = { ...at, foe, was, moved: false, caught: foe ? [foe] : [], spent: this.dizzy > 0 }
      this.last = at
      if (foe) this.choose(foe)
      return
    }
    if (Math.hypot(at.x - pressed.x, at.y - pressed.y) > TAP) pressed.moved = true
    if (!pressed.moved || pressed.spent) return
    // Looks all along the way, because a quick finger jumps.
    const from = this.last ?? at
    const steps = Math.max(1, Math.ceil(Math.hypot(at.x - from.x, at.y - from.y) / 8))
    for (let i = 1; i <= steps; i++) {
      const t = i / steps
      const foe = this.under({ x: from.x + (at.x - from.x) * t, y: from.y + (at.y - from.y) * t }, 0.62)
      if (!foe || pressed.caught.includes(foe)) continue
      // A swipe is only what it goes through, not what was tapped before it.
      if (pressed.caught.length === 1) this.chain = this.chain.filter((other) => pressed.caught.includes(other))
      pressed.caught.push(foe)
      this.choose(foe)
      if (this.dizzy > 0) break
    }
    this.last = at
  }

  /** For a keyboard: the nearest one with this number. */
  pickByNumber(n: number) {
    const foe = this.marching.find((other) => other.n === n && !this.chain.includes(other))
    if (!foe) return
    this.choose(foe)
    this.slash()
  }

  /** Everybody's number, for a keyboard to pick from. */
  get numbers() {
    return this.marching.map((foe) => foe.n)
  }

  letGo() {
    if (!this.chain.length) return
    this.chain = []
    sfx.leave()
  }

  private unchoose(foe: Foe) {
    if (!this.chain.includes(foe)) return
    this.chain = this.chain.filter((other) => other !== foe)
    sfx.leave()
  }

  private choose(foe: Foe) {
    if (this.phase !== 'fight' || this.dizzy > 0 || foe.state !== 'march' || this.chain.includes(foe)) return
    this.begun = true
    this.chain.push(foe)
    foe.swell = this.swell = 1
    sfx.join(this.chain.length)
    const total = this.total
    if (judge(total, this.target) === 'over') this.spill(total)
    else speak(words().slash.say.count(total))
  }

  private get total() {
    return sum(this.chain.map((foe) => foe.n))
  }

  /** Swings the sword, if what's chosen makes the number exactly. Says whether it did. */
  private slash() {
    const { chain } = this
    if (this.phase !== 'fight' || judge(this.total, this.target) !== 'made') return false
    speak(words().slash.say.made(chain.map((foe) => foe.n)))
    this.strikes.push({ foes: chain, at: 0, time: 0, from: { ...this.guards[0] } })
    for (const foe of chain) foe.state = 'marked'
    this.endStroke()
    return true
  }

  /** The sword stops here, however far the finger goes on. */
  private endStroke() {
    this.chain = []
    if (this.pressed) this.pressed.spent = true
  }

  /** Too many. The sword bounces off, and they all hop closer. */
  private spill(total: number) {
    this.spilt = total
    this.dizzy = DIZZY
    for (const foe of this.marching) {
      const slashed = this.chain.includes(foe)
      // Never all the way, so there's always time to put it right.
      foe.hop = Math.max(0, Math.min(slashed ? HOP.slashed : HOP.others, LINE - LAST - foe.z))
      if (slashed) this.effects.impact(foe.x, 1.4, foe.z, 1)
    }
    this.endStroke()
    this.stage.shake(0.15)
    this.king.play('taunt', { loop: false, restart: true, fade: 0.1 })
    sfx.clang()
    sfx.laugh()
    speak(words().slash.say.over(total))
  }

  // ---- Fighting ----

  private strike(dt: number) {
    const [hero] = this.guards
    const strike = this.strikes[0]
    if (hero.state !== 'here') return
    if (!strike) {
      this.goHome(hero, dt)
      return
    }
    if (strike.at === 0 && strike.time === 0) strike.from = { x: hero.x, y: hero.y, z: hero.z }
    this.returning = null
    strike.time += dt
    const foe = strike.foes[strike.at]
    // Stops just short of each one.
    const to = { x: foe.x, y: 0, z: foe.z + 0.9 }
    const t = Math.min(1, strike.time / DASH)
    hero.x = strike.from.x + (to.x - strike.from.x) * t
    hero.z = strike.from.z + (to.z - strike.from.z) * t
    hero.y = Math.sin(t * Math.PI) * 0.5
    hero.yaw = Math.atan2(to.x - strike.from.x, to.z - strike.from.z)
    hero.figure.play(strike.at % 2 ? 'chop' : 'slash', { loop: false, fade: 0.03, speed: 2.6, from: 0.2 })
    this.effects.dust(hero.x, 0, hero.z, 1, 1.4)
    if (t < 1) return

    const last = strike.at === strike.foes.length - 1
    this.effects.slash(foe.x, 1.4, foe.z, 3.4)
    this.effects.impact(foe.x, 1.4, foe.z, 1.5)
    this.stage.shake(0.1)
    foe.figure.flash = 1
    foe.state = 'thrown'
    foe.time = 0
    foe.from = { x: foe.x, y: 0, z: foe.z }
    this.freeze = last ? 0.09 : 0.04
    sfx.clang()
    sfx.join(strike.at + 3)
    strike.from = { x: hero.x, y: 0, z: hero.z }
    strike.at++
    strike.time = 0.0001
    if (!last) return
    this.effects.pow(foe.x, 2.2, foe.z, 1.8 + strike.foes.length * 0.7)
    this.blowBack(gust(strike.foes.length))
    this.strikes.shift()
    this.returning = { time: 0, from: { x: hero.x, y: 0, z: hero.z } }
  }

  /** Somersaults back to the others. */
  private goHome(hero: Guard, dt: number) {
    const back = this.returning
    if (!back) return
    back.time += dt
    const t = Math.min(1, Math.max(0, back.time - 0.15) / 0.4)
    hero.x = back.from.x + (hero.home.x - back.from.x) * t
    hero.z = back.from.z + (hero.home.z - back.from.z) * t
    hero.y = Math.sin(t * Math.PI) * 2.4
    hero.figure.tumble = t < 1 ? t * Math.PI * 2 : 0
    hero.yaw = Math.PI
    if (t < 1) return
    this.effects.dust(hero.x, 0, hero.z, 6, 1.2)
    this.returning = null
  }

  private throwAtKing(foe: Foe) {
    const t = Math.min(1, foe.time / 0.5)
    const { from } = foe
    foe.x = from.x + (KING.x - from.x) * t
    foe.z = from.z + (this.kingAt.z + 1 - from.z) * t
    foe.y = Math.sin(t * Math.PI) * 3.4 + t * 1.6
    foe.figure.play('air', { fade: 0.05, speed: 3 })
    foe.figure.tumble = -foe.time * 14
    if (t < 1) return
    // Bounces off him and into the sea.
    foe.state = 'flying'
    foe.time = 0
    foe.vx = (Math.random() < 0.5 ? -1 : 1) * (4 + Math.random() * 5)
    foe.vz = -7 - Math.random() * 3
    foe.vy = 9
    this.hitKing()
  }

  private hitKing() {
    if (this.phase !== 'fight') return
    this.health = Math.max(0, this.health - 1)
    this.events.health(this.health / this.level.health)
    this.king.flash = 1
    this.effects.impact(KING.x, 2.4, this.kingAt.z + 1, 2)
    this.stage.shake(0.18)
    sfx.crash(false)
    if (this.health === 0) {
      this.win()
      return
    }
    this.king.play('hit', { loop: false, restart: true, fade: 0.03, speed: 1.4 })
    const target = targetAt(this.level, this.health)
    if (target === this.target) return
    this.target = target
    this.kingSwell = 1
    this.events.goal(target)
    this.effects.sparkle(KING.x, 5, this.kingAt.z, 24, 2.4)
    sfx.giant()
    speak(words().slash.say.change(target))
  }

  /** One got through. */
  private raid(foe: Foe) {
    this.unchoose(foe)
    foe.state = 'raid'
    foe.time = 0
    foe.figure.play('chop', { loop: false, restart: true, fade: 0.05, speed: 1.8 })
    // The one in the middle is the last to go.
    const here = this.guards.filter((guard) => guard.state === 'here').toReversed()
    const guard = here.find((other) => other !== this.guards[0]) ?? here[0]
    if (!guard) return
    guard.state = 'flying'
    guard.time = 0
    this.effects.impact(guard.x, 1.3, guard.z, 1.8)
    this.effects.pow(guard.x, 1.9, guard.z, 2.6)
    this.stage.shake(0.3)
    this.freeze = 0.08
    sfx.crash(true)
    sfx.laugh()
    this.king.play('taunt', { loop: false, restart: true, fade: 0.1 })
    if (here.length === 1) this.lose()
    // Time to breathe before the next one.
    else this.blowBack(2.6)
  }

  private get left() {
    return this.guards.filter((guard) => guard.state === 'here').length
  }

  private win() {
    this.ended = this.time
    this.losses = 0
    this.endStroke()
    this.kingAt.gone = true
    this.kingAt.vy = 15
    this.freeze = 0.16
    this.effects.pow(KING.x, 3, this.kingAt.z, 5)
    this.effects.burst(KING.x, 3, this.kingAt.z, 90, 9)
    this.effects.burst(0, 1.5, LINE, 60, 7)
    sfx.crash(true)
    sfx.win()
    const lines = words().slash.won
    speak(lines[progress.wins % lines.length])
    for (const foe of this.foes) {
      if (foe.state !== 'march' && foe.state !== 'marked') continue
      Object.assign(foe, {
        state: 'flying',
        time: 0,
        vx: foe.x * 2 + Math.random() - 0.5,
        vz: -9,
        vy: 8 + Math.random() * 4,
      })
    }
    this.strikes = []
    this.returning = { time: 0, from: { ...this.guards[0] } }
    this.go('won')
  }

  private lose() {
    this.ended = this.time
    this.losses++
    this.endStroke()
    this.strikes = []
    // Out of the way, so that the king can be seen laughing.
    for (const foe of this.foes) {
      if (foe.state === 'thrown' || foe.state === 'flying') continue
      this.effects.poof(foe.x, 0.8, foe.z, 1.1)
      foe.state = 'gone'
      this.labels.remove(foe.label.sprite)
    }
    this.go('lost')
    speak(words().slash.say.left(this.health))
  }

  private finish() {
    const happy = this.phase === 'won'
    this.go('over')
    if (!happy) {
      this.events.over({ won: false, left: this.health })
      return
    }
    const { levelUp, prize } = won()
    if (prize) {
      this.admiring = true
      this.dress()
      const { x, z } = this.guards[0]
      this.effects.sparkle(x, 2.4, z, 40, 1.6)
      this.effects.burst(x, 3, z, 60, 6)
      speak(words().slash.say.prize(prize.name))
    }
    this.events.over({ won: true, stars: starsFor(this.left), levelUp, prize })
  }

  // ---- Every frame ----

  update(elapsed: number) {
    // Everything stops for a blink when the sword lands, which makes it feel heavier.
    this.freeze = Math.max(0, this.freeze - elapsed)
    const dt = this.freeze > 0 ? elapsed * 0.08 : elapsed
    this.time += dt
    this.dizzy = Math.max(0, this.dizzy - dt)
    this.swell = Math.max(0, this.swell - dt * 4)
    this.kingSwell = Math.max(0, this.kingSwell - dt * 1.2)
    this.lineUp = emptyLineUp()

    if (this.phase === 'fight') {
      this.strike(dt)
      this.arrivals(dt)
    } else if (this.returning) this.goHome(this.guards[0], dt)
    for (const foe of this.foes) this.moveFoe(foe, dt)
    this.foes = this.foes.filter((foe) => foe.state !== 'gone')
    this.guards.forEach((guard, i) => this.moveGuard(guard, i, dt))
    this.moveKing(dt)
    this.drawTrail()
    if ((this.phase === 'won' || this.phase === 'lost') && this.time - this.ended > 1.9) this.finish()
    this.effects.update(dt)
    this.placeCamera()
    this.stage.update(elapsed, 5)
  }

  private moveGuard(guard: Guard, i: number, dt: number) {
    const { figure } = guard
    guard.time += dt
    if (guard.state === 'gone') return
    if (guard.state === 'flying') {
      guard.x += (guard.home.x || 0.6) * 2.4 * dt
      guard.z += 5 * dt
      guard.y = 9 * guard.time - 9 * guard.time ** 2
      figure.tumble = guard.time * 9
      figure.play('air', { fade: 0.05, speed: 3 })
      if (guard.y < -3) {
        this.effects.splash(guard.x, guard.z)
        sfx.splash()
        guard.state = 'gone'
      }
    } else {
      const busy = i === 0 && (this.strikes.length > 0 || this.returning)
      if (this.phase === 'won' || (this.phase === 'over' && this.kingAt.gone)) {
        guard.yaw = 0
        if (!busy) figure.play('cheer', { fade: 0.2 })
      } else if (i === 0 && this.dizzy > 0) figure.play('dazed', { fade: 0.1 })
      else if (!busy) {
        guard.yaw = Math.PI
        figure.play('idle', { fade: 0.25 })
      }
      if (this.phase === 'title') guard.yaw = guard.home.x * 0.1
    }
    figure.x = guard.x
    figure.y = guard.y
    figure.z = guard.z
    figure.yaw = guard.yaw
    figure.scale = i ? 1.1 : 1.3
    figure.update(dt)
    this.lineUp.knight.push(figure)
    if (i) return
    // How much is in the slash so far.
    const total = this.dizzy > 0 ? this.spilt : sum((this.strikes[0]?.foes ?? this.chain).map((foe) => foe.n))
    const { sprite } = this.myLabel
    sprite.visible = this.phase === 'fight' && guard.state === 'here' && total > 0
    const wobble = this.dizzy > 0 ? Math.sin(this.time * 40) * 0.12 : 0
    if (!sprite.visible) return
    // On the grass in front, or beside them when the screen is wide, so that it never covers a skeleton.
    const { upright } = this.stage
    const x = guard.home.x + (upright ? 0 : 5) + wobble
    this.myLabel.show(
      String(total),
      x,
      upright ? 0.4 : 1.2,
      guard.home.z + (upright ? 2.6 : 0),
      1.25 + this.swell * 0.3,
    )
  }

  private moveKing(dt: number) {
    const { king, kingAt, stage } = this
    // Further forward when the screen is short, so that he isn't behind the buttons (UX-206).
    if (!kingAt.gone) kingAt.z = stage.upright ? KING.z : stage.sideways ? -4.6 : -7.4
    if (kingAt.gone) {
      kingAt.y += kingAt.vy * dt
      kingAt.z -= 9 * dt
      kingAt.vy -= 14 * dt
      king.tumble -= dt * 8
      king.play('air', { fade: 0.05, speed: 3 })
    } else if (this.phase === 'lost' || this.phase === 'over') king.play('taunt', { fade: 0.2 })
    else if (!['hit', 'taunt'].includes(king.playing) || king.progress >= 1) king.play('idle', { fade: 0.2 })
    king.x = kingAt.x
    king.y = kingAt.y
    king.z = kingAt.z
    king.yaw = 0
    king.scale = 2.3
    king.update(dt)
    if (kingAt.y > -8) this.lineUp.brute.push(king)
    this.kingLabel.sprite.visible = this.phase === 'fight'
    if (this.phase !== 'fight') return
    let up = 6.4
    // On a short screen it would be behind the buttons (UX-206).
    while (up > 1.5 && this.stage.onPage(kingAt.x, up, kingAt.z).y < TOP) up -= 0.1
    // Then it goes beside him, so that his face still shows.
    const side = up < 5 ? 2.3 : 0
    this.kingLabel.show(String(this.target), kingAt.x + side, up, kingAt.z, 1 + this.kingSwell * 0.7)
  }

  private drawTrail() {
    const lines = this.strikes.map(({ foes }) => foes.filter((foe) => foe.state === 'marked').map(chest))
    const line = this.chain.map(chest)
    // Follows the finger, until it's lifted.
    if (line.length && this.pressed?.moved && !this.pressed.spent && this.last) {
      const at = this.stage.onGround(this.last.x, this.last.y)
      if (at) line.push({ x: at.x, y: 0.3, z: at.z })
    }
    this.trail.show([...lines, line])
  }

  // ---- Drawing ----

  private placeCamera() {
    const { stage } = this
    const { upright, sideways } = stage
    // How much shorter this screen is than a tall phone, which leaves less room between the buttons.
    const short = Math.max(0, stage.camera.aspect - 0.47) * 22
    if (this.phase === 'title') {
      const back = upright ? 10 + short : 8.4
      stage.look([Math.sin(this.time * 0.3) * 1.2, 2.5, LINE + back], [0, upright ? 1.2 - short * 0.45 : 1.5, LINE])
    } else if (this.phase === 'fight') {
      if (upright) stage.look([0, 19 + short, 18 + short * 0.8], [0, 0, -short * 0.6])
      else stage.look([0, 23, 19], [0, 0, sideways ? -1.6 : -1])
    } else if (this.admiring) {
      // Right up close, to see what they've won.
      const { x, z } = this.guards[0].home
      const beside = sideways ? 1.9 : 0
      if (upright) stage.look([x, 2.6, z + 7.5 + short], [x, 0.4 - short * 0.3, z])
      else stage.look([x + beside, 2.6, z + 6.5], [x + beside, sideways ? 1.4 : 0.6, z])
    } else {
      // Close enough to see who's cheering, or laughing.
      const beside = sideways ? 4 : 0
      const happy = this.kingAt.gone
      const z = happy ? LINE + 1 : this.kingAt.z
      const out = upright ? 13 : 10
      stage.look([beside, 5.5, z + out], [beside, upright ? 0.4 : 1.4, z])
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
