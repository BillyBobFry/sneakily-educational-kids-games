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

export const levels = createLevels(store, (curriculum) => levelGroups(curriculum, 'words'))

export const currentStep = () => allSteps(getCurriculum(settings.data.curriculum), 'words')[levels.current()]

/** Deletes everything but the player's colour and face. */
export const resetProgress = () => store.clear(['colour', 'skin'])
