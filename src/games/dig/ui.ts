import { hush } from '../../audio'
import { words } from '../../settings'
import { createShell } from '../../shell/shell'
import { steerWith } from '../../shell/steer'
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
  const hint = el('div', { class: 'shell-pull', hidden: true }, icon('hand'))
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

  steerWith(canvas, {
    active: () => game.phase === 'dig',
    point: (at) => game.point(at),
    steer: (x, y) => game.steer(x, y),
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
