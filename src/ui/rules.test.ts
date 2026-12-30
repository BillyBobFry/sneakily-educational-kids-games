import { describe, expect, it } from 'vitest'
import { curricula } from '../curriculum'
import { games as gameList } from '../games'
import { locales } from '../locale'
import { dictionaries } from '../test-dictionaries'
import tokens from './tokens.css?raw'

/** Checks for the UX principles that a machine can check. See docs/design/ux-principles.md. */

const games = import.meta.glob<string>('../games/**/*.{ts,css}', { query: '?raw', import: 'default', eager: true })
const css = import.meta.glob<string>(['../games/**/*.css', '../shell/*.css'], {
  query: '?raw',
  import: 'default',
  eager: true,
})

/** Searches whole files, because the formatter can split a call over several lines. */
const find = (files: Record<string, string>, pattern: RegExp) =>
  Object.entries(files).flatMap(([path, source]) =>
    [...source.matchAll(new RegExp(pattern, 'g'))].map((m) => `${path}: ${m[0]}`),
  )

describe('UX-37: controls come from the kit', () => {
  it('finds the games to check', () => {
    expect(Object.keys(games).length).toBeGreaterThan(5)
    expect(Object.values(css).join('').length).toBeGreaterThan(1000)
  })

  it('has no home-made controls or icons in games', () => {
    expect(
      find(games, /<(button|dialog|select|input|svg)\b|(createElement|el)\(\s*['"](button|dialog|select|input|a)['"]/),
    ).toEqual([])
  })

  it('has no restyled controls in games', () => {
    expect(
      Object.entries(css)
        .filter(([path]) => path.includes('/games/'))
        .filter(([, source]) => /\.ui-/.test(source)),
    ).toEqual([])
  })
})

/** Every piece of text in the locale, calling messages with a sample number. */
function words(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (typeof value === 'function') {
    try {
      return words(value(3))
    } catch {
      return [] // Needs more than a number.
    }
  }
  return value && typeof value === 'object' ? Object.values(value).flatMap(words) : []
}

describe('UX-30: short and warm', () => {
  const abouts = Object.entries(locales).flatMap(([id, t]) =>
    gameList.map((game) => [game.name(t), id, game.about(t)] as const),
  )

  it.each(abouts)('describes %s in a sentence or two in %s', (_, id, about) => {
    const sentences = [...new Intl.Segmenter(id, { granularity: 'sentence' }).segment(about)]
    expect(sentences.length).toBeLessThanOrEqual(2)
    expect(about.length).toBeLessThanOrEqual(150)
  })
})

describe('UX-31: punctuation in English', () => {
  it.each(Object.keys(locales).filter((id) => id.startsWith('en')))('has no em dashes or emoji in %s', (id) => {
    const all = words(locales[id])
    expect(all.length).toBeGreaterThan(30)
    expect(all.filter((text) => /—|\p{Extended_Pictographic}/u.test(text))).toEqual([])
  })
})

describe('UX-32: every kind of English has its own spelling', () => {
  /** Words that the American dictionary has too, or that neither has, but only the British use. */
  const british = /maths|towards|brilliant|smashing|mum\b|another go|carry on|school year/gi
  /** Words in this text that belong to another country. */
  const foreign = (text: string, id: string) => [
    ...(text.toLowerCase().match(/\p{L}+/gu) ?? []).filter(
      (word) => !dictionaries[id].has(word) && Object.values(dictionaries).some((other) => other.has(word)),
    ),
    ...(id === 'en-US' ? (text.match(british) ?? []) : []),
  ]

  it('can tell them apart', () => {
    const text = 'Change the colour or the color. Have another go!'
    expect(foreign(text, 'en-US')).toEqual(['colour', 'another go'])
    expect(foreign(text, 'en-GB')).toEqual(['color'])
  })

  it('has a dictionary for every kind of English', () => {
    expect(Object.keys(dictionaries).toSorted()).toEqual(
      Object.keys(locales)
        .filter((id) => id.startsWith('en'))
        .toSorted(),
    )
  })

  it.each(Object.keys(dictionaries))('has only its own words in %s', (id) => {
    expect(words(locales[id]).flatMap((text) => foreign(text, id))).toEqual([])
  })

  // Levels are shared, so their names have to suit every country that uses them.
  it.each(curricula.map((curriculum) => [curriculum.id, curriculum] as const))('suits %s', (_, curriculum) => {
    const all = words(curriculum)
    expect(all.length).toBeGreaterThan(30)
    expect(all.flatMap((text) => foreign(text, curriculum.locale))).toEqual([])
  })
})

describe('UX-36: text can be read against its background', () => {
  const colour = (name: string) => {
    const hex = tokens.match(new RegExp(`--${name}: (#[0-9a-f]+);`))?.[1]
    if (!hex) throw new Error(`No colour called ${name}`)
    return hex.length === 4 ? hex.replace(/[0-9a-f]/g, '$&$&') : hex
  }
  const brightness = (hex: string) => {
    const [r, g, b] = [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const contrast = (a: string, b: string) => {
    const [light, dark] = [brightness(colour(a)), brightness(colour(b))].toSorted((x, y) => y - x)
    return (light + 0.05) / (dark + 0.05)
  }

  it.each([
    ['ink', 'paper', 4.5],
    ['ink', 'paper-quiet', 4.5],
    ['ink', 'sun', 4.5],
    ['ink-soft', 'paper-quiet', 4.5],
    ['link', 'paper', 4.5],
    ['line', 'paper', 3],
    ['ink', 'sky', 4.5],
  ])('%s on %s', (text, background, least) => {
    expect(contrast(text, background)).toBeGreaterThanOrEqual(least)
  })
})
