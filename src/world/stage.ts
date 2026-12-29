import * as THREE from 'three'

type Place = [x: number, y: number, z: number]

/** The canvas, the camera and how sharply to draw. Every 3D game has one. */
export class Stage {
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400)
  readonly renderer: THREE.WebGLRenderer
  /** Where the camera is, and what it's looking at. */
  readonly from = new THREE.Vector3()
  readonly to = new THREE.Vector3()
  private wantFrom = new THREE.Vector3()
  private wantTo = new THREE.Vector3()
  private point = new THREE.Vector3()
  private pointer = new THREE.Vector2()
  private ray = new THREE.Raycaster()
  private level = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  private shaking = 0
  private time = 0
  private calm = matchMedia('(prefers-reduced-motion: reduce)')
  private pixelRatio = Math.min(devicePixelRatio, 2)

  constructor(
    private canvas: HTMLCanvasElement,
    /** The camera's angle of view in degrees, for the shape of the screen. */
    private view: (aspect: number) => number,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.renderer.shadowMap.enabled = true
    this.renderer.toneMapping = THREE.NeutralToneMapping
    this.renderer.toneMappingExposure = 1.05
    this.resize()
    addEventListener('resize', () => this.resize())
  }

  /** Taller than it is wide. */
  get upright() {
    return this.camera.aspect < 1
  }

  /** A phone held sideways, where the shell puts its panels on the right. */
  get sideways() {
    return innerHeight <= 520 && !this.upright
  }

  /** Where the camera should head for. */
  look(from: Place, to: Place) {
    this.wantFrom.set(...from)
    this.wantTo.set(...to)
  }

  /** Jumps straight there instead of gliding. */
  cut() {
    this.from.copy(this.wantFrom)
    this.to.copy(this.wantTo)
  }

  /** A knock to the camera, unless the device asks for less motion. */
  shake(seconds: number) {
    this.shaking = Math.max(this.shaking, seconds)
  }

  /** `speed` is how quickly the camera catches up. */
  update(dt: number, speed: number) {
    this.time += dt
    this.shaking = Math.max(0, this.shaking - dt)
    const k = 1 - Math.exp(-speed * dt)
    this.from.lerp(this.wantFrom, k)
    this.to.lerp(this.wantTo, k)
    this.camera.position.copy(this.from)
    if (this.shaking > 0 && !this.calm.matches) {
      this.camera.position.x += Math.sin(this.time * 70) * this.shaking * 0.35
      this.camera.position.y += Math.cos(this.time * 60) * this.shaking * 0.35
    }
    this.camera.lookAt(this.to)
  }

  render() {
    this.renderer.render(this.scene, this.camera)
  }

  /** Where a place in the world appears on the page, in pixels. */
  onPage(x: number, y: number, z: number) {
    this.point.set(x, y, z).project(this.camera)
    const { clientWidth, clientHeight } = this.canvas
    return { x: ((this.point.x + 1) / 2) * clientWidth, y: ((1 - this.point.y) / 2) * clientHeight }
  }

  /** The place on level ground under a spot on the page, or null if that's the sky. */
  onGround(x: number, y: number) {
    const { clientWidth, clientHeight } = this.canvas
    this.pointer.set((x / clientWidth) * 2 - 1, 1 - (y / clientHeight) * 2)
    this.ray.setFromCamera(this.pointer, this.camera)
    const hit = this.ray.ray.intersectPlane(this.level, this.point)
    return hit && { x: hit.x, z: hit.z }
  }

  /** A picture of one thing on white, to show on the page. */
  picture(thing: THREE.Object3D, size = 256) {
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#ffffff')
    scene.add(thing, new THREE.HemisphereLight('#ffffff', '#c9c4e0', 2.2))
    const sun = new THREE.DirectionalLight('#fff3df', 2.6)
    sun.position.set(-3, 6, 5)
    scene.add(sun)
    const { center, radius } = new THREE.Box3().setFromObject(thing).getBoundingSphere(new THREE.Sphere())
    const camera = new THREE.OrthographicCamera(-radius, radius, radius, -radius, 0.1, radius * 20)
    camera.position
      .set(3, 2.2, 4)
      .normalize()
      .multiplyScalar(radius * 6)
      .add(center)
    camera.lookAt(center)
    this.renderer.setPixelRatio(1)
    this.renderer.setSize(size, size, false)
    this.renderer.render(scene, camera)
    // Has to be copied before the browser next draws, or the picture is gone.
    const copy = document.createElement('canvas')
    copy.width = copy.height = size
    copy.getContext('2d')!.drawImage(this.canvas, 0, 0)
    this.resize()
    return copy.toDataURL()
  }

  /** Trades sharpness for smoothness on slower phones. */
  lowerQuality() {
    if (this.pixelRatio > 1) {
      this.pixelRatio = Math.max(1, this.pixelRatio - 0.5)
      this.resize()
    } else if (this.renderer.shadowMap.enabled) {
      this.renderer.shadowMap.enabled = false
      this.scene.traverse((o) => {
        if (o instanceof THREE.DirectionalLight) o.castShadow = false
      })
    }
  }

  private resize() {
    const { innerWidth: w, innerHeight: h } = window
    this.renderer.setPixelRatio(this.pixelRatio)
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.fov = this.view(this.camera.aspect)
    this.camera.updateProjectionMatrix()
  }
}

export interface Playable {
  readonly stage: Stage
  update(dt: number): void
  render(): void
}

/** Runs a game for as long as the page is open. */
export function run(game: Playable) {
  let last = performance.now()
  let slow = 0
  const frame = (now: number) => {
    const elapsed = (now - last) / 1000
    last = now
    // Ignore long gaps, which are usually the tab being in the background.
    if (elapsed < 0.25) {
      slow = elapsed > 1 / 40 ? slow + 1 : Math.max(0, slow - 1)
      if (slow > 45) {
        slow = 0
        game.stage.lowerQuality()
      }
    }
    game.update(Math.min(elapsed, 0.05))
    game.render()
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
