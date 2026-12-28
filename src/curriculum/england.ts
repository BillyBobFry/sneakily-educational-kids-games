import type { Curriculum } from './types'

/**
 * Based on the national curriculum in England.
 *
 * Year 1 centres on adding and taking away within 20, so most steps stay there.
 * The × sign belongs to Year 2, so gates say "double" and never "×2".
 */
export const england: Curriculum = {
  id: 'england',
  label: 'England (national curriculum)',
  locale: 'en-GB',
  stages: [
    {
      id: 'year-1',
      label: 'Year 1',
      steps: [
        {
          id: 'y1-compare',
          label: 'Comparing and adding, up to 10',
          skills: ['compare-pictures', 'compare-adds', 'add-or-take'],
          start: [2, 3],
          maxChange: 4,
          maxTotal: 10,
          choices: 4,
        },
        {
          id: 'y1-take-away',
          label: 'Adding and taking away, up to 15',
          skills: ['compare-adds', 'fight-fewer', 'add-or-take', 'compare-takes'],
          start: [3, 5],
          maxChange: 5,
          maxTotal: 15,
          choices: 4,
        },
        {
          id: 'y1-steps',
          label: 'Adding in two steps, up to 20',
          skills: ['add-in-steps', 'fight-fewer', 'compare-adds', 'compare-takes'],
          start: [3, 6],
          maxChange: 7,
          maxTotal: 20,
          choices: 4,
        },
        {
          id: 'y1-doubles',
          label: 'Doubles, up to 20',
          skills: ['double-or-add', 'add-in-steps', 'compare-takes', 'fight-fewer'],
          start: [2, 5],
          maxChange: 8,
          maxTotal: 20,
          choices: 4,
        },
        {
          id: 'y1-mixed',
          label: 'Everything mixed together, up to 20',
          skills: ['add-then-take', 'double-or-add', 'add-in-steps', 'fight-fewer', 'compare-takes'],
          start: [3, 6],
          maxChange: 9,
          maxTotal: 20,
          choices: 5,
        },
        {
          id: 'y1-stretch',
          label: 'Stretch: bigger numbers, up to 40',
          skills: ['add-then-take', 'double-or-add', 'add-in-steps', 'compare-takes'],
          start: [6, 9],
          maxChange: 10,
          maxTotal: 40,
          choices: 5,
        },
      ],
    },
  ],
}
