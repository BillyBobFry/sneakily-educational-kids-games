import * as THREE from 'three'
import { sfx } from '../../audio'
import type { Figure } from '../../world/figure'
import type { LineUp, Art } from '../../world/art'
import { drawBadge } from '../../world/badge'
import { dressBrute } from '../../world/skeletons'

const PER_ROW = 5
const W = 1.08
const H = 0.75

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

/** A wall with exactly as many blocks as the castle's number, and a king on top. */
export class Castle {
  readonly group = new THREE.Group()
  private bricks: THREE.InstancedMesh
  private blocks: Block[] = []
  private king: Figure
  private walls: THREE.Mesh
  private keep: THREE.Mesh
  /** The player's flag, planted in the rubble when the castle falls. */
  private pole: THREE.Mesh
  private raised = 0
  private flag = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 1.6, 12, 4),
    new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }),
  )
  /** The colour the flag changes to when the castle falls. */
  winnerColour = '#ffffff'
  /** Called as the towers start to fall, for dust. */
  onFall: (x: number, y: number, z: number) => void = () => {}
  private sign: THREE.Mesh
  private signCanvas = document.createElement('canvas')
  private signTexture: THREE.CanvasTexture
  private kingY = 0
  private kingVelocity = 0
  private kingMood: 'smug' | 'gone' | 'laughing' = 'smug'
  private clock = 0
  private shake = 0
  private sink = 0
  private dust = 0
  remaining = 0

  constructor(art: Art) {
    const block = art.props.shape('blockA')
    this.bricks = new THREE.InstancedMesh(block.geometry, block.material, 60)
    this.bricks.frustumCulled = false
    this.bricks.castShadow = true
    this.bricks.receiveShadow = true
    this.walls = art.props.one('castle')
    this.keep = art.props.one('keep')
    this.king = dressBrute(art, true)

    this.pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.1, 5, 8).translate(0, 2.5, 0),
      new THREE.MeshStandardMaterial({ color: '#f4d27a', roughness: 0.4, metalness: 0.4 }),
    )
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), this.pole.material)
    knob.position.y = 5.1
    this.flag.position.set(1.36, 4.1, 0)
    this.pole.castShadow = this.flag.castShadow = true
    this.pole.add(knob, this.flag)
    this.pole.position.z = -0.4

    drawBadge(this.signCanvas, '0')
    this.signTexture = new THREE.CanvasTexture(this.signCanvas)
    this.signTexture.colorSpace = THREE.SRGBColorSpace
    this.sign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.7, 2.7),
      new THREE.MeshBasicMaterial({ map: this.signTexture, transparent: true, fog: false, depthTest: false }),
    )
    this.sign.renderOrder = 5
    this.group.add(this.bricks, this.walls, this.keep, this.pole, this.sign)
  }

  reset(strength: number, z: number) {
    this.group.position.set(0, 0, z)
    this.remaining = strength
    this.kingMood = 'smug'
    this.kingVelocity = 0
    this.king.tumble = this.king.twist = 0
    this.king.play('idle', { fade: 0 })
    this.sink = 0
    this.walls.position.y = 0
    this.walls.rotation.z = 0
    this.raised = 0
    this.pole.visible = false
    this.sign.visible = true
    this.blocks = Array.from({ length: strength }, (_, i) => {
      const row = Math.floor(i / PER_ROW)
      const inRow = Math.min(PER_ROW, strength - row * PER_ROW)
      return {
        x: ((i % PER_ROW) - (inRow - 1) / 2) * W,
        y: row * H + H / 2,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        rz: 0,
        flying: false,
      }
    })
    const color = new THREE.Color()
    this.blocks.forEach((_, i) => {
      // Each row of five is one shade, so big walls can be counted in fives.
      this.bricks.setColorAt(i, color.set(Math.floor(i / PER_ROW) % 2 ? '#8fd0ff' : '#ffffff'))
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
    this.king.play('hit', { loop: false, restart: true, fade: 0.04, speed: 1.3 })
    if (this.remaining === 0) {
      this.kingMood = 'gone'
      this.kingVelocity = 19
      this.king.play('air', { fade: 0.05, speed: 3 })
      this.sign.visible = false
      this.flag.material.color.set(this.winnerColour)
      this.pole.visible = true
      sfx.crash(true)
    }
  }

  laugh() {
    this.kingMood = 'laughing'
    this.king.play('taunt', { fade: 0.2, speed: 1.2 })
  }

  private drawSign() {
    drawBadge(this.signCanvas, String(this.remaining))
    this.signTexture.needsUpdate = true
  }

  private matrix = new THREE.Matrix4()
  private quaternion = new THREE.Quaternion()
  private euler = new THREE.Euler()
  private position = new THREE.Vector3()
  private unit = new THREE.Vector3(1, 1, 1)

  update(dt: number, lineUp: LineUp) {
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

    const { king } = this
    const gone = this.kingMood === 'gone'
    if (gone) {
      this.kingY += this.kingVelocity * dt
      this.kingVelocity -= 9 * dt
      king.tumble -= dt * 7
      king.twist += dt * 4
      // The towers shudder, then slump into a cloud of dust.
      this.sink = Math.min(1, this.sink + dt * 0.7)
      this.walls.position.y = -8.2 * this.sink * this.sink
      this.walls.rotation.z = Math.sin(this.clock * 22) * 0.03 * (1 - this.sink)
      if (this.sink > 0.55) this.raised = Math.min(1, this.raised + dt * 1.6)
      const up = 1 - (1 - this.raised) ** 3
      this.pole.position.y = -5.4 * (1 - up) + Math.sin(up * Math.PI) * 0.35
      this.dust -= dt
      if (this.dust <= 0 && this.sink < 1) {
        this.dust = 0.05
        const s = Math.random() < 0.5 ? -1 : 1
        this.onFall(s * (2.5 + Math.random() * 6), 0.4, this.group.position.z + 0.5 + Math.random() * 1.5)
      }
    } else {
      this.kingY += (this.wallTop - this.kingY) * Math.min(1, dt * 12)
      if (this.kingMood === 'smug' && !(king.playing === 'hit' && king.progress < 1)) king.play('idle')
    }
    king.y = this.kingY
    king.z = this.group.position.z
    king.scale = 1.75
    king.update(dt)
    if (this.kingY > -8) lineUp.brute.push(king)

    this.sign.position.set(0, this.kingY + 4.1, 0.6)
    const cloth = this.flag.geometry.attributes.position
    for (let i = 0; i < cloth.count; i++) {
      const x = cloth.getX(i) + 1.2
      cloth.setZ(i, Math.sin(this.clock * 5 - x * 2.6 + cloth.getY(i) * 0.6) * 0.17 * x)
    }
    cloth.needsUpdate = true
    this.flag.geometry.computeVertexNormals()
  }
}
