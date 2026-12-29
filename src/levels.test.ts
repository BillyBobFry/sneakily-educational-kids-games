import { beforeEach, describe, expect, it } from 'vitest'
import { createLevels, firstLevel, type LevelProgress } from './levels'
import { settings } from './settings'
import { saved } from './storage'

const five = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, label: id }))

describe('levels', () => {
  let store = saved<LevelProgress>('test', firstLevel)
  let levels = createLevels(store, () => [{ label: 'Year 1', levels: five }])
  beforeEach(() => {
    settings.save({ curriculum: 'england' })
    store = saved<LevelProgress>('test', firstLevel)
    levels = createLevels(store, () => [{ label: 'Year 1', levels: five }])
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
    store.save({ skill: 2.2 })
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
