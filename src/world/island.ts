import * as THREE from 'three'
import type { Random } from '../random'
import type { Art } from './art'
import type { Outdoors, Sky } from './outdoors'
import type { Spot } from './props'

/** Grass, with a sandy ring in the middle that lots of fighting has worn away. */
function groundTexture(random: Random, radius: number) {
  const size = 1024
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const g = canvas.getContext('2d')!
  const unit = size / 2 / (radius + 1.3)
  const blob = (x: number, y: number, r: number, fill: string, alpha: number) => {
    g.globalAlpha = alpha
    g.fillStyle = fill
    g.beginPath()
    for (let i = 0; i < 90; i++) {
      const a = (i / 90) * Math.PI * 2
      const far = r * (1 + 0.07 * Math.sin(a * 5 + x) + 0.04 * Math.sin(a * 9 + y))
      g.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far)
    }
    g.fill()
  }
  g.fillStyle = '#6cc04a'
  g.fillRect(0, 0, size, size)
  for (let i = 0; i < 70; i++)
    blob(random() * size, random() * size, 20 + random() * 60, i % 2 ? '#7fd159' : '#5bb03f', 0.5)
  blob(size / 2, size / 2, unit * radius * 0.8, '#c9b06a', 0.55)
  blob(size / 2, size / 2, unit * radius * 0.77, '#ead9a0', 1)
  for (let i = 0; i < 90; i++) {
    const a = random() * Math.PI * 2
    const far = Math.sqrt(random()) * unit * radius * 0.72
    blob(
      size / 2 + Math.cos(a) * far,
      size / 2 + Math.sin(a) * far,
      5 + random() * 26,
      i % 2 ? '#f5e8b9' : '#d9c484',
      0.6,
    )
  }
  for (let i = 0; i < 170; i++) {
    const a = random() * Math.PI * 2
    const far = unit * radius * (0.84 + random() * 0.22)
    blob(
      size / 2 + Math.cos(a) * far,
      size / 2 + Math.sin(a) * far,
      4 + random() * 4,
      ['#ffffff', '#ffd23f', '#ff8fb0'][i % 3],
      1,
    )
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

interface Look {
  radius: number
  sky?: Sky
}

/** A round island in a sunny sea, with trees behind so that nothing hides the fighting. */
export function buildIsland(outdoors: Outdoors, art: Art, random: Random, { radius, sky = 'day' }: Look) {
  const { props } = art
  const edge = radius + 1.3
  outdoors.setSky(sky)
  const top = new THREE.Mesh(
    new THREE.CircleGeometry(edge, 64).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: groundTexture(random, radius), roughness: 0.95 }),
  )
  top.receiveShadow = true
  const cliff = new THREE.Mesh(
    new THREE.CylinderGeometry(edge, edge + 0.9, 4, 64, 1, true).translate(0, -2.001, 0),
    new THREE.MeshStandardMaterial({ color: '#a8744a', roughness: 0.95 }),
  )
  outdoors.group.add(top, cliff)

  const spots: Record<string, Spot[]> = { tree0: [], tree1: [], boulders: [], fence: [] }
  // From one side round the back to the other. The front stays open, because that's where we look from.
  for (let i = 0; i <= 30; i++) {
    const a = Math.PI * (0.94 + (i / 30) * 1.12)
    const far = radius + 0.45 + random() * 0.4
    const spot = { x: Math.cos(a) * far, z: Math.sin(a) * far, turn: random() * 6.3 }
    // Leaves a gap for the boss.
    if (Math.abs(spot.x) < 2.6 && spot.z < 0) continue
    const kind = random()
    if (kind < 0.7) spots[kind < 0.35 ? 'tree0' : 'tree1'].push({ ...spot, scale: 0.7 + random() * 0.35 })
    else spots.boulders.push({ ...spot, scale: 0.7 + random() * 0.4 })
  }
  for (const [name, list] of Object.entries(spots)) if (list.length) outdoors.group.add(props.many(name, list))
  outdoors.setClouds(-70, random)
  outdoors.setFoam([{ x: 0, z: 0, scale: (edge + 0.7) / 0.62 }])
}
