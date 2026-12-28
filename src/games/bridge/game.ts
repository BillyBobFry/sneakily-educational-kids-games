import * as THREE from 'three'
import { hush, sfx, speak } from '../../audio'
import { allSteps, getCurriculum } from '../../curriculum'
import { getLocale } from '../../locale'
import { progress, save } from '../../progress'
import type { Pose } from './blobs'
import { Castle } from './castle'
import { Crowd } from './crowd'
import { Effects } from './effects'
import { LANE_X, Obstacle, makeGrumpMeshes } from './gates'
import { hatWins, hats } from './geometry'
import { applyOp, makeLevel, seeded, stars, type Level, type Op, type Side } from './level'
import { Scenery } from './scenery'

export type Phase = 'title' | 'run' | 'attack' | 'won' | 'lost'

export interface GameEvents {
  phase(phase: Phase, result?: { stars: number; missing: number; newHat: boolean }): void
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
}

/** One member joining or leaving. */
interface Step {
  change: 1 | -1
  every: number
  grumps?: Obstacle
  /** Set on the last step of a gate. */
  total?: number
}

const RUN = 7.5
const CHAIN_GAP = 6
const ROW_GAP = 13

const fence = new THREE.BoxGeometry(0.34, 0.75, 1)
const fenceMaterials = ['#ffffff', '#ffd23f'].map(
  (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.7 }),
)

export class BridgeGame {
  phase: Phase = 'title'
  level!: Level
  /** The true size of the crowd. The picture catches up one step at a time. */
  count = 0
  row = 0
  choice: Side | null = null

  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400)
  private crowd = new Crowd()
  private castle = new Castle()
  private effects = new Effects()
  private scenery: Scenery
  private grumps = makeGrumpMeshes()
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
  private cameraPosition = new THREE.Vector3()
  private cameraTarget = new THREE.Vector3()
  private wantPosition = new THREE.Vector3()
  private wantTarget = new THREE.Vector3()
  private projected = new THREE.Vector3()
  private grumpPoses: Pose[] = []
  private calm = matchMedia('(prefers-reduced-motion: reduce)')

  constructor(
    private canvas: HTMLCanvasElement,
    private events: GameEvents,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.renderer.shadowMap.enabled = true
    this.scenery = new Scenery(this.scene)
    this.scene.add(
      this.track,
      this.crowd.meshes.group,
      this.castle.group,
      this.grumps.group,
      this.effects.group,
    )
    this.crowd.onGiant = (x, y, z) => this.effects.burst(x, y, z, 26, 5)
    this.wearHat()
    this.resize()
    addEventListener('resize', () => this.resize())
    this.toTitle()
    this.placeCamera(0)
    this.cameraPosition.copy(this.wantPosition)
    this.cameraTarget.copy(this.wantTarget)
  }

  get locale() {
    return getLocale(getCurriculum(progress.curriculum).locale)
  }

  wearHat() {
    this.crowd.meshes.setHat(hats[progress.hat % hats.length]())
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

  private setPhase(phase: Phase, result?: { stars: number; missing: number; newHat: boolean }) {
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
    this.steps = []
    this.attackTimer = 0
    this.inFlight = 0
    this.sent = 0
    this.waited = 0

    for (const row of this.rows) row.obstacles.flat().forEach((o) => o.dispose())
    this.track.clear()
    let z = -13
    this.rows = level.rows.map(({ lanes }) => {
      const longest = Math.max(lanes[0].length, lanes[1].length)
      const entry = z
      const first = entry - 2.5
      const exit = first - (longest - 1) * CHAIN_GAP - 3
      z = exit - ROW_GAP
      const obstacles = lanes.map((lane, side) =>
        lane.map((op, i) => {
          // A single gate stands in the middle, opposite a pair.
          const offset = lane.length < longest ? CHAIN_GAP / 2 : i * CHAIN_GAP
          return new Obstacle(op, side as Side, first - offset, this.locale)
        }),
      ) as [Obstacle[], Obstacle[]]
      obstacles.flat().forEach((o) => this.track.add(o.group))
      for (let f = entry, i = 0; f > exit; f--, i++) {
        const mesh = new THREE.Mesh(fence, fenceMaterials[i % 2])
        mesh.position.set(0, 0.37, f - 0.5)
        mesh.castShadow = true
        this.track.add(mesh)
      }
      return { ops: lanes, entry, exit, obstacles }
    })
    this.castleZ = z - 8
    this.scenery.build(this.castleZ, Math.floor(progress.wins / 2), seeded(progress.wins + 7))
    this.castle.reset(level.castle, this.castleZ)
    this.crowd.reset(level.start, 0)
  }

  // ---- Playing ----

  /** Picks a lane. It can be changed until the crowd reaches the fence. */
  choose(side: Side) {
    const row = this.rows[this.row]
    if (this.phase !== 'run' || !row || this.crowd.z < row.entry) return
    if (this.choice !== side) sfx.pick()
    this.choice = side
  }

  update(dt: number) {
    this.time += dt
    if (this.phase === 'run') this.run(dt)
    if (this.phase === 'attack') this.attack(dt)

    this.crowd.update(dt)
    this.castle.update(dt)
    this.effects.update(dt)
    this.shake = Math.max(0, this.shake - dt)

    const wiggle = this.waited > 0 ? Math.sin(this.time * 6) : 0
    this.grumpPoses.length = 0
    this.rows.forEach((row, i) =>
      row.obstacles.flat().forEach((o) => o.update(dt, i === this.row ? wiggle : 0, this.grumpPoses)),
    )
    this.placeCamera(dt)
  }

  private run(dt: number) {
    const { crowd } = this
    const row = this.rows[this.row]
    this.takeSteps(dt)

    const fighting = this.steps[0]?.grumps !== undefined
    const settling = this.steps.length > 0 || crowd.busy
    let speed = fighting ? 0.25 : settling ? 3 : RUN

    let waiting = false
    let targetX = 0
    if (row) {
      const inside = crowd.z < row.entry
      if (this.choice !== null) targetX = this.choice === 0 ? -LANE_X : LANE_X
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
        this.attackTimer = 0.7
        this.setPhase('attack')
        return
      }
    }

    crowd.moving = speed > 1
    crowd.z -= speed * dt
    crowd.x += (targetX - crowd.x) * (1 - Math.exp(-7 * dt))

    if (row && this.choice !== null && crowd.z < row.entry) {
      row.obstacles[this.choice].forEach((obstacle, i) => {
        if (!obstacle.used && crowd.z <= obstacle.z + (obstacle.isGrumps ? 1.1 : 0.1)) {
          obstacle.trigger()
          this.enter(row.ops[this.choice!][i], obstacle)
        }
      })
      if (crowd.z <= row.exit) {
        this.row++
        this.choice = null
      }
    }

    // While waiting, read the choices aloud for children who can't yet.
    if (waiting !== this.waited > 0) this.events.waiting(waiting)
    this.waited = waiting ? this.waited + dt : 0
    if (row && this.waited > 2.2 && this.time - this.lastSpoken > 8) {
      speak(this.locale.say.lanes(row.ops))
      this.lastSpoken = this.time
    }
  }

  private enter(op: Op, obstacle: Obstacle) {
    const after = applyOp(this.count, op)
    const n = Math.abs(after - this.count)
    const change = after > this.count ? 1 : -1
    this.count = after
    const every = obstacle.isGrumps ? 0.32 : Math.min(0.2, Math.max(0.09, 1.3 / n))
    for (let i = 0; i < n; i++) {
      this.steps.push({
        change,
        every,
        grumps: obstacle.isGrumps ? obstacle : undefined,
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
    if (step.change === 1) this.crowd.addOne()
    else this.crowd.removeOne(step.grumps ? 'bonk' : 'float')
    step.grumps?.knockOne()
    if (step.total !== undefined) speak(this.locale.say.count(step.total))
  }

  private attack(dt: number) {
    this.crowd.moving = false
    this.attackTimer -= dt
    if (this.attackTimer > 0) return
    const { castle, crowd, level } = this

    if (this.sent < level.castle && crowd.running.length > 0) {
      const target = castle.target(this.inFlight)
      let worth = 0
      worth = crowd.launch(target, () => {
        this.inFlight -= worth
        castle.hit(worth)
        this.effects.burst(target.x, target.y + 0.5, target.z, worth === 10 ? 22 : 6, worth === 10 ? 7 : 4)
        this.shake = worth === 10 ? 0.4 : Math.max(this.shake, 0.1)
      })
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
    const gain = this.fails > 0 ? 0.15 : [0, 0.2, 0.35, 0.5][earned]
    const last = allSteps(getCurriculum(progress.curriculum)).length - 0.01
    const wins = progress.wins + 1
    const newHat = hatWins.indexOf(wins)
    save({
      wins,
      skill: progress.fixedStep ? progress.skill : Math.min(last, progress.skill + gain),
      ...(newHat > 0 ? { hat: newHat } : {}),
    })
    if (newHat > 0) this.wearHat()
    this.crowd.finish('cheer')
    sfx.win()
    for (const x of [-4, 0, 4]) this.effects.burst(x, 3, this.castleZ + 4, 50, 9)
    const lines = this.locale.say.won
    speak(lines[wins % lines.length])
    this.setPhase('won', { stars: earned, missing: 0, newHat: newHat > 0 })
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
    this.setPhase('lost', { stars: 0, missing, newHat: false })
  }

  // ---- Drawing ----

  private placeCamera(dt: number) {
    const { x, z } = this.crowd
    const portrait = this.camera.aspect < 1
    if (this.phase === 'title') {
      // In front of the crowd, so you can see their faces.
      this.wantPosition.set(Math.sin(this.time * 0.25) * 1.2, 1.9, portrait ? -8 : -7.6)
      this.wantTarget.set(0, portrait ? 1.7 : 1.5, 1)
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
        (portrait ? 2.4 : 2.9) - (over && !beside ? (portrait ? 3.4 : 2.2) : 0),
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
    this.crowd.draw()
    this.grumps.draw(this.grumpPoses)
    this.effects.draw(this.crowd.bubbles)
    this.scenery.update(this.time, this.cameraPosition.clone().setY(0))
    this.renderer.render(this.scene, this.camera)

    if (this.phase === 'run') {
      this.projected.set(this.crowd.x, this.crowd.height + 0.35, this.crowd.z + 0.3).project(this.camera)
      this.events.count(
        // Members mid-way through becoming a giant still count.
        this.crowd.count + this.crowd.members.filter((m) => m.mode === 'merge').length,
        ((this.projected.x + 1) / 2) * this.canvas.clientWidth,
        ((1 - this.projected.y) / 2) * this.canvas.clientHeight,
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
