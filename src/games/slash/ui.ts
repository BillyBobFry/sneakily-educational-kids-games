import { hush } from '../../audio'
import { words } from '../../settings'
import { createShell } from '../../shell/shell'
import { steerWith } from '../../shell/steer'
import { createWardrobe, upTo } from '../../shell/wardrobe'
import { dialogIsOpen } from '../../ui/dialog'
import { progressBar, sumBoard } from '../../ui/display'
import { el } from '../../ui/dom'
import { icon } from '../../ui/icons'
import { loadArt } from '../../world/art'
import { colours, skins } from '../../world/looks'
import { run } from '../../world/stage'
import { SlashGame, wanted } from './game'
import { slash } from './info'
import { owned } from './prizes'
import { beaten, levels, progress, save } from './progress'
import './slash.css'

export async function startSlash(root: HTMLElement) {
  const t = words()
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
        options: () => owned('helmet', beaten()),
        chosen: () => progress.helmet,
        choose: (helmet) => save({ helmet }),
      },
      {
        id: 'sword',
        icon: 'sword',
        label: t.shell.change.sword,
        options: () => owned('sword', beaten()),
        chosen: () => progress.sword,
        choose: (sword) => save({ sword }),
      },
    ],
    () => game.dress(),
  )
  const shell = createShell(root, {
    game: slash,
    goalIcon: 'crown',
    loadingIcon: 'sword',
    extras: wardrobe.buttons,
    hurries: true,
    toTitle: () => game.toTitle(),
    play: () => game.play(),
    next: () => game.next(),
    retry: () => game.next(),
  })
  const canvas = el('canvas')
  const hint = el('div', { class: 'shell-pull', hidden: true }, icon('hand'))
  const health = progressBar(t.slash.health)
  health.element.classList.add('slash-health')
  // At the top, beside the number to make, because a thumb covers the bottom.
  const sum = sumBoard()
  sum.element.classList.add('slash-sum')
  shell.world.append(canvas, hint, health.element, sum.element)

  // Behind the loading screen, in case this browser can't draw in 3D.
  const game: SlashGame = await shell.load(
    async () =>
      new SlashGame(canvas, {
        phase(phase) {
          if (phase === 'title') {
            wardrobe.show()
            shell.showTitle()
          } else if (phase !== 'over') shell.showPlaying()
          health.element.hidden = phase !== 'fight'
        },
        goal: (target) => shell.setGoal(String(target), t.slash.goal(target)),
        health: (fraction) => health.set(fraction),
        sum(made) {
          if (!made) {
            sum.set(null)
            return
          }
          const { numbers, verdict, off } = made
          const missed = verdict === 'over' || verdict === 'short'
          sum.set({
            sum: numbers.length > 1 ? t.slash.sum(numbers) : '',
            total: String(made.total),
            note: missed ? t.slash[verdict](off) : '',
            long: numbers.length > 3,
            look: missed,
          })
        },
        over(ending) {
          const lines = t.slash.won
          if (ending.won) {
            const { stars, levelUp, prize } = ending
            const heading = prize ? t.slash.prize(prize.name) : lines[(progress.wins - 1) % lines.length]
            shell.showResult({ won: true, heading, stars, levelUp })
          } else shell.showResult({ won: false, heading: t.slash.left(ending.left), levelUp: false })
        },
      }),
  )
  const art = await shell.load((loading) => loadArt(wanted, loading))
  game.useArt(art)
  game.update(0)
  // Building everything for the first frame takes a moment, so do it behind the loading screen.
  game.render()
  shell.loaded()

  steerWith(canvas, {
    active: () => game.phase === 'fight' && !shell.paused(),
    point: (at) => game.point(at),
    steer: () => {},
  })
  // With a keyboard, type the numbers themselves. A 1 waits a moment, in case it's the start of 13.
  let typed = ''
  let waiting = 0
  const pick = () => {
    clearTimeout(waiting)
    game.pickByNumber(Number(typed))
    typed = ''
  }
  addEventListener('keydown', (e) => {
    if (game.phase !== 'fight' || shell.paused() || dialogIsOpen() || e.repeat || e.ctrlKey || e.metaKey || e.altKey)
      return
    if (/^\d$/.test(e.key)) {
      typed += e.key
      clearTimeout(waiting)
      const longer = game.numbers.some((n) => String(n).length > typed.length && String(n).startsWith(typed))
      if (longer) waiting = window.setTimeout(pick, 600)
      else pick()
    } else if (e.key === 'Backspace' || e.key === 'Escape') game.letGo()
  })

  /** In the first round, a hand draws a line through the only ones there are. */
  const showHow = () => {
    hint.hidden = game.phase !== 'fight' || game.begun || !game.learning
    if (hint.hidden) return
    const on = game.foes.map((foe) => game.stage.onPage(foe.x, 1.2, foe.z))
    const a = on[0]
    const b = on.at(-1)!
    hint.style.left = `${a.x}px`
    hint.style.top = `${a.y}px`
    hint.style.setProperty('--pull-from', '0px')
    hint.style.setProperty('--pull-to', `${b.x - a.x}px, ${b.y - a.y}px`)
  }
  run({
    stage: game.stage,
    update(dt) {
      if (shell.paused()) return
      game.update(dt)
      showHow()
    },
    render: () => game.render(),
  })

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hush()
  })
  if (import.meta.env.DEV) Object.assign(window, { game, levels, progress })
}
