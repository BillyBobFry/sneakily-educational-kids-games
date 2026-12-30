import { allSteps, getCurriculum, levelGroups } from '../../curriculum'
import { createLevels, firstLevel } from '../../levels'
import { settings } from '../../settings'
import { saved } from '../../storage'

/** Word Wizard's own progress. Changing the key would lose everyone's. */
const store = saved('word-wizard', {
  ...firstLevel,
  wins: 0,
  /** How the player's wizard looks. */
  colour: 3,
  skin: 0,
})

export const progress = store.data
export const save = store.save

/** The levels when they were saved by position. Only for reading those old saves, so never change it. */
const OLD_ORDER = ['y1-first-letter']

export const levels = createLevels(store, (curriculum) => levelGroups(curriculum, 'words'), OLD_ORDER)

export const currentStep = () => {
  const steps = allSteps(getCurriculum(settings.data.curriculum), 'words')
  return steps.find(({ id }) => id === levels.currentId()) ?? steps[0]
}

/** Deletes everything but the player's colour and face. */
export const resetProgress = () => store.clear(['colour', 'skin'])
