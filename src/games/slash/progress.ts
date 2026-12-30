import { allSteps, getCurriculum, levelGroups } from '../../curriculum'
import { createBeaten, createLevels, firstLevel, noneBeaten } from '../../levels'
import { settings } from '../../settings'
import { saved } from '../../storage'
import { PRIZES, type Prize } from './prizes'

/** This game's own progress. Changing the key would lose everyone's. */
const store = saved('skeleton-slash', {
  ...firstLevel,
  wins: 0,
  ...noneBeaten,
  /** How the player's knight looks. See prizes.ts. */
  colour: 0,
  skin: 0,
  helmet: 0,
  sword: 0,
})

export const progress = store.data
export const save = store.save

/** The levels when they were saved by position. Only for reading those old saves, so never change it. */
const OLD_ORDER = [
  'slash-5',
  'slash-6',
  'slash-8',
  'slash-10',
  'slash-11',
  'slash-14',
  'slash-20',
  'slash-threes-10',
  'slash-threes-13',
  'slash-threes-16',
]

export const levels = createLevels(store, (curriculum) => levelGroups(curriculum, 'bonds'), OLD_ORDER)

export const currentStep = () => {
  const steps = allSteps(getCurriculum(settings.data.curriculum), 'bonds')
  return steps.find(({ id }) => id === levels.currentId()) ?? steps[0]
}

const beating = createBeaten(store, levels, OLD_ORDER)

/** The id of every level they've had the prize for. */
export const beaten = beating.all

/** Every win opens the next level. The first win on a level also gives a prize, which goes straight on. */
export function won(): { levelUp: boolean; prize?: Prize } {
  const id = levels.currentId()
  const prize = beating.add() ? PRIZES.find(({ level }) => level === id) : undefined
  save({ wins: progress.wins + 1, ...(prize && { [prize.kind]: prize.part }) })
  return { levelUp: levels.moveUp(), prize }
}

/** Deletes everything but the player's colour and face. */
export const resetProgress = () => store.clear(['colour', 'skin'])
