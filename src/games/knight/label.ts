import * as THREE from 'three'
import { drawBadge } from '../../world/badge'

/** Whose number it is. They differ in shape as well as colour (UX-36). */
export type Kind = 'me' | 'foe' | 'boss' | 'chest'

const made = new Map<string, THREE.CanvasTexture>()

function draw(kind: Kind, words: string) {
  const key = `${kind} ${words}`
  const found = made.get(key)
  if (found) return found
  const canvas = document.createElement('canvas')
  if (kind === 'boss') drawBadge(canvas, words)
  else {
    const wide = kind === 'chest' ? 384 : 256
    canvas.width = wide
    canvas.height = 256
    const g = canvas.getContext('2d')!
    const [face, edge, ink] = {
      me: ['#ffd23f', '#2b2140', '#2b2140'],
      foe: ['#2b2140', '#ffffff', '#ffffff'],
      chest: ['#ffffff', '#2b2140', '#2b2140'],
    }[kind]
    g.beginPath()
    if (kind === 'me') {
      // A shield.
      g.moveTo(26, 34)
      g.lineTo(230, 34)
      g.lineTo(230, 130)
      g.quadraticCurveTo(222, 212, 128, 242)
      g.quadraticCurveTo(34, 212, 26, 130)
      g.closePath()
    } else if (kind === 'foe') g.arc(128, 128, 104, 0, Math.PI * 2)
    else g.roundRect(16, 56, wide - 32, 144, 50)
    g.lineJoin = 'round'
    g.lineWidth = 30
    g.strokeStyle = kind === 'foe' ? '#2b2140' : '#ffffff'
    g.stroke()
    g.lineWidth = 16
    g.strokeStyle = edge
    g.stroke()
    g.fillStyle = face
    g.fill()
    const size = kind === 'chest' ? (words.length > 3 ? 92 : 124) : words.length > 1 ? 138 : 164
    g.font = `800 ${size}px "Baloo 2", sans-serif`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillStyle = ink
    g.fillText(words, wide / 2, 128 + size * 0.07, wide - 64)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  made.set(key, texture)
  return texture
}

/** A number that floats over somebody's head, in front of everything. */
export class Label {
  readonly sprite: THREE.Sprite

  constructor(
    private kind: Kind,
    private size: number,
  ) {
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true, toneMapped: false }))
    this.sprite.renderOrder = kind === 'me' ? 30 : 7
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
    this.sprite.scale.set(this.kind === 'chest' ? size * 1.5 : size, size, 1)
  }
}
