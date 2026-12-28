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

const at = (g: THREE.BufferGeometry, x: number, y: number, z: number) => g.translate(x, y, z)

/** A bean-shaped body with stubby feet and hands. White, so it can be tinted. */
export function bodyGeometry() {
  return merge([
    paint(at(new THREE.CapsuleGeometry(0.25, 0.26, 6, 14), 0, 0.46, 0), '#ffffff'),
    paint(at(new THREE.SphereGeometry(0.1, 8, 6).scale(1, 0.7, 1.3), -0.12, 0.07, 0.03), '#d9d9d9'),
    paint(at(new THREE.SphereGeometry(0.1, 8, 6).scale(1, 0.7, 1.3), 0.12, 0.07, 0.03), '#d9d9d9'),
    paint(at(new THREE.SphereGeometry(0.075, 8, 6), -0.28, 0.4, 0.04), '#f2f2f2'),
    paint(at(new THREE.SphereGeometry(0.075, 8, 6), 0.28, 0.4, 0.04), '#f2f2f2'),
  ])
}

export function faceGeometry(grumpy: boolean) {
  const parts: THREE.BufferGeometry[] = []
  for (const s of [-1, 1]) {
    parts.push(paint(at(new THREE.SphereGeometry(0.085, 10, 8), s * 0.095, 0.62, 0.2), '#ffffff'))
    parts.push(paint(at(new THREE.SphereGeometry(0.045, 8, 6), s * 0.088, 0.62, 0.262), '#2b2140'))
    if (grumpy) {
      const brow = new THREE.BoxGeometry(0.17, 0.045, 0.05).rotateZ(s * 0.45)
      parts.push(paint(at(brow, s * 0.1, 0.72, 0.25), '#2b2140'))
    }
  }
  const mouth = new THREE.TorusGeometry(0.07, 0.018, 5, 10, Math.PI)
  if (!grumpy) mouth.rotateZ(Math.PI)
  parts.push(paint(at(mouth, 0, grumpy ? 0.43 : 0.52, 0.255), '#2b2140'))
  return merge(parts)
}

const HEAD = 0.82

/** Hats in the order they are won. The first is no hat at all. */
export const hats: (() => THREE.BufferGeometry | null)[] = [
  () => null,
  // Party hat
  () =>
    merge([
      paint(at(new THREE.ConeGeometry(0.17, 0.38, 14), 0, HEAD + 0.15, 0), '#2a9df4'),
      paint(at(new THREE.TorusGeometry(0.12, 0.022, 6, 14).rotateX(Math.PI / 2), 0, HEAD + 0.1, 0), '#ffe14d'),
      paint(at(new THREE.SphereGeometry(0.065, 8, 6), 0, HEAD + 0.36, 0), '#ffe14d'),
    ]),
  // Crown
  () => {
    const parts = [paint(at(new THREE.CylinderGeometry(0.2, 0.18, 0.13, 12), 0, HEAD + 0.02, 0), '#ffc928')]
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2
      parts.push(
        paint(at(new THREE.ConeGeometry(0.055, 0.16, 5), Math.sin(a) * 0.16, HEAD + 0.15, Math.cos(a) * 0.16), '#ffc928'),
        paint(at(new THREE.SphereGeometry(0.032, 6, 5), Math.sin(a) * 0.16, HEAD + 0.24, Math.cos(a) * 0.16), '#ff4f79'),
      )
    }
    return merge(parts)
  },
  // Top hat
  () =>
    merge([
      paint(at(new THREE.CylinderGeometry(0.29, 0.29, 0.035, 18), 0, HEAD - 0.03, 0), '#2b2140'),
      paint(at(new THREE.CylinderGeometry(0.2, 0.17, 0.3, 16), 0, HEAD + 0.13, 0), '#2b2140'),
      paint(at(new THREE.CylinderGeometry(0.18, 0.178, 0.06, 16), 0, HEAD + 0.03, 0), '#36c9c6'),
    ]),
  // Traffic cone
  () =>
    merge([
      paint(at(new THREE.BoxGeometry(0.42, 0.04, 0.42), 0, HEAD - 0.03, 0), '#ff7a1a'),
      paint(at(new THREE.ConeGeometry(0.17, 0.46, 14), 0, HEAD + 0.2, 0), '#ff7a1a'),
      paint(at(new THREE.CylinderGeometry(0.085, 0.118, 0.09, 14), 0, HEAD + 0.2, 0), '#ffffff'),
    ]),
  // Flowerpot
  () => {
    const parts = [
      paint(at(new THREE.CylinderGeometry(0.19, 0.14, 0.18, 12), 0, HEAD + 0.05, 0), '#c9623a'),
      paint(at(new THREE.CylinderGeometry(0.018, 0.018, 0.26, 5), 0, HEAD + 0.25, 0), '#3f9b4f'),
      paint(at(new THREE.SphereGeometry(0.06, 8, 6), 0, HEAD + 0.4, 0), '#ffe14d'),
    ]
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2
      parts.push(paint(at(new THREE.SphereGeometry(0.055, 7, 5), Math.sin(a) * 0.09, HEAD + 0.4 + Math.cos(a) * 0.09, 0), '#ffffff'))
    }
    return merge(parts)
  },
  // Wizard hat
  () =>
    merge([
      paint(at(new THREE.CylinderGeometry(0.33, 0.33, 0.03, 18), 0, HEAD - 0.03, 0), '#3f5bd9'),
      paint(at(new THREE.ConeGeometry(0.2, 0.62, 16), 0, HEAD + 0.28, 0), '#3f5bd9'),
      paint(at(new THREE.CylinderGeometry(0.182, 0.2, 0.06, 16), 0, HEAD + 0.02, 0), '#ffe14d'),
    ]),
  // Fried egg
  () =>
    merge([
      paint(at(new THREE.SphereGeometry(0.3, 16, 8).scale(1.1, 0.16, 0.95), 0, HEAD, 0), '#ffffff'),
      paint(at(new THREE.SphereGeometry(0.12, 12, 8).scale(1, 0.75, 1), 0.02, HEAD + 0.06, 0.02), '#ffb31a'),
    ]),
]

/** The number of wins needed for each hat. */
export const hatWins = [0, 1, 2, 4, 6, 9, 12, 16]
