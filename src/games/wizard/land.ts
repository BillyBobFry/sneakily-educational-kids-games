import * as THREE from 'three'
import type { Random } from '../../random'
import type { Art } from '../../world/art'
import type { Outdoors } from '../../world/outdoors'
import type { Spot } from '../../world/props'

/** The length of one piece of ground, and where the first one ends behind the start. */
const TILE = 8
const START = 16
/** The river, measured from whoever is waiting beside it. */
export const RIVER = { near: -1.3, far: -5.3, level: -0.62 }
export const WALL = -1.7

export interface Obstacle {
  kind: 'river' | 'wall'
  z: number
}

/** Skeleton land: a path through the trees, with rivers and walls across it, up to the king's castle. */
export class Land {
  private level = new THREE.Group()

  constructor(
    private outdoors: Outdoors,
    private art: Art,
  ) {
    outdoors.group.add(this.level)
  }

  /** `stops` are kept clear, so that nothing hides what's happening there. */
  build(stops: number[], obstacles: Obstacle[], kingZ: number, r: Random) {
    const { props } = this.art
    for (const child of this.level.children.slice()) {
      this.level.remove(child)
      if (child instanceof THREE.InstancedMesh) child.dispose()
    }
    this.outdoors.setSky('dusk')

    // Ground, with a gap for each river.
    const rivers = obstacles.filter((o) => o.kind === 'river').map((o) => o.z)
    const end = kingZ - 5
    const ground: Spot[] = []
    const lay = (from: number, to: number) => {
      const pieces = Math.max(1, Math.round((from - to) / TILE))
      const length = (from - to) / pieces
      for (let i = 1; i <= pieces; i++) ground.push({ x: 0, z: from - i * length, scale: [1, 1, length / TILE] })
    }
    let from = START
    for (const z of rivers.toSorted((a, b) => b - a)) {
      lay(from, z + RIVER.near)
      from = z + RIVER.far
    }
    lay(from, end)
    for (const z of rivers) {
      const water = this.outdoors.water(16.6, RIVER.near - RIVER.far + 0.6)
      water.position.set(0, RIVER.level, z + (RIVER.near + RIVER.far) / 2)
      this.level.add(water)
    }
    this.level.add(...props.strung('ground', ground))
    for (const o of obstacles) {
      if (o.kind === 'wall') this.level.add(props.many('wall', [{ x: 0, z: o.z + WALL }]))
    }

    // Trees get thicker further from the path.
    const spots = new Map<string, Spot[]>()
    const add = (name: string, spot: Spot) => spots.set(name, [...(spots.get(name) ?? []), spot])
    const blocked = (z: number, room: number) =>
      rivers.some((river) => z < river + RIVER.near + room && z > river + RIVER.far - room) ||
      obstacles.some((o) => o.kind === 'wall' && Math.abs(o.z + WALL - z) < room + 0.4)
    for (let z = START - 2; z > end + 1; z -= 1.9) {
      for (const side of [-1, 1]) {
        const near = stops.some((stop) => Math.abs(stop - z) < 3.2)
        const x = side * ((near ? 5.2 : 3.6) + r() * (near ? 3.2 : 4.8))
        const spot = { x, y: -0.05, z: z + r(), turn: r() * 6.3 }
        const kind = r()
        if (blocked(spot.z, 1)) continue
        if (kind < 0.62) {
          const tree = Math.abs(x) > 6 && r() < 0.4 ? 'tree2' : r() < 0.55 ? 'tree0' : 'tree1'
          add(tree, { ...spot, scale: 0.8 + r() * 0.5 })
        } else if (kind < 0.75) add('boulders', { ...spot, scale: 0.6 + r() * 0.5 })
        else if (kind < 0.88) add('grave', { ...spot, turn: (r() - 0.5) * 0.7, scale: 0.9 + r() * 0.3 })
        else if (kind < 0.94) add('skull', { ...spot, turn: (r() - 0.5) * 1.6 - side * 0.5, scale: 0.8 + r() * 1.4 })
      }
    }
    // Lanterns light the way, and one or two giants never made it home.
    for (let z = 6, side = 1; z > end + 3; z -= 7, side = -side) {
      if (!blocked(z, 0.6)) add('lantern', { x: side * 2.55, z })
    }
    stops.forEach((stop, i) => {
      const z = stop + 8
      if (i % 3 === 1 && !blocked(z, 1.8)) add('ribs', { x: (i % 2 ? 1 : -1) * 4.4, z, turn: 0.5, scale: 1.1 })
    })
    for (const [name, list] of spots) this.level.add(...props.strung(name, list))

    const lair = props.one('lair')
    lair.position.z = end
    this.level.add(lair)
    this.level.add(
      props.many(
        'crags',
        [
          { x: -44, y: -3.4, z: kingZ - 52 },
          { x: 40, y: -3.4, z: kingZ - 60, turn: 2, scale: 1.2 },
          { x: 62, y: -3.4, z: kingZ * 0.45, turn: 4 },
          { x: -64, y: -3.4, z: kingZ * 0.35, turn: 1 },
        ],
        { shadow: false },
      ),
    )
    this.outdoors.setClouds(kingZ, r)
    this.outdoors.setFoam([])
  }
}
