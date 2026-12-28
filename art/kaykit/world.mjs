/**
 * Builds the bridge, castle and islands out of KayKit's Dungeon and Medieval
 * Hexagon packs (CC0, by Kay Lousberg), at the sizes the game expects.
 *
 *   node art/kaykit/world.mjs <folder holding the KayKit repositories>
 */
import { globSync } from 'node:fs'
import { Document, NodeIO } from '@gltf-transform/core'
import { weld } from '@gltf-transform/functions'
import sharp from 'sharp'
import * as THREE from 'three'
import { shelter } from './shade.mjs'

const source = process.argv[2]
const out = new URL('../../public/art/kaykit/', import.meta.url).pathname
const io = new NodeIO()
const files = new Map(
  globSync(`${source}/{kaykit-dungeon-remastered-1.0,kaykit-medieval-hexagon-pack-1.0}/addons/**/*.{gltf,glb}`)
    .map((f) => [f.split('/').pop().replace(/(\.gltf)?\.(gltf|glb)$/, ''), f]),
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
function land(sides, radius, height, { grass = [8, 2], earth = [13, 0], lip = 0.32, turn = 0, wobble = 0, seed = 1 } = {}) {
  const g = { position: [], normal: [], uv: [], index: [] }
  let r = seed
  const random = () => ((r = (r * 16807) % 2147483647) / 2147483647)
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
    for (const [p, t] of [[a, t0], [b, t0], [c, t1], [d, t1]]) {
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
function flame(size, cell) {
  const g = { position: [], normal: [], uv: [], index: [] }
  const profile = [[0, 0], [0.5, 0.12], [0.72, 0.45], [0.5, 0.95], [0.22, 1.45], [0, 1.9]]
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
 * numbers. A look has a tint, and how much it glows.
 */
async function build(name, items, { reach = 1, ground = null, strength = 0.75, solid = null } = {}) {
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
    all.uv.push(...g.uv)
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
  const p = doc.createPrimitive()
    .setMaterial(material)
    .setIndices(acc('SCALAR', new Uint32Array(all.index)))
    .setAttribute('POSITION', acc('VEC3', new Float32Array(all.position)))
    .setAttribute('NORMAL', acc('VEC3', new Float32Array(all.normal)))
    .setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(all.uv)))
    .setAttribute('COLOR_0', acc('VEC4', new Uint8Array(color.map((c) => Math.round(c * 255)))).setNormalized(true))
  scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(p)))
  console.log(`  ${name}: ${all.index.length / 3} triangles`)
}

// ---- The bridge, in pieces four units long ----

await build('deck', [
  // Slabs in slightly different stone, over a dark bed that shows between them.
  ['floor_tile_large', 0, -0.13, -2, [1.93, 1, 1.004], 0, { tint: [0.42, 0.36, 0.36] }],
  ...[
    [1, 0.96, 0.9], [0.9, 0.84, 0.8], [1, 1, 0.98], [0.94, 0.86, 0.76],
    [0.93, 0.88, 0.84], [1, 0.98, 0.93], [0.95, 0.85, 0.74], [1, 0.95, 0.88],
  ].map((tint, i) => [
    [2, 5].includes(i) ? 'floor_tile_small_broken_A' : 'floor_tile_small',
    ((i % 4) - 1.5) * 1.92, 0, i < 4 ? -1 : -3, [0.935, 1, 0.965], [0, 90, 180, 270][(i * 3) % 4], { tint },
  ]),
  ['floor_foundation_front_and_back', -2.9, -1.35, -1, [0.95, 0.62, 0.95], 90],
  ['floor_foundation_front_and_back', -2.9, -1.35, -3, [0.95, 0.62, 0.95], 90],
  ['floor_foundation_front_and_back', 2.9, -1.35, -1, [0.95, 0.62, 0.95], 90],
  ['floor_foundation_front_and_back', 2.9, -1.35, -3, [0.95, 0.62, 0.95], 90],
], { reach: 0.7, strength: 0.9 })
await build('rail', [['barrier_column', 0, 0, -2, [1, 0.72, 0.9], 90]], { reach: 0.8, ground: 0 })
await build('pier', [
  ['pillar', -2.7, -4.6, 0, [1.25, 0.9, 1.25]],
  ['pillar', 2.7, -4.6, 0, [1.25, 0.9, 1.25]],
  ['wall_half', -1, -4.4, 0, [1, 0.8, 0.8]],
], { reach: 1 })
await build('lamp', [['pillar', 0, -0.05, 0, [0.42, 0.42, 0.42]], ['torch', 0, 1.75, 0, 1.05], [flame(0.36, [7, 2]), 0, 2.2, 0, 1, 0, { glow: 0.55 }], [flame(0.2, [5, 2]), 0.02, 2.2, 0.12, 1, 0, { glow: 0.8 }]], { reach: 0.6, ground: 0 })
await build('divider', [['fence_wood_straight', 0.72, 0, -0.5, [0.75, 1.35, 0.87]], ['fence_wood_straight', -0.72, 0, -0.5, [0.75, 1.35, 0.87], 180]], { reach: 0.4, ground: 0 })
await build('post', [
  ['pillar', 0, 0, 0, [0.3, 0.8, 0.3]],
  ['column', 0, 0, 0, [0.62, 0.36, 0.62]],
], { reach: 0.5, ground: 0 })

// ---- The castle. Its wall of blocks is built by the game, in the gap between the towers ----

await build('castle', [
  ['building_tower_A_red', -4.35, 0, -0.4, 2.75],
  ['building_tower_A_red', 4.35, 0, -0.4, 2.75],
  ['wall_straight', -7.4, 0, -1, [1.75, 1.9, 1.75]],
  ['wall_straight', 7.4, 0, -1, [1.75, 1.9, 1.75]],
  ['building_tower_B_red', -9.6, 0, -1.6, 2.1],
  ['building_tower_B_red', 9.6, 0, -1.6, 2.1],
], { reach: 2.2, ground: 0 })
await build('keep', [['building_castle_red', 0, 0, -6.4, 3.2]], { reach: 2.2, ground: 0 })
await build('blockA', [['box_large', 0, -0.365, 0, [0.7, 0.487, 0.63]]], { reach: 0.4 })

const grass = land(14, 13.2, 3.6, { wobble: 0.1, seed: 5 })
await build('island', [
  [grass],
  // A worn path up to the door, and darker patches so the lawn isn't one flat green.
  [land(11, 5.2, 0.06, { wobble: 0.22, seed: 21, lip: 0.02, grass: [5, 0] }), 0, 0.035, 3.6, [0.82, 1, 1.5], 0, { tint: [0.96, 0.88, 0.76] }],
  [land(9, 2.6, 0.05, { wobble: 0.3, seed: 31, lip: 0.02 }), -6.6, 0.03, 1.4, [1, 1, 1.3], 0, { tint: [0.8, 0.92, 0.8] }],
  [land(9, 2.4, 0.05, { wobble: 0.3, seed: 37, lip: 0.02 }), 6.9, 0.03, 2.6, [1, 1, 1.4], 0, { tint: [0.8, 0.92, 0.8] }],
  [land(9, 5, 3.4, { wobble: 0.15, seed: 8 }), -11, -0.6, -3],
  [land(9, 5.4, 3.4, { wobble: 0.15, seed: 3 }), 11.4, -0.7, -5],
  [land(8, 4, 3, { wobble: 0.2, seed: 9 }), 9, -1.1, 5.5],
  [land(8, 3.6, 3, { wobble: 0.2, seed: 12 }), -9.4, -1.2, 6],
  ['trees_A_large', -10.8, -0.6, -4, 2.6], ['trees_B_medium', 11.8, -0.7, -5.6, 2.6],
  ['tree_single_B', 9.4, -1.1, 6.4, 2.3], ['tree_single_A', -9.6, -1.2, 6.6, 2.2],
  ['rock_single_E', 7.6, 0, 5.2, 3], ['rock_single_C', -7.2, 0, 6.4, 3.4], ['rock_single_A', -5.6, 0, 8.2, 3.2],
  ['trees_B_small', 8.6, 0, 1.6, 1.9], ['trees_A_small', -8.8, 0, 2, 1.9, 60],
  ['tent', -7, 0, 3.6, 3], ['weaponrack', -5.6, 0, 3, 4, 20], ['barrel', 5.7, 0, 3.1, 4.4], ['crate_A_big', 6.6, 0, 3.4, 4.2, 20], ['target', 7.2, 0, 4.4, 4.2, -160],
], { reach: 2, strength: 0.6 })

// ---- Islands along the way ----

const isle = (seed, r = 3.4) => land(8, r, 3, { wobble: 0.25, seed })
await build('isle0', [[isle(3), 0, 1.6], ['mountain_A_grass_trees', 0.2, 1.1, -0.2, 2.5]], { reach: 1.6, strength: 0.6 })
await build('isle1', [[isle(4), 0, 1.4], ['building_windmill_blue', -0.4, 1.4, 0, 2.5, -20], ['tree_single_B', 1.9, 1.4, -0.8, 1.7], ['rock_single_E', 1.6, 1.4, 1.2, 2.2]], { reach: 1.6, strength: 0.6 })
await build('isle2', [[isle(6, 3.8), 0, 1.3], ['building_home_A_blue', -1.2, 1.3, 0.4, 2, 25], ['building_home_B_yellow', 1.3, 1.3, -0.5, 1.9, -25], ['tree_single_A', -0.4, 1.3, -1.8, 1.8], ['tree_single_B', 2.6, 1.3, 1, 1.3]], { reach: 1.6, strength: 0.6 })
await build('isle3', [[isle(7, 3.1), 0, 1.2], ['hills_B_trees', 0, 1.2, 0, 2.4]], { reach: 1.6, strength: 0.6 })
await build('isle4', [[isle(11, 2.6), 0, 1.5], ['building_tower_base_yellow', 0, 1.5, 0, 2.3], ['rock_single_C', 1.5, 1.5, 0.8, 2.4]], { reach: 1.6, strength: 0.6 })
await build('isle5', [['mountain_C_grass_trees', 0, -0.4, 0, 4]], { reach: 2, strength: 0.6 })
await build('peak', [['mountain_B', 0, 0, 0, [11, 8, 11]], ['mountain_A', 12, 0, 3, [9, 5.5, 9], 60], ['mountain_C', -11, 0, 2, [10, 4.6, 10], 20]], { reach: 6, strength: 0.4 })
await build('cloud0', [['cloud_big', 0, 0, 0, 1.1]], { reach: 0.1, strength: 0 })
await build('cloud1', [['cloud_small', 0, 0, 0, 1.1]], { reach: 0.1, strength: 0 })
await build('rocks', [['rock_single_E', 0, 0, 0, 4], ['rock_single_C', 1.4, 0, 0.5, 3.2], ['rock_single_B', -1.3, 0, 0.6, 3]], { reach: 0.8, strength: 0.6 })

await doc.transform(weld())
await io.write(`${out}world.glb`, doc)

// ---- Both colour sheets side by side, with a few colours changed ----

/** [column, row, light, dark]. Columns from 8 on belong to the medieval sheet. */
const repaint = [
  // Warm, sunny stone for the bridge.
  [1, 0, '#f3e6cd', '#b39a7d'],
  [0, 0, '#c9a98a', '#8a6a5c'],
  [5, 0, '#ecd9b4', '#c2a47c'],
  // Lilac stone for the castle, so that it stands apart from the bridge.
  [10, 0, '#cfc9e6', '#7d76a3'],
  [11, 0, '#8d86b5', '#5a5383'],
  [10, 2, '#cfc9e6', '#7d76a3'],
  // Fresher grass and trees.
  [8, 2, '#b4e453', '#4aa53c'],
  [9, 2, '#3fc46a', '#11785a'],
]
const size = 128
const images = await Promise.all(
  ['dungeon_texture', 'hexagons_medieval'].map((n) =>
    sharp(globSync(`${source}/*/addons/**/${n}.png`)[0]).removeAlpha().resize(size * 8, size * 4, { kernel: 'nearest', fit: 'fill' }).raw().toBuffer(),
  ),
)
const sheet = Buffer.alloc(size * 16 * size * 4 * 3)
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
for (let y = 0; y < size * 4; y++) {
  for (let x = 0; x < size * 16; x++) {
    const image = images[x < size * 8 ? 0 : 1]
    const at = (px) => (y * size * 8 + (px % (size * 8))) * 3
    const o = (y * size * 16 + x) * 3
    const cell = repaint.find(([c, r]) => c === Math.floor(x / size) && r === Math.floor(y / size))
    for (let k = 0; k < 3; k++) {
      let value = image[at(x) + k]
      if (cell) {
        // Keep any lighter strip painted down the side of the cell.
        const middle = image[at(Math.floor(x / size) * size + 40) + k] || 1
        const t = (y % size) / size
        value = (rgb(cell[2])[k] * (1 - t) + rgb(cell[3])[k] * t) * (value / middle)
      }
      sheet[o + k] = Math.min(255, Math.round(value))
    }
  }
}
await sharp(sheet, { raw: { width: size * 16, height: size * 4, channels: 3 } }).webp({ quality: 95 }).toFile(`${out}world.webp`)
