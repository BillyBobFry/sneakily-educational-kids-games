import { beforeEach, expect, it, vi } from 'vitest'

/** A volume that remembers only where it is heading. */
class FakeVolume {
  value = 1
  setValueAtTime() {}
  exponentialRampToValueAtTime() {}
  setTargetAtTime(value: number) {
    this.value = value
  }
}
class FakeNode {
  gain = new FakeVolume()
  frequency = new FakeVolume()
  to: FakeNode | null = null
  connect(to: FakeNode) {
    this.to = to
    return to
  }
  start() {
    started.push(this)
  }
  stop() {}
}
const speakers = new FakeNode()
/** Every note that has been played, or is waiting its turn. */
let started: FakeNode[] = []

const canBeHeard = (note: FakeNode) => {
  let at = note
  while (at.to && at.gain.value > 0) at = at.to
  return at === speakers
}

beforeEach(() => {
  started = []
  vi.resetModules()
  vi.stubGlobal(
    'AudioContext',
    class {
      state = 'running'
      currentTime = 0
      destination = speakers
      createGain = () => new FakeNode()
      createOscillator = () => new FakeNode()
    },
  )
  vi.stubGlobal('window', {})
})

it('turning sound off stops a tune that has already started, and it stays stopped', async () => {
  const { sfx, unlockAudio } = await import('./audio')
  const { setSound } = await import('./shell/page')
  unlockAudio()
  sfx.win()
  const tune = [...started]
  expect(tune.length).toBeGreaterThan(1)
  expect(tune.every(canBeHeard)).toBe(true)

  setSound(false)
  expect(tune.some(canBeHeard)).toBe(false)

  setSound(true)
  sfx.star(0)
  expect(tune.some(canBeHeard)).toBe(false)
  expect(canBeHeard(started.at(-1)!)).toBe(true)
})
