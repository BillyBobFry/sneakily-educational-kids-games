import { setVoiceLanguage } from '../audio'
import { curricula, getCurriculum } from '../curriculum'
import { getLocale, type Locale } from '../locale'
import { progress, resetProgress, save } from '../progress'
import { textButton } from '../ui/buttons'
import { createDialog } from '../ui/dialog'
import { el } from '../ui/dom'
import { checkField, newTabLink, selectField } from '../ui/fields'

const SOURCE = 'https://github.com/BillyBobFry/sneakily-educational-kids-games'

/** The one place that talks about the learning. Every change is saved at once (UX-9). */
export function createGrownUps(t: Locale, about: string, onClose: () => void) {
  const curriculum = selectField({
    id: 'curriculum',
    label: t.settings.curriculum,
    onChange: (id) => {
      save({ curriculum: id, fixedStep: null, skill: 0, reached: 0 })
      setVoiceLanguage(getLocale(getCurriculum(id).locale).lang)
      fill()
    },
  })
  const step = selectField({
    id: 'step',
    label: t.settings.level,
    onChange: (id) => save({ fixedStep: id || null }),
  })
  const voice = checkField({ id: 'voice', label: t.settings.voice, onChange: (on) => save({ voice: on }) })

  let sure = false
  const reset = textButton({
    id: 'reset',
    text: t.settings.reset,
    look: 'quiet',
    onPress: () => {
      if (sure) {
        resetProgress()
        fill()
      } else {
        sure = true
        reset.textContent = t.settings.resetConfirm
      }
    },
  })

  function fill() {
    curriculum.fill(curricula.map((c) => ({ value: c.id, text: c.label })), progress.curriculum)
    let number = 0
    step.fill(
      [
        { value: '', text: t.settings.automatic },
        ...getCurriculum(progress.curriculum).stages.map((stage) => ({
          group: stage.label,
          choices: stage.steps.map((s) => ({ value: s.id, text: t.settings.step(++number, s.label) })),
        })),
      ],
      progress.fixedStep ?? '',
    )
    voice.set(progress.voice)
    sure = false
    reset.textContent = t.settings.reset
  }

  const link = (text: string, href: string) => newTabLink({ text, href, opensNewTab: t.shell.opensNewTab })
  const dialog = createDialog({
    id: 'grown-ups',
    title: t.settings.title,
    content: [
      el('p', {}, about),
      curriculum.element,
      step.element,
      voice.element,
      el('p', { class: 'ui-small' }, t.settings.privacy),
      el('p', { class: 'ui-small ui-links' }, link(t.settings.openSource, SOURCE), link(t.settings.credits, 'licences.txt')),
      reset,
    ],
    close: { text: t.settings.done, look: 'main' },
    onClose,
  })
  return {
    element: dialog.element,
    open() {
      fill()
      dialog.open()
    },
  }
}
