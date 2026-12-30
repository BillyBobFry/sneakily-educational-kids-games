import { existsSync, readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it } from 'vitest'
import { BOWS, ownedBows, PRIZES } from './prizes'
import { progress, resetProgress, save, won } from './progress'

/** The names of everything in a model. */
const parts = (file: string) => {
  const path = `public/art/${file}.glb`
  expect(existsSync(path)).toBe(true)
  const model = readFileSync(path)
  const { nodes } = JSON.parse(model.toString('utf8', 20, 20 + model.readUInt32LE(12))) as { nodes: { name: string }[] }
  return nodes.map(({ name }) => name.split('__')[0])
}

describe('BOWS', () => {
  it('are all different, and come one at a time', () => {
    expect(new Set(BOWS.map(({ part }) => part)).size).toBe(BOWS.length)
    const wins = BOWS.map((bow) => bow.wins)
    expect(wins).toEqual([...new Set(wins)].toSorted((a, b) => a - b))
  })

  it('each have a model, and an arrow to go with it', () => {
    const [bows, arrows] = [parts('characters/knight-gear'), parts('scenery/tools')]
    for (const part of [0, ...BOWS.map((bow) => bow.part)]) {
      expect(bows).toContain(`bow${part}`)
      expect(arrows).toContain(`arrow${part}`)
    }
  })

  it('start with only the plain one', () => {
    expect(ownedBows(0)).toEqual([0])
    expect(ownedBows(2)).toEqual([0, 1, 2])
  })
})

describe('winning', () => {
  beforeEach(() => resetProgress())

  it('gives a hat and a bow for the first win, and puts them on', () => {
    const { prize, bow } = won()
    expect([prize, bow]).toEqual([PRIZES[0], BOWS[0]])
    expect(progress).toMatchObject({ helmet: PRIZES[0].part, bow: BOWS[0].part })
  })

  it('leaves the bow they chose alone when there isn’t a new one', () => {
    save({ wins: 3, bow: 1 })
    expect(won().bow).toBe(undefined)
    expect(progress.bow).toBe(1)
  })

  it('gives every bow in the end, however few levels there are', () => {
    const given = Array.from({ length: 12 }, () => won().bow).filter((bow) => bow)
    expect(given).toEqual(BOWS)
  })

  it('takes them away only when the progress is deleted', () => {
    won()
    resetProgress()
    expect(progress.bow).toBe(0)
    expect(ownedBows(progress.wins)).toEqual([0])
  })
})
