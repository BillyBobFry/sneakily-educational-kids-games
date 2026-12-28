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

/** A spiky comic-book burst with a word in it. */
function burstTexture(word: string, color: string) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const g = canvas.getContext('2d')!
  const star = (outer: number, inner: number, fill: string) => {
    g.beginPath()
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2
      const r = i % 2 ? inner : outer
      g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r * 0.86)
    }
    g.closePath()
    g.fillStyle = fill
    g.fill()
  }
  star(126, 94, '#2b2140')
  star(110, 82, color)
  g.translate(128, 128)
  g.rotate(-0.14)
  g.font = '800 58px "Baloo 2", sans-serif'
  g.textAlign = 'center'
  g.lineJoin = 'round'
  g.lineWidth = 14
  g.strokeStyle = '#2b2140'
  g.strokeText(word, 0, 20, 158)
  g.fillStyle = '#ffffff'
  g.fillText(word, 0, 20, 158)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

/** Confetti, sparkles, bubbles and POWs. */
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
  private pows: { sprite: THREE.Sprite; life: number; size: number }[]
  private words: THREE.CanvasTexture[]
  private nextPow = 0

  constructor(words: string[]) {
    this.words = words.map((word, i) => burstTexture(word, ['#ff4f79', '#ff9f1c', '#2a9df4'][i % 3]))
    this.pows = Array.from({ length: 6 }, () => {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true }))
      sprite.visible = false
      sprite.renderOrder = 10
      this.group.add(sprite)
      return { sprite, life: 0, size: 1 }
    })
    const color = new THREE.Color()
    for (let i = 0; i < CAPACITY; i++) this.confetti.setColorAt(i, color.set(colors[i % colors.length]))
    this.confetti.frustumCulled = this.bubbles.frustumCulled = false
    this.confetti.count = this.bubbles.count = 0
    this.group.add(this.confetti, this.bubbles)
  }

  pow(x: number, y: number, z: number, size: number) {
    const p = this.pows[this.nextPow++ % this.pows.length]
    p.sprite.material.map = this.words[Math.floor(Math.random() * this.words.length)]
    p.sprite.material.needsUpdate = true
    p.sprite.position.set(x + (Math.random() - 0.5) * 0.6, y, z)
    p.life = 0.5
    p.size = size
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
    for (const p of this.pows) {
      p.life -= dt
      p.sprite.visible = p.life > 0
      // Springs up quickly, holds, then shrinks away.
      const t = 1 - p.life / 0.5
      p.sprite.scale.setScalar(p.size * (t < 0.2 ? 0.4 + t * 4 : t < 0.75 ? 1.1 : Math.max(0.01, (1 - t) * 4.4)))
    }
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
