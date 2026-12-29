import { hush, setVoiceLanguage, sfx, unlockAudio } from '../audio'
import { getCurriculum } from '../curriculum'
import { getLocale } from '../locale'
import { canChooseLevel, chooseLevel, currentLevel } from '../levels'
import { progress, save } from '../progress'
import { bigButton, pillButton, roundButton, setIconButton } from '../ui/buttons'
import { banner, goalBadge, progressBar, starRow, wordmark } from '../ui/display'
import { el } from '../ui/dom'
import { icon, type IconName } from '../ui/icons'
import { createGrownUps } from './grown-ups'
import { createLevelPicker } from './level-picker'

/**
 * Everything around a game: the title screen, the buttons along the top, the
 * result, the level picker and the grown-ups' settings. A game draws its world
 * in `shell.world` and tells the shell what has happened.
 */
export interface ShellOptions {
  name: string
  /** One or two sentences for grown-ups about what the player does. */
  about: string
  goalIcon: IconName
  loadingIcon: IconName
  /** Buttons above Play on the title screen, such as choosing a helmet. */
  extras?: HTMLElement[]
  /** Go back to the title screen, with a new round ready. */
  toTitle: () => void
  /** Play the round that is ready. */
  play: () => void
  /** Start a new round and play it. */
  next: () => void
  /** Have another go after losing. */
  retry: () => void
}

export interface Outcome {
  won: boolean
  /** Says what happened, such as "New helmet!" or "3 more needed!". */
  heading: string
  /** Stars after a win. */
  stars?: number
  /** A picture of what was missing after a loss. Never a cross (UX-202). */
  picture?: HTMLElement
  levelUp: boolean
}

export type Shell = ReturnType<typeof createShell>

export function createShell(root: HTMLElement, options: ShellOptions) {
  const text = () => getLocale(getCurriculum(progress.curriculum).locale)
  const t = text()
  setVoiceLanguage(t.lang)
  document.documentElement.lang = t.lang
  document.title = options.name

  // Browsers only allow sound after a tap, so any button will do.
  root.addEventListener('click', unlockAudio, true)

  const world = el('div', { class: 'shell-world' })

  // ---- Along the top ----

  const levelPicker = createLevelPicker(t, (level) => {
    chooseLevel(level)
    options.next()
  })
  const grownUps = createGrownUps(t, options.about, options.toTitle)
  const settings = roundButton({ id: 'settings', icon: 'settings', label: t.settings.title, onPress: grownUps.open })
  const home = roundButton({ id: 'home', icon: 'home', label: t.shell.home, onPress: options.toTitle })
  const goal = goalBadge(options.goalIcon)
  const level = pillButton({ id: 'level', onPress: levelPicker.open })
  const sound = roundButton({
    id: 'sound',
    icon: 'sound',
    label: t.shell.soundOff,
    onPress: () => {
      save({ sound: !progress.sound })
      if (progress.sound) sfx.pick()
      else hush()
      showSound()
    },
  })
  const showSound = () =>
    progress.sound
      ? setIconButton(sound, 'sound', t.shell.soundOff)
      : setIconButton(sound, 'mute', t.shell.soundOn)

  // ---- Screens ----

  const title = el(
    'section',
    { class: 'shell-title' },
    wordmark(options.name),
    el(
      'div',
      { class: 'shell-actions' },
      el('div', { class: 'shell-extras' }, ...(options.extras ?? [])),
      bigButton({ id: 'play', icon: 'play', label: t.shell.play, onPress: options.play }),
    ),
  )

  let won = false
  const heading = banner()
  const badge = el('div', { class: 'shell-badge' })
  const go = bigButton({
    id: 'go',
    icon: 'play',
    label: t.shell.next,
    onPress: () => (won ? options.next() : options.retry()),
  })
  const result = el('section', { class: 'shell-result', 'aria-live': 'polite', hidden: true }, heading, badge, go)

  const bar = progressBar(t.shell.loading)
  const loadAgain = roundButton({ icon: 'retry', label: t.shell.retry, onPress: () => {} })
  loadAgain.hidden = true
  const curtain = el(
    'div',
    { class: 'shell-loading' },
    el('i', {}, icon(options.loadingIcon)),
    bar.element,
    loadAgain,
  )

  root.replaceChildren(
    world,
    el('header', { class: 'shell-top' }, settings, home, goal.element, level, sound),
    title,
    result,
    curtain,
    levelPicker.element,
    grownUps.element,
  )
  showSound()

  const showLevel = () => {
    level.textContent = text().shell.level(currentLevel() + 1)
  }

  function show(screen: 'title' | 'playing' | 'result') {
    root.dataset.screen = screen
    title.hidden = screen !== 'title'
    result.hidden = screen !== 'result'
    showLevel()
    // While playing it only says which level this is, so a stray tap does nothing.
    level.disabled = screen === 'playing' || !canChooseLevel()
    level.classList.remove('up')
  }

  return {
    /** Where the game draws. */
    world,

    showTitle: () => show('title'),
    showPlaying: () => show('playing'),
    showResult(outcome: Outcome) {
      won = outcome.won
      show('result')
      level.classList.toggle('up', outcome.levelUp)
      heading.textContent = outcome.heading
      badge.replaceChildren()
      if (outcome.stars !== undefined) {
        badge.append(starRow(outcome.stars, t.shell.stars(outcome.stars)))
        for (let i = 0; i < outcome.stars; i++) setTimeout(() => sfx.star(i), 150 + i * 220)
      }
      if (outcome.picture) badge.append(outcome.picture)
      setIconButton(go, won ? 'play' : 'retry', won ? t.shell.next : t.shell.retry)
      go.focus({ preventScroll: true })
    },

    /** The number to aim for, and how to say it. */
    setGoal: goal.set,

    /** Runs `load` behind the loading screen. If it fails, waits for a tap and tries again. */
    async load<T>(load: (progress: (fraction: number) => void) => Promise<T>): Promise<T> {
      for (;;) {
        try {
          return await load(bar.set)
        } catch (error) {
          console.error(error)
          loadAgain.hidden = false
          await new Promise((resolve) => loadAgain.addEventListener('click', resolve, { once: true }))
          loadAgain.hidden = true
        }
      }
    },
    loaded() {
      bar.set(1)
      curtain.classList.add('gone')
    },
  }
}
