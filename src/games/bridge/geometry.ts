import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/** Gives a shape one flat colour, so many shapes can be merged and drawn in one go. */
export function paint(geometry: THREE.BufferGeometry, color: THREE.ColorRepresentation) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry
  g.deleteAttribute('uv')
  const c = new THREE.Color(color)
  const n = g.attributes.position.count
  const colors = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) c.toArray(colors, i * 3)
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return g
}

export function merge(parts: THREE.BufferGeometry[]) {
  const merged = mergeGeometries(parts)
  parts.forEach((p) => p.dispose())
  return merged
}

const put = (g: THREE.BufferGeometry, x: number, y: number, z: number, color: string) =>
  paint(g.translate(x, y, z), color)

const ball = (r: number, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 12, 9).scale(sx, sy, sz)
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z)
const tube = (top: number, bottom: number, h: number, sides = 12) =>
  new THREE.CylinderGeometry(top, bottom, h, sides)

const INK = '#2b2140'
const STEEL = '#c3cbdb'
const DARK_STEEL = '#8b94aa'
const GOLD = '#ffc928'
const WOOD = '#96592f'

function starShape(r: number) {
  const shape = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2
    const d = i % 2 ? r * 0.45 : r
    if (i) shape.lineTo(Math.cos(a) * d, Math.sin(a) * d)
    else shape.moveTo(Math.cos(a) * d, Math.sin(a) * d)
  }
  return shape
}

const flat = (shape: THREE.Shape, depth: number) =>
  new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 6 })

function shieldShape(s: number) {
  const shape = new THREE.Shape()
  shape.moveTo(-0.17 * s, 0.18 * s)
  shape.lineTo(0.17 * s, 0.18 * s)
  shape.lineTo(0.17 * s, -0.02 * s)
  shape.quadraticCurveTo(0.15 * s, -0.17 * s, 0, -0.25 * s)
  shape.quadraticCurveTo(-0.15 * s, -0.17 * s, -0.17 * s, -0.02 * s)
  return shape
}

/**
 * Figures face +z and are about 0.95 tall. They are built from a few parts:
 * - `cloth` and `skin` are white, and tinted for each figure
 * - `kit` keeps its own colours
 * - `leg` hangs from the hip and `arm` turns at the shoulder, so they can move
 */
export interface FigureParts {
  cloth: THREE.BufferGeometry
  skin: THREE.BufferGeometry
  kit: THREE.BufferGeometry
  leg: THREE.BufferGeometry
  arm: THREE.BufferGeometry
  /** Replaces the sword arm for archers. */
  bow?: THREE.BufferGeometry
}

export const HIP = { x: 0.1, y: 0.28 }
/** The sword arm. Facing +z, a figure's right hand is on the -x side. */
export const SHOULDER = { x: -0.25, y: 0.53, z: 0 }

const eyes = (y: number, z: number) =>
  [-1, 1].flatMap((s) => [
    put(ball(0.045, 1, 1.15, 0.5), s * 0.075, y, z, '#ffffff'),
    put(ball(0.027, 1, 1.2, 0.6), s * 0.07, y, z + 0.018, INK),
  ])

const smile = (y: number, z: number) =>
  put(new THREE.TorusGeometry(0.045, 0.013, 5, 10, Math.PI).rotateZ(Math.PI), 0, y, z, INK)

export const swordArm = (sword: number) =>
  merge([
    put(new THREE.CapsuleGeometry(0.058, 0.12, 4, 8).rotateX(-0.9), 0, -0.05, 0.06, STEEL),
    put(ball(0.07), 0, -0.09, 0.14, DARK_STEEL),
    ...swords[sword % swords.length]().map((g) =>
      // Gloriously oversized, and tilted out so it shows from behind.
      g.scale(1.45, 1.55, 1.45).rotateX(0.18).rotateZ(0.2).translate(0, -0.09, 0.14),
    ),
  ])

export function knightParts(): FigureParts {
  return {
    cloth: merge([
      put(tube(0.17, 0.25, 0.36, 14), 0, 0.42, 0, '#ffffff'),
      put(ball(0.075), -0.24, 0.52, 0, '#e6e6e6'),
      put(ball(0.075), 0.24, 0.5, 0.04, '#e6e6e6'),
      put(flat(shieldShape(0.92), 0.03), 0.3, 0.42, 0.21, '#ffffff'),
    ]),
    skin: merge([put(ball(0.19), 0, 0.75, 0, '#ffffff')]),
    kit: merge([
      put(tube(0.222, 0.228, 0.055, 14), 0, 0.37, 0, '#5b3a29'),
      put(box(0.08, 0.07, 0.03), 0, 0.37, 0.215, GOLD),
      put(ball(0.1, 1, 0.75, 1), -0.225, 0.565, 0, STEEL),
      put(ball(0.1, 1, 0.75, 1), 0.225, 0.565, 0, STEEL),
      put(flat(shieldShape(1.12), 0.03), 0.3, 0.42, 0.185, STEEL),
      put(flat(starShape(0.085), 0.015), 0.3, 0.43, 0.24, '#ffffff'),
      ...eyes(0.715, 0.172),
      smile(0.65, 0.162),
    ]),
    leg: merge([
      put(tube(0.075, 0.065, 0.2, 9), 0, -0.1, 0, DARK_STEEL),
      put(box(0.13, 0.09, 0.2), 0, -0.235, 0.03, '#4c3a35'),
    ]),
    arm: swordArm(0),
    bow: merge([
      put(new THREE.CapsuleGeometry(0.058, 0.16, 4, 8).rotateX(Math.PI / 2), 0, 0, 0.1, STEEL),
      put(ball(0.07), 0, 0, 0.24, DARK_STEEL),
      put(new THREE.TorusGeometry(0.3, 0.026, 6, 16, Math.PI * 0.9).rotateZ(-Math.PI * 0.45).rotateY(-Math.PI / 2), 0, 0, -0.03, WOOD),
      put(box(0.012, 0.58, 0.012), 0, 0, 0.0, '#ffffff'),
    ]),
  }
}

export function goblinParts(): FigureParts {
  const ear = (s: number) =>
    put(new THREE.ConeGeometry(0.075, 0.3, 7).scale(1, 1, 0.5).rotateZ(-s * 1.25), s * 0.3, 0.76, 0, '#ffffff')
  return {
    cloth: merge([
      put(tube(0.16, 0.26, 0.36, 9), 0, 0.41, 0, '#ffffff'),
      put(tube(0.175, 0.2, 0.08, 9), 0, 0.56, 0, '#cfcfcf'),
    ]),
    skin: merge([
      put(ball(0.21, 1.1, 0.95, 1), 0, 0.74, 0, '#ffffff'),
      put(ball(0.055, 0.9, 0.8, 1.5), 0, 0.71, 0.23, '#dfe8d8'),
      put(ball(0.07), 0.27, 0.42, 0.06, '#ffffff'),
      ear(-1),
      ear(1),
    ]),
    kit: merge([
      put(tube(0.225, 0.235, 0.05, 9), 0, 0.36, 0, '#3d2a20'),
      ...[-1, 1].flatMap((s) => [
        put(ball(0.06, 1, 1, 0.6), s * 0.09, 0.79, 0.175, '#ffe95c'),
        put(ball(0.026), s * 0.083, 0.785, 0.215, INK),
        put(box(0.14, 0.04, 0.04).rotateZ(s * 0.5), s * 0.095, 0.865, 0.19, '#24401f'),
        put(new THREE.ConeGeometry(0.02, 0.06, 5), s * 0.05, 0.645, 0.2, '#ffffff'),
      ]),
      put(box(0.17, 0.025, 0.02), 0, 0.622, 0.19, INK),
    ]),
    leg: merge([
      put(tube(0.07, 0.055, 0.2, 8), 0, -0.1, 0, '#4f9a3a'),
      put(ball(0.09, 0.9, 0.6, 1.5), 0, -0.235, 0.04, '#5cb044'),
    ]),
    arm: merge([
      put(new THREE.CapsuleGeometry(0.052, 0.12, 4, 8).rotateX(-0.9), 0, -0.05, 0.06, '#5cb044'),
      put(tube(0.1, 0.04, 0.46, 8), 0, 0.14, 0.17, WOOD),
      ...[0, 1, 2, 3].map((i) =>
        put(ball(0.03), Math.sin(i * 1.57) * 0.09, 0.24 + (i % 2) * 0.07, 0.17 + Math.cos(i * 1.57) * 0.09, STEEL),
      ),
    ]),
  }
}

/** Points along +z. */
export const arrowGeometry = () =>
  merge([
    put(tube(0.025, 0.025, 0.7, 6).rotateX(Math.PI / 2), 0, 0, 0, WOOD),
    put(new THREE.ConeGeometry(0.07, 0.17, 4).rotateX(Math.PI / 2), 0, 0, 0.42, STEEL),
    put(box(0.16, 0.012, 0.18), 0, 0, -0.3, '#ffffff'),
    put(box(0.012, 0.16, 0.18), 0, 0, -0.3, '#ef476f'),
  ])

/** Marks out the player's own knight: a cape with a gold star. */
export function capeGeometry() {
  const cape = new THREE.Shape()
  cape.moveTo(-0.19, 0)
  cape.lineTo(0.19, 0)
  cape.lineTo(0.31, -0.46)
  cape.quadraticCurveTo(0, -0.54, -0.31, -0.46)
  return merge([
    paint(flat(cape, 0.03).rotateX(0.28).translate(0, 0.63, -0.21), '#ffffff'),
    // Turned round to face backwards, which is the side you see while running.
    paint(flat(starShape(0.14), 0.02).rotateY(Math.PI).rotateX(0.28).translate(0, 0.42, -0.285), GOLD),
  ])
}

function blade(color: string, edge: string, length: number, width: number) {
  return [
    put(box(width, length, 0.035), 0, 0.1 + length / 2, 0, color),
    put(box(width * 0.3, length * 0.92, 0.045), 0, 0.1 + length / 2, 0, edge),
    put(new THREE.ConeGeometry(width * 0.7, width * 1.3, 4).rotateY(Math.PI / 4).scale(1, 1, 0.3), 0, 0.1 + length + width * 0.6, 0, color),
  ]
}
const hilt = (guard: string, grip: string) => [
  put(box(0.25, 0.05, 0.07), 0, 0.09, 0, guard),
  put(tube(0.028, 0.028, 0.16, 7), 0, 0.01, 0, grip),
  put(ball(0.042), 0, -0.08, 0, guard),
]

/** Swords in the order they are won. */
const swords: (() => THREE.BufferGeometry[])[] = [
  // Knight's sword
  () => [...blade('#e8eef8', '#aab6cc', 0.46, 0.095), ...hilt(GOLD, '#5b3a29')],
  // Golden broadsword
  () => [...blade('#ffd84d', '#fff2b0', 0.52, 0.15), ...hilt('#ef476f', '#5b3a29')],
  // Flame sword
  () => [
    ...blade('#ff7a1a', '#ffe14d', 0.46, 0.11),
    ...[0, 1, 2, 3].map((i) =>
      put(
        new THREE.ConeGeometry(0.05, 0.16, 6).rotateZ(i % 2 ? 0.7 : -0.7),
        i % 2 ? -0.07 : 0.07, 0.2 + i * 0.11, 0, i % 2 ? '#ff4d2e' : '#ffb01f',
      ),
    ),
    ...hilt('#7a2331', '#2b2140'),
  ],
  // Ice sword
  () => [
    put(new THREE.OctahedronGeometry(0.12).scale(0.75, 2.7, 0.4), 0, 0.4, 0, '#9be7ff'),
    put(new THREE.OctahedronGeometry(0.07).scale(0.8, 2, 0.6), 0.08, 0.24, 0, '#e2f9ff'),
    put(new THREE.OctahedronGeometry(0.07).scale(0.8, 2, 0.6), -0.08, 0.28, 0, '#c9f2ff'),
    ...hilt('#4f8fe0', '#2b2140'),
  ],
  // Lightning sword
  () => {
    const bolt = new THREE.Shape()
    ;[[-0.03, 0.1], [0.09, 0.32], [0.01, 0.32], [0.12, 0.7], [-0.09, 0.4], [-0.005, 0.4], [-0.11, 0.1]].forEach(
      ([x, y], i) => (i ? bolt.lineTo(x, y) : bolt.moveTo(x, y)),
    )
    return [paint(flat(bolt, 0.05).translate(0, 0, -0.025), '#fff04d'), ...hilt('#8b5cf6', '#2b2140')]
  },
  // Candy cane
  () => [
    ...Array.from({ length: 7 }, (_, i) => put(tube(0.042, 0.042, 0.075, 9), 0, 0.1 + i * 0.075, 0, i % 2 ? '#ffffff' : '#ff3f5e')),
    paint(new THREE.TorusGeometry(0.085, 0.042, 7, 12, Math.PI).translate(0.085, 0.58, 0), '#ff3f5e'),
    ...hilt('#58bf5d', '#ffffff'),
  ],
  // A fish. Obviously.
  () => [
    put(ball(0.13, 0.75, 2, 0.45), 0, 0.4, 0, '#59b7e8'),
    put(ball(0.1, 0.7, 2, 0.5), 0.02, 0.38, 0, '#bfe9fa'),
    put(new THREE.ConeGeometry(0.13, 0.16, 4).scale(1, 1, 0.3), 0, 0.1, 0, '#2f8fc9'),
    put(ball(0.03), -0.055, 0.54, 0.04, '#ffffff'),
    put(ball(0.018), -0.06, 0.545, 0.06, INK),
  ],
]
export const swordCount = swords.length

const dome = (r: number, color: string) =>
  put(new THREE.SphereGeometry(r, 16, 9, 0, Math.PI * 2, 0, Math.PI * 0.52), 0, 0.77, 0, color)
const TOP = 0.92

/** Helmets in the order they are won. */
const helmetList: (() => THREE.BufferGeometry[])[] = [
  // Knight's helmet
  () => [
    dome(0.215, STEEL),
    put(new THREE.TorusGeometry(0.213, 0.022, 6, 18).rotateX(Math.PI / 2), 0, 0.77, 0, DARK_STEEL),
    put(box(0.04, 0.1, 0.03), 0, 0.75, 0.215, DARK_STEEL),
    put(box(0.05, 0.05, 0.36), 0, 0.975, 0, DARK_STEEL),
  ],
  // Horns
  () => [
    dome(0.215, '#a9814f'),
    put(new THREE.TorusGeometry(0.213, 0.026, 6, 18).rotateX(Math.PI / 2), 0, 0.77, 0, GOLD),
    ...[-1, 1].flatMap((s) => [
      put(tube(0.04, 0.062, 0.14, 8).rotateZ(-s * 1.2), s * 0.26, 0.86, 0, '#fff4df'),
      put(new THREE.ConeGeometry(0.042, 0.2, 8).rotateZ(-s * 0.25), s * 0.34, 0.98, 0, '#fff4df'),
    ]),
  ],
  // Great helm with a plume
  () => [
    put(tube(0.215, 0.225, 0.34, 16), 0, 0.77, 0, STEEL),
    dome(0.215, STEEL).translate(0, 0.16, 0),
    put(box(0.3, 0.04, 0.03), 0, 0.79, 0.215, INK),
    put(box(0.035, 0.26, 0.03), 0, 0.75, 0.222, GOLD),
    ...[0, 1, 2, 3].map((i) => put(ball(0.09 - i * 0.012), 0, 1.16 - i * 0.05, -0.02 - i * 0.1, '#ef476f')),
  ],
  // Samurai
  () => [
    dome(0.22, '#2d3350'),
    put(tube(0.22, 0.32, 0.13, 16), 0, 0.8, -0.03, '#c8324a'),
    ...[-1, 1].map((s) => put(new THREE.ConeGeometry(0.035, 0.32, 4).rotateZ(-s * 0.55), s * 0.1, 1.05, 0.15, GOLD)),
    put(ball(0.045), 0, 0.93, 0.19, GOLD),
  ],
  crown,
  // Dragon
  () => [
    dome(0.225, '#2f9e62'),
    put(ball(0.1, 1.3, 0.6, 1.3), 0, 0.88, 0.2, '#3dbb77'),
    ...[-1, 1].flatMap((s) => [
      put(ball(0.045), s * 0.09, 0.97, 0.15, '#ffe95c'),
      put(ball(0.02), s * 0.09, 0.98, 0.19, INK),
      put(new THREE.ConeGeometry(0.04, 0.2, 6).rotateX(-0.7), s * 0.12, 1.05, -0.05, '#fff4df'),
    ]),
    ...[0, 1, 2].map((i) => put(new THREE.ConeGeometry(0.05, 0.13, 4), 0, 1.02 - i * 0.07, -0.03 - i * 0.09, '#ff9f1c')),
  ],
  // Traffic cone
  () => [
    put(box(0.44, 0.04, 0.44), 0, TOP - 0.05, 0, '#ff7a1a'),
    put(new THREE.ConeGeometry(0.17, 0.46, 14), 0, TOP + 0.19, 0, '#ff7a1a'),
    put(tube(0.085, 0.118, 0.09, 14), 0, TOP + 0.19, 0, '#ffffff'),
  ],
  // Fried egg
  () => [
    put(ball(0.3, 1.1, 0.16, 0.95), 0, TOP, 0, '#ffffff'),
    put(ball(0.12, 1, 0.75, 1), 0.02, TOP + 0.06, 0.02, '#ffb31a'),
  ],
]
export const helmetCount = helmetList.length
export const helmetGeometry = (i: number) => merge(helmetList[i % helmetList.length]())

function crown() {
  const parts = [put(tube(0.21, 0.19, 0.13, 12), 0, TOP, 0, GOLD)]
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    const x = Math.sin(a) * 0.17
    const z = Math.cos(a) * 0.17
    parts.push(
      put(new THREE.ConeGeometry(0.055, 0.16, 5), x, TOP + 0.13, z, GOLD),
      put(ball(0.032), x, TOP + 0.22, z, '#ef476f'),
    )
  }
  return parts
}
export const crownGeometry = () => merge(crown())
