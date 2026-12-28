import * as THREE from 'three'
import { merge, paint } from './geometry'
import type { Random } from './level'

interface Theme {
  top: string
  horizon: string
  sea: string
  seaDeep: string
  sun: string
  light: number
}

const themes: Theme[] = [
  { top: '#2f9be8', horizon: '#c9f1ff', sea: '#2ec4c6', seaDeep: '#1391b0', sun: '#fff3d6', light: 2.6 },
  { top: '#ff8f6b', horizon: '#ffe2ac', sea: '#e98a94', seaDeep: '#a9598f', sun: '#ffd9a0', light: 2.5 },
  { top: '#2c2a72', horizon: '#9a7fe0', sea: '#3d57b5', seaDeep: '#26307d', sun: '#cfd5ff', light: 2.2 },
]

export const BRIDGE_HALF_WIDTH = 3.75

export class Scenery {
  readonly group = new THREE.Group()
  readonly sun = new THREE.DirectionalLight('#ffffff', 2.6)
  /** Softly lights the faces when the camera is in front of the crowd. */
  private fill = new THREE.DirectionalLight('#ffffff', 1.5)
  private hemisphere = new THREE.HemisphereLight('#ffffff', '#ffffff', 2.3)
  private sea: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  private sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>
  private level = new THREE.Group()
  private clouds: THREE.InstancedMesh
  private cloudSpots: THREE.Vector3[] = []
  private lit = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true })

  constructor(private scene: THREE.Scene) {
    scene.fog = new THREE.Fog('#ffffff', 45, 120)

    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(1024, 1024)
    const cam = this.sun.shadow.camera
    cam.left = cam.bottom = -13
    cam.right = cam.top = 13
    cam.far = 50
    this.sun.shadow.bias = -0.0008
    this.sun.shadow.normalBias = 0.03

    this.sea = new THREE.Mesh(
      new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        uniforms: {
          time: { value: 0 },
          near: { value: new THREE.Color() },
          deep: { value: new THREE.Color() },
          haze: { value: new THREE.Color() },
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
          uniform vec3 near, deep, haze;
          varying vec3 world;
          void main() {
            vec2 p = world.xz * 0.45;
            float a = sin(p.x * 1.3 + time * 0.7 + sin(p.y * 1.1 + time * 0.4) * 1.6);
            float b = sin(p.y * 1.7 - time * 0.5 + sin(p.x * 0.9 - time * 0.3) * 1.8);
            float swell = a * b;
            float far = length(world - cameraPosition);
            float glint = smoothstep(0.80, 0.88, swell) * (1.0 - smoothstep(20.0, 60.0, far));
            vec3 c = mix(deep, near, 0.55 + swell * 0.22);
            c = mix(c, vec3(1.0), glint * 0.5);
            c = mix(c, haze, smoothstep(30.0, 115.0, far));
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    )
    this.sea.position.y = -3.2

    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(190, 24, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: { top: { value: new THREE.Color() }, haze: { value: new THREE.Color() } },
        vertexShader: `
          varying float h;
          void main() {
            h = normalize(position).y;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `
          uniform vec3 top, haze;
          varying float h;
          void main() {
            gl_FragColor = vec4(mix(haze, top, smoothstep(0.0, 0.42, h)), 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    )

    const puff = merge(
      [[0, 0, 1.5], [1.5, -0.2, 1.1], [-1.5, -0.25, 1.15], [0.6, 0.5, 1.1]].map(([x, y, r]) =>
        paint(new THREE.IcosahedronGeometry(r, 2).scale(1, 0.75, 1).translate(x, y, 0), '#ffffff'),
      ),
    )
    this.clouds = new THREE.InstancedMesh(
      puff,
      new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: 0.35 }),
      16,
    )
    this.clouds.frustumCulled = false

    this.group.add(this.sun, this.sun.target, this.fill, this.fill.target, this.hemisphere, this.sea, this.sky, this.clouds, this.level)
    scene.add(this.group)
  }

  /** Builds the bridge from z = 10 down to the castle island. */
  build(castleZ: number, themeIndex: number, r: Random) {
    const theme = themes[themeIndex % themes.length]
    for (const child of [...this.level.children]) {
      this.level.remove(child)
      if (child instanceof THREE.Mesh) child.geometry.dispose()
    }
    this.scene.fog!.color.set(theme.horizon)
    this.sky.material.uniforms.top.value.set(theme.top)
    this.sky.material.uniforms.haze.value.set(theme.horizon)
    this.sea.material.uniforms.near.value.set(theme.sea)
    this.sea.material.uniforms.deep.value.set(theme.seaDeep)
    this.sea.material.uniforms.haze.value.set(theme.horizon)
    this.sun.color.set(theme.sun)
    this.sun.intensity = theme.light
    this.hemisphere.color.set(theme.horizon)
    this.hemisphere.groundColor.set(theme.sea)

    const bridgeEnd = castleZ + 11.4
    const parts: THREE.BufferGeometry[] = []
    const woods = ['#e8b878', '#dfa965', '#f0c68b']
    const plank = 0.95
    for (let z = 10, i = 0; z > bridgeEnd; z -= plank, i++) {
      parts.push(
        paint(
          new THREE.BoxGeometry(BRIDGE_HALF_WIDTH * 2 + r() * 0.25, 0.3, plank - 0.07).translate(0, -0.15, z),
          woods[Math.floor(r() * 3)],
        ),
      )
      if (i % 5 === 0) {
        for (const s of [-1, 1]) {
          const x = s * (BRIDGE_HALF_WIDTH + 0.15)
          parts.push(
            paint(new THREE.CylinderGeometry(0.13, 0.15, 1.1, 7).translate(x, 0.35, z), '#a8673a'),
            paint(new THREE.SphereGeometry(0.17, 8, 6).translate(x, 0.95, z), '#ffffff'),
            paint(new THREE.CylinderGeometry(0.2, 0.24, 4, 7).translate(x * 0.85, -2.2, z), '#8d5430'),
          )
          if (z - plank * 5 > bridgeEnd) {
            parts.push(
              paint(new THREE.BoxGeometry(0.08, 0.08, plank * 5).translate(x, 0.68, z - plank * 2.5), '#fff4df'),
            )
          }
        }
      }
    }
    const bridge = new THREE.Mesh(merge(parts), this.lit)
    bridge.receiveShadow = true
    this.level.add(bridge)

    const land: THREE.BufferGeometry[] = [
      paint(new THREE.CylinderGeometry(13, 11, 3.4, 22).translate(0, -1.72, castleZ - 1), '#7ccf62'),
      paint(new THREE.CylinderGeometry(13.8, 14.6, 0.7, 22).translate(0, -3, castleZ - 1), '#ffe5a8'),
    ]
    for (const s of [-1, 1]) {
      land.push(...tree(s * 8, 0, castleZ + 3, 1.3, r), ...tree(s * 9.5, 0, castleZ - 2, 1.6, r))
    }
    for (let z = 4; z > castleZ - 30; z -= 9 + r() * 6) {
      const s = r() < 0.5 ? -1 : 1
      land.push(...island(s * (10 + r() * 14), z, 1.8 + r() * 2.2, r))
    }
    const islands = new THREE.Mesh(merge(land), this.lit)
    islands.receiveShadow = true
    islands.castShadow = true
    this.level.add(islands)

    this.cloudSpots = Array.from({ length: 16 }, () => {
      const s = r() < 0.5 ? -1 : 1
      return new THREE.Vector3(s * (14 + r() * 45), 8 + r() * 13, 5 + r() * (castleZ - 60))
    })
  }

  private matrix = new THREE.Matrix4()

  update(time: number, focus: THREE.Vector3) {
    this.sea.material.uniforms.time.value = time
    this.sea.position.x = focus.x
    this.sea.position.z = focus.z
    this.sky.position.copy(focus)
    this.sun.position.set(focus.x - 9, 20, focus.z + 9)
    this.sun.target.position.set(focus.x, 0, focus.z - 4)
    this.fill.position.set(focus.x + 6, 7, focus.z - 16)
    this.fill.target.position.set(focus.x, 0, focus.z)
    this.cloudSpots.forEach((spot, i) => {
      const size = 1.3 + (i % 4) * 0.5
      this.matrix.makeScale(size, size, size)
      this.matrix.setPosition(spot.x + Math.sin(time * 0.05 + i) * 3, spot.y, spot.z)
      this.clouds.setMatrixAt(i, this.matrix)
    })
    this.clouds.instanceMatrix.needsUpdate = true
  }
}

function tree(x: number, y: number, z: number, s: number, r: Random) {
  const green = r() < 0.5 ? '#3fae6a' : '#58bf5d'
  return [
    paint(new THREE.CylinderGeometry(0.16 * s, 0.22 * s, s, 6).translate(x, y + s / 2, z), '#9a6240'),
    paint(new THREE.IcosahedronGeometry(0.95 * s, 1).translate(x, y + 1.6 * s, z), green),
    paint(new THREE.IcosahedronGeometry(0.6 * s, 1).translate(x + 0.4 * s, y + 2.3 * s, z), green),
  ]
}

function island(x: number, z: number, size: number, r: Random) {
  return [
    paint(new THREE.CylinderGeometry(size * 1.15, size * 1.3, 0.5, 12).translate(x, -3, z), '#ffe5a8'),
    paint(new THREE.CylinderGeometry(size * 0.85, size, 0.9, 12).translate(x, -2.4, z), '#7ccf62'),
    ...tree(x + (r() - 0.5) * size * 0.6, -2, z, size * 0.5, r),
  ]
}
