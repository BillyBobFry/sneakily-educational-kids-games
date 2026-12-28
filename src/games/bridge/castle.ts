import * as THREE from 'three'
import { sfx } from '../../audio'
import { FigureMeshes, type Pose } from './figures'
import { GOBLIN_SKIN, goblinColors } from './gates'
import { crownGeometry, goblinParts, merge, paint } from './geometry'

const PER_ROW = 5
const W = 1.12
const H = 0.78

interface Block {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  rx: number
  rz: number
  flying: boolean
}

/** A wall with exactly as many bricks as the castle's number, and a king on top. */
export class Castle {
  readonly group = new THREE.Group()
  private bricks: THREE.InstancedMesh
  private blocks: Block[] = []
  private king = new FigureMeshes(1, goblinParts(), goblinColors)
  private keep: THREE.Mesh
  /** The goblins' flag, until the player captures it. */
  private flag = new THREE.Mesh(
    new THREE.PlaneGeometry(1.7, 1.1, 8, 1),
    new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }),
  )
  /** The colour the flag changes to when the castle falls. */
  winnerColour = '#ffffff'
  private sign: THREE.Mesh
  private signCanvas = document.createElement('canvas')
  private signTexture: THREE.CanvasTexture
  private kingY = 0
  private kingVelocity = 0
  private kingMood: 'smug' | 'gone' | 'laughing' = 'smug'
  private clock = 0
  private shake = 0
  private sink = 0
  remaining = 0

  constructor() {
    this.bricks = new THREE.InstancedMesh(
      new THREE.BoxGeometry(W * 0.95, H * 0.93, 0.95),
      new THREE.MeshStandardMaterial({ roughness: 0.8 }),
      60,
    )
    this.bricks.frustumCulled = false
    this.bricks.castShadow = true
    this.bricks.receiveShadow = true

    const stone = '#a99bd6'
    const roof = '#ef476f'
    const parts: THREE.BufferGeometry[] = []
    for (const s of [-1, 1]) {
      parts.push(
        paint(new THREE.CylinderGeometry(0.95, 1.1, 5.4, 12).translate(s * 4, 2.7, -0.3), stone),
        paint(new THREE.CylinderGeometry(1.15, 1.0, 0.5, 12).translate(s * 4, 5.5, -0.3), '#8f80c4'),
        paint(new THREE.ConeGeometry(1.35, 2.2, 12).translate(s * 4, 6.8, -0.3), roof),
        paint(new THREE.BoxGeometry(0.4, 0.8, 0.1).translate(s * 4, 3.6, 0.72), '#43366b'),
      )
    }
    parts.push(
      paint(new THREE.BoxGeometry(5.4, 3.6, 2).translate(0, 1.8, -3), '#8f80c4'),
      paint(new THREE.CylinderGeometry(1.2, 1.3, 7, 12).translate(0, 3.5, -3.6), stone),
      paint(new THREE.ConeGeometry(1.6, 2.6, 12).translate(0, 8.3, -3.6), roof),
      paint(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 6).translate(0, 10.2, -3.6), '#ffffff'),
    )
    this.keep = new THREE.Mesh(merge(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }))
    this.keep.castShadow = true
    this.keep.receiveShadow = true

    this.king.setPart('helmet', crownGeometry())
    this.flag.position.set(0.85, 10.6, -3.6)
    this.keep.add(this.flag)

    this.signCanvas.width = 256
    this.signCanvas.height = 192
    this.signTexture = new THREE.CanvasTexture(this.signCanvas)
    this.signTexture.colorSpace = THREE.SRGBColorSpace
    this.sign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.7, 2.03),
      new THREE.MeshBasicMaterial({ map: this.signTexture, transparent: true, fog: false }),
    )
    this.group.add(this.bricks, this.keep, this.king.group, this.sign)
  }

  reset(strength: number, z: number) {
    this.group.position.set(0, 0, z)
    this.remaining = strength
    this.kingMood = 'smug'
    this.kingVelocity = 0
    this.sink = 0
    this.keep.position.y = 0
    this.keep.rotation.z = 0
    this.flag.material.color.set('#4f9a3a')
    this.sign.visible = true
    this.blocks = Array.from({ length: strength }, (_, i) => {
      const row = Math.floor(i / PER_ROW)
      const inRow = Math.min(PER_ROW, strength - row * PER_ROW)
      return {
        x: ((i % PER_ROW) - (inRow - 1) / 2) * W,
        y: row * H + H / 2,
        z: 0,
        vx: 0, vy: 0, vz: 0, rx: 0, rz: 0,
        flying: false,
      }
    })
    const color = new THREE.Color()
    this.blocks.forEach((_, i) => {
      // Each row of five is one shade, so big walls can be counted in fives.
      const shade = Math.floor(i / PER_ROW) % 2
      this.bricks.setColorAt(i, color.set(shade ? '#7fd1e8' : '#f7a8c4'))
    })
    if (this.bricks.instanceColor) this.bricks.instanceColor.needsUpdate = true
    this.bricks.count = strength
    this.kingY = this.wallTop
    this.drawSign()
  }

  private get wallTop() {
    return Math.ceil(this.remaining / PER_ROW) * H
  }

  /** Where the next attacker should aim, in world space. */
  target(alreadyFlying: number) {
    const block = this.blocks[Math.max(0, this.remaining - 1 - alreadyFlying)] ?? { x: 0, y: H / 2 }
    return { x: block.x, y: Math.max(0.1, block.y - 0.4), z: this.group.position.z + 0.8 }
  }

  hit(strength: number) {
    const n = Math.min(strength, this.remaining)
    for (let i = 0; i < n; i++) {
      const b = this.blocks[--this.remaining]
      b.flying = true
      b.vx = b.x * 1.5 + (Math.random() - 0.5) * 6
      b.vy = 5 + Math.random() * 6
      b.vz = -3 - Math.random() * 5
    }
    this.shake = strength >= 10 ? 0.5 : 0.18
    sfx.crash(strength >= 10)
    this.drawSign()
    if (this.remaining === 0) {
      this.kingMood = 'gone'
      this.kingVelocity = 19
      this.sign.visible = false
      this.flag.material.color.set(this.winnerColour)
      sfx.crash(true)
    }
  }

  laugh() {
    this.kingMood = 'laughing'
  }

  private drawSign() {
    const g = this.signCanvas.getContext('2d')!
    g.clearRect(0, 0, 256, 192)
    g.fillStyle = '#2b2140'
    g.beginPath()
    g.roundRect(18, 14, 220, 164, 44)
    g.fill()
    g.fillStyle = '#ffffff'
    g.font = '800 150px "Baloo 2", sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'alphabetic'
    g.fillText(String(this.remaining), 128, 148)
    this.signTexture.needsUpdate = true
  }

  private matrix = new THREE.Matrix4()
  private quaternion = new THREE.Quaternion()
  private euler = new THREE.Euler()
  private position = new THREE.Vector3()
  private unit = new THREE.Vector3(1, 1, 1)

  update(dt: number) {
    this.clock += dt
    this.shake = Math.max(0, this.shake - dt)
    this.blocks.forEach((b, i) => {
      if (b.flying) {
        b.x += b.vx * dt
        b.y += b.vy * dt
        b.z += b.vz * dt
        b.vy -= 22 * dt
        b.rx += b.vz * dt
        b.rz += b.vx * dt
      }
      const wobble = b.flying ? 0 : Math.sin(this.clock * 60 + i) * this.shake * 0.12
      this.matrix.compose(
        this.position.set(b.x + wobble, b.y, b.z),
        this.quaternion.setFromEuler(this.euler.set(b.rx, 0, b.rz)),
        this.unit,
      )
      this.bricks.setMatrixAt(i, this.matrix)
    })
    this.bricks.instanceMatrix.needsUpdate = true

    if (this.kingMood === 'gone') {
      this.kingY += this.kingVelocity * dt
      this.kingVelocity -= 9 * dt
      // The towers slump comically into the ground.
      this.sink = Math.min(1, this.sink + dt * 0.7)
      this.keep.position.y = -3.4 * this.sink * this.sink
      this.keep.rotation.z = Math.sin(this.clock * 22) * 0.03 * (1 - this.sink)
    } else {
      this.kingY += (this.wallTop - this.kingY) * Math.min(1, dt * 12)
    }
    const laughing = this.kingMood === 'laughing'
    const gone = this.kingMood === 'gone'
    const pose: Pose = {
      x: 0,
      y: this.kingY + (laughing ? Math.abs(Math.sin(this.clock * 9)) * 0.6 : 0),
      z: 0,
      scale: 1.9,
      stretch: 1 + Math.sin(this.clock * (laughing ? 18 : 4)) * (laughing ? 0.12 : 0.03),
      yaw: gone ? this.clock * 9 : 0,
      pitch: 0,
      roll: gone ? this.clock * 6 : Math.sin(this.clock * 2) * 0.05,
      legs: gone ? Math.sin(this.clock * 30) : 0,
      // Shakes his club at everyone.
      arm: Math.sin(this.clock * (laughing ? 14 : 5)) * 0.5 - 0.2,
      skin: GOBLIN_SKIN,
      giant: true,
    }
    this.king.draw(this.kingY < -8 ? [] : [pose])
    this.sign.position.set(0, this.kingY + 3.3, 0.2)
    const cloth = this.flag.geometry.attributes.position
    for (let i = 0; i < cloth.count; i++) {
      const x = cloth.getX(i) + 0.85
      cloth.setZ(i, Math.sin(this.clock * 6 - x * 3.5) * 0.16 * x)
    }
    cloth.needsUpdate = true
  }
}
