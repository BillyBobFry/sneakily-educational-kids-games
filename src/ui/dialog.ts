import { textButton } from './buttons'
import { el, type Child } from './dom'

export interface Dialog {
  element: HTMLDialogElement
  open(): void
  close(): void
}

let made = 0

/** A panel over the game. The button, the Escape key or a tap outside all close it. */
export function createDialog(options: {
  title: string
  content: Child[]
  close: { text: string; look: 'main' | 'quiet' }
  id?: string
  onClose?: () => void
}): Dialog {
  const { title, content, close, id, onClose } = options
  const titleId = `ui-dialog-${++made}`
  const element = el(
    'dialog',
    { class: 'ui-dialog', id, 'aria-labelledby': titleId },
    el(
      'div',
      { class: 'ui-dialog-body' },
      el('h2', { id: titleId }, title),
      ...content,
      textButton({ ...close, onPress: () => element.close() }),
    ),
  )
  element.addEventListener('click', (e) => {
    // The body covers the whole panel, so a tap on the dialog itself was outside it.
    if (e.target === element) element.close()
  })
  if (onClose) element.addEventListener('close', onClose)
  return { element, open: () => element.showModal(), close: () => element.close() }
}

/** Keys and swipes meant for the game should do nothing while a dialog is open. */
export const dialogIsOpen = () => document.querySelector('dialog[open]') !== null
