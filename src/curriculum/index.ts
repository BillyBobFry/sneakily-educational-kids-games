import { england } from './england'
import type { Curriculum, DifficultyStep } from './types'

/** Add a curriculum here and it appears in the grown-ups' settings. */
export const curricula: Curriculum[] = [england]

export function getCurriculum(id: string): Curriculum {
  return curricula.find((c) => c.id === id) ?? england
}

/** Every step of a curriculum in order, from easiest to hardest. */
export function allSteps(curriculum: Curriculum): DifficultyStep[] {
  return curriculum.stages.flatMap((stage) => stage.steps)
}

export type { Curriculum, DifficultyStep, SkillId } from './types'
