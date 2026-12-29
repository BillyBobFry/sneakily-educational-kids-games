import type { PrizeName } from '../../games/bones/prizes'

/** Short, so they can be sounded out. */
const prizes: Record<PrizeName, string> = {
  horns: 'Horn hat!',
  egg: 'Egg hat!',
  cone: 'Cone hat!',
  dragon: 'Dragon hat!',
  crown: 'Gold crown!',
}

export const bones = {
  title: 'Stop the Bones',
  about:
    'Skeletons with numbers march along a path to your child’s castle. Your child chooses which archers stand beside it. Each archer takes their number off everybody who passes, and a skeleton is only beaten by reaching exactly nothing. An arrow that’s too big bounces off. The archers who beat one gang never beat the next, so there’s always something to work out, and choosing the biggest numbers doesn’t win. The next gang only creeps along until your child is ready.',
  twos: 'Taking away one or two numbers',
  threes: 'Taking away up to three numbers',
  level: (to: number, gangs: boolean) => (gangs ? `Within ${to}, with gangs to plan for` : `Within ${to}`),
  goal: (n: number) => `${n} more to stop`,
  go: 'Go',
  won: ['Bones bonked!', 'Bye bye, king!', 'You did it!'],
  left: (n: number) => `${n} more to bonk!`,
  /** Followed by what's left. */
  sum: (from: number, off: number) => `${from} − ${off} =`,
  some: (n: number) => `${n} left!`,
  big: (n: number) => `${n} is too big!`,
  prize: (name: PrizeName) => prizes[name],
  clang: 'CLANG!',
  pow: ['POW!', 'BONK!', 'BASH!', 'ZAP!'],
  say: {
    start: 'Stop the bones!',
    sum: (from: number, off: number, left: number) => `${from} take away ${off} is ${left}`,
    prize: (name: PrizeName) => `You won a hat! ${prizes[name]}`,
    left: (n: number) => `${n} more to bonk. Have another go!`,
  },
}
