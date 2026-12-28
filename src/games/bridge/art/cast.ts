import * as THREE from 'three'
import type { Figure } from './figure'
import type { Rig } from './rig'

export interface Finish {
  roughness: number
  metalness: number
  /** How much light catches the edges. */
  rim: number
  /** Texture whose green is roughness and blue is metalness. */
  surface?: THREE.Texture
  normal?: THREE.Texture
}

const vertexSetup = /* glsl */ `
  uniform highp sampler2D figures;
  attribute float row;
  attribute vec4 joints;
  attribute vec4 weights;
  attribute vec4 mask;
  varying vec4 vMask;
  varying vec4 vTeam;
  varying vec4 vSkin;
  mat4 bone(float joint) {
    int x = int(joint) * 3;
    int y = int(row);
    vec4 a = texelFetch(figures, ivec2(x, y), 0);
    vec4 b = texelFetch(figures, ivec2(x + 1, y), 0);
    vec4 c = texelFetch(figures, ivec2(x + 2, y), 0);
    return mat4(a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0);
  }
`
const vertexStart = /* glsl */ `
  mat4 pose = bone(joints.x) * weights.x;
  if (weights.y > 0.0) pose += bone(joints.y) * weights.y;
  if (weights.z > 0.0) pose += bone(joints.z) * weights.z;
  if (weights.w > 0.0) pose += bone(joints.w) * weights.w;
  vMask = mask;
  vTeam = texelFetch(figures, ivec2(BONES * 3, int(row)), 0);
  vSkin = texelFetch(figures, ivec2(BONES * 3 + 1, int(row)), 0);
`

function animate(shader: THREE.WebGLProgramParametersWithUniforms, figures: THREE.Texture, bones: number) {
  shader.uniforms.figures = { value: figures }
  shader.vertexShader = shader.vertexShader
    .replace('void main() {', `${vertexSetup}\nvoid main() {\n${vertexStart.replaceAll('BONES', String(bones))}`)
    .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(mat3(pose) * normal);')
    .replace('#include <begin_vertex>', 'vec3 transformed = (pose * vec4(position, 1.0)).xyz;')
}

/** Shared by every character, so the light can change with the weather. */
export const rimColor = { value: new THREE.Color('#ffffff') }

/** Draws every figure that shares a skeleton, with one draw call for each part. */
export class Cast {
  readonly group = new THREE.Group()
  private texture: THREE.DataTexture
  private data: Float32Array
  private width: number
  private material: THREE.MeshStandardMaterial
  private shadow: THREE.MeshDepthMaterial
  private meshes = new Map<string, { mesh: THREE.Mesh; rows: THREE.InstancedBufferAttribute; geometry: THREE.InstancedBufferGeometry }>()

  constructor(
    readonly rig: Rig,
    private capacity: number,
    map: THREE.Texture,
    finish: Finish,
  ) {
    this.width = rig.bones * 3 + 2
    this.data = new Float32Array(this.width * 4 * capacity)
    this.texture = new THREE.DataTexture(this.data, this.width, capacity, THREE.RGBAFormat, THREE.FloatType)
    this.material = new THREE.MeshStandardMaterial({
      map,
      roughness: finish.roughness,
      metalness: finish.metalness,
      roughnessMap: finish.surface ?? null,
      metalnessMap: finish.surface ?? null,
      normalMap: finish.normal ?? null,
    })
    // These models store their pictures upside down compared with what Three.js expects.
    this.material.normalScale.set(1, -1)
    this.material.onBeforeCompile = (shader) => {
      animate(shader, this.texture, rig.bones)
      shader.uniforms.rimColor = rimColor
      shader.uniforms.rimPower = { value: finish.rim }
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', `
          varying vec4 vMask;
          varying vec4 vTeam;
          varying vec4 vSkin;
          uniform vec3 rimColor;
          uniform float rimPower;
          void main() {`)
        .replace('#include <map_fragment>', `
          #include <map_fragment>
          {
            float bright = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
            vec3 c = diffuseColor.rgb;
            c = mix(c, vTeam.rgb * bright, vMask.r);
            c = mix(c, c * vSkin.rgb, vMask.g);
            c = mix(c, vec3(1.0, 0.56, 0.09) * (bright * 1.25 + 0.12), vMask.b * vSkin.a);
            diffuseColor.rgb = c;
          }`)
        .replace('#include <emissivemap_fragment>', `
          totalEmissiveRadiance += diffuseColor.rgb * vMask.a * 1.6 + vec3(vTeam.a) * 0.8;
          // Gold mirrors the blue sky, which turns it green, so warm it back up.
          totalEmissiveRadiance += vec3(0.5, 0.17, 0.0) * diffuseColor.r * vMask.b * smoothstep(0.1, 0.5, diffuseColor.r - diffuseColor.b);`)
        .replace('#include <opaque_fragment>', `
          {
            float edge = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
            vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
            outgoingLight += rimColor * (diffuseColor.rgb * 0.7 + 0.3) * edge * rimPower * (0.45 + 0.55 * dot(normal, up));
          }
          #include <opaque_fragment>`)
      if (!finish.surface) {
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.42, vMask.b);')
          .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(metalness, 0.3, vMask.b);')
      }
    }
    // Skeletons with different numbers of bones need different shaders.
    const key = () => `figures-${rig.bones}-${Boolean(finish.surface)}`
    this.material.customProgramCacheKey = key
    this.shadow = new THREE.MeshDepthMaterial()
    this.shadow.customProgramCacheKey = key
    this.shadow.onBeforeCompile = (shader) => animate(shader, this.texture, rig.bones)
  }

  /** Makes the drawing for a part the first time that someone wears it. */
  private mesh(part: string) {
    const found = this.meshes.get(part)
    if (found) return found
    const from = this.rig.parts.get(part)
    if (!from) return null
    const geometry = new THREE.InstancedBufferGeometry()
    geometry.setIndex(from.index)
    for (const [key, attribute] of Object.entries(from.attributes)) geometry.setAttribute(key, attribute)
    const rows = new THREE.InstancedBufferAttribute(new Float32Array(this.capacity), 1)
    rows.setUsage(THREE.DynamicDrawUsage)
    geometry.setAttribute('row', rows)
    geometry.instanceCount = 0
    const mesh = new THREE.Mesh(geometry, this.material)
    mesh.frustumCulled = false
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.customDepthMaterial = this.shadow
    this.group.add(mesh)
    const made = { mesh, rows, geometry }
    this.meshes.set(part, made)
    return made
  }

  draw(figures: Figure[]) {
    for (const { geometry } of this.meshes.values()) geometry.instanceCount = 0
    const n = Math.min(figures.length, this.capacity)
    for (let i = 0; i < n; i++) {
      const figure = figures[i]
      figure.write(this.data, i * this.width * 4)
      for (const part of figure.wearing) {
        const m = this.mesh(part)
        if (m) m.rows.array[m.geometry.instanceCount++] = i
      }
    }
    for (const { mesh, rows, geometry } of this.meshes.values()) {
      mesh.visible = geometry.instanceCount > 0
      rows.needsUpdate = true
    }
    this.texture.needsUpdate = true
  }
}
