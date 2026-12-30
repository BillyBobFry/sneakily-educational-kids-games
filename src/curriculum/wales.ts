import { england } from './england'
import type { Curriculum } from './types'

/**
 * Based on Curriculum for Wales, which describes steps that children reach at about 5 and 8, and doesn't say
 * what belongs to each year. The framework before it did: up to 10 in Reception, up to 20 in Year 1, and
 * two-digit numbers in Year 2. That's close enough to England, which has the same school years, to share
 * its levels. Wales has no phonics check, so it has its own words about made-up words.
 */
export const wales: Curriculum = {
  id: 'wales',
  label: 'Wales',
  locale: 'en-GB',
  madeUpWords:
    'Sounding out words is part of learning to read at school. Made-up words are good practice, because they can’t be learned by heart or guessed.',
  stages: england.stages,
}
