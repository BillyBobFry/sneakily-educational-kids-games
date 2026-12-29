import { createLevels, firstLevel } from '../../levels'
import { enGB } from '../../locale/en-GB'
import { settings } from '../../settings'
import { saved } from '../../storage'
import { PRIZES, type Prize } from './prizes'
import { LEVELS } from './siege'

/** This game's own progress. Changing the key would lose everyone's. */
const store = saved('stop-the-bones', {
  ...firstLevel,
  wins: 0,
  /** How many levels they've had the prize for. */
  beaten: 0,
  /** Whether they've been shown how to play, all the way to winning. */
  taught: false,
  /** Whether they've ever blown up a gang. */
  boomed: false,
  /** How the player's archers look. See prizes.ts. */
  colour: 0,
  skin: 0,
  helmet: 0,
})

export const progress = store.data
export const save = store.save

/** These will move to the curriculum if the game stays. */
export const levels = createLevels(store, () =>
  ([2, 3] as const).map((posts) => ({
    label: posts === 2 ? enGB.bones.twos : enGB.bones.threes,
    levels: LEVELS.flatMap((level, i) =>
      level.posts === posts
        ? [
            {
              id: `bones-${i + 1}`,
              label: enGB.bones.level(level.to, level.waves.flat().includes('both')),
            },
          ]
        : [],
    ),
  })),
)

export const beaten = () => Math.max(progress.beaten, levels.highest())

/** Every win opens the next level. The first win on a level also gives a prize, which goes straight on. */
export function won(): { levelUp: boolean; prize?: Prize } {
  const before = beaten()
  const next = levels.current() + 1
  const prize = next > before ? PRIZES[next - 1] : undefined
  save({ wins: progress.wins + 1, beaten: Math.max(before, next), ...(prize && { helmet: prize.part }) })
  if (!levels.canChoose() || next >= levels.count()) return { levelUp: false, prize }
  save({ skill: next, reached: Math.max(levels.highest(), next) })
  return { levelUp: true, prize }
}

export function resetProgress() {
  save({
    ...firstLevel,
    curriculum: settings.data.curriculum,
    wins: 0,
    beaten: 0,
    taught: false,
    boomed: false,
    helmet: 0,
  })
}
