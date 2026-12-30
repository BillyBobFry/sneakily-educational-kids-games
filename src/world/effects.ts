import * as THREE from 'three'
import type { Props } from './props'
import { PUFF, RING, SPARK, Sprites } from './sprites'

interface Bit {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  life: number
  spin: number
  size: number
}

const CAPACITY = 220
const colors = ['#ff4f79', '#ffd23f', '#36c9c6', '#ffffff', '#8b5cf6', '#2a9df4']

/** A spiky comic-book burst with a word in it. */
function burstTexture(word: string, light: string, dark: string) {
  const canvas = document.createElement('canvas')
  const size = (canvas.width = canvas.height = 384)
  const g = canvas.getContext('2d')!
  const star = (outer: number, inner: number, fill: string | CanvasGradient, dy = 0) => {
    g.beginPath()
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2
      // Uneven spikes look drawn by hand.
      const r = (i % 2 ? inner : outer * (0.86 + 0.14 * Math.sin(i * 2.7))) * (size / 256)
      g.lineTo(size / 2 + Math.cos(a) * r, size / 2 + dy + Math.sin(a) * r * 0.84)
    }
    g.closePath()
    g.fillStyle = fill
    g.lineJoin = 'round'
    g.fill()
  }
  const fire = g.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2)
  fire.addColorStop(0, light)
  fire.addColorStop(0.75, dark)
  star(126, 92, '#2a1640', 6)
  star(120, 86, '#ffffff')
  star(108, 77, fire)
  g.translate(size / 2, size / 2)
  g.rotate(-0.13)
  g.font = '800 92px "Baloo 2", sans-serif'
  g.textAlign = 'center'
  g.lineJoin = 'round'
  g.lineWidth = 24
  g.strokeStyle = '#2a1640'
  g.strokeText(word, 0, 34, 250)
  const ink = g.createLinearGradient(0, -30, 0, 34)
  ink.addColorStop(0.45, '#ffffff')
  ink.addColorStop(1, '#ffe9a8')
  g.fillStyle = ink
  g.fillText(word, 0, 29, 250)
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

/** The most arrows of one look that can be in the air. */
const ARROWS = 30

/** What an arrow leaves behind it: puffs that take turns between two colours. */
export interface Trail {
  tints: readonly [string, string]
  size: number
}

export const FLAMES: Trail = { tints: ['#ffd23f', '#ff7a2a'], size: 0.4 }

interface Shot {
  size?: number
  /** Which arrow it is in `tools.glb`, such as `arrow2`. Each goes with the knight's bow of the same number. */
  look?: number
  trail?: Trail
}

/** Where an arrow is, from 0 to 1 of the way there. */
const flight = ({ from, to }: { from: Spot; to: Spot }, t: number): Spot => ({
  x: from.x + (to.x - from.x) * t,
  y: from.y + (to.y - from.y) * t + Math.sin(t * Math.PI) * 2.4,
  z: from.z + (to.z - from.z) * t,
})

/** Confetti, dust, splashes, sword slashes, arrows and POWs. */
export class Effects {
  readonly group = new THREE.Group()
  private bits: Bit[] = []
  private confetti = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.16, 0.16, 0.03),
    new THREE.MeshBasicMaterial(),
    CAPACITY,
  )
  private sprites = new Sprites()
  private arrows: (Required<Omit<Shot, 'trail'>> & {
    from: Spot
    to: Spot
    time: number
    onHit: () => void
    trail?: Trail
  })[] = []
  /** Every look of arrow, by name. Only in games that load arrows. */
  private arrowMeshes = new Map<string, THREE.InstancedMesh>()
  private slashes = Array.from({ length: 5 }, () => {
    const sprite = new THREE.Sprite()
    return { sprite, life: 0, size: 1 }
  })
  private nextSlash = 0
  private dummy = new THREE.Object3D()
  private pows: { sprite: THREE.Sprite; life: number; size: number }[]
  private words: Map<string, THREE.CanvasTexture>
  private nextPow = 0

  constructor(words: string[], props: Props) {
    for (let look = 0; props.has(`arrow${look}`); look++) {
      const { geometry, material } = props.shape(`arrow${look}`)
      const mesh = new THREE.InstancedMesh(geometry, material, ARROWS)
      mesh.castShadow = true
      this.arrowMeshes.set(`arrow${look}`, mesh)
    }
    this.group.add(this.sprites.mesh)
    this.words = new Map(
      words.map((word, i) => [
        word,
        burstTexture(word, ['#ff9a5c', '#ffd84a', '#6fd0ff'][i % 3], ['#e8234f', '#f5760a', '#1f6fe0'][i % 3]),
      ]),
    )
    this.pows = Array.from({ length: 6 }, () => {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true }))
      sprite.visible = false
      sprite.renderOrder = 10
      this.group.add(sprite)
      return { sprite, life: 0, size: 1 }
    })
    const color = new THREE.Color()
    for (let i = 0; i < CAPACITY; i++) this.confetti.setColorAt(i, color.set(colors[i % colors.length]))
    for (const mesh of this.meshes()) {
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

  private meshes() {
    return [this.confetti, ...this.arrowMeshes.values()]
  }

  /** Twinkles that drift off in every direction. */
  sparkle(x: number, y: number, z: number, n: number, size = 1, tints = ['#fff7c0', '#ff9df0', '#8fe3ff']) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2
      const out = Math.random() * 1.6 * size
      this.sprites.add(SPARK, x, y, z, tints[i % tints.length], {
        vx: Math.cos(a) * out,
        vy: Math.sin(a) * out + 0.4,
        vz: (Math.random() - 0.5) * out,
        drag: 1.5,
        life: 0.35 + Math.random() * 0.4,
        from: 0.26 * size,
        to: 0.06,
      })
    }
  }

  /** The cloud that something appears out of. */
  poof(x: number, y: number, z: number, size = 1, tint = '#f3e6ff') {
    this.sprites.add(RING, x, y, z, '#ffffff', { from: 0.2 * size, to: 1.5 * size, life: 0.35 })
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2
      const out = (1.6 + Math.random() * 1.6) * size
      this.sprites.add(PUFF, x, y, z, i % 3 ? tint : '#ffffff', {
        vx: Math.cos(a) * out,
        vy: Math.sin(a) * out + 0.5,
        vz: (Math.random() - 0.3) * out,
        drag: 4,
        life: 0.4 + Math.random() * 0.3,
        from: 0.2 * size,
        to: (0.35 + Math.random() * 0.25) * size,
      })
    }
    this.sparkle(x, y, z, 10, size * 1.5)
  }

  /** One puff on its way somewhere: wind, water, smoke or fog. */
  drift(from: Spot, speed: Spot, tint: string, { size = 0.3, life = 0.6, fall = 0, alpha = 0.9 } = {}) {
    this.sprites.add(PUFF, from.x, from.y, from.z, tint, {
      vx: speed.x,
      vy: speed.y,
      vz: speed.z,
      drag: 0.4,
      fall,
      life,
      from: size * 0.6,
      to: size * 1.2,
      alpha,
    })
  }

  slash(x: number, y: number, z: number, size: number) {
    const s = this.slashes[this.nextSlash++ % this.slashes.length]
    s.sprite.position.set(x, y, z)
    s.sprite.material.rotation = Math.random() * Math.PI * 2
    s.life = 0.16
    s.size = size
  }

  shoot(from: Spot, to: Spot, onHit: () => void, { size = 1, look = 0, trail }: Shot = {}) {
    this.arrows.push({ from, to, time: 0, onHit, size, look, trail })
  }

  /** A fireball with a ring that rushes outwards. `size` is how far it reaches. */
  explode(x: number, y: number, z: number, size: number) {
    this.sprites.add(RING, x, y, z, '#ffffff', { from: 0.4, to: size * 2.2, life: 0.4 })
    this.sprites.add(RING, x, y, z, '#ffd23f', { from: 0.2, to: size * 1.6, life: 0.55 })
    this.sprites.add(SPARK, x, y, z, '#fff7d6', { from: size, to: size * 1.8, life: 0.22 })
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2
      const out = (1 + Math.random() * 2.2) * size
      this.sprites.add(PUFF, x, y, z, ['#ffd23f', '#ff9a3c', '#ff5a2a', '#fff1c4'][i % 4], {
        vx: Math.cos(a) * out,
        vy: Math.abs(Math.sin(a)) * out * 0.8 + 1,
        vz: Math.sin(a) * out * 0.6,
        drag: 3,
        life: 0.45 + Math.random() * 0.45,
        from: 0.3 * size,
        to: 0.08 * size,
      })
    }
  }

  splash(x: number, z: number, y = -3) {
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2
      const out = 0.6 + Math.random() * 2.2
      this.sprites.add(PUFF, x, y, z, i % 3 ? '#ffffff' : '#aeeeff', {
        vx: Math.cos(a) * out,
        vz: Math.sin(a) * out,
        vy: 4 + Math.random() * 5,
        drag: 0.5,
        fall: 16,
        life: 0.55 + Math.random() * 0.35,
        from: 0.3,
        to: 0.12,
      })
    }
    this.sprites.add(RING, x, y, z, '#ffffff', { from: 0.3, to: 1.9, life: 0.6 })
  }

  /** A little dust, kicked up by running feet or a hard landing. */
  dust(x: number, y: number, z: number, n = 1, size = 1) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2
      const out = n > 1 ? 1 + Math.random() * 2.4 * size : 0.3
      this.sprites.add(PUFF, x, y + 0.08, z, i % 2 ? '#fff6e2' : '#efdcbb', {
        vx: Math.cos(a) * out,
        vz: Math.sin(a) * out + 0.6,
        vy: 0.5 + Math.random() * 0.9 * size,
        life: 0.35 + Math.random() * 0.25 * size,
        from: 0.1 * size,
        to: (0.22 + Math.random() * 0.2) * size,
        alpha: 0.9,
      })
    }
  }

  /** The bright flash where a sword lands. */
  impact(x: number, y: number, z: number, size: number) {
    this.sprites.add(SPARK, x, y, z, '#ffe98a', { from: size * 0.5, to: size * 1.3, life: 0.16 })
    this.sprites.add(RING, x, y, z, '#fff7d6', { from: size * 0.2, to: size * 1.2, life: 0.24 })
    for (let i = 0; i < 6 * size; i++) {
      const a = Math.random() * Math.PI * 2
      const out = 3 + Math.random() * 6
      this.sprites.add(SPARK, x, y, z, i % 2 ? '#ffd23f' : '#ff9a3c', {
        vx: Math.cos(a) * out,
        vy: Math.sin(a) * out + 2,
        vz: (Math.random() - 0.2) * 4,
        drag: 2,
        fall: 9,
        life: 0.3 + Math.random() * 0.25,
        from: 0.24,
        to: 0.1,
      })
    }
  }

  /** A comic-book word. Any of them, or one in particular. */
  pow(x: number, y: number, z: number, size: number, word?: string) {
    const p = this.pows[this.nextPow++ % this.pows.length]
    const all = [...this.words.values()]
    p.sprite.material.map = this.words.get(word ?? '') ?? all[Math.floor(Math.random() * all.length)]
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
        x,
        y,
        z,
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
      // Not at the very end, where it would hide a number.
      if (a.trail && a.time < 0.75) {
        const { x, y, z } = flight(a, Math.min(1, a.time))
        const [one, two] = a.trail.tints
        this.drift({ x, y, z }, { x: 0, y: 0.6, z: 0 }, a.time % 0.2 < 0.1 ? one : two, {
          size: a.trail.size * a.size,
          life: 0.35,
        })
      }
      if (a.time >= 1) a.onHit()
    }
    this.arrows = this.arrows.filter((a) => a.time < 1)
    this.sprites.update(dt)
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

  draw(camera: THREE.Camera) {
    this.sprites.draw(camera)
    const { dummy } = this
    this.confetti.count = this.bits.length
    this.bits.forEach((b, i) => {
      dummy.position.set(b.x, b.y, b.z)
      dummy.rotation.set(b.life * b.spin, b.life * 4, b.spin)
      dummy.scale.setScalar(b.size * Math.min(1, b.life * 2))
      dummy.updateMatrix()
      this.confetti.setMatrixAt(i, dummy.matrix)
    })

    this.drawArrows()
    for (const mesh of this.meshes()) mesh.instanceMatrix.needsUpdate = true
  }

  private drawArrows() {
    const { arrowMeshes, dummy } = this
    for (const mesh of arrowMeshes.values()) mesh.count = 0
    for (const arrow of this.arrows) {
      const mesh = arrowMeshes.get(`arrow${arrow.look}`)
      if (!mesh || mesh.count === ARROWS) continue
      const [here, ahead] = [flight(arrow, arrow.time), flight(arrow, arrow.time + 0.05)]
      dummy.scale.setScalar(arrow.size)
      dummy.position.set(here.x, here.y, here.z)
      dummy.lookAt(ahead.x, ahead.y, ahead.z)
      dummy.updateMatrix()
      mesh.setMatrixAt(mesh.count++, dummy.matrix)
    }
  }
}
