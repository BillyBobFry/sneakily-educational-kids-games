import { hush, speak } from '../../audio'
import { words } from '../../settings'
import { createShell } from '../../shell/shell'
import { steerWith } from '../../shell/steer'
import { createWardrobe, upTo } from '../../shell/wardrobe'
import { bigButton, hearEveryTap, setIconButton } from '../../ui/buttons'
import { dialogIsOpen } from '../../ui/dialog'
import { pointer, sumBoard, sumPicture } from '../../ui/display'
import { el } from '../../ui/dom'
import { loadArt } from '../../world/art'
import { colours, skins } from '../../world/looks'
import { run } from '../../world/stage'
import './bones.css'
import { BonesGame, wanted } from './game'
import { bones } from './info'
import { owned } from './prizes'
import { beaten, levels, progress, save } from './progress'

/** What's left, unless one of them is too big for whatever's left by then. */
const leftBy = (from: number, off: number[]) => {
  const left = from - off.reduce((sum, n) => sum + n, 0)
  return left < 0 ? null : left
}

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
    hurries: true,
    toTitle: () => game.toTitle(),
    play: () => game.play(),
    next: () => game.next(),
    retry: () => game.next(),
  })
  const canvas = el('canvas')
  const arrow = pointer()
  const lesson = sumPicture()
  const sum = sumBoard()
  const call = bigButton({ id: 'call', icon: 'play', label: t.bones.go, onPress: () => game.call() })
  hearEveryTap(call)
  const corner = el('div', { class: 'bones-call', hidden: true }, call)
  sum.element.classList.add('bones-sum')
  lesson.element.classList.add('bones-sum')
  call.disabled = true
  shell.world.append(canvas, sum.element, lesson.element, corner, arrow.element)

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
        big(big) {
          corner.classList.toggle('away', big === 'away')
          call.disabled = big === 'off' || big === 'away'
          if (big === 'faster') setIconButton(call, 'faster', t.bones.faster)
          else setIconButton(call, 'play', t.bones.go)
        },
        news(news) {
          if (!news) sum.set(null)
          else if (news.kind === 'start') sum.set({ sum: '', total: '', note: t.bones.say.start })
          else if (news.kind === 'power') sum.set({ sum: t.bones.power, total: '' })
          else if (news.kind === 'arrows') sum.set({ sum: t.bones.arrows, total: '' })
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
    active: () => game.phase === 'play' && !shell.paused(),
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
    if (game.phase !== 'play' || shell.paused() || dialogIsOpen() || e.repeat || e.ctrlKey || e.metaKey || e.altKey)
      return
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

  /** What the arrow is pointing at. It's only said out loud when it changes. */
  let shown = ''
  const showHow = () => {
    const { guide } = game
    const taught = game.lesson
    const off = taught?.archers.filter((n) => n !== null) ?? []
    lesson.set(
      taught && {
        from: taught.foe,
        off: taught.archers,
        // Once every place is full. There's nothing to show if an arrow would bounce off.
        total: off.length === taught.archers.length ? leftBy(taught.foe, off) : null,
        label: t.bones.lesson(taught.foe, off),
      },
    )
    if (!guide) {
      arrow.set(null)
      shown = ''
      return
    }
    const { step, at, archer } = guide
    const above = ({ x, y, width }: DOMRect) => ({ x: x + width / 2, y: y - 6 })
    const { x, y } = at ? game.stage.onPage(at.x, at.y, at.z) : above(call.getBoundingClientRect())
    arrow.set({ x, y, text: step === 'power' ? '' : t.bones.teach[step] })
    const now = `${step} ${archer ?? ''}`
    if (now === shown) return
    shown = now
    if (step === 'pick') speak(t.bones.say.pick(archer!))
    else if (step !== 'power') speak(t.bones.say[step])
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
