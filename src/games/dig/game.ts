import { sfx, speak } from '../../audio'
import { words } from '../../settings'
import { seeded } from '../../random'
import { blob, box, drawAnimal, drawBone, drawCrate, drawDog, drawLetter, drawRock, text, type DogPose } from './draw'
import {
  bonesNeeded,
  CRATE,
  DOOR,
  makeGround,
  MOST_PAWS,
  slotFor,
  starsFor,
  WIDTH,
  type CratePlan,
  type Ground,
  type Spot,
  type Surprise,
} from './ground'
import { levels, progress, rescued, save } from './progress'
import { Soil, themes } from './soil'

export type Phase = 'title' | 'dig' | 'won' | 'over'

export interface Events {
  phase: (phase: Phase) => void
  /** The bones have changed. */
  bones: () => void
  over: (stars: number, levelUp: boolean) => void
}

interface Crate extends CratePlan {
  press: number
  /** Opened, or its twin was, in which case it runs off. */
  state: 'shut' | 'open' | 'running'
  time: number
}
interface Letter extends Spot {
  letter: string
  home: Spot
  state: 'buried' | 'carried' | 'flying' | 'used'
  time: number
  from: Spot
  /** Can't be picked up again until the dog has moved away from it. */
  resting: boolean
}
interface Bit extends Spot {
  vx: number
  vy: number
  size: number
  colour: string
  life: number
  kind: 'crumb' | 'puff' | 'spark' | 'heart'
}
/** A bone on its way to the dog. */
interface Loose extends Spot {
  vx: number
  vy: number
  time: number
}

const START: Spot = { x: WIDTH / 2, y: -0.62 }
const LAST_SPREAD = 2.4
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

export class DigGame {
  phase: Phase = 'title'
  ground!: Ground
  readonly dog = { ...START, vx: 0, vy: 0, angle: 0, flip: 1, radius: 0.5, effort: 0, digging: false }
  crates: Crate[] = []
  letters: Letter[] = []
  bones: (Spot & { turn: number })[] = []
  rocks: (Spot & { r: number })[] = []
  filled: boolean[] = []
  /** Seconds left of whatever the last surprise did. */
  readonly spell = { giant: 0, fast: 0, fog: 0, mud: 0, asleep: 0, dizzy: 0, smell: 0, sooty: 0 }

  private soil!: Soil
  private readonly pen: CanvasRenderingContext2D
  private readonly camera = { ...START, shake: 0 }
  private view = { width: 9, height: 16, scale: 50 }
  private time = 0
  /** Pixels to a point on the screen. Fewer on a phone that can't keep up. */
  private sharpest = 2
  private wonAt = 0
  private seed = Math.floor(Math.random() * 1e9)

  private aim: Spot | null = null
  private pointer: Spot | null = null
  private heldFor = 0
  private stuckFor = 0
  private readonly keys = { x: 0, y: 0 }

  private loose: Loose[] = []
  private bits: Bit[] = []
  private popup: { words: string; time: number } | null = null
  private rocket: { up: boolean; back: Spot; hang: number } | null = null
  private fuse: (Spot & { time: number }) | null = null
  private pup: (Spot & { trail: Spot[]; flip: number }) | null = null
  private splats: { x: number; y: number; r: number }[] = []
  private found = 0
  private buried = 0
  private helped = 0
  private trouble = 0
  private combo = 0
  private lastBone = 0
  private lastScrape = 0
  private lastKnock = 0
  private metDoor = false
  private shakeHead = 0

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly events: Events,
  ) {
    this.pen = canvas.getContext('2d')!
    this.newGround()
    this.resize()
    this.followDog(1)
    new ResizeObserver(() => this.resize()).observe(canvas)
  }

  // ---- Starting and finishing ----

  private newGround() {
    const level = levels.current()
    const random = seeded(this.seed++)
    this.ground = makeGround(level, words().dig, random)
    const { depth, crates, letters, bones, rocks, door, rescue } = this.ground
    this.soil = new Soil(depth, themes[Math.floor(level / 2) % themes.length], random)
    // Room to stand in front of the door.
    for (let x = -2.6; x <= 2.6; x += 0.4) this.soil.dig(door.x + x, door.y - 0.6 + Math.abs(x) * 0.25, 1.5)
    this.soil.dig(door.x - 1.6, depth - 0.9, 1.1)
    this.soil.dig(door.x + 1.6, depth - 0.9, 1.1)

    this.crates = crates.map((crate) => ({ ...crate, press: 0, state: 'shut', time: 0 }))
    this.letters = letters.map(({ letter, x, y }) => {
      const home = { x, y }
      return { letter, x, y, home, from: home, state: 'buried', time: 0, resting: false }
    })
    this.bones = bones.map((bone) => ({ ...bone, turn: random() * 3 }))
    this.rocks = rocks.map((rock) => ({ ...rock }))
    this.filled = rescue.word.split('').map(() => false)
    this.buried = bones.length
    this.found = this.helped = this.trouble = this.combo = 0
    for (const key of Object.keys(this.spell) as (keyof typeof this.spell)[]) this.spell[key] = 0
    Object.assign(this.dog, START, { vx: 0, vy: 0, angle: 0, flip: 1, radius: this.size() })
    this.loose = []
    this.bits = []
    this.popup = this.rocket = this.fuse = this.pup = this.aim = this.pointer = null
    this.metDoor = false
  }

  private go(phase: Phase) {
    this.phase = phase
    this.events.phase(phase)
    this.events.bones()
  }

  toTitle() {
    this.newGround()
    this.go('title')
  }

  play() {
    this.go('dig')
    sfx.bark()
    speak(words().dig.say.start)
  }

  next() {
    this.newGround()
    this.play()
  }

  private win() {
    this.wonAt = this.time
    this.go('won')
    this.aim = this.pointer = null
    const { door, rescue } = this.ground
    sfx.crash(true)
    sfx.win()
    this.shake(0.35)
    for (let i = 0; i < 30; i++) this.throwBit(door, 'crumb', '#c98a4b', 7)
    for (let i = 0; i < 60; i++) this.throwBit(door, 'spark', ['#ffd23f', '#ff7a8c', '#6fd0ff', '#8be36b'][i % 4], 9)
    speak(words().dig.saved(rescue.looks))
  }

  // ---- Controls ----

  /** Where a finger or mouse is, or null when it has let go. */
  point(at: Spot | null) {
    if (at) {
      if (!this.pointer) this.heldFor = 0
      this.pointer = at
      this.aim = this.toGround(at)
      this.stuckFor = 0
    } else if (this.pointer) {
      this.pointer = null
      // After a tap the dog carries on to that spot. After holding on, it stops with the finger.
      if (this.heldFor > 0.3) this.aim = null
    }
  }

  steer(x: number, y: number) {
    this.keys.x = x
    this.keys.y = y
    if (x || y) this.aim = null
  }

  /** Nobody is telling the dog where to go. */
  get waiting() {
    return this.phase === 'dig' && !this.aim && !this.keys.x && !this.keys.y && !this.rocket
  }

  private toGround(at: Spot): Spot {
    const { scale, width, height } = this.view
    return { x: this.camera.x + at.x / scale - width / 2, y: this.camera.y + at.y / scale - height / 2 }
  }

  // ---- Every frame ----

  update(dt: number) {
    this.time += dt
    const { spell } = this
    for (const key of Object.keys(spell) as (keyof typeof spell)[]) spell[key] = Math.max(0, spell[key] - dt)
    if (this.pointer) {
      this.heldFor += dt
      this.aim = this.toGround(this.pointer)
    }
    this.shakeHead = Math.max(0, this.shakeHead - dt)

    if (this.phase === 'dig') {
      if (this.rocket) this.fly(dt)
      else this.walk(dt)
      this.findThings()
    } else {
      this.dog.effort *= 0.85
      this.dog.digging = false
      this.level(dt)
      if (this.phase === 'won' && this.time - this.wonAt > LAST_SPREAD) this.finish()
    }
    this.moveCrates(dt)
    this.moveLetters(dt)
    this.moveLoose(dt)
    this.moveBits(dt)
    if (this.pup) this.movePup(dt)
    if (this.fuse && (this.fuse.time -= dt) <= 0) this.explode()
    if (this.popup && (this.popup.time += dt) > 1.5) this.popup = null
    this.followDog(1 - Math.exp(-dt * 5))
    this.camera.shake *= Math.exp(-dt * 7)
  }

  private finish() {
    const levelUp = rescued(this.ground.rescue.looks)
    this.go('over')
    this.events.over(starsFor(this.found, this.buried, this.helped, this.trouble), levelUp)
  }

  private size() {
    return 0.5 + 0.045 * progress.paws
  }

  private walk(dt: number) {
    const { dog, spell, keys } = this
    const big = spell.giant > 0
    dog.radius += ((big ? 1.35 : this.size()) - dog.radius) * Math.min(1, dt * 8)

    let x = keys.x
    let y = keys.y
    if (this.aim) {
      x = this.aim.x - dog.x
      y = this.aim.y - dog.y
      if (Math.hypot(x, y) < 0.22) {
        x = y = 0
        if (!this.pointer) this.aim = null
      }
      // Something on the far side of the door. Go up and over it, not into it.
      const { door } = this.ground
      const across = dog.x - door.x
      const beside = Math.abs(across) < DOOR.w + dog.radius + 0.3 && dog.y > door.y - DOOR.h - dog.radius * 0.95
      if (this.aim && beside && Math.abs(across) > DOOR.w * 0.9 && (this.aim.x - door.x) * across < 0) {
        x = 0
        y = -1
      }
    }
    if (spell.asleep) x = y = 0
    if (spell.dizzy) {
      x = Math.cos(this.time * 9)
      y = Math.sin(this.time * 9)
    }
    const far = Math.hypot(x, y)
    if (far) {
      x /= far
      y /= far
    }

    const { radius } = dog
    const packed = this.soil.packed(dog.x + x * radius * 0.5, dog.y + y * radius * 0.5, radius)
    const digging = 3.5 + 0.28 * progress.paws
    const running = 6 + 0.2 * progress.paws
    let speed = running + (digging - running) * Math.min(1, packed * 2.2)
    if (spell.fast) speed *= 1.8
    else if (big) speed *= 1.25
    if (spell.mud) speed *= 0.55
    if (spell.smell) speed *= 1.3

    const grip = 1 - Math.exp(-dt * 11)
    dog.vx += (x * speed - dog.vx) * grip
    dog.vy += (y * speed - dog.vy) * grip
    const before = { x: dog.x, y: dog.y }
    dog.x += dog.vx * dt
    dog.y += dog.vy * dt
    const pressing = this.bump(x, y, dt)
    dog.x = Math.min(WIDTH - radius, Math.max(radius, dog.x))
    // Above the grass there's nothing to climb.
    dog.y = Math.min(this.ground.depth - radius, Math.max(-radius - 0.1, dog.y))

    const moved = this.soil.dig(dog.x, dog.y, radius + 0.1)
    dog.effort += (Math.min(1, Math.hypot(dog.vx, dog.vy) / 4) - dog.effort) * grip
    dog.digging = far > 0 && packed > 0.08
    if (moved && this.time - this.lastScrape > (spell.fast ? 0.07 : 0.1)) {
      this.lastScrape = this.time
      sfx.dig()
      const { top, speck } = this.soil.theme
      for (let i = 0; i < 4; i++)
        this.throwBit({ x: dog.x - x * radius * 0.6, y: dog.y - y * radius * 0.6 }, 'crumb', i % 2 ? top : speck, 3)
    }

    if (far) this.face(Math.atan2(y, x), dt)
    else this.level(dt)

    // A spot that can't be reached, such as behind a rock. Give up after a moment instead of shoving for ever.
    const stuck = this.aim && !this.pointer && !pressing && Math.hypot(dog.x - before.x, dog.y - before.y) < 0.6 * dt
    this.stuckFor = stuck ? this.stuckFor + dt : 0
    if (this.stuckFor > 0.5) this.aim = null
  }

  private face(angle: number, dt: number) {
    const { dog } = this
    let turn = angle - dog.angle
    turn = Math.atan2(Math.sin(turn), Math.cos(turn))
    dog.angle += turn * Math.min(1, dt * 13)
    // Stays the right way up, with a little slack so that going straight down doesn't flicker.
    const side = Math.cos(dog.angle)
    if (Math.abs(side) > 0.2) dog.flip = side < 0 ? -1 : 1
  }

  /** Standing still, it goes back to being level. */
  private level(dt: number) {
    this.face(this.dog.flip < 0 ? Math.PI : 0, dt * 0.5)
  }

  /** Keeps the dog out of solid things, and says whether it's pushing on a crate. */
  private bump(x: number, y: number, dt: number) {
    const { dog } = this
    let pressing = false
    const push = (nx: number, ny: number, by: number) => {
      dog.x += nx * by
      dog.y += ny * by
      const into = dog.vx * nx + dog.vy * ny
      if (into < 0) {
        dog.vx -= nx * into
        dog.vy -= ny * into
      }
    }
    const wall = (at: Spot, w: number, h: number) => {
      const near = {
        x: Math.min(at.x + w, Math.max(at.x - w, dog.x)),
        y: Math.min(at.y + h, Math.max(at.y - h, dog.y)),
      }
      const dx = dog.x - near.x
      const dy = dog.y - near.y
      const gap = Math.hypot(dx, dy)
      if (gap >= dog.radius) return null
      if (gap < 0.001) {
        push(0, -1, dog.radius + dog.y - (at.y - h))
        return { x: 0, y: -1 }
      }
      push(dx / gap, dy / gap, dog.radius - gap)
      return { x: dx / gap, y: dy / gap }
    }

    this.rocks = this.rocks.filter((rock) => {
      const gap = Math.hypot(dog.x - rock.x, dog.y - rock.y) || 0.01
      if (gap >= dog.radius + rock.r) return true
      if (this.spell.giant) {
        this.smash(rock)
        return false
      }
      push((dog.x - rock.x) / gap, (dog.y - rock.y) / gap, dog.radius + rock.r - gap)
      return true
    })
    for (const crate of this.crates) {
      if (crate.state !== 'shut') continue
      const side = wall(crate, CRATE.w, CRATE.h)
      // Only a proper push counts, so brushing past is safe.
      if (side && -(x * side.x + y * side.y) > 0.45 && !this.spell.dizzy) {
        pressing = true
        crate.press += dt / 0.75
        if (this.time - this.lastKnock > 0.14) {
          this.lastKnock = this.time
          sfx.knock()
        }
        if (crate.press >= 1) this.open(crate)
      } else crate.press = Math.max(0, crate.press - dt * 2)
    }
    wall(this.ground.door, DOOR.w, DOOR.h)
    return pressing
  }

  // ---- Surprises ----

  private open(crate: Crate) {
    crate.state = 'open'
    if (crate.helps) this.helped++
    else this.trouble++
    for (const other of this.crates) {
      if (other.pair !== crate.pair || other.state !== 'shut') continue
      other.state = 'running'
      other.time = 0
    }
    for (let i = 0; i < 16; i++) this.throwBit(crate, 'crumb', i % 2 ? '#d9964c' : '#fbe3b4', 6)
    sfx.pop()
    const word = words().dig.crates[crate.surprise]
    this.popup = { words: `${word}!`, time: 0 }
    speak(words().dig.say.crate(word))
    this.soil.dig(crate.x, crate.y, 1.05)
    this.surprise(crate.surprise, crate)
  }

  surprise(surprise: Surprise, at: Spot = this.dog) {
    const { spell, dog } = this
    switch (surprise) {
      case 'bones':
        this.scatter(at, 12)
        break
      case 'boom':
        this.fuse = { x: at.x, y: at.y, time: 0.7 }
        sfx.charge()
        break
      case 'giant':
        spell.giant = 9
        sfx.giant()
        break
      case 'fast':
        spell.fast = 9
        sfx.bark()
        break
      case 'rocket':
        this.rocket = { up: true, back: { x: dog.x, y: dog.y }, hang: 0 }
        dog.vy = 0
        // Bones to catch on the way through the sky.
        for (let i = 0; i < 9; i++) this.bones.push({ x: dog.x + Math.sin(i * 1.1) * 0.5, y: -2 - i * 0.8, turn: i })
        sfx.whoosh()
        break
      case 'friend':
        this.pup = { x: at.x, y: at.y, trail: [], flip: 1 }
        sfx.bark()
        for (let i = 0; i < 8; i++) this.throwBit(at, 'heart', '#ff7a8c', 3)
        break
      case 'bugs':
        spell.dizzy = 2.2
        sfx.laugh()
        break
      case 'fog':
        spell.fog = 7
        sfx.whoosh()
        break
      case 'mud':
        spell.mud = 5
        this.splats = Array.from({ length: 12 }, () => ({
          x: Math.random(),
          y: Math.random(),
          r: 0.05 + Math.random() * 0.09,
        }))
        sfx.splash()
        break
      case 'sleep':
        spell.asleep = 3.4
        sfx.snore()
        break
      case 'smell':
        spell.smell = 5
        sfx.raspberry()
        break
    }
  }

  private explode() {
    const at = this.fuse!
    this.fuse = null
    const reach = 3.4
    sfx.crash(true)
    this.shake(0.5)
    this.soil.dig(at.x, at.y, reach)
    this.spell.sooty = 5
    for (let i = 0; i < 46; i++) this.throwBit(at, i % 3 ? 'puff' : 'spark', i % 2 ? '#ffd23f' : '#ff8a3c', 9)
    this.rocks = this.rocks.filter((rock) => {
      if (Math.hypot(rock.x - at.x, rock.y - at.y) > reach + rock.r) return true
      this.smash(rock)
      return false
    })
    this.bones = this.bones.filter((bone) => {
      const near = Math.hypot(bone.x - at.x, bone.y - at.y) < reach
      if (near) this.loose.push({ x: bone.x, y: bone.y, vx: (bone.x - at.x) * 2, vy: (bone.y - at.y) * 2, time: 0 })
      return !near
    })
  }

  private smash(rock: Spot & { r: number }) {
    sfx.crash(false)
    this.shake(0.14)
    this.soil.dig(rock.x, rock.y, rock.r + 0.1)
    for (let i = 0; i < 12; i++) this.throwBit(rock, 'crumb', i % 2 ? '#8f8ba3' : '#b7b3c9', 6)
    this.scatter(rock, 4)
  }

  private scatter(at: Spot, count: number) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random()
      const speed = 3 + Math.random() * 3
      this.loose.push({ x: at.x, y: at.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, time: -i * 0.03 })
    }
  }

  /** Up through the earth into the sky, then back down to where it started. */
  private fly(dt: number) {
    const { dog } = this
    const rocket = this.rocket!
    dog.radius += (this.size() - dog.radius) * Math.min(1, dt * 8)
    dog.vx = 0
    dog.effort = 1
    dog.digging = false
    if (rocket.up) {
      dog.vy = Math.max(-17, dog.vy - 34 * dt)
      this.face(-Math.PI / 2, dt)
      this.throwBit({ x: dog.x, y: dog.y + 0.6 }, 'puff', Math.random() < 0.5 ? '#ffd23f' : '#ff8a3c', 2)
      if (dog.y < -9) {
        rocket.up = false
        dog.vy = -5
      }
    } else {
      dog.vy = Math.min(17, dog.vy + 20 * dt)
      this.face(Math.PI / 2, dt)
    }
    dog.y += dog.vy * dt
    if (this.soil.dig(dog.x, dog.y, dog.radius + 0.1)) this.shake(0.06)
    if (!rocket.up && dog.y >= rocket.back.y) {
      dog.y = rocket.back.y
      dog.vy = 0
      this.rocket = null
      this.aim = null
      sfx.boing()
      this.shake(0.15)
      for (let i = 0; i < 8; i++) this.throwBit(dog, 'puff', '#e9d5bd', 4)
    }
  }

  // ---- Finding things ----

  private findThings() {
    const { dog } = this
    const near = (spot: Spot, r: number) => Math.hypot(spot.x - dog.x, spot.y - dog.y) < dog.radius + r
    this.bones = this.bones.filter((bone) => {
      const got = near(bone, 0.32) || (this.pup && Math.hypot(bone.x - this.pup.x, bone.y - this.pup.y) < 1.5)
      if (got) this.collect(bone)
      return !got
    })
    if (this.rocket) return

    const carried = this.letters.find((letter) => letter.state === 'carried')
    for (const letter of this.letters) {
      if (letter.state !== 'buried') continue
      const touching = near(letter, 0.4)
      if (!touching) letter.resting = false
      else if (!letter.resting && !this.spell.asleep) {
        // One at a time. Picking up another puts the first one down there.
        if (carried) {
          Object.assign(carried, { state: 'buried', x: letter.x, y: letter.y, resting: true })
          // They swap homes too, so that the door never spits one letter on top of another.
          ;[carried.home, letter.home] = [letter.home, carried.home]
        }
        letter.state = 'carried'
        this.soil.dig(letter.x, letter.y, 0.75)
        sfx.pick()
        sfx.boing()
        break
      }
    }

    const { door, rescue } = this.ground
    const away = Math.hypot(
      Math.max(0, Math.abs(dog.x - door.x) - DOOR.w),
      Math.max(0, Math.abs(dog.y - door.y) - DOOR.h),
    )
    if (!this.metDoor && away < 4) {
      this.metDoor = true
      speak(words().dig.say.stuck(rescue.looks))
    }
    if (carried?.state === 'carried' && away < dog.radius + 0.3) this.give(carried)
    this.combo = this.time - this.lastBone > 1.2 ? 0 : this.combo
  }

  private give(letter: Letter) {
    const { door, rescue } = this.ground
    const slot = slotFor(rescue.word, this.filled, letter.letter)
    if (slot >= 0) {
      this.filled[slot] = true
      letter.state = 'used'
      sfx.star(this.filled.filter(Boolean).length - 1)
      for (let i = 0; i < 14; i++) this.throwBit(this.slotAt(slot), 'spark', '#ffd23f', 4)
      if (this.filled.every(Boolean)) this.win()
      return
    }
    // Not one of the letters, so the door spits it back where it came from.
    letter.state = 'flying'
    letter.time = 0
    letter.from = { x: door.x, y: door.y - 1 }
    this.shakeHead = 0.8
    sfx.raspberry()
    speak(words().dig.say.spat)
  }

  private slotAt(i: number): Spot {
    const { door, rescue } = this.ground
    return { x: door.x + (i - (rescue.word.length - 1) / 2) * 1.05, y: door.y - DOOR.h - 0.42 }
  }

  private collect(at: Spot) {
    this.found++
    sfx.join(this.combo++)
    this.lastBone = this.time
    for (let i = 0; i < 4; i++) this.throwBit(at, 'spark', '#fff3b0', 3)
    let { paws, bones } = progress
    bones++
    if (paws < MOST_PAWS && bones >= bonesNeeded(paws)) {
      paws++
      bones = 0
      this.popup = { words: words().dig.paws, time: 0 }
      sfx.giant()
      for (let i = 0; i < 24; i++) this.throwBit(this.dog, 'spark', '#ffd23f', 7)
    }
    save({ paws, bones })
    this.events.bones()
  }

  // ---- Things that move by themselves ----

  private moveCrates(dt: number) {
    for (const crate of this.crates) {
      if (crate.state !== 'running') continue
      crate.time += dt
      // Up on its legs first, so that it can be seen, then away from the dog.
      if (crate.time < 0.6) continue
      const twin = this.crates.find((other) => other.pair === crate.pair && other !== crate)!
      crate.x += Math.sign(crate.x - twin.x) * dt * 6.5
      this.soil.dig(crate.x, crate.y + 0.1, 0.85)
    }
    this.crates = this.crates.filter((crate) => crate.state !== 'running' || (crate.x > -2 && crate.x < WIDTH + 2))
  }

  private moveLetters(dt: number) {
    const { dog } = this
    for (const letter of this.letters) {
      if (letter.state === 'carried') {
        // In its mouth, just in front of its nose.
        const to = {
          x: dog.x + Math.cos(dog.angle) * dog.radius * 1.1,
          y: dog.y + Math.sin(dog.angle) * dog.radius * 1.1,
        }
        const pull = Math.min(1, dt * 18)
        letter.x += (to.x - letter.x) * pull
        letter.y += (to.y - letter.y) * pull
      } else if (letter.state === 'flying') {
        letter.time += dt / 0.8
        const t = Math.min(1, letter.time)
        letter.x = letter.from.x + (letter.home.x - letter.from.x) * t
        letter.y = letter.from.y + (letter.home.y - letter.from.y) * t - Math.sin(t * Math.PI) * 2.5
        if (t === 1) {
          letter.state = 'buried'
          letter.resting = true
        }
      }
    }
  }

  private moveLoose(dt: number) {
    const { dog } = this
    this.loose = this.loose.filter((bone) => {
      bone.time += dt
      if (bone.time < 0) return true
      if (bone.time < 0.45) {
        bone.vx *= 1 - dt * 3
        bone.vy *= 1 - dt * 3
      } else {
        const gap = Math.hypot(dog.x - bone.x, dog.y - bone.y)
        if (gap < 0.5) {
          this.collect(bone)
          return false
        }
        const speed = 8 + bone.time * 9
        bone.vx = ((dog.x - bone.x) / gap) * speed
        bone.vy = ((dog.y - bone.y) / gap) * speed
      }
      bone.x += bone.vx * dt
      bone.y += bone.vy * dt
      return true
    })
  }

  private movePup(dt: number) {
    const { dog } = this
    const pup = this.pup!
    const last = pup.trail.at(-1)
    if (!last || Math.hypot(last.x - dog.x, last.y - dog.y) > 0.2) pup.trail.push({ x: dog.x, y: dog.y })
    // Follows where the dog has been, so it's always in a tunnel.
    const to = pup.trail.length > 6 ? pup.trail[0] : null
    if (!to) return
    const gap = Math.hypot(to.x - pup.x, to.y - pup.y)
    const step = Math.min(gap, dt * (5 + pup.trail.length * 0.5))
    if (gap > 0.01) {
      if (Math.abs(to.x - pup.x) > 0.03) pup.flip = to.x < pup.x ? -1 : 1
      pup.x += ((to.x - pup.x) / gap) * step
      pup.y += ((to.y - pup.y) / gap) * step
    }
    if (gap < 0.25) pup.trail.shift()
    this.soil.dig(pup.x, pup.y, 0.45)
  }

  private throwBit(at: Spot, kind: Bit['kind'], colour: string, speed: number) {
    if (this.bits.length > 260) return
    const a = Math.random() * Math.PI * 2
    const fast = speed * (0.3 + Math.random() * 0.7)
    const size = kind === 'puff' ? 0.3 + Math.random() * 0.35 : 0.07 + Math.random() * 0.1
    this.bits.push({ x: at.x, y: at.y, vx: Math.cos(a) * fast, vy: Math.sin(a) * fast, size, colour, life: 1, kind })
  }

  private moveBits(dt: number) {
    this.bits = this.bits.filter((bit) => {
      bit.life -= dt * (bit.kind === 'crumb' ? 1.9 : 1.4)
      bit.vy += bit.kind === 'crumb' ? 13 * dt : bit.kind === 'heart' ? -4 * dt : 2 * dt
      bit.vx *= 1 - dt * 2
      bit.x += bit.vx * dt
      bit.y += bit.vy * dt
      return bit.life > 0
    })
  }

  private shake(by: number) {
    if (!calm) this.camera.shake = Math.max(this.camera.shake, by)
  }

  // ---- Drawing ----

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas
    if (!w || !h) return
    const sharp = Math.min(this.sharpest, devicePixelRatio || 1)
    this.canvas.width = w * sharp
    this.canvas.height = h * sharp
    // About the same amount of ground in view on any shape of screen.
    const scale = Math.sqrt(w * h) / 11.6
    this.view = { width: w / scale, height: h / scale, scale }
    this.followDog(1)
    this.render()
  }

  /** Draws less sharply, because speed matters more. */
  easeOff() {
    if (this.sharpest <= 1) return
    this.sharpest -= 0.5
    this.resize()
  }

  private followDog(pull: number) {
    const { width, height } = this.view
    const { dog, camera, ground } = this
    const title = this.phase === 'title'
    const won = this.phase === 'won' || this.phase === 'over'
    const at = won ? { x: ground.door.x, y: ground.door.y + height * 0.08 } : dog
    const half = width / 2
    const x = width >= WIDTH ? WIDTH / 2 : Math.min(WIDTH - half, Math.max(half, at.x))
    const y = Math.min(
      ground.depth + 1.2 + (won ? 9 : 0) - height / 2,
      at.y + height * (title ? (height > width ? -0.07 : 0.06) : 0.1),
    )
    camera.x += (x - camera.x) * pull
    camera.y += (y - camera.y) * (this.rocket ? Math.min(1, pull * 2.4) : pull)
  }

  render() {
    const { pen, view, camera, canvas } = this
    const sharp = canvas.width / (view.width * view.scale)
    const zoom = view.scale * sharp
    const wobble = () => (Math.random() - 0.5) * camera.shake
    const left = camera.x - view.width / 2 + wobble()
    const top = camera.y - view.height / 2 + wobble()
    pen.setTransform(zoom, 0, 0, zoom, -left * zoom, -top * zoom)
    const seen = (at: Spot, room = 2) =>
      at.x > left - room && at.x < left + view.width + room && at.y > top - room && at.y < top + view.height + room

    this.drawGarden(left, top)
    pen.fillStyle = this.soil.theme.rim
    pen.fillRect(left - 1, 0, view.width + 2, Math.max(0, top + view.height + 1))
    this.soil.render(pen, top, top + view.height)

    for (const bone of this.bones) {
      if (!seen(bone)) continue
      this.at(bone, () => drawBone(pen, 0.27, bone.turn))
    }
    for (const rock of this.rocks) if (seen(rock)) this.at(rock, () => drawRock(pen, rock.r, rock.x + rock.y))
    if (seen(this.ground.door, 4)) this.drawDoor()
    // Behind the crates, so that it never hides a word.
    if (this.phase === 'dig') this.drawWayToDoor(left, top)
    for (const crate of this.crates) {
      if (crate.state === 'open' || !seen(crate)) continue
      const word = words().dig.crates[crate.surprise]
      const legs = crate.state === 'running' ? Math.min(1, crate.time * 4) : 0
      const wobbly = crate.press ? Math.sin(this.time * 50) * 0.05 * crate.press : 0
      const hop = legs ? -Math.abs(Math.sin(crate.time * 16)) * 0.22 : 0
      this.at({ x: crate.x + wobbly, y: crate.y + hop }, () =>
        drawCrate(pen, word, CRATE.w, CRATE.h, crate.press, legs, this.time),
      )
    }
    for (const letter of this.letters) {
      if (letter.state === 'buried' && seen(letter))
        this.at(letter, () => drawLetter(pen, letter.letter, 0.78, this.time + letter.home.x))
    }

    if (this.pup) this.at(this.pup, () => (pen.scale(0.42 * this.pup!.flip, 0.42), drawDog(pen, this.pose(true))))
    this.drawBits((bit) => bit.kind === 'puff')
    this.drawDogNow()
    for (const letter of this.letters) {
      if (letter.state === 'carried' || letter.state === 'flying')
        this.at(letter, () => drawLetter(pen, letter.letter, 0.78, this.time))
    }
    for (const bone of this.loose) if (bone.time > 0) this.at(bone, () => drawBone(pen, 0.27, this.time * 9 + bone.vx))
    if (this.fuse) {
      const beat = 1 + Math.sin(this.time * 30) * 0.12
      this.at(
        this.fuse,
        () => (
          blob(pen, 0, 0, 0.6 * beat, 0.6 * beat, '#3a2f4a'),
          blob(pen, 0.4, -0.6, 0.16 * beat, 0.16 * beat, '#ffd23f')
        ),
      )
    }
    this.drawBits((bit) => bit.kind !== 'puff')
    this.drawOverlays(left, top)
  }

  private at(spot: Spot, draw: () => void) {
    this.pen.save()
    this.pen.translate(spot.x, spot.y)
    draw()
    this.pen.restore()
  }

  private pose(puppy = false): DogPose {
    const { dog, spell } = this
    const mood = spell.asleep ? 'asleep' : spell.dizzy ? 'dizzy' : spell.smell || spell.mud ? 'yuck' : 'happy'
    return {
      time: this.time,
      effort: dog.effort,
      digging: dog.digging && !puppy,
      mood: puppy ? 'happy' : mood,
      sooty: spell.sooty > 0 && !puppy,
      puppy,
    }
  }

  private drawDogNow() {
    const { pen, dog, spell, time } = this
    const won = this.phase === 'won' || this.phase === 'over'
    const hop = won ? -Math.abs(Math.sin(time * 8)) * 0.35 : 0
    this.at({ x: dog.x, y: dog.y + hop }, () => {
      pen.save()
      pen.rotate(dog.angle)
      pen.scale(dog.radius * 1.12, dog.radius * 1.12 * dog.flip)
      if (spell.fast || this.rocket) {
        const flame = 0.5 + Math.sin(time * 40) * 0.2
        blob(pen, -1.1 - flame * 0.4, 0.1, 0.5 + flame * 0.4, 0.28, '#ff8a3c', 0, 0)
        blob(pen, -1, 0.1, 0.35 + flame * 0.2, 0.16, '#ffe066', 0, 0)
      }
      drawDog(pen, this.pose())
      pen.restore()
      if (spell.asleep) {
        for (let i = 0; i < 3; i++) {
          const t = (time * 0.6 + i / 3) % 1
          this.at({ x: 0.5 + t * 0.8, y: -0.7 - t * 1.4 }, () => {
            pen.globalAlpha = 1 - t
            text(pen, 'z', 0.5 + t * 0.6, '#fff', 0.12)
            pen.globalAlpha = 1
          })
        }
      }
      if (spell.dizzy) {
        for (let i = 0; i < 3; i++) {
          const a = time * 7 + (i / 3) * Math.PI * 2
          const x = Math.cos(a) * 1.1
          const y = Math.sin(a) * 0.9
          blob(pen, x, y, 0.2, 0.16, '#e63950', a, 0.05)
          blob(pen, x + Math.cos(a + 1.6) * 0.17, y + Math.sin(a + 1.6) * 0.17, 0.09, 0.09, '#3a2233', 0, 0)
        }
      }
      if (spell.smell) {
        for (let i = 0; i < 6; i++) {
          const a = time * 1.5 + i
          pen.globalAlpha = 0.45 * Math.min(1, spell.smell)
          blob(pen, Math.cos(a) * 0.9, Math.sin(a * 1.3) * 0.7, 0.42, 0.34, '#a6d63c', 0, 0)
        }
        pen.globalAlpha = 1
      }
    })
  }

  private drawBits(which: (bit: Bit) => boolean) {
    const { pen } = this
    for (const bit of this.bits) {
      if (!which(bit)) continue
      pen.globalAlpha = Math.min(1, bit.life * 2)
      pen.fillStyle = bit.colour
      pen.beginPath()
      if (bit.kind === 'heart') {
        const s = bit.size * 2
        pen.arc(bit.x - s / 2, bit.y, s / 1.9, 0, 7)
        pen.arc(bit.x + s / 2, bit.y, s / 1.9, 0, 7)
        pen.moveTo(bit.x - s, bit.y + s * 0.2)
        pen.lineTo(bit.x, bit.y + s * 1.4)
        pen.lineTo(bit.x + s, bit.y + s * 0.2)
      } else pen.arc(bit.x, bit.y, bit.size * (bit.kind === 'puff' ? 1.4 - bit.life * 0.5 : 1), 0, 7)
      pen.fill()
    }
    pen.globalAlpha = 1
  }

  private drawGarden(left: number, top: number) {
    const { pen, view } = this
    if (top > 0.5) return
    const right = left + view.width
    const sky = pen.createLinearGradient(0, -12, 0, 0)
    sky.addColorStop(0, '#5fbdf2')
    sky.addColorStop(1, '#cdf0ff')
    pen.fillStyle = sky
    pen.fillRect(left - 1, top - 1, view.width + 2, -top + 2)
    blob(pen, WIDTH - 3.6, -7.4, 0.95, 0.95, '#ffe066', 0, 0)
    for (let i = 0; i < 5; i++) {
      const x = ((i * 5.3 + this.time * 0.12) % 24) - 4
      const y = -4.6 - ((i * 1.9) % 5)
      for (const [dx, r] of [[-0.7, 0.45], [0, 0.7], [0.75, 0.5]]) blob(pen, x + dx, y + (0.7 - r) * 0.6, r * 1.2, r, '#ffffff', 0, 0) // prettier-ignore
    }
    for (let x = Math.floor(left / 4) * 4 - 4; x < right + 4; x += 4)
      blob(pen, x + 1, 0.4, 3.4, 2.2 + Math.sin(x) * 0.5, '#a3dd7f', 0, 0)
    // A picket fence along the back, the kennel, and everyone who has been rescued.
    for (let x = Math.floor(left / 0.62) * 0.62; x < right + 1; x += 0.62) {
      box(pen, x, -1.15, 0.36, 1.2, 0.14, '#ffffff', 0.05)
    }
    pen.fillStyle = '#e8edf7'
    pen.fillRect(left - 1, -0.8, view.width + 2, 0.16)
    this.at({ x: 4.6, y: 0 }, () => {
      box(pen, -0.95, -1.35, 1.9, 1.4, 0.08, '#e2574c')
      pen.beginPath()
      pen.moveTo(-1.25, -1.25)
      pen.lineTo(0, -2.25)
      pen.lineTo(1.25, -1.25)
      pen.closePath()
      pen.fillStyle = '#6b4a8a'
      pen.fill()
      pen.lineWidth = 0.09
      pen.strokeStyle = '#3a2233'
      pen.stroke()
      pen.beginPath()
      pen.arc(0, -0.55, 0.48, Math.PI, 0)
      pen.lineTo(0.48, 0)
      pen.lineTo(-0.48, 0)
      pen.fillStyle = '#4a2430'
      pen.fill()
    })
    progress.friends.forEach((friend, i) => {
      const x = [10.4, 11.8, 6.5, 13.2, 2.7, 14.6][i % 6]
      this.at(
        { x, y: -0.72 },
        () => (
          pen.scale(0.66, 0.66),
          drawAnimal(pen, friend, this.time + i, this.phase === 'title' && Math.sin(this.time * 0.8 + i * 2) > 0.7)
        ),
      )
    })
  }

  private drawDoor() {
    const { pen, time } = this
    const { door, rescue } = this.ground
    const won = this.phase === 'won' || this.phase === 'over'
    const { w, h } = DOOR
    this.at(door, () => {
      box(pen, -w, -h, w * 2, h * 2, 0.5, '#4a2a3a', 0.12)
      if (won) {
        const t = Math.min(1, (time - this.wonAt) * 1.6)
        this.at(
          { x: 0, y: 0.2 - Math.sin(t * Math.PI) * 1.4 },
          () => (pen.scale(1.25, 1.25), drawAnimal(pen, rescue.looks, time, true)),
        )
        return
      }
      box(pen, -w + 0.14, -h + 0.14, w * 2 - 0.28, h * 2 - 0.14, 0.4, '#a9683a', 0.08)
      for (const x of [-0.75, 0, 0.75]) box(pen, x - 0.02, 0.75, 0.04, h - 0.85, 0, '#7d4a2b', 0)
      // The window, with somebody looking out.
      pen.save()
      pen.beginPath()
      pen.roundRect(-1.12, -1.2, 2.24, 1.86, 0.36)
      pen.fillStyle = '#ffe9a8'
      pen.fill()
      pen.clip()
      const no = this.shakeHead ? Math.sin(time * 28) * 0.16 : Math.sin(time * 1.6) * 0.05
      this.at({ x: no, y: 0.12 }, () => (pen.scale(0.98, 0.98), drawAnimal(pen, rescue.looks, time, false)))
      pen.restore()
      for (const x of [-0.95, 0.95]) box(pen, x - 0.06, -1.2, 0.12, 1.86, 0.05, '#6d6a80', 0.04)
      pen.beginPath()
      pen.roundRect(-1.12, -1.2, 2.24, 1.86, 0.36)
      pen.lineWidth = 0.14
      pen.strokeStyle = '#3a2233'
      pen.stroke()
    })
    rescue.word.split('').forEach((letter, i) => {
      const lift = won ? -Math.abs(Math.sin(time * 6 + i)) * 0.2 : 0
      const spot = this.slotAt(i)
      this.at({ x: spot.x, y: spot.y + lift }, () => {
        if (this.filled[i]) drawLetter(pen, letter, 0.86, 0)
        else {
          box(pen, -0.47, -0.47, 0.94, 0.94, 0.2, '#2f1c2b', 0.07)
          pen.setLineDash([0.16, 0.12])
          pen.lineWidth = 0.06
          pen.strokeStyle = '#ffd23f'
          pen.strokeRect(-0.33, -0.33, 0.66, 0.66)
          pen.setLineDash([])
        }
      })
    })
  }

  /** Things on the glass, not in the ground. */
  private drawOverlays(left: number, top: number) {
    const { pen, view, dog, spell } = this
    const { width, height } = view
    if (spell.fog) {
      const thick = Math.min(1, spell.fog, 7 - spell.fog)
      const hole = pen.createRadialGradient(dog.x, dog.y, 1.4, dog.x, dog.y, 4)
      hole.addColorStop(0, 'rgba(226,232,240,0)')
      hole.addColorStop(1, `rgba(226,232,240,${0.97 * thick})`)
      pen.fillStyle = hole
      pen.fillRect(left - 1, top - 1, width + 2, height + 2)
    }
    if (spell.mud) {
      pen.globalAlpha = Math.min(1, spell.mud / 1.5)
      const slide = (5 - spell.mud) * 0.25
      for (const { x, y, r } of this.splats) {
        const size = r * Math.min(width, height)
        const at = { x: left + x * width, y: top + y * height + slide }
        for (let i = 0; i < 6; i++)
          blob(
            pen,
            at.x + Math.cos(i * 1.1) * size * 0.8,
            at.y + Math.sin(i * 1.1) * size * 0.7,
            size * 0.45,
            size * 0.4,
            '#5a3825',
            0,
            0,
          )
        blob(pen, at.x, at.y, size, size * 0.85, '#6b4530', 0, 0)
      }
      pen.globalAlpha = 1
    }
    if (this.popup) {
      const { time } = this.popup
      const size = Math.min(1, time * 7) * (1 + Math.max(0, 0.25 - time) * 0.8)
      this.at({ x: left + width / 2, y: top + height * 0.27 }, () => {
        pen.globalAlpha = Math.min(1, (1.5 - time) * 4)
        pen.scale(size, size)
        pen.rotate(-0.05)
        const letters = this.popup!.words.length
        text(pen, this.popup!.words, Math.min(2.6, (width * 1.55) / letters), '#ffd23f', 0.36)
        pen.globalAlpha = 1
      })
    }
  }

  /** Whoever is stuck, at the edge of the screen, with an arrow towards them. */
  private drawWayToDoor(left: number, top: number) {
    const { pen, view, time } = this
    const { door, rescue } = this.ground
    const room = 1
    const edges = {
      left: left + room,
      right: left + view.width - room,
      top: top + 2.6,
      bottom: top + view.height - room,
    }
    if (door.y - DOOR.h < top + view.height - 0.4 && door.x > left && door.x < left + view.width && door.y > top) return
    const x = Math.min(edges.right, Math.max(edges.left, door.x))
    const y = Math.min(edges.bottom, Math.max(edges.top, door.y))
    const a = Math.atan2(door.y - y, door.x - x)
    const beat = 1 + Math.sin(time * 4) * 0.04
    this.at({ x, y }, () => {
      pen.scale(beat, beat)
      pen.save()
      pen.rotate(a)
      pen.beginPath()
      pen.moveTo(0.95, 0)
      pen.lineTo(0.5, -0.42)
      pen.lineTo(0.5, 0.42)
      pen.closePath()
      pen.fillStyle = '#fff'
      pen.fill()
      pen.restore()
      blob(pen, 0, 0, 0.68, 0.68, '#fff', 0, 0.07)
      this.at({ x: 0, y: 0.08 }, () => (pen.scale(0.48, 0.48), drawAnimal(pen, rescue.looks, time, false)))
    })
  }
}
