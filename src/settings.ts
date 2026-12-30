import { getCurriculum } from './curriculum'
import { getLocale } from './locale'
import { readSaved, saved } from './storage'

/** Choices for the whole site. What happens in a game is saved by that game. */
export const settings = saved(
  'games-settings',
  { curriculum: 'england', year: 'year-1', hideTooHard: true, sound: true, voice: true },
  // Knight Bridge used to keep these with its own progress.
  () => readSaved('bridge-bunch'),
)

/** Every word on the page, in the language of the chosen curriculum. */
export const words = () => getLocale(getCurriculum(settings.data.curriculum).locale)
