import * as THREE from 'three'

export const PUFF = 0
export const SPARK = 1
export const RING = 2
type Kind = typeof PUFF | typeof SPARK | typeof RING

interface Sprite {
  kind: Kind
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  /** How quickly it slows down, and how strongly it falls. */
  drag: number
  fall: number
  age: number
  life: number
  from: number
  to: number
  spin: number
  color: THREE.Color
  alpha: number
}

const CAPACITY = 260

/** Dust, sparks and shock waves that always face the camera, in one draw call. */
export class Sprites {
  readonly mesh: THREE.Mesh
  private geometry = new THREE.InstancedBufferGeometry()
  private spot = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY * 4), 4)
  private tint = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY * 4), 4)
  private kind = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY * 2), 2)
  private list: Sprite[] = []

  constructor() {
    const quad = new THREE.PlaneGeometry(2, 2)
    this.geometry.setIndex(quad.index)
    this.geometry.setAttribute('position', quad.attributes.position)
    this.geometry.setAttribute('spot', this.spot)
    this.geometry.setAttribute('tint', this.tint)
    this.geometry.setAttribute('kind', this.kind)
    this.mesh = new THREE.Mesh(
      this.geometry,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader: `
          attribute vec4 spot;
          attribute vec4 tint;
          attribute vec2 kind;
          varying vec2 at;
          varying vec4 vTint;
          varying float vKind;
          void main() {
            at = position.xy;
            vTint = tint;
            vKind = kind.x;
            float c = cos(kind.y), s = sin(kind.y);
            vec2 turned = mat2(c, s, -s, c) * position.xy;
            vec4 view = viewMatrix * vec4(spot.xyz, 1.0);
            view.xy += turned * spot.w;
            gl_Position = projectionMatrix * view;
          }`,
        fragmentShader: `
          varying vec2 at;
          varying vec4 vTint;
          varying float vKind;
          void main() {
            float r = length(at);
            float a;
            vec3 c = vTint.rgb;
            if (vKind < 0.5) {
              // A lumpy cartoon puff, lit from above.
              float angle = atan(at.y, at.x);
              float edge = 0.86 + 0.09 * sin(angle * 5.0) + 0.04 * sin(angle * 9.0 + 1.0);
              a = 1.0 - smoothstep(edge - 0.07, edge, r);
              c *= 0.84 + 0.2 * smoothstep(-0.5, 0.5, at.y - r * 0.2);
            } else if (vKind < 1.5) {
              vec2 p = abs(at);
              a = smoothstep(0.24, 0.12, p.x * p.y * 9.0 + r * 0.22);
              c = mix(vec3(1.0), c, smoothstep(0.0, 0.5, r));
            } else {
              a = smoothstep(0.08, 0.02, abs(r - 0.88));
            }
            if (a * vTint.a < 0.01) discard;
            gl_FragColor = vec4(c, a * vTint.a);
            #include <colorspace_fragment>
          }`,
      }),
    )
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 8
  }

  add(
    kind: Kind,
    x: number,
    y: number,
    z: number,
    color: string,
    options: Partial<Omit<Sprite, 'kind' | 'color' | 'age'>> = {},
  ) {
    if (this.list.length >= CAPACITY) this.list.shift()
    this.list.push({
      kind,
      x,
      y,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      drag: 3,
      fall: 0,
      age: 0,
      life: 0.5,
      from: 0.2,
      to: 0.5,
      spin: Math.random() * 6,
      alpha: 1,
      ...options,
      color: new THREE.Color(color),
    })
  }

  update(dt: number) {
    for (const s of this.list) {
      s.age += dt
      const k = Math.exp(-s.drag * dt)
      s.vx *= k
      s.vy = s.vy * k - s.fall * dt
      s.vz *= k
      s.x += s.vx * dt
      s.y += s.vy * dt
      s.z += s.vz * dt
    }
    this.list = this.list.filter((s) => s.age < s.life)
  }

  draw(camera: THREE.Camera) {
    // Furthest first, so that see-through edges overlap properly.
    const { x, y, z } = camera.position
    const distance = (s: Sprite) => (s.x - x) ** 2 + (s.y - y) ** 2 + (s.z - z) ** 2
    this.list.sort((a, b) => distance(b) - distance(a))
    this.list.forEach((s, i) => {
      const t = s.age / s.life
      const grow = 1 - (1 - t) ** 3
      const size = s.from + (s.to - s.from) * grow
      // Puffs shrink away at the end, which looks more like a cartoon than fading.
      const end = s.kind === RING ? 1 : Math.min(1, (1 - t) * 2.6)
      this.spot.setXYZW(i, s.x, s.y, s.z, size * end)
      this.tint.setXYZW(i, s.color.r, s.color.g, s.color.b, s.alpha * (s.kind === RING ? 1 - t : 1))
      this.kind.setXY(i, s.kind, s.spin + (s.kind === PUFF ? t : 0))
    })
    this.geometry.instanceCount = this.list.length
    this.spot.needsUpdate = this.tint.needsUpdate = this.kind.needsUpdate = true
  }
}
