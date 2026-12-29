import { allSteps, getCurriculum, type DifficultyStep } from './curriculum'
import { progress, save } from './progress'

/**
 * Levels, as players see them. Each one is a step of the curriculum. Playing
 * well moves you up, but you only ever go back down by choosing to.
 */

const steps = () => allSteps(getCurriculum(progress.curriculum))

export const levelCount = () => steps().length

/** The level being played, counting from 0. */
export function currentLevel(): number {
  const fixed = steps().findIndex((step) => step.id === progress.fixedStep)
  return fixed >= 0 ? fixed : Math.min(levelCount() - 1, Math.floor(progress.skill))
}

export const currentStep = (): DifficultyStep => steps()[currentLevel()]

/** The highest level that can be chosen. */
export const highestLevel = () =>
  Math.min(levelCount() - 1, Math.max(progress.reached, Math.floor(progress.skill)))

/** A grown-up can fix the level in the settings, and then it can't be changed here. */
export const canChooseLevel = () => progress.fixedStep === null

export function chooseLevel(level: number) {
  if (!canChooseLevel() || level < 0 || level > highestLevel() || level === currentLevel()) return
  save({ reached: highestLevel(), skill: level })
}

/** Moves along after a win, and says whether that reached the next level. */
export function levelWon(stars: number, triesLost: number): boolean {
  if (!canChooseLevel()) return false
  const before = currentLevel()
  const gain = triesLost > 0 ? 0.15 : [0, 0.1, 0.3, 0.5][stars]
  const skill = Math.min(levelCount() - 0.01, progress.skill + gain)
  save({ skill, reached: Math.max(highestLevel(), Math.floor(skill)) })
  return currentLevel() > before
}

/** Slips back a little after losing, but never below the level being played. */
export function levelLost() {
  save({ skill: Math.max(Math.floor(progress.skill), progress.skill - 0.3) })
}
