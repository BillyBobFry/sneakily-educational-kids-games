import type * as THREE from 'three'
import type { CharacterName, LineUp } from './art'
import type { Figure } from './figure'

/** A character in a scene, along with whatever it's holding or wearing. */
export class Actor {
  shown = true
  private held: { bone: string; thing: THREE.Object3D; lift: number }[] = []

  constructor(
    readonly kind: CharacterName,
    readonly figure: Figure,
  ) {}

  /** Keeps something on a bone, such as `head` or `handslotr`, until it's dropped. */
  hold(bone: string, thing: THREE.Object3D, lift = 0) {
    this.held.push({ bone, thing, lift })
    return this
  }

  drop(thing: THREE.Object3D) {
    this.held = this.held.filter((h) => h.thing !== thing)
  }

  update(dt: number, lineUp: LineUp) {
    if (!this.shown) {
      for (const { thing } of this.held) thing.visible = false
      return
    }
    this.figure.update(dt)
    for (const { bone, thing, lift } of this.held) this.figure.carry(bone, thing, lift)
    lineUp[this.kind].push(this.figure)
  }
}
