import { roundButton, textButton } from './buttons'
import { el, type Child } from './dom'

export interface Dialog {
  element: HTMLDialogElement
  open(): void
  close(): void
}

let made = 0

/**
 * Ignores the second half of a double tap, which would press whatever was behind the dialog (UX-204).
 * Only near the first tap, because one somewhere else is meant. Keys have no `detail`, and always work.
 */
function ignoreSecondTap(first: MouseEvent) {
  const ignore = (e: MouseEvent) => {
    if (!e.detail || Math.hypot(e.clientX - first.clientX, e.clientY - first.clientY) > 40) return
    e.preventDefault()
    e.stopPropagation()
  }
  addEventListener('click', ignore, true)
  setTimeout(() => removeEventListener('click', ignore, true), 500)
}

/** A panel over the page. The button in its top right corner, the Escape key or a tap outside all close it (UX-205). */
export function createDialog(options: {
  title: string
  content: Child[]
  /** Read out by screen readers for the button in the corner. */
  close: string
  /** Words for a second button at the end, for a panel long enough to finish somewhere else. */
  done?: string
  id?: string
}): Dialog {
  const { title, content, close, done, id } = options
  const titleId = `ui-dialog-${++made}`
  const onPress = () => element.close()
  const element = el(
    'dialog',
    { class: 'ui-dialog', id, 'aria-labelledby': titleId },
    el(
      'div',
      { class: 'ui-dialog-body' },
      el(
        'div',
        { class: 'ui-dialog-top' },
        el('h2', { id: titleId }, title),
        roundButton({ icon: 'close', label: close, onPress }),
      ),
      ...content,
      ...(done ? [textButton({ text: done, look: 'main', onPress })] : []),
    ),
  )
  element.addEventListener('click', (e) => {
    // The body covers the whole panel, so a tap on the dialog itself was outside it.
    if (e.target === element) element.close()
    if (!element.open && e.detail) ignoreSecondTap(e)
  })
  return {
    element,
    open() {
      element.showModal()
      // Browsers remember how far down it was last time.
      element.scrollTop = 0
    },
    close: () => element.close(),
  }
}

/** Keys and swipes meant for the game should do nothing while a dialog is open. */
export const dialogIsOpen = () => document.querySelector('dialog[open]') !== null
