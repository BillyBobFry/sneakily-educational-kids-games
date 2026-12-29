import { unlockAudio } from '../audio'
import { dialogIsOpen } from '../ui/dialog'

export interface Steered {
  /** Whether there's anyone to steer right now. */
  active: () => boolean
  /** Where on the canvas the finger or mouse is, or null when it lets go. */
  point: (at: { x: number; y: number } | null) => void
  /** Which way the keys are pushing: -1, 0 or 1 across and down. */
  steer: (x: number, y: number) => void
}

const ways: Record<string, [number, number]> = {
  arrowleft: [-1, 0],
  a: [-1, 0],
  arrowright: [1, 0],
  d: [1, 0],
  arrowup: [0, -1],
  w: [0, -1],
  arrowdown: [0, 1],
  s: [0, 1],
}

/** Steers someone about: hold a finger or mouse where they should go, tap a spot, or use the arrow keys or W, A, S and D. */
export function steerWith(canvas: HTMLCanvasElement, { active, point, steer }: Steered) {
  const at = (e: PointerEvent) => {
    const box = canvas.getBoundingClientRect()
    return { x: e.clientX - box.left, y: e.clientY - box.top }
  }
  let finger: number | null = null
  canvas.addEventListener('pointerdown', (e) => {
    unlockAudio()
    if (!active()) return
    e.preventDefault()
    finger = e.pointerId
    canvas.setPointerCapture(finger)
    point(at(e))
  })
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId === finger) point(at(e))
  })
  for (const end of ['pointerup', 'pointercancel'] as const) {
    canvas.addEventListener(end, (e) => {
      if (e.pointerId !== finger) return
      finger = null
      point(null)
    })
  }

  const held = new Set<string>()
  const push = () => {
    const all = [...held].map((key) => ways[key])
    steer(Math.sign(all.reduce((sum, [x]) => sum + x, 0)), Math.sign(all.reduce((sum, [, y]) => sum + y, 0)))
  }
  addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase()
    if (!(key in ways) || dialogIsOpen() || !active() || e.ctrlKey || e.metaKey || e.altKey) return
    e.preventDefault()
    held.add(key)
    push()
  })
  addEventListener('keyup', (e) => {
    if (held.delete(e.key.toLowerCase())) push()
  })
  addEventListener('blur', () => {
    held.clear()
    push()
  })
}
