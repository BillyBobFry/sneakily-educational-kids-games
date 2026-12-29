import * as THREE from 'three'

export interface Point {
  x: number
  y: number
  z: number
}

const MOST = 24

/** The line of the sword, from one skeleton to the next. */
export class Trail {
  readonly group = new THREE.Group()
  private readonly dummy = new THREE.Object3D()
  private readonly layers = [
    { width: 0.5, colour: '#2b2140' },
    { width: 0.34, colour: '#ffffff' },
    { width: 0.18, colour: '#ffd23f' },
  ].map(({ width, colour }, i) => {
    const material = new THREE.MeshBasicMaterial({
      color: colour,
      depthTest: false,
      transparent: true,
      toneMapped: false,
    })
    const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(width / 2, width / 2, 1, 8), material, MOST * 2)
    // Rounds off the corners.
    const joint = new THREE.InstancedMesh(new THREE.SphereGeometry(width / 2, 10, 8), material, MOST * 2)
    for (const part of [mesh, joint]) {
      part.renderOrder = 3 + i
      part.frustumCulled = false
      part.count = 0
      this.group.add(part)
    }
    return { mesh, joint, material }
  })

  /** The middle of the line. */
  set colour(colour: string) {
    this.layers.at(-1)!.material.color.set(colour)
  }

  private readonly from = new THREE.Vector3()
  private readonly to = new THREE.Vector3()
  private readonly up = new THREE.Vector3(0, 1, 0)

  /** Draws lines through each list of points. */
  show(lines: Point[][]) {
    let n = 0
    const { dummy, from, to, up } = this
    for (const line of lines) {
      line.forEach((point, i) => {
        if (n >= MOST) return
        const next = line[i + 1] ?? point
        from.set(point.x, point.y, point.z)
        to.set(next.x, next.y, next.z)
        const long = from.distanceTo(to)
        dummy.position.copy(from)
        dummy.quaternion.identity()
        dummy.scale.setScalar(1)
        dummy.updateMatrix()
        for (const { joint } of this.layers) joint.setMatrixAt(n, dummy.matrix)
        dummy.position.lerpVectors(from, to, 0.5)
        if (long > 0) dummy.quaternion.setFromUnitVectors(up, to.sub(from).divideScalar(long))
        dummy.scale.set(1, Math.max(0.001, long), 1)
        dummy.updateMatrix()
        for (const { mesh } of this.layers) mesh.setMatrixAt(n, dummy.matrix)
        n++
      })
    }
    for (const { mesh, joint } of this.layers)
      for (const part of [mesh, joint]) {
        part.count = n
        part.instanceMatrix.needsUpdate = true
      }
  }
}
