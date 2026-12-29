import { speak } from '../audio'
import type { Levels } from '../levels'
import type { Locale } from '../locale'
import { tileButton } from '../ui/buttons'
import { createDialog } from '../ui/dialog'
import { el } from '../ui/dom'

/** Any level already reached can be played again. The rest show a padlock. */
export function createLevelPicker(t: Locale, levels: Levels, onChoose: (level: number) => void) {
  const tiles = el('div', { class: 'ui-tiles' })
  const dialog = createDialog({
    id: 'levels',
    title: t.shell.chooseLevel,
    content: [tiles],
    close: { text: t.shell.close, look: 'icon' },
  })
  const tile = (i: number) => {
    const locked = i > levels.highest()
    return tileButton({
      text: String(i + 1),
      label: locked ? t.shell.levelLocked(i + 1) : t.shell.level(i + 1),
      current: i === levels.current(),
      locked,
      onPress: () => {
        dialog.close()
        onChoose(i)
      },
    })
  }
  return {
    element: dialog.element,
    open() {
      const all = Array.from({ length: levels.count() }, (_, i) => tile(i))
      tiles.replaceChildren(...all)
      dialog.open()
      all[levels.current()].focus()
      speak(t.shell.chooseLevel)
    },
  }
}
