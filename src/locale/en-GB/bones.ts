import type { BowName, PrizeName } from '../../games/bones/prizes'

/** Short, so they can be sounded out. */
const prizes: Record<PrizeName | BowName, string> = {
  horns: 'Horn hat!',
  egg: 'Egg hat!',
  cone: 'Cone hat!',
  dragon: 'Dragon hat!',
  crown: 'Gold crown!',
  ice: 'Ice bow!',
  candy: 'Candy bow!',
  fire: 'Fire bow!',
  bolt: 'Zap bow!',
  fish: 'Fish bow!',
}

export const bones = {
  title: 'Stop the Bones',
  about:
    'Skeletons with numbers march along a path to your child’s castle. Your child chooses which archers stand beside it. Each archer takes their number off everybody who passes, and a skeleton is only beaten by reaching exactly nothing. An arrow that’s too big bounces off. The archers who beat one gang never beat the next, so there’s always something to work out, and choosing the biggest numbers doesn’t win. After each wave, your child picks an archer to turn gold. If a gold archer helps to beat a gang, every other gang on the path blows up too. Nobody ever needs that to win, but it’s a reason to look for another way to make the same number. The next gang stands still until your child moves an archer, and then creeps along. It sets off as soon as the right archers are waiting for it. Arrows show what to do in the first wave, and how to use a gold archer in the second. After that, it’s up to your child.',
  goal: (n: number) => `${n} more to stop`,
  go: 'Go',
  /** Over a big arrow that points at what to tap. */
  teach: { pick: 'Tap!', put: 'Here!', move: 'Tap!' },
  power: 'Power up!',
  /** Read out by screen readers. */
  lesson: (from: number, off: number[]) => `Take ${off.length ? off.join(' and ') : 'some'} away from ${from}`,
  /** What somebody has just been given. */
  arrows: 'Big boom!',
  boom: 'BOOM!',
  won: ['Bones bonked!', 'Bye bye, king!', 'You did it!'],
  left: (n: number) => `${n} more to bonk!`,
  /** Followed by what's left. */
  sum: (from: number, off: number) => `${from} − ${off} =`,
  some: (n: number) => `${n} left!`,
  big: (n: number) => `${n} is too big!`,
  /** Each is a sentence of its own, kept on one line. There can be a hat and a bow for the same win. */
  prize: (names: (PrizeName | BowName)[]) => names.map((name) => prizes[name].replaceAll(' ', '\u00a0')).join(' '),
  clang: 'CLANG!',
  pow: ['POW!', 'BONK!', 'BASH!', 'ZAP!'],
  say: {
    start: 'Stop the bones!',
    pick: (n: number) => `Tap number ${n}!`,
    put: 'Now tap here!',
    move: 'Who can beat them?',
    power: 'Power up! Who will you pick?',
    arrows: 'Big boom! If gold helps, they all go boom!',
    boom: 'Boom! Gold did it!',
    sum: (from: number, off: number, left: number) => `${from} take away ${off} is ${left}`,
    prize: (names: (PrizeName | BowName)[]) => `You won something new! ${names.map((name) => prizes[name]).join(' ')}`,
    left: (n: number) => `${n} more to bonk. Have another go!`,
  },
}
