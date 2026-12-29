import { createLevels, firstLevel } from '../../levels'
import { enGB } from '../../locale/en-GB'
import { settings } from '../../settings'
import { saved } from '../../storage'
import type { Animal } from './ground'

/** This game's own progress. Changing the key would lose everyone's. */
const store = saved('dig-dog-dig', {
  ...firstLevel,
  /** How big the dog's paws have grown, and the bones found towards the next size. */
  paws: 0,
  bones: 0,
  /** Everyone who has been rescued. They wait in the garden. */
  friends: [] as Animal[],
})

export const progress = store.data
export const save = store.save

/** One level for each word on a door. These will move to the curriculum if the game stays. */
export const levels = createLevels(store, () => [
  {
    label: enGB.dig.levels,
    levels: enGB.dig.rescues.map(({ word }) => ({ id: `dig-${word}`, label: enGB.dig.level(word) })),
  },
])

/** Every rescue opens the next level. Says whether there was one. */
export function rescued(animal: Animal): boolean {
  const { friends } = progress
  if (!friends.includes(animal)) save({ friends: [...friends, animal] })
  const next = levels.current() + 1
  if (!levels.canChoose() || next >= levels.count()) return false
  save({ skill: next, reached: Math.max(levels.highest(), next) })
  return true
}

export function resetProgress() {
  save({ ...firstLevel, curriculum: settings.data.curriculum, paws: 0, bones: 0, friends: [] })
}
