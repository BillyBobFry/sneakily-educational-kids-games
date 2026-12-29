import { allSteps, getCurriculum, levelGroups } from '../../curriculum'
import { createLevels, firstLevel } from '../../levels'
import { settings } from '../../settings'
import { saved } from '../../storage'

/**
 * Knight Bridge's own progress. The key is the game's first name, and changing
 * it would lose everyone's progress.
 */
const store = saved('bridge-bunch', {
  ...firstLevel,
  wins: 0,
  /** How the player's knight looks. See gear.ts. */
  colour: 0,
  skin: 0,
  helmet: 0,
  sword: 0,
})

export const progress = store.data
export const save = store.save

export const levels = createLevels(store, (curriculum) => levelGroups(curriculum, 'numbers'))

export const currentStep = () => allSteps(getCurriculum(settings.data.curriculum), 'numbers')[levels.current()]

export function resetProgress() {
  save({ ...firstLevel, curriculum: settings.data.curriculum, wins: 0, helmet: 0, sword: 0 })
}
