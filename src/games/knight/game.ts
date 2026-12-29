import * as THREE from 'three'
import { sfx, speak } from '../../audio'
import { seeded } from '../../random'
import { words } from '../../settings'
import { emptyLineUp, type Art, type CharacterName, type Wanted } from '../../world/art'
import { Effects } from '../../world/effects'
import type { Figure } from '../../world/figure'
import { colours, skins } from '../../world/looks'
import { Outdoors } from '../../world/outdoors'
import { dressBrute, dressFoe } from '../../world/skeletons'
import { Stage } from '../../world/stage'
import {
  best,
  BOSS,
  bumpedTo,
  CHESTS,
  clash,
  helperFor,
  makeArena,
  opened,
  RADIUS,
  START,
  starsFor,
  stuck,
  type Arena,
  type Chest,
} from './arena'
import { buildIsland } from './island'
import { Label } from './label'
import { levels, progress, won } from './progress'

export type Phase = 'title' | 'fight' | 'won' | 'over'

export interface Events {
  phase: (phase: Phase) => void
  boss: (strength: number) => void
  over: (stars: number, levelUp: boolean) => void
}

export const wanted: Wanted = { characters: ['knight', 'foe', 'brute'], scenery: ['forest'], things: ['box'] }

interface Foe {
  kind: CharacterName
  figure: Figure
  strength: number
  boss: boolean
  size: number
  x: number
  z: number
  y: number
  vx: number
  vy: number
  vz: number
  home: { x: number; z: number }
  state: 'alive' | 'flying' | 'gone'
  time: number
  label: Label
  /** Can't be bumped into again until this runs out. */
  rest: number
}
interface Box {
  chest: Chest
  mesh: THREE.Mesh
  label: Label
  state: 'shut' | 'open' | 'leaving'
  time: number
}

const UNIFORM = ['body', 'cape', 'tabard', 'skirt', 'shield0', 'banner']
/** Seconds between one swing and the next. */
const SWING = 0.3
const RUN = 6.4
/** How far down the page the boss's number has to stay, to be clear of the buttons. */
const TOP = 112
/** Stronger skeletons take more hits. */
const hits = (foe: Foe) => (foe.boss ? 9 : foe.strength < 3 ? 1 : foe.strength < 6 ? 2 : foe.strength < 9 ? 3 : 4)

export class KnightGame {
  phase: Phase = 'title'
  readonly stage: Stage
  arena!: Arena
  strength = 0
  foes: Foe[] = []
  boxes: Box[] = []
  readonly me = { ...START, y: 0, vx: 0, vz: 0, yaw: 0, size: 1 }

  private art!: Art
  private outdoors!: Outdoors
  private effects!: Effects
  private knight!: Figure
  private readonly myLabel = new Label('me', 1.55)
  private readonly labels = new THREE.Group()
  private readonly things = new THREE.Group()
  private lineUp = emptyLineUp()

  private time = 0
  private seed = Math.floor(Math.random() * 1e9)
  private freeze = 0
  private shown = 0
  private shownTimer = 0
  private counted = 0
  private swell = 0
  private aim: { x: number; z: number } | null = null
  private pointer: { x: number; y: number } | null = null
  private heldFor = 0
  private readonly keys = { x: 0, y: 0 }
  private battle: { foe: Foe; left: number; timer: number } | null = null
  private bumped: { time: number; vx: number; vz: number } | null = null
  private wonAt = 0
  private footstep = 0
  private leftHand = false
  private bossGone: Foe | null = null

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
    buildIsland(this.outdoors, art, seeded(4))
    this.effects = new Effects(words().knight.pow, art.props)
    this.knight = art.figure('knight')
    this.labels.add(this.myLabel.sprite)
    scene.add(art.group, this.effects.group, this.things, this.labels)
    this.toTitle()
    this.placeCamera(0)
    this.stage.cut()
  }

  // ---- Starting and finishing ----

  private newArena() {
    this.arena = makeArena(levels.current(), seeded(this.seed++))
    const { start, foes, boss } = this.arena
    this.strength = this.shown = this.counted = start
    this.battle = this.bumped = this.aim = this.pointer = this.bossGone = null
    Object.assign(this.me, START, { y: 0, vx: 0, vz: 0, yaw: Math.PI, size: this.fullSize() })

    this.knight.wearing.clear()
    const helmet = progress.wins % this.art.choices('knight', 'helmet')
    const sword = progress.wins % this.art.choices('knight', 'sword')
    for (const part of [...UNIFORM, `helmet${helmet}`, `crest${helmet}`, `sword${sword}`]) this.knight.wearing.add(part)
    this.knight.team.set(colours[1])
    this.knight.skin.set(skins[0])
    this.knight.gold = false
    this.knight.tumble = 0
    this.knight.play('idle', { fade: 0 })

    this.labels.clear()
    this.labels.add(this.myLabel.sprite)
    this.foes = foes.map(({ strength, x, z }, i) => this.makeFoe(strength, x, z, i))
    this.foes.push(this.makeFoe(boss, BOSS.x, BOSS.z, 0, true))

    this.things.clear()
    this.boxes = (Object.keys(CHESTS) as Chest[]).map((chest) => {
      const mesh = this.art.props.one('box')
      const label = new Label('chest', 1.75)
      this.things.add(mesh)
      this.labels.add(label.sprite)
      return { chest, mesh, label, state: 'shut', time: 0 }
    })
    this.events.boss(boss)
  }

  private makeFoe(strength: number, x: number, z: number, i: number, boss = false): Foe {
    const label = new Label(boss ? 'boss' : 'foe', boss ? 2.1 : 1.35)
    this.labels.add(label.sprite)
    return {
      kind: boss ? 'brute' : 'foe',
      figure: boss ? dressBrute(this.art, true) : dressFoe(this.art, i),
      strength,
      boss,
      // Not by strength, so that the number has to be read (UX-209).
      size: boss ? 2.5 : 1.4,
      x,
      z,
      y: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      home: { x, z },
      state: 'alive',
      time: Math.random() * 6,
      label,
      rest: 0,
    }
  }

  private go(phase: Phase) {
    this.phase = phase
    this.events.phase(phase)
  }

  toTitle() {
    this.newArena()
    // Facing us.
    this.me.yaw = 0
    this.go('title')
  }

  play() {
    this.go('fight')
    sfx.bugle()
    speak(words().knight.say.start(this.arena.boss))
  }

  next() {
    this.newArena()
    this.play()
  }

  // ---- Controls ----

  point(at: { x: number; y: number } | null) {
    if (at) {
      if (!this.pointer) this.heldFor = 0
      this.pointer = at
      this.aim = this.stage.onGround(at.x, at.y)
    } else if (this.pointer) {
      this.pointer = null
      // After a tap the knight carries on to that spot. After holding on, he stops with the finger.
      if (this.heldFor > 0.3) this.aim = null
    }
  }

  steer(x: number, y: number) {
    this.keys.x = x
    this.keys.y = y
    if (x || y) this.aim = null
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
    } else if (this.phase === 'won' && this.time - this.wonAt > 2.6) {
      const stars = starsFor(this.strength, best(this.arena))
      const levelUp = won()
      this.go('over')
      this.events.over(stars, levelUp)
    }

    this.count(dt)
    this.lineUp = emptyLineUp()
    this.moveKnight(dt)
    for (const foe of this.foes) this.moveFoe(foe, dt)
    this.foes = this.foes.filter((foe) => foe.state !== 'gone')
    this.moveBoxes(dt)
    this.effects.update(dt)
    this.placeCamera(elapsed)
  }

  /** Grows from a small knight to nearly the size of the boss. */
  private fullSize() {
    return Math.min(2.7, 1.3 + (1.05 * Math.max(0, this.strength - this.arena.start)) / this.arena.boss)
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
      this.knight.play('run', { fade: 0.12, speed: 1.35 / Math.sqrt(me.size) })
      this.footstep -= dt * speed
      if (this.footstep < 0) {
        this.footstep = 2.2
        this.effects.dust(me.x, 0, me.z, 1, me.size)
      }
    } else this.knight.play('idle', { fade: 0.18 })

    for (const box of this.boxes) {
      if (box.state !== 'shut') continue
      const at = CHESTS[box.chest]
      if (Math.hypot(at.x - me.x, at.z - me.z) < 0.75 + me.size * 0.4) this.open(box)
    }
    for (const foe of this.foes) {
      if (foe.state !== 'alive' || foe.rest > 0) continue
      const gap = Math.hypot(foe.x - me.x, foe.z - me.z)
      if (gap < 0.45 * (me.size + foe.size)) {
        this.meet(foe)
        break
      }
    }
  }

  private stayOn(who: { x: number; z: number }, room: number) {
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
    foe.rest = 1.1
    const { knight } = words()
    if (outcome === 'same') {
      this.bumped = { time: 0.45, vx: away.x * 6, vz: away.z * 6 }
      foe.x -= away.x * 0.8
      foe.z -= away.z * 0.8
      this.stayOn(foe, 0.6)
      this.effects.sparkle(at.x, 1.4, at.z, 14, 1.6)
      speak(knight.say.same)
    } else {
      const power = foe.boss ? 13 : 9
      this.bumped = { time: 0.95, vx: away.x * power, vz: away.z * power }
      speak(knight.say.bigger(foe.strength, this.strength))
      this.effects.pow(at.x, 1.1, at.z, 2.3)
      this.strength = bumpedTo(this.strength, this.arena.start)
      sfx.boing()
      this.helpIfStuck()
    }
    this.aim = null
    this.knight.flash = 1
    this.knight.play('hit', { loop: false, restart: true, fade: 0.04 })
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
    this.leftHand = !this.leftHand
    // Starts partway in, so that the sword lands straight away.
    const clip = foe.boss && battle.left === 0 ? 'spin' : this.leftHand ? 'slash' : 'chop'
    this.knight.play(clip, { loop: false, restart: true, fade: 0.05, speed: 2, from: 0.3 })
    const at = { x: me.x + (foe.x - me.x) * 0.6, z: me.z + (foe.z - me.z) * 0.6 }
    const y = 1.1 * foe.size
    this.effects.slash(at.x, y, at.z, 2.6 * me.size)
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

    // The last hit sends them out to sea.
    const away = { x: Math.sin(me.yaw), z: Math.cos(me.yaw) }
    // The more you win by, the further the boss goes.
    const power = foe.boss ? 9 + Math.min(16, (this.strength - foe.strength) * 0.4) : 11
    foe.state = 'flying'
    foe.time = 0
    foe.vx = away.x * power
    foe.vz = away.z * power
    foe.vy = foe.boss ? 13 : 9
    this.effects.pow(foe.x + away.x, 1.2 * foe.size, foe.z + away.z, foe.boss ? 4.6 : 2.5)
    this.freeze = foe.boss ? 0.16 : 0.07
    sfx.crash(foe.boss)
    if (foe.boss) this.win(foe)
    else {
      this.strength += foe.strength
      this.effects.sparkle(me.x, 1.6, me.z, 8, 1.4, ['#ffd23f', '#fff7c0'])
      this.helpIfStuck()
    }
  }

  /** Knocked backwards, head over heels. */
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
    else if (bumped.time < 0.45 && this.knight.progress >= 1) this.knight.play('dazed', { fade: 0.1 })
  }

  /** When nobody left can be beaten, a little one climbs out of the ground. */
  private helpIfStuck() {
    const alive = this.foes.filter((foe) => foe.state === 'alive' && !foe.boss)
    const numbers = alive.map((foe) => foe.strength)
    if (!stuck(this.strength, numbers, this.arena.boss)) return
    const strength = helperFor(this.strength, Math.random)
    const { me } = this
    // On the far side of the middle, so that it doesn't land on anybody's toes.
    const side = Math.atan2(-me.x, -me.z) + (Math.random() - 0.5)
    const foe = this.makeFoe(strength, Math.sin(side) * 4.5, Math.cos(side) * 4.5, Math.floor(Math.random() * 9))
    foe.rest = 0.6
    this.foes.push(foe)
    this.effects.poof(foe.x, 0.8, foe.z, 1.3)
    sfx.pop()
  }

  private open(box: Box) {
    const { me } = this
    const from = this.strength
    box.state = 'open'
    box.time = 0
    this.strength = opened(from, box.chest, this.arena.plus)
    this.knight.gold = true
    const at = CHESTS[box.chest]
    this.effects.burst(at.x, 1, at.z, 40, 5)
    this.effects.sparkle(me.x, 1.5, me.z, 24, 2.4)
    this.stage.shake(0.15)
    sfx.giant()
    if (box.chest === 'double') speak(words().knight.say.doubled(from, this.strength))
    // Only one of them, so the other goes up in a puff of smoke.
    this.clearBoxes()
  }

  private clearBoxes() {
    for (const box of this.boxes) {
      if (box.state !== 'shut') continue
      box.state = 'leaving'
      box.time = 0
      const { x, z } = CHESTS[box.chest]
      this.effects.poof(x, 0.7, z, 1.4)
    }
  }

  private win(boss: Foe) {
    this.wonAt = this.time
    this.bossGone = boss
    this.battle = null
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

  // ---- Moving everyone ----

  /** The number on the shield counts up one at a time, so you can see it being added. */
  private count(dt: number) {
    this.swell = Math.max(0, this.swell - dt * 5)
    if (this.shown === this.strength) return
    this.shownTimer -= dt
    if (this.shownTimer > 0) return
    const left = Math.abs(this.strength - this.shown)
    this.shownTimer = Math.min(0.085, 0.7 / left)
    const up = this.strength > this.shown
    this.shown += up ? 1 : -1
    this.swell = 1
    if (up) sfx.join(this.counted++ % 10)
    else sfx.leave()
    if (this.shown === this.strength) {
      this.counted = 0
      if (up && this.phase === 'fight') speak(words().knight.say.count(this.strength))
    }
  }

  private moveKnight(dt: number) {
    const { me, knight, bumped } = this
    const pull = 1 - Math.exp(-dt * 6)
    me.size += (this.fullSize() - me.size) * pull
    if (this.phase === 'won' || this.phase === 'over') {
      this.turnTo(0, dt, 6)
      if (knight.progress >= 1 || knight.playing === 'cheer') knight.play('cheer', { fade: 0.2 })
    }
    knight.x = me.x
    knight.z = me.z
    // A little hop while tumbling backwards.
    knight.y = bumped && bumped.time > 0.45 ? Math.sin(((0.95 - bumped.time) / 0.5) * Math.PI) * 1.1 : 0
    knight.yaw = me.yaw
    knight.scale = me.size
    knight.stretch = 1 + this.swell * 0.12
    knight.update(dt)
    this.lineUp.knight.push(knight)
    this.myLabel.sprite.visible = this.phase !== 'title'
    this.myLabel.show(String(this.shown), me.x, knight.y + 2.05 * me.size + 0.75, me.z, 1 + this.swell * 0.35)
  }

  private moveFoe(foe: Foe, dt: number) {
    const { me } = this
    const { figure } = foe
    foe.time += dt
    foe.rest = Math.max(0, foe.rest - dt)
    if (foe.state === 'flying') {
      if (foe.time < 0) {
        figure.play('flinch', { fade: 0.1 })
      } else {
        foe.x += foe.vx * dt
        foe.y += foe.vy * dt
        foe.z += foe.vz * dt
        foe.vy -= 17 * dt
        figure.play('air', { fade: 0.05, speed: 3 })
        figure.tumble = -foe.time * 10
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
      foe.label.sprite.visible = false
    } else {
      const inBattle = this.battle?.foe === foe
      const dx = me.x - foe.x
      const dz = me.z - foe.z
      const gap = Math.hypot(dx, dz)
      // They come at you, whoever is stronger, but slowly, and never while you stop to think.
      const coming =
        !foe.boss && this.phase === 'fight' && gap < 3 && !this.waiting && !inBattle && !this.bumped && !foe.rest
      const busy = figure.playing === 'hit' || figure.playing === 'chop'
      let yaw = Math.atan2(dx, dz)
      if (coming) {
        foe.x += (dx / gap) * dt
        foe.z += (dz / gap) * dt
        if (!busy || figure.progress >= 1) figure.play('run', { fade: 0.2, speed: 0.75 })
      } else {
        // Otherwise they potter about near where they began.
        const to = {
          x: foe.home.x + Math.sin(foe.time * 0.35 + foe.home.z) * 0.9,
          z: foe.home.z + Math.cos(foe.time * 0.28 + foe.home.x) * 0.9,
        }
        const far = Math.hypot(to.x - foe.x, to.z - foe.z)
        const strolling = !foe.boss && !inBattle && far > 0.3 && gap > 2.4 && this.phase === 'fight'
        if (strolling) {
          foe.x += ((to.x - foe.x) / far) * 0.7 * dt
          foe.z += ((to.z - foe.z) / far) * 0.7 * dt
          if (gap > 5) yaw = Math.atan2(to.x - foe.x, to.z - foe.z)
        }
        if (!busy || figure.progress >= 1) {
          if (strolling) figure.play('run', { fade: 0.25, speed: 0.45 })
          else figure.play(foe.boss && gap < 6 ? 'taunt' : 'idle', { fade: 0.25 })
        }
      }
      if (this.phase === 'title') yaw = 0
      const turn = Math.atan2(Math.sin(yaw - figure.yaw), Math.cos(yaw - figure.yaw))
      figure.yaw += turn * Math.min(1, dt * 7)
      this.keepApart(foe)
      foe.label.sprite.visible = this.phase !== 'title'
      let up = 2.05 * foe.size + (foe.boss ? 1.1 : 0.65)
      // The boss is at the back, so on a short screen his number would be behind the buttons (UX-206).
      if (foe.boss) while (up > 1.5 && this.stage.onPage(foe.x, up, foe.z).y < TOP) up -= 0.1
      foe.label.show(String(foe.strength), foe.x, up, foe.z)
    }
    figure.x = foe.x
    figure.y = foe.y
    figure.z = foe.z
    figure.scale = foe.size
    figure.update(dt)
    if (foe.state !== 'gone') this.lineUp[foe.kind].push(figure)
    else this.labels.remove(foe.label.sprite)
  }

  /** Far enough apart to read every number. */
  private keepApart(foe: Foe) {
    if (foe.boss) return
    const push = (x: number, z: number, room: number) => {
      const dx = foe.x - x
      const dz = foe.z - z
      const gap = Math.hypot(dx, dz) || 0.01
      if (gap >= room) return
      foe.x += (dx / gap) * (room - gap) * 0.12
      foe.z += (dz / gap) * (room - gap) * 0.12
    }
    for (const other of this.foes) {
      if (other !== foe && other.state === 'alive') push(other.x, other.z, other.boss ? 3.8 : 2.2)
    }
    for (const box of this.boxes) if (box.state === 'shut') push(CHESTS[box.chest].x, CHESTS[box.chest].z, 2.1)
    this.stayOn(foe, 0.7)
  }

  private moveBoxes(dt: number) {
    const { knight } = words()
    for (const box of this.boxes) {
      box.time += dt
      const { x, z } = CHESTS[box.chest]
      const { mesh, label } = box
      const beat = Math.sin(this.time * 3 + x) * 0.04
      const left = box.state === 'shut' ? 1 : Math.max(0, 1 - box.time * 4)
      mesh.visible = left > 0
      label.sprite.visible = left > 0 && this.phase !== 'title'
      if (!left) continue
      mesh.position.set(x, 0, z)
      mesh.scale.setScalar(1.55 * left)
      mesh.scale.y *= 1 + beat
      const what = box.chest === 'plus' ? knight.plus(this.arena.plus) : knight.double
      label.show(what, x, 2.35, z + 0.1, left)
    }
  }

  // ---- Drawing ----

  private placeCamera(dt: number) {
    const { stage, me } = this
    const { upright } = stage
    if (this.phase === 'title') {
      // Low down, looking up at him with everyone behind.
      const z = START.z
      stage.look(
        [Math.sin(this.time * 0.3) * 1.2, 2.3, z + (upright ? 7.4 : stage.sideways ? 8.5 : 6)],
        [0, upright ? 1.1 : 1.35, z],
      )
    } else if (this.phase === 'fight') {
      // Tilted up enough that the boss's number clears the buttons along the top.
      const back = upright ? 0 : 2.2
      stage.look(
        [me.x * 0.8, 10.4 + back, me.z * 0.88 + 8.2 + back],
        [me.x * 0.8, 0.4, me.z * 0.88 - (upright ? 4.8 : 7.4)],
      )
    } else {
      const beside = stage.sideways ? 3 : 0
      const lower = beside ? 0 : upright ? 2.5 : 1.7
      const following = this.bossGone && this.time - this.wonAt < 1.3
      const rise = following ? 1.6 : 0
      // Further back the bigger he is, to fit all of him in, and the number over his head.
      const back = (upright ? 6.5 : beside ? 6 : 7.6) * me.size
      const up = me.size * 1.1 - lower + rise
      stage.look([me.x + beside, up + 3, me.z + back], [me.x + beside, up, me.z])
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
