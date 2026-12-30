import { describe, expect, it } from 'vitest'
import { PRIZES as bonesPrizes } from '../games/bones/prizes'
import { PRIZES as slashPrizes } from '../games/slash/prizes'
import { games } from '../games'
import { isHidden } from '../games/info'
import { getLocale } from '../locale'
import { settings } from '../settings'
import { allSteps, curricula } from '.'
import { bonds, takingAway } from './steps'
import type { Subject } from './types'

/** Checks that every country is set up properly. Each game's own tests play every level in steps.ts. */

const subjects: Subject[] = ['numbers', 'bonds', 'takingAway', 'words']
const ids = (list: { id: string }[]) => list.map(({ id }) => id)

it('has a prize for every level of the games that give one', () => {
  const levels = (prizes: { level: string }[]) => prizes.map(({ level }) => level).toSorted()
  expect(levels(slashPrizes)).toEqual(Object.keys(bonds).toSorted())
  expect(levels(bonesPrizes)).toEqual(Object.keys(takingAway).toSorted())
})

it('has a different id for every curriculum', () => {
  expect(new Set(ids(curricula)).size).toBe(curricula.length)
})

describe.each(curricula.map((curriculum) => [curriculum.id, curriculum] as const))('%s', (_, curriculum) => {
  it('has a different id for every school year', () => {
    expect(new Set(ids(curriculum.stages)).size).toBe(curriculum.stages.length)
  })

  it('has a game to show for every school year', () => {
    const empty = curriculum.stages.filter(({ id }) => {
      settings.save({ curriculum: curriculum.id, year: id, hideTooHard: true })
      return games.every(isHidden)
    })
    expect(ids(empty)).toEqual([])
  })

  it('has words in its own language', () => {
    expect(getLocale(curriculum.locale).lang).toBe(curriculum.locale)
  })

  // Any one year can have none, but a game with none at all has nothing to play.
  it.each(subjects)('has something for %s, and never the same level twice', (subject) => {
    const steps = ids(allSteps(curriculum, subject))
    expect(steps.length).toBeGreaterThan(0)
    expect(new Set(steps).size).toBe(steps.length)
  })
})

describe('where a new player starts in England', () => {
  // A game with nothing for a year starts at the nearest level it has.
  it.each([
    ['reception', 'pictures-10', 'slash-3', 'bones-1'],
    ['year-1', 'y1-compare', 'slash-5', 'bones-1'],
    ['year-2', 'y2-tens', 'slash-threes-10', 'bones-5'],
  ])('%s', (year, bridge, slash, bones) => {
    settings.save({ curriculum: 'england', year })
    expect(Object.fromEntries(games.map(({ id, levels }) => [id, levels.currentId()]))).toEqual({
      'knight-bridge': bridge,
      'skeleton-slash': slash,
      'stop-the-bones': bones,
      'word-wizard': 'y1-first-letter',
    })
  })
})

describe('hiding games that are too hard', () => {
  const hidden = (year: string, hideTooHard = true) => {
    settings.save({ curriculum: 'england', year, hideTooHard })
    return ids(games.filter(isHidden))
  }

  it('hides a game that only has levels for older children', () => {
    expect(hidden('reception')).toEqual(['stop-the-bones'])
    expect(hidden('year-1')).toEqual([])
  })

  it('never hides one for being too easy', () => {
    expect(hidden('year-2')).toEqual([])
  })

  it('can be turned off, and keeps the progress of whatever it hides', () => {
    hidden('year-1')
    const { levels } = games.find(({ id }) => id === 'stop-the-bones')!
    levels.moveUp()
    const before = levels.currentId()
    expect(hidden('reception')).toEqual(['stop-the-bones'])
    expect(hidden('reception', false)).toEqual([])
    expect(levels.currentId()).toBe(before)
  })
})
