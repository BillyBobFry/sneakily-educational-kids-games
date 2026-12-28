import * as THREE from 'three'
import { bodyGeometry, faceGeometry } from './geometry'

/** How one character is posed this frame. */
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
  giant: boolean
}

const matrix = new THREE.Matrix4()
const position = new THREE.Vector3()
const rotation = new THREE.Quaternion()
const euler = new THREE.Euler(0, 0, 0, 'YXZ')
const size = new THREE.Vector3()

/** Draws a whole crowd of characters in three draw calls. */
export class BlobMeshes {
  readonly group = new THREE.Group()
  private body: THREE.InstancedMesh
  private face: THREE.InstancedMesh
  private hat: THREE.InstancedMesh | null = null
  private one: THREE.Color
  private giant: THREE.Color
  private material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 })

  constructor(
    private capacity: number,
    colors: { one: string; giant: string },
    grumpy = false,
  ) {
    this.one = new THREE.Color(colors.one)
    this.giant = new THREE.Color(colors.giant)
    this.body = this.instanced(bodyGeometry())
    this.face = this.instanced(faceGeometry(grumpy))
    this.body.setColorAt(0, this.one)
  }

  private instanced(geometry: THREE.BufferGeometry) {
    const mesh = new THREE.InstancedMesh(geometry, this.material, this.capacity)
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.castShadow = true
    mesh.count = 0
    this.group.add(mesh)
    return mesh
  }

  setHat(geometry: THREE.BufferGeometry | null) {
    if (this.hat) {
      this.group.remove(this.hat)
      this.hat.geometry.dispose()
      this.hat.dispose()
      this.hat = null
    }
    if (geometry) this.hat = this.instanced(geometry)
  }

  draw(poses: Pose[]) {
    const n = Math.min(poses.length, this.capacity)
    const meshes = this.hat ? [this.body, this.face, this.hat] : [this.body, this.face]
    for (let i = 0; i < n; i++) {
      const p = poses[i]
      const wide = p.scale / Math.sqrt(p.stretch)
      matrix.compose(
        position.set(p.x, p.y, p.z),
        rotation.setFromEuler(euler.set(p.pitch, p.yaw, p.roll)),
        size.set(wide, p.scale * p.stretch, wide),
      )
      for (const mesh of meshes) mesh.setMatrixAt(i, matrix)
      this.body.setColorAt(i, p.giant ? this.giant : this.one)
    }
    for (const mesh of meshes) {
      mesh.count = n
      mesh.instanceMatrix.needsUpdate = true
    }
    if (this.body.instanceColor) this.body.instanceColor.needsUpdate = true
  }
}
