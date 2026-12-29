import type { Problem } from '../../games/wizard/round'

/**
 * Every word the wizard can meet or make. Each real word needs a scene of its
 * own in games/wizard/scenes. Before adding a made-up one, say it aloud, and
 * check that it isn't rude, a brand or a real word in disguise.
 */
const problems: Problem[] = [
  { start: 'bat', change: 'first', real: ['cat', 'hat', 'rat'], madeUp: ['zat', 'dat'] },
  { start: 'pan', change: 'first', real: ['fan', 'van'], madeUp: ['zan', 'lan', 'gan'] },
  { start: 'bug', change: 'first', real: ['rug', 'jug', 'mug'], madeUp: ['wug', 'kug'] },
  { start: 'cap', change: 'first', real: ['nap', 'zap', 'map'], madeUp: ['vap', 'dap'] },
  {
    start: 'dog',
    change: 'first',
    real: ['log', 'hog', 'fog'],
    madeUp: ['zog', 'vog'],
    obstacle: { kind: 'river', needs: 'log' },
  },
  {
    start: 'fox',
    change: 'first',
    real: ['box'],
    madeUp: ['hox', 'mox', 'wox', 'zox'],
    obstacle: { kind: 'wall', needs: 'box' },
  },
]

/** Said on arriving. The word it starts as is no secret, and hearing it helps with the new one. */
const arrive: Record<string, string> = {
  bat: 'A skeleton with a bat!',
  pan: 'A skeleton with a pan!',
  bug: 'A skeleton on a bug!',
  cap: 'A skeleton in a cap!',
  dog: 'A river! And a dog.',
  fox: 'A big wall! And a fox.',
}

export const wizard = {
  title: 'Word Wizard',
  about:
    'Your child is a wizard whose spells change words. Swapping one letter turns a skeleton’s bat into a hat that drops over his eyes. The new word is only read aloud after they cast it, so they have to read it first. Made-up words are part of the fun, and part of how reading is taught in Year 1.',
  colour: 'Change robe',
  skin: 'Change face',
  cast: 'Cast the spell',
  letter: (letter: string) => `Letter ${letter}`,
  spells: (n: number) => (n === 1 ? '1 spell left' : `${n} spells left`),
  won: 'You did it!',
  missing: (n: number) => (n === 1 ? '1 more spell!' : `${n} more spells!`),
  problems,
  say: {
    start: 'Change the words to beat the skeletons!',
    arrive: (word: string) => arrive[word] ?? word,
    made: (word: string) => `${word}!`,
    monster: (word: string) => `I’m a ${word}!`,
    king: 'The skeleton king!',
    won: ['Hooray! The king is gone!', 'Magic!', 'Zap! You did it!', 'Bye bye, king!'],
    missing: (n: number) => `So close! ${n === 1 ? 'One more spell' : `${n} more spells`} needed.`,
  },
}
