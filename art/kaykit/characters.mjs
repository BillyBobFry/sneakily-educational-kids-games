/**
 * Turns KayKit's characters (CC0, by Kay Lousberg) into the format the game
 * reads: one skinned mesh for each part, only the bones that move something,
 * and vertex colours that say which areas can be recoloured.
 *
 *   node art/kaykit/characters.mjs <folder holding the KayKit repositories> [names]
 *
 * Give names, such as `mage`, to make only those characters.
 */
import { NodeIO } from '@gltf-transform/core'
import { prune, resample } from '@gltf-transform/functions'
import sharp from 'sharp'
import * as THREE from 'three'

const [source, ...only] = process.argv.slice(2)
const out = new URL('../../public/art/characters/', import.meta.url).pathname
const adventurers = `${source}/kaykit-character-pack-adventures-1.0/addons/kaykit_character_pack_adventures/Characters/gltf/`
const skeletons = `${source}/kaykit-character-pack-skeletons-1.0/addons/kaykit_character_pack_skeletons/Characters/gltf/`
const io = new NodeIO()

const CAPE_JOINTS = 3

/** Which cells of the 8 by 4 colour sheet are recolourable: [team, skin, metal, glow]. */
const knightCells = {
  '0,0': [0, 1, 0, 0],
  '0,1': [1, 0, 0, 0],
  '2,2': [1, 0, 0, 0],
  '3,0': [0, 0, 1, 0],
  '4,0': [0, 0, 1, 0],
  '7,0': [0, 0, 1, 0],
  '2,1': [0, 0, 1, 0],
  '3,1': [0, 0, 1, 0],
  '1,1': [0, 0, 1, 0],
}
const mageCells = {
  '0,0': [0, 1, 0, 0],
  '7,2': [0, 1, 0, 0],
  '0,1': [1, 0, 0, 0],
  '1,1': [1, 0, 0, 0],
  '7,1': [1, 0, 0, 0],
  '3,0': [0, 0, 1, 0],
  '4,0': [0, 0, 1, 0],
  '3,1': [0, 0, 1, 0],
  '2,1': [1, 0, 0, 0],
  '1,2': [1, 0, 0, 0],
  '4,3': [1, 0, 0, 0],
  '6,2': [0, 0, 0, 0.7],
}
const skeletonCells = {
  '5,0': [1, 0, 0, 0],
  '2,2': [1, 0, 0, 0],
  '1,1': [0, 1, 0, 0],
  '7,3': [0, 0, 0, 1],
}

async function character({ file, name, cells, parts, clips, cape, bow, repaint = {} }) {
  if (only.length && !only.includes(name)) return
  const doc = await io.read(file)
  const root = doc.getRoot()
  const buffer = root.listBuffers()[0]
  const nodes = new Map(root.listNodes().map((n) => [n.getName(), n]))
  const skin = root.listSkins()[0]

  // Keep only the bones, and leave out the handles that animators use.
  const handles = /IK|control|toes/
  const joints = skin.listJoints().filter((j) => !handles.test(j.getName()))
  const world = joints.map((j) => new THREE.Matrix4().fromArray(j.getWorldMatrix()))

  if (cape) {
    // A chain of extra bones, so that the cape can flutter.
    const mesh = nodes.get(cape)
    let parent = nodes.get('chest')
    const step = 0.3
    for (let i = 0; i < CAPE_JOINTS; i++) {
      const joint = doc.createNode(`cape${i}`).setTranslation(i ? [0, -step, 0] : [0, 0.2, -0.08])
      parent.addChild(joint)
      parent = joint
      joints.push(joint)
      world.push(new THREE.Matrix4().fromArray(joint.getWorldMatrix()))
    }
    mesh.setExtras({ chain: true })
  }

  const material = doc.createMaterial('paint')
  const scene = root.listScenes()[0]
  const skins = doc.createSkin('skin')
  joints.forEach((j) => skins.addJoint(j))
  const inverse = new Float32Array(joints.length * 16)
  world.forEach((m, i) =>
    m
      .clone()
      .invert()
      .toArray(inverse, i * 16),
  )
  skins.setInverseBindMatrices(doc.createAccessor().setType('MAT4').setArray(inverse).setBuffer(buffer))

  const old = skin.listJoints()
  const remap = old.map((j) => {
    let at = j
    while (!joints.includes(at)) at = at.getParentNode()
    return joints.indexOf(at)
  })

  for (const [part, names] of Object.entries(parts)) {
    const position = [],
      normal = [],
      uv = [],
      color = [],
      jointIds = [],
      weights = [],
      index = []
    for (const nodeName of names) {
      const node = nodes.get(nodeName)
      if (!node) throw new Error(`${file} has no ${nodeName}`)
      const matrix = new THREE.Matrix4().fromArray(node.getWorldMatrix())
      if (node.getSkin()) matrix.identity()
      const turn = new THREE.Matrix3().getNormalMatrix(matrix)
      for (const p of node.getMesh().listPrimitives()) {
        const base = position.length / 3
        const get = (key, i) => p.getAttribute(key).getElement(i, [])
        const v = new THREE.Vector3()
        for (let i = 0; i < p.getAttribute('POSITION').getCount(); i++) {
          v.fromArray(get('POSITION', i)).applyMatrix4(matrix)
          position.push(v.x, v.y, v.z)
          const height = v.y
          v.fromArray(get('NORMAL', i)).applyMatrix3(turn).normalize()
          normal.push(v.x, v.y, v.z)
          const [s, t] = get('TEXCOORD_0', i)
          uv.push(s, t)
          color.push(...(cells[`${Math.floor(s * 8)},${Math.floor(t * 4)}`] ?? [0, 0, 0, 0]))
          if (node.getExtras().chain) {
            const first = joints.length - CAPE_JOINTS
            const down = Math.max(0, (new THREE.Vector3().setFromMatrixPosition(world[first]).y - height) / 0.3)
            const a = Math.min(CAPE_JOINTS - 1, Math.floor(down))
            const b = Math.min(CAPE_JOINTS - 1, a + 1)
            const f = a === b ? 0 : down - a
            jointIds.push(first + a, first + b, 0, 0)
            weights.push(1 - f, f, 0, 0)
          } else if (node.getSkin()) {
            const w = get('WEIGHTS_0', i)
            const sum = w.reduce((x, y) => x + y)
            jointIds.push(...get('JOINTS_0', i).map((j) => remap[j]))
            weights.push(...w.map((x) => x / sum))
          } else {
            jointIds.push(joints.indexOf(node.getParentNode()), 0, 0, 0)
            weights.push(1, 0, 0, 0)
          }
        }
        for (const i of p.getIndices().getArray()) index.push(base + i)
      }
    }
    const acc = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer)
    const primitive = doc
      .createPrimitive()
      .setMaterial(material)
      .setIndices(acc('SCALAR', new Uint16Array(index)))
      .setAttribute('POSITION', acc('VEC3', new Float32Array(position)))
      .setAttribute('NORMAL', acc('VEC3', new Float32Array(normal)))
      .setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(uv)))
      .setAttribute('COLOR_0', acc('VEC4', new Uint8Array(color.map((c) => c * 255))).setNormalized(true))
      .setAttribute('JOINTS_0', acc('VEC4', new Uint8Array(jointIds)))
      .setAttribute('WEIGHTS_0', acc('VEC4', new Float32Array(weights)))
    primitive.getAttribute('COLOR_0').setNormalized(true)
    scene.addChild(doc.createNode(part).setMesh(doc.createMesh(part).addPrimitive(primitive)).setSkin(skins))
    console.log(`  ${name}.${part}: ${index.length / 3} triangles`)
  }

  // Remove everything that was merged above.
  for (const node of nodes.values()) {
    if (node.getMesh()) node.dispose()
    else if (handles.test(node.getName())) node.dispose()
  }
  skin.dispose()

  const wanted = new Map(Object.entries(clips).map(([to, from]) => [from, to]))
  for (const a of root.listAnimations()) {
    const to = wanted.get(a.getName())
    a.setName(to ?? '')
    for (const c of a.listChannels()) {
      // Bones here only ever turn, apart from the hips, which also move.
      const node = c.getTargetNode()
      const path = c.getTargetPath()
      const used =
        path === 'rotation' ? joints.includes(node) : path === 'translation' && /root|hips/.test(node?.getName())
      if (to && used) continue
      c.getSampler()?.dispose()
      c.dispose()
    }
    if (!to) a.dispose()
  }
  if (bow) archery(doc, joints, buffer)

  const texture = root.listTextures()[0]
  // Colours the player can change are painted over in pale shades first.
  const patches = Object.entries(repaint).map(([cell, [light, dark]]) => {
    const [column, row] = cell.split(',').map(Number)
    const svg = `<svg width="64" height="128"><linearGradient id="g" x2="0" y2="1"><stop stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient><rect width="64" height="128" fill="url(#g)"/></svg>`
    return { input: Buffer.from(svg), left: column * 64, top: row * 128 }
  })
  const sheet = await sharp(texture.getImage()).removeAlpha().resize(512, 512, { kernel: 'nearest' }).png().toBuffer()
  await sharp(sheet).composite(patches).removeAlpha().webp({ lossless: true }).toFile(`${out}${name}.webp`)
  texture.dispose()
  await doc.transform(resample(), prune({ keepLeaves: true, keepAttributes: true }))
  await io.write(`${out}${name}.glb`, doc)
}

/** The set has crossbows but no bows, so these two poses are made here. */
function archery(doc, joints, buffer) {
  const bones = new Map()
  const make = () => {
    for (const j of joints) {
      const o = new THREE.Object3D()
      o.position.fromArray(j.getTranslation())
      o.quaternion.fromArray(j.getRotation())
      bones.set(j.getName(), o)
    }
    for (const j of joints) {
      const parent = bones.get(j.getParentNode()?.getName())
      parent?.add(bones.get(j.getName()))
    }
  }
  make()
  const rest = new Map([...bones].map(([k, o]) => [k, o.quaternion.clone()]))
  const root = bones.get('root')
  /** Points a bone, which runs along its own y axis, in a direction, with its x axis near `side`. */
  const aim = (name, dir, side) => {
    const o = bones.get(name)
    root.updateMatrixWorld(true)
    const y = new THREE.Vector3(...dir).normalize()
    const x = new THREE.Vector3(...side)
    x.addScaledVector(y, -x.dot(y)).normalize()
    const m = new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y))
    const parent = o.parent.getWorldQuaternion(new THREE.Quaternion())
    o.quaternion.copy(parent.invert().multiply(new THREE.Quaternion().setFromRotationMatrix(m)))
  }
  const pose = (draw, breathe) => {
    for (const [k, q] of rest) bones.get(k).quaternion.copy(q)
    const turn = (name, x, y, z) =>
      bones.get(name).quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ')))
    turn('hips', 0, -0.45, 0)
    turn('spine', -0.05 + breathe, -0.3, 0)
    turn('chest', -0.08, -0.25, 0)
    turn('head', 0.05, 0.95, 0)
    // Left arm holds the bow straight ahead, right hand pulls the string.
    aim('upperarm.l', [0.12, 0.16, 1], [1, 0, 0])
    aim('lowerarm.l', [0.0, 0.16, 1], [1, 0, 0])
    aim('wrist.l', [0, 0.16, 1], [0, 1, 0])
    aim('hand.l', [0, 0.16, 1], [0, 1, 0])
    const d = draw
    aim('upperarm.r', [-0.75, 0.1 + d * 0.1, 0.55 - d * 0.95], [0, 1, 0])
    aim('lowerarm.r', [0.5, 0.12, 0.8 - d * 0.1], [0, 1, 0])
    return joints.map((j) => bones.get(j.getName()).quaternion.toArray())
  }
  const clip = (name, times, poses) => {
    const a = doc.createAnimation(name)
    const input = doc.createAccessor().setType('SCALAR').setArray(new Float32Array(times)).setBuffer(buffer)
    joints.forEach((j, i) => {
      const values = doc
        .createAccessor()
        .setType('VEC4')
        .setArray(new Float32Array(poses.flatMap((p) => p[i])))
        .setBuffer(buffer)
      const sampler = doc.createAnimationSampler().setInput(input).setOutput(values).setInterpolation('LINEAR')
      a.addSampler(sampler).addChannel(
        doc.createAnimationChannel().setTargetNode(j).setTargetPath('rotation').setSampler(sampler),
      )
    })
  }
  clip('aim', [0, 0.4, 0.8], [pose(1, 0), pose(1, 0.03), pose(1, 0)])
  clip('shoot', [0, 0.06, 0.25, 0.7], [pose(1, 0), pose(1.25, -0.06), pose(1.1, -0.03), pose(1, 0)])
}

await character({
  file: `${adventurers}Knight.glb`,
  name: 'knight',
  cells: knightCells,
  cape: 'Knight_Cape',
  bow: true,
  parts: {
    body: ['Knight_Body', 'Knight_Head', 'Knight_ArmLeft', 'Knight_ArmRight', 'Knight_LegLeft', 'Knight_LegRight'],
    cape: ['Knight_Cape'],
    helmet0: ['Knight_Helmet'],
    sword0: ['1H_Sword'],
    shield0: ['Badge_Shield'],
  },
  clips: {
    idle: 'Idle',
    run: 'Running_A',
    chop: '1H_Melee_Attack_Chop',
    slash: '1H_Melee_Attack_Slice_Diagonal',
    spin: '2H_Melee_Attack_Spinning',
    air: 'Jump_Idle',
    land: 'Jump_Land',
    cheer: 'Cheer',
    dazed: 'Sit_Floor_Idle',
    sit: 'Sit_Floor_Down',
    hit: 'Hit_A',
    block: 'Blocking',
  },
})
await character({
  file: `${adventurers}Mage.glb`,
  name: 'mage',
  cells: mageCells,
  cape: 'Mage_Cape',
  repaint: {
    '0,1': ['#ffffff', '#6f6f86'],
    '1,1': ['#ffffff', '#6f6f86'],
    '7,1': ['#a9a9bb', '#4d4d60'],
    // The cape is a darker shade of the robe, so that it stands out from behind.
    '2,1': ['#9a9ab0', '#4a4a60'],
    '1,2': ['#9a9ab0', '#4a4a60'],
    '4,3': ['#f4f4ff', '#8f8fa6'],
    '6,2': ['#f6ff9a', '#25d0a0'],
  },
  parts: {
    body: ['Mage_Body', 'Mage_Head', 'Mage_ArmLeft', 'Mage_ArmRight', 'Mage_LegLeft', 'Mage_LegRight'],
    hat: ['Mage_Hat'],
    cape: ['Mage_Cape'],
    staff: ['2H_Staff'],
  },
  clips: {
    idle: 'Idle',
    walk: 'Walking_A',
    run: 'Running_A',
    think: 'Unarmed_Idle',
    cast: 'Spellcast_Shoot',
    raise: 'Spellcast_Raise',
    cheer: 'Cheer',
    hit: 'Hit_A',
    dazed: 'Sit_Floor_Idle',
    air: 'Jump_Idle',
  },
})
const foeClips = {
  idle: '2H_Melee_Idle',
  bored: 'Unarmed_Idle',
  run: 'Running_B',
  chop: '1H_Melee_Attack_Chop',
  taunt: 'Cheer',
  air: 'Jump_Idle',
  hit: 'Hit_A',
  flinch: 'Hit_B',
}
await character({
  file: `${skeletons}Skeleton_Minion.glb`,
  name: 'foe',
  cells: skeletonCells,
  parts: {
    body: ['ArmLeft', 'ArmRight', 'Body', 'Cloak', 'Eyes', 'Head', 'Jaw', 'LegLeft', 'LegRight'].map(
      (n) => `Skeleton_Minion_${n}`,
    ),
  },
  clips: foeClips,
})
await character({
  file: `${skeletons}Skeleton_Warrior.glb`,
  name: 'brute',
  cells: skeletonCells,
  parts: {
    body: ['ArmLeft', 'ArmRight', 'Body', 'Cloak', 'Eyes', 'Head', 'Jaw', 'LegLeft', 'LegRight'].map(
      (n) => `Skeleton_Warrior_${n}`,
    ),
    helmet0: ['Skeleton_Warrior_Helmet'],
  },
  clips: foeClips,
})
