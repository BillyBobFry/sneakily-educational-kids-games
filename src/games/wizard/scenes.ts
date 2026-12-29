import type * as THREE from 'three'
import { sfx } from '../../audio'
import type { Actor } from '../../world/actor'
import type { Art } from '../../world/art'
import type { Effects } from '../../world/effects'
import { arc, ease, mix, type Script } from '../../world/script'
import { RIVER, WALL } from './land'

/** Everything a spell can play with. Places are measured from `z`, where the problem is. */
export interface Scene {
  script: Script
  effects: Effects
  art: Art
  /** Whatever is put in here goes away with the problem. */
  group: THREE.Group
  z: number
  wizard: Actor
  /** Not at an obstacle. */
  foe?: Actor
  shake: (seconds: number) => void
}

type Thing = THREE.Object3D
interface Place {
  x: number
  y?: number
  z: number
}

const TAU = Math.PI * 2

// ---- Stage directions ----

/** Brings something in with a pop. */
export async function appear(s: Scene, name: string, at: Place, size = 1, seconds = 0.32): Promise<Thing> {
  const thing = s.art.props.one(name)
  thing.position.set(at.x, at.y ?? 0, s.z + at.z)
  s.group.add(thing)
  await grow(s, thing, size, seconds)
  return thing
}

export function grow(s: Scene, thing: Thing, size: number, seconds = 0.32) {
  sfx.pop()
  return s.script.run(seconds, (t) => thing.scale.setScalar(Math.max(0.01, size * ease.spring(t))))
}

export function vanish(s: Pick<Scene, 'effects'>, thing: Thing) {
  if (!thing.visible) return
  const { x, y, z } = thing.position
  s.effects.poof(x, y + 0.4, z, 0.8)
  thing.visible = false
}

/** Hops along like a toy animal, facing the way it's going. */
export function hop(s: Scene, thing: Thing, to: Place, { hops = 4, height = 0.5, seconds = 1.2, face = true } = {}) {
  const from = thing.position.clone()
  const z = s.z + to.z
  const size = thing.scale.x
  if (face) thing.rotation.y = Math.atan2(to.x - from.x, z - from.z)
  return s.script.run(seconds, (t) => {
    const up = arc((t * hops) % 1)
    thing.position.set(mix(from.x, to.x, t), mix(from.y, to.y ?? 0, t) + up * height, mix(from.z, z, t))
    thing.scale.set(size * (1.06 - up * 0.1), size * (0.88 + up * 0.2), size * (1.06 - up * 0.1))
  })
}

function foeOf(s: Scene) {
  if (!s.foe) throw new Error('There is no skeleton in this scene')
  return s.foe
}

/** The skeleton legs it. */
async function runAway(s: Scene, to: Place, seconds: number, speed = 1.7) {
  const foe = foeOf(s)
  const f = foe.figure
  const from = { x: f.x, y: f.y, z: f.z }
  f.yaw = Math.atan2(to.x - from.x, s.z + to.z - from.z)
  f.play('run', { speed })
  let puff = 0
  await s.script.run(seconds, (t) => {
    f.x = mix(from.x, to.x, t)
    f.y = Math.max(0, from.y - t * 4)
    f.z = mix(from.z, s.z + to.z, t)
    if (t > puff) {
      puff += 0.12
      s.effects.dust(f.x, 0, f.z, 1, 1.2)
    }
  })
  s.effects.dust(f.x, 0.3, f.z, 5, 1.2)
  foe.shown = false
}

/** The skeleton goes flying, right out of the scene. */
async function sendFlying(s: Scene, to: Place, { height = 4, seconds = 1.1 } = {}) {
  const foe = foeOf(s)
  const f = foe.figure
  const from = { x: f.x, y: f.y, z: f.z }
  f.play('air', { speed: 3, fade: 0.05 })
  await s.script.run(seconds, (t) => {
    f.x = mix(from.x, to.x, t)
    f.y = mix(from.y, to.y ?? 0, t) + arc(t) * height
    f.z = mix(from.z, s.z + to.z, t)
    f.tumble = -t * TAU * 2.2
    f.twist = t * 3
  })
  // Off he goes, with a twinkle.
  s.effects.sparkle(f.x, f.y, f.z, 12, 3)
  sfx.star(2)
  foe.shown = false
}

/** Something hard meets a skeleton. */
function bonk(s: Scene, x: number, y: number, z: number, size = 1.6) {
  s.effects.impact(x, y, z, size)
  s.effects.pow(x + 0.5, y + 0.9, z + 0.4, 2)
  s.shake(0.18)
  sfx.clang()
  const f = s.foe?.figure
  if (f) f.flash = 1
}

/** He falls to bits, which skeletons don't seem to mind. */
async function fallApart(s: Scene) {
  const foe = foeOf(s)
  const { x, z } = foe.figure
  s.effects.poof(x, 0.6, z, 1.1, '#fffbe8')
  foe.shown = false
  const skull = s.art.props.one('skull')
  skull.position.set(x, 0.6, z)
  skull.scale.setScalar(0.62)
  s.group.add(skull)
  await hop(s, skull, { x: x + 1.7, z: z - s.z - 0.3 }, { hops: 3, height: 0.5, seconds: 0.8, face: false })
  skull.rotation.set(0, -0.4, 0.35)
}

const startled = (s: Scene) => {
  const f = foeOf(s).figure
  f.play('hit', { fade: 0.05, restart: true })
  return s.script.run(0.45, (t) => (f.y = arc(t) * 0.7))
}

// ---- One scene for each real word ----

const scenes = {
  /** Cats love bones. */
  async cat(s) {
    const cat = await appear(s, 'cat', { x: 0.9, z: 0.7 }, 1.05)
    sfx.meow()
    cat.rotation.y = -2.2
    await startled(s)
    void hop(s, cat, { x: -6.6, z: -7.5 }, { hops: 7, seconds: 1.9 }).then(() => (cat.visible = false))
    await runAway(s, { x: -7.4, z: -9 }, 1.6)
  },

  /** Down over his eyes, so he can't see the tree. */
  async hat(s) {
    const foe = foeOf(s)
    const f = foe.figure
    const hat = s.art.props.one('hat')
    hat.position.set(0, 3.4, s.z)
    s.group.add(hat)
    await grow(s, hat, 0.86)
    await s.script.run(0.25, (t) => (hat.position.y = mix(3.4, 0.9, ease.in(t))))
    sfx.boing()
    s.effects.dust(0, 1.2, s.z, 5, 1)
    foe.hold('head', hat, -0.02)
    f.play('hit', { restart: true })
    await s.script.run(0.5, (t) => (f.stretch = 1 - arc(t) * 0.3))
    const tree = s.art.props.one('tree1')
    tree.position.set(2.75, 0, s.z - 1.5)
    tree.scale.setScalar(0.8)
    s.group.add(tree)
    f.play('run', { speed: 0.8 })
    await s.script.run(1.25, (t) => {
      f.x = t * 2.05
      f.z = s.z - t * 1 + Math.sin(t * 9) * 0.35
      f.yaw = Math.PI / 2 + Math.sin(t * 9) * 0.5
      f.roll = Math.sin(t * 14) * 0.12
    })
    bonk(s, f.x + 0.2, 1, f.z + 0.2)
    void s.script.run(0.7, (t) => (tree.rotation.z = -Math.sin(t * 12) * 0.12 * (1 - t)))
    f.roll = 0
    f.play('flinch', { loop: false })
    await s.script.run(0.45, (t) => {
      f.pitch = -ease.in(t) * 1.5
      f.x = 2.05 - t * 0.4
    })
    s.effects.dust(f.x, 0, f.z, 6, 1.4)
  },

  /** Up his leg, round his ribs and on to his head. */
  async rat(s) {
    const foe = foeOf(s)
    const f = foe.figure
    const rat = await appear(s, 'rat', { x: 0, z: 1 }, 0.95)
    sfx.squeak()
    f.play('hit', { speed: 1.5 })
    await s.script.run(1.5, (t) => {
      const a = t * TAU * 2.5
      rat.position.set(f.x + Math.sin(a) * 0.52, t * 1.15, f.z + Math.cos(a) * 0.52)
      rat.rotation.set(-0.5, a + Math.PI / 2, 0)
      f.yaw = Math.sin(t * 22) * 0.45
      f.y = Math.abs(Math.sin(t * 20)) * 0.16
    })
    sfx.squeak()
    rat.rotation.set(0, 0, 0)
    foe.hold('head', rat, 0.48)
    await runAway(s, { x: 7.4, z: -8 }, 1.6, 2.2)
  },

  /** A stiff breeze. */
  async fan(s) {
    const f = foeOf(s).figure
    const fan = s.art.props.one('fan')
    const blades = s.art.props.one('fan-blades')
    blades.position.y = 1.05
    fan.add(blades)
    fan.position.set(1.35, 0, s.z + 1.5)
    // Pointing at him, not at us.
    fan.rotation.y = Math.PI + 0.6
    s.group.add(fan)
    await grow(s, fan, 1.05)
    sfx.whoosh()
    f.play('run', { speed: 2 })
    f.yaw = 0
    let gust = 0
    const blow = (t: number) => {
      blades.rotation.z = -t * 40
      if (t < gust) return
      gust += 0.04
      const y = 0.5 + Math.random() * 1.1
      s.effects.drift({ x: 1.1 - Math.random() * 0.5, y, z: s.z + 1.1 }, { x: -4, y: 0.3, z: -8 }, '#ffffff', {
        size: 0.2,
        alpha: 0.75,
      })
    }
    void s.script.run(2.6, blow)
    // He runs as fast as he can, and still goes backwards.
    await s.script.run(1.1, (t) => {
      f.pitch = 0.5 * ease.out(t)
      f.z = s.z - ease.in(t) * 2
      f.x = ease.in(t) * -0.8
    })
    f.pitch = 0
    sfx.whoosh()
    await sendFlying(s, { x: -5, y: 9, z: -26 }, { height: 2, seconds: 1.25 })
  },

  /** Beep beep! */
  async van(s) {
    const foe = foeOf(s)
    const f = foe.figure
    const van = s.art.props.one('van')
    van.position.set(0, 0, s.z)
    van.rotation.y = 0.5
    s.group.add(van)
    sfx.pop()
    f.play('hit', { restart: true })
    // It pops up right underneath him.
    await s.script.run(0.4, (t) => {
      van.scale.setScalar(Math.max(0.01, 1.15 * ease.spring(t)))
      f.y = 1.62 * ease.spring(t)
    })
    sfx.honk()
    await s.script.run(0.55, (t) => {
      van.position.y = arc((t * 2) % 1) * 0.12
      f.y = 1.62 + van.position.y
    })
    f.play('hit', { speed: 1.6 })
    let puff = 0
    await s.script.run(1.6, (t) => {
      // Round to the left and away.
      const a = 0.5 - ease.out(Math.min(1, t * 1.6)) * 2.3
      const go = ease.in(t)
      van.rotation.y = a
      van.position.set(-go * 13, Math.abs(Math.sin(t * 20)) * 0.06, s.z + Math.sin(t * Math.PI) * 1.4 - go * 5)
      van.rotation.z = Math.sin(t * 18) * 0.04
      f.x = van.position.x
      f.y = 1.62 + van.position.y
      f.z = van.position.z
      f.yaw = a
      f.pitch = -0.35 * t
      if (t > puff) {
        puff += 0.05
        s.effects.dust(van.position.x + 1, 0, van.position.z, 1, 1.6)
      }
    })
    foe.shown = false
    van.visible = false
  },

  /** Pulled from under his feet. */
  async rug(s) {
    const f = foeOf(s).figure
    const rug = s.art.props.one('rug')
    rug.position.set(0, 0, s.z)
    s.group.add(rug)
    void grow(s, rug, 1.15)
    const high = f.y
    await s.script.run(0.3, (t) => (f.y = mix(high, 0.09, ease.in(t))))
    s.effects.dust(0, 0.1, s.z, 5, 1)
    f.play('taunt', { restart: true })
    await s.script.wait(0.6)
    sfx.whoosh()
    void s.script.run(0.4, (t) => {
      rug.position.z = s.z + ease.out(t) * 2.5
      rug.position.y = arc(t) * 0.5
      rug.rotation.x = arc(t) * 0.4
    })
    f.play('air', { speed: 3, fade: 0.05 })
    await s.script.run(0.7, (t) => {
      f.y = arc(t) * 1.7 + 0.1 * (1 - t)
      f.tumble = -ease.out(t) * TAU * 1.25
    })
    bonk(s, 0, 0.5, s.z + 0.4)
    await fallApart(s)
  },

  /** Very wet. */
  async jug(s) {
    const foe = foeOf(s)
    const f = foe.figure
    const high = f.y
    void s.script.run(0.25, (t) => (f.y = mix(high, 0, ease.in(t))))
    const jug = await appear(s, 'jug', { x: 0.95, y: 2, z: 0 }, 1.35)
    f.play('idle')
    await s.script.run(0.35, (t) => (jug.rotation.z = ease.both(t) * 1.75))
    sfx.splash()
    f.play('hit', { speed: 1.4 })
    let drop = 0
    await s.script.run(1.3, (t) => {
      f.stretch = 1 - Math.sin(t * 25) * 0.05
      if (t < drop) return
      drop += 0.016
      const x = (Math.random() - 0.5) * 0.7
      const tint = drop % 0.05 > 0.03 ? '#ffffff' : '#5cc3ff'
      s.effects.drift({ x, y: 2.5, z: s.z }, { x: x * 1.5, y: -1, z: 0.5 }, tint, { size: 0.36, life: 0.55, fall: 13 })
      const side = Math.random() < 0.5 ? -1 : 1
      s.effects.drift({ x: x * 2, y: 0.15, z: s.z + 0.2 }, { x: side * 3, y: 1.6, z: Math.random() * 3 }, '#8fdcff', {
        size: 0.26,
        fall: 6,
      })
    })
    f.stretch = 1
    vanish(s, jug)
    sfx.splash()
    // Washed away, feet first.
    f.play('air', { speed: 2 })
    f.yaw = Math.PI / 2
    let wave = 0
    await s.script.run(1.1, (t) => {
      const go = ease.in(t)
      f.x = -go * 9
      f.z = s.z - go * 3
      f.pitch = -1.25
      f.y = 0.3 + Math.sin(t * 12) * 0.08
      if (t < wave) return
      wave += 0.04
      s.effects.drift({ x: f.x + 0.4, y: 0.15, z: f.z + 0.3 }, { x: 2, y: 1.6, z: 1 }, '#8fdcff', {
        size: 0.4,
        fall: 5,
      })
    })
    foe.shown = false
  },

  /** Trapped, like a spider. */
  async mug(s) {
    const foe = foeOf(s)
    const f = foe.figure
    const high = f.y
    void s.script.run(0.25, (t) => (f.y = mix(high, 0, ease.in(t))))
    const mug = await appear(s, 'mug', { x: 0, y: 4.1, z: 0 }, 1.05)
    f.play('bored')
    await s.script.run(0.35, (t) => (mug.rotation.z = Math.PI * ease.both(t)))
    await s.script.run(0.28, (t) => (mug.position.y = mix(4.1, 1.4, ease.in(t))))
    foe.shown = false
    sfx.clang()
    s.effects.dust(0, 0, s.z, 12, 1.6)
    s.effects.pow(0.6, 2, s.z + 0.8, 2)
    s.shake(0.25)
    // He tries to get out, and takes it with him.
    await s.script.run(0.8, (t) => {
      mug.rotation.z = Math.PI + Math.sin(t * 34) * 0.09
      mug.position.x = Math.sin(t * 34) * 0.05
    })
    mug.rotation.z = Math.PI
    void hop(s, mug, { x: 8.4, y: 1.4, z: -4 }, { hops: 6, height: 0.55, seconds: 2, face: false }).then(
      () => (mug.visible = false),
    )
    await s.script.wait(0.9)
  },

  /** He's had a long day. */
  async nap(s) {
    const f = foeOf(s).figure
    f.play('bored', { fade: 0.3 })
    const spot = { x: 0.75, z: -0.5 }
    void appear(s, 'nap', { x: spot.x + 1.15, z: spot.z }, 1.15)
    f.yaw = Math.PI / 2
    f.play('run', { speed: 0.5 })
    await s.script.run(0.7, (t) => {
      f.x = t * spot.x
      f.z = s.z + t * spot.z
    })
    f.play('idle', { fade: 0.4, speed: 0.4 })
    // Turns round, and down he goes.
    f.yaw = -Math.PI / 2
    await s.script.run(0.55, (t) => {
      f.pitch = -ease.in(t) * 1.5
      f.y = ease.in(t) * 0.16
    })
    s.effects.dust(f.x + 0.8, 0.1, f.z, 5, 1)
    sfx.snore()
    const zeds = [0, 1, 2].map((i) => {
      const zed = s.art.props.one('zed')
      zed.scale.setScalar(0.01)
      s.group.add(zed)
      return { zed, i }
    })
    const snooze = (t: number) => {
      for (const { zed, i } of zeds) {
        const at = (t * 6 + i / 3) % 1
        zed.position.set(spot.x + 0.8 + Math.sin(at * 6 + i) * 0.15 + at * 0.5, 0.6 + at * 1.5, s.z + spot.z + 0.2)
        zed.rotation.z = Math.sin(at * 7) * 0.3
        zed.scale.setScalar(Math.max(0.01, 1.3 * arc(at) + 0.1))
        zed.visible = true
      }
      f.stretch = 1 + Math.sin(t * 75) * 0.03
    }
    void s.script.run(18, snooze)
    await s.script.wait(1.2)
  },

  /** Straight out of the sky. */
  async zap(s) {
    const f = foeOf(s).figure
    const bolt = s.art.props.one('zap')
    s.group.add(bolt)
    sfx.zap()
    s.shake(0.35)
    f.flash = 1
    f.play('hit', { fade: 0.02, speed: 2 })
    s.effects.impact(0, 0.7, s.z + 0.3, 2.4)
    s.effects.pow(-1, 2.1, s.z + 0.5, 2.1)
    await s.script.run(0.55, (t) => {
      bolt.position.set(Math.sin(t * 40) * 0.05, 0.9, s.z - 0.05)
      bolt.scale.set(1.25 * (1 - t ** 4), 1.2, 1.25)
      f.x = Math.sin(t * 60) * 0.07
    })
    bolt.visible = false
    for (let i = 0; i < 9; i++)
      s.effects.drift(
        { x: (Math.random() - 0.5) * 0.6, y: 0.5 + Math.random() * 0.8, z: s.z + 0.2 },
        { x: 0, y: 1.6, z: 0 },
        i % 2 ? '#6d6488' : '#a79fc4',
        { size: 0.45, life: 0.9 },
      )
    // A moment to think about it.
    f.play('idle')
    await s.script.wait(0.4)
    bonk(s, 0, 0.8, s.z + 0.3, 1.2)
    await sendFlying(s, { x: -5, y: 8, z: -24 })
  },

  /** He's sure it's this way. */
  async map(s) {
    const foe = foeOf(s)
    const f = foe.figure
    const map = await appear(s, 'map', { x: 0, y: 0.95, z: 0.55 }, 0.95)
    f.play('bored')
    await s.script.wait(0.6)
    f.play('run', { speed: 0.75 })
    void s.script
      .run(3.2, (t) => {
        // Never once looking where he's going.
        const a = 0.3 + ease.out(Math.min(1, t * 2.5)) * 1.5
        f.yaw = a
        f.x = t * 8.4
        f.z = s.z + Math.sin(t * 5) * 0.8 - t * 2.5
        f.y = Math.abs(Math.sin(t * 24)) * 0.06
        map.position.set(f.x + Math.sin(a) * 0.52, f.y + 0.95, f.z + Math.cos(a) * 0.52)
        map.rotation.y = a + Math.PI
      })
      .then(() => {
        foe.shown = false
        map.visible = false
      })
    await s.script.wait(1.5)
  },

  // ---- Past the river ----

  async log(s) {
    const middle = (RIVER.near + RIVER.far) / 2
    const w = s.wizard.figure
    const log = await appear(s, 'log', { x: 0, y: 3.2, z: middle }, 1)
    await s.script.run(0.3, (t) => (log.position.y = mix(3.2, -0.42, ease.in(t))))
    sfx.crash(false)
    s.shake(0.25)
    s.effects.dust(0, 0.1, s.z + RIVER.near + 0.3, 7, 1.4)
    s.effects.dust(0, 0.1, s.z + RIVER.far - 0.3, 7, 1.4)
    await s.script.wait(0.3)
    await walk(s, RIVER.near + 0.7)
    await jump(s, { x: 0, y: 0.42, z: RIVER.near }, 0.5, 0.35)
    // One foot in front of the other.
    w.play('walk', { speed: 1.5 })
    await s.script.run(1, (t) => {
      w.z = s.z + mix(RIVER.near, RIVER.far, t)
      w.roll = Math.sin(t * 13) * 0.16 * arc(t)
    })
    w.roll = 0
    await jump(s, { x: 0, y: 0, z: RIVER.far - 1 }, 0.4, 0.35)
  },

  async hog(s) {
    const hog = await appear(s, 'hog', { x: 0, z: 0.3 }, 1.1)
    sfx.oink()
    await hop(s, hog, { x: 1.7, z: 0.9 }, { hops: 3, height: 0.25, seconds: 0.6 })
    await hop(s, hog, { x: 0.3, z: RIVER.near + 0.5 }, { hops: 3, height: 0.25, seconds: 0.6 })
    sfx.oink()
    // The biggest puddle in the world.
    const from = hog.position.clone()
    const middle = s.z + (RIVER.near + RIVER.far) / 2
    await s.script.run(0.8, (t) => {
      hog.position.set(mix(from.x, 0, t), arc(t) * 1.7 - ease.in(t) * 1.5, mix(from.z, middle, t))
      hog.rotation.x = -t * TAU
    })
    hog.visible = false
    s.effects.splash(0, middle, RIVER.level)
    s.effects.splash(0.5, middle, RIVER.level)
    sfx.splash()
    await s.script.wait(0.5)
  },

  async fog(s) {
    sfx.whoosh()
    let next = 0
    await s.script.run(1.7, (t) => {
      if (t < next || t > 0.6) return
      next += 0.02
      s.effects.drift(
        { x: -3.4 + Math.random() * 5, y: 0.2 + Math.random() * 1.9, z: s.z - 0.5 + Math.random() * 2.5 },
        { x: 1.5, y: 0.1, z: 0 },
        Math.random() < 0.5 ? '#f4ecff' : '#d9cdf2',
        { size: 1.1, life: 1.2, alpha: 0.92 },
      )
    })
  },

  // ---- Over the wall ----

  async box(s) {
    const box = await appear(s, 'box', { x: 0, y: 3, z: WALL + 1.25 }, 1)
    await s.script.run(0.3, (t) => (box.position.y = mix(3, 0, ease.in(t))))
    sfx.crash(false)
    s.shake(0.2)
    s.effects.dust(0, 0, s.z + WALL + 1.7, 8, 1.4)
    await s.script.wait(0.3)
    await walk(s, WALL + 2.7)
    await jump(s, { x: 0, y: 1, z: WALL + 1.25 }, 0.9, 0.45)
    sfx.boing()
    await s.script.run(0.16, (t) => (box.scale.y = 1 - arc(t) * 0.25))
    await jump(s, { x: 0, y: 0, z: WALL - 1.5 }, 2.3, 0.7)
  },
} satisfies Record<string, (s: Scene) => Promise<void>>

/** A scene is named after what it shows. Each language says which of its words plays it. */
export type SceneName = keyof typeof scenes

export const playScene = (name: SceneName, s: Scene) => scenes[name](s)

// ---- The wizard getting about ----

const STRIDE = 5.2

/** Walks along the path to a place, measured from the scene. */
export async function walk(s: Pick<Scene, 'script' | 'wizard' | 'z'>, z: number, x = 0) {
  const w = s.wizard.figure
  const from = { x: w.x, z: w.z }
  const to = s.z + z
  w.yaw = Math.PI
  w.play('run', { speed: 1.05 })
  await s.script.run(Math.abs(to - from.z) / STRIDE, (t) => {
    w.z = mix(from.z, to, t)
    w.x = mix(from.x, x, ease.both(t))
  })
}

async function jump(s: Scene, to: Place, height: number, seconds: number) {
  const w = s.wizard.figure
  const from = { y: w.y, z: w.z }
  w.play('air', { fade: 0.08 })
  await s.script.run(seconds, (t) => {
    w.z = mix(from.z, s.z + to.z, t)
    w.y = mix(from.y, to.y ?? 0, t) + arc(t) * height
  })
  s.effects.dust(w.x, w.y, w.z, 3, 0.8)
}

const SHAPES = 3
/** Each new lap of the shapes gets colours of its own. Consecutive ones are as different as can be. */
const HUES = [0, 0.5, 0.25, 0.75, 0.12, 0.62]

/** Loads the monster for one made-up word, which always looks the same, and like no other. */
export function prepareMonster(art: Art, which: number) {
  const name = `made-up-${which}`
  if (!art.props.has(name)) {
    const lap = Math.floor(which / SHAPES)
    art.props.repaint(name, `monster${which % SHAPES}`, HUES[lap % HUES.length])
  }
  return name
}

/** A made-up word makes a made-up creature. It stays long enough to hear that it isn't a real word. */
export async function greet(s: Scene, which: number, speak: () => void) {
  const monster = await appear(s, prepareMonster(s.art, which), { x: 0.95, z: 0.9 }, 1.25)
  speak()
  const size = monster.scale.x
  await s.script.run(2.4, (t) => {
    const up = Math.abs(Math.sin(t * 17))
    monster.position.y = up * 0.3
    monster.scale.set(size * (1.05 - up * 0.08), size * (0.9 + up * 0.15), size * (1.05 - up * 0.08))
    monster.rotation.y = Math.sin(t * 16) * 0.35
  })
  sfx.boing()
  void hop(s, monster, { x: 8.2, z: -1.5 }, { hops: 6, height: 0.8, seconds: 1.7 }).then(
    () => (monster.visible = false),
  )
  await s.script.wait(0.5)
}
