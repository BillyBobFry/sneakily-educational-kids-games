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

/** A short word in big tiles, with one letter that the player is changing. */
export function wordTiles() {
  const element = el('div', { class: 'ui-word', role: 'img' })
  return {
    element,
    /** `changing` counts from 0. `changed` is whether the player has picked a new letter for it. */
    set(word: string, { changing, changed }: { changing: number; changed: boolean }) {
      element.setAttribute('aria-label', word)
      element.replaceChildren(
        ...word
          .split('')
          .map((letter, i) =>
            el('b', { class: i !== changing ? undefined : changed ? 'changing changed' : 'changing' }, letter),
          ),
      )
      element.classList.remove('made-up')
    },
    /** Shows that this isn't a word at all: the letters won't stand straight, and `note` says so. */
    madeUp(note: string) {
      element.classList.add('made-up')
      element.append(el('span', {}, note))
      element.setAttribute('aria-label', `${element.getAttribute('aria-label')}. ${note}`)
    },
  }
}

/** What a sum board says: a sum, its total, and a note under it, such as `7 − 5 =`, `2` and `2 left!`. */
export interface SumWords {
  sum: string
  total: string
  note?: string
  /** For a sum with a lot of numbers in it. */
  long?: boolean
  /** Makes the total bounce, because the note is about it. */
  look?: boolean
}

/** What a player has just worked out, on top of a game. Near the top, because a thumb covers the bottom. */
export function sumBoard() {
  const sum = el('span')
  const total = el('b')
  const note = el('p')
  const element = el('div', { class: 'ui-sum', role: 'status', hidden: true }, el('div', {}, sum, ' ', total), note)
  return {
    element,
    /** Null puts it away. */
    set(words: SumWords | null) {
      element.hidden = !words
      if (!words) return
      element.classList.toggle('long', !!words.long)
      element.classList.toggle('look', !!words.look)
      sum.textContent = words.sum
      total.textContent = words.total
      note.textContent = words.note ?? ''
    },
  }
}

/**
 * A sum drawn with the same shapes as the numbers in the game: whoever is coming in a circle, and everybody who
 * takes some off in a shield. An empty shield still needs somebody.
 */
export function sumPicture() {
  const element = el('div', { class: 'ui-sum-picture', role: 'img', hidden: true })
  return {
    element,
    /** `total` is left out until there's something to say. Null puts it away. `label` is the same in words. */
    set(sum: { from: number; off: (number | null)[]; total: number | null; label: string } | null) {
      element.hidden = !sum
      if (!sum) return
      element.setAttribute('aria-label', sum.label)
      element.classList.toggle('long', sum.off.length > 2)
      element.replaceChildren(
        el('b', { class: 'from' }, String(sum.from)),
        ...sum.off.flatMap((n) => [
          '−',
          el('b', { class: n === null ? 'off empty' : 'off' }, n === null ? '' : String(n)),
        ]),
        ...(sum.total === null ? [] : ['=', el('b', { class: 'total' }, String(sum.total))]),
      )
    },
  }
}

/** A big gold arrow that bounces over whatever to press next, with a word on it. */
export function pointer() {
  const word = el('b')
  const element = el('div', { class: 'ui-pointer', role: 'status', hidden: true }, word, icon('arrow'))
  return {
    element,
    /** Where the tip goes, in pixels. Null puts it away. */
    set(at: { x: number; y: number; text: string } | null) {
      element.hidden = !at
      if (!at) return
      if (word.textContent !== at.text) word.textContent = at.text
      element.style.left = `${at.x}px`
      element.style.top = `${at.y}px`
    },
  }
}

/** A thought bubble with a picture of what somebody needs. */
export function thought() {
  const image = el('img', { alt: '', width: '256', height: '256', draggable: 'false' })
  const element = el('div', { class: 'ui-thought' }, image, el('i'), el('i'))
  return {
    element,
    set(picture: string) {
      image.src = picture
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
