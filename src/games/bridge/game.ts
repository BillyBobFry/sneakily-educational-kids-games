import * as THREE from 'three'
import { hush, sfx, speak } from '../../audio'
import { allSteps, getCurriculum } from '../../curriculum'
import { getLocale } from '../../locale'
import { progress, save } from '../../progress'
import { Castle } from './castle'
import { Crowd } from './crowd'
import { Effects } from './effects'
import type { Figure } from './art/figure'
import type { LineUp, Pack } from './art/pack'
import { LANE_X, Obstacle, waveBanners } from './gates'
import { colours, rewards, type Reward } from './gear'
import { applyOp, makeLevel, seeded, stars, type Level, type Op, type Side } from './level'
import { Scenery } from './scenery'

export type Phase = 'title' | 'run' | 'attack' | 'won' | 'lost'

export interface Result {
  stars: number
  missing: number
  reward: Reward | undefined
}

export interface GameEvents {
  phase(phase: Phase, result?: Result): void
  /** Where to draw the crowd's number, or null to hide it. */
  count(value: number | null, x: number, y: number): void
  waiting(waiting: boolean): void
  /** A new castle has been built. */
  castle(strength: number): void
}

interface RowView {
  ops: [Op[], Op[]]
  entry: number
  exit: number
  obstacles: [Obstacle[], Obstacle[]]
  /** goblins waiting in the open just after this row. */
  ambush: Obstacle | null
}

/** One member joining or leaving. */
interface Step {
  change: 1 | -1
  every: number
  at: Obstacle
  /** Set on the last step of a gate. */
  total?: number
}

const RUN = 7.5
const CHAIN_GAP = 6
const ROW_GAP = 13
/** Extra bridge for the goblins to charge along. */
const AMBUSH_GAP = 9

const FAR = 78

export class BridgeGame {
  phase: Phase = 'title'
  level!: Level
  /** The true size of the crowd. The picture catches up one step at a time. */
  count = 0
  row = 0
  choice: Side | null = null
  /** A swipe made on the way out of a lane, saved for the next gates. */
  private nextChoice: Side | null = null

  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400)
  private crowd!: Crowd
  private castle!: Castle
  private effects!: Effects
  private scenery!: Scenery
  private pack!: Pack
  private track = new THREE.Group()
  private rows: RowView[] = []
  private steps: Step[] = []
  private stepTimer = 0
  private castleZ = 0
  private time = 0
  private waited = 0
  private lastSpoken = 0
  private attackTimer = 0
  private inFlight = 0
  private sent = 0
  private fails = 0
  private shake = 0
  private countDepth = 0
  private cameraPosition = new THREE.Vector3()
  private cameraTarget = new THREE.Vector3()
  private wantPosition = new THREE.Vector3()
  private wantTarget = new THREE.Vector3()
  private projected = new THREE.Vector3()
  private lineUp: LineUp = { knight: [], foe: [], brute: [] }
  private step = 0
  private footstep = 0
  private calm = matchMedia('(prefers-reduced-motion: reduce)')

  constructor(
    private canvas: HTMLCanvasElement,
    private events: GameEvents,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.renderer.shadowMap.enabled = true
    this.renderer.toneMapping = THREE.NeutralToneMapping
    this.renderer.toneMappingExposure = 1.05
    this.resize()
    addEventListener('resize', () => this.resize())
  }

  /** Dresses the whole game in one set of art, and goes to the title screen. */
  usePack(pack: Pack) {
    this.scenery?.dispose()
    this.scene.clear()
    this.pack = pack
    this.scenery = new Scenery(this.scene, this.renderer, pack)
    this.effects = new Effects(this.locale.pow, pack.props)
    this.crowd = new Crowd(pack)
    this.castle = new Castle(pack)
    this.scene.add(this.track, pack.group, this.castle.group, this.effects.group)
    this.crowd.onGiant = (x, y, z) => {
      this.effects.burst(x, y, z, 26, 5)
      this.effects.dust(x, 0, z, 16, 1.8)
      this.effects.impact(x, y, z, 2.4)
    }
    this.crowd.onSplash = this.splash
    this.crowd.onLand = (x, z, size) => this.effects.dust(x, 0, z, 4, size)
    this.castle.onFall = (x, y, z) => this.effects.dust(x, y, z, 3, 3.4)
    this.dress()
    this.toTitle()
    this.placeCamera(0)
    this.cameraPosition.copy(this.wantPosition)
    this.cameraTarget.copy(this.wantTarget)
  }

  get helmets() {
    return this.pack.helmets
  }

  get swords() {
    return this.pack.swords
  }

  /** For drawing something else on the same canvas. */
  get stage() {
    return { renderer: this.renderer, environment: this.scene.environment }
  }

  get locale() {
    return getLocale(getCurriculum(progress.curriculum).locale)
  }

  /** Puts on whatever the player has chosen. */
  dress() {
    this.crowd.dress(progress)
    this.castle.winnerColour = colours[progress.colour % colours.length]
  }

  private splash = (x: number, z: number) => {
    // Only over the sea, not the castle's island.
    if (z > this.castleZ + 13) this.effects.splash(x, z)
  }

  // ---- Moving between screens ----

  toTitle() {
    this.newLevel()
    this.crowd.pose()
    this.setPhase('title')
  }

  play() {
    if (this.phase === 'title') {
      this.crowd.reset(this.level.start, 0)
      this.effects.burst(0, 1, 0.5, 40, 6)
    }
    sfx.bugle()
    this.setPhase('run')
    speak(this.locale.say.goal(this.level.castle))
    this.lastSpoken = this.time
  }

  next() {
    this.newLevel()
    this.play()
  }

  /** The first retry is the same castle, so what they noticed pays off. Then it changes. */
  retry() {
    if (this.fails >= 2) {
      save({ skill: Math.max(0, progress.skill - 0.3) })
      this.newLevel()
    } else {
      this.build()
    }
    this.play()
  }

  private setPhase(phase: Phase, result?: Result) {
    this.phase = phase
    this.events.waiting(false)
    this.events.phase(phase, result)
  }

  private newLevel() {
    const steps = allSteps(getCurriculum(progress.curriculum))
    const step =
      steps.find((s) => s.id === progress.fixedStep) ??
      steps[Math.min(steps.length - 1, Math.floor(progress.skill))]
    this.level = makeLevel(step, seeded(Math.floor(Math.random() * 2 ** 32)))
    this.fails = 0
    this.events.castle(this.level.castle)
    this.build()
  }

  private build() {
    hush()
    const { level } = this
    this.count = level.start
    this.row = 0
    this.choice = null
    this.nextChoice = null
    this.steps = []
    this.attackTimer = 0
    this.inFlight = 0
    this.sent = 0
    this.waited = 0

    for (const row of this.rows) this.everything(row).forEach((o) => o.dispose())
    this.track.clear()
    let z = -13
    this.rows = level.rows.map(({ lanes, ambush }) => {
      const longest = Math.max(lanes[0].length, lanes[1].length)
      const entry = z
      const first = entry - 2.5
      const exit = first - (longest - 1) * CHAIN_GAP - 3
      z = exit - ROW_GAP - (ambush ? AMBUSH_GAP : 0)
      const obstacles = lanes.map((lane, side) =>
        lane.map((op, i) => {
          // A single gate stands in the middle, opposite a pair.
          const offset = lane.length < longest ? CHAIN_GAP / 2 : i * CHAIN_GAP
          return new Obstacle(op, side as Side, first - offset, this.locale, this.pack, progress.colour)
        }),
      ) as [Obstacle[], Obstacle[]]
      const gang = ambush
        ? new Obstacle({ kind: 'take', n: ambush, look: 'goblins' }, null, exit - 12, this.locale, this.pack, progress.colour)
        : null
      const view: RowView = { ops: lanes, entry, exit, obstacles, ambush: gang }
      this.everything(view).forEach((o) => this.track.add(o.group))
      const posts = Array.from({ length: Math.ceil(entry - exit) }, (_, i) => ({ x: 0, z: entry - i }))
      this.track.add(...this.pack.props.strung('divider', posts))
      return view
    })
    this.castleZ = z - 8
    this.scenery.build(this.castleZ, Math.floor(progress.wins / 2), seeded(progress.wins + 7))
    this.castle.reset(level.castle, this.castleZ)
    this.crowd.reset(level.start, 0)
  }

  // ---- Playing ----

  private everything(row: RowView) {
    return [...row.obstacles[0], ...row.obstacles[1], ...(row.ambush ? [row.ambush] : [])]
  }

  /**
   * Picks a lane. It can be changed until the crowd reaches the fence. Once
   * everything in the lane is behind them, it picks for the next gates instead.
   */
  choose(side: Side) {
    const row = this.rows[this.row]
    if (this.phase !== 'run' || !row) return
    if (this.crowd.z >= row.entry) {
      if (this.choice !== side) sfx.pick()
      this.choice = side
    } else if (this.choice !== null && row.obstacles[this.choice].every((o) => o.used)) {
      if (this.nextChoice !== side) sfx.pick()
      this.nextChoice = side
    }
  }

  update(dt: number) {
    this.time += dt
    if (this.phase === 'run') this.run(dt)
    if (this.phase === 'attack') this.attack(dt)

    this.step = dt
    this.lineUp.knight.length = this.lineUp.foe.length = this.lineUp.brute.length = 0
    this.crowd.update(dt)
    this.castle.update(dt, this.lineUp)
    this.effects.update(dt)
    this.kickUpDust(dt)
    waveBanners(this.time)
    this.shake = Math.max(0, this.shake - dt)

    const wiggle = this.waited > 0 ? Math.sin(this.time * 6) : 0
    this.rows.forEach((row, i) =>
      this.everything(row).forEach((o) => o.update(dt, i === this.row ? wiggle : 0, this.lineUp, this.splash)),
    )
    this.crowd.draw(this.lineUp, this.step)
    this.placeCamera(dt)
  }

  /** Puffs behind a few of the runners at a time. */
  private kickUpDust(dt: number) {
    this.footstep -= dt
    if (!this.crowd.moving || this.footstep > 0) return
    this.footstep = 0.05
    const { running } = this.crowd
    const m = running[Math.floor(Math.random() * running.length)]
    if (m && m.y < 0.1) this.effects.dust(m.x + this.crowd.x, 0, m.z + this.crowd.z + 0.2, 1, m.giant ? 2 : 1)
  }

  private run(dt: number) {
    const { crowd } = this
    const row = this.rows[this.row]
    this.takeSteps(dt)

    // goblins from the row just finished run out to meet the crowd.
    const gang = this.rows[this.row - 1]?.ambush
    const ambushed = gang != null && !gang.used
    if (ambushed) {
      if (crowd.z - gang.z < 11 && gang.charge(dt)) sfx.charge()
      if (crowd.z <= gang.z + gang.reach) {
        gang.trigger()
        this.enter({ kind: 'take', n: this.level.rows[this.row - 1].ambush, look: 'goblins' }, gang)
      }
    }

    const fighting = this.steps[0]?.at.isFight
    const settling = this.steps.length > 0 || crowd.busy
    let speed = fighting ? 0.25 : settling ? 3 : RUN

    let waiting = false
    let targetX = 0
    if (row) {
      const inside = crowd.z < row.entry
      // Hold the middle of the bridge until any ambush has been dealt with.
      if (this.choice !== null && !ambushed && !(fighting && !inside)) targetX = this.choice === 0 ? -LANE_X : LANE_X
      const beforeFence = crowd.z - row.entry
      if (!inside && beforeFence < 2.2) {
        // No rush: the crowd waits here until a side is picked.
        if (this.choice === null) {
          speed = 0
          waiting = true
        } else if (Math.abs(crowd.x - targetX) > 0.45) {
          speed = Math.min(speed, beforeFence * 2)
        }
      }
    } else if (crowd.z <= this.castleZ + 11) {
      speed = 0
      if (!settling) {
        hush()
        crowd.aiming = true
        sfx.bugle()
        this.attackTimer = 0.9
        this.setPhase('attack')
        return
      }
    }

    crowd.moving = speed > 1
    crowd.z -= speed * dt
    crowd.x += (targetX - crowd.x) * (1 - Math.exp(-7 * dt))

    if (row && this.choice !== null && crowd.z < row.entry) {
      row.obstacles[this.choice].forEach((obstacle, i) => {
        if (!obstacle.used && crowd.z <= obstacle.z + obstacle.reach) {
          obstacle.trigger()
          this.enter(row.ops[this.choice!][i], obstacle)
        }
      })
      if (crowd.z <= row.exit) {
        this.row++
        this.choice = this.nextChoice
        this.nextChoice = null
      }
    }

    // While waiting, read the choices aloud for children who can't yet.
    if (waiting !== this.waited > 0) this.events.waiting(waiting)
    this.waited = waiting ? this.waited + dt : 0
    if (row && this.waited > 2.2 && this.time - this.lastSpoken > 8) {
      speak(this.locale.say.lanes(row.ops, this.pack.foes))
      this.lastSpoken = this.time
    }
  }

  private enter(op: Op, obstacle: Obstacle) {
    const after = applyOp(this.count, op)
    const n = Math.abs(after - this.count)
    const change = after > this.count ? 1 : -1
    this.count = after
    const every = obstacle.isFight ? 0.26 : Math.min(0.2, Math.max(0.09, 1.3 / n))
    for (let i = 0; i < n; i++) {
      this.steps.push({
        change,
        every,
        at: obstacle,
        total: i === n - 1 ? after : undefined,
      })
    }
  }

  private takeSteps(dt: number) {
    this.stepTimer -= dt
    if (this.stepTimer > 0 || this.crowd.busy) return
    const step = this.steps.shift()
    if (!step) return
    this.stepTimer = step.every
    const { at } = step
    if (step.change === 1) {
      if (at.isCage) at.release()
      this.crowd.addOne()
    } else if (at.isFight) {
      const target = at.target()
      this.crowd.removeOne({ target, onHit: () => this.punch(at, target) })
    } else {
      this.crowd.removeOne()
    }
    if (step.total !== undefined) speak(this.locale.say.count(step.total))
  }

  private punch(at: Obstacle, target: { x: number; y: number; z: number }) {
    const final = at.hit()
    sfx.clang()
    this.effects.impact(target.x, target.y + 0.8, target.z + 0.5, final ? 1.9 : 1.2)
    this.effects.slash(target.x, target.y + 0.7, target.z + 0.5, final ? 3 : 2.2)
    this.effects.pow(target.x, target.y + 1.3, target.z + 0.3, final ? 2.7 : 1.9)
    this.effects.burst(target.x, target.y + 0.6, target.z, final ? 16 : 5, final ? 6 : 4)
    this.shake = Math.max(this.shake, final ? 0.3 : 0.12)
  }

  private attack(dt: number) {
    this.crowd.moving = false
    this.attackTimer -= dt
    if (this.attackTimer > 0) return
    const { castle, crowd, level } = this

    if (this.sent < level.castle && crowd.running.length > 0) {
      const target = castle.target(this.inFlight)
      let worth = 0
      const shoot: Effects['shoot'] = (from, to, onHit) => {
        sfx.arrow()
        this.effects.shoot(from, to, onHit)
      }
      worth = crowd.launch(target, () => {
        this.inFlight -= worth
        castle.hit(worth)
        this.effects.impact(target.x, target.y + 0.5, target.z + 0.3, worth === 10 ? 3 : 1.2)
        this.effects.dust(target.x, target.y, target.z, worth === 10 ? 12 : 3, worth === 10 ? 2.2 : 1.2)
        this.effects.burst(target.x, target.y + 0.5, target.z, worth === 10 ? 22 : 6, worth === 10 ? 7 : 4)
        if (worth === 10 || Math.random() < 0.4) {
          this.effects.pow(target.x, target.y + 1, target.z + 0.6, worth === 10 ? 4 : 2.2)
        }
        this.shake = worth === 10 ? 0.4 : Math.max(this.shake, 0.1)
      }, shoot)
      this.inFlight += worth
      this.sent += worth
      this.attackTimer = worth === 10 ? 0.5 : 0.17
      return
    }
    if (this.inFlight > 0) return
    if (castle.remaining === 0) this.win()
    else this.lose()
  }

  private win() {
    const earned = stars(this.level, this.count)
    const gain = this.fails > 0 ? 0.15 : [0, 0.1, 0.3, 0.5][earned]
    const last = allSteps(getCurriculum(progress.curriculum)).length - 0.01
    const wins = progress.wins + 1
    const reward = rewards.find((r) => r.wins === wins)
    save({
      wins,
      skill: progress.fixedStep ? progress.skill : Math.min(last, progress.skill + gain),
      // Put new gear on straight away.
      ...(reward ? { [reward.kind]: reward.index } : {}),
    })
    if (reward) this.dress()
    this.crowd.finish('cheer')
    sfx.win()
    for (const x of [-4, 0, 4]) this.effects.burst(x, 3, this.castleZ + 4, 50, 9)
    const lines = this.locale.say.won
    speak(lines[wins % lines.length])
    this.setPhase('won', { stars: earned, missing: 0, reward })
  }

  private lose() {
    this.fails++
    const missing = this.castle.remaining
    this.castle.laugh()
    this.crowd.finish('dizzy')
    sfx.raspberry()
    setTimeout(() => {
      if (this.phase === 'lost') speak(this.locale.say.missing(missing))
    }, 700)
    this.setPhase('lost', { stars: 0, missing, reward: undefined })
  }

  // ---- Drawing ----

  private placeCamera(dt: number) {
    const { x, z } = this.crowd
    const portrait = this.camera.aspect < 1
    if (this.phase === 'title') {
      // In front of the crowd, so you can see their faces.
      this.wantPosition.set(Math.sin(this.time * 0.25) * 1.2, 1.9, portrait ? -8.2 : -6.8)
      this.wantTarget.set(0, portrait ? 0.75 : 0.9, 0)
    } else if (this.phase === 'run') {
      this.wantPosition.set(x * 0.3, 7.6, z + 9.8)
      this.wantTarget.set(x * 0.3, 0.6, z - 6)
    } else {
      // Afterwards, look lower so that the result panel sits below the action.
      const over = this.phase !== 'attack'
      // Phones held sideways have the panel on the right instead.
      const beside = over && innerHeight <= 520 && !portrait
      this.wantPosition.set(beside ? 6 : 0, portrait ? 6.4 : 5.2, this.castleZ + (portrait ? 20 : 17))
      this.wantTarget.set(
        beside ? 6 : 0,
        (portrait ? 1.7 : 2.5) - (over && !beside ? (portrait ? 2.7 : 1.8) : 0),
        this.castleZ,
      )
    }
    const k = 1 - Math.exp(-(this.phase === 'run' ? 5 : 2.6) * dt)
    this.cameraPosition.lerp(this.wantPosition, k)
    this.cameraTarget.lerp(this.wantTarget, k)
    this.camera.position.copy(this.cameraPosition)
    if (this.shake > 0 && !this.calm.matches) {
      this.camera.position.x += Math.sin(this.time * 70) * this.shake * 0.35
      this.camera.position.y += Math.cos(this.time * 60) * this.shake * 0.35
    }
    this.camera.lookAt(this.cameraTarget)
  }

  render() {
    // People far down the bridge are only a few pixels tall, so save the effort.
    const near = (f: Figure) => this.camera.position.z - f.z < FAR
    const { knight, foe, brute } = this.lineUp
    this.pack.draw({ knight: knight.filter(near), foe: foe.filter(near), brute: brute.filter(near) })
    this.effects.draw(this.camera)
    this.scenery.update(this.time, this.cameraPosition, this.cameraTarget)
    this.renderer.render(this.scene, this.camera)

    if (this.phase === 'run') {
      // The number follows behind, so it never hides what's coming.
      this.countDepth += (this.crowd.depth - this.countDepth) * 0.2
      this.projected.set(this.crowd.x, 0, this.crowd.z + this.countDepth + 0.5).project(this.camera)
      const { clientWidth, clientHeight } = this.canvas
      this.events.count(
        // Members mid-way through becoming a giant still count.
        this.crowd.count + this.crowd.members.filter((m) => m.mode === 'merge').length,
        ((this.projected.x + 1) / 2) * clientWidth,
        Math.min(((1 - this.projected.y) / 2) * clientHeight, clientHeight - 62),
      )
    } else {
      this.events.count(null, 0, 0)
    }
  }

  private pixelRatio = Math.min(devicePixelRatio, 2)

  /** Trades sharpness for smoothness on slower phones. */
  lowerQuality() {
    if (this.pixelRatio > 1) {
      this.pixelRatio = Math.max(1, this.pixelRatio - 0.5)
      this.resize()
    } else if (this.renderer.shadowMap.enabled) {
      this.renderer.shadowMap.enabled = false
      this.scenery.sun.castShadow = false
    }
  }

  private resize() {
    const w = innerWidth
    const h = innerHeight
    this.renderer.setPixelRatio(this.pixelRatio)
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    // Always fit the width of the bridge, however narrow the screen.
    const fit = 2 * Math.atan(0.33 / this.camera.aspect) * THREE.MathUtils.RAD2DEG
    this.camera.fov = Math.max(44, Math.min(82, fit))
    this.camera.updateProjectionMatrix()
  }
}
