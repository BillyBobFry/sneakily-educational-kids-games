import { hush, sfx, unlockAudio } from '../../audio'
import { getCurriculum } from '../../curriculum'
import { currentLevel } from '../../levels'
import { getLocale } from '../../locale'
import { progress, save } from '../../progress'
import { createShell } from '../../shell/shell'
import { roundButton, setSwatch } from '../../ui/buttons'
import { dialogIsOpen } from '../../ui/dialog'
import { el } from '../../ui/dom'
import { icon, type IconName } from '../../ui/icons'
import { loadPack } from './art/pack'
import './bridge.css'
import { BridgeGame, type Phase, type Result } from './game'
import { colours, owned, skins } from './gear'

export async function startBridge(root: HTMLElement) {
  const text = () => getLocale(getCurriculum(progress.curriculum).locale)
  const t = text()

  // ---- Choosing how the knights look ----

  const choices = {
    colour: () => colours.length,
    skin: () => skins.length,
    helmet: () => Math.min(game.helmets, owned('helmet', progress.wins)),
    sword: () => Math.min(game.swords, owned('sword', progress.wins)),
  }
  const wardrobeButton = (kind: keyof typeof choices, name: IconName) =>
    roundButton({
      id: kind,
      icon: name,
      label: t.bridge[kind],
      onPress: () => {
        save({ [kind]: (progress[kind] + 1) % choices[kind]() })
        game.dress()
        showWardrobe()
        sfx.pick()
      },
    })
  const wardrobe = {
    colour: wardrobeButton('colour', 'colour'),
    skin: wardrobeButton('skin', 'face'),
    helmet: wardrobeButton('helmet', 'helmet'),
    sword: wardrobeButton('sword', 'sword'),
  }
  const showWardrobe = () => {
    setSwatch(wardrobe.colour, colours[progress.colour % colours.length])
    setSwatch(wardrobe.skin, skins[progress.skin % skins.length])
    // These two only appear once there is something to swap.
    wardrobe.helmet.hidden = owned('helmet', progress.wins) < 2
    wardrobe.sword.hidden = owned('sword', progress.wins) < 2
  }

  // ---- Everything around the game ----

  const shell = createShell(root, {
    name: t.bridge.title,
    about: t.bridge.about,
    goalIcon: 'castle',
    loadingIcon: 'colour',
    extras: Object.values(wardrobe),
    toTitle: () => {
      game.dress()
      game.toTitle()
      showWardrobe()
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

  const game: BridgeGame = new BridgeGame(canvas, {
    count(value, x, y) {
      if (value !== shownCount) {
        shownCount = value
        count.hidden = value === null
        if (value !== null) {
          countText.textContent = String(value)
          countText.animate(
            [{ scale: '1.28' }, { scale: '1' }],
            { duration: 180, easing: 'ease-out' },
          )
        }
      }
      if (value !== null) count.style.transform = `translate(${x}px, ${y}px) translate(-50%, 0)`
    },
    waiting(waiting) {
      hint.hidden = !waiting
    },
    castle(strength) {
      shell.setGoal(String(strength), text().bridge.castleNeeds(strength))
    },
    phase: showPhase,
  })

  const pack = await shell.load(loadPack)
  game.usePack(pack)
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
    const { bridge, shell: words } = text()
    if (!won) {
      // Show the gap as that many missing friends, in tens-frame rows of five.
      const friends = Array.from({ length: missing }, () => el('i', {}, icon('knight')))
      const picture = el('div', { class: 'bridge-missing' }, ...friends)
      shell.showResult({ won, heading: bridge.missing(missing), picture, levelUp })
      return
    }
    const heading = reward
      ? bridge.reward[reward.kind]
      : levelUp
        ? `${words.level(currentLevel() + 1)}!`
        : bridge.won
    shell.showResult({ won, heading, stars, levelUp })
  }

  showWardrobe()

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

  // ---- Main loop ----

  let last = performance.now()
  let slow = 0
  const frame = (now: number) => {
    const elapsed = (now - last) / 1000
    last = now
    // Ignore long gaps, which are usually the tab being in the background.
    if (elapsed < 0.25) {
      slow = elapsed > 1 / 40 ? slow + 1 : Math.max(0, slow - 1)
      if (slow > 45) {
        slow = 0
        game.lowerQuality()
      }
    }
    const dt = Math.min(elapsed, 0.05)
    game.update(dt)
    game.render()
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hush()
  })

  if (import.meta.env.DEV) Object.assign(window, { game })
}
