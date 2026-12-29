import type { LetterPlace, WordStep } from '../../curriculum'
import type { Random } from '../../random'
import type { SceneName } from './scenes'

/** What can be in the wizard's way, wearing, holding or riding what. */
export type StartName = 'bat' | 'pan' | 'bug' | 'cap' | 'dog' | 'fox'

/**
 * Something in the wizard's way, with a word that can be changed. The locale
 * has a list of these. Every word that can be made is written out here, so
 * nobody can ever make one that hasn't been thought about.
 */
export interface Problem {
  /** The word it starts as, such as "bat". */
  start: string
  /** What that looks like. The word belongs to one language, but the art doesn't. */
  looks: StartName
  change: LetterPlace
  /**
   * Real words, and the scene each one plays. In a fight they all win. At an
   * obstacle only `needs` does.
   */
  real: Record<string, SceneName>
  /** Not words at all. These become little monsters, and the game always says that they aren't real. */
  madeUp: string[]
  /** Something in the way that only one word gets past. */
  obstacle?: { kind: 'river' | 'wall'; needs: string }
}

export type Outcome = 'win' | 'silly' | 'monster'

/** A round has twice as many spells as problems. The king at the end takes three. */
export const SPELLS = 12
export const KING = 3
const FIGHTS = 4
const OBSTACLES = 2

/** Where the changing letter is, counting from 0. Words can be any length. */
export function placeOf({ start, change }: Problem) {
  return { first: 0, middle: Math.floor(start.length / 2), last: start.length - 1 }[change]
}

function shuffle<T>(list: T[], r: Random): T[] {
  const out = list.slice()
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

export interface Stop {
  problem: Problem
  /** In a jumbled order, which says nothing about which are any good. */
  letters: string[]
}

/** Picks the problems for a round. It always starts with a fight, and never has two obstacles together. */
export function makePath(step: WordStep, problems: Problem[], r: Random): Stop[] {
  const mine = shuffle(
    problems.filter((p) => p.change === step.change),
    r,
  )
  const path = mine.filter((p) => !p.obstacle).slice(0, FIGHTS)
  const obstacles = mine.filter((p) => p.obstacle).slice(0, OBSTACLES)
  const gaps = shuffle(
    path.map((_, i) => i + 1),
    r,
  )
    .slice(0, obstacles.length)
    .toSorted((a, b) => b - a)
  gaps.forEach((gap, i) => path.splice(gap, 0, obstacles[i]))
  return path.map((problem) => ({
    problem,
    letters: shuffle(
      [...Object.keys(problem.real), ...problem.madeUp].map((word) => word[placeOf(problem)]),
      r,
    ),
  }))
}

/** One go at a path: which problem is next, and how many spells are left. */
export class Round {
  spells = SPELLS
  at = 0
  /** Letters already cast at this problem, which can't be used again. */
  readonly spent = new Set<string>()

  constructor(readonly path: Stop[]) {}

  /** What's in the way, or undefined once only the king is left. */
  get stop(): Stop | undefined {
    return this.path[this.at]
  }

  word(letter: string) {
    const { problem } = this.path[this.at]
    const letters = problem.start.split('')
    letters[placeOf(problem)] = letter
    return letters.join('')
  }

  cast(letter: string): Outcome {
    const { problem } = this.path[this.at]
    const word = this.word(letter)
    this.spells--
    if (problem.obstacle ? problem.obstacle.needs === word : word in problem.real) {
      this.at++
      this.spent.clear()
      return 'win'
    }
    this.spent.add(letter)
    return word in problem.real ? 'silly' : 'monster'
  }

  /** How many more spells it would have taken, at the very least. */
  get missing() {
    return Math.max(0, this.path.length - this.at + KING - this.spells)
  }
}

/** Stars go by how many spells are left after beating the king. */
export const stars = (spare: number) => (spare >= 3 ? 3 : spare >= 1 ? 2 : 1)
