import { hush } from '../../audio'
import { words } from '../../settings'
import { createShell } from '../../shell/shell'
import { steerWith } from '../../shell/steer'
import { createWardrobe, upTo } from '../../shell/wardrobe'
import { bigButton } from '../../ui/buttons'
import { dialogIsOpen } from '../../ui/dialog'
import { sumBoard } from '../../ui/display'
import { el } from '../../ui/dom'
import { icon } from '../../ui/icons'
import { loadArt } from '../../world/art'
import { colours, skins } from '../../world/looks'
import { run } from '../../world/stage'
import './bones.css'
import { BonesGame, wanted } from './game'
import { bones } from './info'
import { owned } from './prizes'
import { beaten, levels, progress, save } from './progress'

export async function startBones(root: HTMLElement) {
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
        options: () => owned(beaten()),
        chosen: () => progress.helmet,
        choose: (helmet) => save({ helmet }),
      },
    ],
    () => game.dress(),
  )
  const shell = createShell(root, {
    game: bones,
    goalIcon: 'skull',
    loadingIcon: 'bow',
    extras: wardrobe.buttons,
    toTitle: () => game.toTitle(),
    play: () => game.play(),
    next: () => game.next(),
    retry: () => game.next(),
  })
  const canvas = el('canvas')
  const hint = el('div', { class: 'shell-pull', hidden: true }, icon('hand'))
  const sum = sumBoard()
  const call = bigButton({ id: 'call', icon: 'play', label: t.bones.go, onPress: () => game.call() })
  const corner = el('div', { class: 'bones-call', hidden: true }, call)
  sum.element.classList.add('bones-sum')
  call.disabled = true
  shell.world.append(canvas, hint, sum.element, corner)

  // Behind the loading screen, in case this browser can't draw in 3D.
  const game: BonesGame = await shell.load(
    async () =>
      new BonesGame(canvas, {
        phase(phase) {
          if (phase === 'title') {
            wardrobe.show()
            shell.showTitle()
          } else if (phase !== 'over') shell.showPlaying()
          corner.hidden = phase !== 'play'
          if (phase !== 'play') sum.set(null)
        },
        goal: (left) => shell.setGoal(String(left), t.bones.goal(left)),
        ready: (ready) => {
          call.disabled = !ready
        },
        news(news) {
          if (!news) sum.set(null)
          else if (news.kind === 'start') sum.set({ sum: '', total: '', note: t.bones.say.start })
          else if (news.kind === 'big') sum.set({ sum: '', total: '', note: t.bones.big(news.archer) })
          else {
            const { from, off, left, kind } = news
            const missed = kind === 'missed'
            sum.set({
              // Somebody no arrow ever hurt has no sum to show.
              sum: from ? t.bones.sum(from, off) : '',
              total: from ? String(left) : '',
              note: missed ? t.bones.some(left) : '',
              look: missed,
            })
          }
        },
        over(ending) {
          const lines = t.bones.won
          if (ending.won) {
            const { stars, levelUp, prize } = ending
            const heading = prize ? t.bones.prize(prize.name) : lines[(progress.wins - 1) % lines.length]
            shell.showResult({ won: true, heading, stars, levelUp })
          } else shell.showResult({ won: false, heading: t.bones.left(ending.left), levelUp: false })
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
    active: () => game.phase === 'play',
    point: (at) => game.point(at),
    steer: () => {},
  })
  // With a keyboard: type an archer's number, choose a place with the arrows, then Enter. A 1 waits, in case it's a 10.
  let typed = ''
  let waiting = 0
  const pick = () => {
    clearTimeout(waiting)
    game.pickByNumber(Number(typed))
    typed = ''
  }
  addEventListener('keydown', (e) => {
    if (game.phase !== 'play' || dialogIsOpen() || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
    if (/^\d$/.test(e.key)) {
      typed += e.key
      clearTimeout(waiting)
      const longer = game.archers.some(({ n }) => String(n).length > typed.length && String(n).startsWith(typed))
      if (longer) waiting = window.setTimeout(pick, 600)
      else pick()
    } else if (e.key === 'Escape' || e.key === 'Backspace') game.letGo()
    else if (game.held && ['ArrowLeft', 'ArrowUp'].includes(e.key)) game.turn(-1)
    else if (game.held && ['ArrowRight', 'ArrowDown'].includes(e.key)) game.turn(1)
    else if (e.key === 'Enter' || e.key === ' ') {
      if (game.held) game.place()
      // A button that has the focus does its own thing.
      else if (document.activeElement instanceof HTMLButtonElement) return
      else game.call()
      e.preventDefault()
    }
  })

  /** In the first round, a hand shows how archers are moved. It only changes its mind between moves. */
  let turn = 0
  let nudge = false
  hint.addEventListener('animationiteration', () => {
    turn++
    nudge = game.stuck
  })
  const showHow = () => {
    if (hint.hidden) nudge = game.stuck
    const way = game.hint(turn, nudge)
    hint.hidden = !way
    if (!way) return
    const a = game.stage.onPage(way.from.x, way.from.y, way.from.z)
    const b = game.stage.onPage(way.to.x, way.to.y, way.to.z)
    hint.style.left = `${a.x}px`
    hint.style.top = `${a.y}px`
    hint.style.setProperty('--pull-from', '0px')
    hint.style.setProperty('--pull-to', `${b.x - a.x}px, ${b.y - a.y}px`)
  }
  run({
    stage: game.stage,
    update(dt) {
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
