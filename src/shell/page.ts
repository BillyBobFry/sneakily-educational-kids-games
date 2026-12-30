import { setVoiceLanguage, sfx, silence, unlockAudio } from '../audio'
import type { Locale } from '../locale'
import { settings, words } from '../settings'
import { roundButton, setIconButton } from '../ui/buttons'

/** What every page needs, whichever game it is. Call once. */
export function startPage(root: HTMLElement) {
  // Browsers only allow sound after a tap, so any button will do.
  root.addEventListener('click', unlockAudio, true)
  // Going back can bring back an old copy of a page, from before the latest progress.
  addEventListener('pageshow', (e) => {
    if (e.persisted) location.reload()
  })
}

/** Sets the page's language and title, and returns its words. */
export function speakLocale(title: (t: Locale) => string): Locale {
  const t = words()
  setVoiceLanguage(t.lang)
  document.documentElement.lang = t.lang
  document.title = title(t)
  return t
}

/** Turns all sound on or off, spoken help too. */
export function setSound(sound: boolean) {
  settings.save({ sound })
  if (sound) sfx.pick()
  else silence()
}

/** Turns all sound on or off. Top right on every page (UX-205). */
export function soundButton(t: Locale) {
  const button = roundButton({
    id: 'sound',
    icon: 'sound',
    label: t.shell.soundOff,
    onPress: () => {
      setSound(!settings.data.sound)
      show()
    },
  })
  const show = () =>
    settings.data.sound
      ? setIconButton(button, 'sound', t.shell.soundOff)
      : setIconButton(button, 'mute', t.shell.soundOn)
  show()
  /** Call `show` after changing the sound somewhere else. */
  return { element: button, show }
}
