import { createLevels, firstLevel } from '../../levels'
import { enGB } from '../../locale/en-GB'
import { settings } from '../../settings'
import { saved } from '../../storage'
import { LEVELS } from './arena'

/** This game's own progress. Changing the key would lose everyone's. */
const store = saved('number-knight', { ...firstLevel, wins: 0 })

export const progress = store.data
export const save = store.save

/** These will move to the curriculum if the game stays. */
export const levels = createLevels(store, () => [
  {
    label: enGB.knight.levels,
    levels: LEVELS.map(({ boss, full }) => ({ id: `knight-${boss}`, label: enGB.knight.level(boss, full) })),
  },
])

/** Every win opens the next level. Says whether there was one. */
export function won(): boolean {
  save({ wins: progress.wins + 1 })
  const next = levels.current() + 1
  if (!levels.canChoose() || next >= levels.count()) return false
  save({ skill: next, reached: Math.max(levels.highest(), next) })
  return true
}

export function resetProgress() {
  save({ ...firstLevel, curriculum: settings.data.curriculum, wins: 0 })
}
