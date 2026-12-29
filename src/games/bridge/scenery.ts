import * as THREE from 'three'
import type { Random } from '../../random'
import type { Art } from '../../world/art'
import { SEA, type Outdoors, type Sky } from '../../world/outdoors'
import type { Spot } from '../../world/props'

export const BRIDGE_HALF_WIDTH = 3.75
const TILE = 4
/** The time of day moves on as the player wins. */
const skies: Sky[] = ['day', 'sunset', 'night']

/** The bridge, the castle's island and everything in the sea around them. */
export class Scenery {
  private level = new THREE.Group()

  constructor(
    private outdoors: Outdoors,
    private art: Art,
  ) {
    outdoors.group.add(this.level)
  }

  /** Builds the bridge from z = 12 down to the castle island. */
  build(castleZ: number, themeIndex: number, r: Random) {
    this.outdoors.setSky(skies[themeIndex % skies.length])
    const { props } = this.art
    for (const child of this.level.children.slice()) {
      this.level.remove(child)
      if (child instanceof THREE.InstancedMesh) child.dispose()
    }

    const bridgeEnd = castleZ + 11.4
    const foam: { x: number; z: number; scale: number }[] = []
    const tiles: Spot[] = []
    const rails: Spot[] = []
    const lamps: Spot[] = []
    const piers: Spot[] = []
    for (let z = 12, i = 0; z > bridgeEnd - 1; z -= TILE, i++) {
      tiles.push({ x: 0, z })
      for (const s of [-1, 1]) {
        rails.push({ x: s * BRIDGE_HALF_WIDTH, z: s < 0 ? z : z - TILE, turn: s < 0 ? 0 : Math.PI })
        if (i % 3 === 1) lamps.push({ x: s * BRIDGE_HALF_WIDTH, z, turn: s < 0 ? 0 : Math.PI })
      }
      if (i % 3 === 1) {
        piers.push({ x: 0, z })
        for (const s of [-1, 1]) foam.push({ x: s * 2.7, z, scale: 2.4 })
      }
    }
    this.level.add(
      ...props.strung('deck', tiles, { shadow: false }),
      ...props.strung('rail', rails),
      ...props.strung('lamp', lamps),
      ...props.strung('pier', piers, { shadow: false }),
    )

    const island = props.one('island')
    // A touch lower than the bridge, so grass doesn't grow over the last slabs.
    island.position.set(0, -0.07, castleZ - 1)
    this.level.add(island)
    foam.push(
      { x: 0, z: castleZ - 1, scale: 22.5 },
      { x: -11, z: castleZ - 4, scale: 9 },
      { x: 11.4, z: castleZ - 6, scale: 9.6 },
    )

    // Islands on both sides, never the same twice in a row.
    const kinds = Array.from({ length: 12 }, (_, i) => `isle${i}`).filter((n) => props.has(n))
    const isles = new Map<string, Spot[]>(kinds.map((k) => [k, []]))
    let next = Math.floor(r() * kinds.length)
    for (let z = -2, i = 0; z > castleZ - 26; z -= 7.5 + r() * 3.5, i++) {
      const s = i % 2 ? 1 : -1
      const close = r() < 0.6
      const x = s * (close ? 9.5 + r() * 2.5 : 17 + r() * 8)
      const scale = close ? 0.72 + r() * 0.2 : 1.1 + r() * 0.5
      isles.get(kinds[next])!.push({ x, y: SEA + 0.15, z, scale, turn: (r() - 0.5) * 1.2 - s * 0.35 })
      foam.push({ x, z, scale: scale * 6.4 })
      next = (next + 1 + Math.floor(r() * (kinds.length - 1))) % kinds.length
    }
    for (const [kind, spots] of isles) if (spots.length) this.level.add(...props.strung(kind, spots, { length: 60 }))
    const rocks: Spot[] = []
    for (let z = 2; z > castleZ + 14; z -= 9 + r() * 6) {
      const x = (r() < 0.5 ? -1 : 1) * (6.3 + r() * 1.6)
      const scale = 0.5 + r() * 0.45
      rocks.push({ x, y: SEA - 0.1, z, scale, turn: r() * 6 })
      foam.push({ x, z, scale: scale * 3.6 })
    }
    if (rocks.length) this.level.add(props.many('rocks', rocks))

    // Mountains, half lost in the haze.
    const peaks: Spot[] = [
      { x: -58, y: SEA, z: castleZ - 62, scale: 1.15 },
      { x: 52, y: SEA, z: castleZ - 70, scale: 1.4, turn: 2.6 },
      { x: 2, y: SEA, z: castleZ - 92, scale: 1.5, turn: 0.7 },
      { x: -70, y: SEA, z: castleZ / 2 - 25, scale: 1, turn: 1.3 },
      { x: 74, y: SEA, z: castleZ / 2 - 40, scale: 1.1, turn: 4 },
    ]
    this.level.add(props.many('peak', peaks, { shadow: false }))

    this.outdoors.setFoam(foam)
    this.outdoors.setClouds(castleZ, r)
  }
}
