import * as THREE from 'three'
import { arrowGeometry } from './geometry'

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

/** The bright crescent left by a swinging sword. */
function slashTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const g = canvas.getContext('2d')!
  g.beginPath()
  g.arc(128, 128, 118, -1.25, 1.25)
  g.arc(76, 128, 128, 0.98, -0.98, true)
  g.closePath()
  g.fillStyle = '#ffffff'
  g.shadowColor = '#8fe3ff'
  g.shadowBlur = 14
  g.fill()
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

type Spot = { x: number; y: number; z: number }

/** Confetti, sparkles, splashes, sword slashes, arrows and POWs. */
export class Effects {
  readonly group = new THREE.Group()
  private bits: Bit[] = []
  private confetti = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.16, 0.16, 0.03),
    new THREE.MeshBasicMaterial(),
    CAPACITY,
  )
  private drops: Bit[] = []
  private water = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.16, 7, 5),
    new THREE.MeshBasicMaterial({ color: '#e8fbff' }),
    120,
  )
  private arrows: { from: Spot; to: Spot; time: number; onHit: () => void }[] = []
  private arrowMesh = new THREE.InstancedMesh(
    arrowGeometry(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }),
    30,
  )
  private slashes = Array.from({ length: 5 }, () => {
    const sprite = new THREE.Sprite()
    return { sprite, life: 0, size: 1 }
  })
  private nextSlash = 0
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
    for (const mesh of [this.confetti, this.water, this.arrowMesh]) {
      mesh.frustumCulled = false
      mesh.count = 0
      this.group.add(mesh)
    }
    const map = slashTexture()
    for (const s of this.slashes) {
      s.sprite.material = new THREE.SpriteMaterial({ map, transparent: true, depthTest: false })
      s.sprite.visible = false
      s.sprite.renderOrder = 9
      this.group.add(s.sprite)
    }
  }

  slash(x: number, y: number, z: number, size: number) {
    const s = this.slashes[this.nextSlash++ % this.slashes.length]
    s.sprite.position.set(x, y, z)
    s.sprite.material.rotation = Math.random() * Math.PI * 2
    s.life = 0.16
    s.size = size
  }

  shoot(from: Spot, to: Spot, onHit: () => void) {
    this.arrows.push({ from, to, time: 0, onHit })
  }

  splash(x: number, z: number) {
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2
      const out = 1 + Math.random() * 2
      this.drops.push({
        x, y: -3.1, z,
        vx: Math.cos(a) * out,
        vy: 5 + Math.random() * 4,
        vz: Math.sin(a) * out,
        life: 1,
        spin: 0,
        size: 0.6 + Math.random() * 1.1,
      })
    }
    this.drops.splice(0, Math.max(0, this.drops.length - 120))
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
    for (const s of this.slashes) {
      s.life -= dt
      s.sprite.visible = s.life > 0
      s.sprite.scale.setScalar(s.size * (1.25 - Math.max(0, s.life) * 2))
      s.sprite.material.opacity = Math.max(0, Math.min(1, s.life * 12))
    }
    for (const a of this.arrows) {
      a.time += dt / 0.4
      if (a.time >= 1) a.onHit()
    }
    this.arrows = this.arrows.filter((a) => a.time < 1)
    for (const d of this.drops) {
      d.x += d.vx * dt
      d.y += d.vy * dt
      d.z += d.vz * dt
      d.vy -= 18 * dt
    }
    this.drops = this.drops.filter((d) => d.y > -3.4)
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

  draw() {
    const { dummy } = this
    this.confetti.count = this.bits.length
    this.bits.forEach((b, i) => {
      dummy.position.set(b.x, b.y, b.z)
      dummy.rotation.set(b.life * b.spin, b.life * 4, b.spin)
      dummy.scale.setScalar(b.size * Math.min(1, b.life * 2))
      dummy.updateMatrix()
      this.confetti.setMatrixAt(i, dummy.matrix)
    })

    dummy.rotation.set(0, 0, 0)
    this.water.count = this.drops.length
    this.drops.forEach((d, i) => {
      dummy.position.set(d.x, d.y, d.z)
      dummy.scale.setScalar(d.size)
      dummy.updateMatrix()
      this.water.setMatrixAt(i, dummy.matrix)
    })

    dummy.scale.setScalar(1.25)
    this.arrowMesh.count = Math.min(30, this.arrows.length)
    this.arrows.slice(0, 30).forEach(({ from, to, time }, i) => {
      const at = (t: number) =>
        [
          from.x + (to.x - from.x) * t,
          from.y + (to.y - from.y) * t + Math.sin(t * Math.PI) * 2.4,
          from.z + (to.z - from.z) * t,
        ] as const
      dummy.position.set(...at(time))
      dummy.lookAt(...at(time + 0.05))
      dummy.updateMatrix()
      this.arrowMesh.setMatrixAt(i, dummy.matrix)
    })
    for (const mesh of [this.confetti, this.water, this.arrowMesh]) mesh.instanceMatrix.needsUpdate = true
  }
}
