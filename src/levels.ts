import { getYear, type LevelGroup } from './curriculum'
import { settings } from './settings'
import type { Saved } from './storage'

/** Where a player has got to in one game. Each game saves its own. */
export interface LevelProgress {
  /** The curriculum that `level` belongs to. `opened` can have levels from several. */
  curriculum: string
  /** The id of the level they're on, or null for the first. Never its position, which moves when levels are added. */
  level: string | null
  /** How far they are towards the next level, from 0 to 1. */
  towards: number
  /** The id of every level they can play. Ones that aren't in the list now are kept, in case they come back. */
  opened: string[]
  /** The id of a level fixed by a grown-up, or null to move up by playing. */
  fixedStep: string | null
  /** Only in older saves, which kept positions: the current level, with how far towards the next after the point. */
  skill: number | null
  /** Only in older saves: the position of the highest level reached. */
  reached: number | null
  /** Only in older saves, of games with prizes. See `BeatenProgress`. */
  beaten?: number | null
}

export const firstLevel: LevelProgress = {
  curriculum: 'england',
  level: null,
  towards: 0,
  opened: [],
  fixedStep: null,
  skill: null,
  reached: null,
}

export type Levels = ReturnType<typeof createLevels>

const tidy = (n: number) => Math.round(n * 100) / 100

/**
 * A game's levels, as players see them. Playing well moves you up, but you only
 * ever go back down by choosing to. `groups` lists the levels for a curriculum.
 * A child starts at the first level for their school year, with the easier ones open.
 * `oldOrder` is only for games with saves from when levels were kept by position:
 * the ids in the order they had then, which must never change.
 */
export function createLevels(
  progress: Saved<LevelProgress>,
  groups: (curriculum: string) => LevelGroup[],
  oldOrder: readonly string[] = [],
) {
  /** Turns the positions in an older save into names. */
  const convert = () => {
    const { skill, reached, opened, beaten } = progress.data
    if (skill === null && reached === null) return
    const at = Math.min(Math.floor(skill ?? 0), oldOrder.length - 1)
    const top = Math.max(at, reached ?? 0)
    progress.save({
      level: oldOrder[at] ?? null,
      towards: tidy(Math.min(0.99, (skill ?? 0) - at)),
      opened: [...new Set([...oldOrder.slice(0, top + 1), ...opened])],
      skill: null,
      reached: null,
      // Reaching a level meant beating the ones before it, even from before there were prizes.
      ...(typeof beaten === 'number' && { beaten: Math.max(beaten, top) }),
    })
  }
  const now = () => {
    convert()
    return progress.data
  }
  const all = () => groups(settings.data.curriculum)
  const list = () => all().flatMap((group) => group.levels)
  const find = (id: string | null) => list().findIndex((level) => level.id === id)

  /** A fixed level that isn't in the list now counts as not fixed, or nobody could ever move up. */
  const fixed = () => {
    const { fixedStep } = now()
    return find(fixedStep) >= 0 ? fixedStep : null
  }
  /** The position of their school year. */
  const yearAt = () => {
    const { curriculum, year } = settings.data
    return Math.max(
      0,
      all().findIndex(({ id }) => id === getYear(curriculum, year).id),
    )
  }
  /** How many levels there are before the school year in this position. */
  const levelsBefore = (at: number) =>
    all()
      .slice(0, at)
      .flatMap((group) => group.levels).length
  /** The first level for their school year. If this game has nothing for it, the last level from before it. */
  const start = () => Math.max(0, Math.min(levelsBefore(yearAt()), list().length - 1))
  /** The highest level opened by playing or choosing. */
  const played = () => Math.max(0, ...now().opened.map(find))
  /**
   * Whether they haven't reached their school year yet, so they start there instead. Nothing is
   * saved until they play, so choosing the wrong year and changing it back does no harm.
   */
  const behind = () => played() < start()

  /** Where playing has got to, whatever a grown-up has fixed. */
  const place = () => {
    if (behind()) return start()
    const { level, opened, curriculum } = now()
    if (level === null || find(level) >= 0) return Math.max(0, find(level))
    // It's from another curriculum, so go back to the highest they had in this one.
    if (curriculum !== settings.data.curriculum) return played()
    // Their level has gone, so use the nearest one they had before it, or else after it.
    const at = opened.indexOf(level)
    const nearest = [...opened.slice(0, Math.max(0, at)).toReversed(), ...opened.slice(at + 1)]
    return Math.max(0, find(nearest.find((id) => find(id) >= 0) ?? null))
  }
  const towards = () => (!behind() && (find(now().level) >= 0 || now().level === null) ? now().towards : 0)
  const current = () => (fixed() === null ? place() : find(fixed()))
  const highest = () => Math.max(place(), played())
  /** Not while a grown-up has fixed the level. */
  const canChoose = () => fixed() === null

  /** Goes to a level, and keeps everything up to the highest one open. */
  const go = (level: number, part = 0) => {
    const ids = list().map(({ id }) => id)
    const open = ids.slice(0, Math.max(highest(), level) + 1)
    progress.save({
      curriculum: settings.data.curriculum,
      level: ids[level],
      towards: tidy(part),
      opened: [...new Set([...open, ...now().opened])],
    })
  }

  return {
    groups: all,
    count: () => list().length,
    start,
    /** Whether every level is for an older school year than theirs. */
    tooHard: () => levelsBefore(yearAt() + 1) === 0,
    current,
    /** The id of the current level. Use this, not its position, to look up what the level is like. */
    currentId: () => list()[current()]?.id,
    highest,
    canChoose,
    fixed,

    choose(level: number) {
      if (!canChoose() || level < 0 || level > highest() || level === current()) return
      go(level)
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
      const part = tidy(towards() + gain)
      if (part < 1) go(before, part)
      else if (before + 1 < list().length) go(before + 1, part - 1)
      else go(before, 0.99)
      return current() > before
    },

    /** Goes straight to the next level, and says whether there was one. */
    moveUp(): boolean {
      const next = current() + 1
      if (!canChoose() || next >= list().length) return false
      go(next)
      return true
    },

    /** Slips back a little after losing, but never below the level being played. */
    lost() {
      if (canChoose()) go(place(), Math.max(0, towards() - 0.3))
    },
  }
}

/** Which levels a player has beaten, for games that give a prize for each. */
export interface BeatenProgress {
  /** The id of every level they've had the prize for. */
  beatenLevels: string[]
  /** Only in older saves: how many levels they'd had the prize for. Null once it's been turned into names. */
  beaten: number | null
}

export const noneBeaten: BeatenProgress = { beatenLevels: [], beaten: 0 }

export function createBeaten(
  progress: Saved<LevelProgress & BeatenProgress>,
  levels: Levels,
  oldOrder: readonly string[],
) {
  const all = () => {
    // Converts any old positions first, which can raise `beaten`.
    levels.current()
    const { beaten, beatenLevels } = progress.data
    if (beaten !== null) {
      // Never worked out from the levels that are open, because a school year opens some they haven't beaten.
      progress.save({ beatenLevels: [...new Set([...oldOrder.slice(0, beaten), ...beatenLevels])], beaten: null })
    }
    return progress.data.beatenLevels
  }
  return {
    all,
    /** Remembers beating the current level, and says whether it's the first time. */
    add(): boolean {
      const id = levels.currentId()
      if (id === undefined || all().includes(id)) return false
      progress.save({ beatenLevels: [...all(), id] })
      return true
    },
  }
}
