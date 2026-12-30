import { bonds, numbers, pick, takingAway, words } from './steps'
import type { Curriculum } from './types'

/**
 * Based on the numeracy framework in Curriculum for Wales. It describes steps, not years. By about 5, children
 * make numbers up to 10 in different ways, and take objects away. By about 8, they know number facts within 20,
 * and add and take away two-digit numbers in their heads.
 *
 * So Year 1 finishes numbers up to 10, which is gentler than Year 1 in England. Year 2 goes mostly up to 20 and
 * starts adding tens, and Year 3 has two-digit numbers and three numbers at once. That split is our own. The
 * Welsh Government published draft guidance for each year in November 2026, and plans the final one for spring
 * 2027. We haven't checked this against either.
 */
export const wales: Curriculum = {
  id: 'wales',
  label: 'Wales',
  locale: 'en-GB',
  madeUpWords:
    'Sounding out words is part of learning to read at school. Made-up words are good practice, because they can’t be learned by heart or guessed.',
  stages: [
    {
      id: 'reception',
      label: 'Reception',
      age: 4,
      numbers: pick(numbers, 'pictures-10', 'adds-10'),
      bonds: pick(bonds, 'slash-3', 'slash-4'),
      // Taking away two numbers in a row is too much to ask of them.
      takingAway: [],
      words: pick(words, 'y1-first-letter'),
    },
    {
      id: 'year-1',
      label: 'Year 1',
      age: 5,
      numbers: pick(numbers, 'doubles-10', 'take-away-10', 'steps-10'),
      bonds: pick(bonds, 'slash-5', 'slash-6', 'slash-8', 'slash-10'),
      takingAway: pick(takingAway, 'bones-1', 'bones-2'),
      words: [],
    },
    {
      id: 'year-2',
      label: 'Year 2',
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
      bonds: pick(bonds, 'slash-11', 'slash-14', 'slash-20'),
      takingAway: pick(takingAway, 'bones-3', 'bones-4'),
      words: [],
    },
    {
      id: 'year-3',
      label: 'Year 3',
      age: 7,
      numbers: pick(numbers, 'y2-two-digits', 'y2-mixed'),
      bonds: pick(bonds, 'slash-threes-10', 'slash-threes-13', 'slash-threes-16'),
      takingAway: pick(takingAway, 'bones-5'),
      words: [],
    },
  ],
}
