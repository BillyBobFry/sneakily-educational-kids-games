import * as THREE from 'three'
import type { Bubble } from './crowd'

interface Bit {
  x: number; y: number; z: number
  vx: number; vy: number; vz: number
  life: number
  spin: number
  size: number
}

const CAPACITY = 220
const colors = ['#ff4f79', '#ffd23f', '#36c9c6', '#ffffff', '#8b5cf6', '#2a9df4']

/** Confetti, sparkles and bubbles. */
export class Effects {
  readonly group = new THREE.Group()
  private bits: Bit[] = []
  private confetti = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.16, 0.16, 0.03),
    new THREE.MeshBasicMaterial(),
    CAPACITY,
  )
  private bubbles = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 16, 12),
    new THREE.MeshStandardMaterial({
      color: '#dff6ff', transparent: true, opacity: 0.35, roughness: 0.1, depthWrite: false,
    }),
    40,
  )
  private dummy = new THREE.Object3D()

  constructor() {
    const color = new THREE.Color()
    for (let i = 0; i < CAPACITY; i++) this.confetti.setColorAt(i, color.set(colors[i % colors.length]))
    this.confetti.frustumCulled = this.bubbles.frustumCulled = false
    this.confetti.count = this.bubbles.count = 0
    this.group.add(this.confetti, this.bubbles)
  }

  burst(x: number, y: number, z: number, n: number, power: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2
      const out = Math.random() * power
      this.bits.push({
        x, y, z,
        vx: Math.cos(a) * out,
        vy: power * (0.5 + Math.random() * 0.8),
        vz: Math.sin(a) * out,
        life: 1 + Math.random() * 1.2,
        spin: Math.random() * 10,
        size: 0.7 + Math.random() * 0.8,
      })
    }
    this.bits.splice(0, Math.max(0, this.bits.length - CAPACITY))
  }

  update(dt: number) {
    for (const b of this.bits) {
      b.x += b.vx * dt
      b.y += b.vy * dt
      b.z += b.vz * dt
      b.vy -= 9 * dt
      b.vx *= 1 - dt
      b.vz *= 1 - dt
      b.life -= dt
    }
    this.bits = this.bits.filter((b) => b.life > 0)
  }

  draw(bubbles: Bubble[]) {
    this.confetti.count = this.bits.length
    this.bits.forEach((b, i) => {
      this.dummy.position.set(b.x, b.y, b.z)
      this.dummy.rotation.set(b.life * b.spin, b.life * 4, b.spin)
      this.dummy.scale.setScalar(b.size * Math.min(1, b.life * 2))
      this.dummy.updateMatrix()
      this.confetti.setMatrixAt(i, this.dummy.matrix)
    })
    this.confetti.instanceMatrix.needsUpdate = true

    this.bubbles.count = Math.min(40, bubbles.length)
    bubbles.slice(0, 40).forEach((b, i) => {
      this.dummy.position.set(b.x, b.y, b.z)
      this.dummy.rotation.set(0, 0, 0)
      this.dummy.scale.setScalar(b.r)
      this.dummy.updateMatrix()
      this.bubbles.setMatrixAt(i, this.dummy.matrix)
    })
    this.bubbles.instanceMatrix.needsUpdate = true
  }
}
