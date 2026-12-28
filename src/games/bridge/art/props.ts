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

/** The scenery of one art pack, by name: bridge pieces, islands, the castle and so on. */
export class Props {
  readonly material: THREE.MeshStandardMaterial
  private shapes = new Map<string, THREE.BufferGeometry>()

  constructor(gltf: GLTF, map: THREE.Texture, finish: { roughness: number; surface?: THREE.Texture; normal?: THREE.Texture; rim: number }) {
    gltf.scene.updateMatrixWorld(true)
    gltf.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) this.shapes.set(o.name, o.geometry.applyMatrix4(o.matrixWorld))
    })
    this.material = new THREE.MeshStandardMaterial({
      map,
      vertexColors: true,
      roughness: finish.surface ? 1 : finish.roughness,
      metalness: finish.surface ? 1 : 0,
      roughnessMap: finish.surface ?? null,
      metalnessMap: finish.surface ?? null,
      normalMap: finish.normal ?? null,
    })
    // These models store their pictures upside down compared with what Three.js expects.
    this.material.normalScale.set(1, -1)
    this.material.onBeforeCompile = (shader) => {
      shader.uniforms.rimColor = rimColor
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', 'uniform vec3 rimColor;\nvoid main() {')
        // Fire and lit windows shine by themselves.
        .replace('#include <emissivemap_fragment>', `
          #ifdef USE_COLOR_ALPHA
            totalEmissiveRadiance += diffuseColor.rgb * (1.0 - vColor.a) * 1.5;
          #endif`)
        .replace('#include <opaque_fragment>', `
          {
            float edge = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 4.0);
            outgoingLight += rimColor * diffuseColor.rgb * edge * ${finish.rim.toFixed(2)};
          }
          #include <opaque_fragment>`)
    }
  }

  add(name: string, shape: THREE.BufferGeometry) {
    this.shapes.set(name, shape)
  }

  has(name: string) {
    return this.shapes.has(name)
  }

  shape(name: string) {
    const shape = this.shapes.get(name)
    if (!shape) throw new Error(`This art pack has no ${name}`)
    return shape
  }

  /** One copy, which can be moved about. */
  one(name: string) {
    const mesh = new THREE.Mesh(this.shape(name), this.material)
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
    const mesh = new THREE.InstancedMesh(this.shape(name), this.material, Math.max(1, spots.length))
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
