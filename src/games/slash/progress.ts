import { createLevels, firstLevel } from '../../levels'
import { enGB } from '../../locale/en-GB'
import { settings } from '../../settings'
import { saved } from '../../storage'
import { LEVELS } from './horde'
import { PRIZES, type Prize } from './prizes'

/** This game's own progress. Changing the key would lose everyone's. */
const store = saved('skeleton-slash', {
  ...firstLevel,
  wins: 0,
  /** How many levels they've had the prize for. */
  beaten: 0,
  /** How the player's knight looks. See prizes.ts. */
  colour: 0,
  skin: 0,
  helmet: 0,
  sword: 0,
})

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

/** Reaching a level means beating the ones before it, even from before there were prizes. */
export const beaten = () => Math.max(progress.beaten, levels.highest())

/** Every win opens the next level. The first win on a level also gives a prize, which goes straight on. */
export function won(): { levelUp: boolean; prize?: Prize } {
  const before = beaten()
  const next = levels.current() + 1
  const prize = next > before ? PRIZES[next - 1] : undefined
  save({ wins: progress.wins + 1, beaten: Math.max(before, next), ...(prize && { [prize.kind]: prize.part }) })
  if (!levels.canChoose() || next >= levels.count()) return { levelUp: false, prize }
  save({ skill: next, reached: Math.max(levels.highest(), next) })
  return { levelUp: true, prize }
}

export function resetProgress() {
  save({ ...firstLevel, curriculum: settings.data.curriculum, wins: 0, beaten: 0, helmet: 0, sword: 0 })
}
