import type { Random } from '../../random'
import type { Pen } from './draw'
import { WIDTH } from './ground'

/** Pixels to a unit in the picture of the soil, and squares to a unit in the map of what has been dug. */
const SHARP = 56
const CELLS = 8
/** The grass sticks up this far above the ground. */
const GRASS = 0.5

export interface Theme {
  top: string
  bottom: string
  rim: string
  tunnel: string
  speck: string
}
export const themes: Theme[] = [
  { top: '#a96b3f', bottom: '#7d4a35', rim: '#5b3327', tunnel: '#42261f', speck: '#c68a58' },
  { top: '#c0643f', bottom: '#8d3f38', rim: '#692a2c', tunnel: '#4a1f26', speck: '#df8a5c' },
  { top: '#8a6a9c', bottom: '#5a4482', rim: '#42306a', tunnel: '#2c2150', speck: '#a98bbd' },
]

/** The earth. Digging rubs it out, and the map says where that has happened. */
export class Soil {
  private readonly earth = document.createElement('canvas')
  private readonly rim = document.createElement('canvas')
  private readonly dug: Uint8Array
  private readonly rows: number

  constructor(
    readonly depth: number,
    readonly theme: Theme,
    random: Random,
  ) {
    this.rows = Math.ceil(depth * CELLS)
    this.dug = new Uint8Array(WIDTH * CELLS * this.rows)
    for (const canvas of [this.earth, this.rim]) {
      canvas.width = WIDTH * SHARP
      canvas.height = (depth + GRASS) * SHARP
    }
    this.paint(random)
  }

  private pen(canvas: HTMLCanvasElement): Pen {
    const pen = canvas.getContext('2d')!
    pen.setTransform(SHARP, 0, 0, SHARP, 0, GRASS * SHARP)
    return pen
  }

  private paint(random: Random) {
    const { depth, theme } = this
    const under = this.pen(this.rim)
    under.fillStyle = theme.rim
    under.fillRect(0, 0, WIDTH, depth)

    const pen = this.pen(this.earth)
    const shade = pen.createLinearGradient(0, 0, 0, depth)
    shade.addColorStop(0, theme.top)
    shade.addColorStop(1, theme.bottom)
    pen.fillStyle = shade
    pen.fillRect(0, 0, WIDTH, depth)

    // Wavy bands, then lumps and pebbles, so that there's always something going past.
    for (let y = 2; y < depth; y += 2.6) {
      pen.beginPath()
      pen.moveTo(0, y)
      for (let x = 0; x <= WIDTH; x += 0.5) pen.lineTo(x, y + Math.sin(x * 0.9 + y * 3) * 0.3)
      for (let x = WIDTH; x >= 0; x -= 0.5) pen.lineTo(x, y + 1.1 + Math.sin(x * 0.7 + y) * 0.35)
      pen.fillStyle = theme.rim
      pen.globalAlpha = 0.13
      pen.fill()
    }
    for (let i = 0; i < depth * 26; i++) {
      const size = 0.04 + random() * 0.11
      pen.globalAlpha = 0.25 + random() * 0.35
      pen.fillStyle = random() < 0.6 ? theme.speck : theme.rim
      pen.beginPath()
      pen.ellipse(random() * WIDTH, 0.5 + random() * depth, size * 1.4, size, random() * 3, 0, 7)
      pen.fill()
    }
    pen.globalAlpha = 1

    pen.fillStyle = '#4f9e3a'
    pen.fillRect(0, -0.12, WIDTH, 0.5)
    for (let x = 0; x < WIDTH; x += 0.45) {
      pen.beginPath()
      pen.arc(x + 0.22, 0.36, 0.25, 0, Math.PI)
      pen.fill()
    }
    pen.fillStyle = '#7ccf4d'
    pen.fillRect(0, -0.12, WIDTH, 0.26)
    for (let x = 0; x < WIDTH; x += 0.24) {
      pen.beginPath()
      pen.moveTo(x, 0)
      pen.lineTo(x + 0.1 + random() * 0.08, -0.22 - random() * 0.22)
      pen.lineTo(x + 0.24, 0)
      pen.fill()
    }
  }

  private isDug(x: number, y: number) {
    if (y < 0) return true
    const column = Math.floor(x * CELLS)
    const row = Math.floor(y * CELLS)
    return column < 0 || column >= WIDTH * CELLS || row >= this.rows || this.dug[row * WIDTH * CELLS + column] === 1
  }

  /** How much of a circle is still earth, from 0 to 1. */
  packed(x: number, y: number, r: number) {
    let packed = 0
    let all = 0
    for (let dy = -r; dy <= r; dy += 0.17)
      for (let dx = -r; dx <= r; dx += 0.17) {
        if (dx * dx + dy * dy > r * r) continue
        all++
        if (!this.isDug(x + dx, y + dy)) packed++
      }
    return all ? packed / all : 0
  }

  /** Digs a round hole, and says how many squares of earth that moved. */
  dig(x: number, y: number, r: number) {
    let moved = 0
    for (let row = Math.max(0, Math.floor((y - r) * CELLS)); row <= Math.min(this.rows - 1, (y + r) * CELLS); row++)
      for (
        let column = Math.max(0, Math.floor((x - r) * CELLS));
        column <= Math.min(WIDTH * CELLS - 1, (x + r) * CELLS);
        column++
      ) {
        const at = row * WIDTH * CELLS + column
        if (this.dug[at] || Math.hypot((column + 0.5) / CELLS - x, (row + 0.5) / CELLS - y) > r) continue
        this.dug[at] = 1
        moved++
      }
    if (!moved) return 0
    for (const canvas of [this.earth, this.rim]) {
      const pen = this.pen(canvas)
      pen.globalCompositeOperation = 'destination-out'
      pen.beginPath()
      // A little bumpy, like something dug by hand.
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2
        const far = r * (1 + 0.05 * Math.sin(i * 5 + x * 9 + y * 7))
        pen.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far)
      }
      pen.fill()
      pen.globalCompositeOperation = 'source-over'
    }
    return moved
  }

  /** Draws only what's between `top` and `bottom`, which is much quicker than all of it. */
  render(pen: Pen, top: number, bottom: number) {
    const { depth, theme } = this
    const from = Math.max(-GRASS, top - 0.5)
    const to = Math.min(depth, bottom + 0.5)
    if (to <= from) return
    const slice = (canvas: HTMLCanvasElement, lower: number) =>
      pen.drawImage(
        canvas,
        0,
        (from + GRASS) * SHARP,
        WIDTH * SHARP,
        (to - from) * SHARP,
        0,
        from + lower,
        WIDTH,
        to - from,
      )
    pen.fillStyle = theme.tunnel
    pen.fillRect(0, 0, WIDTH, depth)
    // The edge of the earth, a little lower, so that tunnels look deep.
    pen.save()
    pen.beginPath()
    pen.rect(0, 0, WIDTH, depth)
    pen.clip()
    slice(this.rim, 0.14)
    pen.restore()
    slice(this.earth, 0)
  }
}
