import { hush } from '../../audio'
import { words } from '../../settings'
import { createShell } from '../../shell/shell'
import { steerWith } from '../../shell/steer'
import { progressBar } from '../../ui/display'
import { el } from '../../ui/dom'
import { icon } from '../../ui/icons'
import { loadArt } from '../../world/art'
import { run } from '../../world/stage'
import { KnightGame, wanted } from './game'
import { knight } from './info'
import './knight.css'
import { levels, progress } from './progress'

/** How long to wait before a hand shows what to do, in milliseconds. */
const HINT = 2500
const HINT_LATER = 10_000

export async function startKnight(root: HTMLElement) {
  const t = words()
  const shell = createShell(root, {
    game: knight,
    goalIcon: 'crown',
    loadingIcon: 'sword',
    toTitle: () => game.toTitle(),
    play: () => game.play(),
    next: () => game.next(),
    retry: () => game.next(),
  })
  const canvas = el('canvas')
  const hint = el('div', { class: 'shell-pull', hidden: true }, icon('hand'))
  // Fills up as the boss's army does. When it's full, he attacks.
  const full = progressBar(t.knight.full)
  full.element.classList.add('knight-full')
  shell.world.append(canvas, hint, full.element)

  let moved = false
  // Behind the loading screen, in case this browser can't draw in 3D.
  const game: KnightGame = await shell.load(
    async () =>
      new KnightGame(canvas, {
        phase(phase) {
          if (phase === 'title') shell.showTitle()
          else if (phase !== 'over') shell.showPlaying()
          moved = false
          full.element.hidden = phase !== 'fight'
        },
        boss(strength, fraction) {
          shell.setGoal(String(strength), t.knight.boss(strength))
          full.set(fraction)
          full.element.classList.toggle('nearly', fraction > 0.75)
        },
        over(ending) {
          const lines = t.knight.won
          if (ending.won) {
            const { stars, levelUp } = ending
            shell.showResult({ won: true, heading: lines[(progress.wins - 1) % lines.length], stars, levelUp })
          } else shell.showResult({ won: false, heading: t.knight.missing(ending.missing), levelUp: false })
        },
      }),
  )
  const art = await shell.load((loading) => loadArt(wanted, loading))
  game.useArt(art)
  game.update(0)
  // Building everything for the first frame takes a moment, so do it behind the loading screen.
  game.render()
  shell.loaded()

  let since = performance.now()
  steerWith(canvas, {
    active: () => game.phase === 'fight',
    point: (at) => game.point(at),
    steer: (x, y) => game.steer(x, y),
  })
  run({
    stage: game.stage,
    update(dt) {
      game.update(dt)
      if (!game.waiting) {
        since = performance.now()
        if (game.phase === 'fight') moved = true
      }
      hint.hidden = performance.now() - since < (moved ? HINT_LATER : HINT)
    },
    render: () => game.render(),
  })

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hush()
  })
  if (import.meta.env.DEV) Object.assign(window, { game, levels })
}
