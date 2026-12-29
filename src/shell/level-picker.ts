import { currentLevel, highestLevel, levelCount } from '../levels'
import type { Locale } from '../locale'
import { tileButton } from '../ui/buttons'
import { createDialog } from '../ui/dialog'
import { el } from '../ui/dom'

/** Any level already reached can be played again. The rest show a padlock. */
export function createLevelPicker(t: Locale, onChoose: (level: number) => void) {
  const tiles = el('div', { class: 'ui-tiles' })
  const dialog = createDialog({
    id: 'levels',
    title: t.shell.chooseLevel,
    content: [tiles],
    close: { text: t.shell.close, look: 'quiet' },
  })
  const tile = (i: number) => {
    const locked = i > highestLevel()
    return tileButton({
      text: String(i + 1),
      label: locked ? t.shell.levelLocked(i + 1) : t.shell.level(i + 1),
      current: i === currentLevel(),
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
      const all = Array.from({ length: levelCount() }, (_, i) => tile(i))
      tiles.replaceChildren(...all)
      dialog.open()
      all[currentLevel()].focus()
    },
  }
}
