import { curricula, getCurriculum } from '../curriculum'
import type { GameInfo } from '../games/info'
import type { Locale } from '../locale'
import { settings } from '../settings'
import { textButton } from '../ui/buttons'
import { createDialog } from '../ui/dialog'
import { el } from '../ui/dom'
import { checkField, newTabLink, selectField } from '../ui/fields'

const SOURCE = 'https://github.com/BillyBobFry/sneakily-educational-kids-games'

/** One game's level, and a way to start it again. */
function gameSection(t: Locale, game: GameInfo) {
  const { levels } = game
  const level = selectField({
    id: `level-${game.id}`,
    label: t.settings.level,
    onChange: (id) => levels.fix(id || null),
  })
  let sure = false
  const reset = textButton({
    id: `reset-${game.id}`,
    text: t.settings.reset,
    look: 'quiet',
    onPress: () => {
      if (sure) {
        game.reset()
        fill()
      } else {
        sure = true
        reset.textContent = t.settings.resetConfirm
      }
    },
  })
  function fill() {
    let number = 0
    level.fill(
      [
        { value: '', text: t.settings.automatic },
        ...levels.groups().map((group) => ({
          group: group.label,
          choices: group.levels.map(({ id, label }) => ({ value: id, text: t.settings.step(++number, label) })),
        })),
      ],
      levels.fixed() ?? '',
    )
    sure = false
    reset.textContent = t.settings.reset
  }
  const heading = `about-${game.id}`
  const element = el(
    'section',
    { class: 'ui-section', 'aria-labelledby': heading },
    el('h3', { id: heading }, game.name(t)),
    el('p', {}, game.about(t, getCurriculum(settings.data.curriculum))),
    level.element,
    reset,
  )
  return { element, fill }
}

/**
 * The one place that talks about the learning (UX-207). Every change is saved
 * at once (UX-9). A new curriculum can change the language, so the page is told.
 */
export function createGrownUps(t: Locale, games: GameInfo[], onCurriculum: () => void) {
  const curriculum = selectField({
    id: 'curriculum',
    label: t.settings.curriculum,
    onChange: (id) => {
      settings.save({ curriculum: id })
      onCurriculum()
    },
  })
  const voice = checkField({ id: 'voice', label: t.settings.voice, onChange: (on) => settings.save({ voice: on }) })
  const sections = games.map((game) => gameSection(t, game))
  const link = (text: string, href: string) => newTabLink({ text, href, opensNewTab: t.shell.opensNewTab })

  const dialog = createDialog({
    id: 'grown-ups',
    title: t.settings.title,
    content: [
      el('p', {}, t.settings.about),
      curriculum.element,
      voice.element,
      ...sections.map((section) => section.element),
      el('p', { class: 'ui-small' }, t.settings.privacy),
      el(
        'p',
        { class: 'ui-small ui-links' },
        link(t.settings.openSource, SOURCE),
        link(t.settings.credits, 'licences.txt'),
      ),
    ],
    close: { text: t.settings.done, look: 'main' },
  })
  return {
    element: dialog.element,
    open() {
      curriculum.fill(
        curricula.map((c) => ({ value: c.id, text: c.label })),
        settings.data.curriculum,
      )
      voice.set(settings.data.voice)
      for (const section of sections) section.fill()
      dialog.open()
    },
  }
}
