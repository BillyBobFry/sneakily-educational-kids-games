import * as THREE from 'three'
import type { Figure } from './figure'
import type { LineUp, Pack } from './pack'

/** A turntable for looking at characters up close. */
export class Showroom {
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(28, 1, 0.1, 60)
  private figures: { role: keyof LineUp; figure: Figure }[] = []
  private lineUp: LineUp = { knight: [], foe: [], brute: [] }
  angle = 0.5
  tilt = 0.16
  distance = 5.4
  height = 0.62

  constructor(private pack: Pack) {
    const sun = new THREE.DirectionalLight('#fff2da', 3)
    sun.position.set(-3, 6, 5)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, far: 20 })
    sun.shadow.normalBias = 0.02
    sun.shadow.radius = 3
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(9, 9, 0.2, 64),
      new THREE.MeshStandardMaterial({ color: '#f3d9b0', roughness: 1 }),
    )
    floor.position.y = -0.1
    floor.receiveShadow = true
    this.scene.background = new THREE.Color('#8fd3f5')
    this.scene.fog = new THREE.Fog('#8fd3f5', 9, 16)
    this.scene.add(sun, new THREE.HemisphereLight('#e8f6ff', '#c9b28f', 1.4), floor)
  }

  show(...figures: { role: keyof LineUp; figure: Figure }[]) {
    this.figures = figures
  }

  render(renderer: THREE.WebGLRenderer, dt: number, environment: THREE.Texture | null) {
    this.scene.environment = environment
    this.scene.environmentIntensity = 0.55
    this.lineUp.knight.length = this.lineUp.foe.length = this.lineUp.brute.length = 0
    for (const { role, figure } of this.figures) {
      figure.update(dt)
      this.lineUp[role].push(figure)
    }
    // Borrow the characters from the game while this is open.
    const home = this.pack.group.parent
    this.scene.add(this.pack.group)
    this.pack.draw(this.lineUp)
    const d = this.distance
    this.camera.position.set(
      Math.sin(this.angle) * Math.cos(this.tilt) * d,
      this.height + Math.sin(this.tilt) * d,
      Math.cos(this.angle) * Math.cos(this.tilt) * d,
    )
    this.camera.lookAt(0, this.height, 0)
    renderer.render(this.scene, this.camera)
    home?.add(this.pack.group)
  }
}
