import { el } from './dom'
import { icon, type IconName } from './icons'

/** A game's name in big outlined letters, one word to a line, the last in gold. */
export function wordmark(name: string) {
  const words = name.split(' ').map((word) => el('span', { 'data-word': word }, word))
  return el('h1', { class: 'ui-wordmark' }, ...words.flatMap((word, i) => (i ? [' ', word] : [word])))
}

/** Outlined words that stay readable on top of any picture. */
export const banner = (text = '') => el('h2', { class: 'ui-banner' }, text)

/** Stars earned out of three. They pop in one after another. */
export function starRow(earned: number, label: string) {
  const stars = [0, 1, 2].map((i) => {
    const star = el('i', { class: i < earned ? 'on' : undefined }, icon('star'))
    star.style.setProperty('--i', String(i))
    return star
  })
  return el('div', { class: 'ui-stars', role: 'img', 'aria-label': label }, ...stars)
}

/** What the player is aiming for, such as a castle that needs 12 knights. */
export function goalBadge(name: IconName) {
  const value = el('b')
  const element = el('div', { class: 'ui-goal', role: 'img' }, icon(name), value)
  return {
    element,
    set(text: string, label: string) {
      value.textContent = text
      element.setAttribute('aria-label', label)
    },
  }
}

export function progressBar(label: string) {
  const fill = el('b')
  const element = el(
    'div',
    { class: 'ui-progress', role: 'progressbar', 'aria-label': label, 'aria-valuemin': '0', 'aria-valuemax': '100' },
    fill,
  )
  return {
    element,
    /** From 0 to 1. */
    set(fraction: number) {
      const percent = Math.round(fraction * 100)
      fill.style.width = `${percent}%`
      element.setAttribute('aria-valuenow', String(percent))
    },
  }
}

/** A picture to press, with a name under it. Goes to another page. */
export function pictureCard({ href, picture, name }: { href: string; picture: string; name: string }) {
  return el(
    'a',
    { class: 'ui-card', href, draggable: 'false' },
    el('img', { src: picture, alt: '', width: '900', height: '750', draggable: 'false' }),
    el('span', {}, name),
  )
}
