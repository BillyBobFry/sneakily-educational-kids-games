interface Move {
  time: number
  length: number
  each?: (t: number) => void
  done: () => void
}

/**
 * Lets a scene be written as a story, one line after another:
 *
 *   await script.run(0.5, (t) => (cat.position.x = t * 3))
 *   await script.wait(0.2)
 *
 * It keeps time with the game, so call `update` for every frame. After `stop`,
 * nothing that was waiting ever carries on, so leaving a scene half way is safe.
 */
export class Script {
  private moves: Move[] = []

  /** Calls `each` with a number going from 0 to 1 over some seconds. */
  run(length: number, each?: (t: number) => void) {
    return new Promise<void>((done) => this.moves.push({ time: 0, length, each, done }))
  }

  wait(length: number) {
    return this.run(length)
  }

  stop() {
    this.moves = []
  }

  update(dt: number) {
    const now = this.moves
    for (const m of now) {
      m.time += dt
      m.each?.(Math.min(1, m.time / m.length))
    }
    // Something above may have stopped the script or added to it.
    if (this.moves !== now) return
    this.moves = now.filter((m) => m.time < m.length)
    for (const m of now) if (m.time >= m.length) m.done()
  }
}

/** Ways to speed up and slow down, from 0 to 1. */
export const ease = {
  in: (t: number) => t * t,
  out: (t: number) => 1 - (1 - t) ** 2,
  both: (t: number) => t * t * (3 - 2 * t),
  /** Goes a little too far, then settles. */
  spring: (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
}

export const mix = (from: number, to: number, t: number) => from + (to - from) * t
/** Up and down again, once. */
export const arc = (t: number) => 4 * t * (1 - t)
