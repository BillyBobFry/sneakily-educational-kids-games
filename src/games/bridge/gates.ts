import * as THREE from 'three'
import type { Locale } from '../../locale'
import { BlobMeshes, type Pose } from './blobs'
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

interface Grump {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  flying: boolean
  phase: number
  time: number
}

const post = new THREE.CylinderGeometry(0.1, 0.12, 3.1, 8)
const panel = new THREE.PlaneGeometry(2.9, 2.17)
const postMaterial = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 })

/** One gate or one gang of Grumps, standing in a lane. */
export class Obstacle {
  readonly group = new THREE.Group()
  readonly isGrumps: boolean
  used = false
  private sheet: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null = null
  private grumps: Grump[] = []
  private pop = 0

  constructor(op: Op, side: Side, readonly z: number, locale: Locale) {
    this.isGrumps = op.kind === 'take' && op.look === 'grumps'
    const x = side === 0 ? -LANE_X : LANE_X
    if (this.isGrumps && op.kind === 'take') {
      const perRow = op.n <= 4 ? 2 : 3
      this.grumps = Array.from({ length: op.n }, (_, i) => {
        const row = Math.floor(i / perRow)
        const inRow = Math.min(perRow, op.n - row * perRow)
        return {
          x: x + ((i % perRow) - (inRow - 1) / 2) * 0.95,
          y: 0,
          z: z - row * 1.05,
          vx: 0, vy: 0,
          flying: false,
          phase: i * 1.7,
          time: 0,
        }
      })
      return
    }
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(post, postMaterial)
      p.position.set(x + s * 1.5, 1.55, z)
      p.castShadow = true
      this.group.add(p)
    }
    this.sheet = new THREE.Mesh(
      panel,
      new THREE.MeshBasicMaterial({ map: label(op, locale), transparent: true, opacity: 0.93 }),
    )
    this.sheet.position.set(x, 1.95, z)
    this.group.add(this.sheet)
  }

  /** Plays the gate's effect as the crowd goes through. */
  trigger() {
    this.used = true
    this.pop = 0.001
  }

  knockOne() {
    const g = this.grumps.find((one) => !one.flying)
    if (!g) return
    g.flying = true
    g.vx = -Math.sign(g.x) * (3 + Math.random() * 2) + (Math.random() - 0.5) * 6
    g.vy = 9
  }

  update(dt: number, wiggle: number, poses: Pose[]) {
    if (this.sheet) {
      if (this.pop > 0) {
        this.pop += dt * 3
        this.sheet.scale.setScalar(1 + this.pop * 0.5)
        this.sheet.material.opacity = Math.max(0, 0.93 - this.pop)
        this.sheet.visible = this.pop < 1
      } else {
        this.sheet.scale.setScalar(1 + wiggle * 0.05)
      }
    }
    for (const g of this.grumps) {
      g.time += dt
      if (g.flying) {
        g.x += g.vx * dt
        g.y += g.vy * dt
        g.vy -= 20 * dt
        g.z -= 4 * dt
      }
      if (g.y < -8) continue
      poses.push({
        x: g.x,
        y: g.y + (g.flying ? 0 : Math.abs(Math.sin(g.time * 5 + g.phase)) * 0.12),
        z: g.z,
        scale: 1.2,
        stretch: 1 + Math.sin(g.time * 10 + g.phase) * 0.05,
        yaw: 0,
        pitch: g.flying ? g.vy : 0,
        roll: g.flying ? g.time * 8 : Math.sin(g.time * 3 + g.phase) * 0.08,
        giant: false,
      })
    }
  }

  dispose() {
    this.sheet?.material.dispose()
  }
}

export const makeGrumpMeshes = () => new BlobMeshes(80, { one: '#8b5cf6', giant: '#8b5cf6' }, true)
