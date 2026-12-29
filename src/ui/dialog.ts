import { roundButton, textButton } from './buttons'
import { el, type Child } from './dom'

export interface Dialog {
  element: HTMLDialogElement
  open(): void
  close(): void
}

let made = 0

/** A panel over the page. Children get an icon to close it, grown-ups a word. The button, the Escape key or a tap outside all close it. */
export function createDialog(options: {
  title: string
  content: Child[]
  close: { text: string; look: 'main' | 'icon' }
  id?: string
}): Dialog {
  const {
    title,
    content,
    close: { text, look },
    id,
  } = options
  const titleId = `ui-dialog-${++made}`
  const onPress = () => element.close()
  const element = el(
    'dialog',
    { class: 'ui-dialog', id, 'aria-labelledby': titleId },
    el(
      'div',
      { class: 'ui-dialog-body' },
      el('h2', { id: titleId }, title),
      ...content,
      look === 'icon' ? roundButton({ icon: 'close', label: text, onPress }) : textButton({ text, look, onPress }),
    ),
  )
  element.addEventListener('click', (e) => {
    // The body covers the whole panel, so a tap on the dialog itself was outside it.
    if (e.target === element) element.close()
  })
  return { element, open: () => element.showModal(), close: () => element.close() }
}

/** Keys and swipes meant for the game should do nothing while a dialog is open. */
export const dialogIsOpen = () => document.querySelector('dialog[open]') !== null
