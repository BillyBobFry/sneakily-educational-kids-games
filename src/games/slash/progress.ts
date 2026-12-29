import { createLevels, firstLevel } from '../../levels'
import { enGB } from '../../locale/en-GB'
import { settings } from '../../settings'
import { saved } from '../../storage'
import { LEVELS } from './horde'

/** This game's own progress. Changing the key would lose everyone's. */
const store = saved('skeleton-slash', { ...firstLevel, wins: 0 })

export const progress = store.data
export const save = store.save

/** These will move to the curriculum if the game stays. */
export const levels = createLevels(store, () =>
  ([2, 3] as const).map((size) => ({
    label: size === 2 ? enGB.slash.pairs : enGB.slash.threes,
    levels: LEVELS.filter((level) => level.size === size).map(({ targets }) => ({
      id: `slash-${size === 2 ? '' : 'threes-'}${targets[0]}`,
      label: enGB.slash.level(targets[0], targets.at(-1)!),
    })),
  })),
)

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
