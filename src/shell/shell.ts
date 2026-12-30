import { hush, sfx } from '../audio'
import type { GameInfo } from '../games/info'
import { bigButton, hearEveryTap, pillButton, roundButton, setIconButton } from '../ui/buttons'
import { banner, goalBadge, progressBar, starRow, wordmark } from '../ui/display'
import { el } from '../ui/dom'
import { icon, type IconName } from '../ui/icons'
import { createLevelPicker } from './level-picker'
import { soundButton, speakLocale, startPage } from './page'

/**
 * Everything around a game: the title screen, the buttons along the top, the
 * result and the level picker. A game draws its world in `shell.world` and tells
 * the shell what has happened.
 */
export interface ShellOptions {
  game: GameInfo
  goalIcon: IconName
  loadingIcon: IconName
  /** Buttons above Play on the title screen, such as choosing a helmet. */
  extras?: HTMLElement[]
  /**
   * Whether somebody who does nothing would lose. It gives the game a pause button (UX-215),
   * and the game must stand still while `shell.paused()`.
   */
  hurries?: boolean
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
  const { levels } = options.game
  startPage(root)
  const t = speakLocale(options.game.name)

  const world = el('div', { class: 'shell-world' })

  // ---- Along the top ----

  const levelPicker = createLevelPicker(t, levels, (level) => {
    levels.choose(level)
    options.next()
  })
  // Always the way out: from a round to the title screen, and from there to all the games.
  const home = roundButton({
    id: 'home',
    icon: 'home',
    label: t.shell.home,
    onPress: () => {
      if (root.dataset.screen === 'title') location.assign('./')
      else options.toTitle()
    },
  })
  const goal = goalBadge(options.goalIcon)
  const level = pillButton({ id: 'level', onPress: levelPicker.open })

  // ---- Pausing ----

  const pause = roundButton({ id: 'pause', icon: 'pause', label: t.shell.pause, onPress: () => pauseGame() })
  hearEveryTap(pause)
  const carryOn = bigButton({ id: 'carry-on', icon: 'play', label: t.shell.carryOn, onPress: () => show('playing') })
  const pausedWord = banner()
  pausedWord.textContent = t.shell.paused
  const paused = el(
    'section',
    { class: 'shell-paused', hidden: true },
    el('div', { class: 'shell-result' }, pausedWord, carryOn),
  )
  function pauseGame() {
    if (root.dataset.screen !== 'playing') return
    hush()
    show('paused')
    carryOn.focus({ preventScroll: true })
  }
  if (options.hurries) {
    root.dataset.hurries = ''
    // Nobody should come back to find that they've lost.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) pauseGame()
    })
  }

  // ---- Screens ----

  const title = el(
    'section',
    { class: 'shell-title' },
    wordmark(options.game.name(t)),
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
  // Words for a grown-up. The button is all a child needs (UX-14).
  const problem = el('p', { role: 'alert' })
  const curtain = el(
    'div',
    { class: 'shell-loading' },
    el('i', {}, icon(options.loadingIcon)),
    bar.element,
    loadAgain,
    problem,
  )

  root.replaceChildren(
    world,
    paused,
    el(
      'header',
      { class: 'shell-top' },
      home,
      goal.element,
      level,
      soundButton(t).element,
      ...(options.hurries ? [pause] : []),
    ),
    title,
    result,
    curtain,
    levelPicker.element,
  )

  const showLevel = () => {
    level.textContent = t.shell.level(levels.current() + 1)
  }

  function show(screen: 'title' | 'playing' | 'paused' | 'result') {
    if (screen === 'title') hush()
    root.dataset.screen = screen
    title.hidden = screen !== 'title'
    result.hidden = screen !== 'result'
    paused.hidden = screen !== 'paused'
    // The game can be seen while it's paused, but not played.
    world.inert = screen === 'paused'
    showLevel()
    // While playing it only says which level this is, so a stray tap does nothing.
    level.disabled = screen === 'playing' || screen === 'paused' || !levels.canChoose()
    level.classList.remove('up')
  }

  return {
    /** Where the game draws. */
    world,

    showTitle: () => show('title'),
    showPlaying: () => show('playing'),
    /** Whether the game should stand still, and ignore keys and fingers. */
    paused: () => root.dataset.screen === 'paused',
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
          problem.textContent = t.shell.loadFailed
          await new Promise((resolve) => loadAgain.addEventListener('click', resolve, { once: true }))
          loadAgain.hidden = true
          problem.textContent = ''
        }
      }
    },
    loaded() {
      bar.set(1)
      curtain.classList.add('gone')
    },
  }
}
