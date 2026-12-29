import { hush, sfx, unlockAudio } from '../../audio'
import { words } from '../../settings'
import { createShell } from '../../shell/shell'
import { bigButton, letterButton, roundButton, setSwatch } from '../../ui/buttons'
import { dialogIsOpen } from '../../ui/dialog'
import { thought, wordTiles } from '../../ui/display'
import { el } from '../../ui/dom'
import { icon } from '../../ui/icons'
import { loadArt } from '../../world/art'
import { colours, skins } from '../../world/looks'
import { run } from '../../world/stage'
import { wanted, WizardGame, type Result } from './game'
import { wizard } from './info'
import { levels, progress, save } from './progress'
import { placeOf, type Stop } from './round'
import './wizard.css'

/** How long to wait before a hand shows what can be pressed, in milliseconds. */
const HINT = 6000

export async function startWizard(root: HTMLElement) {
  const t = words()

  // ---- Choosing how the wizard looks ----

  const choices = { colour: colours, skin: skins }
  const wardrobeButton = (kind: keyof typeof choices) =>
    roundButton({
      id: kind,
      icon: kind === 'colour' ? 'wizard' : 'face',
      label: t.wizard[kind],
      onPress: () => {
        save({ [kind]: (progress[kind] + 1) % choices[kind].length })
        game.dress()
        showWardrobe()
        sfx.pick()
      },
    })
  const wardrobe = { colour: wardrobeButton('colour'), skin: wardrobeButton('skin') }
  const showWardrobe = () => {
    setSwatch(wardrobe.colour, colours[progress.colour % colours.length])
    setSwatch(wardrobe.skin, skins[progress.skin % skins.length])
  }

  // ---- Everything around the game ----

  const shell = createShell(root, {
    game: wizard,
    goalIcon: 'spell',
    loadingIcon: 'wizard',
    extras: Object.values(wardrobe),
    toTitle: () => game.toTitle(),
    play: () => game.play(),
    next: () => game.next(),
    retry: () => game.retry(),
  })

  const canvas = el('canvas')
  const word = wordTiles()
  const floating = el('div', { class: 'wizard-word', hidden: true }, word.element)
  const thoughts = thought()
  const bubble = el('div', { class: 'wizard-thoughts', hidden: true }, thoughts.element)
  const letters = el('div', { class: 'wizard-letters' })
  const wand = bigButton({ id: 'cast', icon: 'wand', label: t.wizard.cast, onPress: () => cast() })
  const hint = el('div', { class: 'wizard-hint', hidden: true }, icon('hand'))
  const byLetters = el('div', { class: 'wizard-by' }, letters)
  const byWand = el('div', { class: 'wizard-by' }, wand)
  const tray = el('div', { class: 'wizard-tray', hidden: true }, byLetters, byWand)
  shell.world.append(canvas, floating, bubble, tray)

  // ---- Choosing a letter ----

  let stop: Stop | null = null
  let spent: ReadonlySet<string> = new Set()
  let chosen: string | null = null
  let buttons = new Map<string, ReturnType<typeof letterButton>>()
  let hintTimer = 0

  const showHint = () => {
    clearTimeout(hintTimer)
    hint.hidden = true
    hintTimer = window.setTimeout(() => {
      // Over all the letters in turn, or on the wand. Never at one letter (UX-209).
      const spot = chosen === null ? byLetters : byWand
      spot.append(hint)
      hint.hidden = false
    }, HINT)
  }
  const showChoice = () => {
    if (!stop) return
    const { problem } = stop
    const changing = placeOf(problem)
    const shown = problem.start.split('')
    if (chosen) shown[changing] = chosen
    word.set(shown.join(''), { changing, changed: chosen !== null })
    for (const [letter, button] of buttons) button.set({ chosen: letter === chosen, spent: spent.has(letter) })
    wand.disabled = chosen === null
    showHint()
  }
  const choose = (letter: string) => {
    if (tray.hidden || !buttons.has(letter) || spent.has(letter)) return
    unlockAudio()
    if (chosen !== letter) sfx.pick()
    chosen = letter
    showChoice()
  }
  const cast = () => {
    if (tray.hidden || !chosen) return
    game.cast(chosen)
  }
  const putAway = () => {
    clearTimeout(hintTimer)
    tray.hidden = hint.hidden = true
  }

  // ---- The game ----

  let wordHeight = 0
  let wordTop = 0
  let bubbleWidth = 0
  let bubbleHeight = 0
  let wordLift = 0
  const makeGame = () =>
    new WizardGame(canvas, {
      phase(phase) {
        if (phase === 'title') shell.showTitle()
        else if (phase !== 'over') shell.showPlaying()
        if (phase !== 'choose') putAway()
        if (phase !== 'choose' && phase !== 'cast') floating.hidden = true
        bubble.hidden = phase !== 'choose'
      },
      spells(left) {
        shell.setGoal(String(left), t.wizard.spells(left))
      },
      choose(next, used, picture) {
        const same = stop === next
        stop = next
        spent = used
        chosen = null
        if (!same || letters.childElementCount === 0) {
          buttons = new Map(
            next.letters.map((letter) => [
              letter,
              letterButton({ letter, label: t.wizard.letter(letter), onPress: () => choose(letter) }),
            ]),
          )
          letters.replaceChildren(...[...buttons.values()].map((button) => button.element))
        }
        if (picture) thoughts.set(picture)
        bubble.hidden = !picture
        tray.hidden = floating.hidden = false
        showChoice()
        // Measured once, because asking on every frame is slow.
        wordHeight = floating.offsetHeight
        wordTop = innerWidth < 700 && innerHeight > innerWidth ? 122 : 88
        bubbleWidth = bubble.offsetWidth
        bubbleHeight = bubble.offsetHeight
      },
      cast(_, outcome) {
        if (outcome === 'monster') word.madeUp(t.wizard.madeUp)
        // Lands with a bounce, whatever it turns into.
        floating.firstElementChild!.animate([{ scale: '1.25' }, { scale: '1' }], { duration: 260, easing: 'ease-out' })
      },
      place(at, thinking) {
        // Never up behind the goal or the level. During a spell it floats up out of the way.
        const top = wordTop + wordHeight
        wordLift += ((tray.hidden ? 1 : 0) - wordLift) * 0.12
        const y = Math.max(at.y - Math.max(0, at.y - top) * wordLift, top)
        floating.style.transform = `translate(${at.x}px, ${y}px) translate(-50%, -100%)`
        const x = Math.max(thinking.x, bubbleWidth + 6)
        const under = Math.max(thinking.y, y + 8 + bubbleHeight)
        bubble.style.transform = `translate(${x}px, ${under}px) translate(-100%, -100%)`
      },
      over: showResult,
    })

  // Behind the loading screen, in case this browser can't draw in 3D.
  const game: WizardGame = await shell.load(async () => makeGame())
  const art = await shell.load((loading) => loadArt(wanted(), loading))
  game.useArt(art)
  // Building everything for the first frame takes a moment, so do it behind the loading screen.
  game.render()
  showWardrobe()
  shell.loaded()

  function showResult({ won, stars, missing, levelUp }: Result) {
    if (!won) {
      const spells = Array.from({ length: missing }, () => el('i', {}, icon('spell')))
      const picture = el('div', { class: 'wizard-missing' }, ...spells)
      shell.showResult({ won, heading: t.wizard.missing(missing), picture, levelUp })
      return
    }
    const heading = levelUp ? t.shell.levelUp(levels.current() + 1) : t.wizard.won
    shell.showResult({ won, heading, stars, levelUp })
  }

  // ---- Keyboard: type a letter, then Enter ----

  addEventListener('keydown', (e) => {
    if (dialogIsOpen() || tray.hidden || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === 'Enter' && chosen) {
      // Unless Home or Sound has the focus, in which case it's for them.
      const focus = document.activeElement
      if (focus instanceof HTMLButtonElement && !tray.contains(focus)) return
      e.preventDefault()
      cast()
    } else if (e.key.length === 1) choose(e.key.toLowerCase())
  })
  canvas.addEventListener('pointerdown', unlockAudio)

  run(game)

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hush()
  })

  if (import.meta.env.DEV) Object.assign(window, { game })
}
