import type { Art } from './art'

const foeSkins = ['#ffffff', '#f3ead2', '#e6f0ff']
const bruteSkin = '#ffe9c4'

/** No two in a gang look quite the same. */
export function dressFoe(art: Art, i: number) {
  const hats = art.choices('foe', 'helmet')
  const clubs = art.choices('foe', 'club')
  const f = art.figure('foe', `club${(i * 5 + 1) % Math.max(1, clubs)}`)
  const hat = (i * 7 + 2) % (hats + 2)
  if (hat < hats) f.wearing.add(`helmet${hat}`)
  if (i % 3 === 1) f.wearing.add('shield0')
  f.team.set(['#8c4fd0', '#c2447a', '#5a62c9'][i % 3])
  f.skin.set(foeSkins[i % foeSkins.length])
  return f.play('idle')
}

/** A big skeleton, or their king. */
export function dressBrute(art: Art, king = false) {
  const f = art.figure('brute', king ? 'crown' : 'helmet0', king ? 'club1' : 'club0')
  if (king) f.wearing.add('cape')
  f.team.set(king ? '#c81e4a' : '#6b3fb0')
  f.skin.set(bruteSkin)
  return f.play('idle')
}
