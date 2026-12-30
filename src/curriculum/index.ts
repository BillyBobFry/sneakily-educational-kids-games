import { england } from './england'
import { northernIreland } from './northern-ireland'
import { scotland } from './scotland'
import type { Curriculum, Stage, Steps, Subject } from './types'
import { usa } from './usa'
import { wales } from './wales'

/** The levels for one school year. */
export interface LevelGroup {
  id: string
  label: string
  levels: { id: string; label: string }[]
}

/**
 * Add a curriculum here and it appears in the grown-ups' settings, in this order. Browsers in British
 * English start on the first that uses it, because they don't say which part of the UK they're in.
 */
export const curricula: Curriculum[] = [england, scotland, wales, northernIreland, usa]

export function getCurriculum(id: string): Curriculum {
  return curricula.find((c) => c.id === id) ?? england
}

/**
 * Where to start somebody whose browser is in this language, such as `en-US`. It goes by the region
 * at the end, so Spanish in the USA (`es-US`) counts too. England unless another matches.
 */
export function curriculumFor(language = ''): Curriculum {
  const region = (id: string) => id.toLowerCase().split('-').slice(1).at(-1)
  return curricula.find(({ locale }) => region(locale) === region(language)) ?? england
}

/**
 * A child's school year. If the year was chosen in another curriculum, it's the one here for children
 * nearest that age. That's never saved, so changing curriculum and back again keeps what was chosen.
 */
export function getYear(id: string, year: string): Stage {
  const { stages } = getCurriculum(id)
  const chosen = [...stages, ...curricula.flatMap((c) => c.stages)].find((stage) => stage.id === year)
  if (!chosen) return stages[0]
  const apart = (stage: Stage) => Math.abs(stage.age - chosen.age)
  return stages.find((stage) => stage.id === year) ?? stages.toSorted((a, b) => apart(a) - apart(b))[0]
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
