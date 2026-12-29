import { describe, expect, it } from 'vitest'
import { enGB } from '../../locale/en-GB'
import { seeded } from '../../random'
import { CRATE, GAP, makeGround, slotFor, starsFor, WIDTH, type Ground } from './ground'

const words = enGB.dig
const grounds: Ground[] = Array.from({ length: 600 }, (_, i) => makeGround(i % 8, words, seeded(i)))

describe('makeGround', () => {
  it('buries every letter of the word, and three that are not in it', () => {
    for (const { rescue, letters } of grounds) {
      const buried = letters.map(({ letter }) => letter)
      const wanted = rescue.word.split('')
      for (const letter of wanted) expect(buried).toContain(letter)
      expect(buried.filter((letter) => !wanted.includes(letter))).toHaveLength(3)
    }
  })

  it('puts a helpful crate beside a troublesome one, on either side', () => {
    let left = 0
    for (const { crates } of grounds) {
      expect(crates.length).toBeGreaterThanOrEqual(8)
      for (let i = 0; i < crates.length; i += 2) {
        const [a, b] = [crates[i], crates[i + 1]]
        expect([a.pair, a.helps, b.helps]).toEqual([b.pair, true, false])
        if (a.x < b.x) left++
      }
    }
    const pairs = grounds.reduce((sum, { crates }) => sum + crates.length / 2, 0)
    expect(left / pairs).toBeGreaterThan(0.4)
    expect(left / pairs).toBeLessThan(0.6)
  })

  it('always leaves room to dig past the rocks', () => {
    for (const { rocks, crates } of grounds) {
      expect(rocks.length).toBeGreaterThan(4)
      rocks.forEach((rock, i) => {
        for (const other of rocks.slice(i + 1))
          expect(Math.hypot(rock.x - other.x, rock.y - other.y)).toBeGreaterThan(rock.r + other.r + GAP - 0.01)
        for (const crate of crates)
          expect(Math.hypot(rock.x - crate.x, rock.y - crate.y)).toBeGreaterThan(rock.r + CRATE.w)
      })
    }
  })

  it('keeps everything inside the ground, with plenty of bones', () => {
    for (const { depth, bones, letters, crates } of grounds) {
      expect(bones.length).toBeGreaterThan(30)
      for (const { x, y } of [...bones, ...letters, ...crates]) {
        expect(x).toBeGreaterThan(0.7)
        expect(x).toBeLessThan(WIDTH - 0.7)
        expect(y).toBeGreaterThan(0.7)
        expect(y).toBeLessThan(depth)
      }
    }
  })
})

describe('the words', () => {
  it('are all different, so a word always means the same thing', () => {
    const all = Object.values(words.crates)
    expect(new Set(all).size).toBe(all.length)
  })
})

describe('slotFor', () => {
  it('finds the empty place for a letter', () => {
    expect(slotFor('pup', [false, false, false], 'p')).toBe(0)
    expect(slotFor('pup', [true, false, false], 'p')).toBe(2)
    expect(slotFor('pup', [true, false, true], 'p')).toBe(-1)
    expect(slotFor('pup', [false, false, false], 'z')).toBe(-1)
  })
})

describe('starsFor', () => {
  it('always gives one for the rescue', () => {
    expect(starsFor(0, 40, 0, 4)).toBe(1)
    expect(starsFor(30, 40, 3, 1)).toBe(3)
  })
})
