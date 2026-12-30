import { curricula, getCurriculum, getYear } from '../curriculum'
import { isHidden, type GameInfo } from '../games/info'
import type { Locale } from '../locale'
import { settings } from '../settings'
import { deleteEverything } from '../storage'
import { sureButton } from '../ui/buttons'
import { createDialog } from '../ui/dialog'
import { el } from '../ui/dom'
import { checkField, foldRow, newTabLink, selectField } from '../ui/fields'
import { setSound } from './page'

const SOURCE = 'https://github.com/BillyBobFry/sneakily-educational-kids-games'

/** Why the settings had to be drawn again: a curriculum was chosen, or deleting everything changed it. */
type Redrawn = 'chosen' | 'deleted'

/** One game: what it teaches, its level, and a way to start it again. */
function gameRow(t: Locale, game: GameInfo) {
  const { levels } = game
  const level = selectField({
    id: `level-${game.id}`,
    label: t.settings.level,
    onChange: (id) => {
      levels.fix(id || null)
      fill()
    },
  })
  const reset = sureButton({
    id: `reset-${game.id}`,
    text: t.settings.reset,
    confirm: t.settings.resetConfirm,
    done: t.settings.resetDone,
    onSure: () => {
      game.reset()
      fill()
    },
  })
  const row = foldRow({
    id: `about-${game.id}`,
    title: game.name(t),
    content: [el('p', {}, game.about(t)), level.element, reset.element],
  })
  function fill() {
    let number = 0
    level.fill(
      [
        { value: '', text: t.settings.automatic },
        // Not years that this game has nothing for (UX-54).
        ...levels
          .groups()
          .filter((group) => group.levels.length)
          .map((group) => ({
            group: group.label,
            choices: group.levels.map(({ id, label }) => ({ value: id, text: t.settings.step(++number, label) })),
          })),
      ],
      levels.fixed() ?? '',
    )
    const now = levels.current() + 1
    const { label } = levels.groups().flatMap((group) => group.levels)[levels.current()]
    level.setNote(t.settings.levelNow(now, label))
    const fact = levels.canChoose() ? t.shell.level(now) : t.settings.fixedAt(now)
    row.setFact(isHidden(game) ? t.settings.hidden : fact)
  }
  return {
    element: row.element,
    fill,
    /** Closed, with nothing half deleted. */
    tidy() {
      row.close()
      reset.reset()
    },
  }
}

/**
 * The one place that talks about the learning (UX-207). What's for every game comes first, then
 * a row for each. Every change is saved at once (UX-9). A new curriculum can change the language,
 * the page has a sound button too, and which games it shows can change, so the page is told about all three.
 */
export function createGrownUps(
  t: Locale,
  games: GameInfo[],
  {
    onCurriculum,
    onSound,
    onGames,
  }: { onCurriculum: (why: Redrawn) => void; onSound: () => void; onGames: () => void },
) {
  const curriculum = selectField({
    id: 'curriculum',
    label: t.settings.curriculum,
    onChange: (id) => {
      settings.save({ curriculum: id })
      onCurriculum('chosen')
    },
  })
  const year = selectField({
    id: 'year',
    label: t.settings.year,
    note: t.settings.yearNote,
    onChange: (id) => {
      settings.save({ year: id })
      onGames()
      fill()
    },
  })
  const hideTooHard = checkField({
    id: 'hide-too-hard',
    label: t.settings.hideTooHard,
    onChange: (on) => {
      settings.save({ hideTooHard: on })
      onGames()
      fill()
    },
  })
  const sound = checkField({
    id: 'sound-on',
    label: t.settings.sound,
    onChange: (on) => {
      setSound(on)
      onSound()
      fill()
    },
  })
  const voice = checkField({ id: 'voice', label: t.settings.voice, onChange: (on) => settings.save({ voice: on }) })
  const rows = games.map((game) => gameRow(t, game))
  const deleteAll = sureButton({
    id: 'delete-everything',
    text: t.settings.deleteAll,
    confirm: t.settings.deleteAllConfirm,
    done: t.settings.deleteAllDone,
    onSure: () => {
      const before = settings.data.curriculum
      deleteEverything()
      onSound()
      onGames()
      if (settings.data.curriculum === before) fill()
      else onCurriculum('deleted')
    },
  })
  const link = (text: string, href: string) => newTabLink({ text, href, opensNewTab: t.shell.opensNewTab })
  const section = (id: string, title: string, ...content: HTMLElement[]) =>
    el('section', { class: 'ui-section', 'aria-labelledby': id }, el('h3', { id }, title), ...content)

  /** Shows everything as it's saved now. */
  function fill() {
    const { stages } = getCurriculum(settings.data.curriculum)
    curriculum.fill(
      curricula.map((c) => ({ value: c.id, text: c.label })),
      settings.data.curriculum,
    )
    year.fill(
      stages.map((stage) => ({ value: stage.id, text: stage.label })),
      getYear(settings.data.curriculum, settings.data.year).id,
    )
    // Nothing to choose between (UX-54).
    year.element.hidden = stages.length < 2
    hideTooHard.set(settings.data.hideTooHard)
    sound.set(settings.data.sound)
    voice.set(settings.data.voice, settings.data.sound ? '' : t.settings.voiceNeedsSound)
    for (const row of rows) row.fill()
  }

  const dialog = createDialog({
    id: 'grown-ups',
    title: t.settings.title,
    content: [
      el('p', {}, t.settings.about),
      section(
        'all-games',
        t.settings.allGames,
        curriculum.element,
        year.element,
        hideTooHard.element,
        sound.element,
        voice.element,
      ),
      section('each-game', t.settings.eachGame, ...rows.map((row) => row.element)),
      el(
        'div',
        { class: 'ui-section' },
        deleteAll.element,
        el('p', { class: 'ui-small' }, t.settings.privacy),
        el(
          'p',
          { class: 'ui-small ui-links' },
          link(t.settings.openSource, SOURCE),
          link(t.settings.credits, 'licences.txt'),
        ),
      ),
    ],
    close: t.shell.close,
    done: t.settings.done,
  })
  return {
    element: dialog.element,
    /** `why` is for opening again with a new curriculum, to carry on from the same place. */
    open(why?: Redrawn) {
      fill()
      for (const row of rows) row.tidy()
      deleteAll.reset()
      dialog.open()
      if (why === 'chosen') curriculum.focus()
      if (why === 'deleted') deleteAll.sayDone()
    },
  }
}
