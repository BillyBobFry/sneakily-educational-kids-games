import { bonds, numbers, pick, takingAway, words } from './steps'
import type { Curriculum } from './types'

/**
 * Based on the national curriculum in England, and on the early learning goals for Reception.
 *
 * By the end of Reception, children know numbers to 10, pairs that make up to 5 and some doubles, and
 * read short words by sounding them out. Taking away two numbers in a row is too much to ask of them,
 * so Reception has none, and starts that game at its first level.
 * Year 1 meets the minus sign with numbers up to 10, and then centres on adding and taking away within 20,
 * so most steps stay close to that. Year 2 adds and takes away with two-digit numbers, tens and three small numbers.
 * The × sign belongs to Year 2, and children in Year 1 play too, so gates say "double" and never "×2".
 */
export const england: Curriculum = {
  id: 'england',
  label: 'England',
  locale: 'en-GB',
  madeUpWords:
    'Children read made-up words at school too. They are part of the phonics check in Year 1, because they have to be sounded out and can’t be guessed.',
  stages: [
    {
      id: 'reception',
      label: 'Reception',
      age: 4,
      numbers: pick(numbers, 'pictures-10', 'adds-10', 'doubles-10'),
      bonds: pick(bonds, 'slash-3', 'slash-4'),
      takingAway: [],
      words: pick(words, 'y1-first-letter'),
    },
    {
      id: 'year-1',
      label: 'Year 1',
      age: 5,
      numbers: pick(
        numbers,
        'take-away-10',
        'steps-10',
        'y1-compare',
        'y1-take-away',
        'y1-steps',
        'y1-doubles',
        'y1-mixed',
        'y1-stretch',
      ),
      bonds: pick(bonds, 'slash-5', 'slash-6', 'slash-8', 'slash-10', 'slash-11', 'slash-14', 'slash-20'),
      takingAway: pick(takingAway, 'bones-1', 'bones-2', 'bones-3', 'bones-4'),
      words: [],
    },
    {
      id: 'year-2',
      label: 'Year 2',
      age: 6,
      numbers: pick(numbers, 'y2-tens', 'y2-two-digits', 'y2-mixed'),
      // Adding three numbers is Year 2's work. They start with numbers too small for most pairs to do it.
      bonds: pick(bonds, 'slash-threes-10', 'slash-threes-13', 'slash-threes-16'),
      takingAway: pick(takingAway, 'bones-5'),
      words: [],
    },
  ],
}
