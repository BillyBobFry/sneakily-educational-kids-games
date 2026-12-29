/**
 * Builds skeleton land, a spooky forest with a path through it, out of KayKit's
 * Dungeon and Medieval Hexagon packs (CC0, by Kay Lousberg). It shares the
 * colour sheet that bridge.mjs makes.
 *
 *   node art/kaykit/forest.mjs <folder holding the KayKit repositories>
 */
import * as THREE from 'three'
import { build, flame, land, write } from './build.mjs'

/** Cells of the colour sheet. */
const GRASS = [8, 2]
const PATH = [1, 1]
const EARTH = [10, 1]

const DUSK = [0.2, 0.42, 0.85]
const COLD = [0.55, 0.52, 0.95]

/** A stretch of land, eight units long, that joins on to another like it. */
function ground(pathOnly = false, length = 8, half = 9) {
  const g = { position: [], normal: [], uv: [], index: [] }
  const rows = 8
  const wave = (z, seed) => {
    const a = (z / length) * Math.PI * 2
    return Math.sin(a + seed) * 0.5 + Math.sin(a * 2 + seed * 3) * 0.3
  }
  const xs = [-half, -6.4, -4.4, -2.9, -1.75, -0.6, 0.6, 1.75, 2.9, 4.4, 6.4, half]
  const point = (c, r) => {
    const z = (r / rows) * length
    const edge = Math.abs(xs[c]) === half
    const side = Math.sign(xs[c])
    const x = xs[c] + wave(z, c * 1.7) * (edge ? 0.7 : 0.32)
    // The path is worn down, and the grass beside it rolls a little.
    const inPath = Math.abs(xs[c]) < 2
    const y = inPath ? 0 : 0.1 + wave(z, c * 2.3 + side) * 0.09 - (edge ? 0.25 : 0)
    return new THREE.Vector3(x, y, z)
  }
  const face = (points, [column, row], from, to) => {
    const [a, b, c] = points
    const n = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize()
    const base = g.position.length / 3
    points.forEach((p, i) => {
      g.position.push(...p)
      g.normal.push(...n)
      g.uv.push((column + 0.35) / 16, (row + 0.06 + 0.88 * (i < points.length / 2 ? from : to)) / 4)
    })
    for (let i = 2; i < points.length; i++) g.index.push(base, base + i - 1, base + i)
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < xs.length - 1; c++) {
      const path = c >= 4 && c <= 6
      if (path !== pathOnly) continue
      // Neighbouring tiles differ a little, which looks hand made.
      const shade = ((r * 7 + c * 13) % 5) * 0.035 + (path ? 0.05 : 0.08)
      face([point(c, r), point(c, r + 1), point(c + 1, r + 1), point(c + 1, r)], path ? PATH : GRASS, shade, shade)
    }
    for (const c of pathOnly ? [] : [0, xs.length - 1]) {
      const [a, b] = c ? [point(c, r + 1), point(c, r)] : [point(c, r), point(c, r + 1)]
      cliff(a, b, c ? 1 : -1, 0)
    }
  }
  function cliff(a, b, sx, sz) {
    const down = (p, y, out) => new THREE.Vector3(p.x + sx * out, y, p.z + sz * out)
    face([b, a, down(a, -0.4, 0.06), down(b, -0.4, 0.06)], GRASS, 0.25, 0.75)
    face([down(b, -0.4, -0.1), down(a, -0.4, -0.1), down(a, -3.8, 0.5), down(b, -3.8, 0.5)], EARTH, 0.15, 0.95)
  }
  if (pathOnly) return g
  for (let c = 0; c < xs.length - 1; c++) {
    cliff(point(c + 1, 0), point(c, 0), 0, -1)
    cliff(point(c, rows), point(c + 1, rows), 0, 1)
  }
  return g
}

const purple = { '9,2': [3, 1] }
const pink = { '9,2': [4, 1] }
const teal = { '9,2': [5, 1] }

await build(
  'ground',
  [
    [ground(), 0, 0, 0, 1, 0, { tint: DUSK }],
    // The path keeps its warm colour, so it's plain which way to go.
    [ground(true), 0, 0, 0, 1, 0, { tint: [0.5, 0.42, 0.72] }],
  ],
  { reach: 1.2, strength: 0.7 },
)

// ---- Beside the path ----

await build('tree0', [['tree_single_A', 0, 0, 0, 3.4, 0, { swap: purple }]], { reach: 1, ground: 0, strength: 0.6 })
await build('tree1', [['tree_single_B', 0, 0, 0, 3.6, 0, { swap: pink, tint: [0.95, 0.8, 1] }]], {
  reach: 1,
  ground: 0,
  strength: 0.6,
})
await build('tree2', [['trees_B_medium', 0, 0, 0, 3, 0, { swap: teal, tint: [0.75, 0.85, 1] }]], {
  reach: 1,
  ground: 0,
  strength: 0.6,
})
await build(
  'boulders',
  [
    ['rock_single_E', 0, 0, 0, 4],
    ['rock_single_C', 0.9, 0, 0.4, 3.2],
  ],
  { reach: 0.8, ground: 0, strength: 0.6 },
)
await build('fence', [['fence_wood_straight', 0, 0, 0, [1.5, 1.6, 1.5]]], { reach: 0.4, ground: 0 })
await build(
  'lantern',
  [
    ['pillar', 0, -0.05, 0, [0.34, 0.34, 0.34], 0, { tint: COLD }],
    ['torch', 0, 1.4, 0, 0.9],
    // Ghostly blue fire.
    [flame(0.32, [6, 2]), 0, 1.8, 0, 1, 0, { glow: 0.6 }],
    [flame(0.17, [8, 1]), 0.02, 1.8, 0.11, 1, 0, { glow: 0.9 }],
  ],
  { reach: 0.6, ground: 0 },
)

// ---- In the way ----

const block = { tint: COLD }
await build(
  'wall',
  [
    ...[-7.4, -3.7, 0, 3.7, 7.4].map((x) => ['wall', x, -0.1, 0, [0.93, 0.62, 0.9], 0, block]),
    ...[-9.2, -5.55, -1.85, 1.85, 5.55, 9.2].map((x) => ['pillar', x, -0.1, 0, [0.75, 0.68, 0.95], 0, block]),
  ],
  { reach: 1.2, ground: 0 },
)

// ---- The skeleton king's castle, and the far distance ----

const royal = { swap: { '15,2': [3, 1], '9,3': [3, 1] } }
await build(
  'lair',
  [
    ['building_castle_red', 0, 0, -9, 4.4, 0, royal],
    ['building_tower_A_red', -6.6, 0, -2.4, 3, 0, royal],
    ['building_tower_A_red', 6.6, 0, -2.4, 3, 0, royal],
    [land(12, 13, 3.8, { wobble: 0.12, seed: 5 }), 0, -0.12, -6, 1, 0, { tint: DUSK }],
    [flame(0.7, [6, 2]), -3.4, 1.15, -1.6, 1, 0, { glow: 0.6 }],
    [flame(0.7, [6, 2]), 3.4, 1.15, -1.6, 1, 0, { glow: 0.6 }],
    ['pillar', -3.4, -0.1, -1.6, [0.5, 0.32, 0.5], 0, { tint: COLD }],
    ['pillar', 3.4, -0.1, -1.6, [0.5, 0.32, 0.5], 0, { tint: COLD }],
  ],
  { reach: 2.2, strength: 0.7 },
)
await build(
  'crags',
  [
    ['mountain_B', 0, 0, 0, [9, 9, 9]],
    ['mountain_A', 11, 0, 3, [8, 5, 8], 60],
    ['mountain_C', -10, 0, 2, [9, 4.6, 9], 20],
  ],
  { reach: 6, strength: 0.4 },
)
await build('cloud0', [['cloud_big', 0, 0, 0, 1.1]], { reach: 0.1, strength: 0 })
await build('cloud1', [['cloud_small', 0, 0, 0, 1.1]], { reach: 0.1, strength: 0 })

await write('forest')
