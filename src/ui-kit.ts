import '@fontsource/baloo-2/latin-600.css'
import '@fontsource/baloo-2/latin-800.css'
import './ui/tokens.css'
import './ui/kit.css'
import './ui-kit.css'
import {
  bigButton,
  letterButton,
  pillButton,
  roundButton,
  setSwatch,
  sureButton,
  textButton,
  tileButton,
} from './ui/buttons'
import { createDialog } from './ui/dialog'
import {
  banner,
  goalBadge,
  pointer,
  pictureCard,
  progressBar,
  starRow,
  sumBoard,
  sumPicture,
  thought,
  wordmark,
  wordTiles,
} from './ui/display'
import { el, type Child } from './ui/dom'
import { checkField, foldRow, newTabLink, selectField } from './ui/fields'
import { icon, iconNames, type IconName } from './ui/icons'

/** Every control in every state, for checking by eye. Words here are samples, so they aren't in the locale. */

const nothing = () => {}
const section = (title: string, about: string, look: 'sky' | 'paper', ...content: Child[]) =>
  el('section', {}, el('h2', {}, title), el('p', {}, about), el('div', { class: `sample ${look}` }, ...content))

const round = (name: IconName, swatch?: string) => {
  const button = roundButton({ icon: name, label: name, onPress: nothing })
  if (swatch) setSwatch(button, swatch)
  return button
}
const pill = (text: string, state?: 'disabled' | 'up') => {
  const button = pillButton({ onPress: nothing })
  button.textContent = text
  button.disabled = state === 'disabled'
  if (state === 'up') button.classList.add('up')
  return button
}
const tile = (n: number, state?: 'current' | 'locked') =>
  tileButton({
    text: String(n),
    label: `Level ${n}`,
    current: state === 'current',
    locked: state === 'locked',
    onPress: nothing,
  })

const letter = (text: string, state?: 'chosen' | 'spent') => {
  const button = letterButton({ letter: text, label: `Letter ${text}`, onPress: nothing })
  button.set({ chosen: state === 'chosen', spent: state === 'spent' })
  return button.element
}
const word = (text: string, changed: boolean) => {
  const tiles = wordTiles()
  tiles.set(text, { changing: 0, changed })
  return tiles.element
}
const madeUp = wordTiles()
madeUp.set('zat', { changing: 0, changed: true })
madeUp.madeUp('Not a real word!')
const bubble = thought()
bubble.set('art/knight-bridge.webp')
const waiting = bigButton({ icon: 'wand', label: 'Cast the spell', onPress: nothing })
waiting.disabled = true

const goal = goalBadge('castle')
goal.set('12', 'The castle needs 12')
const sum = sumBoard()
sum.set({ sum: '7 − 5 =', total: '2', note: '2 left!' })
const pictured = sumPicture()
pictured.set({ from: 7, off: [3, null], total: null, label: 'Take 3 away from 7' })
const finished = sumPicture()
finished.set({ from: 7, off: [3, 4], total: 0, label: 'Take 3 and 4 away from 7' })
const longest = sumPicture()
longest.set({ from: 20, off: [10, 7, 3], total: 0, label: 'Take 10, 7 and 3 away from 20' })
const arrow = pointer()
arrow.set({ x: 60, y: 120, text: 'Tap!' })
const pointed = el('div', {}, arrow.element)
pointed.style.cssText = 'position: relative; width: 120px; height: 120px'
const bar = progressBar('Loading')
bar.set(0.6)

const select = selectField({ label: 'Level', id: 'kit-select', note: 'A note says what it does.', onChange: nothing })
select.fill(
  [
    { value: 'a', text: 'Automatic' },
    { group: 'Year 1', choices: [{ value: 'b', text: '1. Adding' }] },
  ],
  'a',
)
const on = checkField({ label: 'Spoken help', id: 'kit-on', onChange: nothing })
on.set(true)
const off = checkField({ label: 'Something that is off', id: 'kit-off', onChange: nothing })
const blocked = checkField({ label: 'Something that can’t be changed', id: 'kit-blocked', onChange: nothing })
blocked.set(true, 'A note says why.')
const sure = (id: string) =>
  sureButton({ id, text: 'Delete it', confirm: 'Tap again to delete it', done: 'It’s gone.', onSure: nothing })
const asking = sure('kit-asking')
asking.element.querySelector('button')!.click()
const folded = foldRow({ title: 'A closed row', id: 'kit-folded', content: ['More about it.'] })
folded.setFact('Level 3')
const unfolded = foldRow({ title: 'An open row', id: 'kit-unfolded', content: ['More about it.'] })
unfolded.setFact('Level 1')
unfolded.element.open = true

const dialog = createDialog({
  title: 'Choose a level',
  content: [el('div', { class: 'ui-tiles' }, tile(1), tile(2, 'current'), tile(3, 'locked'))],
  close: { text: 'Close', look: 'icon' },
})

document
  .querySelector('main')!
  .append(
    el('h1', {}, 'UI Kit'),
    el('p', {}, 'Everything around the games is built from these. Tab through the page to check the focus rings.'),
    section(
      'Big button',
      'The one thing to do next. At most one on a screen. The last one is waiting for something else first.',
      'sky',
      bigButton({ icon: 'play', label: 'Play', onPress: nothing }),
      bigButton({ icon: 'retry', label: 'Try again', onPress: nothing }),
      bigButton({ icon: 'wand', label: 'Cast the spell', onPress: nothing }),
      waiting,
    ),
    section(
      'Round button',
      'Everything else a child can press. Always an icon.',
      'sky',
      round('home'),
      round('sound'),
      round('mute'),
      round('settings'),
      round('colour', '#e63950'),
      round('face', '#c98a5b'),
      round('wizard', '#8b46d6'),
      round('helmet'),
      round('sword'),
    ),
    section(
      'Pill',
      'A short fact. A plain label while it can’t be pressed, a button when it can, and gold when it has just gone up.',
      'sky',
      pill('Level 3', 'disabled'),
      pill('Level 3'),
      pill('Level 4', 'up'),
    ),
    section(
      'Tiles',
      'A grid of choices: open, current and locked.',
      'paper',
      el('div', { class: 'ui-tiles' }, tile(1), tile(2, 'current'), tile(3, 'locked')),
    ),
    section(
      'Letters',
      'Letters to choose from: open, chosen and already tried. They change the gold letter of the word.',
      'sky',
      letter('c'),
      letter('h', 'chosen'),
      letter('z', 'spent'),
      word('bat', false),
      word('hat', true),
      madeUp.element,
    ),
    section('Thought bubble', 'A picture of what somebody needs.', 'sky', bubble.element),
    section(
      'Goal, stars and progress',
      'What to aim for, how it went, and how long to wait.',
      'sky',
      goal.element,
      starRow(3, '3 out of 3 stars'),
      starRow(1, '1 out of 3 stars'),
      bar.element,
    ),
    section(
      'Words over a game',
      'Outlined, so they can be read on any picture.',
      'sky',
      wordmark('Knight Bridge'),
      banner('You did it!'),
      sum.element,
      pictured.element,
      finished.element,
      longest.element,
      pointed,
    ),
    section(
      'Picture card',
      'A game to choose. The whole card is one link.',
      'sky',
      pictureCard({ href: 'knight-bridge', picture: 'art/knight-bridge.webp', name: 'Knight Bridge' }),
    ),
    section(
      'Dialog',
      'Closes with its button, Escape or a tap outside.',
      'paper',
      textButton({ text: 'Open a dialog', look: 'main', onPress: dialog.open }),
      textButton({ text: 'Quiet button', look: 'quiet', onPress: nothing }),
    ),
    section(
      'For grown-ups',
      'Fields and links. Never on a child’s screen.',
      'paper',
      select.element,
      on.element,
      off.element,
      blocked.element,
      sure('kit-sure').element,
      asking.element,
      el('div', { class: 'rows' }, folded.element, unfolded.element),
      newTabLink({ text: 'Licences and credits', href: 'licences.txt', opensNewTab: '(opens in a new tab)' }),
    ),
    section(
      'Icons',
      'One picture for each meaning.',
      'paper',
      ...iconNames.map((name) => el('figure', {}, el('i', {}, icon(name)), el('figcaption', {}, name))),
    ),
    dialog.element,
  )
