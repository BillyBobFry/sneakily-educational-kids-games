import * as THREE from 'three'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'

/** Position, rotation: seven numbers for each bone in each frame. */
const STRIDE = 7
const FPS = 30

export interface Clip {
  duration: number
  frames: number
  data: Float32Array
}

/** A part of a figure, such as its body or a sword, bound to the skeleton. */
export type Part = THREE.BufferGeometry

/** A skeleton with its animations, sampled into plain arrays so that blending is cheap. */
export class Rig {
  readonly names: string[]
  readonly parents: number[]
  readonly clips = new Map<string, Clip>()
  readonly parts = new Map<string, Part>()
  readonly rest: Float32Array
  private inverse: THREE.Matrix4[]
  private bind: THREE.Matrix4[]
  /** Loose chains, such as capes and plumes, that swing as the figure moves. */
  readonly chains: { bone: number; depth: number; cape: boolean }[] = []

  constructor(
    gltf: GLTF,
    /** Turns the model's own units into the game's. */
    readonly unit: number,
    /** The height of the figure's middle, which somersaults turn about. */
    readonly middle: number,
  ) {
    gltf.scene.updateMatrixWorld(true)
    const meshes: THREE.SkinnedMesh[] = []
    gltf.scene.traverse((o) => {
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(o as THREE.SkinnedMesh)
    })
    const { bones, boneInverses } = meshes[0].skeleton
    // Parents have to come before their children.
    const order: number[] = []
    const visit = (o: THREE.Object3D) => {
      const i = bones.indexOf(o as THREE.Bone)
      if (i >= 0) order.push(i)
      o.children.forEach(visit)
    }
    visit(gltf.scene)
    const place = order.reduce<number[]>((at, from, to) => ((at[from] = to), at), [])
    const sorted = order.map((i) => bones[i])
    this.names = sorted.map((b) => b.name)
    this.parents = sorted.map((b) => sorted.indexOf(b.parent as THREE.Bone))
    this.inverse = order.map((i) => boneInverses[i])
    this.bind = this.inverse.map((m) => m.clone().invert())
    this.rest = new Float32Array(sorted.flatMap((b) => [...b.position.toArray(), ...b.quaternion.toArray()]))
    this.names.forEach((name, bone) => {
      const chain = /^(cape|plume)(\d+)/.exec(name)
      if (chain) this.chains.push({ bone, depth: Number(chain[2]), cape: chain[1] === 'cape' })
    })

    for (const mesh of meshes) {
      const g = mesh.geometry
      const from = g.getAttribute('skinIndex')
      const joints = new Uint8Array(from.count * 4)
      for (let i = 0; i < from.count * 4; i++) joints[i] = place[from.getComponent(Math.floor(i / 4), i % 4)]
      this.addPart(
        mesh.name,
        g,
        new THREE.BufferAttribute(joints, 4),
        g.getAttribute('skinWeight') as THREE.BufferAttribute,
      )
    }
    for (const clip of gltf.animations) this.sample(clip)
  }

  private addPart(
    name: string,
    g: THREE.BufferGeometry,
    joints: THREE.BufferAttribute,
    weights: THREE.BufferAttribute,
  ) {
    const part = new THREE.BufferGeometry()
    part.setIndex(g.index)
    for (const key of ['position', 'normal', 'uv']) part.setAttribute(key, g.getAttribute(key))
    const count = g.getAttribute('position').count
    part.setAttribute('mask', g.getAttribute('color') ?? new THREE.BufferAttribute(new Float32Array(count * 4), 4))
    part.setAttribute('joints', joints)
    part.setAttribute('weights', weights)
    this.parts.set(name, part)
  }

  /** Fixes a loose model, made relative to one bone, onto that bone. */
  attach(name: string, geometry: THREE.BufferGeometry, bone: string) {
    const index = this.names.indexOf(bone)
    if (index < 0) throw new Error(`No bone called ${bone}`)
    const g = geometry.clone().applyMatrix4(this.bind[index])
    const { count } = g.getAttribute('position')
    const joints = new Uint8Array(count * 4)
    const weights = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) {
      joints[i * 4] = index
      weights[i * 4] = 1
    }
    this.addPart(name, g, new THREE.BufferAttribute(joints, 4), new THREE.BufferAttribute(weights, 4))
  }

  private sample(clip: THREE.AnimationClip) {
    const frames = Math.max(1, Math.round(clip.duration * FPS))
    const bones = this.names.length
    const data = new Float32Array((frames + 1) * bones * STRIDE)
    for (let f = 0; f <= frames; f++) data.set(this.rest, f * bones * STRIDE)
    for (const track of clip.tracks) {
      const dot = track.name.lastIndexOf('.')
      const bone = this.names.indexOf(track.name.slice(0, dot))
      const path = track.name.slice(dot + 1)
      if (bone < 0 || path === 'scale') continue
      const offset = path === 'position' ? 0 : 3
      const size = path === 'position' ? 3 : 4
      const read = (track as unknown as { createInterpolant(): THREE.Interpolant }).createInterpolant()
      for (let f = 0; f <= frames; f++) {
        const value = read.evaluate((f / frames) * clip.duration) as Float32Array
        for (let k = 0; k < size; k++) data[(f * bones + bone) * STRIDE + offset + k] = value[k]
      }
    }
    this.clips.set(clip.name, { duration: clip.duration, frames, data })
  }

  /** Reads a clip at a time in seconds into `out`. */
  read(clip: Clip, time: number, loop: boolean, out: Float32Array) {
    const at = clip.duration === 0 ? 0 : time / clip.duration
    const wrapped = loop ? at - Math.floor(at) : Math.min(1, Math.max(0, at))
    const f = wrapped * clip.frames
    const a = Math.min(clip.frames, Math.floor(f))
    const b = Math.min(clip.frames, a + 1)
    const n = this.names.length * STRIDE
    blend(clip.data, a * n, clip.data, b * n, f - a, out, n)
  }

  get bones() {
    return this.names.length
  }

  private world = new Float32Array(64 * 12)

  /** Where a bone was the last time anything was solved. */
  whereWas(bone: string, out: THREE.Matrix4) {
    const i = this.names.indexOf(bone)
    if (i < 0) throw new Error(`No bone called ${bone}`)
    const [a, b, c, d, e, f, g, h, j, k, l, m] = this.world.subarray(i * 12, i * 12 + 12)
    return out.set(a, b, c, d, e, f, g, h, j, k, l, m, 0, 0, 0, 1)
  }

  /**
   * Works out where every bone ends up, and writes three rows of a matrix for
   * each into `out`, ready for the graphics card.
   */
  solve(pose: Float32Array, root: THREE.Matrix4, out: Float32Array, start: number) {
    const { world, parents } = this
    const r = root.elements
    for (let i = 0; i < parents.length; i++) {
      const s = i * STRIDE
      const x = pose[s + 3],
        y = pose[s + 4],
        z = pose[s + 5],
        w = pose[s + 6]
      const tx = pose[s],
        ty = pose[s + 1],
        tz = pose[s + 2]
      const l0 = 1 - 2 * (y * y + z * z),
        l1 = 2 * (x * y - z * w),
        l2 = 2 * (x * z + y * w)
      const l4 = 2 * (x * y + z * w),
        l5 = 1 - 2 * (x * x + z * z),
        l6 = 2 * (y * z - x * w)
      const l8 = 2 * (x * z - y * w),
        l9 = 2 * (y * z + x * w),
        l10 = 1 - 2 * (x * x + y * y)
      const o = i * 12
      const p = parents[i] * 12
      for (let row = 0; row < 3; row++) {
        // The root's matrix is stored in columns, and the rest in rows.
        const a = p < 0 ? r[row] : world[p + row * 4]
        const b = p < 0 ? r[4 + row] : world[p + row * 4 + 1]
        const c = p < 0 ? r[8 + row] : world[p + row * 4 + 2]
        const d = p < 0 ? r[12 + row] : world[p + row * 4 + 3]
        world[o + row * 4] = a * l0 + b * l4 + c * l8
        world[o + row * 4 + 1] = a * l1 + b * l5 + c * l9
        world[o + row * 4 + 2] = a * l2 + b * l6 + c * l10
        world[o + row * 4 + 3] = a * tx + b * ty + c * tz + d
      }
      const e = this.inverse[i].elements
      for (let row = 0; row < 3; row++) {
        const a = world[o + row * 4],
          b = world[o + row * 4 + 1],
          c = world[o + row * 4 + 2],
          d = world[o + row * 4 + 3]
        const t = start + i * 12 + row * 4
        out[t] = a * e[0] + b * e[1] + c * e[2]
        out[t + 1] = a * e[4] + b * e[5] + c * e[6]
        out[t + 2] = a * e[8] + b * e[9] + c * e[10]
        out[t + 3] = a * e[12] + b * e[13] + c * e[14] + d
      }
    }
  }
}

/** Mixes two poses. Rotations take the shorter way round. */
export function blend(
  a: Float32Array,
  ai: number,
  b: Float32Array,
  bi: number,
  t: number,
  out: Float32Array,
  n: number,
) {
  const s = 1 - t
  for (let i = 0; i < n; i += STRIDE) {
    for (let k = 0; k < 3; k++) out[i + k] = a[ai + i + k] * s + b[bi + i + k] * t
    let dot = 0
    for (let k = 3; k < 7; k++) dot += a[ai + i + k] * b[bi + i + k]
    const u = dot < 0 ? -t : t
    let length = 0
    for (let k = 3; k < 7; k++) {
      const v = a[ai + i + k] * s + b[bi + i + k] * u
      out[i + k] = v
      length += v * v
    }
    length = 1 / Math.sqrt(length)
    for (let k = 3; k < 7; k++) out[i + k] *= length
  }
}

/** Turns one bone a little further, about its own x and z axes. */
export function turn(pose: Float32Array, bone: number, ax: number, az: number) {
  const o = bone * STRIDE + 3
  const x = pose[o],
    y = pose[o + 1],
    z = pose[o + 2],
    w = pose[o + 3]
  const sx = Math.sin(ax / 2),
    cx = Math.cos(ax / 2)
  const sz = Math.sin(az / 2),
    cz = Math.cos(az / 2)
  const qx = sx * cz,
    qy = -sx * sz,
    qz = cx * sz,
    qw = cx * cz
  pose[o] = w * qx + x * qw + y * qz - z * qy
  pose[o + 1] = w * qy - x * qz + y * qw + z * qx
  pose[o + 2] = w * qz + x * qy - y * qx + z * qw
  pose[o + 3] = w * qw - x * qx - y * qy - z * qz
}
