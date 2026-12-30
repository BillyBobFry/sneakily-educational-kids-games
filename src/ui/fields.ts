import { el, type Child } from './dom'
import { icon } from './icons'

export interface Choice {
  value: string
  text: string
}

/** A line under a field that says more about it. */
const noteFor = (id: string, text = '') => el('p', { class: 'ui-note', id: `${id}-note` }, text)

/** One choice from a list. Choices can sit under group headings. `note` says what it does. */
export function selectField(options: { label: string; id: string; note?: string; onChange: (value: string) => void }) {
  const { id } = options
  const select = el('select', { id, 'aria-describedby': `${id}-note` })
  const note = noteFor(id, options.note)
  select.addEventListener('change', () => options.onChange(select.value))
  return {
    element: el('div', { class: 'ui-field' }, el('label', { for: id }, options.label), select, note),
    /** For a note that depends on what's chosen, such as the whole of something too long for the list. */
    setNote(text: string) {
      note.textContent = text
    },
    focus: () => select.focus(),
    fill(choices: (Choice | { group: string; choices: Choice[] })[], value: string) {
      const option = (c: Choice) => new Option(c.text, c.value)
      select.replaceChildren(
        ...choices.map((c) =>
          'group' in c ? el('optgroup', { label: c.group }, ...c.choices.map(option)) : option(c),
        ),
      )
      select.value = value
    },
  }
}

/** Something that is on or off, and changes at once. While it can't be changed, a note says why. */
export function checkField(options: { label: string; id: string; onChange: (on: boolean) => void }) {
  const { id } = options
  const input = el('input', { type: 'checkbox', id, 'aria-describedby': `${id}-note` })
  const note = noteFor(id)
  input.addEventListener('change', () => options.onChange(input.checked))
  return {
    element: el('div', {}, el('label', { class: 'ui-check' }, input, options.label), note),
    /** `blocked` is the reason it does nothing for now. It keeps its own setting meanwhile. */
    set(on: boolean, blocked = '') {
      input.checked = on
      input.disabled = blocked !== ''
      note.textContent = blocked
    },
  }
}

/** A row that opens to show more. `fact` stays in view, so that rows can be compared while they're closed. */
export function foldRow(options: { title: string; id: string; content: Child[] }) {
  const fact = el('span', {})
  const element = el(
    'details',
    { class: 'ui-fold', id: options.id },
    el('summary', {}, el('h4', {}, options.title), fact, icon('more')),
    el('div', {}, ...options.content),
  )
  return {
    element,
    setFact(text: string) {
      fact.textContent = text
    },
    close() {
      element.open = false
    },
  }
}

/** A link that leaves the game open behind it. For grown-ups only (UX-207). */
export function newTabLink(options: { text: string; href: string; opensNewTab: string }) {
  return el(
    'a',
    { class: 'ui-link', href: options.href, target: '_blank', rel: 'noopener' },
    options.text,
    icon('newTab'),
    el('span', { class: 'ui-hidden' }, ` ${options.opensNewTab}`),
  )
}
