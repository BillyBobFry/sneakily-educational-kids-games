import { beforeEach, describe, expect, it } from 'vitest'
import { createBeaten, createLevels, firstLevel, noneBeaten, type LevelProgress } from './levels'
import { settings } from './settings'
import { saved } from './storage'

const order = ['a', 'b', 'c', 'd', 'e']
const five = order.map((id) => ({ id, label: id }))

describe('levels', () => {
  let store = saved<LevelProgress>('test', firstLevel)
  let levels = createLevels(store, () => [{ label: 'Year 1', levels: five }], order)
  beforeEach(() => {
    settings.save({ curriculum: 'england' })
    store = saved<LevelProgress>('test', firstLevel)
    levels = createLevels(store, () => [{ label: 'Year 1', levels: five }], order)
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
    const other = createLevels(saved<LevelProgress>('other', firstLevel), () => [{ label: 'Year 1', levels: five }])
    levels.won(3, 0)
    levels.won(3, 0)
    expect(levels.current()).toBe(1)
    expect(other.current()).toBe(0)
  })

  it('starts again when the curriculum changes', () => {
    store.save({ skill: 3, reached: 4 })
    settings.save({ curriculum: 'somewhere-else' })
    expect(levels.current()).toBe(0)
    expect(levels.highest()).toBe(0)
  })
})

describe('levels that change', () => {
  /** A game whose list of levels can be swapped, as when levels are added or a school year is chosen. */
  function game(first: Partial<LevelProgress> = {}) {
    settings.save({ curriculum: 'england' })
    const store = saved('test', { ...firstLevel, ...noneBeaten, ...first })
    let ids = order
    const levels = createLevels(store, () => [{ label: '', levels: ids.map((id) => ({ id, label: id })) }], order)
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
