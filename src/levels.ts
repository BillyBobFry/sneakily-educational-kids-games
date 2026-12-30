import type { LevelGroup } from './curriculum'
import { settings } from './settings'
import type { Saved } from './storage'

/** Where a player has got to in one game. Each game saves its own. */
export interface LevelProgress {
  /** The curriculum these levels belong to. */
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
    const { skill, reached, opened } = progress.data
    if (skill === null && reached === null) return
    const at = Math.min(Math.floor(skill ?? 0), oldOrder.length - 1)
    const top = Math.max(at, reached ?? 0)
    progress.save({
      level: oldOrder[at] ?? null,
      towards: tidy(Math.min(0.99, (skill ?? 0) - at)),
      opened: [...new Set([...oldOrder.slice(0, top + 1), ...opened])],
      skill: null,
      reached: null,
    })
  }
  /** Levels from another curriculum mean nothing in this one, so start again. */
  const now = () => {
    const { curriculum } = settings.data
    if (progress.data.curriculum !== curriculum) progress.save({ ...firstLevel, curriculum })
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
  /** Where playing has got to, whatever a grown-up has fixed. */
  const place = () => {
    const { level, opened } = now()
    if (level === null || find(level) >= 0) return Math.max(0, find(level))
    // Their level has gone, so use the nearest one they had before it, or else after it.
    const at = opened.indexOf(level)
    const nearest = [...opened.slice(0, Math.max(0, at)).toReversed(), ...opened.slice(at + 1)]
    return Math.max(0, find(nearest.find((id) => find(id) >= 0) ?? null))
  }
  const towards = () => (find(now().level) >= 0 || now().level === null ? now().towards : 0)
  const current = () => (fixed() === null ? place() : find(fixed()))
  const highest = () => Math.max(place(), ...now().opened.map(find))
  /** Not while a grown-up has fixed the level. */
  const canChoose = () => fixed() === null

  /** Goes to a level, and keeps everything up to the highest one open. */
  const go = (level: number, part = 0) => {
    const ids = list().map(({ id }) => id)
    const open = ids.slice(0, Math.max(highest(), level) + 1)
    progress.save({ level: ids[level], towards: tidy(part), opened: [...new Set([...open, ...now().opened])] })
  }

  return {
    groups: all,
    count: () => list().length,
    current,
    /** The id of the current level. Use this, not its position, to look up what the level is like. */
    currentId: () => list()[current()]?.id,
    highest,
    canChoose,
    fixed,
    /** The id of every level they can play, in this list or not. */
    opened: () => now().opened,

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
    // Converts any old positions first.
    const opened = levels.opened()
    const { beaten, beatenLevels } = progress.data
    if (beaten !== null) {
      // Reaching a level meant beating the ones before it, even from before there were prizes.
      const reached = oldOrder.findLastIndex((id) => opened.includes(id))
      const had = oldOrder.slice(0, Math.max(beaten, reached))
      progress.save({ beatenLevels: [...new Set([...had, ...beatenLevels])], beaten: null })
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
