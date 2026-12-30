import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Levels } from './levels'
import { deleteEverything, saved } from './storage'

const kept = new Map<string, string>()
/** What was saved, without the mark that says which save it is. */
const read = (key: string) => {
  const save = JSON.parse(kept.get(key) ?? 'null')
  if (save) delete save.mark
  return save
}
/** By name, because positions move when levels are added. */
const highestId = (levels: Levels) => levels.groups().flatMap((group) => group.levels)[levels.highest()].id
/** Another tab, with its own copy of everything. */
const openTab = async () => {
  vi.resetModules()
  return {
    storage: await import('./storage'),
    settings: (await import('./settings')).settings,
    games: (await import('./games')).games,
    bones: await import('./games/bones/progress'),
  }
}

beforeEach(() => {
  kept.clear()
  vi.resetModules()
  vi.stubGlobal('navigator', { language: 'en-GB' })
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => kept.set(key, value),
    clear: () => kept.clear(),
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
    expect(settings.data).toEqual({
      curriculum: 'england',
      year: 'year-1',
      hideTooHard: true,
      sound: false,
      voice: false,
    })
    expect(levels.currentId()).toBe('y1-doubles')
    expect(highestId(levels)).toBe('y1-mixed')
    expect(progress).toMatchObject({ wins: 12, colour: 2, skin: 3, helmet: 3, sword: 4 })

    save({ wins: 13 })
    settings.save({ sound: true })
    expect(read('bridge-bunch')).toMatchObject({ wins: 13, level: 'y1-doubles', towards: 0.4 })
    expect(read('games-settings')).toEqual({
      curriculum: 'england',
      year: 'year-1',
      hideTooHard: true,
      sound: true,
      voice: false,
    })
  })

  it('starts one game again without touching the settings', async () => {
    kept.set('bridge-bunch', JSON.stringify(old))
    const { bridge } = await import('./games/bridge/info')
    bridge.reset()
    expect(read('bridge-bunch')).toMatchObject({ wins: 0, level: null, opened: [], helmet: 0, sword: 0 })
    expect(read('games-settings')).toMatchObject({ sound: false, voice: false })
  })
})

describe('the first visit', () => {
  const visit = async (language: string) => {
    vi.stubGlobal('navigator', { language })
    return (await openTab()).settings
  }

  it.each([
    ['en-US', 'usa'],
    ['en-us', 'usa'],
    ['es-US', 'usa'],
    ['en-GB', 'england'],
    ['en-AU', 'england'],
    ['en', 'england'],
    ['fr-FR', 'england'],
    ['', 'england'],
  ])('starts a browser in "%s" on %s', async (language, curriculum) => {
    expect((await visit(language)).data.curriculum).toBe(curriculum)
  })

  it('starts an American on Kindergarten, and stays there if the browser changes', async () => {
    const first = await visit('en-US')
    const { getYear } = await import('./curriculum')
    expect(getYear(first.data.curriculum, first.data.year).id).toBe('kindergarten')
    expect((await visit('en-GB')).data.curriculum).toBe('usa')
  })
})

describe('clearing', () => {
  const played = { skill: 5, reached: 6, wins: 9, beaten: 6, taught: true, blasted: true, helmet: 2 }
  const look = { colour: 2, skin: 3 }
  const unplayed = { level: null, opened: [], wins: 0, beatenLevels: [], taught: false, blasted: false, helmet: 0 }

  it.each(['knight-bridge', 'skeleton-slash', 'stop-the-bones', 'word-wizard'])(
    'clears %s, but keeps the colour and face, and leaves the rest alone',
    async (id) => {
      const keys = ['bridge-bunch', 'skeleton-slash', 'stop-the-bones', 'word-wizard']
      const before = { curriculum: 'england', fixedStep: null, skill: 2, reached: 3, wins: 4, ...look }
      for (const key of keys) kept.set(key, JSON.stringify(before))
      const { games, settings } = await openTab()
      settings.save({ voice: false })
      games.find((game) => game.id === id)!.reset()

      const mine = id === 'knight-bridge' ? 'bridge-bunch' : id
      expect(read(mine)).toMatchObject({ level: null, opened: [], wins: 0, ...look })
      for (const key of keys.filter((other) => other !== mine)) expect(read(key)).toEqual(before)
      expect(read('games-settings')).toMatchObject({ voice: false })
    },
  )

  it('clears everything, and the same page can save again', async () => {
    kept.set('an-old-game', '{"wins":1}')
    const { storage, settings, bones } = await openTab()
    settings.save({ sound: false })
    bones.save({ ...played, ...look })
    storage.deleteEverything()
    expect(kept.size).toBe(0)
    expect(settings.data.sound).toBe(true)
    expect(bones.progress).toMatchObject({ ...unplayed, colour: 0, skin: 0 })

    bones.save({ wins: 1 })
    expect(read('stop-the-bones')).toMatchObject({ ...unplayed, wins: 1 })
  })

  it('starts empty even when storage is blocked', () => {
    const blocked = () => {
      throw new Error('blocked')
    }
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked, clear: blocked })
    const game = saved('game', { wins: 0 })
    game.save({ wins: 2 })
    deleteEverything()
    expect(game.data.wins).toBe(0)
  })

  // An old save has no mark, and a new one does.
  describe.each(['old', 'new'])('with a game left open in another tab, from an %s save', (kind) => {
    const setUp = async () => {
      if (kind === 'old') kept.set('stop-the-bones', JSON.stringify({ curriculum: 'england', ...played, ...look }))
      const open = await openTab()
      open.bones.save({ ...played, ...look })
      return { open, other: await openTab() }
    }

    it('stays cleared when that tab wins', async () => {
      const { open, other } = await setUp()
      other.bones.resetProgress()
      open.bones.won()
      expect(read('stop-the-bones')).toMatchObject({ ...unplayed, ...look })
      expect(open.bones.progress).toMatchObject(unplayed)
    })

    it('stays cleared when everything has gone', async () => {
      const { open, other } = await setUp()
      other.storage.deleteEverything()
      open.bones.won()
      open.settings.save({ sound: false })
      expect(kept.size).toBe(0)
    })

    it('stays cleared when a new tab has started since', async () => {
      const { open, other } = await setUp()
      other.storage.deleteEverything()
      await openTab()
      open.bones.won()
      expect(read('stop-the-bones')).toMatchObject({ ...unplayed, colour: 0, skin: 0 })
    })

    it('saves what that tab does next', async () => {
      const { open, other } = await setUp()
      other.bones.resetProgress()
      open.bones.won()
      await Promise.resolve()
      open.bones.won()
      expect(read('stop-the-bones')).toMatchObject({ wins: 1, level: 'bones-2', opened: ['bones-1', 'bones-2'] })
    })
  })

  it('tells an open tab at once, so its next win counts from the beginning', async () => {
    const listeners: ((event: { key: string | null }) => void)[] = []
    vi.stubGlobal('addEventListener', (_: string, listener: (typeof listeners)[number]) => listeners.push(listener))
    const open = await openTab()
    open.bones.save({ ...played, ...look })
    vi.stubGlobal('addEventListener', () => {})
    const other = await openTab()
    other.storage.deleteEverything()
    for (const listener of listeners) listener({ key: null })
    expect(open.bones.progress).toMatchObject(unplayed)
    open.bones.won()
    expect(read('stop-the-bones')).toMatchObject({ wins: 1, level: 'bones-2', opened: ['bones-1', 'bones-2'] })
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
    expect(highestId(levels)).toBe('slash-threes-13')
    const first = PRIZES.findIndex(({ level }) => level === 'slash-5')
    expect(beaten()).toEqual(PRIZES.slice(first, first + 8).map(({ level }) => level))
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
