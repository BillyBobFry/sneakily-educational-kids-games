import { describe, expect, it } from 'vitest'
import { PRIZES as bonesPrizes } from '../games/bones/prizes'
import { PRIZES as slashPrizes } from '../games/slash/prizes'
import { getLocale } from '../locale'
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
