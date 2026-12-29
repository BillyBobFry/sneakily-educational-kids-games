import * as THREE from 'three'
import { hush, sfx, speak } from '../../audio'
import { seeded } from '../../random'
import { words } from '../../settings'
import { Actor } from '../../world/actor'
import { emptyLineUp, type Art, type Wanted } from '../../world/art'
import { drawBadge } from '../../world/badge'
import { Effects } from '../../world/effects'
import { colours, skins } from '../../world/looks'
import { Outdoors } from '../../world/outdoors'
import { arc, ease, mix, Script } from '../../world/script'
import { dressBrute, dressFoe } from '../../world/skeletons'
import { Stage } from '../../world/stage'
import { Land } from './land'
import { currentStep, levels, progress, save } from './progress'
import { KING, makePath, Round, stars, type Outcome, type Stop } from './round'
import { greet, grow, playScene, vanish, walk, type Scene } from './scenes'

export interface Result {
  won: boolean
  stars: number
  missing: number
  levelUp: boolean
}

type Phase = 'title' | 'walk' | 'choose' | 'cast' | 'king' | 'over'

export interface GameEvents {
  phase: (phase: Phase) => void
  spells: (left: number) => void
  /** The wizard is waiting for a letter. Called again after a spell that didn't help. */
  choose: (stop: Stop, spent: ReadonlySet<string>, picture: string | null) => void
  /** The word has changed, and what came of it. */
  cast: (word: string, outcome: Outcome) => void
  /** Where the word and the wizard's thoughts belong on the page. */
  place: (word: { x: number; y: number }, thoughts: { x: number; y: number }) => void
  over: (result: Result) => void
}

/** Everything words can turn into, wherever they come from. */
export function wanted(): Wanted {
  const all = words().wizard.problems.flatMap((p) => [p.looks, ...Object.values(p.real)])
  // Fog is only a cloud, so there's nothing to load.
  const things = [...new Set(all)].filter((name) => name !== 'fog')
  return { characters: ['mage', 'foe', 'brute'], scenery: ['forest'], things: [...things, 'monsters', 'bones'] }
}

/** How far apart the problems are, and how near the wizard gets. */
const FIRST = -17
const GAP = 15
const REACH = 3.8
/** The wizard stands to one side, so as not to hide what's ahead. */
const ASIDE = -0.75
const KING_REACH = 6

const ANIMAL = 1.5

/** How high the word floats. A skeleton on a bug is taller. */
const HEIGHT: Record<string, number> = { bug: 2.7, dog: 1.7, fox: 1.7 }

interface Encounter extends Scene {
  stop: Stop
  /** What the word is about. It's gone while a spell is doing something else. */
  thing: THREE.Object3D
}

export class WizardGame {
  readonly stage: Stage
  private phase: Phase = 'title'
  private art!: Art
  effects!: Effects
  private outdoors!: Outdoors
  private land!: Land
  private script = new Script()
  private round!: Round
  private wizard!: Actor
  private king!: Actor
  private kingZ = 0
  private encounters: Encounter[] = []
  private staff = new THREE.Object3D()
  private things = new THREE.Group()
  private orbit: THREE.Object3D[] = []
  private pictures = new Map<string, string>()
  private badge = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false }))
  private badgeCanvas = document.createElement('canvas')
  private lineUp = emptyLineUp()
  private time = 0
  private fails = 0
  /** How many more spells it takes to beat the king. */
  private kingNeeds = KING
  private current: Encounter | null = null

  private picked: ((letter: string) => void) | null = null

  constructor(
    canvas: HTMLCanvasElement,
    private events: GameEvents,
  ) {
    this.stage = new Stage(canvas, (aspect) => {
      const fit = 2 * Math.atan(0.3 / aspect) * THREE.MathUtils.RAD2DEG
      return Math.max(42, Math.min(64, fit))
    })
  }

  private get words() {
    return words().wizard
  }

  /** Fills the world with its art, and goes to the title screen. */
  useArt(art: Art) {
    const { scene, renderer } = this.stage
    this.art = art
    for (const { obstacle, real } of this.words.problems) {
      if (obstacle) this.pictures.set(obstacle.needs, this.stage.picture(art.props.one(real[obstacle.needs])))
    }
    this.outdoors = new Outdoors(scene, renderer, art)
    this.land = new Land(this.outdoors, art)
    this.effects = new Effects(words().pow, art.props)
    this.wizard = new Actor('mage', art.figure('mage', 'hat', 'cape', 'staff')).hold('handslotr', this.staff, 0.95)
    this.king = new Actor('brute', dressBrute(art, true))
    this.king.figure.scale = 1.9
    this.badge.scale.setScalar(1.5)
    this.badge.renderOrder = 11
    scene.add(this.things, art.group, this.effects.group, this.badge)
    this.dress()
    this.toTitle()
    this.aim()
    this.stage.cut()
  }

  /** Puts on whatever the player has chosen. */
  dress() {
    this.wizard.figure.team.set(colours[progress.colour % colours.length])
    this.wizard.figure.skin.set(skins[progress.skin % skins.length])
  }

  // ---- Moving between screens ----

  toTitle() {
    this.newPath()
    const w = this.wizard.figure
    w.yaw = 0
    w.play('idle')
    // A few things he made earlier.
    this.orbit = ['cat', 'jug', 'van', 'hat', 'dog'].map((name) => {
      const thing = this.art.props.one(name)
      this.things.add(thing)
      return thing
    })
    this.setPhase('title')
  }

  play() {
    for (const thing of this.orbit) vanish(this, thing)
    this.orbit = []
    speak(this.words.say.start)
    void this.journey()
  }

  next() {
    this.newPath()
    this.play()
  }

  /** The first retry is the same path, so what they noticed pays off. Then it changes. */
  retry() {
    if (this.fails >= 2) {
      levels.lost()
      this.newPath()
    } else {
      this.build(this.round.path)
    }
    this.play()
  }

  /** The player has chosen a letter and waved the wand. */
  cast(letter: string) {
    if (this.phase !== 'choose' || this.round.spent.has(letter)) return
    this.picked?.(letter)
  }

  private setPhase(phase: Phase) {
    this.phase = phase
    this.events.phase(phase)
  }

  private newPath() {
    this.fails = 0
    this.build(makePath(currentStep(), this.words.problems, seeded(Math.floor(Math.random() * 2 ** 32))))
  }

  private build(path: Stop[]) {
    hush()
    this.script.stop()
    this.picked = null
    this.current = null
    this.round = new Round(path)
    this.events.spells(this.round.spells)
    this.things.clear()
    this.orbit = []

    this.encounters = path.map((stop, i) => this.set(stop, FIRST - i * GAP, i))
    const last = this.encounters[path.length - 1].z
    this.kingZ = last - 19
    this.land.build(
      this.encounters.map((e) => e.z),
      this.encounters.flatMap(({ stop, z }) =>
        stop.problem.obstacle ? [{ kind: stop.problem.obstacle.kind, z }] : [],
      ),
      this.kingZ,
      seeded(progress.wins + 11),
    )

    const w = this.wizard.figure
    Object.assign(w, { x: 0, y: 0, z: 0, yaw: Math.PI, roll: 0, pitch: 0, tumble: 0, twist: 0 })
    this.wizard.shown = true
    const k = this.king.figure
    Object.assign(k, { x: 0, y: 0, z: this.kingZ, yaw: 0, pitch: 0, tumble: 0, twist: 0, stretch: 1 })
    k.play('idle')
    this.king.shown = true
    this.showBadge(KING)
  }

  /** Puts a problem on the path. */
  private set(stop: Stop, z: number, i: number): Encounter {
    const { art } = this
    const { looks, obstacle } = stop.problem
    const group = new THREE.Group()
    this.things.add(group)
    const thing = art.props.one(looks)
    thing.position.z = z
    group.add(thing)
    let foe: Actor | undefined
    if (obstacle) {
      thing.scale.setScalar(ANIMAL)
    } else {
      const figure = dressFoe(art, i + 1)
      for (const part of figure.wearing) if (/^(club|shield|helmet)/.test(part)) figure.wearing.delete(part)
      figure.z = z
      figure.scale = 1.15
      foe = new Actor('foe', figure)
      if (looks === 'cap') {
        thing.scale.setScalar(0.8)
        foe.hold('head', thing, 0.16)
      } else if (looks === 'bug') {
        figure.y = 0.72
      } else {
        thing.scale.setScalar(0.85)
        foe.hold('handslotr', thing)
      }
    }
    return {
      stop,
      z,
      group,
      thing,
      foe,
      art,
      script: this.script,
      effects: this.effects,
      wizard: this.wizard,
      shake: (seconds) => this.stage.shake(seconds),
    }
  }

  private showBadge(n: number) {
    this.kingNeeds = n
    this.badge.visible = n > 0
    drawBadge(this.badgeCanvas, String(n))
    const { material } = this.badge
    material.map?.dispose()
    material.map = new THREE.CanvasTexture(this.badgeCanvas)
    material.map.colorSpace = THREE.SRGBColorSpace
    material.needsUpdate = true
  }

  // ---- The story of a round ----

  private async journey() {
    const { round, script, encounters } = this
    for (const e of encounters) {
      this.setPhase('walk')
      this.current = e
      await walk(e, REACH, ASIDE)
      this.wizard.figure.play('idle')
      speak(this.words.say.arrive(e.stop.problem.start))
      const { obstacle } = e.stop.problem
      const picture = obstacle ? (this.pictures.get(obstacle.needs) ?? null) : null
      let outcome: Outcome
      do {
        if (round.spells === 0) return this.tooFew()
        if (obstacle) this.wizard.figure.play('think')
        else e.foe?.figure.play('taunt')
        this.setPhase('choose')
        this.events.choose(e.stop, round.spent, picture)
        const letter = await new Promise<string>((resolve) => (this.picked = resolve))
        this.picked = null
        outcome = await this.spell(e, letter)
      } while (outcome !== 'win')
    }
    this.setPhase('walk')
    await walk({ script, wizard: this.wizard, z: this.kingZ }, KING_REACH, ASIDE)
    return this.finale()
  }

  private async spell(e: Encounter, letter: string): Promise<Outcome> {
    this.setPhase('cast')
    const { script, round } = this
    const word = round.word(letter)
    const outcome = round.cast(letter)
    const { x, y, z } = e.thing.position
    await this.zap(x, y + 0.45, z)
    this.events.spells(round.spells)
    this.events.cast(word, outcome)
    vanish(e, e.thing)
    if (outcome === 'win') speak(this.words.say.made(word))
    if (outcome === 'win') {
      e.foe?.drop(e.thing)
      await playScene(e.stop.problem.real[word], e)
      return outcome
    }
    // Without his bug, he lands on his bottom.
    const f = e.foe?.figure
    const high = f?.y ?? 0
    if (f && high > 0) void script.run(0.25, (t) => (f.y = high * (1 - ease.in(t))))
    if (outcome === 'silly') {
      speak(this.words.say.silly(word))
      await playScene(e.stop.problem.real[word], e)
    } else {
      const madeUp = this.words.problems.flatMap((p) => p.madeUp)
      await greet(e, madeUp.indexOf(word), () => speak(this.words.say.madeUp(word)))
    }
    // Then everything is back as it was.
    if (f && high > 0) void script.run(0.3, (t) => (f.y = high * ease.spring(t)))
    e.thing.visible = true
    this.effects.poof(x, y + 0.4, z, 0.7)
    await grow(e, e.thing, e.stop.problem.looks === 'cap' ? 0.8 : e.foe ? (high > 0 ? 1 : 0.85) : ANIMAL, 0.25)
    return outcome
  }

  /** A streak of magic from the end of the staff to wherever it's needed. */
  private async zap(x: number, y: number, z: number, quick = false) {
    const { script, effects } = this
    this.wizard.figure.play('cast', { loop: false, restart: true, speed: quick ? 2 : 1.3, fade: 0.08 })
    await script.wait(quick ? 0.16 : 0.34)
    sfx.spell()
    const from = this.staff.position.clone()
    await script.run(quick ? 0.22 : 0.34, (t) =>
      effects.sparkle(mix(from.x, x, t), mix(from.y, y, t) + arc(t) * 0.5, mix(from.z, z, t), 3, 0.9),
    )
    effects.impact(x, y, z, 1.1)
  }

  // ---- The king ----

  private async finale() {
    this.setPhase('king')
    const { script, round, effects } = this
    const k = this.king.figure
    const w = this.wizard.figure
    k.play('taunt')
    sfx.laugh()
    speak(this.words.say.king)
    w.play('idle')
    await script.wait(1.5)
    let left = KING
    while (left > 0 && round.spells > 0) {
      await this.zap(0, 1.7, this.kingZ + 0.6, true)
      this.events.spells(--round.spells)
      this.showBadge(--left)
      effects.pow((left - 1) * 0.9, 2.4, this.kingZ + 1.2, 2.6)
      sfx.clang()
      this.stage.shake(0.2)
      k.flash = 1
      k.play('hit', { restart: true, fade: 0.04 })
      const from = k.z
      await script.run(0.3, (t) => (k.z = from - ease.out(t) * 0.25))
    }
    if (left > 0) return this.lose()
    await this.win()
  }

  private async win() {
    const { script, round, effects } = this
    const k = this.king.figure
    const w = this.wizard.figure
    const spare = round.spells
    const lines = this.words.say.won
    speak(lines[Math.floor(Math.random() * lines.length)])
    sfx.crash(true)
    this.stage.shake(0.45)
    effects.poof(0, 1.6, this.kingZ, 2.4)
    k.play('air', { speed: 3, fade: 0.05 })
    void script
      .run(1.4, (t) => {
        k.y = t * 13 + arc(t) * 3
        k.z = this.kingZ - t * 32
        k.tumble = -t * 15
        k.twist = t * 4
      })
      .then(() => {
        effects.sparkle(k.x, k.y, k.z, 16, 5)
        this.king.shown = false
      })
    await script.wait(0.5)
    w.yaw = 0
    w.play('cheer')
    sfx.win()
    effects.burst(0, 1.5, w.z, 60, 8)
    // Spells left over go off like fireworks.
    for (let i = 0; i < spare; i++) {
      this.events.spells(--round.spells)
      const x = (i % 2 ? 1 : -1) * (1.2 + (i % 3) * 0.7)
      const y = 3 + (i % 3) * 0.6
      sfx.star(i % 5)
      void script
        .run(0.3, (t) => effects.sparkle(x * t, mix(1.4, y, t), w.z - t * 2, 2, 0.8))
        .then(() => {
          effects.burst(x, y, w.z - 2, 34, 5)
          effects.sparkle(x, y, w.z - 2, 18, 3)
        })
      await script.wait(0.32)
    }
    await script.wait(0.9)
    const earned = stars(spare)
    const levelUp = levels.won(earned, this.fails)
    save({ wins: progress.wins + 1 })
    this.finish({ won: true, stars: earned, missing: 0, levelUp })
  }

  /** Out of spells before getting to him, so the king comes to see for himself. */
  private async tooFew() {
    this.setPhase('king')
    const { script } = this
    const k = this.king.figure
    const w = this.wizard.figure
    this.badge.visible = false
    k.z = w.z - 2.6
    k.x = 0.7
    k.play('air')
    await script.run(0.5, (t) => (k.y = 9 * (1 - ease.in(t))))
    sfx.crash(true)
    this.stage.shake(0.5)
    this.effects.dust(k.x, 0, k.z, 18, 2.6)
    await script.run(0.25, (t) => (k.stretch = 1 - arc(t) * 0.3))
    return this.lose()
  }

  private async lose() {
    const { round, script } = this
    const missing = round.stop ? round.missing : this.kingNeeds
    this.fails++
    this.king.figure.play('taunt', { restart: true })
    sfx.laugh()
    this.wizard.figure.yaw = 0.35
    this.wizard.figure.play('dazed')
    await script.wait(1.5)
    speak(this.words.say.missing(missing))
    this.finish({ won: false, stars: 0, missing, levelUp: false })
  }

  private finish(result: Result) {
    this.setPhase('over')
    this.events.over(result)
  }

  // ---- Every frame ----

  update(dt: number) {
    this.time += dt
    this.script.update(dt)
    for (const list of Object.values(this.lineUp)) list.length = 0
    this.wizard.update(dt, this.lineUp)
    // Only those near enough to see.
    const far = this.stage.from.z - 75
    for (const { foe, z } of this.encounters) if (z > far) foe?.update(dt, this.lineUp)
    if (this.kingZ > far) this.king.update(dt, this.lineUp)
    const k = this.king.figure
    this.badge.position.set(k.x, k.y + 3.5, k.z)
    this.orbit.forEach((thing, i) => {
      const a = this.time * 0.7 + (i / this.orbit.length) * Math.PI * 2
      thing.position.set(Math.sin(a) * 1.75, 1.1 + Math.sin(a + i * 2.4) * 0.3, Math.cos(a) * 1.3 - 0.3)
      thing.rotation.y = a * 1.6
      thing.scale.setScalar(0.42)
      if (Math.random() < dt * 5) this.effects.sparkle(thing.position.x, thing.position.y, thing.position.z, 1, 0.7)
    })
    this.effects.update(dt)
    this.aim()
    this.stage.update(dt, this.phase === 'walk' ? 6 : 3.2)
  }

  private aim() {
    const { stage, phase } = this
    const { upright, sideways } = stage
    const w = this.wizard.figure
    if (phase === 'title') {
      stage.look([Math.sin(this.time * 0.3) * 0.7, 1.7, upright ? 5.6 : 4.6], [0, upright ? 0.8 : 0.95, 0])
      return
    }
    // The panel of letters covers the bottom, or the right when a phone is on its side.
    const beside = sideways ? 1.9 : 0
    if (phase === 'king') {
      stage.look([0.5, 3.1, w.z + (upright ? 6.6 : 5.2)], [0, upright ? 0.9 : 1.2, w.z - 3.5])
      return
    }
    if (phase === 'over') {
      const lower = upright ? 1.3 : sideways ? 0 : 0.7
      stage.look([beside, 3.4, w.z + (upright ? 8.2 : 6.6)], [beside, 1.5 - lower, w.z - 3])
      return
    }
    // On a small phone the panel is shorter, so there's room for everything to be lower.
    const y = w.y * 0.4 + (upright && innerHeight < 640 ? 0.4 : 0)
    // Nothing to press during a spell, so there's room to see what it does.
    const up = phase === 'cast' ? (upright ? 1.3 : sideways ? 0.4 : 1.1) : 0
    stage.look(
      [beside + 0.35, 3.3 + y, w.z + (upright ? 5.9 : 4.8) + up * 0.6],
      [beside + 0.1, (upright ? -0.3 : sideways ? 1.15 : -0.1) + y + up, w.z - 3.4],
    )
  }

  render() {
    const { stage } = this
    this.art.draw(this.lineUp)
    this.effects.draw(stage.camera)
    this.outdoors.update(this.time, stage.from, stage.to)
    stage.render()
    const e = this.current
    if (e) {
      const w = this.wizard.figure
      const height = HEIGHT[e.stop.problem.looks] ?? 2.05
      this.events.place(stage.onPage(0, height, e.z), stage.onPage(w.x, 1.7, w.z))
    }
  }
}
