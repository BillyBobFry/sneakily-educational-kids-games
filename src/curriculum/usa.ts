import { bonds, numbers, pick, takingAway, words } from './steps'
import type { Curriculum } from './types'

/**
 * Based on the Common Core State Standards. There is no one curriculum for the whole country, and some
 * states have standards of their own, but most ask for much the same at these ages.
 *
 * Kindergarten stays within 10. Grade 1 goes up to 20, adds three numbers, and adds tens to two-digit
 * numbers. Grade 2 works with two-digit numbers, and gets quick at everything up to 20.
 * Kindergarten also tells apart words like bat and cat by the letter that's different.
 */
export const usa: Curriculum = {
  id: 'usa',
  label: 'USA (Common Core)',
  locale: 'en-US',
  madeUpWords:
    'Many schools use made-up words too, because they have to be sounded out and can’t be learned by heart or guessed.',
  stages: [
    {
      id: 'kindergarten',
      label: 'Kindergarten',
      age: 5,
      numbers: pick(numbers, 'pictures-10', 'adds-10', 'doubles-10', 'take-away-10', 'steps-10'),
      bonds: pick(bonds, 'slash-3', 'slash-4', 'slash-5', 'slash-6', 'slash-8', 'slash-10'),
      takingAway: pick(takingAway, 'bones-1', 'bones-2'),
      words: pick(words, 'y1-first-letter'),
    },
    {
      id: 'grade-1',
      label: 'Grade 1',
      age: 6,
      numbers: pick(
        numbers,
        'y1-compare',
        'y1-take-away',
        'y1-steps',
        'y1-doubles',
        'y1-mixed',
        'y1-stretch',
        'y2-tens',
      ),
      bonds: pick(bonds, 'slash-11', 'slash-14', 'slash-20', 'slash-threes-10'),
      takingAway: pick(takingAway, 'bones-3', 'bones-4'),
      words: [],
    },
    {
      id: 'grade-2',
      label: 'Grade 2',
      age: 7,
      numbers: pick(numbers, 'y2-two-digits', 'y2-mixed'),
      // Three numbers up to 20 are Grade 1's work, but being quick at them is Grade 2's.
      bonds: pick(bonds, 'slash-threes-13', 'slash-threes-16'),
      takingAway: pick(takingAway, 'bones-5'),
      words: [],
    },
  ],
}
