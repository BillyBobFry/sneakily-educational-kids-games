import { england } from './england'
import type { Curriculum, Stage, Steps, Subject } from './types'

/** The levels for one school year. */
export interface LevelGroup {
  id: string
  label: string
  levels: { id: string; label: string }[]
}

/** Add a curriculum here and it appears in the grown-ups' settings. */
export const curricula: Curriculum[] = [england]

export function getCurriculum(id: string): Curriculum {
  return curricula.find((c) => c.id === id) ?? england
}

/** A child's school year, or the first one if this curriculum has none by that name. */
export function getYear(id: string, year: string): Stage {
  const { stages } = getCurriculum(id)
  return stages.find((stage) => stage.id === year) ?? stages[0]
}

/** The levels of a game about one subject, year by year. Includes years that have none. */
export function levelGroups(id: string, subject: Subject): LevelGroup[] {
  return getCurriculum(id).stages.map((stage) => ({ id: stage.id, label: stage.label, levels: stage[subject] }))
}

/** Every step for one subject in order, from easiest to hardest. Look one up by its id. */
export function allSteps<S extends Subject>(curriculum: Curriculum, subject: S): Steps[S][number][] {
  return curriculum.stages.flatMap((stage) => stage[subject] as Steps[S][number][])
}

export type { BondStep, Curriculum, LetterPlace, NumberStep, SkillId, TakeAwayStep, WordStep } from './types'
