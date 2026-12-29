import { el } from './dom'
import { icon } from './icons'

export interface Choice {
  value: string
  text: string
}

/** One choice from a list. Choices can sit under group headings. */
export function selectField(options: { label: string; id: string; onChange: (value: string) => void }) {
  const select = el('select', { id: options.id })
  select.addEventListener('change', () => options.onChange(select.value))
  return {
    element: el('div', { class: 'ui-field' }, el('label', { for: options.id }, options.label), select),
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

/** Something that is on or off, and changes at once. */
export function checkField(options: { label: string; id: string; onChange: (on: boolean) => void }) {
  const input = el('input', { type: 'checkbox', id: options.id })
  input.addEventListener('change', () => options.onChange(input.checked))
  return {
    element: el('label', { class: 'ui-check' }, input, options.label),
    set(on: boolean) {
      input.checked = on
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
