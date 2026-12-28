import * as THREE from 'three'
import type { Locale } from '../../locale'
import { FigureMeshes, type Pose } from './figures'
import { skins } from './gear'
import { goblinParts, merge, paint } from './geometry'
import type { Op, Side } from './level'

export const LANE_X = 1.85

/**
 * Every gate looks the same whether it helps or not. Colouring them good and
 * bad would give the answer away.
 */
const PANEL = '#1677c9'

const textures = new Map<string, THREE.CanvasTexture>()

function dots(g: CanvasRenderingContext2D, n: number, cx: number, cy: number) {
  const perRow = n <= 4 ? 2 : 3
  const rows = Math.ceil(n / perRow)
  const big = n <= 4 ? 1.25 : 1
  g.fillStyle = '#ffd23f'
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / perRow)
    const inRow = Math.min(perRow, n - row * perRow)
    g.beginPath()
    g.arc(cx + ((i % perRow) - (inRow - 1) / 2) * 58 * big, cy + (row - (rows - 1) / 2) * 62 * big, 25 * big, 0, Math.PI * 2)
    g.fill()
  }
}

function label(op: Op, locale: Locale) {
  const key = `${locale.lang}:${JSON.stringify(op)}`
  const cached = textures.get(key)
  if (cached) return cached
  const canvas = document.createElement('canvas')
  canvas.width = 320
  canvas.height = 240
  const g = canvas.getContext('2d')!
  g.fillStyle = PANEL
  g.fillRect(0, 0, 320, 240)
  g.fillStyle = '#ffffff22'
  g.fillRect(0, 0, 320, 60)
  g.fillStyle = '#ffffff'
  g.textAlign = 'center'
  g.textBaseline = 'alphabetic'
  if (op.kind === 'double') {
    g.font = '800 84px "Baloo 2", sans-serif'
    g.fillText(locale.gate.double, 160, 104)
    dots(g, 1, 68, 172)
    dots(g, 2, 232, 172)
    g.strokeStyle = '#ffffff'
    g.lineWidth = 12
    g.lineCap = 'round'
    g.lineJoin = 'round'
    g.beginPath()
    g.moveTo(112, 172)
    g.lineTo(158, 172)
    g.moveTo(140, 154)
    g.lineTo(158, 172)
    g.lineTo(140, 190)
    g.stroke()
  } else {
    const sign = op.kind === 'add' ? '+' : '−'
    if (op.look === 'dots') {
      g.font = '800 130px "Baloo 2", sans-serif'
      g.fillText(sign, 62, 162)
      dots(g, op.n, 206, 120)
    } else {
      g.font = '800 178px "Baloo 2", sans-serif'
      g.fillText(`${sign}${op.n}`, 160, 180, 300)
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  textures.set(key, texture)
  return texture
}

/** A small number sign that floats over bosses and cages. */
function badge(text: string) {
  const key = `badge:${text}`
  const cached = textures.get(key)
  if (cached) return cached
  const canvas = document.createElement('canvas')
  canvas.width = 192
  canvas.height = 144
  const g = canvas.getContext('2d')!
  g.fillStyle = '#2b2140'
  g.beginPath()
  g.roundRect(6, 6, 180, 132, 40)
  g.fill()
  g.fillStyle = '#ffffff'
  g.font = '800 112px "Baloo 2", sans-serif'
  g.textAlign = 'center'
  g.fillText(text, 96, 110, 160)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  textures.set(key, texture)
  return texture
}

interface Body {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  flying: boolean
  phase: number
  time: number
}

const post = new THREE.CylinderGeometry(0.1, 0.12, 3.1, 8)
const panel = new THREE.PlaneGeometry(2.9, 2.17)
const postMaterial = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 })

const cage = (() => {
  const wood = '#8a4f2a'
  const parts: THREE.BufferGeometry[] = []
  for (const y of [0.1, 1.35]) {
    for (const s of [-1, 1]) {
      parts.push(
        paint(new THREE.BoxGeometry(2.8, 0.14, 0.14).translate(0, y, s * 0.95), wood),
        paint(new THREE.BoxGeometry(0.14, 0.14, 1.9).translate(s * 1.35, y, 0), wood),
      )
    }
  }
  for (let i = -3; i <= 3; i++) {
    for (const s of [-1, 1]) {
      parts.push(paint(new THREE.CylinderGeometry(0.045, 0.045, 1.3, 6).translate(i * 0.45, 0.72, s * 0.95), wood))
    }
  }
  return merge(parts)
})()
const cageMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })

/** Spreads n bodies out in rows, like dots on a dice. */
function formation(n: number, x: number, z: number, perRow: number, gapX: number, gapZ: number): Body[] {
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / perRow)
    const inRow = Math.min(perRow, n - row * perRow)
    return {
      x: x + ((i % perRow) - (inRow - 1) / 2) * gapX,
      y: 0,
      z: z - row * gapZ,
      vx: 0, vy: 0, vz: 0,
      flying: false,
      phase: i * 1.7,
      time: 0,
    }
  })
}

export interface Poses {
  goblins: Pose[]
  friends: Pose[]
}

/** Something on the bridge: a gate, a gang, a boss or a cage. `side` is null in the middle. */
export class Obstacle {
  readonly group = new THREE.Group()
  readonly isFight: boolean
  readonly isCage: boolean
  /** How far in front the crowd stops to deal with it. */
  readonly reach: number
  used = false
  private x: number
  private sheet: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null = null
  private sign: THREE.Sprite | null = null
  private box: THREE.Mesh | null = null
  private bodies: Body[] = []
  private boss = false
  private left = 0
  private squash = 0
  private pop = 0
  private charging = false

  constructor(
    op: Op,
    side: Side | null,
    public z: number,
    locale: Locale,
  ) {
    const look = op.kind === 'double' ? 'number' : op.look
    this.isFight = look === 'goblins' || look === 'boss'
    this.isCage = look === 'cage'
    this.boss = look === 'boss'
    this.reach = this.boss ? 1.9 : this.isFight ? 1.3 : this.isCage ? 1.5 : 0.1
    this.x = side === null ? 0 : side === 0 ? -LANE_X : LANE_X
    const n = op.kind === 'double' ? 0 : op.n
    this.left = n

    if (this.boss) {
      this.bodies = formation(1, this.x, z, 1, 0, 0)
      this.addSign(String(n), 3)
      return
    }
    if (this.isFight) {
      this.bodies = formation(n, this.x, z, n <= 4 && side !== null ? 2 : 3, side === null ? 1.3 : 0.95, 1.05)
      return
    }
    if (this.isCage) {
      this.bodies = formation(n, this.x, z + (n > 5 ? 0.4 : 0), 5, 0.5, 0.75)
      this.box = new THREE.Mesh(cage, cageMaterial)
      this.box.position.set(this.x, 0, z)
      this.box.castShadow = true
      this.group.add(this.box)
      this.addSign(`+${n}`, 2.3)
      return
    }
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(post, postMaterial)
      p.position.set(this.x + s * 1.5, 1.55, z)
      p.castShadow = true
      this.group.add(p)
    }
    this.sheet = new THREE.Mesh(
      panel,
      new THREE.MeshBasicMaterial({ map: label(op, locale), transparent: true, opacity: 0.93 }),
    )
    this.sheet.position.set(this.x, 1.95, z)
    this.group.add(this.sheet)
  }

  private addSign(text: string, y: number) {
    this.sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: badge(text) }))
    this.sign.scale.set(1.5, 1.125, 1)
    this.sign.position.set(this.x, y, this.z)
    this.group.add(this.sign)
  }

  /** Plays the effect as the crowd arrives. */
  trigger() {
    this.used = true
    this.pop = 0.001
  }

  /** goblins run at the crowd. Returns true the moment they set off. */
  charge(dt: number): boolean {
    if (this.used) return false
    const step = 3.5 * dt
    this.z += step
    for (const b of this.bodies) b.z += step
    const started = !this.charging
    this.charging = true
    return started
  }

  /** Where the next attacker should aim. */
  target() {
    const b = this.bodies.find((one) => !one.flying) ?? this.bodies[0]
    return { x: b.x, y: this.boss ? 0.9 : 0.1, z: b.z + (this.boss ? 0.5 : 0) }
  }

  /** Lands one hit. Returns true if it was the final blow. */
  hit(): boolean {
    this.left--
    if (this.boss) {
      this.squash = 1
      if (this.sign) this.sign.material.map = badge(String(this.left))
      if (this.left > 0) return false
      if (this.sign) this.sign.visible = false
    }
    const b = this.bodies.find((one) => !one.flying)
    if (b) {
      b.flying = true
      b.vx = (Math.sign(b.x) || 1) * (2 + Math.random() * 6) * (Math.random() < 0.3 ? -1 : 1)
      b.vy = this.boss ? 15 : 9 + Math.random() * 4
      b.vz = -4 - Math.random() * 5
    }
    return this.left === 0
  }

  /** One friend leaves the cage to join the crowd. */
  release() {
    this.bodies.shift()
  }

  update(dt: number, wiggle: number, poses: Poses, splash: (x: number, z: number) => void) {
    if (this.pop > 0) this.pop += dt * 3
    if (this.sheet) {
      if (this.pop > 0) {
        this.sheet.scale.setScalar(1 + this.pop * 0.5)
        this.sheet.material.opacity = Math.max(0, 0.93 - this.pop)
        this.sheet.visible = this.pop < 1
      } else {
        this.sheet.scale.setScalar(1 + wiggle * 0.05)
      }
    }
    if (this.box && this.sign && this.pop > 0) {
      // The cage flips up and away.
      this.sign.visible = false
      this.box.position.y = this.pop * 7 - this.pop * this.pop * 1.6
      this.box.position.z = this.z - this.pop * 3
      this.box.rotation.x = -this.pop * 2.4
      this.box.visible = this.pop < 5
    }
    this.squash = Math.max(0, this.squash - dt * 5)

    for (const b of this.bodies) {
      b.time += dt
      if (b.flying) {
        b.x += b.vx * dt
        b.y += b.vy * dt
        b.z += b.vz * dt
        b.vy -= 20 * dt
        if (b.y < -3.1 && b.y - b.vy * dt >= -3.1) splash(b.x, b.z)
        if (b.y < -8) continue
      }
      const pace = this.charging ? 2.4 : 1
      const hop = Math.abs(Math.sin(b.time * 5 * pace + b.phase))
      const pose: Pose = {
        x: b.x,
        y: b.y + (b.flying ? 0 : hop * (this.isCage ? 0.22 : 0.14) * pace),
        z: b.z,
        scale: this.boss ? 2.5 : this.isCage ? 0.85 : 1.2,
        stretch: 1 + Math.sin(b.time * 10 + b.phase) * 0.05 - this.squash * 0.35,
        yaw: 0,
        pitch: b.flying ? b.time * 11 : this.charging ? 0.25 : 0,
        roll: b.flying ? b.time * 8 : Math.sin(b.time * 3 + b.phase) * 0.08,
        legs: b.flying ? Math.sin(b.time * 30) * 0.8 : this.charging ? Math.sin(b.time * 14 + b.phase) * 0.9 : 0,
        // goblins shake their clubs. Friends wave for help.
        arm: this.isCage
          ? -0.4 + Math.sin(b.time * 9 + b.phase) * 0.4
          : Math.sin(b.time * (this.charging ? 12 : 4) + b.phase) * 0.55 - 0.2,
        skin: this.isCage ? skins[Math.round(b.phase / 1.7) % skins.length] : GOBLIN_SKIN,
        giant: this.boss,
      }
      ;(this.isCage ? poses.friends : poses.goblins).push(pose)
    }
  }

  dispose() {
    this.sheet?.material.dispose()
    this.sign?.material.dispose()
  }
}

export const GOBLIN_SKIN = '#74c94f'
export const goblinColors = { one: '#7446b8', giant: '#a3324f' }
export const makeGoblinMeshes = () => new FigureMeshes(60, goblinParts(), goblinColors)
