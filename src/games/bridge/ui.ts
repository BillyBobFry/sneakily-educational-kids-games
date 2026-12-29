import { hush, unlockAudio } from '../../audio'
import { words } from '../../settings'
import { createShell } from '../../shell/shell'
import { createWardrobe, upTo } from '../../shell/wardrobe'
import { dialogIsOpen } from '../../ui/dialog'
import { el } from '../../ui/dom'
import { icon } from '../../ui/icons'
import { loadArt } from '../../world/art'
import { colours, skins } from '../../world/looks'
import { run } from '../../world/stage'
import './bridge.css'
import { BridgeGame, type Phase, type Result } from './game'
import { owned } from './gear'
import { bridge } from './info'
import { levels, progress, save } from './progress'

export async function startBridge(root: HTMLElement) {
  const t = words()

  // ---- Choosing how the knights look ----

  const wardrobe = createWardrobe(
    [
      {
        id: 'colour',
        icon: 'colour',
        label: t.shell.change.colour,
        options: () => upTo(colours.length),
        chosen: () => progress.colour,
        choose: (colour) => save({ colour }),
        swatches: colours,
      },
      {
        id: 'skin',
        icon: 'face',
        label: t.shell.change.skin,
        options: () => upTo(skins.length),
        chosen: () => progress.skin,
        choose: (skin) => save({ skin }),
        swatches: skins,
      },
      {
        id: 'helmet',
        icon: 'helmet',
        label: t.shell.change.helmet,
        options: () => upTo(owned('helmet', progress.wins)),
        chosen: () => progress.helmet,
        choose: (helmet) => save({ helmet }),
      },
      {
        id: 'sword',
        icon: 'sword',
        label: t.shell.change.sword,
        options: () => upTo(owned('sword', progress.wins)),
        chosen: () => progress.sword,
        choose: (sword) => save({ sword }),
      },
    ],
    () => game.dress(),
  )

  // ---- Everything around the game ----

  const shell = createShell(root, {
    game: bridge,
    goalIcon: 'castle',
    loadingIcon: 'colour',
    extras: wardrobe.buttons,
    toTitle: () => {
      game.dress()
      game.toTitle()
      wardrobe.show()
    },
    play: () => game.play(),
    next: () => game.next(),
    retry: () => game.retry(),
  })

  const canvas = el('canvas')
  const countText = el('span')
  const count = el('div', { class: 'bridge-count', hidden: true }, countText)
  const hint = el('div', { class: 'bridge-hint', hidden: true }, icon('hand'))
  shell.world.append(canvas, count, hint)

  let shownCount: number | null = null
  let resultTimer = 0

  const makeGame = () =>
    new BridgeGame(canvas, {
      count(value, x, y) {
        if (value !== shownCount) {
          shownCount = value
          count.hidden = value === null
          if (value !== null) {
            countText.textContent = String(value)
            countText.animate([{ scale: '1.28' }, { scale: '1' }], { duration: 180, easing: 'ease-out' })
          }
        }
        if (value !== null) count.style.transform = `translate(${x}px, ${y}px) translate(-50%, 0)`
      },
      waiting(waiting) {
        hint.hidden = !waiting
      },
      castle(strength) {
        shell.setGoal(String(strength), t.bridge.castleNeeds(strength))
      },
      phase: showPhase,
    })

  // Behind the loading screen, in case this browser can't draw in 3D.
  const game: BridgeGame = await shell.load(async () => makeGame())
  const art = await shell.load((loading) =>
    loadArt({ characters: ['knight', 'foe', 'brute'], scenery: ['bridge', 'tools'] }, loading),
  )
  game.useArt(art)
  // Building everything for the first frame takes a moment, so do it behind the loading screen.
  game.render()
  shell.loaded()

  function showPhase(phase: Phase, outcome?: Result) {
    clearTimeout(resultTimer)
    if (phase === 'title') shell.showTitle()
    else shell.showPlaying()
    if (!outcome) return
    // Let the castle finish falling down before covering it up.
    resultTimer = window.setTimeout(() => showResult(phase === 'won', outcome), phase === 'won' ? 1700 : 1100)
  }

  function showResult(won: boolean, { stars, missing, reward, levelUp }: Result) {
    if (!won) {
      // Show the gap as that many missing friends, in tens-frame rows of five.
      const friends = Array.from({ length: missing }, () => el('i', {}, icon('knight')))
      const picture = el('div', { class: 'bridge-missing' }, ...friends)
      shell.showResult({ won, heading: t.bridge.missing(missing), picture, levelUp })
      return
    }
    const heading = reward
      ? t.bridge.reward[reward.kind]
      : levelUp
        ? t.shell.levelUp(levels.current() + 1)
        : t.bridge.won
    shell.showResult({ won, heading, stars, levelUp })
  }

  wardrobe.show()

  // ---- Choosing a side: swipe, tap or arrow keys ----

  // A swipe goes by its direction, wherever it starts. Only a touch that never
  // became a swipe counts as a tap on that half of the screen. Each finger is
  // followed separately, so a thumb resting on the screen doesn't get in the way.
  const SWIPE = 18
  const fingers = new Map<number, { anchor: number; swiped: boolean }>()

  canvas.addEventListener('pointerdown', (e) => {
    unlockAudio()
    canvas.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId, { anchor: e.clientX, swiped: false })
  })
  const follow = (e: PointerEvent) => {
    const finger = fingers.get(e.pointerId)
    if (!finger) return
    const moved = e.clientX - finger.anchor
    if (Math.abs(moved) < SWIPE) return
    // Lifting any other finger afterwards shouldn't undo this.
    for (const f of fingers.values()) f.swiped = true
    // Measure from here next, so changing direction mid-swipe works straight away.
    finger.anchor = e.clientX
    game.choose(moved < 0 ? 0 : 1)
  }
  canvas.addEventListener('pointermove', follow)
  canvas.addEventListener('pointerup', (e) => {
    follow(e)
    const finger = fingers.get(e.pointerId)
    if (finger && !finger.swiped) game.choose(e.clientX < innerWidth / 2 ? 0 : 1)
    fingers.delete(e.pointerId)
  })
  canvas.addEventListener('pointercancel', (e) => fingers.delete(e.pointerId))

  addEventListener('keydown', (e) => {
    if (dialogIsOpen()) return
    if (e.key === 'ArrowLeft' || e.key === 'a') game.choose(0)
    if (e.key === 'ArrowRight' || e.key === 'd') game.choose(1)
  })

  run(game)

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hush()
  })

  if (import.meta.env.DEV) Object.assign(window, { game })
}
