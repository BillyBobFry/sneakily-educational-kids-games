import { allSteps, getCurriculum, levelGroups } from '../../curriculum'
import { createBeaten, createLevels, firstLevel, noneBeaten } from '../../levels'
import { settings } from '../../settings'
import { saved } from '../../storage'
import { BOWS, PRIZES, type Bow, type Prize } from './prizes'

/** This game's own progress. Changing the key would lose everyone's. */
const store = saved('stop-the-bones', {
  ...firstLevel,
  wins: 0,
  ...noneBeaten,
  /** Whether they've been shown how to play, all the way to winning. */
  taught: false,
  /** Whether they've ever blown up everybody on the path. */
  blasted: false,
  /** How the player's archers look. See prizes.ts. */
  colour: 0,
  skin: 0,
  helmet: 0,
  bow: 0,
})

export const progress = store.data
export const save = store.save

/** The levels when they were saved by position. Only for reading those old saves, so never change it. */
const OLD_ORDER = ['bones-1', 'bones-2', 'bones-3', 'bones-4', 'bones-5']

export const levels = createLevels(store, (curriculum) => levelGroups(curriculum, 'takingAway'), OLD_ORDER)

export const currentStep = () => {
  const steps = allSteps(getCurriculum(settings.data.curriculum), 'takingAway')
  return steps.find(({ id }) => id === levels.currentId()) ?? steps[0]
}

const beating = createBeaten(store, levels, OLD_ORDER)

/** The id of every level they've had the prize for. */
export const beaten = beating.all

/**
 * Every win opens the next level. The first win on a level also gives a hat, and some wins give a bow. They go straight on.
 */
export function won(): { levelUp: boolean; prize?: Prize; bow?: Bow } {
  const id = levels.currentId()
  const prize = beating.add() ? PRIZES.find(({ level }) => level === id) : undefined
  const wins = progress.wins + 1
  const bow = BOWS.find((each) => each.wins === wins)
  save({ wins, ...(prize && { helmet: prize.part }), ...(bow && { bow: bow.part }) })
  return { levelUp: levels.moveUp(), prize, bow }
}

/** Deletes everything but the player's colour and face. */
export const resetProgress = () => store.clear(['colour', 'skin'])
