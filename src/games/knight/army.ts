import * as THREE from 'three'
import { sfx } from '../../audio'
import type { Art, LineUp } from '../../world/art'
import type { Effects } from '../../world/effects'
import type { Figure } from '../../world/figure'
import { colours, skins } from '../../world/looks'
import { army, RADIUS, type Spot } from './arena'

/** How big everybody is drawn. */
const SIZE = 1.08
/** Where a rider sits, and where the horse's legs join on. */
const SADDLE = 1.42
const HIP = 0.82
const hips = [
  [0.2, 0.52, 0],
  [-0.2, 0.52, 0.6],
  [0.2, -0.5, Math.PI],
  [-0.2, -0.5, Math.PI + 0.6],
] as const

export interface Unit {
  horse?: { body: THREE.Group; legs: THREE.Mesh[] }
  figure: Figure
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  yaw: number
  /** How far through its stride. */
  stride: number
  /** `joining` is ten people running together to become a horse. */
  state: 'here' | 'joining' | 'flying' | 'gone'
  time: number
}

export type Doing = 'march' | 'fight' | 'cheer' | 'dazed'

/** The player's army: a horse for every ten, and a person for every one left over. The first of them leads. */
export class Army {
  units: Unit[] = []
  private leaving: Unit[] = []
  private trail = 0
  private readonly gear: string[]

  constructor(
    private readonly art: Art,
    private readonly effects: Effects,
    private readonly scene: THREE.Object3D,
    helmet: number,
    sword: number,
  ) {
    this.gear = ['body', 'cape', 'tabard', 'skirt', 'shield0', `helmet${helmet}`, `crest${helmet}`, `sword${sword}`]
  }

  get leader() {
    return this.units[0]
  }

  /** How much room the whole army takes up, from 0 to 1. */
  get spread() {
    return Math.min(1, (this.units.length - 1) / 11)
  }

  /** Changes how many there are. New ones run in from `from`. Returns whether a horse came or went. */
  set(strength: number, from: Spot, quietly = false) {
    const want = army(strength)
    const lead = this.leader ? { x: this.leader.x, z: this.leader.z, yaw: this.leader.yaw } : { ...from, yaw: 0 }
    const horses = this.units.filter((unit) => unit.horse)
    const people = this.units.filter((unit) => !unit.horse)
    const change = want.horses - horses.length

    while (horses.length > want.horses) {
      // A horse breaks up into people again.
      const gone = horses.pop()!
      this.discard(gone)
      if (!quietly) this.effects.poof(gone.x, 1.2, gone.z, 1.5)
      from = gone
    }
    while (people.length > want.people) {
      const gone = people.pop()!
      if (change > 0 && !quietly) {
        gone.state = 'joining'
        gone.time = 0
        this.leaving.push(gone)
      } else if (quietly) this.discard(gone)
      else this.throwOut(gone, from)
    }
    while (horses.length < want.horses) {
      horses.push(this.recruit(true, lead))
      if (!quietly) {
        this.effects.poof(lead.x, 1.4, lead.z, 1.9)
        this.effects.sparkle(lead.x, 1.8, lead.z, 18, 2.2, ['#ffd23f', '#fff7c0'])
      }
    }
    while (people.length < want.people) people.push(this.recruit(false, from))

    this.units = [...horses, ...people]
    // Whoever is in front now takes over where the last one was.
    if (this.leader) Object.assign(this.leader, lead)
    for (const unit of this.units) unit.figure.wearing.delete('banner')
    this.leader?.figure.wearing.add('banner')
    return Math.sign(change)
  }

  private recruit(horse: boolean, { x, z }: Spot): Unit {
    const figure = this.art.figure('knight', ...this.gear)
    figure.team.set(colours[1])
    figure.skin.set(skins[Math.floor(Math.random() * skins.length)])
    const unit: Unit = {
      figure,
      x: x + (Math.random() - 0.5) * 0.8,
      y: 0,
      z: z + (Math.random() - 0.5) * 0.8,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: this.trail,
      stride: Math.random() * 6,
      state: 'here',
      time: 0,
    }
    if (horse) {
      const body = new THREE.Group()
      const legs = hips.map(([side, along]) => {
        const leg = this.art.props.one('horse-leg')
        leg.position.set(side, HIP, along)
        return leg
      })
      body.add(this.art.props.one('horse'), ...legs)
      this.scene.add(body)
      unit.horse = { body, legs }
    }
    return unit
  }

  private discard(unit: Unit) {
    unit.state = 'gone'
    if (unit.horse) this.scene.remove(unit.horse.body)
  }

  clear() {
    for (const unit of [...this.units, ...this.leaving]) this.discard(unit)
    this.units = []
    this.leaving = []
  }

  /** Sent flying, away from whoever did it. */
  private throwOut(unit: Unit, by: Spot) {
    const away = Math.atan2(unit.x - by.x, unit.z - by.z) + (Math.random() - 0.5) * 1.2
    const power = 7 + Math.random() * 4
    Object.assign(unit, {
      state: 'flying',
      time: 0,
      vx: Math.sin(away) * power,
      vz: Math.cos(away) * power,
      vy: 8 + Math.random() * 3,
    })
    this.leaving.push(unit)
  }

  /** Everybody but the leader goes flying. */
  scatter(by: Spot) {
    for (const unit of this.units.splice(1)) this.throwOut(unit, by)
  }

  /** Everybody swings. */
  strike() {
    this.units.forEach(({ figure }, i) => {
      const clip = i % 2 ? 'chop' : 'slash'
      figure.play(clip, { loop: false, restart: true, fade: 0.05, speed: 1.9, from: 0.2 + Math.random() * 0.15 })
    })
  }

  /** Whether any of them is this close to somebody. */
  touches({ x, z }: Spot, room: number) {
    return this.units.some((unit) => Math.hypot(unit.x - x, unit.z - z) < room + (unit.horse ? 0.7 : 0.35))
  }

  /** Where the next one stands behind the leader, as across and back. */
  private slots() {
    const horses = this.units.filter((unit) => unit.horse).length
    const spots: [number, number][] = []
    // Horses three abreast, then people in rows of four or five.
    for (let i = 1; i < horses; i++) {
      const row = Math.floor(i / 3)
      spots.push([[0, -1.7, 1.7][i % 3], row * 2.6 + (i % 3 ? 0.7 : 0)])
    }
    const people = this.units.length - horses
    const back = horses ? Math.ceil(horses / 3) * 2.6 - 0.5 : 1.15
    const count = horses ? people : people - 1
    const wide = count > 4 ? 5 : 4
    for (let i = 0; i < count; i++) {
      const row = Math.floor(i / wide)
      const inRow = Math.min(wide, count - row * wide)
      spots.push([((i % wide) - (inRow - 1) / 2) * 0.95, back + row * 1.05])
    }
    return spots
  }

  /** The leader goes exactly where he's told, and the rest follow. */
  update(
    dt: number,
    at: Spot & { y: number; yaw: number },
    doing: Doing,
    lineUp: LineUp,
    foe?: Spot & { size: number },
  ) {
    const turn = (from: number, to: number, k: number) =>
      from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * Math.min(1, k)
    this.trail = turn(this.trail, at.yaw, dt * 4)
    const slots = this.slots()
    const across = { x: Math.cos(this.trail), z: -Math.sin(this.trail) }
    const back = { x: -Math.sin(this.trail), z: -Math.cos(this.trail) }

    this.units.forEach((unit, i) => {
      const before = { x: unit.x, z: unit.z }
      if (i === 0) {
        Object.assign(unit, { x: at.x, y: at.y, z: at.z, yaw: at.yaw })
      } else {
        const [side, behind] = slots[i - 1]
        let x = at.x + across.x * side + back.x * behind
        let z = at.z + across.z * side + back.z * behind
        if (doing === 'fight' && foe) {
          // Round both sides, leaving the front for the leader.
          const a = Math.atan2(at.x - foe.x, at.z - foe.z) + (i % 2 ? 1 : -1) * (0.55 + Math.floor((i - 1) / 2) * 0.42)
          const room = foe.size * 0.55 + (unit.horse ? 1.5 : 0.75) + (i > 7 ? 0.9 : 0)
          x = foe.x + Math.sin(a) * room
          z = foe.z + Math.cos(a) * room
        }
        const far = Math.hypot(x, z)
        if (far > RADIUS + 0.4) {
          x *= (RADIUS + 0.4) / far
          z *= (RADIUS + 0.4) / far
        }
        const dx = x - unit.x
        const dz = z - unit.z
        const gap = Math.hypot(dx, dz)
        const speed = gap < 0.08 ? 0 : Math.min(gap * 7, 10.5)
        const grip = 1 - Math.exp(-dt * 12)
        unit.vx += ((dx / (gap || 1)) * speed - unit.vx) * grip
        unit.vz += ((dz / (gap || 1)) * speed - unit.vz) * grip
        unit.x += unit.vx * dt
        unit.z += unit.vz * dt
      }
      const pace = dt > 0 ? Math.hypot(unit.x - before.x, unit.z - before.z) / dt : 0
      if (i > 0) {
        const facing =
          doing === 'cheer' ? 0 : doing === 'fight' && foe ? Math.atan2(foe.x - unit.x, foe.z - unit.z) : at.yaw
        unit.yaw = turn(unit.yaw, pace > 1.5 && doing !== 'fight' ? Math.atan2(unit.vx, unit.vz) : facing, dt * 11)
      }
      this.pose(unit, pace, doing, i)
      this.place(unit, pace, dt)
      lineUp.knight.push(unit.figure)
    })

    for (const unit of this.leaving) {
      unit.time += dt
      if (unit.state === 'joining') {
        const k = 1 - Math.exp(-dt * 14)
        unit.x += (at.x - unit.x) * k
        unit.z += (at.z - unit.z) * k
        unit.y = Math.sin(Math.min(1, unit.time / 0.22) * Math.PI) * 0.8
        if (unit.time > 0.22) this.discard(unit)
      } else {
        unit.x += unit.vx * dt
        unit.y += unit.vy * dt
        unit.z += unit.vz * dt
        unit.vy -= 17 * dt
        unit.figure.play('air', { fade: 0.05, speed: 3 })
        unit.figure.tumble = -unit.time * 9
        if (unit.y < 0 && Math.hypot(unit.x, unit.z) < RADIUS + 1.6) {
          unit.y = 0
          unit.vy = 6.5
          sfx.boing()
        }
        if (unit.y < -3) {
          this.effects.splash(unit.x, unit.z)
          sfx.splash()
          this.discard(unit)
        }
      }
      if (unit.state === 'gone') continue
      this.place(unit, 0, dt)
      lineUp.knight.push(unit.figure)
    }
    this.leaving = this.leaving.filter((unit) => unit.state !== 'gone')
  }

  private pose({ figure, horse }: Unit, pace: number, doing: Doing, i: number) {
    const swinging = (figure.playing === 'chop' || figure.playing === 'slash') && figure.progress < 0.9
    if (doing === 'dazed') figure.play(horse ? 'sit' : 'dazed', { fade: 0.2 })
    else if (swinging) return
    else if (doing === 'cheer') figure.play('cheer', { fade: 0.2, speed: 0.9 + (i % 3) * 0.1 })
    else if (horse) figure.play('sit', { fade: 0.15 })
    else if (pace > 0.9) figure.play('run', { fade: 0.12, speed: 0.6 + Math.min(1, pace / 8) })
    else figure.play('idle', { fade: 0.2 })
  }

  private place(unit: Unit, pace: number, dt: number) {
    const { figure, horse } = unit
    let up = 0
    if (horse) {
      const { body, legs } = horse
      unit.stride += dt * (2 + pace * 2.1)
      const swing = Math.min(0.75, pace * 0.13)
      legs.forEach((leg, i) => {
        leg.rotation.x = Math.sin(unit.stride + hips[i][2]) * swing
      })
      up = Math.abs(Math.sin(unit.stride)) * swing * 0.22
      const tumbling = unit.state === 'flying' ? -unit.time * 7 : 0
      body.position.set(unit.x, unit.y + up, unit.z)
      body.rotation.set(Math.sin(unit.stride) * swing * 0.1 + tumbling, unit.yaw, 0, 'YXZ')
      body.scale.setScalar(SIZE)
      const seated = figure.playing === 'sit'
      up += (seated ? SADDLE : SADDLE - 0.1) * SIZE
    }
    figure.x = unit.x
    figure.y = unit.y + up
    figure.z = unit.z
    figure.yaw = unit.yaw
    figure.scale = SIZE
    figure.update(dt)
  }

  /** How high the leader's head is. */
  get tall() {
    return (this.leader?.horse ? SADDLE + 2.05 : 2.05) * SIZE + (this.leader?.y ?? 0)
  }

  flash() {
    for (const { figure } of this.units) figure.flash = 1
  }
}
