import type { BondStep, NumberStep, TakeAwayStep, WordStep } from './types'

/**
 * Every level there is, for any country to use. A curriculum picks from these and
 * puts them into school years. Countries mostly teach the same things in a different
 * order, so sharing them means that a child who changes curriculum keeps their place
 * and their prizes.
 *
 * Progress and prizes are saved by these names, so never change one, or use an old one
 * for something else. Some start with the year they were first made for in England,
 * which says nothing about where another country puts them.
 */

/** Gives each step its name as its id, so that no two can be the same. */
const named =
  <Step extends { id: string }>() =>
  <Id extends string>(steps: Record<Id, Omit<Step, 'id'>>) =>
    Object.fromEntries(Object.entries(steps).map(([id, step]) => [id, { id, ...(step as object) }])) as Record<Id, Step>

/** The steps with these names, in this order. */
export const pick = <Id extends string, Step>(steps: Record<Id, Step>, ...ids: NoInfer<Id>[]): Step[] =>
  ids.map((id) => steps[id])

/** Adding, taking away, doubling and comparing. */
export const numbers = named<NumberStep>()({
  'y1-compare': {
    label: 'Comparing and adding, up to 15',
    skills: ['compare-pictures', 'compare-adds', 'add-or-take', 'fight-fewer'],
    start: [3, 4],
    maxChange: 5,
    maxTotal: 15,
    choices: 5,
    ambushes: 1,
    maxFight: 3,
  },
  'y1-take-away': {
    label: 'Adding and taking away, up to 20',
    skills: ['compare-adds', 'fight-to-rescue', 'add-or-take', 'fight-fewer', 'compare-takes'],
    start: [3, 5],
    maxChange: 6,
    maxTotal: 20,
    choices: 5,
    ambushes: 2,
    maxFight: 4,
  },
  'y1-steps': {
    label: 'Adding in two steps, up to 20',
    skills: ['add-in-steps', 'fight-to-rescue', 'compare-adds', 'add-or-take', 'fight-fewer', 'compare-takes'],
    start: [3, 5],
    maxChange: 7,
    maxTotal: 20,
    choices: 5,
    ambushes: 2,
    maxFight: 5,
  },
  'y1-doubles': {
    label: 'Doubles, up to 20',
    skills: ['double-or-add', 'fight-to-rescue', 'add-in-steps', 'add-or-take', 'fight-fewer', 'compare-takes'],
    start: [2, 4],
    maxChange: 8,
    maxTotal: 20,
    choices: 5,
    ambushes: 2,
    maxFight: 5,
  },
  'y1-mixed': {
    label: 'Everything mixed together, up to 25',
    skills: ['add-then-take', 'fight-to-rescue', 'double-or-add', 'add-in-steps', 'fight-fewer', 'compare-takes'],
    start: [3, 6],
    maxChange: 9,
    maxTotal: 25,
    choices: 6,
    ambushes: 2,
    maxFight: 6,
  },
  'y1-stretch': {
    label: 'Stretch: bigger numbers, up to 40',
    skills: ['add-then-take', 'fight-to-rescue', 'double-or-add', 'add-in-steps', 'fight-fewer', 'compare-takes'],
    start: [6, 9],
    maxChange: 10,
    maxTotal: 40,
    choices: 6,
    ambushes: 2,
    maxFight: 6,
  },
  'y2-tens': {
    label: 'Adding 10 and 20, up to 50',
    skills: ['add-tens', 'fight-to-rescue', 'add-in-steps', 'add-or-take', 'fight-fewer', 'compare-takes'],
    start: [6, 9],
    maxChange: 20,
    maxTotal: 50,
    choices: 5,
    ambushes: 2,
    maxFight: 6,
  },
  'y2-two-digits': {
    label: 'Adding and taking away two-digit numbers, up to 50',
    skills: ['add-then-take', 'add-tens', 'compare-adds', 'fight-to-rescue', 'fight-fewer', 'compare-takes'],
    start: [8, 12],
    maxChange: 20,
    maxTotal: 50,
    choices: 5,
    ambushes: 2,
    maxFight: 7,
  },
  'y2-mixed': {
    label: 'Everything mixed together, up to 60',
    skills: [
      'add-tens',
      'double-or-add',
      'add-then-take',
      'fight-to-rescue',
      'add-in-steps',
      'fight-fewer',
      'compare-takes',
    ],
    start: [8, 12],
    maxChange: 20,
    maxTotal: 60,
    choices: 6,
    ambushes: 2,
    maxFight: 7,
  },
})

/** Numbers that add up to a total. */
export const bonds = named<BondStep>()({
  'slash-5': {
    label: 'Pairs that make 5',
    targets: [5],
    size: 2,
    most: 4,
    health: 10,
    every: 3.8,
    speed: 0.5,
    crowd: 5,
    few: 4,
  },
  'slash-6': {
    label: 'Pairs that make 6 or 7',
    targets: [6, 7],
    size: 2,
    most: 5,
    health: 14,
    every: 3.8,
    speed: 0.52,
    crowd: 5,
    few: 4,
  },
  'slash-8': {
    label: 'Pairs that make 8 or 9',
    targets: [8, 9],
    size: 2,
    most: 7,
    health: 16,
    every: 3.8,
    speed: 0.54,
    crowd: 5,
    few: 4,
  },
  'slash-10': {
    label: 'Pairs that make 10',
    targets: [10],
    size: 2,
    most: 9,
    health: 18,
    every: 4,
    speed: 0.5,
    crowd: 6,
    few: 4,
  },
  'slash-11': {
    label: 'Pairs that make 11, 12 or 13',
    targets: [11, 12, 13],
    size: 2,
    most: 9,
    health: 20,
    every: 3.8,
    speed: 0.54,
    crowd: 6,
    few: 4,
  },
  'slash-14': {
    label: 'Pairs that make 14, 16 or 18',
    targets: [14, 16, 18],
    size: 2,
    most: 12,
    health: 22,
    every: 3.7,
    speed: 0.56,
    crowd: 6,
    few: 4,
  },
  'slash-20': {
    label: 'Pairs that make 20',
    targets: [20],
    size: 2,
    most: 15,
    health: 24,
    every: 3.6,
    speed: 0.58,
    crowd: 6,
    few: 4,
  },
  'slash-threes-10': {
    label: 'Three numbers that make 10 or 12',
    targets: [10, 12],
    size: 3,
    most: 5,
    health: 28,
    every: 3.4,
    speed: 0.54,
    crowd: 7,
    few: 5,
  },
  'slash-threes-13': {
    label: 'Three numbers that make 13 or 15',
    targets: [13, 15],
    size: 3,
    most: 7,
    health: 27,
    every: 3.2,
    speed: 0.58,
    crowd: 7,
    few: 5,
  },
  'slash-threes-16': {
    label: 'Three numbers that make 16, 18 or 20',
    targets: [16, 18, 20],
    size: 3,
    most: 9,
    health: 30,
    every: 3,
    speed: 0.62,
    crowd: 7,
    few: 5,
  },
})

/** Taking away until nothing is left. */
export const takingAway = named<TakeAwayStep>()({
  'bones-1': {
    label: 'Taking away one or two numbers, up to 10',
    posts: 2,
    archers: 4,
    from: 3,
    to: 10,
    waves: [2, 3, 2],
    speed: 1.8,
  },
  'bones-2': {
    label: 'Taking away one or two numbers, up to 10, with more to stop',
    posts: 2,
    archers: 4,
    from: 4,
    to: 10,
    waves: [2, 3, 3],
    speed: 1.9,
  },
  'bones-3': {
    label: 'Taking away one or two numbers, up to 15',
    posts: 2,
    archers: 4,
    from: 6,
    to: 15,
    waves: [3, 3, 3],
    speed: 1.9,
  },
  'bones-4': {
    label: 'Taking away one or two numbers, up to 20',
    posts: 2,
    archers: 4,
    from: 8,
    to: 20,
    waves: [3, 3, 3],
    speed: 1.9,
  },
  'bones-5': {
    label: 'Taking away up to three numbers, up to 20',
    posts: 3,
    archers: 5,
    from: 8,
    to: 20,
    waves: [3, 3, 3],
    speed: 2.1,
  },
})

/** Reading and spelling. */
export const words = named<WordStep>()({
  'y1-first-letter': { label: 'Changing the first letter (bat, cat)', change: 'first' },
})
