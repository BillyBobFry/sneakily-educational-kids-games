import * as THREE from 'three'
import type { Locale } from '../../locale'
import type { Figure } from './art/figure'
import { UNIFORM, type LineUp, type Pack } from './art/pack'
import { colours, skins } from './gear'
import type { Op, Side } from './level'

export const LANE_X = 1.85

// Every gate looks the same whether it helps or not. Colouring them good and
// bad would give the answer away.
const textures = new Map<string, THREE.CanvasTexture>()

function dots(g: CanvasRenderingContext2D, n: number, cx: number, cy: number) {
  const perRow = n <= 4 ? 2 : 3
  const rows = Math.ceil(n / perRow)
  const big = n <= 4 ? 1.25 : 1
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / perRow)
    const inRow = Math.min(perRow, n - row * perRow)
    const x = cx + ((i % perRow) - (inRow - 1) / 2) * 92 * big
    const y = cy + (row - (rows - 1) / 2) * 96 * big
    const radius = 38 * big
    g.beginPath()
    g.arc(x, y, radius, 0, Math.PI * 2)
    g.fillStyle = '#ffd23f'
    g.fill()
    g.lineWidth = 9
    g.strokeStyle = '#0c2a78'
    g.stroke()
    g.beginPath()
    g.ellipse(x - radius * 0.28, y - radius * 0.36, radius * 0.34, radius * 0.2, -0.6, 0, Math.PI * 2)
    g.fillStyle = '#fff6cf'
    g.fill()
  }
}

/** The cloth of a gate: a royal blue banner with a stitched gold border. */
function banner(g: CanvasRenderingContext2D, w: number, h: number) {
  const point = h - 34
  g.beginPath()
  g.moveTo(8, 0)
  g.lineTo(w - 8, 0)
  g.lineTo(w - 8, point)
  for (let i = 0; i < 5; i++) {
    const step = (w - 16) / 5
    const x = w - 8 - i * step
    g.quadraticCurveTo(x, h - 2, x - step / 2, h - 2)
    g.quadraticCurveTo(x - step, h - 2, x - step, point)
  }
  g.closePath()
  const cloth = g.createLinearGradient(0, 0, 0, h)
  cloth.addColorStop(0, '#1c56c4')
  cloth.addColorStop(0.35, '#2f7df0')
  cloth.addColorStop(1, '#1b55c8')
  g.fillStyle = cloth
  g.fill()
  g.save()
  g.clip()
  // Soft folds down the cloth.
  for (const [x, wide, shade] of [
    [0.12, 60, '#0b2a7a55'],
    [0.3, 46, '#ffffff1f'],
    [0.52, 70, '#0b2a7a33'],
    [0.72, 46, '#ffffff1f'],
    [0.9, 60, '#0b2a7a55'],
  ] as const) {
    const fold = g.createLinearGradient(x * w - wide, 0, x * w + wide, 0)
    fold.addColorStop(0, shade.slice(0, 7) + '00')
    fold.addColorStop(0.5, shade)
    fold.addColorStop(1, shade.slice(0, 7) + '00')
    g.fillStyle = fold
    g.fillRect(0, 0, w, h)
  }
  g.restore()
  g.lineWidth = 16
  g.strokeStyle = '#a8650a'
  g.stroke()
  g.lineWidth = 9
  g.strokeStyle = '#ffd34d'
  g.stroke()
}

function chunky(g: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, max: number) {
  g.font = `800 ${size}px "Baloo 2", sans-serif`
  g.lineJoin = 'round'
  g.lineWidth = size * 0.13
  g.strokeStyle = '#0c2a78'
  g.strokeText(text, x, y + size * 0.04, max)
  g.fillStyle = '#ffffff'
  g.fillText(text, x, y, max)
}

function label(op: Op, locale: Locale) {
  const key = `${locale.lang}:${JSON.stringify(op)}`
  const cached = textures.get(key)
  if (cached) return cached
  const canvas = document.createElement('canvas')
  const w = (canvas.width = 512)
  const h = (canvas.height = 433)
  const g = canvas.getContext('2d')!
  banner(g, w, h)
  g.textAlign = 'center'
  g.textBaseline = 'alphabetic'
  if (op.kind === 'double') {
    chunky(g, locale.gate.double, w / 2, 170, 132, 420)
    dots(g, 1, 118, 282)
    dots(g, 2, 366, 282)
    for (const [style, width] of [
      ['#0c2a78', 30],
      ['#ffffff', 17],
    ] as const) {
      g.strokeStyle = style
      g.lineWidth = width
      g.lineCap = g.lineJoin = 'round'
      g.beginPath()
      g.moveTo(186, 282)
      g.lineTo(256, 282)
      g.moveTo(230, 254)
      g.lineTo(258, 282)
      g.lineTo(230, 310)
      g.stroke()
    }
  } else {
    const sign = op.kind === 'add' ? '+' : '−'
    if (op.look === 'dots') {
      chunky(g, sign, 100, 268, 200, 140)
      dots(g, op.n, 326, 198)
    } else {
      chunky(g, `${sign}${op.n}`, w / 2, 292, 280, 450)
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  textures.set(key, texture)
  return texture
}

/** A number on a round shield that floats over bosses and cages. */
export function drawBadge(canvas: HTMLCanvasElement, text: string) {
  const size = (canvas.width = canvas.height = 256)
  const g = canvas.getContext('2d')!
  const disc = (r: number, fill: string | CanvasGradient) => {
    g.beginPath()
    g.arc(size / 2, size / 2, r, 0, Math.PI * 2)
    g.fillStyle = fill
    g.fill()
  }
  const metal = g.createLinearGradient(0, 0, 0, size)
  metal.addColorStop(0, '#ffe58a')
  metal.addColorStop(0.5, '#f2ab1d')
  metal.addColorStop(1, '#a85c08')
  disc(124, '#2a1640')
  disc(116, metal)
  disc(94, '#2a1640')
  const face = g.createRadialGradient(108, 90, 10, 128, 128, 100)
  face.addColorStop(0, '#7a4fd6')
  face.addColorStop(1, '#40248c')
  disc(89, face)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8
    g.beginPath()
    g.arc(size / 2 + Math.cos(a) * 105, size / 2 + Math.sin(a) * 105, 6, 0, Math.PI * 2)
    g.fillStyle = '#fff3c4'
    g.fill()
  }
  g.font = `800 ${text.length > 2 ? 104 : 136}px "Baloo 2", sans-serif`
  g.textAlign = 'center'
  g.lineJoin = 'round'
  g.lineWidth = 16
  g.strokeStyle = '#2a1640'
  g.strokeText(text, size / 2, 178, 170)
  g.fillStyle = '#ffffff'
  g.fillText(text, size / 2, 174, 170)
}

function badge(text: string) {
  const key = `badge:${text}`
  const cached = textures.get(key)
  if (cached) return cached
  const canvas = document.createElement('canvas')
  drawBadge(canvas, text)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  textures.set(key, texture)
  return texture
}

/** Waves every banner. They all share one sheet, so this is done once a frame. */
export function waveBanners(time: number) {
  const { position } = panel.attributes
  for (let i = 0; i < position.count; i++) {
    const x = panelShape[i * 3]
    const down = (1.15 - panelShape[i * 3 + 1]) / 2.3
    position.setZ(i, Math.sin(time * 2.4 + x * 1.9) * 0.1 * down + down * 0.05)
  }
  position.needsUpdate = true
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
  figure: Figure
}

/** A gently curved sheet, as though the banner is catching the wind. */
const panel = new THREE.PlaneGeometry(2.72, 2.3, 16, 6)
const panelShape = panel.attributes.position.array.slice()

/** Spreads n bodies out in rows, like dots on a dice. */
function formation(
  n: number,
  make: (i: number) => Figure,
  x: number,
  z: number,
  perRow: number,
  gapX: number,
  gapZ: number,
): Body[] {
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / perRow)
    const inRow = Math.min(perRow, n - row * perRow)
    return {
      x: x + ((i % perRow) - (inRow - 1) / 2) * gapX,
      y: 0,
      z: z - row * gapZ,
      vx: 0,
      vy: 0,
      vz: 0,
      flying: false,
      phase: i * 1.7,
      figure: make(i),
      time: 0,
    }
  })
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
    pack: Pack,
    team: number,
  ) {
    const look = op.kind === 'double' ? 'number' : op.look
    this.isFight = look === 'skeletons' || look === 'boss'
    this.isCage = look === 'cage'
    this.boss = look === 'boss'
    this.reach = this.boss ? 1.9 : this.isFight ? 1.3 : this.isCage ? 1.5 : 0.1
    this.x = side === null ? 0 : side === 0 ? -LANE_X : LANE_X
    const n = op.kind === 'double' ? 0 : op.n
    this.left = n

    if (this.boss) {
      this.bodies = formation(1, () => dressBrute(pack), this.x, z, 1, 0, 0)
      this.addSign(String(n), 3.7)
      return
    }
    if (this.isFight) {
      this.bodies = formation(
        n,
        (i) => dressFoe(pack, i),
        this.x,
        z,
        n <= 4 && side !== null ? 2 : 3,
        side === null ? 1.3 : 0.98,
        1.05,
      )
      return
    }
    if (this.isCage) {
      const friend = (i: number) => {
        const f = pack.figure('knight', ...UNIFORM, `helmet${i % 3 === 1 ? 0 : 99}`)
        f.team.set(colours[team % colours.length])
        f.skin.set(skins[i % skins.length])
        return f.play('cheer', { speed: 0.9 + (i % 3) * 0.15 })
      }
      this.bodies = formation(n, friend, this.x, z + (n > 5 ? 0.4 : 0), 5, 0.5, 0.75)
      this.box = pack.props.one('cage')
      this.box.position.set(this.x, 0, z)
      this.group.add(this.box)
      this.addSign(`+${n}`, 2.5)
      return
    }
    for (const s of [-1, 1]) {
      const p = pack.props.one('post')
      p.position.set(this.x + s * 1.5, 0, z)
      this.group.add(p)
    }
    const beam = pack.props.one('beam')
    beam.position.set(this.x, 0, z)
    this.group.add(beam)
    this.sheet = new THREE.Mesh(
      panel,
      new THREE.MeshBasicMaterial({ map: label(op, locale), transparent: true, side: THREE.DoubleSide }),
    )
    this.sheet.position.set(this.x, 1.72, z + 0.06)
    this.group.add(this.sheet)
  }

  private addSign(text: string, y: number) {
    this.sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: badge(text) }))
    this.sign.scale.set(1.5, 1.5, 1)
    this.sign.position.set(this.x, y, this.z)
    this.group.add(this.sign)
  }

  /** Plays the effect as the crowd arrives. */
  trigger() {
    this.used = true
    this.pop = 0.001
  }

  /** skeletons run at the crowd. Returns true the moment they set off. */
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
      this.bodies[0].figure.flash = 1
      this.bodies[0].figure.play('hit', { loop: false, restart: true, fade: 0.03, speed: 1.6 })
      if (this.sign) this.sign.material.map = badge(String(this.left))
      if (this.left > 0) return false
      if (this.sign) this.sign.visible = false
    }
    const b = this.bodies.find((one) => !one.flying)
    if (b) {
      b.flying = true
      b.time = 0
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

  update(dt: number, wiggle: number, lineUp: LineUp, splash: (x: number, z: number) => void) {
    if (this.pop > 0) this.pop += dt * 3
    if (this.sheet) {
      if (this.pop > 0) {
        this.sheet.scale.setScalar(1 + this.pop * 0.5)
        this.sheet.material.opacity = Math.max(0, 1 - this.pop)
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
      const f = b.figure
      f.x = b.x
      f.y = b.y
      f.z = b.z
      f.scale = this.boss ? 2 : this.isCage ? 0.85 : 1
      f.stretch = 1 - this.squash * 0.18
      if (b.flying) {
        f.play('air', { fade: 0.05, speed: 3 })
        f.tumble = -b.time * 9
        f.twist = b.time * 5 * Math.sign(b.vx)
      } else if (this.charging) {
        f.play('run', { fade: 0.15, speed: 1.3 })
      } else if (!this.isCage && !(f.playing === 'hit' && f.progress < 1)) {
        f.play('idle', { fade: 0.2 })
      }
      f.update(dt)
      lineUp[this.boss ? 'brute' : this.isCage ? 'knight' : 'foe'].push(f)
    }
  }

  dispose() {
    this.sheet?.material.dispose()
    this.sign?.material.dispose()
  }
}

/** No two in a gang look quite the same. */
export function dressFoe(pack: Pack, i: number) {
  const hats = pack.choices('foe', 'helmet')
  const clubs = pack.choices('foe', 'club')
  const f = pack.figure('foe', `club${(i * 5 + 1) % Math.max(1, clubs)}`)
  const hat = (i * 7 + 2) % (hats + 2)
  if (hat < hats) f.wearing.add(`helmet${hat}`)
  if (i % 3 === 1) f.wearing.add('shield0')
  f.team.set(['#8c4fd0', '#c2447a', '#5a62c9'][i % 3])
  f.skin.set(pack.foeSkins[i % pack.foeSkins.length])
  return f.play('idle')
}

export function dressBrute(pack: Pack, king = false) {
  const f = pack.figure('brute', king ? 'crown' : 'helmet0', king ? 'club1' : 'club0')
  if (king) f.wearing.add('cape')
  f.team.set(king ? '#c81e4a' : '#6b3fb0')
  f.skin.set(pack.bruteSkin)
  return f.play('idle')
}
