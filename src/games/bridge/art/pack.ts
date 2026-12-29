import * as THREE from 'three'
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { Cast, type Finish } from './cast'
import { Figure } from './figure'
import { Props } from './props'
import { Rig } from './rig'

type Role = 'knight' | 'foe' | 'brute'

interface RoleSpec {
  unit: number
  middle: number
  capacity: number
  finish: Finish
}

const roles: Record<Role, RoleSpec> = {
  knight: { unit: 0.52, middle: 0.95, capacity: 90, finish: { roughness: 0.75, metalness: 0, rim: 0.55 } },
  foe: { unit: 0.52, middle: 0.95, capacity: 60, finish: { roughness: 0.75, metalness: 0, rim: 0.55 } },
  brute: { unit: 0.52, middle: 1, capacity: 4, finish: { roughness: 0.7, metalness: 0, rim: 0.55 } },
}

/** What everyone in the player's army has on, in the art sets that have them. */
export const UNIFORM = ['body', 'cape', 'tabard', 'skirt']

/** Everyone to draw this frame. */
export type LineUp = Record<Role, Figure[]>

/** All the art: characters, their gear and the world. */
export class Pack {
  readonly group = new THREE.Group()
  /** How long after the start of a chop the sword lands, in seconds. */
  readonly strike = 0.5
  readonly foeSkins = ['#ffffff', '#f3ead2', '#e6f0ff']
  readonly bruteSkin = '#ffe9c4'
  readonly helmets: number
  readonly swords: number

  constructor(
    private casts: Record<Role, Cast>,
    readonly props: Props,
  ) {
    const { parts } = casts.knight.rig
    const count = (kind: string) => [...parts.keys()].filter((k) => new RegExp(`^${kind}\\d+$`).test(k)).length
    this.helmets = count('helmet')
    this.swords = count('sword')
    this.group.add(casts.knight.group, casts.foe.group, casts.brute.group)
  }

  figure(role: Role, ...wearing: string[]) {
    const f = new Figure(this.casts[role].rig)
    for (const part of ['body', ...wearing]) f.wearing.add(part)
    return f
  }

  /** How many versions of a part there are, such as skeletons' hats. */
  choices(role: Role, kind: string) {
    return [...this.casts[role].rig.parts.keys()].filter((k) => new RegExp(`^${kind}\\d+$`).test(k)).length
  }

  draw(lineUp: LineUp) {
    for (const role of ['knight', 'foe', 'brute'] as const) this.casts[role].draw(lineUp[role])
  }
}

const fetchModel = async (url: string): Promise<GLTF> => {
  // Some hosts only serve common kinds of file, so a build can wrap models up as text.
  const wrapped = import.meta.env.VITE_MODELS === 'text'
  const response = await fetch(wrapped ? `${url}.json` : url)
  if (!response.ok) throw new Error(`Couldn't load ${url}`)
  const model = wrapped
    ? Uint8Array.from(atob((await response.json()).model), (c) => c.charCodeAt(0)).buffer
    : await response.arrayBuffer()
  return new GLTFLoader().parseAsync(model, '')
}

/**
 * Pictures load as ordinary images, not from inside the models, so they work
 * on hosts with strict security rules.
 */
const fetchPicture = async (url: string) => {
  const texture = await new THREE.TextureLoader().loadAsync(url)
  texture.flipY = false
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 4
  return texture
}

export async function loadPack(progress: (fraction: number) => void = () => {}): Promise<Pack> {
  const base = `${import.meta.env.BASE_URL}art/kaykit/`
  const names = ['knight', 'foe', 'brute', 'world'] as const
  let done = 0
  const files = names.length * 2 + 1
  const track = <T>(p: Promise<T>) =>
    p.then((value) => {
      progress(++done / files)
      return value
    })
  const load = async (name: string) => {
    const [model, map] = await Promise.all([
      track(fetchModel(`${base}${name}.glb`)),
      track(fetchPicture(`${base}${name}.webp`)),
    ])
    return { model, map }
  }
  // KayKit's characters came first, so the extra equipment is in a file of its own.
  const gear = track(fetchModel(`${base}gear.glb`))
  const [knight, foe, brute, world] = await Promise.all(names.map(load))
  const loose = await gear
  const cast = (role: Role, { model, map }: Awaited<ReturnType<typeof load>>) => {
    const { unit, middle, capacity, finish } = roles[role]
    const rig = new Rig(model, unit, middle)
    // Loose gear is named for who wears it, what it is and which bone holds it.
    loose.scene.updateMatrixWorld(true)
    loose.scene.traverse((o) => {
      const [who, part, bone] = o.name.split('__')
      if (o instanceof THREE.Mesh && who === role) rig.attach(part, o.geometry, bone)
    })
    return new Cast(rig, capacity, map, finish)
  }
  const props = new Props(world.model, world.map, { roughness: 0.9, rim: 0.35 })
  loose.scene.traverse((o) => {
    const [who, name] = o.name.split('__')
    if (o instanceof THREE.Mesh && who === 'prop') props.add(name, o.geometry)
  })
  return new Pack(
    { knight: cast('knight', knight), foe: cast('foe', foe), brute: cast('brute', brute) },
    props,
  )
}
