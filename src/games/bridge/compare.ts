import './compare.css'
import * as THREE from 'three'
import { colours, skins } from './gear'
import type { Figure } from './art/figure'
import { loadPack, UNIFORM, type LineUp, type Pack, type PackId } from './art/pack'
import { Showroom } from './art/showroom'
import type { BridgeGame } from './game'
import { dressFoe, dressBrute } from './gates'

/*
 * For choosing between two sets of art: a switch on the title screen, and a
 * turntable for looking at the characters up close. It isn't part of the game
 * itself, so its words aren't translated.
 */

const sets: { id: PackId; name: string; about: string }[] = [
  { id: 'original', name: 'Original', about: 'Everything made from scratch in Blender' },
  { id: 'kaykit', name: 'Free set', about: 'KayKit characters, plus custom gear' },
]
type Who = 'knight' | 'captain' | 'archer' | 'enemy' | 'boss' | 'king'
const people: [Who, string][] = [
  ['knight', 'Knight'], ['captain', 'Giant'], ['archer', 'Archer'], ['enemy', 'Baddie'], ['boss', 'Boss'], ['king', 'King'],
]
const moves: [string, string][] = [
  ['idle', 'Stand'], ['run', 'Run'], ['chop', 'Fight'], ['cheer', 'Cheer'], ['hit', 'Ouch'], ['air', 'Fly'],
]

export function addComparison(root: HTMLElement, game: BridgeGame, first: Pack, loading: (fraction: number | null) => void) {
  const packs = new Map<PackId, Pack>([[first.id, first]])
  let pack = first
  let room: Showroom | null = null
  let who: Who = 'knight'
  let move = 'idle'
  let gear = { helmet: 0, sword: 0, colour: 0, skin: 0, foe: 0 }

  const bar = document.createElement('div')
  bar.className = 'compare'
  bar.innerHTML = `
    <div class="switch" role="radiogroup" aria-label="Art set">
      ${sets.map((s) => `<button role="radio" data-set="${s.id}">${s.name}</button>`).join('')}
    </div>
    <button class="closer">Look closer</button>`
  root.append(bar)

  const panel = document.createElement('section')
  panel.className = 'showroom'
  panel.hidden = true
  panel.innerHTML = `
    <div class="top">
      <div class="switch" role="radiogroup" aria-label="Art set">
        ${sets.map((s) => `<button role="radio" data-set="${s.id}">${s.name}</button>`).join('')}
      </div>
      <button class="close" aria-label="Close">×</button>
      <p></p>
    </div>
    <div class="controls">
      <div class="chips" data-kind="who">${people.map(([id, name]) => `<button data-id="${id}">${name}</button>`).join('')}</div>
      <div class="chips" data-kind="move">${moves.map(([id, name]) => `<button data-id="${id}">${name}</button>`).join('')}</div>
      <div class="chips gear" data-kind="gear">
        <button data-id="helmet">New helmet</button><button data-id="sword">New sword</button><button data-id="colour">New colour</button>
      </div>
    </div>`
  root.append(panel)

  const mark = () => {
    for (const b of root.querySelectorAll<HTMLElement>('[data-set]')) b.setAttribute('aria-checked', String(b.dataset.set === pack.id))
    panel.querySelector('p')!.textContent = sets.find((s) => s.id === pack.id)!.about
    for (const b of panel.querySelectorAll<HTMLElement>('[data-kind="who"] button')) b.setAttribute('aria-pressed', String(b.dataset.id === who))
    for (const b of panel.querySelectorAll<HTMLElement>('[data-kind="move"] button')) b.setAttribute('aria-pressed', String(b.dataset.id === move))
    panel.querySelector<HTMLElement>('.gear')!.style.visibility = ['boss', 'king'].includes(who) ? 'hidden' : 'visible'
    panel.querySelector<HTMLElement>('[data-id="sword"]')!.hidden = who === 'archer' || who === 'enemy'
    panel.querySelector<HTMLElement>('[data-id="colour"]')!.hidden = who === 'enemy'
    panel.querySelector<HTMLElement>('[data-id="helmet"]')!.textContent = who === 'enemy' ? 'New outfit' : 'New helmet'
  }

  const dress = (): { role: keyof LineUp; figure: Figure } => {
    if (who === 'enemy') return { role: 'foe', figure: dressFoe(pack, gear.foe) }
    if (who === 'boss' || who === 'king') return { role: 'brute', figure: dressBrute(pack, who === 'king') }
    const hold = who === 'archer' ? ['bow', 'quiver'] : [`sword${gear.sword % pack.swords}`, 'shield0']
    const h = gear.helmet % pack.helmets
    const figure = pack.figure('knight', ...UNIFORM, `helmet${h}`, `crest${h}`, ...hold, ...(who === 'captain' ? ['banner'] : []))
    figure.team.set(colours[gear.colour % colours.length])
    figure.skin.set(skins[gear.skin % skins.length])
    figure.gold = who === 'captain'
    return { role: 'knight', figure }
  }

  const show = () => {
    if (!room) return
    const person = dress()
    const clip = who === 'archer' && move === 'idle' ? 'aim' : who === 'archer' && move === 'chop' ? 'shoot' : move
    person.figure.play(clip, { from: 0 })
    room.show(person)
    const big = who === 'boss' || who === 'king'
    room.distance = big ? 5.9 : 4.7
    room.height = big ? 0.78 : 0.72
    mark()
  }

  const use = async (id: PackId) => {
    if (id === pack.id) return
    let next = packs.get(id)
    if (!next) {
      loading(0)
      try {
        next = await loadPack(id, loading)
        packs.set(id, next)
      } finally {
        loading(null)
      }
    }
    pack = next
    game.usePack(pack)
    if (room) {
      room = new Showroom(pack)
      show()
    }
    mark()
  }

  root.addEventListener('click', (e) => {
    const button = (e.target as HTMLElement).closest('button')
    if (!button) return
    if (button.dataset.set) use(button.dataset.set as PackId)
    const kind = button.parentElement?.dataset.kind
    const id = button.dataset.id!
    if (kind === 'who') {
      who = id as Who
      show()
    } else if (kind === 'move') {
      move = id
      show()
    } else if (kind === 'gear') {
      if (who === 'enemy') gear.foe++
      else gear = { ...gear, [id]: gear[id as 'helmet' | 'sword' | 'colour'] + 1 }
      show()
    }
  })
  bar.querySelector('.closer')!.addEventListener('click', () => {
    room = new Showroom(pack)
    panel.hidden = false
    root.dataset.showroom = 'open'
    show()
  })
  panel.querySelector('.close')!.addEventListener('click', () => {
    room = null
    panel.hidden = true
    delete root.dataset.showroom
  })

  // Drag to spin.
  let spin = 0.35
  let held: number | null = null
  panel.addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement).closest('button')) return
    held = e.clientX
    panel.setPointerCapture(e.pointerId)
  })
  panel.addEventListener('pointermove', (e) => {
    if (held === null || !room) return
    room.angle -= (e.clientX - held) * 0.011
    spin = 0
    held = e.clientX
  })
  const drop = () => (held = null)
  panel.addEventListener('pointerup', drop)
  panel.addEventListener('pointercancel', drop)
  mark()

  const size = new THREE.Vector2()
  return {
    /** Draws the turntable instead of the game, if it's open. */
    render(dt: number) {
      if (!room) return false
      room.angle += dt * spin
      const { renderer, environment } = game.stage
      renderer.getSize(size)
      const aspect = size.x / size.y
      room.camera.aspect = aspect
      // Leave space for the buttons, which are underneath on tall screens and beside on wide ones.
      const wide = aspect > 1.1
      room.camera.fov = wide ? 26 : 40
      room.camera.setViewOffset(size.x, size.y, wide ? size.x * 0.21 : 0, wide ? 0 : size.y * 0.055, size.x, size.y)
      room.camera.updateProjectionMatrix()
      room.render(renderer, dt, environment)
      return true
    },
  }
}
