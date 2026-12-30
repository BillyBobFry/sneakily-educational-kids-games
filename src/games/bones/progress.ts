import { createBeaten, createLevels, firstLevel, noneBeaten } from '../../levels'
import { enGB } from '../../locale/en-GB'
import { settings } from '../../settings'
import { saved } from '../../storage'
import { PRIZES, type Prize } from './prizes'
import { LEVELS } from './siege'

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
})

export const progress = store.data
export const save = store.save

/** The levels when they were saved by position. Only for reading those old saves, so never change it. */
const OLD_ORDER = ['bones-1', 'bones-2', 'bones-3', 'bones-4', 'bones-5']

/** These will move to the curriculum if the game stays. */
export const levels = createLevels(
  store,
  () =>
    ([2, 3] as const).map((posts) => ({
      label: posts === 2 ? enGB.bones.twos : enGB.bones.threes,
      levels: LEVELS.filter((level) => level.posts === posts).map(({ id, to }) => ({
        id,
        label: enGB.bones.level(to, id === 'bones-2'),
      })),
    })),
  OLD_ORDER,
)

const beating = createBeaten(store, levels, OLD_ORDER)

/** The id of every level they've had the prize for. */
export const beaten = beating.all

/** Every win opens the next level. The first win on a level also gives a prize, which goes straight on. */
export function won(): { levelUp: boolean; prize?: Prize } {
  const id = levels.currentId()
  const prize = beating.add() ? PRIZES.find(({ level }) => level === id) : undefined
  save({ wins: progress.wins + 1, ...(prize && { helmet: prize.part }) })
  return { levelUp: levels.moveUp(), prize }
}

export function resetProgress() {
  save({
    ...firstLevel,
    curriculum: settings.data.curriculum,
    wins: 0,
    ...noneBeaten,
    taught: false,
    blasted: false,
    helmet: 0,
  })
}
