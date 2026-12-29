import { beforeEach, describe, expect, it, vi } from 'vitest'
import { saved } from './storage'

const kept = new Map<string, string>()
const read = (key: string) => JSON.parse(kept.get(key) ?? 'null')

beforeEach(() => {
  kept.clear()
  vi.resetModules()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => kept.set(key, value),
  })
})

describe('saving', () => {
  it('keeps what another page has saved in the meantime', () => {
    const one = saved('game', { wins: 0, colour: 0 })
    const two = saved('game', { wins: 0, colour: 0 })
    two.save({ wins: 5 })
    one.save({ colour: 3 })
    expect(read('game')).toEqual({ wins: 5, colour: 3 })
  })

  it('starts again from a damaged save', () => {
    kept.set('game', '{"wins":')
    expect(saved('game', { wins: 0 }).data).toEqual({ wins: 0 })
  })

  it('still works when nothing can be saved', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {
        throw new Error('blocked')
      },
    })
    const game = saved('game', { wins: 0 })
    game.save({ wins: 2 })
    expect(game.data.wins).toBe(2)
  })
})

describe('a save from before settings and progress were separate', () => {
  const old = {
    curriculum: 'england',
    skill: 3.4,
    reached: 4,
    fixedStep: null,
    wins: 12,
    colour: 2,
    skin: 3,
    helmet: 3,
    sword: 4,
    sound: false,
    voice: false,
  }

  it('keeps every setting, level and piece of gear', async () => {
    kept.set('bridge-bunch', JSON.stringify(old))
    const { settings } = await import('./settings')
    const { progress, levels, save } = await import('./games/bridge/progress')
    expect(settings.data).toEqual({ curriculum: 'england', sound: false, voice: false })
    expect(levels.current()).toBe(3)
    expect(levels.highest()).toBe(4)
    expect(progress).toMatchObject({ wins: 12, colour: 2, skin: 3, helmet: 3, sword: 4 })

    save({ wins: 13 })
    settings.save({ sound: true })
    expect(read('bridge-bunch')).toMatchObject({ wins: 13, skill: 3.4 })
    expect(read('games-settings')).toEqual({ curriculum: 'england', sound: true, voice: false })
  })

  it('starts one game again without touching the settings', async () => {
    kept.set('bridge-bunch', JSON.stringify(old))
    const { bridge } = await import('./games/bridge/info')
    bridge.reset()
    expect(read('bridge-bunch')).toMatchObject({ wins: 0, skill: 0, reached: 0, helmet: 0, sword: 0 })
    expect(read('games-settings')).toMatchObject({ sound: false, voice: false })
  })
})
