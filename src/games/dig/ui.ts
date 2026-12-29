import { hush, unlockAudio } from '../../audio'
import { words } from '../../settings'
import { createShell } from '../../shell/shell'
import { dialogIsOpen } from '../../ui/dialog'
import { el } from '../../ui/dom'
import { icon } from '../../ui/icons'
import './dig.css'
import { DigGame } from './game'
import { bonesNeeded, MOST_PAWS } from './ground'
import { dig } from './info'
import { levels, progress } from './progress'

/** How long to wait before a hand shows what to do, in seconds. */
const HINT = 2.5
const HINT_LATER = 9

export async function startDig(root: HTMLElement) {
  const t = words()
  const shell = createShell(root, {
    game: dig,
    goalIcon: 'bone',
    loadingIcon: 'paw',
    toTitle: () => game.toTitle(),
    play: () => game.play(),
    next: () => game.next(),
    // There's no way to lose, so this is only here for the shell.
    retry: () => game.next(),
  })
  const canvas = el('canvas')
  const hint = el('div', { class: 'dig-hint', hidden: true }, icon('hand'))
  shell.world.append(canvas, hint)

  const showBones = () => {
    const { paws, bones } = progress
    const left = bonesNeeded(paws) - bones
    if (paws < MOST_PAWS) shell.setGoal(String(left), t.dig.bones(left))
    else shell.setGoal(String(bones), t.dig.allBones(bones))
  }
  const game = await shell.load(
    async () =>
      new DigGame(canvas, {
        phase(phase) {
          if (phase === 'title') shell.showTitle()
          else if (phase !== 'over') shell.showPlaying()
        },
        bones: showBones,
        over(stars, levelUp) {
          shell.showResult({ won: true, heading: t.dig.saved(game.ground.rescue.looks), stars, levelUp })
        },
      }),
  )

  // ---- Finger or mouse: the dog digs towards it ----

  const at = (e: PointerEvent) => {
    const box = canvas.getBoundingClientRect()
    return { x: e.clientX - box.left, y: e.clientY - box.top }
  }
  let finger: number | null = null
  canvas.addEventListener('pointerdown', (e) => {
    unlockAudio()
    if (game.phase !== 'dig') return
    e.preventDefault()
    finger = e.pointerId
    canvas.setPointerCapture(finger)
    game.point(at(e))
  })
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId === finger) game.point(at(e))
  })
  for (const end of ['pointerup', 'pointercancel'] as const) {
    canvas.addEventListener(end, (e) => {
      if (e.pointerId !== finger) return
      finger = null
      game.point(null)
    })
  }

  // ---- Keyboard: arrows, or W, A, S and D ----

  const ways: Record<string, [number, number]> = {
    arrowleft: [-1, 0],
    a: [-1, 0],
    arrowright: [1, 0],
    d: [1, 0],
    arrowup: [0, -1],
    w: [0, -1],
    arrowdown: [0, 1],
    s: [0, 1],
  }
  const held = new Set<string>()
  const steer = () => {
    const all = [...held].map((key) => ways[key])
    game.steer(
      all.reduce((sum, [x]) => sum + x, 0),
      all.reduce((sum, [, y]) => sum + y, 0),
    )
  }
  addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase()
    if (!(key in ways) || dialogIsOpen() || game.phase !== 'dig' || e.ctrlKey || e.metaKey || e.altKey) return
    e.preventDefault()
    held.add(key)
    steer()
  })
  addEventListener('keyup', (e) => {
    if (held.delete(e.key.toLowerCase())) steer()
  })
  addEventListener('blur', () => {
    held.clear()
    steer()
  })

  // ---- The loop ----

  let waited = 0
  let started = false
  const update = (dt: number) => {
    game.update(dt)
    if (game.phase === 'title') started = false
    if (!game.waiting) {
      if (game.phase === 'dig') started = true
      waited = 0
    } else waited += dt
    hint.hidden = waited < (started ? HINT_LATER : HINT)
  }
  let last = performance.now()
  let slow = 0
  const frame = (now: number) => {
    requestAnimationFrame(frame)
    // After a long gap, such as another tab, carry on from where it was.
    const gap = Math.min(0.1, (now - last) / 1000)
    // Slower than 40 pictures a second, over and over.
    slow = gap > 0.025 && gap < 0.1 ? slow + 1 : Math.max(0, slow - 1)
    if (slow > 60) {
      slow = 0
      game.easeOff()
    }
    last = now
    for (let left = gap; left > 0.0001; left -= 1 / 60) update(Math.min(left, 1 / 60))
    game.render()
  }
  showBones()
  shell.showTitle()
  shell.loaded()
  requestAnimationFrame(frame)

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hush()
  })
  if (import.meta.env.DEV) Object.assign(window, { game, update, levels })
}
