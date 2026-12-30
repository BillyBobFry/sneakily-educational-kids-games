import { el } from './dom'
import { icon, type IconName } from './icons'

interface IconButton {
  icon: IconName
  /** Read out by screen readers, because the button itself has no words. */
  label: string
  onPress: () => void
  id?: string
}

function iconButton(look: string, { icon: name, label, onPress, id }: IconButton) {
  const button = el('button', { type: 'button', class: look, id, 'aria-label': label }, icon(name))
  button.addEventListener('click', onPress)
  return button
}

/** The small white buttons: home, sound, settings and choices such as a helmet. */
export const roundButton = (options: IconButton) => iconButton('ui-round', options)

/** The big yellow button: the one thing to do next. At most one on a screen (UX-12). */
export const bigButton = (options: IconButton) => iconButton('ui-big', options)

export function setIconButton(button: HTMLButtonElement, name: IconName, label: string) {
  button.replaceChildren(icon(name))
  button.setAttribute('aria-label', label)
}

/**
 * Makes sure a button hears every tap, for one that's pressed in the middle of dragging things about.
 * Chrome throws away a tap that comes within a quarter of a second of a drag: the finger goes down and up, but there's no click.
 */
export function hearEveryTap(button: HTMLButtonElement) {
  let missing = 0
  let made = -Infinity
  button.addEventListener('pointerup', (e) => {
    const { left, right, top, bottom } = button.getBoundingClientRect()
    const inside = e.clientX >= left && e.clientX <= right && e.clientY >= top && e.clientY <= bottom
    if (e.pointerType !== 'touch' || !inside) return
    clearTimeout(missing)
    missing = window.setTimeout(() => {
      made = performance.now()
      button.click()
    }, 80)
  })
  button.addEventListener(
    'click',
    (e) => {
      clearTimeout(missing)
      // The real one turned up late, so it's been heard already.
      if (e.isTrusted && performance.now() - made < 400) e.stopImmediatePropagation()
    },
    true,
  )
}

/** Colours a `colour` or `face` icon to show the current choice. */
export function setSwatch(element: HTMLElement, colour: string) {
  element.style.setProperty('--swatch', colour)
}

/** Shows a short fact, such as the level. It only looks like a button while it is one. */
export function pillButton({ onPress, id }: { onPress: () => void; id?: string }) {
  const button = el('button', { type: 'button', class: 'ui-pill', id })
  button.addEventListener('click', onPress)
  return button
}

/** One of a grid of choices. A locked tile shows a padlock and can't be pressed. */
export function tileButton(options: {
  text: string
  label: string
  current: boolean
  locked: boolean
  onPress: () => void
}) {
  const { text, label, current, locked, onPress } = options
  const button = el(
    'button',
    {
      type: 'button',
      class: 'ui-tile',
      'aria-label': label,
      'aria-current': current ? 'true' : undefined,
      disabled: locked,
    },
    locked ? icon('lock') : text,
  )
  button.addEventListener('click', onPress)
  return button
}

/** One letter to choose. Choosing it again changes nothing. */
export function letterButton({ letter, label, onPress }: { letter: string; label: string; onPress: () => void }) {
  const button = el('button', { type: 'button', class: 'ui-letter', 'aria-label': label }, letter)
  button.addEventListener('click', onPress)
  return {
    element: button,
    /** Letters can be `spent`, which turns them off. */
    set({ chosen, spent }: { chosen: boolean; spent: boolean }) {
      button.disabled = spent
      button.setAttribute('aria-pressed', String(chosen))
    },
  }
}

/** A button with words, for dialogs. `main` is the one that finishes the job. */
export function textButton(options: { text: string; look: 'main' | 'quiet'; onPress: () => void; id?: string }) {
  const { text, look, onPress, id } = options
  const button = el('button', { type: 'button', class: `ui-text-button ${look}`, id }, text)
  button.addEventListener('click', onPress)
  return button
}

/**
 * A quiet button that asks twice before deleting something (UX-15). The first press changes
 * its words to `confirm`, and `done` appears underneath after the second. Going elsewhere calls it off.
 */
export function sureButton(options: { text: string; confirm: string; done: string; onSure: () => void; id?: string }) {
  const { text, confirm, done, onSure, id } = options
  let sure = false
  const ask = (asking: boolean) => {
    sure = asking
    button.textContent = asking ? confirm : text
    button.classList.toggle('sure', asking)
  }
  const button = textButton({ text, look: 'quiet', id, onPress: () => {} })
  const status = el('p', { class: 'ui-status', role: 'status' })
  const element = el('div', { class: 'ui-sure' }, button, status)
  button.addEventListener('click', (e) => {
    // The second half of a double tap is a stray tap, not an answer (UX-204).
    if (e.detail > 1) return
    status.textContent = ''
    if (!sure) return ask(true)
    ask(false)
    onSure()
    status.textContent = done
  })
  button.addEventListener('blur', () => ask(false))
  return {
    element,
    /** Says what happened, for when the button that was pressed has been replaced by this one. */
    sayDone() {
      status.textContent = done
      button.focus({ preventScroll: true })
      element.scrollIntoView({ block: 'center' })
    },
    /** Goes back to how it began, such as when its dialog opens again. */
    reset() {
      ask(false)
      status.textContent = ''
    },
  }
}
