import { sfx } from '../../audio'
import { FigureMeshes, type Pose } from './figures'
import { GIANT_COLOUR, colours, skins } from './gear'
import { helmetGeometry, knightParts, swordArm } from './geometry'

export const GIANT_SCALE = 2.1
const TEN = 10

type Mode =
  | 'run'
  | 'merge' // hopping together to become a giant
  | 'charge' // leaping at a goblin
  | 'bonk' // knocked off the bridge by a goblin
  | 'launch' // leaping at the castle
  | 'shot' // has fired an arrow at the castle
  | 'bounce' // bouncing back off the castle
  | 'cheer'
  | 'dizzy'

export interface Member {
  giant: boolean
  skin: string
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

type Spot = { x: number; y: number; z: number }

const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt)

/**
 * The player's army. They are the hero, a captain with a cape who counts as one
 * of the knights and grows into the giant when ten join up. Ones stand in rows of five like a ten frame. When the
 * frame fills up, those ten turn into a giant, so the army always shows tens
 * and ones.
 */
export class Crowd {
  readonly meshes = new FigureMeshes(110, knightParts(), { one: colours[0], giant: GIANT_COLOUR })
  members: Member[] = []
  x = 0
  z = 0
  moving = false
  /** Called when a new giant arrives, to add some sparkle. */
  onGiant: (x: number, y: number, z: number) => void = () => {}
  /** Called when someone lands in the sea. */
  onSplash: (x: number, z: number) => void = () => {}
  private hero: Member | undefined
  private heroSkin = skins[0]

  private clock = 0
  private merging = 0

  constructor() {
    this.meshes.addCape()
  }

  reset(count: number, z: number) {
    this.members = []
    this.x = 0
    this.z = z
    this.merging = 0
    this.aiming = false
    this.hero = undefined
    for (let i = 0; i < Math.floor(count / TEN); i++) this.spawn(true, 0, 0)
    for (let i = 0; i < count % TEN; i++) this.spawn(false, 0, 0)
    this.arrange()
    for (const m of this.members) {
      m.x = m.slotX
      m.z = m.slotZ
      m.scale = this.fullScale(m)
    }
  }

  /** Dresses the whole army to match the player's choices. */
  dress(look: { colour: number; skin: number; helmet: number; sword: number }) {
    this.meshes.setPart('arm', swordArm(look.sword))
    this.meshes.setPart('helmet', helmetGeometry(look.helmet))
    this.meshes.setColors({ one: colours[look.colour % colours.length], giant: GIANT_COLOUR })
    this.heroSkin = skins[look.skin % skins.length]
  }

  /** A group photo for the title screen, with the hero at the front. */
  pose() {
    this.reset(17, 0)
    const spots = [[0, -1.5], [-0.95, -0.9], [0.95, -0.9], [-1.65, 0.1], [1.65, 0.1], [-2.2, 1.2], [2.2, 1.2]]
    let i = 0
    for (const m of this.members) {
      if (m.giant) [m.slotX, m.slotZ] = [0, 0.7]
      else [m.slotX, m.slotZ] = spots[i++]
      m.x = m.slotX
      m.z = m.slotZ
    }
    this.hero = this.members.find((m) => !m.giant)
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
      skin: skins[Math.floor(Math.random() * skins.length)],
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
    const { running } = this
    const giants = running.filter((m) => m.giant)
    const ones = running.filter((m) => !m.giant)
    if (!this.hero || !running.includes(this.hero) || (giants.length && !this.hero.giant)) {
      this.hero = giants[0] ?? ones[0]
    }
    if (this.hero && !giants.length) {
      // The captain takes the middle of the front row.
      ones.splice(ones.indexOf(this.hero), 1)
      ones.splice(Math.floor(Math.min(4, ones.length) / 2), 0, this.hero)
    }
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
   * One member is flung off the bridge or, given a target, leaps at it.
   * The hero always goes last.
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
    const others = ones.filter((one) => one !== this.hero)
    const m = (attack ? others[0] : others[others.length - 1]) ?? ones[0]
    m.time = 0
    m.x += this.x
    m.z += this.z
    if (attack) {
      m.mode = 'charge'
      m.from = { x: m.x, y: m.y, z: m.z }
      m.to = attack.target
      m.onHit = attack.onHit
    } else {
      m.mode = 'bonk'
      m.vx = (Math.sign(this.x) || (Math.random() < 0.5 ? -1 : 1)) * (4.5 + Math.random() * 3)
      m.vy = 9 + Math.random() * 2
      m.vz = -1 + Math.random() * 3
      m.spin = 7
      sfx.leave()
    }
    this.arrange()
  }

  /** Knights behind the front row swap their swords for bows. */
  private isArcher(m: Member) {
    return !m.giant && m !== this.hero && m.slotZ > 0.5
  }

  /**
   * Sends the next member at the castle, and returns what it is worth. Giants
   * lead the charge, then swords, while archers shoot from where they stand.
   */
  launch(target: Spot, onHit: () => void, shoot: (from: Spot, to: Spot, onHit: () => void) => void): number {
    const { running } = this
    const m = running.find((r) => r.giant) ?? running.find((r) => !this.isArcher(r)) ?? running[0]
    if (!m) return 0
    if (this.isArcher(m)) {
      m.mode = 'shot'
      m.time = 0
      m.x += this.x
      m.z += this.z
      shoot({ x: m.x - 0.2, y: 0.6, z: m.z - 0.3 }, target, onHit)
      return 1
    }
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
      if (m.mode === 'run' || m.mode === 'shot') {
        // Everyone else somersaults over to join them.
        if (m.mode === 'run') {
          m.x += this.x
          m.z += this.z
        }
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

  /** True once the army has lined up for the castle and archers are ready. */
  aiming = false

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
          if (m.y > -3.1 && m.y + (m.vy - 20 * dt) * dt <= -3.1) this.onSplash(m.x, m.z)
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
      (m) => !(m.mode === 'bonk' && m.y < -6),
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

  /** `others` are friends still in cages, who are drawn like the army. */
  draw(others: Pose[]) {
    const { clock } = this
    const poses: Pose[] = this.members.map((m) => {
      const local = m.mode === 'run' || m.mode === 'merge'
      const beat = clock * (m.giant ? 8 : 12) + m.phase
      const archer = (this.aiming && m.mode === 'run' && this.isArcher(m)) || m.mode === 'shot'
      const pose: Pose = {
        x: m.x + (local ? this.x : 0),
        y: m.y,
        z: m.z + (local ? this.z : 0),
        scale: m.scale,
        stretch: 1,
        yaw: m.yaw,
        pitch: 0,
        roll: 0,
        legs: 0,
        arm: 0,
        skin: m === this.hero ? this.heroSkin : m.skin,
        giant: m.giant,
        hero: m === this.hero,
        archer,
      }
      switch (m.mode) {
        case 'run':
          if (this.moving) {
            pose.y += Math.abs(Math.cos(beat)) * 0.09 * m.scale
            pose.legs = Math.sin(beat) * 0.95
            pose.arm = Math.sin(beat) * 0.22
            pose.roll = Math.sin(beat) * 0.05
            pose.pitch = 0.12
          } else {
            // Breathing, with an impatient wave of the sword now and then.
            pose.stretch = 1 + Math.sin(clock * 4 + m.phase) * 0.02
            pose.arm = archer ? 0 : Math.min(0, Math.sin(clock * 1.7 + m.phase * 3)) * 0.7
          }
          break
        case 'merge':
          pose.arm = -0.5
          pose.legs = 0.5
          break
        case 'charge': {
          const t = Math.min(1, m.time / 0.17)
          pose.arm = -1.1 + t * 2.5
          pose.legs = 0.8
          pose.pitch = 0.25
          break
        }
        case 'launch': {
          // Sword up in the air, then down on the wall.
          const t = Math.min(1, m.time / 0.42)
          pose.arm = t < 0.65 ? -1.1 : -1.1 + ((t - 0.65) / 0.35) * 2.6
          pose.legs = 0.9
          pose.pitch = 0.2
          break
        }
        case 'shot':
          pose.pitch = -0.12 * Math.max(0, 1 - m.time * 5)
          break
        case 'bonk':
          pose.pitch = m.time * m.spin
          pose.legs = Math.sin(clock * 30) * 0.8
          pose.arm = -1
          break
        case 'bounce':
          pose.pitch = -m.time * 7
          pose.legs = 0.6
          pose.arm = -0.8
          break
        case 'cheer': {
          m.yaw += (0 - m.yaw) * 0.12
          const jump = Math.abs(Math.sin(clock * 6 + m.phase))
          pose.y += jump * 0.4 * m.scale
          pose.legs = jump * 0.5
          pose.arm = -0.35 + Math.sin(clock * 12 + m.phase) * 0.3
          break
        }
        case 'dizzy':
          m.yaw += (0 - m.yaw) * 0.12
          pose.roll = Math.sin(clock * 3 + m.phase) * 0.3
          pose.pitch = Math.cos(clock * 3 + m.phase) * 0.2
          pose.arm = 1.5
          break
      }
      return pose
    })
    poses.push(...others)
    this.meshes.draw(poses)
  }
}
