/** Puts together scenery out of KayKit's Dungeon and Medieval Hexagon packs. */
import { globSync } from 'node:fs'
import { Document, NodeIO } from '@gltf-transform/core'
import { weld } from '@gltf-transform/functions'
import * as THREE from 'three'
import { shelter } from './shade.mjs'

export const source = process.argv[2]
export const out = new URL('../../public/art/scenery/', import.meta.url).pathname
const io = new NodeIO()
const files = new Map(
  globSync(`${source}/{kaykit-dungeon-remastered-1.0,kaykit-medieval-hexagon-pack-1.0}/addons/**/*.{gltf,glb}`).map(
    (f) => [
      f
        .split('/')
        .pop()
        .replace(/(\.gltf)?\.(gltf|glb)$/, ''),
      f,
    ],
  ),
)

const loaded = new Map()
/** A model as plain triangles. Cells of the medieval sheet sit to the right of the dungeon sheet's. */
async function model(name) {
  if (loaded.has(name)) return loaded.get(name)
  const file = files.get(name)
  if (!file) throw new Error(`No model called ${name}`)
  const doc = await io.read(file)
  const medieval = file.includes('medieval')
  const g = { position: [], normal: [], uv: [], index: [] }
  for (const node of doc.getRoot().listNodes()) {
    if (!node.getMesh()) continue
    const m = new THREE.Matrix4().fromArray(node.getWorldMatrix())
    const turn = new THREE.Matrix3().getNormalMatrix(m)
    for (const p of node.getMesh().listPrimitives()) {
      const base = g.position.length / 3
      const v = new THREE.Vector3()
      const read = (key, i) => p.getAttribute(key).getElement(i, [])
      for (let i = 0; i < p.getAttribute('POSITION').getCount(); i++) {
        g.position.push(...v.fromArray(read('POSITION', i)).applyMatrix4(m))
        g.normal.push(...v.fromArray(read('NORMAL', i)).applyMatrix3(turn).normalize())
        const [s, t] = read('TEXCOORD_0', i)
        g.uv.push((s + (medieval ? 1 : 0)) / 2, t)
      }
      for (const i of p.getIndices().getArray()) g.index.push(base + i)
    }
  }
  loaded.set(name, g)
  return g
}

/** A chunky tile of land with a grassy lip, coloured from the medieval sheet. */
export function land(
  sides,
  radius,
  height,
  { grass = [8, 2], earth = [13, 0], lip = 0.32, turn = 0, wobble = 0, seed = 1 } = {},
) {
  const g = { position: [], normal: [], uv: [], index: [] }
  let r = seed
  const random = () => (r = (r * 16807) % 2147483647) / 2147483647
  const spokes = Array.from({ length: sides }, () => 1 + (random() - 0.5) * wobble)
  const ring = (k, y) =>
    Array.from({ length: sides }, (_, i) => {
      const a = ((i + 0.5) / sides) * Math.PI * 2 + turn
      return new THREE.Vector3(Math.cos(a) * radius * k * spokes[i], y, Math.sin(a) * radius * k * spokes[i])
    })
  const uv = ([cx, cy], t) => [(cx + 0.35) / 16, (cy + 0.06 + t * 0.88) / 4]
  const quad = (a, b, c, d, cell, t0, t1) => {
    const n = new THREE.Vector3().crossVectors(b.clone().sub(a), d.clone().sub(a)).normalize()
    const base = g.position.length / 3
    for (const [p, t] of [
      [a, t0],
      [b, t0],
      [c, t1],
      [d, t1],
    ]) {
      g.position.push(...p)
      g.normal.push(...n)
      g.uv.push(...uv(cell, t))
    }
    g.index.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
  const strips = [
    [ring(0.96, 0), ring(1, -lip * 0.3), grass, 0.05, 0.2],
    [ring(1, -lip * 0.3), ring(0.99, -lip), grass, 0.2, 0.75],
    [ring(0.99, -lip), ring(0.93, -lip * 1.05), grass, 0.8, 0.95],
    [ring(0.93, -lip * 1.05), ring(0.97, -height * 0.55), earth, 0.1, 0.55],
    [ring(0.97, -height * 0.55), ring(1.06, -height), earth, 0.55, 0.95],
  ]
  for (const [a, b, cell, t0, t1] of strips) {
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides
      quad(a[i], a[j], b[j], b[i], cell, t0, t1)
    }
  }
  const base = g.position.length / 3
  // Rings of points across the top, so that shading has somewhere to land.
  const steps = [0, 0.33, 0.66, 0.96]
  steps.forEach((k) => {
    for (const p of ring(k, 0)) {
      g.position.push(...p)
      g.normal.push(0, 1, 0)
      g.uv.push(...uv(grass, 0.05))
    }
  })
  for (let s = 0; s < 3; s++) {
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides
      const [a, b, c, d] = [s * sides + i, s * sides + j, (s + 1) * sides + j, (s + 1) * sides + i].map((k) => base + k)
      g.index.push(a, b, c, a, c, d)
    }
  }
  return g
}

const doc = new Document()
const buffer = doc.createBuffer()
const scene = doc.createScene()
const material = doc.createMaterial('paint')

/** A teardrop of fire, leaning a little. */
export function flame(size, cell) {
  const g = { position: [], normal: [], uv: [], index: [] }
  const profile = [
    [0, 0],
    [0.5, 0.12],
    [0.72, 0.45],
    [0.5, 0.95],
    [0.22, 1.45],
    [0, 1.9],
  ]
  const sides = 7
  profile.forEach(([r, y], row) => {
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * Math.PI * 2
      const lean = 0.12 * y * y * 0.5
      g.position.push(Math.cos(a) * r * size * 0.6 + lean * size, y * size, Math.sin(a) * r * size * 0.6)
      g.normal.push(...new THREE.Vector3(Math.cos(a), 0.35, Math.sin(a)).normalize())
      g.uv.push((cell[0] + 0.35) / 16, (cell[1] + 0.06 + 0.88 * (y / 1.9)) / 4)
      if (row && i < sides) {
        const [b, c] = [(row - 1) * (sides + 1) + i, row * (sides + 1) + i]
        g.index.push(b, c, b + 1, b + 1, c, c + 1)
      }
    }
  })
  return g
}

/**
 * Each item is [model, x, y, z, scale, turn, look] where the scale can be three
 * numbers. A look has a tint, how much it glows, and `swap`, which repaints one
 * cell of the colour sheet as another, such as { '9,2': [3, 1] } for purple leaves.
 */
export async function build(name, items, { reach = 1, ground = null, strength = 0.75, solid = null } = {}) {
  const all = { position: [], normal: [], uv: [], index: [] }
  const looks = []
  for (const [what, x = 0, y = 0, z = 0, s = 1, turn = 0, look = {}] of items) {
    const g = typeof what === 'string' ? await model(what) : what
    const size = Array.isArray(s) ? s : [s, s, s]
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, (turn * Math.PI) / 180, 0)),
      new THREE.Vector3(...size),
    )
    const n = new THREE.Matrix3().getNormalMatrix(m)
    const base = all.position.length / 3
    const v = new THREE.Vector3()
    for (let i = 0; i < g.position.length; i += 3) {
      all.position.push(...v.fromArray(g.position, i).applyMatrix4(m))
      all.normal.push(...v.fromArray(g.normal, i).applyMatrix3(n).normalize())
      looks.push(look)
    }
    for (let i = 0; i < g.uv.length; i += 2) {
      const [across, down] = [g.uv[i] * 16, g.uv[i + 1] * 4]
      const [column, row] = [Math.floor(across), Math.floor(down)]
      const [c, r] = look.swap?.[`${column},${row}`] ?? [column, row]
      all.uv.push((c + across - column) / 16, (r + down - row) / 4)
    }
    for (const i of g.index) all.index.push(base + i)
  }
  if (solid) solid(all)
  const open = shelter(all.position, all.normal, all.index, { reach, ground })
  // Shade towards a cool blue rather than black, which would look dirty.
  const color = open.flatMap((o, i) => {
    const { tint = [1, 1, 1], glow = 0 } = looks[i]
    const k = glow ? 1 : 1 - (1 - o) * strength
    return [k * (0.86 + 0.14 * k) * tint[0], k * (0.9 + 0.1 * k) * tint[1], Math.min(1, k * 1.04) * tint[2], 1 - glow]
  })
  const acc = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer)
  const p = doc
    .createPrimitive()
    .setMaterial(material)
    .setIndices(acc('SCALAR', new Uint32Array(all.index)))
    .setAttribute('POSITION', acc('VEC3', new Float32Array(all.position)))
    .setAttribute('NORMAL', acc('VEC3', new Float32Array(all.normal)))
    .setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(all.uv)))
    .setAttribute('COLOR_0', acc('VEC4', new Uint8Array(color.map((c) => Math.round(c * 255)))).setNormalized(true))
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(p)))
  console.log(`  ${name}: ${all.index.length / 3} triangles`)
}

export async function write(name) {
  await doc.transform(weld())
  await io.write(`${out}${name}.glb`, doc)
}
