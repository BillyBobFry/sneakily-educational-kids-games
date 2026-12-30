import { beforeEach, describe, expect, it } from 'vitest'
import { allSteps, getCurriculum } from '../../curriculum'
import { settings } from '../../settings'
import { owned, PRIZES } from './prizes'
import { beaten, levels, progress, resetProgress, save, won } from './progress'

const LEVELS = allSteps(getCurriculum('england'), 'bonds')
const prizeFor = (id: string) => PRIZES.find(({ level }) => level === id)
const choose = (id: string) => levels.choose(LEVELS.findIndex((level) => level.id === id))

describe('PRIZES', () => {
  it('has one for every level, all different', () => {
    expect(PRIZES.map(({ level }) => level)).toEqual(LEVELS.map(({ id }) => id))
    expect(new Set(PRIZES.map(({ kind, part }) => `${kind}${part}`)).size).toBe(PRIZES.length)
    expect(PRIZES.every(({ part }) => part > 0)).toBe(true)
  })

  it('starts with only the plain ones', () => {
    expect(owned('helmet', [])).toEqual([0])
    expect(owned('sword', ['slash-5'])).toEqual([0, 2])
  })
})

describe('winning', () => {
  beforeEach(() => {
    resetProgress()
    settings.save({ year: 'year-1' })
  })

  it('gives a new thing for each level, and puts it on', () => {
    settings.save({ year: 'reception' })
    const all = LEVELS.map(() => won().prize)
    expect(all).toEqual(PRIZES)
    expect(progress.sword).toBe(PRIZES.findLast(({ kind }) => kind === 'sword')?.part)
    expect(progress.helmet).toBe(PRIZES.findLast(({ kind }) => kind === 'helmet')?.part)
  })

  it('gives nothing for beating the same level again, and leaves what they have on alone', () => {
    won()
    save({ sword: 0 })
    choose('slash-5')
    expect(won()).toEqual({ levelUp: true, prize: undefined })
    expect(progress.sword).toBe(0)
  })

  it('counts levels beaten before there were any prizes', () => {
    save({ reached: 4, skill: 4 })
    expect(beaten()).toEqual(['slash-5', 'slash-6', 'slash-8', 'slash-10'])
    expect(won().prize).toEqual(prizeFor('slash-11'))
  })

  it('gives only its own prize for beating a level a grown-up has fixed', () => {
    levels.fix('slash-8')
    expect(won()).toEqual({ levelUp: false, prize: prizeFor('slash-8') })
    expect(beaten()).toEqual(['slash-8'])
    levels.fix(null)
    expect(won().prize).toEqual(prizeFor('slash-5'))
  })

  it('gives a Year 2 child only the prizes they win, and the ones they skipped if they go back', () => {
    settings.save({ year: 'year-2' })
    expect(levels.currentId()).toBe('slash-threes-10')
    expect(beaten()).toEqual([])
    expect(won()).toEqual({ levelUp: true, prize: prizeFor('slash-threes-10') })
    expect(owned('helmet', beaten())).toEqual([0])
    choose('slash-5')
    expect(won().prize).toEqual(prizeFor('slash-5'))
    choose('slash-3')
    expect(won().prize).toEqual(prizeFor('slash-3'))
  })
})
