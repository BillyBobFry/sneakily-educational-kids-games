import { beforeEach, describe, expect, it } from 'vitest'
import { createBeaten, createLevels, firstLevel, noneBeaten, type LevelProgress } from './levels'
import { settings } from './settings'
import { saved } from './storage'

const order = ['a', 'b', 'c', 'd', 'e']
const five = order.map((id) => ({ id, label: id }))

describe('levels', () => {
  let store = saved<LevelProgress>('test', firstLevel)
  let levels = createLevels(store, () => [{ id: 'year-1', label: 'Year 1', levels: five }], order)
  beforeEach(() => {
    settings.save({ curriculum: 'england', year: 'year-1' })
    store = saved<LevelProgress>('test', firstLevel)
    levels = createLevels(store, () => [{ id: 'year-1', label: 'Year 1', levels: five }], order)
  })

  it('starts at the first level with the rest locked', () => {
    expect(levels.current()).toBe(0)
    expect(levels.highest()).toBe(0)
    levels.choose(1)
    expect(levels.current()).toBe(0)
  })

  it('moves up after two perfect wins, and says so once', () => {
    expect(levels.won(3, 0)).toBe(false)
    expect(levels.won(3, 0)).toBe(true)
    expect(levels.current()).toBe(1)
    expect(levels.won(3, 0)).toBe(false)
  })

  it('stops at the last level', () => {
    for (let i = 0; i < 50; i++) levels.won(3, 0)
    expect(levels.current()).toBe(levels.count() - 1)
    expect(levels.won(3, 0)).toBe(false)
  })

  it('never drops a level for losing', () => {
    store.save({ skill: 2.2, reached: 2 })
    for (let i = 0; i < 10; i++) levels.lost()
    expect(levels.current()).toBe(2)
  })

  it('lets you go back to an earlier level and return', () => {
    store.save({ skill: 4.3 })
    levels.choose(1)
    expect(levels.current()).toBe(1)
    expect(levels.highest()).toBe(4)
    levels.won(3, 0)
    levels.won(3, 0)
    expect(levels.current()).toBe(2)
    expect(levels.highest()).toBe(4)
    levels.choose(4)
    expect(levels.current()).toBe(4)
  })

  it('stays put when a grown-up has fixed the level', () => {
    store.save({ skill: 3 })
    levels.fix('b')
    expect(levels.current()).toBe(1)
    levels.choose(0)
    expect(levels.won(3, 0)).toBe(false)
    expect(levels.current()).toBe(1)
    levels.fix(null)
    expect(levels.current()).toBe(3)
  })

  it('keeps each game separate', () => {
    const other = createLevels(saved<LevelProgress>('other', firstLevel), () => [
      { id: 'year-1', label: 'Year 1', levels: five },
    ])
    levels.won(3, 0)
    levels.won(3, 0)
    expect(levels.current()).toBe(1)
    expect(other.current()).toBe(0)
  })
})

describe('levels that change', () => {
  /** A game whose list of levels can be swapped, as when levels are added or a school year is chosen. */
  function game(first: Partial<LevelProgress> = {}) {
    settings.save({ curriculum: 'england', year: 'year-1' })
    const store = saved('test', { ...firstLevel, ...noneBeaten, ...first })
    let ids = order
    const levels = createLevels(
      store,
      () => [{ id: 'year-1', label: '', levels: ids.map((id) => ({ id, label: id })) }],
      order,
    )
    const beaten = createBeaten(store, levels, order)
    return { store, levels, beaten, list: (...now: string[]) => (ids = now) }
  }

  it('turns positions in an old save into names', () => {
    const { store, levels } = game({ skill: 1.4, reached: 3 })
    expect(levels.currentId()).toBe('b')
    expect(levels.highest()).toBe(3)
    expect(store.data).toMatchObject({
      level: 'b',
      towards: 0.4,
      opened: ['a', 'b', 'c', 'd'],
      skill: null,
      reached: null,
    })
  })

  it('reads every old position as the same level, even when levels were added first', () => {
    for (let at = 0; at < order.length; at++)
      for (let reached = at; reached < order.length; reached++) {
        const { levels, list } = game({ skill: at + 0.5, reached })
        list('r1', 'r2', 'a', 'b', 'new', 'c', 'd', 'e')
        expect(levels.currentId()).toBe(order[at])
        expect(levels.groups()[0].levels[levels.highest()].id).toBe(order[reached])
      }
  })

  it('reads an old save from the end of the levels', () => {
    const { levels, list } = game({ skill: 4.99, reached: 4 })
    expect(levels.currentId()).toBe('e')
    list(...order, 'f')
    expect(levels.won(3, 0)).toBe(true)
    expect(levels.currentId()).toBe('f')
  })

  it('counts an old save past the end as the last level', () => {
    const { levels } = game({ skill: 9.2, reached: 9 })
    expect(levels.currentId()).toBe('e')
    expect(levels.highest()).toBe(4)
  })

  it('stays on the same level when others are added before it', () => {
    const { levels, list } = game()
    for (let i = 0; i < 4; i++) levels.won(3, 0)
    expect(levels.currentId()).toBe('c')
    list('r1', 'r2', ...order)
    expect(levels.currentId()).toBe('c')
    expect(levels.highest()).toBe(4)
    levels.choose(0)
    expect(levels.currentId()).toBe('r1')
    expect(levels.highest()).toBe(4)
  })

  it('never loses the highest level by playing a shorter list', () => {
    const { levels, list } = game({ skill: 4, reached: 4 })
    list('a', 'b')
    expect(levels.current()).toBe(1)
    levels.choose(0)
    levels.lost()
    levels.won(3, 0)
    levels.won(3, 0)
    list(...order)
    expect(levels.highest()).toBe(4)
  })

  it('goes to the nearest level they had when theirs has gone, and can still move up', () => {
    const { levels, list } = game({ skill: 2.9, reached: 2 })
    expect(levels.currentId()).toBe('c')
    list('a', 'b', 'd', 'e')
    expect(levels.currentId()).toBe('b')
    expect(levels.won(3, 0)).toBe(false)
    expect(levels.won(3, 0)).toBe(true)
    expect(levels.currentId()).toBe('d')
  })

  it('starts at the first level when none of theirs are left', () => {
    const { levels, list } = game({ skill: 2, reached: 2 })
    expect(levels.currentId()).toBe('c')
    list('x', 'y')
    expect(levels.currentId()).toBe('x')
    expect(levels.highest()).toBe(0)
  })

  it('lets them move up when the fixed level has gone, and fixes it again if it comes back', () => {
    const { levels, list } = game({ fixedStep: 'd' })
    expect(levels.currentId()).toBe('d')
    list('a', 'b', 'c')
    expect(levels.fixed()).toBe(null)
    expect(levels.canChoose()).toBe(true)
    levels.won(3, 0)
    expect(levels.won(3, 0)).toBe(true)
    list(...order)
    expect(levels.fixed()).toBe('d')
  })

  it('keeps every prize from an old save, and gives none for levels added since', () => {
    const { beaten, levels, list } = game({ skill: 1, reached: 3 })
    list('r1', 'r2', ...order)
    expect(beaten.all()).toEqual(['a', 'b', 'c'])
    levels.choose(0)
    expect(beaten.add()).toBe(true)
    expect(beaten.add()).toBe(false)
    expect(beaten.all()).toEqual(['a', 'b', 'c', 'r1'])
  })

  it('keeps the prize for the last level, which opened nothing after it', () => {
    const { store, beaten } = game({ skill: 4, reached: 4 })
    store.save({ beaten: 5 })
    expect(beaten.all()).toEqual(order)
  })
})

describe('school years', () => {
  const step = (id: string) => ({ id, label: id })
  const years = [
    { id: 'year-1', label: 'Year 1', levels: ['a', 'b', 'c'].map(step) },
    { id: 'year-2', label: 'Year 2', levels: ['d', 'e'].map(step) },
  ]
  function game(first: Partial<LevelProgress> = {}, groups = years) {
    settings.save({ curriculum: 'england', year: 'year-1' })
    const store = saved('test', { ...firstLevel, ...noneBeaten, ...first })
    const levels = createLevels(store, () => groups, order)
    return { store, levels, beaten: createBeaten(store, levels, order) }
  }
  const setYear = (year: string) => settings.save({ year })

  it('starts at the first level of the year, with easier ones open and harder ones locked', () => {
    const { levels } = game()
    setYear('year-2')
    expect(levels.currentId()).toBe('d')
    expect(levels.highest()).toBe(3)
    levels.choose(4)
    expect(levels.currentId()).toBe('d')
    levels.choose(1)
    expect(levels.currentId()).toBe('b')
    levels.choose(3)
    expect(levels.currentId()).toBe('d')
  })

  it('moves a child forward, and starts that level from the beginning', () => {
    const { levels } = game({ level: 'b', towards: 0.9, opened: ['a', 'b'] })
    setYear('year-2')
    expect(levels.won(3, 0)).toBe(false)
    expect(levels.won(3, 0)).toBe(true)
    expect(levels.currentId()).toBe('e')
  })

  it('never moves a child back, or away from a level they chose', () => {
    const { levels } = game({ level: 'e', opened: order })
    expect(levels.currentId()).toBe('e')
    setYear('year-2')
    expect(levels.currentId()).toBe('e')
    levels.choose(0)
    setYear('year-1')
    setYear('year-2')
    expect(levels.currentId()).toBe('a')
    expect(levels.highest()).toBe(4)
  })

  it('changes nothing if the year is put back before they play', () => {
    const { levels, store } = game({ level: 'b', towards: 0.5, opened: ['a', 'b'] })
    const before = { ...store.data }
    setYear('year-2')
    expect(levels.highest()).toBe(3)
    setYear('year-1')
    expect(levels.currentId()).toBe('b')
    expect(levels.highest()).toBe(1)
    expect(store.data).toEqual(before)
  })

  it('keeps what they reached if the year is put back after they play', () => {
    const { levels } = game()
    setYear('year-2')
    levels.lost()
    setYear('year-1')
    expect(levels.currentId()).toBe('d')
    expect(levels.highest()).toBe(3)
  })

  it('leaves a level that a grown-up has fixed alone', () => {
    const { levels } = game()
    levels.fix('b')
    setYear('year-2')
    expect(levels.currentId()).toBe('b')
    levels.fix(null)
    expect(levels.currentId()).toBe('d')
  })

  it('uses the last level before the year if the game has none for it', () => {
    const { levels } = game({}, [years[0], { ...years[1], levels: [] }])
    setYear('year-2')
    expect(levels.currentId()).toBe('c')
    const { levels: single } = game({}, [
      { ...years[0], levels: [step('a')] },
      { ...years[1], levels: [] },
    ])
    setYear('year-2')
    expect(single.currentId()).toBe('a')
    expect(single.won(3, 0)).toBe(false)
  })

  it('gives no prizes for levels it skips, and still gives them for going back', () => {
    const { levels, beaten } = game()
    setYear('year-2')
    levels.choose(0)
    levels.choose(3)
    expect(beaten.all()).toEqual([])
    expect(beaten.add()).toBe(true)
    levels.choose(0)
    expect(beaten.add()).toBe(true)
    expect(beaten.all()).toEqual(['d', 'a'])
  })

  it('keeps prizes from an old save, but none for levels skipped since', () => {
    const { levels, beaten } = game({ skill: 1, reached: 2 })
    setYear('year-2')
    levels.lost()
    expect(levels.currentId()).toBe('d')
    expect(beaten.all()).toEqual(['a', 'b'])
  })
})

describe('changing curriculum', () => {
  it('starts afresh in the new one, and carries on where they were in the old one', () => {
    settings.save({ curriculum: 'england', year: 'year-1' })
    const lists: Record<string, string[]> = { england: order, elsewhere: ['x', 'y', 'z'] }
    const levels = createLevels(saved('test', { ...firstLevel, level: 'd', opened: order.slice(0, 4) }), (id) => [
      { id: 'year-1', label: '', levels: lists[id].map((level) => ({ id: level, label: level })) },
    ])
    settings.save({ curriculum: 'elsewhere' })
    expect(levels.currentId()).toBe('x')
    expect(levels.highest()).toBe(0)
    settings.save({ curriculum: 'england' })
    expect(levels.currentId()).toBe('d')

    settings.save({ curriculum: 'elsewhere' })
    levels.moveUp()
    expect(levels.currentId()).toBe('y')
    settings.save({ curriculum: 'england' })
    expect(levels.currentId()).toBe('d')
    expect(levels.highest()).toBe(3)
    settings.save({ curriculum: 'elsewhere' })
    expect(levels.currentId()).toBe('y')
  })

  it('keeps their place and their prizes when both countries have the level', () => {
    settings.save({ curriculum: 'england', year: 'year-1' })
    // The other country teaches c and d in the other order, with a level of its own between them.
    const lists: Record<string, string[]> = { england: order, elsewhere: ['a', 'd', 'x', 'c'] }
    const store = saved('test', { ...firstLevel, ...noneBeaten, level: 'c', towards: 0.5, opened: ['a', 'b', 'c'] })
    const levels = createLevels(store, (id) => [
      { id: 'year-1', label: '', levels: lists[id].map((level) => ({ id: level, label: level })) },
    ])
    const beaten = createBeaten(store, levels, order)
    beaten.add()
    settings.save({ curriculum: 'elsewhere' })
    expect(levels.currentId()).toBe('c')
    expect(levels.highest()).toBe(3)
    expect(beaten.add()).toBe(false)

    levels.choose(1)
    settings.save({ curriculum: 'england' })
    expect(levels.currentId()).toBe('d')
    expect(beaten.all()).toEqual(['c'])
  })
})
