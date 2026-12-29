import * as THREE from 'three'
import { blend, turn, type Rig } from './rig'

export interface Play {
  /** Seconds to blend from whatever the figure was doing. */
  fade?: number
  speed?: number
  loop?: boolean
  /** Where in the clip to begin, in seconds. */
  from?: number
  /** Start again even if this clip is already playing. */
  restart?: boolean
}

const root = new THREE.Matrix4()
const pivot = new THREE.Matrix4()
const position = new THREE.Vector3()
const rotation = new THREE.Quaternion()
const euler = new THREE.Euler(0, 0, 0, 'YXZ')
const size = new THREE.Vector3()
const scratch = new Float32Array(64 * 12)

/** One character: where it is, what it wears and what it is doing. */
export class Figure {
  x = 0
  y = 0
  z = 0
  scale = 1
  /** Vertical squash and stretch. 1 is normal. */
  stretch = 1
  yaw = 0
  /** Leaning, about the feet. */
  pitch = 0
  roll = 0
  /** Somersaults, about the middle. */
  tumble = 0
  twist = 0
  team = new THREE.Color('#ffffff')
  skin = new THREE.Color('#ffffff')
  gold = false
  /** Goes white for a moment when hit. */
  flash = 0
  wearing = new Set<string>()

  private clip = ''
  private time = 0
  private speed = 1
  private loop = true
  private fade = 0
  private fading = 0
  private pose: Float32Array
  private before: Float32Array
  private lift = 0
  private sway = 0
  private last = { x: 0, y: 0, z: 0, ready: false }
  private phase = Math.random() * 10

  constructor(readonly rig: Rig) {
    this.pose = rig.rest.slice()
    this.before = rig.rest.slice()
  }

  get playing() {
    return this.clip
  }

  /** How long the current clip has been playing, from 0 to 1. */
  get progress() {
    return this.time / (this.rig.clips.get(this.clip)?.duration || 1)
  }

  play(clip: string, { fade = 0.15, speed = 1, loop = true, from, restart = false }: Play = {}) {
    this.speed = speed
    if (clip === this.clip && !restart) return this
    if (!this.rig.clips.has(clip)) return this
    if (this.clip) this.before.set(this.pose)
    this.fading = this.clip ? fade : 0
    this.fade = fade
    this.clip = clip
    this.loop = loop
    // Start looping clips anywhere, so that a crowd isn't in step.
    this.time = from ?? (loop ? Math.random() * this.rig.clips.get(clip)!.duration : 0)
    return this
  }

  update(dt: number) {
    const clip = this.rig.clips.get(this.clip)
    this.time += dt * this.speed
    if (clip) {
      this.rig.read(clip, this.time, this.loop, this.pose)
      if (this.fading > 0) {
        this.fading = Math.max(0, this.fading - dt)
        const t = this.fading / this.fade
        blend(this.pose, 0, this.before, 0, t * t * (3 - 2 * t), this.pose, this.pose.length)
      }
    }
    this.flash = Math.max(0, this.flash - dt * 6)

    // Capes and plumes trail behind the way the figure is moving.
    if (dt > 0 && this.rig.chains.length) {
      const { last } = this
      const vx = last.ready ? (this.x - last.x) / dt : 0
      const vy = last.ready ? (this.y - last.y) / dt : 0
      const vz = last.ready ? (this.z - last.z) / dt : 0
      const forward = vx * Math.sin(this.yaw) + vz * Math.cos(this.yaw)
      const wanted = Math.min(1.15, Math.max(-0.1, forward * 0.085 - vy * 0.06) / Math.sqrt(this.scale))
      const k = 1 - Math.exp(-7 * dt)
      this.lift += (wanted - this.lift) * k
      this.sway += (Math.max(-0.5, Math.min(0.5, vx * 0.08)) - this.sway) * k
      Object.assign(last, { x: this.x, y: this.y, z: this.z, ready: true })
      this.phase += dt * (3 + this.lift * 9)
      for (const { bone, depth, cape } of this.rig.chains) {
        const flutter = Math.sin(this.phase - depth * 1.1)
        const amount = 0.04 + this.lift * 0.13
        const x = cape
          ? this.lift * [0.75, 0.3, 0.15][depth] + flutter * amount
          : -this.lift * 0.3 + flutter * amount * 0.7
        turn(this.pose, bone, x, this.sway * 0.4 + Math.sin(this.phase * 0.7 + depth) * 0.03)
      }
    }
  }

  /** Puts something where a bone is, such as a hat on a head, without changing its size. */
  carry(bone: string, thing: THREE.Object3D, lift = 0) {
    this.rig.solve(this.pose, this.root(), scratch, 0)
    this.rig.whereWas(bone, pivot).decompose(thing.position, thing.quaternion, size)
    thing.position.add(size.set(0, lift, 0).applyQuaternion(thing.quaternion))
  }

  private root() {
    const { rig } = this
    const { middle } = rig
    const scale = this.scale * rig.unit
    const wide = scale / Math.sqrt(this.stretch)
    root.compose(
      position.set(this.x, this.y, this.z),
      rotation.setFromEuler(euler.set(this.pitch, this.yaw, this.roll)),
      size.set(wide, scale * this.stretch, wide),
    )
    if (this.tumble || this.twist) {
      root.multiply(pivot.makeTranslation(0, middle, 0))
      root.multiply(pivot.makeRotationFromEuler(euler.set(this.tumble, 0, this.twist)))
      root.multiply(pivot.makeTranslation(0, -middle, 0))
    }
    return root
  }

  /** Writes this frame's bones and colours for the graphics card. */
  write(out: Float32Array, start: number) {
    const { rig } = this
    rig.solve(this.pose, this.root(), out, start)
    const o = start + rig.bones * 12
    this.team.toArray(out, o)
    out[o + 3] = this.flash
    this.skin.toArray(out, o + 4)
    out[o + 7] = this.gold ? 1 : 0
  }
}
