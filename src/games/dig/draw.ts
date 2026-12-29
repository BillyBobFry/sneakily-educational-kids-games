import type { Animal } from './ground'

/** Everything drawn by hand on the canvas. Each one is drawn around 0, 0 and is about 2 units across. */
export type Pen = CanvasRenderingContext2D

const INK = '#3a2233'
const TAU = Math.PI * 2

export function blob(pen: Pen, x: number, y: number, rx: number, ry: number, fill: string, turn = 0, line = 0.08) {
  pen.beginPath()
  pen.ellipse(x, y, rx, ry, turn, 0, TAU)
  pen.fillStyle = fill
  pen.fill()
  if (!line) return
  pen.lineWidth = line
  pen.strokeStyle = INK
  pen.stroke()
}

function shape(pen: Pen, points: [number, number][], fill: string, line = 0.08) {
  pen.beginPath()
  points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)))
  pen.closePath()
  pen.fillStyle = fill
  pen.fill()
  pen.lineJoin = 'round'
  pen.lineWidth = line
  pen.strokeStyle = INK
  pen.stroke()
}

function stroke(pen: Pen, path: () => void, width: number, colour = INK) {
  pen.beginPath()
  path()
  pen.lineCap = 'round'
  pen.lineJoin = 'round'
  pen.lineWidth = width
  pen.strokeStyle = colour
  pen.stroke()
}

export function box(pen: Pen, x: number, y: number, w: number, h: number, r: number, fill: string, line = 0.08) {
  pen.beginPath()
  pen.roundRect(x, y, w, h, r)
  pen.fillStyle = fill
  pen.fill()
  if (!line) return
  pen.lineWidth = line
  pen.strokeStyle = INK
  pen.stroke()
}

export function text(pen: Pen, words: string, size: number, fill: string, outline = 0, edge = INK) {
  pen.font = `800 ${size}px "Baloo 2", sans-serif`
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  if (outline) {
    pen.lineJoin = 'round'
    pen.lineWidth = outline
    pen.strokeStyle = edge
    pen.strokeText(words, 0, size * 0.06)
  }
  pen.fillStyle = fill
  pen.fillText(words, 0, size * 0.06)
}

export interface DogPose {
  time: number
  /** How fast it's going, from 0 to 1. */
  effort: number
  digging: boolean
  mood: 'happy' | 'asleep' | 'dizzy' | 'yuck'
  /** Black with soot after a bang. */
  sooty: boolean
  puppy?: boolean
}

/** Side on, facing right. */
export function drawDog(pen: Pen, { time, effort, digging, mood, sooty, puppy }: DogPose) {
  const coat = sooty ? '#5d5560' : puppy ? '#fff3df' : '#f4b266'
  const light = sooty ? '#8d8590' : puppy ? '#ffffff' : '#ffe6c2'
  const dark = sooty ? '#3f3844' : puppy ? '#c98b5a' : '#9c5a34'
  const beat = time * (digging ? 26 : 17)
  const swing = Math.sin(beat) * 0.3 * effort
  const bob = Math.abs(Math.sin(beat / 2)) * 0.07 * effort + Math.sin(time * 3) * 0.02
  pen.save()
  pen.translate(0, -bob)

  const wag = Math.sin(time * (mood === 'asleep' ? 1 : 14)) * (mood === 'asleep' ? 0.05 : 0.35)
  const tail = () => {
    pen.moveTo(-0.72, -0.02)
    pen.quadraticCurveTo(-1.1, -0.1, -1.1 + wag * 0.3, -0.55 + Math.abs(wag) * 0.2)
  }
  stroke(pen, tail, 0.32)
  stroke(pen, tail, 0.18, coat)

  // The two legs behind, the body, then the two in front.
  const leg = (x: number, move: number, fill: string) =>
    blob(pen, x + move, 0.62 - Math.abs(move) * 0.3, 0.17, 0.26, fill)
  leg(-0.5, -swing, dark)
  leg(0.3, swing, dark)
  blob(pen, -0.15, 0.13, 0.78, 0.5, coat)
  blob(pen, -0.12, 0.32, 0.52, 0.24, light, 0, 0)
  blob(pen, -0.38, -0.06, 0.26, 0.2, dark, -0.3, 0)
  leg(-0.36, swing, coat)

  stroke(pen, () => pen.arc(0.3, -0.08, 0.42, 0.25, 1.75), 0.26)
  stroke(pen, () => pen.arc(0.3, -0.08, 0.42, 0.25, 1.75), 0.14, puppy ? '#3f8fe0' : '#e63950')
  blob(pen, 0.36, 0.42, 0.1, 0.1, '#ffd23f', 0, 0.05)

  const nod = digging ? Math.sin(beat) * 0.06 : 0
  pen.save()
  pen.translate(0.48, -0.3 + nod)
  blob(pen, 0, 0, 0.55, 0.5, coat)
  blob(pen, 0.42, 0.16, 0.36, 0.26, light)
  blob(pen, 0.74, 0.04, 0.12, 0.1, INK, 0, 0)
  blob(pen, 0.14, -0.12, 0.2, 0.22, dark, 0, 0)
  if (mood === 'asleep') stroke(pen, () => pen.arc(0.16, -0.12, 0.11, 0.2, Math.PI - 0.2), 0.07)
  else if (mood === 'dizzy') {
    stroke(
      pen,
      () => {
        for (let a = 0; a < 11; a += 0.4)
          pen.lineTo(0.16 + Math.cos(a + time * 9) * a * 0.016, -0.12 + Math.sin(a + time * 9) * a * 0.016)
      },
      0.05,
      '#fff',
    )
  } else if (mood === 'yuck')
    stroke(pen, () => (pen.moveTo(0.05, -0.2), pen.lineTo(0.25, -0.12), pen.lineTo(0.05, -0.04)), 0.07, '#fff')
  else {
    blob(pen, 0.17, -0.13, 0.13, 0.15, '#fff', 0, 0.04)
    // A blink now and then.
    if (time % 3.4 > 0.12) blob(pen, 0.21, -0.12, 0.07, 0.09, INK, 0, 0)
  }
  if (mood === 'happy' && !digging) {
    blob(pen, 0.42, 0.4 + Math.sin(time * 9) * 0.02, 0.1, 0.16, '#ff7a8c', 0.1, 0.05)
  }
  stroke(pen, () => pen.arc(0.5, 0.12, 0.2, 0.3, 2.1), 0.06)
  blob(pen, -0.22, -0.05 + Math.sin(beat) * 0.04 * effort, 0.18, 0.4, dark, 0.35 + swing * 0.5)
  pen.restore()

  // Paws go round and round in front of the nose while digging.
  if (digging) {
    for (const half of [0, Math.PI]) {
      const a = beat + half
      blob(pen, 0.92 + Math.cos(a) * 0.2, 0.42 + Math.sin(a) * 0.24, 0.2, 0.16, coat, a * 0.3)
    }
  } else leg(0.46, -swing, coat)
  pen.restore()
}

interface AnimalLook {
  coat: string
  light: string
  ears: 'points' | 'round' | 'folded' | 'none'
  inner: string
}

const looks: Record<Animal, AnimalLook> = {
  cat: { coat: '#8c93b8', light: '#dfe3f5', ears: 'points', inner: '#ffb3c4' },
  pig: { coat: '#ffa9bd', light: '#ffd2dc', ears: 'folded', inner: '#f0809b' },
  hen: { coat: '#ffffff', light: '#fff3cf', ears: 'none', inner: '#e63950' },
  fox: { coat: '#f58233', light: '#fff4e6', ears: 'points', inner: '#5b2f2a' },
  rat: { coat: '#b59a8c', light: '#f0dfd4', ears: 'round', inner: '#ffb3c4' },
  bat: { coat: '#7a5bb5', light: '#c9b3f0', ears: 'points', inner: '#e79ad0' },
}

/** Facing us. `happy` jumps about with its arms up. */
export function drawAnimal(pen: Pen, kind: Animal, time: number, happy: boolean) {
  const { coat, light, ears, inner } = looks[kind]
  const wave = Math.sin(time * (happy ? 14 : 3))
  pen.save()
  pen.translate(0, happy ? -Math.abs(Math.sin(time * 7)) * 0.3 : 0)

  if (kind === 'bat' || kind === 'hen') {
    for (const side of [-1, 1]) {
      pen.save()
      pen.scale(side, 1)
      pen.translate(0.45, 0.4)
      pen.rotate(happy ? -0.5 + wave * 0.5 : wave * 0.08)
      if (kind === 'bat') {
        const wing: [number, number][] = [[0, -0.15], [0.55, -0.5], [1.05, -0.1], [0.8, 0], [0.75, 0.3], [0.45, 0.15], [0.25, 0.4], [0, 0.3]] // prettier-ignore
        shape(pen, wing, '#5d4297')
      } else blob(pen, 0.2, 0.08, 0.34, 0.22, light, 0.3)
      pen.restore()
    }
  } else {
    const tail = () => {
      pen.moveTo(0.4, 0.75)
      pen.quadraticCurveTo(1.05, 0.8, 0.95, 0.2 + wave * 0.1)
    }
    const wide = kind === 'fox' ? 0.36 : kind === 'rat' ? 0.1 : 0.18
    stroke(pen, tail, wide + 0.14)
    stroke(pen, tail, wide, kind === 'rat' ? '#ffb3c4' : coat)
  }

  blob(pen, 0, 0.55, 0.52, 0.45, coat)
  blob(pen, 0, 0.6, 0.32, 0.32, light, 0, 0)
  const foot = kind === 'hen' ? '#ffa81f' : coat
  blob(pen, -0.25, 0.97, 0.18, 0.1, foot)
  blob(pen, 0.25, 0.97, 0.18, 0.1, foot)
  if (kind !== 'bat' && kind !== 'hen') {
    for (const side of [-1, 1])
      blob(pen, side * 0.5, happy ? 0.2 + wave * side * 0.1 : 0.5, 0.13, 0.22, coat, side * (happy ? 0.6 : -0.3))
  }

  for (const side of ears === 'none' ? [] : [-1, 1]) {
    if (ears === 'round') {
      blob(pen, side * 0.52, -0.62, 0.32, 0.32, coat)
      blob(pen, side * 0.52, -0.62, 0.18, 0.18, inner, 0, 0)
    } else {
      const top = kind === 'bat' ? -1.15 : -0.98
      shape(pen, [[side * 0.12, -0.6], [side * 0.62, -0.32], [side * 0.6, top]], coat) // prettier-ignore
      if (ears === 'folded') shape(pen, [[side * 0.3, -0.72], [side * 0.62, -0.9], [side * 0.6, -0.5]], inner) // prettier-ignore
      else shape(pen, [[side * 0.32, -0.6], [side * 0.54, -0.5], [side * 0.54, top + 0.22]], inner, 0) // prettier-ignore
    }
  }
  if (kind === 'hen') for (const x of [-0.18, 0, 0.18]) blob(pen, x, -0.78 + Math.abs(x) * 0.4, 0.13, 0.18, inner)

  blob(pen, 0, -0.18, 0.66, 0.56, coat)
  if (kind === 'fox' || kind === 'cat' || kind === 'rat') {
    for (const side of [-1, 1]) blob(pen, side * 0.26, 0.1, 0.32, 0.2, light, side * -0.25, 0)
  }
  for (const side of [-1, 1]) {
    if (happy) stroke(pen, () => pen.arc(side * 0.28, -0.2, 0.12, Math.PI, TAU), 0.08)
    else {
      blob(pen, side * 0.28, -0.24, 0.15, 0.17, '#fff', 0, 0.05)
      blob(pen, side * 0.28 + Math.sin(time) * 0.03, -0.21, 0.08, 0.1, INK, 0, 0)
    }
  }
  if (kind === 'hen') {
    blob(pen, 0, 0.24, 0.1, 0.15, inner)
    shape(pen, [[-0.17, 0], [0.17, 0], [0, 0.24]], '#ffa81f') // prettier-ignore
  } else if (kind === 'pig') {
    blob(pen, 0, 0.05, 0.28, 0.2, inner)
    for (const side of [-1, 1]) blob(pen, side * 0.1, 0.05, 0.05, 0.08, INK, 0, 0)
  } else {
    blob(pen, 0, 0, 0.09, 0.07, kind === 'cat' ? '#ff7a9c' : INK, 0, 0)
    stroke(
      pen,
      () => (
        pen.moveTo(-0.14, 0.13),
        pen.quadraticCurveTo(-0.05, 0.22, 0, 0.1),
        pen.quadraticCurveTo(0.05, 0.22, 0.14, 0.13)
      ),
      0.05,
    )
    if (kind === 'bat') for (const side of [-1, 1]) shape(pen, [[side * 0.05, 0.16], [side * 0.15, 0.15], [side * 0.1, 0.3]], '#fff', 0.03) // prettier-ignore
    if (kind === 'rat') box(pen, -0.07, 0.17, 0.14, 0.14, 0.03, '#fff', 0.04)
    if (kind === 'cat' || kind === 'rat')
      for (const side of [-1, 1])
        for (const tilt of [-0.06, 0.06])
          stroke(pen, () => (pen.moveTo(side * 0.38, 0.06 + tilt), pen.lineTo(side * 0.8, 0.02 + tilt * 2.4)), 0.035)
  }
  pen.restore()
}

export function drawBone(pen: Pen, size: number, turn: number) {
  pen.save()
  pen.rotate(turn)
  pen.scale(size, size)
  const outline = (grow: number, fill: string) => {
    pen.beginPath()
    for (const [x, y] of [
      [-0.62, -0.24],
      [-0.62, 0.24],
      [0.62, -0.24],
      [0.62, 0.24],
    ]) {
      // prettier-ignore
      pen.moveTo(x, y)
      pen.arc(x, y, 0.32 + grow, 0, TAU)
    }
    pen.rect(-0.62, -0.2 - grow, 1.24, 0.4 + grow * 2)
    pen.fillStyle = fill
    pen.fill()
  }
  outline(0.13, INK)
  outline(0, '#fffaf0')
  pen.restore()
}

export function drawCrate(pen: Pen, word: string, w: number, h: number, press: number, legs: number, time: number) {
  if (legs > 0) {
    const step = Math.sin(time * 24) * 0.28
    for (const side of [-1, 1]) {
      const x = side * w * 0.45
      stroke(pen, () => (pen.moveTo(x, h - 0.1), pen.lineTo(x + step * side, h + 0.42 * legs)), 0.16)
      blob(pen, x + step * side + 0.08, h + 0.45 * legs, 0.2, 0.11, '#e63950')
    }
  }
  box(pen, -w, -h, w * 2, h * 2, 0.16, '#d9964c', 0.1)
  box(pen, -w + 0.12, -h + 0.12, w * 2 - 0.24, h * 2 - 0.24, 0.08, '#fbe3b4', 0.05)
  for (const x of [-1, 1]) for (const y of [-1, 1]) blob(pen, x * (w - 0.14), y * (h - 0.14), 0.05, 0.05, INK, 0, 0)
  // As big as fits, whatever the word.
  pen.font = '800 1px "Baloo 2", sans-serif'
  text(pen, word, Math.min(0.92, (w * 2 - 0.55) / pen.measureText(word).width), INK)
  if (press > 0.15) {
    stroke(
      pen,
      () => {
        pen.moveTo(-w * 0.5, -h)
        pen.lineTo(-w * 0.36, -h + 0.34 * press)
        pen.lineTo(-w * 0.52, -h + 0.7 * press)
        pen.moveTo(w * 0.6, h)
        pen.lineTo(w * 0.44, h - 0.36 * press)
        pen.lineTo(w * 0.62, h - 0.7 * press)
      },
      0.06,
    )
  }
}

export function drawLetter(pen: Pen, letter: string, size: number, time: number) {
  pen.save()
  pen.rotate(Math.sin(time * 2) * 0.06)
  pen.scale(size, size)
  box(pen, -0.55, -0.5, 1.1, 1.12, 0.22, '#b9a6e8', 0.1)
  box(pen, -0.55, -0.58, 1.1, 1.06, 0.22, '#ffffff', 0.08)
  text(pen, letter, 1.05, INK)
  pen.restore()
}

export function drawRock(pen: Pen, r: number, seed: number) {
  const points: [number, number][] = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * TAU + seed
    const far = r * (0.92 + 0.12 * Math.sin(seed * 7 + i * 2.3))
    return [Math.cos(a) * far, Math.sin(a) * far * 0.94]
  })
  shape(pen, points, '#8f8ba3', 0.1)
  blob(pen, -r * 0.25, -r * 0.35, r * 0.4, r * 0.24, '#b7b3c9', -0.4, 0)
  // The end of a bone, poking out.
  pen.save()
  pen.translate(r * 0.3, r * 0.25)
  drawBone(pen, 0.26, 0.6)
  pen.restore()
}
