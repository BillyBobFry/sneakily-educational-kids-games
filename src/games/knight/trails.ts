import * as THREE from 'three'
import type { Spot } from './arena'

/** How far apart the arrows are, and how fast they flow. */
const GAP = 1.15
const FLOW = 2.2
const MOST = 90

/** Arrows along the ground, flowing from somebody to where they're going. */
export class Trails {
  readonly mesh: THREE.InstancedMesh
  private readonly dummy = new THREE.Object3D()
  private count = 0

  constructor() {
    const arrow = new THREE.Shape()
    arrow.moveTo(0, 0.42)
    arrow.lineTo(0.46, -0.1)
    arrow.lineTo(0.46, -0.4)
    arrow.lineTo(0, 0.08)
    arrow.lineTo(-0.46, -0.4)
    arrow.lineTo(-0.46, -0.1)
    // Lying down, pointing along z.
    const geometry = new THREE.ShapeGeometry(arrow).rotateX(-Math.PI / 2).rotateY(Math.PI)
    const material = new THREE.MeshBasicMaterial({ color: '#7b3ff2', side: THREE.DoubleSide, toneMapped: false })
    this.mesh = new THREE.InstancedMesh(geometry, material, MOST)
    this.mesh.frustumCulled = false
  }

  begin() {
    this.count = 0
  }

  add(from: Spot, to: Spot, time: number) {
    const dx = to.x - from.x
    const dz = to.z - from.z
    const far = Math.hypot(dx, dz)
    const { dummy } = this
    for (let d = 1 + ((time * FLOW) % GAP); d < far - 1.2 && this.count < MOST; d += GAP) {
      // Grows out of the walker, and shrinks away at the far end.
      const size = Math.min(1, (d - 0.9) * 1.5, (far - 1.2 - d) * 1.5)
      dummy.position.set(from.x + (dx / far) * d, 0.04, from.z + (dz / far) * d)
      dummy.rotation.y = Math.atan2(dx, dz)
      dummy.scale.setScalar(Math.max(0.01, size))
      dummy.updateMatrix()
      this.mesh.setMatrixAt(this.count++, dummy.matrix)
    }
  }

  end() {
    this.mesh.count = this.count
    this.mesh.instanceMatrix.needsUpdate = true
  }
}
