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
    expect(read('bridge-bunch')).toMatchObject({ wins: 13, level: 'y1-doubles', towards: 0.4 })
    expect(read('games-settings')).toEqual({ curriculum: 'england', sound: true, voice: false })
  })

  it('starts one game again without touching the settings', async () => {
    kept.set('bridge-bunch', JSON.stringify(old))
    const { bridge } = await import('./games/bridge/info')
    bridge.reset()
    expect(read('bridge-bunch')).toMatchObject({ wins: 0, level: null, opened: [], helmet: 0, sword: 0 })
    expect(read('games-settings')).toMatchObject({ sound: false, voice: false })
  })
})

describe('a save from when levels were kept by position', () => {
  const old = { curriculum: 'england', fixedStep: null, colour: 1, skin: 2 }

  it('keeps the level, wins and prizes in Skeleton Slash', async () => {
    kept.set(
      'skeleton-slash',
      JSON.stringify({ ...old, skill: 2, reached: 8, wins: 20, beaten: 8, helmet: 4, sword: 4 }),
    )
    const { levels, beaten, progress } = await import('./games/slash/progress')
    const { PRIZES, owned } = await import('./games/slash/prizes')
    expect(levels.currentId()).toBe('slash-8')
    expect(levels.highest()).toBe(8)
    expect(beaten()).toEqual(PRIZES.slice(0, 8).map(({ level }) => level))
    expect(owned('helmet', beaten())).toEqual([0, 1, 5, 3, 4])
    expect(progress).toMatchObject({ wins: 20, colour: 1, skin: 2, helmet: 4, sword: 4 })
  })

  it('keeps the level, wins and prizes in Stop the Bones', async () => {
    const more = { skill: 4, reached: 4, wins: 9, beaten: 5, taught: true, blasted: true, helmet: 4 }
    kept.set('stop-the-bones', JSON.stringify({ ...old, ...more }))
    const { levels, beaten, progress } = await import('./games/bones/progress')
    const { owned } = await import('./games/bones/prizes')
    expect(levels.currentId()).toBe('bones-5')
    expect(owned(beaten())).toEqual([0, 1, 7, 6, 5, 4])
    expect(progress).toMatchObject({ wins: 9, taught: true, blasted: true, helmet: 4 })
  })

  it('keeps the level and wins in Word Wizard', async () => {
    kept.set('word-wizard', JSON.stringify({ ...old, skill: 0.8, reached: 0, wins: 3 }))
    const { levels, progress } = await import('./games/wizard/progress')
    expect(levels.currentId()).toBe('y1-first-letter')
    expect(progress).toMatchObject({ wins: 3, towards: 0.8 })
    expect(read('word-wizard')).toMatchObject({ level: 'y1-first-letter', opened: ['y1-first-letter'] })
  })

  it('converts again if a page from before the change saves over it', async () => {
    kept.set('skeleton-slash', JSON.stringify({ ...old, skill: 1, reached: 1, wins: 1, beaten: 1 }))
    const { levels, beaten, save } = await import('./games/slash/progress')
    expect(beaten()).toEqual(['slash-5'])
    kept.set('skeleton-slash', JSON.stringify({ ...old, skill: 2, reached: 2, wins: 2, beaten: 2 }))
    save({ colour: 4 })
    expect(levels.currentId()).toBe('slash-8')
    expect(beaten()).toEqual(['slash-5', 'slash-6'])
  })
})
