import type { Curriculum } from './types'

/**
 * Based on the national curriculum in England.
 *
 * Year 1 centres on adding and taking away within 20, so most steps stay
 * close to that.
 * The × sign belongs to Year 2, so gates say "double" and never "×2".
 */
export const england: Curriculum = {
  id: 'england',
  label: 'England (national curriculum)',
  locale: 'en-GB',
  madeUpWords:
    'Children read made-up words at school too. They are part of the phonics check in Year 1, because they have to be sounded out and can’t be guessed.',
  stages: [
    {
      id: 'year-1',
      label: 'Year 1',
      numbers: [
        {
          id: 'y1-compare',
          label: 'Comparing and adding, up to 15',
          skills: ['compare-pictures', 'compare-adds', 'add-or-take', 'fight-fewer'],
          start: [3, 4],
          maxChange: 5,
          maxTotal: 15,
          choices: 5,
          ambushes: 1,
          maxFight: 3,
        },
        {
          id: 'y1-take-away',
          label: 'Adding and taking away, up to 20',
          skills: ['compare-adds', 'fight-to-rescue', 'add-or-take', 'fight-fewer', 'compare-takes'],
          start: [3, 5],
          maxChange: 6,
          maxTotal: 20,
          choices: 5,
          ambushes: 2,
          maxFight: 4,
        },
        {
          id: 'y1-steps',
          label: 'Adding in two steps, up to 20',
          skills: ['add-in-steps', 'fight-to-rescue', 'compare-adds', 'add-or-take', 'fight-fewer', 'compare-takes'],
          start: [3, 5],
          maxChange: 7,
          maxTotal: 20,
          choices: 5,
          ambushes: 2,
          maxFight: 5,
        },
        {
          id: 'y1-doubles',
          label: 'Doubles, up to 20',
          skills: ['double-or-add', 'fight-to-rescue', 'add-in-steps', 'add-or-take', 'fight-fewer', 'compare-takes'],
          start: [2, 4],
          maxChange: 8,
          maxTotal: 20,
          choices: 5,
          ambushes: 2,
          maxFight: 5,
        },
        {
          id: 'y1-mixed',
          label: 'Everything mixed together, up to 25',
          skills: ['add-then-take', 'fight-to-rescue', 'double-or-add', 'add-in-steps', 'fight-fewer', 'compare-takes'],
          start: [3, 6],
          maxChange: 9,
          maxTotal: 25,
          choices: 6,
          ambushes: 2,
          maxFight: 6,
        },
        {
          id: 'y1-stretch',
          label: 'Stretch: bigger numbers, up to 40',
          skills: ['add-then-take', 'fight-to-rescue', 'double-or-add', 'add-in-steps', 'fight-fewer', 'compare-takes'],
          start: [6, 9],
          maxChange: 10,
          maxTotal: 40,
          choices: 6,
          ambushes: 2,
          maxFight: 6,
        },
      ],
      words: [{ id: 'y1-first-letter', label: 'Changing the first letter (bat, cat)', change: 'first' }],
    },
  ],
}
