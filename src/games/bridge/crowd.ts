import { sfx } from '../../audio'
import { BlobMeshes, type Pose } from './blobs'

export const GIANT_SCALE = 2.1
const TEN = 10

type Mode =
  | 'run'
  | 'merge' // hopping together to become a giant
  | 'float' // drifting off in a bubble
  | 'charge' // leaping at a Grump
  | 'bonk' // knocked off the bridge by a Grump
  | 'launch' // flying at the castle
  | 'bounce' // bouncing back off the castle
  | 'cheer'
  | 'dizzy'

export interface Member {
  giant: boolean
  mode: Mode
  /** Position relative to the crowd while running, and in the world otherwise. */
  x: number
  y: number
  z: number
  slotX: number
  slotZ: number
  scale: number
  phase: number
  yaw: number
  spin: number
  time: number
  vx: number
  vy: number
  vz: number
  from?: { x: number; y: number; z: number }
  to?: { x: number; y: number; z: number }
  onHit?: () => void
}

export type Bubble = { x: number; y: number; z: number; r: number }

const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt)

/**
 * The player's crowd. Ones stand in rows of five like a ten frame. When the
 * frame fills up, those ten turn into a giant, so the crowd always shows tens
 * and ones.
 */
export class Crowd {
  readonly meshes = new BlobMeshes(140, { one: '#ff3f74', giant: '#ffc21f' })
  readonly bubbles: Bubble[] = []
  members: Member[] = []
  x = 0
  z = 0
  moving = false
  /** Called when a new giant arrives, to add some sparkle. */
  onGiant: (x: number, y: number, z: number) => void = () => {}

  private clock = 0
  private merging = 0

  reset(count: number, z: number) {
    this.members = []
    this.x = 0
    this.z = z
    this.merging = 0
    for (let i = 0; i < Math.floor(count / TEN); i++) this.spawn(true, 0, 0)
    for (let i = 0; i < count % TEN; i++) this.spawn(false, 0, 0)
    this.arrange()
    for (const m of this.members) {
      m.x = m.slotX
      m.z = m.slotZ
      m.scale = this.fullScale(m)
    }
  }

  /** A group photo for the title screen: a giant with friends around it. */
  pose() {
    this.reset(17, 0)
    const spots = [[-1.5, 0.5], [1.5, 0.5], [-1.05, -0.5], [1.05, -0.5], [-0.4, -1], [0.4, -1], [0, 2.3]]
    let i = 0
    for (const m of this.members) {
      if (m.giant) [m.slotX, m.slotZ] = [0, 0.7]
      else [m.slotX, m.slotZ] = spots[i++]
      m.x = m.slotX
      m.z = m.slotZ
    }
  }

  get running() {
    return this.members.filter((m) => m.mode === 'run')
  }

  get count() {
    return this.running.reduce((sum, m) => sum + (m.giant ? TEN : 1), 0)
  }

  /** True while ten are turning into a giant. */
  get busy() {
    return this.merging > 0
  }

  /** How far the back row is behind the front. */
  get depth() {
    return Math.max(0, ...this.running.map((m) => m.slotZ + (m.giant ? 0.3 : 0)))
  }

  private fullScale(m: Member) {
    return m.giant ? GIANT_SCALE : 1
  }

  private spawn(giant: boolean, x: number, z: number): Member {
    const m: Member = {
      giant, x, z,
      mode: 'run',
      y: 0,
      slotX: x,
      slotZ: z,
      scale: 0.05,
      phase: Math.random() * Math.PI * 2,
      yaw: Math.PI,
      spin: 0,
      time: 0,
      vx: 0, vy: 0, vz: 0,
    }
    this.members.push(m)
    return m
  }

  /** Giants go in front in pairs, with the ones behind them in rows of five. */
  private arrange() {
    const giants = this.running.filter((m) => m.giant)
    const ones = this.running.filter((m) => !m.giant)
    giants.forEach((m, i) => {
      const inRow = Math.min(2, giants.length - Math.floor(i / 2) * 2)
      m.slotX = ((i % 2) - (inRow - 1) / 2) * 1.35
      m.slotZ = 0.3 + Math.floor(i / 2) * 1.15
    })
    const back = giants.length ? 0.45 + Math.ceil(giants.length / 2) * 1.15 : 0
    ones.forEach((m, i) => {
      const inRow = Math.min(5, ones.length - Math.floor(i / 5) * 5)
      m.slotX = ((i % 5) - (inRow - 1) / 2) * 0.6
      m.slotZ = back + Math.floor(i / 5) * 0.68
    })
  }

  addOne() {
    const x = (Math.random() - 0.5) * 2
    this.spawn(false, x, -0.8).y = 1.2
    sfx.join(this.count - 1)
    if (this.running.filter((m) => !m.giant).length === TEN) this.startMerge()
    this.arrange()
  }

  private startMerge() {
    this.merging = 0.45
    for (const m of this.running) {
      if (m.giant) continue
      m.mode = 'merge'
      m.time = 0
      m.from = { x: m.x, y: m.y, z: m.z }
    }
  }

  /**
   * One member drifts away or, given a target, leaps at it from the front row.
   * A giant splits back into ten if there are no ones left to give.
   */
  removeOne(attack?: { target: { x: number; y: number; z: number }; onHit: () => void }) {
    if (!this.running.some((m) => !m.giant)) {
      const giant = this.running.findLast((m) => m.giant)
      if (!giant) return
      this.members.splice(this.members.indexOf(giant), 1)
      sfx.split()
      for (let i = 0; i < TEN; i++) {
        const m = this.spawn(false, giant.x + (Math.random() - 0.5), giant.z + (Math.random() - 0.5))
        m.scale = 0.8
        m.y = 0.8 + Math.random()
      }
    }
    const ones = this.running.filter((one) => !one.giant)
    const m = attack ? ones[0] : ones[ones.length - 1]
    m.time = 0
    m.x += this.x
    m.z += this.z
    if (attack) {
      m.mode = 'charge'
      m.from = { x: m.x, y: m.y, z: m.z }
      m.to = attack.target
      m.onHit = attack.onHit
    } else {
      m.mode = 'float'
      m.vx = (Math.random() - 0.5) * 1.6
      sfx.leave()
    }
    this.arrange()
  }

  /** Sends the next member at the castle. Giants go first. Returns what it is worth. */
  launch(target: { x: number; y: number; z: number }, onHit: () => void): number {
    const m = this.running.find((r) => r.giant) ?? this.running[0]
    if (!m) return 0
    m.mode = 'launch'
    m.time = 0
    m.x += this.x
    m.z += this.z
    m.from = { x: m.x, y: m.y, z: m.z }
    m.to = target
    m.onHit = onHit
    return m.giant ? TEN : 1
  }

  /** Everyone still standing celebrates, or sits down in a daze. */
  finish(mode: 'cheer' | 'dizzy') {
    for (const m of this.members) {
      if (m.mode === 'run') {
        // Anyone who wasn't needed somersaults over to join the others.
        m.x += this.x
        m.z += this.z
        m.mode = 'bounce'
        m.time = 0
        m.vx = (Math.random() - 0.5) * 5
        m.vy = 8.5
        m.vz = -8.5
      }
      if (m.mode === 'cheer' || m.mode === 'dizzy') m.mode = mode
    }
    this.finishMode = mode
  }
  private finishMode: 'cheer' | 'dizzy' = 'cheer'

  update(dt: number) {
    this.clock += dt
    if (this.merging > 0) {
      this.merging -= dt
      if (this.merging <= 0) this.finishMerge()
    }

    for (const m of this.members) {
      m.time += dt
      switch (m.mode) {
        case 'run':
          m.x += (m.slotX - m.x) * ease(9, dt)
          m.z += (m.slotZ - m.z) * ease(9, dt)
          m.y = Math.max(0, m.y - 5 * dt)
          m.scale += (this.fullScale(m) - m.scale) * ease(12, dt)
          break
        case 'merge': {
          const t = Math.min(1, m.time / 0.45)
          m.x = m.from!.x * (1 - t * t)
          m.z = m.from!.z + (0.5 - m.from!.z) * t * t
          m.y = Math.sin(t * Math.PI) * 1.5
          m.scale = 1 + t * 0.25
          break
        }
        case 'float':
          m.y += (1.2 + m.time * 2.2) * dt
          m.x += (m.vx + Math.sin(m.time * 4 + m.phase)) * dt
          m.yaw += dt * 2
          break
        case 'charge': {
          const t = Math.min(1, m.time / 0.17)
          m.x = m.from!.x + (m.to!.x - m.from!.x) * t
          m.z = m.from!.z + (m.to!.z + 0.5 - m.from!.z) * t
          m.y = m.from!.y + (m.to!.y - m.from!.y) * t + Math.sin(t * Math.PI) * 0.7
          if (t === 1) {
            m.onHit?.()
            m.mode = 'bonk'
            m.vx = (Math.sign(m.x) || 1) * (5 + Math.random() * 4)
            m.vy = 8 + Math.random() * 3
            m.vz = 1 + Math.random() * 3
            m.spin = 10
          }
          break
        }
        case 'bonk':
        case 'bounce':
          m.x += m.vx * dt
          m.y += m.vy * dt
          m.z += m.vz * dt
          m.vy -= 20 * dt
          if (m.mode === 'bounce' && m.y <= 0 && m.vy < 0) {
            m.y = 0
            m.mode = this.finishMode
          }
          break
        case 'launch': {
          const t = Math.min(1, m.time / 0.42)
          m.x = m.from!.x + (m.to!.x - m.from!.x) * t
          m.z = m.from!.z + (m.to!.z - m.from!.z) * t
          m.y = m.from!.y + (m.to!.y - m.from!.y) * t + Math.sin(t * Math.PI) * 2.2
          if (t === 1) {
            m.onHit?.()
            m.mode = 'bounce'
            m.vx = (Math.random() - 0.5) * 5
            m.vy = 5 + Math.random() * 3
            m.vz = 3 + Math.random() * 3
          }
          break
        }
      }
    }
    this.members = this.members.filter(
      (m) => !(m.mode === 'bonk' && m.y < -6) && !(m.mode === 'float' && m.time > 3),
    )
  }

  private finishMerge() {
    this.members = this.members.filter((m) => m.mode !== 'merge')
    const giant = this.spawn(true, 0, 0.5)
    giant.scale = 1
    giant.y = 0.6
    this.arrange()
    sfx.giant()
    this.onGiant(this.x, 1.4, this.z + 0.5)
  }

  /** `others` are friends still in cages, who are drawn like the crowd. */
  draw(others: Pose[]) {
    this.bubbles.length = 0
    const poses: Pose[] = this.members.map((m) => {
      const local = m.mode === 'run' || m.mode === 'merge'
      const beat = this.clock * (m.giant ? 9 : 13) + m.phase
      const pose: Pose = {
        x: m.x + (local ? this.x : 0),
        y: m.y,
        z: m.z + (local ? this.z : 0),
        scale: m.scale,
        stretch: 1,
        yaw: m.yaw,
        pitch: 0,
        roll: 0,
        giant: m.giant,
      }
      if (m.mode === 'run') {
        const pace = this.moving ? 1 : 0.35
        pose.y += Math.abs(Math.sin(beat)) * 0.17 * pace * m.scale
        pose.stretch = 1 + Math.sin(beat * 2) * 0.07 * pace
        pose.roll = Math.sin(beat) * 0.13 * pace
        pose.pitch = this.moving ? 0.1 : 0
      } else if (m.mode === 'float') {
        this.bubbles.push({ x: pose.x, y: pose.y + 0.42, z: pose.z, r: 0.62 })
      } else if (m.mode === 'bonk') {
        pose.pitch = m.time * m.spin
      } else if (m.mode === 'launch' || m.mode === 'charge') {
        pose.pitch = 1.1
        pose.stretch = 1.15
      } else if (m.mode === 'bounce') {
        pose.pitch = -m.time * 7
      } else if (m.mode === 'cheer') {
        m.yaw += (0 - m.yaw) * 0.12
        pose.y += Math.abs(Math.sin(this.clock * 6 + m.phase)) * 0.5 * m.scale
        pose.stretch = 1 + Math.sin(this.clock * 12 + m.phase * 2) * 0.1
      } else if (m.mode === 'dizzy') {
        m.yaw += (0 - m.yaw) * 0.12
        pose.roll = Math.sin(this.clock * 3 + m.phase) * 0.35
        pose.pitch = Math.cos(this.clock * 3 + m.phase) * 0.25
        pose.stretch = 0.85
      }
      return pose
    })
    poses.push(...others)
    this.meshes.draw(poses)
  }
}
