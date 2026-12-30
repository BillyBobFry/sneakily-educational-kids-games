import { beforeEach, expect, it, vi } from 'vitest'

/** A volume that remembers only where it is heading, once it gets there soon enough to seem instant (UX-11). */
class FakeVolume {
  value = 1
  setValueAtTime() {}
  exponentialRampToValueAtTime() {}
  setTargetAtTime(value: number, _start: number, speed: number) {
    // It takes about five times as long as its speed to arrive.
    if (speed * 5 <= 0.1) this.value = value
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
const stopTalking = vi.fn<() => void>()

const canBeHeard = (note: FakeNode) => {
  let at = note
  while (at.to && at.gain.value > 0) at = at.to
  return at === speakers
}

beforeEach(() => {
  started = []
  stopTalking.mockClear()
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
  vi.stubGlobal('window', { speechSynthesis: { cancel: stopTalking } })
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

it('turning sound off stops the voice too', async () => {
  const { setSound } = await import('./shell/page')
  setSound(false)
  expect(stopTalking).toHaveBeenCalledOnce()
})
