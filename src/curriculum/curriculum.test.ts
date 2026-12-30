import { describe, expect, it } from 'vitest'
import { PRIZES as bonesPrizes } from '../games/bones/prizes'
import { PRIZES as slashPrizes } from '../games/slash/prizes'
import { games } from '../games'
import { isHidden } from '../games/info'
import { getLocale } from '../locale'
import { settings } from '../settings'
import { allSteps, curricula, getCurriculum, getYear } from '.'
import { bonds, numbers, takingAway, words } from './steps'
import type { Subject } from './types'

/** Checks that every country is set up properly. Each game's own tests play every level in steps.ts. */

const subjects: Subject[] = ['numbers', 'bonds', 'takingAway', 'words']
const catalogue: Record<Subject, object> = { numbers, bonds, takingAway, words }
const ids = (list: { id: string }[]) => list.map(({ id }) => id)

it('has a prize for every level of the games that give one', () => {
  const levels = (prizes: { level: string }[]) => prizes.map(({ level }) => level).toSorted()
  expect(levels(slashPrizes)).toEqual(Object.keys(bonds).toSorted())
  expect(levels(bonesPrizes)).toEqual(Object.keys(takingAway).toSorted())
})

it('has a different id for every curriculum', () => {
  expect(new Set(ids(curricula)).size).toBe(curricula.length)
})

it('only shares the id of a school year between countries if the children are the same age', () => {
  const ages = new Map<string, number>()
  const clashes = curricula
    .flatMap(({ stages }) => stages)
    .filter(({ id, age }) => {
      const other = ages.get(id)
      ages.set(id, age)
      return other !== undefined && other !== age
    })
  expect(ids(clashes)).toEqual([])
})

describe.each(curricula.map((curriculum) => [curriculum.id, curriculum] as const))('%s', (_, curriculum) => {
  it('has a different id for every school year', () => {
    expect(new Set(ids(curriculum.stages)).size).toBe(curriculum.stages.length)
  })

  it('has its school years in order of age', () => {
    const ages = curriculum.stages.map(({ age }) => age)
    expect(ages).toEqual([...new Set(ages)].toSorted((a, b) => a - b))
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

  // So that nobody loses a level by changing country. If one ever has to leave a level out, say so here.
  it.each(subjects)('has every level for %s once, from easiest to hardest', (subject) => {
    expect(ids(allSteps(curriculum, subject))).toEqual(Object.keys(catalogue[subject]))
  })
})

describe('where a new player starts', () => {
  // A game with nothing for a year starts at the nearest level it has.
  it.each([
    ['england', 'reception', 'pictures-10', 'slash-3', 'bones-1'],
    ['england', 'year-1', 'take-away-10', 'slash-5', 'bones-1'],
    ['england', 'year-2', 'y2-tens', 'slash-threes-10', 'bones-5'],
    ['scotland', 'primary-1', 'pictures-10', 'slash-3', 'bones-1'],
    ['scotland', 'primary-2', 'y1-compare', 'slash-11', 'bones-3'],
    ['scotland', 'primary-3', 'y2-tens', 'slash-threes-10', 'bones-5'],
    ['wales', 'reception', 'pictures-10', 'slash-3', 'bones-1'],
    ['wales', 'year-1', 'doubles-10', 'slash-5', 'bones-1'],
    ['wales', 'year-2', 'y1-compare', 'slash-11', 'bones-3'],
    ['wales', 'year-3', 'y2-two-digits', 'slash-threes-10', 'bones-5'],
    ['northern-ireland', 'primary-1', 'pictures-10', 'slash-3', 'bones-1'],
    ['northern-ireland', 'primary-2', 'doubles-10', 'slash-5', 'bones-1'],
    ['northern-ireland', 'primary-3', 'y1-compare', 'slash-11', 'bones-3'],
    ['northern-ireland', 'primary-4', 'y2-tens', 'slash-threes-10', 'bones-5'],
    ['usa', 'kindergarten', 'pictures-10', 'slash-3', 'bones-1'],
    ['usa', 'grade-1', 'y1-compare', 'slash-11', 'bones-3'],
    ['usa', 'grade-2', 'y2-two-digits', 'slash-threes-13', 'bones-5'],
  ])('%s, %s', (curriculum, year, bridge, slash, bones) => {
    // A country that isn't listed would quietly become England.
    expect(getCurriculum(curriculum).id).toBe(curriculum)
    settings.save({ curriculum, year })
    expect(Object.fromEntries(games.map(({ id, levels }) => [id, levels.currentId()]))).toEqual({
      'knight-bridge': bridge,
      'skeleton-slash': slash,
      'stop-the-bones': bones,
      'word-wizard': 'y1-first-letter',
    })
  })
})

describe('getYear', () => {
  it('matches years in different countries by age, not by position', () => {
    expect(getYear('usa', 'year-1').id).toBe('kindergarten')
    expect(getYear('usa', 'year-2').id).toBe('grade-1')
    expect(getYear('england', 'kindergarten').id).toBe('year-1')
    expect(getYear('scotland', 'reception').id).toBe('primary-1')
    expect(getYear('scotland', 'year-1').id).toBe('primary-2')
    expect(getYear('usa', 'primary-2').id).toBe('kindergarten')
    expect(getYear('wales', 'grade-2').id).toBe('year-3')
    expect(getYear('northern-ireland', 'grade-2').id).toBe('primary-4')
    expect(getYear('england', 'grade-1').id).toBe('year-2')
  })

  it('uses the nearest when there are none that age', () => {
    expect(getYear('usa', 'reception').id).toBe('kindergarten')
    expect(getYear('england', 'grade-2').id).toBe('year-2')
  })

  it('keeps the year that was chosen, and starts at the first for one it has never heard of', () => {
    expect(getYear('england', 'reception').id).toBe('reception')
    expect(getYear('england', 'nonsense').id).toBe('reception')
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
