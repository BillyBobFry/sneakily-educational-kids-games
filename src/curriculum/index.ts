import { england } from './england'
import type { Curriculum, Stage } from './types'

export interface LevelGroup {
  label: string
  levels: { id: string; label: string }[]
}

/** Add a curriculum here and it appears in the grown-ups' settings. */
export const curricula: Curriculum[] = [england]

export function getCurriculum(id: string): Curriculum {
  return curricula.find((c) => c.id === id) ?? england
}

/** The levels of a game about one subject, year by year. */
export function levelGroups(id: string, subject: 'numbers' | 'words'): LevelGroup[] {
  return getCurriculum(id).stages.map((stage) => ({ label: stage.label, levels: stage[subject] }))
}

/** Every step for one subject in order, from easiest to hardest. */
export function allSteps<S extends 'numbers' | 'words'>(curriculum: Curriculum, subject: S): Stage[S][number][] {
  return curriculum.stages.flatMap((stage) => stage[subject] as Stage[S][number][])
}

export type { Curriculum, LetterPlace, NumberStep, SkillId, WordStep } from './types'
