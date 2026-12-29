import type { Animal, Rescue, Surprise, Twins } from '../../games/dig/ground'

/** The word on each crate. It's the only clue to what's inside. */
const crates: Record<Surprise, string> = {
  bones: 'bag',
  boom: 'bang',
  giant: 'big',
  fast: 'ham',
  rocket: 'jet',
  friend: 'pup',
  bugs: 'bug',
  fog: 'fog',
  mud: 'mud',
  sleep: 'nap',
  smell: 'pong',
}

/** Crates come in twos: one that helps, and one that's trouble. These look quite different. */
const easy: Twins[] = [
  ['fast', 'bugs'],
  ['rocket', 'mud'],
  ['giant', 'sleep'],
  ['friend', 'fog'],
  ['bones', 'smell'],
  ['boom', 'mud'],
]

/** These share letters, so the whole word has to be read. */
const alike: Twins[] = [
  ['bones', 'bugs'],
  ['giant', 'bugs'],
  ['boom', 'smell'],
  ['fast', 'mud'],
  ['friend', 'sleep'],
  ['bones', 'fog'],
  ['rocket', 'sleep'],
]

/** Who is stuck behind each door, in order. */
const rescues: Rescue[] = [
  { word: 'cat', looks: 'cat' },
  { word: 'pig', looks: 'pig' },
  { word: 'hen', looks: 'hen' },
  { word: 'fox', looks: 'fox' },
  { word: 'rat', looks: 'rat' },
  { word: 'bat', looks: 'bat' },
]

const names: Record<Animal, string> = { cat: 'cat', pig: 'pig', hen: 'hen', fox: 'fox', rat: 'rat', bat: 'bat' }

export const dig = {
  title: 'Dig Dog Dig',
  about:
    'Your child is a dog digging for bones. Buried crates have only a word on them, so reading it is the way to tell a rocket from a mud bath. Each level ends at a door with an animal stuck behind it, and the letters of its name are buried nearby.',
  levels: 'Garden',
  level: (word: string) => `Spelling “${word}”`,
  crates,
  easy,
  alike,
  rescues,
  /** Letters buried as well as the ones that are needed. */
  spare: { vowels: 'aeiou', others: 'bcdghmnprst' },
  paws: 'Big paws!',
  bones: (n: number) => (n === 1 ? '1 more bone for bigger paws' : `${n} more bones for bigger paws`),
  allBones: (n: number) => (n === 1 ? '1 bone' : `${n} bones`),
  saved: (animal: Animal) => `You saved the ${names[animal]}!`,
  say: {
    start: 'Dig, dog, dig!',
    crate: (word: string) => `${word}!`,
    stuck: (animal: Animal) => `Oh no! The ${names[animal]} is stuck!`,
    spat: 'Yuck! Not that one!',
    paws: 'Big paws!',
  },
}
