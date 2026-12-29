import type { Problem } from '../../games/wizard/round'

/**
 * Every word the wizard can meet or make. Real words name the scene they play
 * (see games/wizard/scenes), so another language can use the same scenes with
 * words of its own.
 *
 * The game tells children that the made-up ones aren't real, so a test checks
 * them against a dictionary. Before adding one, also say it aloud, and check
 * that it isn't rude, a brand or a real word spelt differently.
 */
const problems: Problem[] = [
  { start: 'bat', looks: 'bat', change: 'first', real: { cat: 'cat', hat: 'hat', rat: 'rat' }, madeUp: ['zat', 'yat'] },
  { start: 'pan', looks: 'pan', change: 'first', real: { fan: 'fan', van: 'van' }, madeUp: ['zan', 'yan'] },
  { start: 'bug', looks: 'bug', change: 'first', real: { rug: 'rug', jug: 'jug', mug: 'mug' }, madeUp: ['wug', 'zug'] },
  { start: 'cap', looks: 'cap', change: 'first', real: { nap: 'nap', zap: 'zap', map: 'map' }, madeUp: ['vap'] },
  {
    start: 'dog',
    looks: 'dog',
    change: 'first',
    real: { log: 'log', hog: 'hog', fog: 'fog' },
    madeUp: ['yog', 'gog'],
    obstacle: { kind: 'river', needs: 'log' },
  },
  {
    start: 'fox',
    looks: 'fox',
    change: 'first',
    real: { box: 'box' },
    madeUp: ['mox', 'zox', 'wox', 'yox'],
    obstacle: { kind: 'wall', needs: 'box' },
  },
]

/** Said when a real word doesn't help, so that it isn't mistaken for a made-up one. */
const silly: Record<string, string> = {
  hog: 'A hog! That’s a kind of pig.',
  fog: 'Fog! Now we can’t see.',
}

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
    'Your child is a wizard whose spells change words. Swapping one letter turns a skeleton’s bat into a hat that drops over his eyes. The new word is only read aloud after they cast it, so they have to read it first. Some letters make words that aren’t real. Those turn into little monsters, and the game always says that they aren’t real words.',
  colour: 'Change robe',
  skin: 'Change face',
  cast: 'Cast the spell',
  letter: (letter: string) => `Letter ${letter}`,
  spells: (n: number) => (n === 1 ? '1 spell left' : `${n} spells left`),
  madeUp: 'Not a real word!',
  won: 'You did it!',
  missing: (n: number) => (n === 1 ? '1 more spell!' : `${n} more spells!`),
  problems,
  say: {
    start: 'Change the words to beat the skeletons!',
    arrive: (word: string) => arrive[word] ?? word,
    made: (word: string) => `${word}!`,
    silly: (word: string) => silly[word] ?? `${word}!`,
    madeUp: (word: string) => `${word}! That’s not a real word!`,
    king: 'The skeleton king!',
    won: ['Hooray! The king is gone!', 'Magic!', 'Zap! You did it!', 'Bye bye, king!'],
    missing: (n: number) => `So close! ${n === 1 ? 'One more spell' : `${n} more spells`} needed.`,
  },
}
