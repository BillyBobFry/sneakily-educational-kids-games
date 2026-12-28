import * as THREE from 'three'
import { HIP, SHOULDER, capeGeometry, type FigureParts } from './geometry'

/** How one figure is posed this frame. */
export interface Pose {
  x: number
  y: number
  z: number
  scale: number
  /** Vertical squash and stretch. 1 is normal. */
  stretch: number
  yaw: number
  pitch: number
  roll: number
  /** How far the legs are apart, swinging forwards and back. */
  legs: number
  /** The sword arm: negative is raised, positive is swung down. */
  arm: number
  skin: string
  giant: boolean
  /** The player's own knight. */
  hero?: boolean
  /** Holds a bow instead of a sword. */
  archer?: boolean
}

type Part = keyof FigureParts | 'helmet' | 'cape'

const root = new THREE.Matrix4()
const joint = new THREE.Matrix4()
const position = new THREE.Vector3()
const rotation = new THREE.Quaternion()
const euler = new THREE.Euler(0, 0, 0, 'YXZ')
const size = new THREE.Vector3()
const tint = new THREE.Color()

/** Draws a whole army with one draw call for each body part. */
export class FigureMeshes {
  readonly group = new THREE.Group()
  private meshes = new Map<Part, THREE.InstancedMesh>()
  private one = new THREE.Color()
  private giant = new THREE.Color()
  private material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 })

  constructor(
    private capacity: number,
    parts: FigureParts,
    colors: { one: string; giant: string },
  ) {
    this.setColors(colors)
    for (const [part, geometry] of Object.entries(parts)) this.setPart(part as Part, geometry)
  }

  setColors(colors: { one: string; giant: string }) {
    this.one.set(colors.one)
    this.giant.set(colors.giant)
  }

  /** Adds or swaps a part, such as a newly won helmet. */
  setPart(part: Part, geometry: THREE.BufferGeometry) {
    const old = this.meshes.get(part)
    if (old) {
      this.group.remove(old)
      old.geometry.dispose()
      old.dispose()
    }
    const mesh = new THREE.InstancedMesh(geometry, this.material, this.capacity * (part === 'leg' ? 2 : 1))
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.castShadow = true
    mesh.count = 0
    if (part === 'cloth' || part === 'skin') mesh.setColorAt(0, this.one)
    this.group.add(mesh)
    this.meshes.set(part, mesh)
  }

  addCape() {
    this.setPart('cape', capeGeometry())
  }

  draw(poses: Pose[]) {
    const n = Math.min(poses.length, this.capacity)
    const leg = this.meshes.get('leg')!
    const arm = this.meshes.get('arm')!
    const cloth = this.meshes.get('cloth')!
    const skin = this.meshes.get('skin')!
    const cape = this.meshes.get('cape')
    const whole = [cloth, skin, this.meshes.get('kit')!, this.meshes.get('helmet')].filter((m) => m !== undefined)
    const bow = this.meshes.get('bow')
    let capes = 0
    let arms = 0
    let bows = 0

    for (let i = 0; i < n; i++) {
      const p = poses[i]
      const wide = p.scale / Math.sqrt(p.stretch)
      root.compose(
        position.set(p.x, p.y, p.z),
        rotation.setFromEuler(euler.set(p.pitch, p.yaw, p.roll)),
        size.set(wide, p.scale * p.stretch, wide),
      )
      for (const mesh of whole) mesh.setMatrixAt(i, root)
      cloth.setColorAt(i, p.giant ? this.giant : this.one)
      skin.setColorAt(i, tint.set(p.skin))
      for (const s of [0, 1]) {
        joint.makeRotationX(s ? p.legs : -p.legs).setPosition(s ? HIP.x : -HIP.x, HIP.y, 0)
        leg.setMatrixAt(i * 2 + s, joint.premultiply(root))
      }
      joint.makeRotationX(p.arm).setPosition(SHOULDER.x, SHOULDER.y, SHOULDER.z)
      joint.premultiply(root)
      if (p.archer && bow) bow.setMatrixAt(bows++, joint)
      else arm.setMatrixAt(arms++, joint)
      if (p.hero && cape) cape.setMatrixAt(capes++, root)
    }
    for (const mesh of this.meshes.values()) {
      mesh.count =
        mesh === leg ? n * 2 : mesh === cape ? capes : mesh === arm ? arms : mesh === bow ? bows : n
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }
}
