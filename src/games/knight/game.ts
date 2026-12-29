import * as THREE from 'three'
import { sfx, speak } from '../../audio'
import { seeded } from '../../random'
import { words } from '../../settings'
import { emptyLineUp, type Art, type CharacterName, type Wanted } from '../../world/art'
import { Effects } from '../../world/effects'
import type { Figure } from '../../world/figure'
import { Outdoors } from '../../world/outdoors'
import { dressBrute, dressFoe } from '../../world/skeletons'
import { Stage } from '../../world/stage'
import {
  beaten,
  BOSS,
  chests,
  gain,
  nextTen,
  weakened,
  type Choice,
  clash,
  FIRST,
  guardFor,
  levelAt,
  missing,
  RADIUS,
  recruit,
  START,
  starsFor,
  stranger,
  type Level,
  type Prize,
  type Spot,
} from './arena'
import { Army, type Doing } from './army'
import { buildIsland } from '../../world/island'
import { Label } from '../../world/label'
import { Trails } from './trails'
import { levels, progress, won } from './progress'

/** `duel` is the boss jumping in, when his army is full. */
export type Phase = 'title' | 'fight' | 'duel' | 'won' | 'lost' | 'over'

export type Ending = { won: true; stars: number; levelUp: boolean } | { won: false; missing: number }

export interface Events {
  phase: (phase: Phase) => void
  /** The boss's number, and how close he is to attacking, from 0 to 1. */
  boss: (strength: number, full: number) => void
  over: (ending: Ending) => void
}

export const wanted: Wanted = {
  characters: ['knight', 'foe', 'brute'],
  scenery: ['forest'],
  things: ['box', 'horse'],
}

type Mood =
  /** Wandering about near home. */
  | 'roam'
  /** Has seen you, and is about to charge. A moment's warning. */
  | 'spot'
  | 'charge'
  /** Getting its breath back. */
  | 'tired'
  /** On the way to join the boss. */
  | 'march'

interface Foe {
  kind: CharacterName
  figure: Figure
  strength: number
  boss: boolean
  guard: boolean
  size: number
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  home: Spot
  state: 'alive' | 'flying' | 'gone'
  mood: Mood
  /** How long it has been in this mood, or in the air. */
  time: number
  age: number
  label: Label
  /** Bounces over anyone who needs stopping. */
  alert?: Label
  /** Can't be bumped into again until this runs out. */
  rest: number
}
interface Box extends Spot {
  prize: Prize
  /** What it said when it was opened or taken away. */
  words?: string
  mesh: THREE.Mesh
  label: Label
  state: 'shut' | 'open' | 'leaving'
  time: number
}
interface Float extends Spot {
  words: string
  label: Label
  y: number
  time: number
}

/** Seconds between one swing and the next. */
const SWING = 0.26
const RUN = 5.6
/** How far down the page the boss's number has to stay, to be clear of the buttons. */
const TOP = 134
/** Seconds between pairs of chests, and how long they stay. */
const CHESTS_EVERY = 11
const CHESTS_STAY = 9
/** Seconds before a skeleton nobody has fought gives up and goes. */
const PATIENCE = 11
/** Seconds to notice that the army is bigger than the boss, before being told. */
const NOTICE = 5
/** Stronger skeletons take more hits. */
const hits = (foe: Foe) => (foe.boss ? 7 : foe.strength < 4 ? 1 : foe.strength < 10 ? 2 : 3)

export class KnightGame {
  phase: Phase = 'title'
  readonly stage: Stage
  level!: Level
  strength = FIRST
  foes: Foe[] = []
  boxes: Box[] = []
  boss!: Foe
  readonly me = { ...START, y: 0, vx: 0, vz: 0, yaw: 0 }

  private art!: Art
  private outdoors!: Outdoors
  private effects!: Effects
  private army?: Army
  private readonly myLabel = new Label('me', 2)
  private readonly labels = new THREE.Group()
  private readonly things = new THREE.Group()
  private readonly floats: Float[] = []
  private readonly trails = new Trails()
  private lineUp = emptyLineUp()
  private readonly random = seeded(Math.floor(Math.random() * 1e9))

  private time = 0
  private freeze = 0
  /** Nothing marches or charges until the player has made a move. */
  private begun = false
  private played = 0
  private nextStranger = 0
  private nextRecruit = 0
  private nextChests = 0
  private lastChoice?: Choice
  /** How many times each kind of choice has been read out. */
  private readonly heard = new Map<Choice, number>()
  private nextCharge = 0
  /** How many times in a row the boss has won. His army then fills up more slowly. */
  private losses = 0
  /** How long the army has been bigger than the boss. */
  private ready = 0

  private shown = 0
  private shownTimer = 0
  private counted = 0
  private horsed = false
  private swell = 0
  /** Where new people run in from, or who sends them flying. */
  private from: Spot = START
  private aim: Spot | null = null
  private pointer: { x: number; y: number } | null = null
  private heldFor = 0
  private readonly keys = { x: 0, y: 0 }
  private battle: { foe: Foe; left: number; timer: number } | null = null
  private bumped: { time: number; vx: number; vz: number } | null = null
  private duel: { time: number; from: Spot; to: Spot } | null = null
  private ended = 0
  private footstep = 0

  constructor(
    canvas: HTMLCanvasElement,
    private readonly events: Events,
  ) {
    // Always wide enough to see who's either side, however narrow the screen.
    this.stage = new Stage(canvas, (aspect) => {
      const fit = 2 * Math.atan(0.36 / aspect) * THREE.MathUtils.RAD2DEG
      return Math.max(42, Math.min(76, fit))
    })
  }

  useArt(art: Art) {
    const { scene, renderer } = this.stage
    this.art = art
    this.outdoors = new Outdoors(scene, renderer, art)
    buildIsland(this.outdoors, art, seeded(4), { radius: RADIUS })
    this.effects = new Effects(words().knight.pow, art.props)
    scene.add(art.group, this.effects.group, this.things, this.trails.mesh, this.labels)
    this.toTitle()
    this.placeCamera(0)
    this.stage.cut()
  }

  // ---- Starting and finishing ----

  private newRound() {
    this.level = levelAt(levels.current())
    this.strength = this.shown = FIRST
    this.battle = this.bumped = this.aim = this.pointer = this.duel = null
    this.begun = false
    this.ready = 0
    this.played = this.counted = 0
    this.lastChoice = undefined
    this.nextStranger = 0
    this.nextRecruit = 1.5
    this.nextChests = 5
    this.nextCharge = 3
    Object.assign(this.me, START, { y: 0, vx: 0, vz: 0, yaw: Math.PI })

    this.army?.clear()
    this.things.clear()
    this.labels.clear()
    this.floats.length = 0
    this.labels.add(this.myLabel.sprite)
    this.boxes = []
    this.foes = []
    const helmet = progress.wins % this.art.choices('knight', 'helmet')
    const sword = progress.wins % this.art.choices('knight', 'sword')
    this.army = new Army(this.art, this.effects, this.things, helmet, sword)
    this.army.set(FIRST, this.me, true)

    this.boss = this.addFoe(this.level.boss, BOSS, { boss: true })
    while (this.crowd().length < this.level.crowd) this.addStranger()
    this.events.boss(this.boss.strength, 0)
  }

  private go(phase: Phase) {
    this.phase = phase
    this.events.phase(phase)
  }

  toTitle() {
    this.newRound()
    this.me.yaw = 0
    this.go('title')
  }

  play() {
    this.me.yaw = Math.PI
    this.go('fight')
    sfx.bugle()
    speak(words().knight.say.start(this.boss.strength))
  }

  next() {
    this.newRound()
    this.play()
  }

  // ---- Who turns up ----

  private addFoe(strength: number, { x, z }: Spot, { boss = false, guard = false, march = false } = {}): Foe {
    // The boss's own look the same as him, so it's clear whose side they're about to join.
    const label = new Label(boss ? 'boss' : march ? 'recruit' : 'foe', boss ? 2.8 : 1.75)
    const alert = march || boss ? new Label('alert', 1.5) : undefined
    this.labels.add(label.sprite)
    if (alert) this.labels.add(alert.sprite)
    const foe: Foe = {
      kind: boss ? 'brute' : 'foe',
      figure: boss ? dressBrute(this.art, true) : dressFoe(this.art, Math.floor(Math.random() * 9)),
      strength,
      boss,
      guard,
      // Not by strength, so that the number has to be read (UX-209).
      size: boss ? 2.2 : 1.3,
      x,
      z,
      y: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      home: { x, z },
      state: 'alive',
      mood: march ? 'march' : 'roam',
      time: Math.random() * 6,
      age: Math.random() * 5,
      label,
      alert,
      rest: 0,
    }
    this.foes.push(foe)
    return foe
  }

  private crowd() {
    return this.foes.filter((foe) => foe.state === 'alive' && !foe.boss && !foe.guard && foe.mood !== 'march')
  }

  private farFrom(spots: Spot[], room: number, reach = RADIUS - 1.6): Spot {
    let best: Spot = { x: 0, z: 0 }
    let most = -1
    for (let i = 0; i < 24; i++) {
      const a = this.random() * Math.PI * 2
      const out = Math.sqrt(this.random()) * reach
      const spot = { x: Math.sin(a) * out, z: Math.cos(a) * out }
      const near = Math.min(...spots.map((other) => Math.hypot(other.x - spot.x, other.z - spot.z)))
      if (near > room) return spot
      if (near > most) {
        most = near
        best = spot
      }
    }
    return best
  }

  private addStranger() {
    const crowd = this.crowd()
    const strength = stranger(
      this.strength,
      crowd.map((foe) => foe.strength),
      this.level,
      this.random,
    )
    // Clear of the boss, and not on anybody's toes.
    const spot = this.farFrom([this.me, BOSS, { x: 0, z: -8 }, ...crowd, ...this.boxes], 4.5)
    const foe = this.addFoe(strength, spot)
    if (this.begun) this.climbOut(foe)
  }

  private climbOut(foe: Foe) {
    foe.rest = 0.5
    foe.age = 0
    this.effects.poof(foe.x, 0.8, foe.z, 1.2)
    sfx.pop()
  }

  private arrivals(dt: number) {
    if (!this.begun) return
    const before = this.ready
    this.ready = this.strength > this.boss.strength ? before + dt : 0
    if (before < NOTICE && this.ready >= NOTICE) speak(words().knight.say.ready)
    this.played += dt
    this.nextStranger -= dt
    if (this.nextStranger < 0 && this.crowd().length < this.level.crowd) {
      this.addStranger()
      this.nextStranger = 2
    }

    this.nextRecruit -= dt
    if (this.nextRecruit < 0) {
      const side = this.random() < 0.5 ? -1 : 1
      const a = side * (0.55 + this.random() * 0.8)
      const spot = { x: Math.sin(a) * (RADIUS - 1), z: Math.cos(a) * (RADIUS - 1) }
      this.climbOut(this.addFoe(recruit(this.strength, this.level, this.random), spot, { march: true }))
      // Quicker and quicker, so that waiting about never pays.
      const hurry = Math.max(0.55, 1 - this.played / 150)
      this.nextRecruit = this.level.every * hurry * (1 + Math.min(3, this.losses) * 0.2)
    }

    this.nextChests -= dt
    if (this.nextChests < 0) {
      this.nextChests = CHESTS_EVERY
      this.addChests()
    }
  }

  private addChests() {
    const { knight } = words()
    const pair = chests(this.strength, this.level, this.lastChoice, this.random)
    this.lastChoice = pair.choice
    // Either side of the player, so that both are in view.
    const clamp = (n: number, most: number) => Math.max(-most, Math.min(most, n))
    const middle = clamp(this.me.x, 5)
    const z = clamp(this.me.z - 2 - this.random() * 2, 6)
    const guard = pair.guarded
    pair.prizes.forEach((prize, i) => {
      const spot = { x: middle + (i ? 4.2 : -4.2), z }
      const mesh = this.art.props.one('box')
      const label = new Label(prize.kind === 'boss' ? 'against' : 'chest', 2.1)
      this.things.add(mesh)
      this.labels.add(label.sprite)
      this.boxes.push({ ...spot, prize, mesh, label, state: 'shut', time: 0 })
      this.effects.poof(spot.x, 0.8, spot.z, 1.3)
      if (i === guard) {
        const strength = guardFor(this.strength, this.level, this.random)
        this.climbOut(this.addFoe(strength, { x: spot.x + (i ? -1.6 : 1.6), z: z + 1.5 }, { guard: true }))
      }
    })
    sfx.pick()
    // Said the first couple of times, for anyone who can't read it yet. After that it would be nagging.
    const heard = this.heard.get(pair.choice) ?? 0
    this.heard.set(pair.choice, heard + 1)
    if (heard < 2) {
      const [a, b] = pair.prizes.map((prize) => this.sayPrize(prize))
      speak(knight.say.choose(a, b))
    }
  }

  private prizeWords(prize: Prize) {
    const { knight } = words()
    switch (prize.kind) {
      case 'plus':
        return knight.plus(prize.n)
      case 'sum':
        return knight.sum(prize.a, prize.b)
      case 'double':
        return knight.double
      case 'ten':
        return knight.ten(nextTen(this.strength))
      case 'boss':
        return knight.minus(prize.n)
    }
  }

  private sayPrize(prize: Prize) {
    const { double, say } = words().knight
    switch (prize.kind) {
      case 'plus':
        return say.plus(prize.n)
      case 'sum':
        return say.sum(prize.a, prize.b)
      case 'double':
        return double
      case 'ten':
        return say.ten(nextTen(this.strength))
      case 'boss':
        return say.against(prize.n)
    }
  }

  private float(text: string, x: number, y: number, z: number) {
    const label = new Label('chest', 1.7)
    this.labels.add(label.sprite)
    this.floats.push({ words: text, label, x, y, z, time: 0 })
  }

  // ---- Controls ----

  point(at: { x: number; y: number } | null) {
    if (at) {
      if (!this.pointer) this.heldFor = 0
      this.pointer = at
      this.aim = this.stage.onGround(at.x, at.y)
      this.begun = true
    } else if (this.pointer) {
      this.pointer = null
      // After a tap they carry on to that spot. After holding on, they stop with the finger.
      if (this.heldFor > 0.3) this.aim = null
    }
  }

  steer(x: number, y: number) {
    this.keys.x = x
    this.keys.y = y
    if (!x && !y) return
    this.aim = null
    if (this.phase === 'fight') this.begun = true
  }

  get waiting() {
    return this.phase === 'fight' && !this.aim && !this.keys.x && !this.keys.y && !this.battle && !this.bumped
  }

  // ---- Every frame ----

  update(elapsed: number) {
    // Everything stops for a blink when a sword lands, which makes it feel heavier.
    this.freeze = Math.max(0, this.freeze - elapsed)
    const dt = this.freeze > 0 ? elapsed * 0.08 : elapsed
    this.time += dt
    if (this.pointer) {
      this.heldFor += dt
      this.aim = this.stage.onGround(this.pointer.x, this.pointer.y)
    }

    if (this.phase === 'fight') {
      if (this.battle) this.fight(dt)
      else if (this.bumped) this.tumble(dt)
      else this.run(dt)
      // Everything else carries on, whatever the army is doing.
      if (this.phase === 'fight') this.arrivals(dt)
    } else if (this.phase === 'duel') this.faceBoss(dt)
    else if ((this.phase === 'won' || this.phase === 'lost') && this.time - this.ended > 2.7) this.finish()

    this.count(dt)
    this.lineUp = emptyLineUp()
    this.moveArmy(dt)
    this.trails.begin()
    for (const foe of this.foes) this.moveFoe(foe, dt)
    this.trails.end()
    this.foes = this.foes.filter((foe) => foe.state !== 'gone')
    this.moveBoxes(dt)
    this.moveFloats(dt)
    this.effects.update(dt)
    this.placeCamera(elapsed)
  }

  private run(dt: number) {
    const { me, keys } = this
    let { x } = keys
    let z = keys.y
    if (this.aim) {
      x = this.aim.x - me.x
      z = this.aim.z - me.z
      if (Math.hypot(x, z) < 0.25) {
        x = z = 0
        if (!this.pointer) this.aim = null
      }
    }
    const far = Math.hypot(x, z) || 1
    const grip = 1 - Math.exp(-dt * 14)
    me.vx += ((x / far) * RUN - me.vx) * grip
    me.vz += ((z / far) * RUN - me.vz) * grip
    me.x += me.vx * dt
    me.z += me.vz * dt
    this.stayOn(me, 0.5)
    const speed = Math.hypot(me.vx, me.vz)
    if (speed > 0.8) {
      this.turnTo(Math.atan2(me.vx, me.vz), dt)
      this.footstep -= dt * speed
      if (this.footstep < 0) {
        this.footstep = 2.2
        this.effects.dust(me.x, 0, me.z, 1, 1.2)
      }
    }

    for (const box of this.boxes) {
      if (box.state === 'shut' && Math.hypot(box.x - me.x, box.z - me.z) < 1.35) this.open(box)
    }
    for (const foe of this.foes) {
      if (foe.state !== 'alive' || foe.rest > 0) continue
      // Only the leader can bump into anyone, however many are behind him.
      if (Math.hypot(foe.x - me.x, foe.z - me.z) < 0.6 + 0.42 * foe.size) {
        this.meet(foe)
        break
      }
    }
  }

  private stayOn(who: Spot, room: number) {
    const far = Math.hypot(who.x, who.z)
    if (far <= RADIUS - room) return
    who.x *= (RADIUS - room) / far
    who.z *= (RADIUS - room) / far
  }

  private turnTo(yaw: number, dt: number, speed = 15) {
    const { me } = this
    const turn = Math.atan2(Math.sin(yaw - me.yaw), Math.cos(yaw - me.yaw))
    me.yaw += turn * Math.min(1, dt * speed)
  }

  // ---- Fighting ----

  private meet(foe: Foe) {
    const { me } = this
    me.vx = me.vz = 0
    me.yaw = Math.atan2(foe.x - me.x, foe.z - me.z)
    const outcome = clash(this.strength, foe.strength)
    if (outcome === 'win') {
      this.battle = { foe, left: hits(foe), timer: 0 }
      return
    }
    // Both swing. A draw knocks both back, and otherwise the bigger number wins.
    const away = { x: -Math.sin(me.yaw), z: -Math.cos(me.yaw) }
    const at = { x: (me.x + foe.x) / 2, z: (me.z + foe.z) / 2 }
    this.effects.impact(at.x, 1.3, at.z, 2)
    this.stage.shake(0.25)
    this.freeze = 0.07
    sfx.clang()
    foe.figure.play('chop', { loop: false, restart: true, fade: 0.04, speed: 2 })
    const { knight } = words()
    if (outcome === 'same') {
      foe.rest = 1.1
      this.bumped = { time: 0.45, vx: away.x * 6, vz: away.z * 6 }
      foe.x -= away.x * 0.8
      foe.z -= away.z * 0.8
      this.stayOn(foe, 0.6)
      this.effects.sparkle(at.x, 1.4, at.z, 14, 1.6)
      speak(knight.say.same)
    } else {
      const left = beaten(this.strength, this.level)
      this.bumped = { time: 0.95, vx: away.x * 10, vz: away.z * 10 }
      speak(knight.say.bigger(foe.strength, this.strength))
      this.effects.pow(at.x, 1.1, at.z, 2.5)
      if (left < this.strength) this.float(knight.minus(this.strength - left), me.x, 2.6, me.z)
      this.strength = left
      this.from = { x: foe.x, z: foe.z }
      sfx.boing()
      // Time to get away before anybody else has a go.
      this.nextCharge = 5
      for (const other of this.foes) {
        other.rest = Math.max(other.rest, 1.8)
        if (other.mood === 'charge' || other.mood === 'spot') this.feel(other, 'tired')
      }
    }
    if (foe.mood !== 'march') this.feel(foe, 'tired')
    this.aim = null
    this.army!.flash()
  }

  private feel(foe: Foe, mood: Mood) {
    foe.mood = mood
    foe.time = 0
  }

  private fight(dt: number) {
    const battle = this.battle!
    const { foe } = battle
    const { me } = this
    battle.timer -= dt
    if (battle.timer > 0) return
    if (battle.left === 0) {
      this.battle = null
      return
    }
    battle.left--
    battle.timer = SWING
    this.army!.strike()
    const at = { x: me.x + (foe.x - me.x) * 0.6, z: me.z + (foe.z - me.z) * 0.6 }
    const y = 1.1 * foe.size
    this.effects.slash(at.x, y, at.z, foe.boss ? 4.4 : 3)
    this.effects.impact(foe.x, y, foe.z, foe.boss ? 2.2 : 1.4)
    this.stage.shake(foe.boss ? 0.22 : 0.12)
    this.freeze = 0.045
    foe.figure.flash = 1
    sfx.clang()
    if (battle.left > 0) {
      // They give as good as they get, and swords meet in the middle.
      const back = battle.left % 2 === 1
      foe.figure.play(back ? 'chop' : 'hit', { loop: false, restart: true, fade: 0.03, speed: 1.9 })
      if (back) this.effects.sparkle(at.x, y, at.z, 6, 1.2, ['#fff7c0', '#ffffff'])
      return
    }

    // The last hit sends them out to sea. The more you win by, the further the boss goes.
    const away = { x: Math.sin(me.yaw), z: Math.cos(me.yaw) }
    const power = foe.boss ? 9 + Math.min(16, (this.strength - foe.strength) * 0.4) : 11
    foe.state = 'flying'
    foe.time = 0
    foe.vx = away.x * power
    foe.vz = away.z * power
    foe.vy = foe.boss ? 13 : 9
    this.effects.pow(foe.x + away.x, 1.2 * foe.size, foe.z + away.z, foe.boss ? 4.6 : 2.5)
    this.freeze = foe.boss ? 0.16 : 0.07
    sfx.crash(foe.boss)
    if (foe.boss) this.win()
    else {
      this.float(words().knight.plus(foe.strength), foe.x, 1.8, foe.z)
      this.strength += foe.strength
      this.from = { x: foe.x, z: foe.z }
    }
  }

  /** Knocked backwards. */
  private tumble(dt: number) {
    const { me } = this
    const bumped = this.bumped!
    bumped.time -= dt
    me.x += bumped.vx * dt
    me.z += bumped.vz * dt
    bumped.vx *= Math.exp(-dt * 3.4)
    bumped.vz *= Math.exp(-dt * 3.4)
    this.stayOn(me, 0.5)
    if (bumped.time < 0) this.bumped = null
  }

  private open(box: Box) {
    const { me } = this
    const { prize } = box
    const { knight } = words()
    const from = this.strength
    const more = gain(from, prize)
    // What it says stays as it was, even though the army has grown.
    box.words = this.prizeWords(prize)
    box.state = 'open'
    box.time = 0
    // Only one of them, so the other goes up in a puff of smoke.
    this.clearBoxes()
    this.strength += more
    this.from = { x: box.x, z: box.z }
    this.effects.burst(box.x, 1, box.z, 40, 5)
    this.effects.sparkle(me.x, 1.5, me.z, 24, 2.4)
    this.stage.shake(0.15)
    sfx.giant()
    if (more) this.float(knight.plus(more), box.x, 2.6, box.z)
    // Working it out comes first, and then hearing the answer.
    if (prize.kind === 'double') speak(knight.say.doubled(from, this.strength))
    else if (prize.kind === 'sum') speak(knight.say.added(prize.a, prize.b))
    else if (prize.kind === 'ten') speak(knight.say.made(more, this.strength))
    else if (prize.kind === 'boss') this.weaken(prize.n)
  }

  private clearBoxes() {
    for (const box of this.boxes) {
      if (box.state !== 'shut') continue
      box.words ??= this.prizeWords(box.prize)
      box.state = 'leaving'
      box.time = 0
      this.effects.poof(box.x, 0.7, box.z, 1.4)
    }
  }

  // ---- The boss ----

  /** Another one for the boss's army, unless that makes it full. */
  private join(foe: Foe) {
    const { boss } = this
    this.effects.poof(foe.x, 1, foe.z, 1.4, '#cdb8ff')
    this.float(words().knight.plus(foe.strength), boss.x + 1.6, 3, boss.z + 1)
    this.vanish(foe)
    boss.strength += foe.strength
    boss.figure.play('taunt', { loop: false, restart: true, fade: 0.1 })
    sfx.charge()
    const full = this.bossFull()
    this.events.boss(boss.strength, full)
    if (full >= 1) this.callOut()
    else if (full > 0.75) speak(words().knight.say.nearly)
  }

  /** Some of his army runs away. */
  private weaken(n: number) {
    const { boss } = this
    boss.strength = weakened(boss.strength, n)
    boss.figure.play('hit', { loop: false, restart: true, fade: 0.05 })
    boss.figure.flash = 1
    this.effects.pow(boss.x, 2, boss.z, 3.4)
    this.float(words().knight.minus(n), boss.x + 1.8, 3, boss.z + 1)
    this.events.boss(boss.strength, this.bossFull())
    speak(words().knight.say.weakened(n, boss.strength))
  }

  private bossFull() {
    const { boss, full } = this.level
    return Math.max(0, Math.min(1, (this.boss.strength - boss) / (full - boss)))
  }

  private vanish(foe: Foe) {
    foe.state = 'gone'
    this.unlabel(foe)
  }

  private unlabel(foe: Foe) {
    this.labels.remove(foe.label.sprite)
    if (foe.alert) this.labels.remove(foe.alert.sprite)
  }

  /** His army is full, so he jumps in and there's one last fight. Whoever has more wins. */
  private callOut() {
    const { boss, me } = this
    // Beside them, so that neither number is behind the other, and on the side with more room.
    const to = { x: me.x + (me.x > 0 ? -3.9 : 3.9), z: me.z * 0.9 }
    this.duel = { time: 0, from: { x: boss.x, z: boss.z }, to }
    this.aim = this.pointer = this.battle = this.bumped = null
    me.vx = me.vz = 0
    this.clearBoxes()
    for (const foe of this.foes) {
      if (foe.boss || foe.state !== 'alive') continue
      this.effects.poof(foe.x, 0.8, foe.z, 1.1)
      this.vanish(foe)
    }
    this.go('duel')
    sfx.bugle()
    speak(words().knight.say.duel)
  }

  private faceBoss(dt: number) {
    const { boss, me } = this
    const duel = this.duel!
    const before = duel.time
    duel.time += dt
    const { time, from, to } = duel
    if (this.battle) {
      this.fight(dt)
      return
    }
    const t = Math.min(1, time / 0.9)
    boss.x = from.x + (to.x - from.x) * t
    boss.z = from.z + (to.z - from.z) * t
    boss.y = Math.sin(t * Math.PI) * 4.5
    this.turnTo(Math.atan2(to.x - me.x, to.z - me.z), dt, 9)
    if (before < 0.9 && time >= 0.9) {
      this.effects.dust(boss.x, 0, boss.z, 16, 2.4)
      this.stage.shake(0.35)
      sfx.crash(true)
    }
    // Long enough to compare the two numbers.
    if (time < 2.3) return
    if (clash(this.strength, boss.strength) === 'win') this.battle = { foe: boss, left: hits(boss), timer: 0 }
    else this.lose()
  }

  private lose() {
    const { boss, me, army } = this
    this.ended = this.time
    this.losses++
    boss.figure.play('chop', { loop: false, restart: true, fade: 0.05, speed: 1.8 })
    this.effects.impact(me.x, 1.3, me.z, 3)
    this.effects.pow(me.x, 1.6, me.z, 4)
    this.stage.shake(0.4)
    this.freeze = 0.12
    army!.scatter(boss)
    army!.flash()
    sfx.crash(true)
    sfx.laugh()
    this.go('lost')
    const { knight } = words()
    speak(knight.say.missing(missing(this.strength, boss.strength)))
  }

  private win() {
    this.ended = this.time
    this.losses = 0
    this.battle = this.duel = null
    this.aim = this.pointer = null
    this.go('won')
    const { me } = this
    const lines = words().knight.won
    speak(lines[progress.wins % lines.length])
    sfx.win()
    this.effects.burst(me.x, 1.5, me.z, 90, 8)
    this.clearBoxes()
    // Everybody else runs out of luck too.
    for (const foe of this.foes) {
      if (foe.state !== 'alive') continue
      foe.state = 'flying'
      foe.time = -Math.random() * 0.5
      const out = Math.hypot(foe.x, foe.z) || 1
      foe.vx = (foe.x / out) * 9
      foe.vz = (foe.z / out) * 9
      foe.vy = 8 + Math.random() * 3
    }
  }

  private finish() {
    const ending: Ending =
      this.phase === 'won'
        ? { won: true, stars: starsFor(this.strength, this.boss.strength), levelUp: won() }
        : { won: false, missing: missing(this.strength, this.boss.strength) }
    this.go('over')
    this.over = ending.won
    this.events.over(ending)
  }
  /** Whether the round that has just finished was won. */
  private over = false

  // ---- Moving everyone ----

  /** The army changes one at a time, so you can see ten people turn into a horse. */
  private count(dt: number) {
    this.swell = Math.max(0, this.swell - dt * 5)
    if (this.shown === this.strength || this.phase === 'lost' || this.phase === 'over') return
    this.shownTimer -= dt
    if (this.shownTimer > 0) return
    const up = this.strength > this.shown
    this.shown += up ? 1 : -1
    this.swell = 1
    const horse = this.army!.set(this.shown, this.from)
    this.shownTimer = horse > 0 ? 0.3 : Math.min(0.09, 0.8 / (Math.abs(this.strength - this.shown) + 1))
    if (horse > 0) {
      this.horsed = true
      sfx.giant()
    } else if (up) sfx.join(this.counted++ % 10)
    else sfx.leave()
    if (this.shown !== this.strength) return
    if (up && this.phase === 'fight') {
      const { say } = words().knight
      speak(this.horsed ? say.horse(this.strength) : say.count(this.strength))
    }
    this.counted = 0
    this.horsed = false
  }

  private moveArmy(dt: number) {
    const { me, bumped, phase } = this
    const army = this.army!
    const over = phase === 'over'
    const lost = phase === 'lost' || (over && !this.over)
    const cheering = phase === 'won' || (over && this.over)
    let doing: Doing = 'march'
    if (cheering) doing = 'cheer'
    else if (lost) doing = 'dazed'
    else if (this.battle) doing = 'fight'
    if (cheering || lost) this.turnTo(0, dt, 6)
    // A hop while being knocked backwards.
    me.y = bumped && bumped.time > 0.45 ? Math.sin(((0.95 - bumped.time) / 0.5) * Math.PI) * 0.9 : 0
    army.update(dt, me, doing, this.lineUp, this.battle?.foe)
    const label = this.myLabel
    label.sprite.visible = phase !== 'title'
    label.show(String(this.shown), me.x, army.tall + 0.75, me.z, 1 + this.swell * 0.3)
  }

  private moveFoe(foe: Foe, dt: number) {
    const { figure } = foe
    foe.time += dt
    foe.age += dt
    foe.rest = Math.max(0, foe.rest - dt)
    if (foe.state === 'flying') this.fly(foe, dt)
    else if (foe.state === 'alive') {
      if (foe.boss) this.moveBoss(foe, dt)
      else this.think(foe, dt)
    }
    if (foe.state === 'gone') {
      this.unlabel(foe)
      return
    }
    figure.x = foe.x
    figure.y = foe.y
    figure.z = foe.z
    figure.scale = foe.size
    figure.update(dt)
    this.lineUp[foe.kind].push(figure)
    foe.label.sprite.visible = foe.state === 'alive' && this.phase !== 'title'
    if (foe.alert)
      foe.alert.sprite.visible =
        foe.label.sprite.visible && (!foe.boss || (this.phase === 'fight' && this.ready >= NOTICE))
    if (foe.mood === 'march' && foe.label.sprite.visible) this.trails.add(foe, BOSS, this.time)
    if (foe.state !== 'alive') return
    let up = foe.y + 2.05 * foe.size + (foe.boss ? 1.1 : 0.65)
    // The boss is at the back, so on a short screen his number would be behind the buttons (UX-206).
    if (foe.boss) while (up > 1.5 && this.stage.onPage(foe.x, up, foe.z).y < TOP) up -= 0.1
    foe.label.show(String(foe.strength), foe.x, up, foe.z)
    if (!foe.alert) return
    const hop = Math.abs(Math.sin(this.time * 5 + foe.home.x))
    // Beside the boss's number, because there's no room above it.
    const [side, over, size] = foe.boss ? [2.1, 0, 1.6] : [0, 1.5, 1]
    foe.alert.show(words().knight.alert, foe.x + side, up + over + hop * 0.35, foe.z, size + hop * 0.12)
  }

  private fly(foe: Foe, dt: number) {
    if (foe.time < 0) {
      foe.figure.play('flinch', { fade: 0.1 })
      return
    }
    foe.x += foe.vx * dt
    foe.y += foe.vy * dt
    foe.z += foe.vz * dt
    foe.vy -= 17 * dt
    foe.figure.play('air', { fade: 0.05, speed: 3 })
    foe.figure.tumble = -foe.time * 10
    // Off the island before coming down to sea level.
    if (foe.y < 0 && Math.hypot(foe.x, foe.z) < RADIUS + 1.6) {
      foe.y = 0
      foe.vy = 6.5
      this.effects.dust(foe.x, 0, foe.z, 7, 1.3)
      sfx.boing()
    }
    if (foe.y < -3) {
      this.effects.splash(foe.x, foe.z)
      sfx.splash()
      foe.state = 'gone'
    }
  }

  private face(foe: Foe, yaw: number, dt: number) {
    const { figure } = foe
    const turn = Math.atan2(Math.sin(yaw - figure.yaw), Math.cos(yaw - figure.yaw))
    figure.yaw += turn * Math.min(1, dt * 7)
  }

  private moveBoss(foe: Foe, dt: number) {
    const { me } = this
    // He grows with his army.
    const size = 2.1 + this.bossFull() * 0.9
    foe.size += (size - foe.size) * (1 - Math.exp(-dt * 5))
    this.face(foe, this.phase === 'title' ? 0 : Math.atan2(me.x - foe.x, me.z - foe.z), dt)
    const { figure } = foe
    const busy = ['hit', 'chop', 'taunt'].includes(figure.playing) && figure.progress < 1
    if (busy) return
    if (this.phase === 'duel' && !this.battle) figure.play(foe.y > 0.1 ? 'air' : 'taunt', { fade: 0.15 })
    else if (this.phase === 'lost' || this.phase === 'over') figure.play('taunt', { fade: 0.2 })
    else figure.play('idle', { fade: 0.25 })
  }

  private think(foe: Foe, dt: number) {
    const { me, level, phase } = this
    const { figure } = foe
    const dx = me.x - foe.x
    const dz = me.z - foe.z
    const gap = Math.hypot(dx, dz)
    const active = phase === 'fight' && this.begun
    const swinging = (figure.playing === 'hit' || figure.playing === 'chop') && figure.progress < 1
    let yaw = phase === 'title' ? 0 : Math.atan2(dx, dz)
    let speed = 0
    let to: Spot | null = null

    if (this.battle?.foe === foe) {
      this.face(foe, yaw, dt)
      if (!swinging) figure.play('idle', { fade: 0.2 })
      return
    }
    if (active) {
      if (foe.mood === 'march') {
        to = { x: BOSS.x, z: BOSS.z + 1.4 }
        speed = level.march
        if (Math.hypot(to.x - foe.x, to.z - foe.z) < 0.9) {
          this.join(foe)
          return
        }
      } else if (foe.mood === 'spot') {
        if (foe.time > 0.65) {
          this.feel(foe, 'charge')
          sfx.whoosh()
        }
      } else if (foe.mood === 'charge') {
        to = me
        speed = level.charge
        if (foe.time > 3.2 || this.bumped) this.feel(foe, 'tired')
      } else if (foe.mood === 'tired') {
        if (foe.time > 2.5) this.feel(foe, 'roam')
      } else {
        const angle = foe.age * 0.4 + foe.home.x * 3
        const near = foe.guard ? 0.3 : 1.5
        to = { x: foe.home.x + Math.sin(angle) * near, z: foe.home.z + Math.cos(angle * 0.8) * near }
        speed = 1
        this.maybeCharge(foe, gap, dt)
        if (foe.age > PATIENCE && !foe.guard && gap > 3) {
          this.effects.poof(foe.x, 0.8, foe.z, 1.1)
          this.vanish(foe)
          return
        }
      }
      // A guard goes when its chest does.
      if (foe.guard && !this.boxes.some((box) => box.state === 'shut')) {
        foe.guard = false
        foe.home = { x: foe.x, z: foe.z }
      }
    }

    const far = to ? Math.hypot(to.x - foe.x, to.z - foe.z) : 0
    const moving = to !== null && far > 0.3 && !swinging
    if (to && moving) {
      foe.x += ((to.x - foe.x) / far) * speed * dt
      foe.z += ((to.z - foe.z) / far) * speed * dt
      yaw = Math.atan2(to.x - foe.x, to.z - foe.z)
    }
    this.face(foe, yaw, dt)
    if (!swinging) {
      if (foe.mood === 'spot') figure.play('taunt', { fade: 0.1, speed: 1.6 })
      else if (moving) figure.play('run', { fade: 0.2, speed: 0.35 + speed * 0.2 })
      else figure.play(foe.mood === 'tired' ? 'bored' : 'idle', { fade: 0.25 })
    }
    this.keepApart(foe)
  }

  /** Anybody might have a go, whether or not they'd win, so the number has to be read each time (UX-209). */
  private maybeCharge(foe: Foe, gap: number, dt: number) {
    this.nextCharge -= dt / Math.max(1, this.foes.length)
    if (gap > 6 || foe.age < 1.5 || this.nextCharge > 0) return
    const charging = this.foes.filter((other) => other.mood === 'charge' || other.mood === 'spot').length
    if (charging >= this.level.chargers) return
    this.nextCharge = 1.6 + Math.random() * 1.6
    this.feel(foe, 'spot')
  }

  /** Far enough apart to read every number. */
  private keepApart(foe: Foe) {
    const push = (x: number, z: number, room: number) => {
      const dx = foe.x - x
      const dz = foe.z - z
      const gap = Math.hypot(dx, dz) || 0.01
      if (gap >= room) return
      foe.x += (dx / gap) * (room - gap) * 0.12
      foe.z += (dz / gap) * (room - gap) * 0.12
    }
    const marching = foe.mood === 'march'
    for (const other of this.foes) {
      if (other === foe || other.state !== 'alive' || (marching && other.boss)) continue
      push(other.x, other.z, other.boss ? 4 : 2.6)
    }
    for (const box of this.boxes) if (box.state === 'shut') push(box.x, box.z, 2.3)
    this.stayOn(foe, 0.7)
  }

  private moveBoxes(dt: number) {
    for (const box of this.boxes) {
      box.time += dt
      const { mesh, label, x, z } = box
      if (box.state === 'shut' && box.time > CHESTS_STAY) {
        box.state = 'leaving'
        box.time = 0
        this.effects.poof(x, 0.7, z, 1.4)
      }
      const shut = box.state === 'shut'
      const left = shut ? Math.min(1, box.time * 5) : Math.max(0, 1 - box.time * 4)
      // Wobbles when it's about to go.
      const going = shut && box.time > CHESTS_STAY - 2.5
      const shake = going ? Math.sin(this.time * 26) * 0.1 : 0
      mesh.position.set(x, 0, z)
      mesh.rotation.z = shake
      mesh.scale.setScalar(1.55 * Math.max(0.01, left))
      mesh.scale.y *= 1 + Math.sin(this.time * 3 + x) * 0.04
      label.show(box.words ?? this.prizeWords(box.prize), x, 2.35, z + 0.1, Math.max(0.01, left))
      if (left > 0 || shut) continue
      this.things.remove(mesh)
      this.labels.remove(label.sprite)
    }
    this.boxes = this.boxes.filter((box) => box.state === 'shut' || box.time < 0.25)
  }

  /** "+3" or "−5", drifting up from where it happened. */
  private moveFloats(dt: number) {
    for (const float of this.floats) {
      float.time += dt
      const t = float.time / 1.1
      const size = t < 0.15 ? t / 0.15 : t > 0.75 ? Math.max(0.01, (1 - t) * 4) : 1
      float.label.show(float.words, float.x, float.y + t * 1.8, float.z, size)
      if (t >= 1) this.labels.remove(float.label.sprite)
    }
    const left = this.floats.filter((float) => float.time < 1.1)
    this.floats.splice(0, this.floats.length, ...left)
  }

  // ---- Drawing ----

  private placeCamera(dt: number) {
    const { stage, me } = this
    const { upright } = stage
    if (this.phase === 'title') {
      // Low down, looking up at them with everyone behind.
      const { z } = START
      stage.look(
        [Math.sin(this.time * 0.3) * 1.2, 2.3, z + (upright ? 7.4 : stage.sideways ? 8.5 : 6)],
        [0, upright ? 1.1 : 1.35, z],
      )
    } else if (this.phase === 'fight') {
      // Tilted up enough that the boss's number clears the buttons along the top.
      const back = (upright ? 0 : 3.2) + this.army!.spread * 1.6
      stage.look([me.x * 0.86, 13.6 + back, me.z * 0.9 + 10.4 + back], [me.x * 0.86, 0.4, me.z * 0.9 - 5.6])
    } else {
      // Low down, with both armies in view for the last fight.
      const ending = this.phase !== 'duel'
      const beside = stage.sideways && ending ? 3 : 0
      // After losing, the boss and his number have to fit in too.
      const lost = this.phase === 'lost' || (this.phase === 'over' && !this.over)
      const lower = !ending ? 0 : beside ? (lost ? -1 : 0) : upright ? (lost ? 2.2 : 3.2) : lost ? 1.6 : 2.2
      const back = (upright ? 12.5 : beside ? 9.5 : 11.5) + this.army!.spread * 2 + (lost ? 4.5 : 0)
      const middle = this.duel ? { x: (me.x + this.duel.to.x) / 2, z: (me.z + this.duel.to.z) / 2 } : me
      const following = this.phase === 'won' && this.time - this.ended < 1.3
      const up = 2.2 - lower + (following ? 1.6 : 0) + (!ending && stage.sideways ? 0.9 : 0)
      stage.look([middle.x + beside, up + (ending ? 3.6 : 5), middle.z + back], [middle.x + beside, up, middle.z])
    }
    stage.update(dt, this.phase === 'fight' ? 6 : 3)
  }

  render() {
    const { stage } = this
    this.art.draw(this.lineUp)
    this.effects.draw(stage.camera)
    this.outdoors.update(this.time, stage.from, stage.to)
    stage.render()
  }
}
