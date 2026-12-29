import * as THREE from 'three'
import { drawBadge } from './badge'

/** Whose number it is. They differ in shape as well as colour (UX-36). */
export type Kind = 'me' | 'foe' | 'recruit' | 'boss' | 'chest' | 'against' | 'alert' | 'chosen'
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
    const wide = kind === 'chest' || kind === 'against' ? 384 : 256
    canvas.width = wide
    canvas.height = 256
    const g = canvas.getContext('2d')!
    const [face, edge, ink] = {
      me: ['#ffd23f', '#2b2140', '#2b2140'],
      foe: ['#2b2140', '#ffffff', '#ffffff'],
      chosen: ['#ffd23f', '#ffffff', '#2b2140'],
      recruit: ['#5b3a9e', '#ffc233', '#ffffff'],
      chest: ['#ffffff', '#2b2140', '#2b2140'],
      // About the boss, so it looks like his.
      against: ['#5b3a9e', '#ffc233', '#ffffff'],
      alert: ['#ff5a36', '#ffffff', '#ffffff'],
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
    } else if (kind === 'foe' || kind === 'chosen') g.arc(128, 128, 104, 0, Math.PI * 2)
    // The boss's own have points all round.
    else if (kind === 'recruit')
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2
        const far = i % 2 ? 98 : 114
        g.lineTo(128 + Math.sin(a) * far, 128 + Math.cos(a) * far)
      }
    else if (kind === 'alert') g.roundRect(72, 20, 112, 216, 52)
    else g.roundRect(16, 56, wide - 32, 144, 50)
    if (kind === 'recruit') g.closePath()
    g.lineJoin = 'round'
    g.lineWidth = 30
    g.strokeStyle =
      kind === 'foe' || kind === 'chosen' || kind === 'recruit' || kind === 'alert' || kind === 'against'
        ? '#2b2140'
        : '#ffffff'
    g.stroke()
    g.lineWidth = 16
    g.strokeStyle = edge
    g.stroke()
    g.fillStyle = face
    g.fill()
    const size = wide > 256 ? (words.length > 3 ? 112 : 124) : words.length > 2 ? 108 : words.length > 1 ? 138 : 164
    g.font = `800 ${size}px "Baloo 2", sans-serif`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillStyle = ink
    if (kind === 'against') {
      g.fillText(words, wide / 2 + 56, 128 + size * 0.07, 190)
      // His crown.
      g.beginPath()
      for (const [x, y] of [
        [58, 92],
        [84, 118],
        [108, 80],
        [132, 118],
        [158, 92],
        [150, 166],
        [66, 166],
      ])
        g.lineTo(x, y)
      g.closePath()
      g.lineWidth = 8
      g.strokeStyle = '#ffc233'
      g.stroke()
      g.fillStyle = '#ffc233'
      g.fill()
    } else g.fillText(words, wide / 2, 128 + size * 0.07, wide - 64)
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
    this.sprite.renderOrder = { me: 30, alert: 9, chest: 8, against: 8, boss: 7, recruit: 7, chosen: 7, foe: 6 }[kind]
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
    this.sprite.scale.set(this.kind === 'chest' || this.kind === 'against' ? size * 1.5 : size, size, 1)
  }
}
