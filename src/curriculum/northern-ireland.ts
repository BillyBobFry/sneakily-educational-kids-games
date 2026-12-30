import { bonds, numbers, pick, takingAway, words } from './steps'
import type { Curriculum } from './types'

/**
 * Based on the Northern Ireland Curriculum for primary schools, which describes stages, not years.
 *
 * The Foundation Stage is Primary 1 and 2, and adds, takes away and doubles only up to 10. So Primary 2 is
 * gentler than Year 1 in England, for children about the same age. Key Stage 1 is Primary 3 and 4. Here, Primary
 * 3 goes mostly up to 20, and Primary 4 adds tens, two-digit numbers and three numbers at once. That split is
 * our own. A draft of a new curriculum, due to start in 2028, came out in 2026. We haven't checked this against
 * it, so look again once the final one is published.
 */
export const northernIreland: Curriculum = {
  id: 'northern-ireland',
  label: 'Northern Ireland',
  locale: 'en-GB',
  madeUpWords:
    'Sounding out words is part of learning to read at school. Made-up words are good practice, because they can’t be learned by heart or guessed.',
  stages: [
    {
      id: 'primary-1',
      label: 'Primary 1',
      age: 4,
      numbers: pick(numbers, 'pictures-10', 'adds-10'),
      bonds: pick(bonds, 'slash-3', 'slash-4'),
      // Taking away two numbers in a row is too much to ask of them.
      takingAway: [],
      words: pick(words, 'y1-first-letter'),
    },
    {
      id: 'primary-2',
      label: 'Primary 2',
      age: 5,
      numbers: pick(numbers, 'doubles-10', 'take-away-10', 'steps-10'),
      bonds: pick(bonds, 'slash-5', 'slash-6', 'slash-8', 'slash-10'),
      takingAway: pick(takingAway, 'bones-1', 'bones-2'),
      words: [],
    },
    {
      id: 'primary-3',
      label: 'Primary 3',
      age: 6,
      numbers: pick(numbers, 'y1-compare', 'y1-take-away', 'y1-steps', 'y1-doubles', 'y1-mixed', 'y1-stretch'),
      bonds: pick(bonds, 'slash-11', 'slash-14', 'slash-20'),
      takingAway: pick(takingAway, 'bones-3', 'bones-4'),
      words: [],
    },
    {
      id: 'primary-4',
      label: 'Primary 4',
      age: 7,
      numbers: pick(numbers, 'y2-tens', 'y2-two-digits', 'y2-mixed'),
      bonds: pick(bonds, 'slash-threes-10', 'slash-threes-13', 'slash-threes-16'),
      takingAway: pick(takingAway, 'bones-5'),
      words: [],
    },
  ],
}
