import { bonds, numbers, pick, takingAway, words } from './steps'
import type { Curriculum } from './types'

/**
 * Based on Curriculum for Excellence, and its benchmarks for numeracy and mathematics.
 *
 * Primary 1 ends the early level: splitting every number up to 10, adding and taking away in their heads
 * up to 10, doubles, and sounding out short words. It asks for more than Reception in England does, and
 * children start it a little older, between about 4½ and 5½.
 * The first level lasts from Primary 2 to Primary 4, and doesn't say what belongs to which year. Here,
 * Primary 2 goes up to 20, and Primary 3 adds tens, two-digit numbers and three numbers at once.
 */
export const scotland: Curriculum = {
  id: 'scotland',
  label: 'Scotland',
  locale: 'en-GB',
  madeUpWords:
    'Sounding out words is part of learning to read in Primary 1. Made-up words are good practice, because they can’t be learned by heart or guessed.',
  stages: [
    {
      id: 'primary-1',
      label: 'Primary 1',
      age: 4,
      numbers: pick(numbers, 'pictures-10', 'adds-10', 'doubles-10', 'take-away-10', 'steps-10'),
      bonds: pick(bonds, 'slash-3', 'slash-4', 'slash-5', 'slash-6', 'slash-8', 'slash-10'),
      takingAway: pick(takingAway, 'bones-1', 'bones-2'),
      words: pick(words, 'y1-first-letter'),
    },
    {
      id: 'primary-2',
      label: 'Primary 2',
      age: 5,
      numbers: pick(numbers, 'y1-compare', 'y1-take-away', 'y1-steps', 'y1-doubles', 'y1-mixed', 'y1-stretch'),
      bonds: pick(bonds, 'slash-11', 'slash-14', 'slash-20'),
      takingAway: pick(takingAway, 'bones-3', 'bones-4'),
      words: [],
    },
    {
      id: 'primary-3',
      label: 'Primary 3',
      age: 6,
      numbers: pick(numbers, 'y2-tens', 'y2-two-digits', 'y2-mixed'),
      bonds: pick(bonds, 'slash-threes-10', 'slash-threes-13', 'slash-threes-16'),
      takingAway: pick(takingAway, 'bones-5'),
      words: [],
    },
  ],
}
