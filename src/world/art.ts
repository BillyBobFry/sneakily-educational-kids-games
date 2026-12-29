import * as THREE from 'three'
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { Cast, type Finish } from './cast'
import { Figure } from './figure'
import { Props } from './props'
import { Rig } from './rig'

/**
 * All the art any game can use. A game names what it needs, and only that is
 * downloaded. To add something, put its files in `public/art/` and list it here.
 */

interface CharacterSpec {
  /** Turns the model's own units into the game's. */
  unit: number
  /** The height of the middle, which somersaults turn about. */
  middle: number
  /** The most that can be drawn at once. */
  capacity: number
  finish: Finish
  /** Whether there is extra equipment in `<name>-gear.glb`. */
  gear: boolean
}

const person = { unit: 0.52, middle: 0.95, finish: { roughness: 0.75, metalness: 0, rim: 0.55 } }

/** People and monsters who move, in `public/art/characters/`. */
const characters = {
  knight: { ...person, capacity: 90, gear: true },
  mage: { ...person, capacity: 4, gear: false },
  foe: { ...person, capacity: 60, gear: true },
  brute: { ...person, middle: 1, capacity: 4, gear: true, finish: { roughness: 0.7, metalness: 0, rim: 0.55 } },
} satisfies Record<string, CharacterSpec>

interface SetSpec {
  /** The colour sheet it's painted from. Without one, colours are in the model. */
  sheet?: string
  roughness: number
  rim: number
}

const kaykit = { sheet: 'kaykit', roughness: 0.9, rim: 0.35 }

/** Sets of things that stand still, in `public/art/scenery/`. */
const scenery = {
  bridge: kaykit,
  forest: kaykit,
  tools: kaykit,
} satisfies Record<string, SetSpec>

/** Single objects, in `public/art/things/`. Their colours are in the model. */
const thing: SetSpec = { roughness: 0.7, rim: 0.45 }

export type CharacterName = keyof typeof characters
export type SceneryName = keyof typeof scenery

/** Everyone to draw this frame. */
export type LineUp = Record<CharacterName, Figure[]>

const names = Object.keys(characters) as CharacterName[]

export const emptyLineUp = () => Object.fromEntries(names.map((name) => [name, [] as Figure[]])) as LineUp

export interface Wanted {
  characters: CharacterName[]
  scenery: SceneryName[]
  /** Objects by file name, such as `cat`. */
  things?: string[]
}

/** The art that one game asked for. */
export class Art {
  readonly group = new THREE.Group()
  readonly props = new Props()

  constructor(private casts: Map<CharacterName, Cast>) {
    for (const cast of casts.values()) this.group.add(cast.group)
  }

  private cast(name: CharacterName) {
    const cast = this.casts.get(name)
    if (!cast) throw new Error(`This game didn't load the ${name}`)
    return cast
  }

  figure(name: CharacterName, ...wearing: string[]) {
    const f = new Figure(this.cast(name).rig)
    for (const part of ['body', ...wearing]) f.wearing.add(part)
    return f
  }

  /** How many versions of a part there are, such as helmets. */
  choices(name: CharacterName, kind: string) {
    const numbered = new RegExp(`^${kind}\\d+$`)
    return [...this.cast(name).rig.parts.keys()].filter((part) => numbered.test(part)).length
  }

  draw(lineUp: LineUp) {
    for (const [name, cast] of this.casts) cast.draw(lineUp[name])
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

export async function loadArt(wanted: Wanted, progress: (fraction: number) => void = () => {}): Promise<Art> {
  const base = `${import.meta.env.BASE_URL}art/`
  let done = 0
  let files = 0
  const track = async <T>(loading: Promise<T>) => {
    files++
    const value = await loading
    progress(++done / files)
    return value
  }
  const sheets = new Map<string, Promise<THREE.Texture>>()
  const sheet = (name: string) => {
    const found = sheets.get(name) ?? track(fetchPicture(`${base}scenery/${name}.webp`))
    sheets.set(name, found)
    return found
  }

  const loadCast = async (name: CharacterName): Promise<[CharacterName, Cast]> => {
    const spec: CharacterSpec = characters[name]
    const file = `${base}characters/${name}`
    const [model, map, gear] = await Promise.all([
      track(fetchModel(`${file}.glb`)),
      track(fetchPicture(`${file}.webp`)),
      spec.gear ? track(fetchModel(`${file}-gear.glb`)) : null,
    ])
    const rig = new Rig(model, spec.unit, spec.middle)
    // Extra equipment is named for what it is and which bone holds it.
    gear?.scene.updateMatrixWorld(true)
    gear?.scene.traverse((o) => {
      const [part, bone] = o.name.split('__')
      if (o instanceof THREE.Mesh) rig.attach(part, o.geometry, bone)
    })
    return [name, new Cast(rig, spec.capacity, map, spec.finish)]
  }
  const loadScenery = async (name: SceneryName) => {
    const spec: SetSpec = scenery[name]
    const [model, map] = await Promise.all([
      track(fetchModel(`${base}scenery/${name}.glb`)),
      spec.sheet ? sheet(spec.sheet) : undefined,
    ])
    return { model, map, spec }
  }

  const [casts, sets, things] = await Promise.all([
    Promise.all(wanted.characters.map(loadCast)),
    Promise.all(wanted.scenery.map(loadScenery)),
    Promise.all((wanted.things ?? []).map((name) => track(fetchModel(`${base}things/${name}.glb`)))),
  ])
  const art = new Art(new Map(casts))
  for (const { model, map, spec } of sets) art.props.add(model, spec, map)
  for (const model of things) art.props.add(model, thing)
  return art
}
