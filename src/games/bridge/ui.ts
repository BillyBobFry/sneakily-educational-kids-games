import { hush, setVoiceLanguage, sfx, unlockAudio } from '../../audio'
import { curricula, getCurriculum } from '../../curriculum'
import { getLocale } from '../../locale'
import { canChooseLevel, chooseLevel, currentLevel, highestLevel, levelCount } from '../../levels'
import { progress, resetProgress, save } from '../../progress'
import { BridgeGame, type Phase, type Result } from './game'
import { colours, owned, skins } from './gear'
import { loadPack, type Pack } from './art/pack'

const icon = (path: string, extra = '') =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" ${extra}>${path}</svg>`
const icons = {
  play: icon('<path d="M7 4.6v14.8c0 1 1.1 1.6 2 1.1l11.5-7.4c.8-.5.8-1.7 0-2.2L9 3.5c-.9-.5-2 .1-2 1.1z" fill="currentColor"/>'),
  retry: icon('<path d="M19.5 12a7.5 7.5 0 1 1-2.4-5.5M19.8 3v5h-5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'),
  home: icon('<path d="M4 11.5 12 4.5l8 7M6.5 10v9h11v-9" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>'),
  helmet: icon('<path d="M4 14.5C4 8.3 7.5 4 12 4s8 4.3 8 10.5V17h-5.5v-3.5h-5V17H4z" fill="currentColor"/><path d="M12 11v8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'),
  sword: icon('<path d="M20.5 3.5 19.8 8 10.5 17.3 6.7 13.5 16 4.2zM4.5 13l6.5 6.5M7.3 16.7 3.8 20.2" fill="currentColor" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'),
  colour: icon('<path d="M4 4h16v7c0 5-3.5 8-8 10-4.5-2-8-5-8-10z" fill="var(--pick)" stroke="#2b2140" stroke-width="2" stroke-linejoin="round"/>'),
  face: icon('<circle cx="12" cy="12" r="9.5" fill="var(--pick)" stroke="#2b2140" stroke-width="2"/><circle cx="8.8" cy="10.5" r="1.4" fill="#2b2140"/><circle cx="15.2" cy="10.5" r="1.4" fill="#2b2140"/><path d="M8.5 14.5q3.5 3.2 7 0" fill="none" stroke="#2b2140" stroke-width="1.8" stroke-linecap="round"/>'),
  sound: icon('<path d="M4 9.5v5h3.5l5 4v-13l-5 4z" fill="currentColor"/><path d="M16 9a4.2 4.2 0 0 1 0 6M18.5 6.5a7.8 7.8 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'),
  mute: icon('<path d="M4 9.5v5h3.5l5 4v-13l-5 4z" fill="currentColor"/><path d="m16 9.5 5 5m0-5-5 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>'),
  settings: icon('<path d="M4 7h9m5 0h2M4 17h2m5 0h9" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><circle cx="15.5" cy="7" r="2.5" fill="none" stroke="currentColor" stroke-width="2.6"/><circle cx="8.5" cy="17" r="2.5" fill="none" stroke="currentColor" stroke-width="2.6"/>'),
  lock: icon('<path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.6"/><rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor"/>'),
  castle: icon('<path d="M3 21V6h3.5v2.5h3V6h5v2.5h3V6H21v15h-6.5v-4a2.5 2.5 0 0 0-5 0v4z" fill="currentColor"/>'),
  star: icon('<path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>'),
  hand: icon('<path d="M9 12V4.7a1.7 1.7 0 0 1 3.4 0V10l5.3 1.1c1.3.3 2.1 1.4 1.9 2.7l-.7 4.7A3 3 0 0 1 16 21h-4.4a3 3 0 0 1-2.4-1.2L5.3 14.6a1.6 1.6 0 0 1 2.3-2.2z" fill="#fff" stroke="#2b2140" stroke-width="1.6" stroke-linejoin="round"/>'),
  knight: icon('<path d="M5 21v-9a7 7 0 0 1 14 0v9z" fill="currentColor"/><path d="M7.5 12h9M12 9v8" stroke="#2b2140" stroke-width="2.2" stroke-linecap="round"/>'),
}

export async function startBridge(root: HTMLElement) {
  const text = () => getLocale(getCurriculum(progress.curriculum).locale)
  const t = text()
  setVoiceLanguage(t.lang)
  document.documentElement.lang = t.lang
  document.title = t.bridge.title

  root.innerHTML = `
    <canvas></canvas>
    <div class="loading" role="progressbar" aria-label="${t.bridge.loading}"><i>${icons.colour}</i><div><b></b></div><button class="round" aria-label="${t.bridge.retry}" hidden>${icons.retry}</button></div>
    <div class="count" hidden><span></span></div>
    <div class="hint" hidden>${icons.hand}</div>
    <header>
      <button class="round" id="settings" aria-label="${t.settings.title}">${icons.settings}</button>
      <button class="round" id="home" aria-label="${t.bridge.home}">${icons.home}</button>
      <div class="goal">${icons.castle}<b></b></div>
      <button id="level"></button>
      <button class="round" id="sound"></button>
    </header>
    <section class="title-screen">
      <h1>${t.bridge.title.split(' ').map((w) => `<span data-word="${w}">${w}</span>`).join(' ')}</h1>
      <div class="actions">
        <div class="wardrobe">
          <button class="round" id="colour" aria-label="${t.bridge.colour}">${icons.colour}</button>
          <button class="round" id="skin" aria-label="${t.bridge.skin}">${icons.face}</button>
          <button class="round" id="helmet" aria-label="${t.bridge.helmet}">${icons.helmet}</button>
          <button class="round" id="sword" aria-label="${t.bridge.sword}">${icons.sword}</button>
        </div>
        <button class="big" id="play" aria-label="${t.bridge.play}">${icons.play}</button>
      </div>
    </section>
    <section class="result" aria-live="polite" hidden>
      <h2></h2>
      <div class="badge"></div>
      <button class="big" id="go"></button>
    </section>
    <dialog id="grown-ups">
      <form method="dialog">
        <h2>${t.settings.title}</h2>
        <p>${t.settings.about}</p>
        <label for="curriculum">${t.settings.curriculum}</label>
        <select id="curriculum"></select>
        <label for="step">${t.settings.level}</label>
        <select id="step"></select>
        <label class="check"><input type="checkbox" id="voice"> ${t.settings.voice}</label>
        <p class="small">
          ${t.settings.privacy}
          <a href="https://github.com/BillyBobFry/sneakily-educational-kids-games" target="_blank" rel="noopener">${t.settings.openSource}</a>
          · <a href="licences.txt" target="_blank">${t.settings.credits}</a>
        </p>
        <button type="button" class="quiet" id="reset">${t.settings.reset}</button>
        <button class="done">${t.settings.done}</button>
      </form>
    </dialog>
    <dialog id="levels" aria-labelledby="levels-title">
      <form method="dialog">
        <h2 id="levels-title">${t.bridge.chooseLevel}</h2>
        <div class="tiles"></div>
        <button class="quiet">${t.bridge.close}</button>
      </form>
    </dialog>`

  const $ = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!
  const canvas = $<HTMLCanvasElement>('canvas')
  const count = $('.count')
  const countText = $('.count span')
  const hint = $('.hint')
  const title = $('.title-screen')
  const result = $('.result')
  const go = $('#go')
  const dialog = $<HTMLDialogElement>('#grown-ups')
  const levels = $<HTMLDialogElement>('#levels')
  const levelButton = $<HTMLButtonElement>('#level')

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
      $('.goal b').textContent = String(strength)
      $('.goal').setAttribute('aria-label', text().bridge.castleNeeds(strength))
      showLevel()
    },
    phase: showPhase,
  })

  const curtain = $('.loading')
  const loading = (fraction: number | null) => {
    curtain.classList.toggle('gone', fraction === null)
    curtain.querySelector('b')!.style.width = `${(fraction ?? 1) * 100}%`
  }
  // If the connection drops, wait for a tap and then try again.
  const load = (): Promise<Pack> =>
    loadPack(loading).catch(async (error) => {
      console.error(error)
      const again = curtain.querySelector('button')!
      again.hidden = false
      await new Promise((resolve) => again.addEventListener('click', resolve, { once: true }))
      again.hidden = true
      return load()
    })
  const pack = await load()
  game.usePack(pack)
  // Building everything for the first frame takes a moment, so do it behind the loading screen.
  game.render()
  loading(null)

  function showPhase(phase: Phase, outcome?: Result) {
    root.dataset.phase = phase
    title.hidden = phase !== 'title'
    // While playing it only says which level this is, so a stray tap does nothing.
    levelButton.disabled = phase !== 'title' || !canChooseLevel()
    levelButton.classList.remove('up')
    clearTimeout(resultTimer)
    result.hidden = true
    if (!outcome) return
    // Let the castle finish falling down before covering it up.
    resultTimer = window.setTimeout(() => showResult(phase === 'won', outcome), phase === 'won' ? 1700 : 1100)
  }

  function showResult(won: boolean, outcome: Result) {
    const b = text().bridge
    result.hidden = false
    showLevel()
    levelButton.disabled = !canChooseLevel()
    levelButton.classList.toggle('up', outcome.levelUp)
    result.classList.toggle('won', won)
    result.querySelector('h2')!.textContent = won
      ? outcome.reward ? b.reward[outcome.reward.kind] : outcome.levelUp ? `${b.level(currentLevel() + 1)}!` : b.won
      : b.missing(outcome.missing)
    const badge = result.querySelector<HTMLElement>('.badge')!
    if (won) {
      badge.setAttribute('role', 'img')
      badge.setAttribute('aria-label', b.starsLabel(outcome.stars))
      badge.innerHTML = [0, 1, 2]
        .map((i) => `<i class="star${i < outcome.stars ? ' on' : ''}" style="--i:${i}">${icons.star}</i>`)
        .join('')
      for (let i = 0; i < outcome.stars; i++) setTimeout(() => sfx.star(i), 150 + i * 220)
    } else {
      // Show the gap as that many missing friends, in tens-frame rows of five.
      badge.removeAttribute('role')
      badge.removeAttribute('aria-label')
      badge.innerHTML = `<div class="missing">${`<i>${icons.knight}</i>`.repeat(outcome.missing)}</div>`
    }
    go.innerHTML = won ? icons.play : icons.retry
    go.setAttribute('aria-label', won ? b.next : b.retry)
    go.focus({ preventScroll: true })
  }

  function showLevel() {
    levelButton.textContent = text().bridge.level(currentLevel() + 1)
  }

  const showSound = () => {
    const button = $('#sound')
    button.innerHTML = progress.sound ? icons.sound : icons.mute
    button.setAttribute('aria-label', progress.sound ? text().bridge.soundOff : text().bridge.soundOn)
  }
  const wardrobe = () => {
    $('#colour').style.setProperty('--pick', colours[progress.colour % colours.length])
    $('#skin').style.setProperty('--pick', skins[progress.skin % skins.length])
    // These two only appear once there is something to swap.
    $('#helmet').hidden = owned('helmet', progress.wins) < 2
    $('#sword').hidden = owned('sword', progress.wins) < 2
  }

  // ---- Buttons ----

  $('#play').addEventListener('click', () => {
    unlockAudio()
    game.play()
  })
  go.addEventListener('click', () => {
    unlockAudio()
    if (game.phase === 'won') game.next()
    else game.retry()
  })
  $('#home').addEventListener('click', () => {
    game.toTitle()
    wardrobe()
  })
  levelButton.addEventListener('click', () => {
    unlockAudio()
    const b = text().bridge
    $('.tiles').replaceChildren(
      ...Array.from({ length: levelCount() }, (_, i) => {
        const tile = document.createElement('button')
        const locked = i > highestLevel()
        tile.type = 'button'
        tile.disabled = locked
        tile.innerHTML = locked ? icons.lock : String(i + 1)
        tile.setAttribute('aria-label', locked ? b.levelLocked(i + 1) : b.level(i + 1))
        if (i === currentLevel()) {
          tile.setAttribute('aria-current', 'true')
          tile.autofocus = true
        }
        tile.addEventListener('click', () => {
          levels.close()
          chooseLevel(i)
          game.next()
        })
        return tile
      }),
    )
    levels.showModal()
  })
  // A tap outside the panel closes it.
  levels.addEventListener('click', (e) => {
    if (e.target === levels) levels.close()
  })
  $('#sound').addEventListener('click', () => {
    unlockAudio()
    save({ sound: !progress.sound })
    if (!progress.sound) hush()
    showSound()
  })
  const choices = {
    colour: () => colours.length,
    skin: () => skins.length,
    helmet: () => Math.min(game.helmets, owned('helmet', progress.wins)),
    sword: () => Math.min(game.swords, owned('sword', progress.wins)),
  }
  for (const kind of ['colour', 'skin', 'helmet', 'sword'] as const) {
    $(`#${kind}`).addEventListener('click', () => {
      unlockAudio()
      save({ [kind]: (progress[kind] + 1) % choices[kind]() })
      game.dress()
      wardrobe()
      sfx.pick()
    })
  }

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
    if (dialog.open) return
    if (e.key === 'ArrowLeft' || e.key === 'a') game.choose(0)
    if (e.key === 'ArrowRight' || e.key === 'd') game.choose(1)
  })

  // ---- Grown-ups' settings ----

  const curriculum = $<HTMLSelectElement>('#curriculum')
  const step = $<HTMLSelectElement>('#step')
  const voice = $<HTMLInputElement>('#voice')
  const reset = $('#reset')

  const fillSettings = () => {
    curriculum.replaceChildren(...curricula.map((c) => new Option(c.label, c.id)))
    curriculum.value = progress.curriculum
    let number = 0
    step.replaceChildren(
      new Option(text().settings.automatic, ''),
      ...getCurriculum(progress.curriculum).stages.map((stage) => {
        const group = document.createElement('optgroup')
        group.label = stage.label
        group.append(...stage.steps.map((s) => new Option(text().settings.step(++number, s.label), s.id)))
        return group
      }),
    )
    step.value = progress.fixedStep ?? ''
    voice.checked = progress.voice
    reset.textContent = text().settings.reset
    delete reset.dataset.sure
  }
  $('#settings').addEventListener('click', () => {
    fillSettings()
    dialog.showModal()
  })
  curriculum.addEventListener('change', () => {
    save({ curriculum: curriculum.value, fixedStep: null, skill: 0, reached: 0 })
    setVoiceLanguage(text().lang)
    fillSettings()
  })
  step.addEventListener('change', () => save({ fixedStep: step.value || null }))
  voice.addEventListener('change', () => save({ voice: voice.checked }))
  reset.addEventListener('click', () => {
    if (!reset.dataset.sure) {
      reset.dataset.sure = 'true'
      reset.textContent = text().settings.resetConfirm
      return
    }
    resetProgress()
    fillSettings()
  })
  dialog.addEventListener('close', () => {
    game.dress()
    game.toTitle()
    wardrobe()
  })

  showSound()
  wardrobe()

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
