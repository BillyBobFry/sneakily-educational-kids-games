import { beforeEach, describe, expect, it } from 'vitest'
import { chooseLevel, currentLevel, highestLevel, levelCount, levelLost, levelWon } from './levels'
import { progress, resetProgress, save } from './progress'

describe('levels', () => {
  beforeEach(resetProgress)

  it('starts at the first level with the rest locked', () => {
    expect(currentLevel()).toBe(0)
    expect(highestLevel()).toBe(0)
    chooseLevel(1)
    expect(currentLevel()).toBe(0)
  })

  it('moves up after two perfect wins, and says so once', () => {
    expect(levelWon(3, 0)).toBe(false)
    expect(levelWon(3, 0)).toBe(true)
    expect(currentLevel()).toBe(1)
    expect(levelWon(3, 0)).toBe(false)
  })

  it('stops at the last level', () => {
    for (let i = 0; i < 50; i++) levelWon(3, 0)
    expect(currentLevel()).toBe(levelCount() - 1)
    expect(levelWon(3, 0)).toBe(false)
  })

  it('never drops a level for losing', () => {
    save({ skill: 2.2 })
    for (let i = 0; i < 10; i++) levelLost()
    expect(currentLevel()).toBe(2)
  })

  it('lets you go back to an earlier level and return', () => {
    save({ skill: 4.3 })
    chooseLevel(1)
    expect(currentLevel()).toBe(1)
    expect(highestLevel()).toBe(4)
    levelWon(3, 0)
    levelWon(3, 0)
    expect(currentLevel()).toBe(2)
    expect(highestLevel()).toBe(4)
    chooseLevel(4)
    expect(currentLevel()).toBe(4)
  })

  it('stays put when a grown-up has fixed the level', () => {
    save({ skill: 3, fixedStep: 'y1-take-away' })
    expect(currentLevel()).toBe(1)
    chooseLevel(0)
    expect(levelWon(3, 0)).toBe(false)
    expect(currentLevel()).toBe(1)
    expect(progress.skill).toBe(3)
  })
})
