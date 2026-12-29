import * as THREE from 'three'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { rimColor } from './cast'

/** Where a copy of something goes. `turn` is about the vertical, in radians. */
export interface Spot {
  x: number
  y?: number
  z: number
  scale?: number | [number, number, number]
  turn?: number
}

const dummy = new THREE.Object3D()

interface Look {
  roughness: number
  /** How much light catches the edges. */
  rim: number
}

interface Shape {
  geometry: THREE.BufferGeometry
  material: THREE.MeshStandardMaterial
}

function paint({ roughness, rim }: Look, map?: THREE.Texture) {
  const material = new THREE.MeshStandardMaterial({ map: map ?? null, vertexColors: true, roughness, metalness: 0 })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.rimColor = rimColor
    shader.uniforms.rimPower = { value: rim }
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform vec3 rimColor;\nuniform float rimPower;\nvoid main() {')
      // Fire and lit windows shine by themselves.
      .replace(
        '#include <emissivemap_fragment>',
        `
          #ifdef USE_COLOR_ALPHA
            totalEmissiveRadiance += diffuseColor.rgb * (1.0 - vColor.a) * 1.5;
          #endif`,
      )
      .replace(
        '#include <opaque_fragment>',
        `
          {
            float edge = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 4.0);
            outgoingLight += rimColor * diffuseColor.rgb * edge * rimPower;
          }
          #include <opaque_fragment>`,
      )
  }
  return material
}

/** Everything that isn't a character, by name: bridge pieces, trees, a cat and so on. */
export class Props {
  private shapes = new Map<string, Shape>()
  private materials = new Map<string, THREE.MeshStandardMaterial>()

  /** Adds every model in a file. Those that look alike share a material, so they draw faster. */
  add(gltf: GLTF, look: Look, map?: THREE.Texture) {
    const key = `${map?.uuid} ${look.roughness} ${look.rim}`
    const material = this.materials.get(key) ?? paint(look, map)
    this.materials.set(key, material)
    gltf.scene.updateMatrixWorld(true)
    gltf.scene.traverse((o) => {
      if (o instanceof THREE.Mesh)
        this.shapes.set(o.name, { geometry: o.geometry.applyMatrix4(o.matrixWorld), material })
    })
  }

  has(name: string) {
    return this.shapes.has(name)
  }

  shape(name: string) {
    const shape = this.shapes.get(name)
    if (!shape) throw new Error(`This game didn't load anything called ${name}`)
    return shape
  }

  /** Adds another version of something, with its colours moved round the rainbow by `hue`, from 0 to 1. Greys stay as they are. */
  repaint(name: string, like: string, hue: number) {
    const { geometry, material } = this.shape(like)
    const painted = geometry.clone()
    const colours = painted.getAttribute('color')
    const c = new THREE.Color()
    const hsl = { h: 0, s: 0, l: 0 }
    for (let i = 0; i < colours.count; i++) {
      c.fromBufferAttribute(colours, i).getHSL(hsl)
      c.setHSL((hsl.h + hue) % 1, hsl.s, hsl.l)
      colours.setXYZ(i, c.r, c.g, c.b)
    }
    this.shapes.set(name, { geometry: painted, material })
  }

  /** One copy, which can be moved about. */
  one(name: string) {
    const { geometry, material } = this.shape(name)
    const mesh = new THREE.Mesh(geometry, material)
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }

  /**
   * Many copies strung out along the bridge, in a few groups by distance, so
   * that the ones behind the camera or beyond the shadows aren't drawn.
   */
  strung(name: string, spots: Spot[], { shadow = true, length = 26 } = {}) {
    const groups = new Map<number, Spot[]>()
    for (const spot of spots) {
      const key = Math.floor(spot.z / length)
      groups.set(key, [...(groups.get(key) ?? []), spot])
    }
    return [...groups.values()].map((group) => {
      const mesh = this.many(name, group, { shadow })
      mesh.frustumCulled = true
      mesh.computeBoundingSphere()
      return mesh
    })
  }

  /** Many copies that stay put, all in one draw call. */
  many(name: string, spots: Spot[], { shadow = true } = {}) {
    const { geometry, material } = this.shape(name)
    const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, spots.length))
    mesh.count = spots.length
    spots.forEach(({ x, y = 0, z, scale = 1, turn = 0 }, i) => {
      dummy.position.set(x, y, z)
      dummy.rotation.set(0, turn, 0)
      if (typeof scale === 'number') dummy.scale.setScalar(scale)
      else dummy.scale.set(...scale)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.castShadow = shadow
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    return mesh
  }
}
