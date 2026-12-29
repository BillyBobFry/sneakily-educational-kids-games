import { settings } from './settings'
import type { Saved } from './storage'

/** Where a player has got to in one game. Each game saves its own. */
export interface LevelProgress {
  /** The curriculum these levels belong to. */
  curriculum: string
  /** Position along the levels. The whole part is the current one, counting from 0. */
  skill: number
  /** The highest level reached so far, which stays open after going back to an earlier one. */
  reached: number
  /** The id of a level fixed by a grown-up, or null to move up by playing. */
  fixedStep: string | null
}

export const firstLevel: LevelProgress = { curriculum: 'england', skill: 0, reached: 0, fixedStep: null }

export interface LevelGroup {
  label: string
  levels: { id: string; label: string }[]
}

export type Levels = ReturnType<typeof createLevels>

/**
 * A game's levels, as players see them. Playing well moves you up, but you only
 * ever go back down by choosing to. `groups` lists the levels for a curriculum.
 */
export function createLevels(progress: Saved<LevelProgress>, groups: (curriculum: string) => LevelGroup[]) {
  /** Levels from another curriculum mean nothing in this one, so start again. */
  const now = () => {
    const { curriculum } = settings.data
    if (progress.data.curriculum !== curriculum) progress.save({ ...firstLevel, curriculum })
    return progress.data
  }
  const all = () => groups(settings.data.curriculum)
  const list = () => all().flatMap((group) => group.levels)
  const last = () => list().length - 1

  const fixed = () => now().fixedStep
  const current = () => {
    const at = list().findIndex((level) => level.id === fixed())
    return at >= 0 ? at : Math.min(last(), Math.floor(now().skill))
  }
  const highest = () => Math.min(last(), Math.max(now().reached, Math.floor(now().skill)))
  /** Not while a grown-up has fixed the level. */
  const canChoose = () => fixed() === null

  return {
    groups: all,
    count: () => list().length,
    current,
    highest,
    canChoose,
    fixed,

    choose(level: number) {
      if (!canChoose() || level < 0 || level > highest() || level === current()) return
      progress.save({ reached: highest(), skill: level })
    },

    /** For grown-ups: always play this level, or null to go back to moving up. */
    fix(id: string | null) {
      now()
      progress.save({ fixedStep: id })
    },

    /** Moves along after a win, and says whether that reached the next level. */
    won(stars: number, triesLost: number): boolean {
      if (!canChoose()) return false
      const before = current()
      const gain = triesLost > 0 ? 0.15 : [0, 0.1, 0.3, 0.5][stars]
      const skill = Math.min(list().length - 0.01, now().skill + gain)
      progress.save({ skill, reached: Math.max(highest(), Math.floor(skill)) })
      return current() > before
    },

    /** Slips back a little after losing, but never below the level being played. */
    lost() {
      const { skill } = now()
      progress.save({ skill: Math.max(Math.floor(skill), skill - 0.3) })
    },
  }
}
