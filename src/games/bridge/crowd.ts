import { sfx } from '../../audio'
import type { Figure } from '../../world/figure'
import type { Art, LineUp } from '../../world/art'
import { colours, skins } from '../../world/looks'
import { UNIFORM } from './gear'

/** How long after the start of a chop the sword lands, in seconds. */
const strike = 0.5

export const GIANT_SCALE = 1.95
const TEN = 10

type Mode =
  | 'run'
  | 'merge' // hopping together to become a giant
  | 'charge' // leaping at a skeleton
  | 'bonk' // knocked off the bridge by a skeleton
  | 'launch' // leaping at the castle
  | 'shot' // has fired an arrow at the castle
  | 'bounce' // bouncing back off the castle
  | 'cheer'
  | 'dizzy'

export interface Member {
  giant: boolean
  figure: Figure
  /** Has swapped sword and shield for a bow. */
  archer: boolean
  mode: Mode
  /** Position relative to the crowd while running, and in the world otherwise. */
  x: number
  y: number
  z: number
  slotX: number
  slotZ: number
  scale: number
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
  members: Member[] = []
  x = 0
  z = 0
  moving = false
  /** Called when a new giant arrives, to add some sparkle. */
  onGiant: (x: number, y: number, z: number) => void = () => {}
  /** Called when someone lands in the sea. */
  onSplash: (x: number, z: number) => void = () => {}
  /** Called when someone lands heavily on the bridge. */
  onLand: (x: number, z: number, size: number) => void = () => {}
  private hero: Member | undefined
  private look = { colour: 0, skin: 0, helmet: 0, sword: 0 }

  private merging = 0

  constructor(private art: Art) {}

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
    this.look = look
    for (const m of this.members) this.equip(m)
  }

  /** Puts on whatever this knight should be wearing right now. */
  private equip(m: Member) {
    const { figure } = m
    const { look, art } = this
    const helmet = look.helmet % art.choices('knight', 'helmet')
    const sword = look.sword % art.choices('knight', 'sword')
    const hero = m === this.hero
    figure.team.set(colours[look.colour % colours.length])
    figure.gold = m.giant
    if (hero) figure.skin.set(skins[look.skin % skins.length])
    figure.wearing.clear()
    for (const part of [...UNIFORM, `helmet${helmet}`, `crest${helmet}`]) figure.wearing.add(part)
    if (hero) figure.wearing.add('banner')
    for (const part of m.archer ? ['bow0', 'quiver'] : [`sword${sword}`, 'shield0']) figure.wearing.add(part)
  }

  /** A group photo for the title screen, with the hero at the front. */
  pose() {
    this.reset(17, 0)
    const spots = [
      [0, -1.5],
      [-0.95, -0.9],
      [0.95, -0.9],
      [-1.65, 0.1],
      [1.65, 0.1],
      [-2.2, 1.2],
      [2.2, 1.2],
    ]
    let i = 0
    for (const m of this.members) {
      if (m.giant) [m.slotX, m.slotZ] = [0, 0.7]
      else [m.slotX, m.slotZ] = spots[i++]
      m.x = m.slotX
      m.z = m.slotZ
    }
    this.hero = this.members.find((m) => !m.giant)
    for (const m of this.members) {
      this.equip(m)
      m.figure.play('idle', { fade: 0 })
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
    const figure = this.art.figure('knight')
    figure.skin.set(skins[Math.floor(Math.random() * skins.length)])
    const m: Member = {
      giant,
      x,
      z,
      figure,
      archer: false,
      mode: 'run',
      y: 0,
      slotX: x,
      slotZ: z,
      scale: 0.05,
      yaw: Math.PI,
      spin: 0,
      time: 0,
      vx: 0,
      vy: 0,
      vz: 0,
    }
    this.members.push(m)
    this.equip(m)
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
    for (const m of running) if (m.figure.wearing.has('banner') !== (m === this.hero)) this.equip(m)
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
            this.onLand(m.x, m.z, m.giant ? 2.4 : 1.2)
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
    this.members = this.members.filter((m) => !(m.mode === 'bonk' && m.y < -6))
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

  /** Chooses what each knight is doing, and adds them all to the line-up. */
  draw(lineUp: LineUp, dt: number) {
    for (const m of this.members) {
      const f = m.figure
      const local = m.mode === 'run' || m.mode === 'merge'
      f.x = m.x + (local ? this.x : 0)
      f.y = m.y
      f.z = m.z + (local ? this.z : 0)
      f.scale = m.scale
      f.yaw = m.yaw
      f.pitch = f.roll = 0
      f.tumble = f.twist = 0
      f.stretch = 1

      const archer = (this.aiming && m.mode === 'run' && this.isArcher(m)) || m.mode === 'shot'
      if (archer !== m.archer) {
        m.archer = archer
        this.equip(m)
      }
      switch (m.mode) {
        case 'run':
          if (archer) f.play('aim', { fade: 0.25 })
          else if (this.moving) f.play('run', { speed: m.giant ? 0.85 : 1.15 })
          else f.play('idle', { fade: 0.25 })
          if (m.y > 0.05) f.stretch = 1 + Math.min(0.12, m.y * 0.1)
          break
        case 'merge':
          f.play('air', { fade: 0.08 })
          break
        case 'charge':
          f.play('chop', { loop: false, from: strike * 0.45, speed: (strike * 0.55) / 0.17, fade: 0.05 })
          f.pitch = 0.2
          break
        case 'launch':
          f.play('chop', { loop: false, from: 0, speed: strike / 0.42, fade: 0.08 })
          f.pitch = 0.25 * Math.sin(Math.min(1, m.time / 0.42) * Math.PI)
          break
        case 'shot':
          f.play('shoot', { loop: false, fade: 0.04 })
          break
        case 'bonk':
          f.play('air', { fade: 0.08, speed: 2.5 })
          f.tumble = m.time * m.spin
          f.twist = m.time * m.spin * 0.35 * Math.sign(-m.vx)
          break
        case 'bounce':
          f.play('air', { fade: 0.1, speed: 1.6 })
          f.tumble = -m.time * 7
          break
        case 'cheer':
          m.yaw += (0 - m.yaw) * (1 - Math.exp(-8 * dt))
          f.play('cheer', { fade: 0.2 })
          break
        case 'dizzy':
          m.yaw += (0 - m.yaw) * (1 - Math.exp(-8 * dt))
          f.play('dazed', { fade: 0.35 })
          break
      }
      f.update(dt)
      lineUp.knight.push(f)
    }
  }
}
