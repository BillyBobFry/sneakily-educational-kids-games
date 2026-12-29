import * as THREE from 'three'
import { rimColor } from './art/cast'
import type { Pack } from './art/pack'
import type { Spot } from './art/props'
import type { Random } from './level'

interface Theme {
  top: string
  middle: string
  horizon: string
  sea: string
  shallow: string
  deep: string
  sun: string
  light: number
  /** Light bouncing up from the sea and the bridge. */
  bounce: string
  ambient: number
  rim: string
  /** Direction to the sun. */
  from: [number, number, number]
}

const themes: Theme[] = [
  {
    top: '#1f7fe0',
    middle: '#5fbdf5',
    horizon: '#dff6ff',
    sea: '#1fb2d3',
    shallow: '#7af0dc',
    deep: '#0b74b4',
    sun: '#fff0d2',
    light: 3.3,
    bounce: '#8fc6c4',
    ambient: 1.25,
    rim: '#eaf8ff',
    from: [-0.55, 1, 0.5],
  },
  {
    top: '#6a4fc0',
    middle: '#ff8f78',
    horizon: '#ffe3ae',
    sea: '#d9748f',
    shallow: '#ffd3a8',
    deep: '#6d4a9c',
    sun: '#ffd09a',
    light: 3.4,
    bounce: '#d98aa6',
    ambient: 1.25,
    rim: '#ffd9a8',
    from: [-0.8, 0.75, 0.35],
  },
  {
    top: '#141a56',
    middle: '#3f4bb0',
    horizon: '#a99bf0',
    sea: '#2f55b8',
    shallow: '#74b8ff',
    deep: '#162a78',
    sun: '#cfdcff',
    light: 2.7,
    bounce: '#5560b8',
    ambient: 1.55,
    rim: '#a9c4ff',
    from: [-0.45, 1, 0.4],
  },
]

export const BRIDGE_HALF_WIDTH = 3.75
const TILE = 4
const SEA = -3.2

/** A tiling web of light, like sunshine on the bottom of a swimming pool. */
function rippleTexture() {
  const size = 192
  const cells = 7
  const points = Array.from({ length: cells * cells }, (_, i) => {
    // A fixed scramble, so that it always looks the same.
    const a = Math.sin(i * 127.1 + 3) * 43758.5453
    const b = Math.sin(i * 311.7 + 9) * 24634.6345
    return [a - Math.floor(a), b - Math.floor(b)]
  })
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = (x / size) * cells
      const py = (y / size) * cells
      let near = 9
      let next = 9
      for (let j = -1; j <= 1; j++) {
        for (let i = -1; i <= 1; i++) {
          const cx = Math.floor(px) + i
          const cy = Math.floor(py) + j
          const [ox, oy] = points[((cy + cells) % cells) * cells + ((cx + cells) % cells)]
          const d = Math.hypot(cx + ox - px, cy + oy - py)
          if (d < near) [near, next] = [d, near]
          else if (d < next) next = d
        }
      }
      const o = (y * size + x) * 4
      data[o] = 255 * Math.min(1, next - near)
      data[o + 1] = 255 * Math.min(1, near)
      data[o + 3] = 255
    }
  }
  const texture = new THREE.DataTexture(data, size, size)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

export class Scenery {
  readonly group = new THREE.Group()
  readonly sun = new THREE.DirectionalLight('#ffffff', 2.6)
  /** Softly lights the faces when the camera is in front of the crowd. */
  private fill = new THREE.DirectionalLight('#ffffff', 0.7)
  private hemisphere = new THREE.HemisphereLight('#ffffff', '#ffffff', 1)
  private sea: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  private sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>
  private level = new THREE.Group()
  private foam: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  private clouds: THREE.InstancedMesh[] = []
  private cloudSpots: THREE.Vector3[] = []
  private time = { value: 0 }
  private ripples = { value: rippleTexture() }
  private direction = new THREE.Vector3(-0.5, 1, 0.5)

  constructor(
    private scene: THREE.Scene,
    private renderer: THREE.WebGLRenderer,
    private pack: Pack,
  ) {
    scene.fog = new THREE.Fog('#ffffff', 38, 135)

    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    const cam = this.sun.shadow.camera
    cam.left = cam.bottom = -14
    cam.right = cam.top = 14
    cam.far = 60
    this.sun.shadow.bias = -0.0006
    this.sun.shadow.normalBias = 0.025
    this.sun.shadow.radius = 2.5

    const color = () => ({ value: new THREE.Color() })
    this.sea = new THREE.Mesh(
      new THREE.PlaneGeometry(420, 420).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        uniforms: {
          time: this.time,
          ripples: this.ripples,
          sea: color(),
          shallow: color(),
          deep: color(),
          haze: color(),
          skyColor: color(),
          sunColor: color(),
          sunFrom: { value: this.direction },
        },
        vertexShader: `
          varying vec3 world;
          void main() {
            vec4 w = modelMatrix * vec4(position, 1.0);
            world = w.xyz;
            gl_Position = projectionMatrix * viewMatrix * w;
          }`,
        fragmentShader: `
          uniform float time;
          uniform sampler2D ripples;
          uniform vec3 sea, shallow, deep, haze, skyColor, sunColor, sunFrom;
          varying vec3 world;
          void main() {
            vec2 p = world.xz;
            float far = length(world - cameraPosition);
            vec2 drift = vec2(time * 0.018, time * 0.011);
            vec2 bend = texture2D(ripples, p * 0.021 - drift * 0.7).rg - 0.5;
            vec4 a = texture2D(ripples, p * 0.055 + drift + bend * 0.12);
            vec4 b = texture2D(ripples, p * 0.034 - drift.yx * 1.3 - bend * 0.1);
            float swell = texture2D(ripples, p * 0.008 + drift * 0.3).g;
            vec3 c = mix(deep, sea, smoothstep(0.1, 0.75, swell));
            // Bright threads of light, fading into the distance.
            float web = (1.0 - smoothstep(0.02, 0.17, a.r)) * (1.0 - smoothstep(0.05, 0.4, b.r));
            float clear = 1.0 - smoothstep(18.0, 75.0, far);
            c = mix(c, shallow, (1.0 - smoothstep(0.0, 0.32, b.r)) * 0.28 * (0.35 + 0.65 * clear));
            c = mix(c, vec3(1.0), web * 0.75 * clear);
            // The sky reflects more at a low angle.
            vec3 look = normalize(cameraPosition - world);
            float glance = pow(1.0 - max(look.y, 0.0), 4.0);
            c = mix(c, skyColor, glance * 0.55);
            vec3 n = normalize(vec3((a.g - 0.4) * 0.35, 1.0, (b.g - 0.4) * 0.35));
            float glint = pow(max(dot(reflect(-look, n), normalize(sunFrom)), 0.0), 90.0);
            c += sunColor * glint * 1.2;
            c = mix(c, haze, smoothstep(35.0, 135.0, far));
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    )
    this.sea.position.y = SEA

    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(190, 32, 24),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          top: color(),
          middle: color(),
          haze: color(),
          sunColor: color(),
          sunFrom: { value: this.direction },
        },
        vertexShader: `
          varying vec3 way;
          void main() {
            way = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `
          uniform vec3 top, middle, haze, sunColor, sunFrom;
          varying vec3 way;
          void main() {
            vec3 d = normalize(way);
            vec3 c = mix(haze, middle, smoothstep(0.0, 0.2, d.y));
            c = mix(c, top, smoothstep(0.12, 0.65, d.y));
            // A soft glow low in the sky ahead, so there's always something to run towards.
            float glow = pow(max(dot(d, normalize(vec3(-0.25, 0.16, -1.0))), 0.0), 9.0);
            c = mix(c, mix(haze, sunColor, 0.5), glow * 0.55);
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    )

    this.foam = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { time: this.time, ripples: this.ripples, shallow: color(), haze: color() },
        vertexShader: `
          varying vec2 at;
          varying vec3 world;
          varying float wide;
          void main() {
            at = position.xz;
            vec4 w = instanceMatrix * vec4(position, 1.0);
            wide = length(instanceMatrix[0].xyz);
            world = w.xyz;
            gl_Position = projectionMatrix * viewMatrix * w;
          }`,
        fragmentShader: `
          uniform float time;
          uniform sampler2D ripples;
          uniform vec3 shallow, haze;
          varying vec2 at;
          varying vec3 world;
          varying float wide;
          void main() {
            float r = length(at);
            vec2 wobble = texture2D(ripples, world.xz * 0.07 + time * 0.012).rg;
            float out_ = (r - 0.62) * wide + (wobble.r - 0.4) * 0.9;
            float shelf = 1.0 - smoothstep(0.0, 0.38 * wide, out_);
            // One edge of foam against the land, and rings that drift away from it.
            float edge = 1.0 - smoothstep(0.15, 0.32, out_);
            float wave = fract(time * 0.16);
            float ring = smoothstep(0.16, 0.05, abs(out_ - 0.3 - wave * 0.28 * wide)) * (1.0 - wave);
            float white = max(edge, ring * 0.8);
            float far = smoothstep(35.0, 135.0, length(world - cameraPosition));
            vec3 c = mix(mix(shallow, vec3(1.0), white), haze, far);
            float alpha = max(white * 0.95, shelf * 0.75) * smoothstep(1.0, 0.92, r);
            gl_FragColor = vec4(c, alpha);
            #include <colorspace_fragment>
          }`,
      }),
      90,
    )
    this.foam.frustumCulled = false
    this.foam.renderOrder = -1

    this.group.add(
      this.sun,
      this.sun.target,
      this.fill,
      this.fill.target,
      this.hemisphere,
      this.sea,
      this.foam,
      this.sky,
      this.level,
    )
    scene.add(this.group)
  }

  dispose() {
    this.scene.remove(this.group)
    this.scene.environment?.dispose()
    this.ripples.value.dispose()
  }

  private themed = -1

  /** Lights everything, including reflections on metal, to match the sky. */
  private setTheme(index: number) {
    const i = index % themes.length
    if (i === this.themed) return
    this.themed = i
    const theme = themes[i]
    this.scene.fog!.color.set(theme.horizon)
    this.direction.set(...theme.from)
    const sky = this.sky.material.uniforms
    sky.top.value.set(theme.top)
    sky.middle.value.set(theme.middle)
    sky.haze.value.set(theme.horizon)
    sky.sunColor.value.set(theme.sun)
    const sea = this.sea.material.uniforms
    sea.sea.value.set(theme.sea)
    sea.shallow.value.set(theme.shallow)
    sea.deep.value.set(theme.deep)
    sea.haze.value.set(theme.horizon)
    sea.skyColor.value.set(theme.middle)
    sea.sunColor.value.set(theme.sun)
    this.foam.material.uniforms.shallow.value.set(theme.shallow)
    this.foam.material.uniforms.haze.value.set(theme.horizon)
    this.sun.color.set(theme.sun)
    this.sun.intensity = theme.light
    this.hemisphere.color.set(theme.middle).lerp(new THREE.Color('#ffffff'), 0.55)
    this.hemisphere.groundColor.set(theme.bounce)
    this.hemisphere.intensity = theme.ambient
    this.fill.color.set(theme.horizon)
    rimColor.value.set(theme.rim)

    // A tiny pretend room to reflect: sky above, sea below and a bright sun.
    const room = new THREE.Scene()
    const dome = this.sky.clone()
    dome.position.set(0, 0, 0)
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(180, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: theme.bounce }),
    )
    floor.position.y = -6
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(26, 12, 8),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(theme.sun).multiplyScalar(9) }),
    )
    lamp.position.copy(this.direction).normalize().multiplyScalar(120)
    room.add(dome, floor, lamp)
    const generator = new THREE.PMREMGenerator(this.renderer)
    this.scene.environment?.dispose()
    this.scene.environment = generator.fromScene(room, 0.03, 1, 400).texture
    this.scene.environmentIntensity = 0.55
    generator.dispose()
  }

  /** Builds the bridge from z = 12 down to the castle island. */
  build(castleZ: number, themeIndex: number, r: Random) {
    this.setTheme(themeIndex)
    const { props } = this.pack
    for (const child of this.level.children.slice()) {
      this.level.remove(child)
      if (child instanceof THREE.InstancedMesh) child.dispose()
    }

    const bridgeEnd = castleZ + 11.4
    const foam: Spot[] = []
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

    const matrix = new THREE.Matrix4()
    foam.slice(0, 90).forEach(({ x, z, scale }, i) => {
      const s = scale as number
      matrix.makeScale(s, 1, s).setPosition(x, SEA + 0.03, z)
      this.foam.setMatrixAt(i, matrix)
    })
    this.foam.count = Math.min(90, foam.length)
    this.foam.instanceMatrix.needsUpdate = true

    this.cloudSpots = Array.from({ length: 18 }, () => {
      const s = r() < 0.5 ? -1 : 1
      return new THREE.Vector3(s * (16 + r() * 50), 9 + r() * 15, 5 + r() * (castleZ - 70))
    })
    this.clouds = ['cloud0', 'cloud1'].map((name) => {
      const mesh = props.many(name, this.cloudSpots.slice(0, 9), { shadow: false })
      mesh.receiveShadow = false
      this.level.add(mesh)
      return mesh
    })
  }

  private matrix = new THREE.Matrix4()

  update(time: number, camera: THREE.Vector3, focus: THREE.Vector3) {
    this.time.value = time
    this.sea.position.x = camera.x
    this.sea.position.z = camera.z
    this.sky.position.set(camera.x, 0, camera.z)
    // Shadows cover whatever the camera is looking at.
    const { target } = this.sun
    target.position.set(0, 0, Math.round(focus.z + 2))
    this.sun.position.copy(this.direction).normalize().multiplyScalar(30).add(target.position)
    this.fill.position.set(focus.x + 6, 7, focus.z - 16)
    this.fill.target.position.set(focus.x, 0, focus.z)
    this.cloudSpots.forEach((spot, i) => {
      const size = 1.3 + (i % 4) * 0.55
      this.matrix.makeRotationY(i * 1.7).scale(new THREE.Vector3(size, size, size))
      this.matrix.setPosition(spot.x + Math.sin(time * 0.05 + i) * 3, spot.y, spot.z)
      this.clouds[i % 2].setMatrixAt(Math.floor(i / 2), this.matrix)
    })
    for (const mesh of this.clouds) mesh.instanceMatrix.needsUpdate = true
  }
}
