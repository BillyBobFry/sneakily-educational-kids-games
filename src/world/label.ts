import * as THREE from 'three'
import { drawBadge } from './badge'

/** Whose number it is. They differ in shape as well as colour (UX-36). */
export type Kind = 'foe' | 'chosen' | 'boss'
/** The most numbers to keep drawings of. */
const KEPT = 90

const made = new Map<string, THREE.CanvasTexture>()

function draw(kind: Kind, words: string) {
  const key = `${kind} ${words}`
  const found = made.get(key)
  if (found) {
    // Moves it to the end, so that the oldest is always first.
    made.delete(key)
    made.set(key, found)
    return found
  }
  const canvas = document.createElement('canvas')
  if (kind === 'boss') drawBadge(canvas, words)
  else {
    canvas.width = canvas.height = 256
    const g = canvas.getContext('2d')!
    const [face, edge, ink] = {
      foe: ['#2b2140', '#ffffff', '#ffffff'],
      chosen: ['#ffd23f', '#ffffff', '#2b2140'],
    }[kind]
    g.beginPath()
    g.arc(128, 128, 104, 0, Math.PI * 2)
    g.lineWidth = 30
    g.strokeStyle = '#2b2140'
    g.stroke()
    g.lineWidth = 16
    g.strokeStyle = edge
    g.stroke()
    g.fillStyle = face
    g.fill()
    const size = words.length > 2 ? 108 : words.length > 1 ? 138 : 164
    g.font = `800 ${size}px "Baloo 2", sans-serif`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillStyle = ink
    g.fillText(words, 128, 128 + size * 0.07, 192)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  made.set(key, texture)
  if (made.size > KEPT) {
    const [oldest, old] = made.entries().next().value!
    old.dispose()
    made.delete(oldest)
  }
  return texture
}

/** A number that floats over somebody's head, in front of everything. */
export class Label {
  readonly sprite: THREE.Sprite

  constructor(
    public kind: Kind,
    private size: number,
  ) {
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true, toneMapped: false }))
    this.sprite.renderOrder = { boss: 7, chosen: 7, foe: 6 }[kind]
  }

  /** `swell` makes it bounce when it changes. */
  show(words: string, x: number, y: number, z: number, swell = 1) {
    const { material } = this.sprite
    const map = draw(this.kind, words)
    if (material.map !== map) {
      material.map = map
      material.needsUpdate = true
    }
    const size = this.size * swell
    this.sprite.position.set(x, y, z)
    this.sprite.scale.set(size, size, 1)
  }
}
