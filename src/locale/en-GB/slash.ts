import type { PrizeName } from '../../games/slash/prizes'

/** Short, so they can be sounded out. */
const prizes: Record<PrizeName, string> = {
  fire: 'Fire sword!',
  horns: 'Horn helmet!',
  ice: 'Ice sword!',
  dragon: 'Dragon helmet!',
  fish: 'Fish sword!',
  samurai: 'Samurai helmet!',
  crown: 'The king’s crown!',
  lightning: 'Zap sword!',
  cone: 'Cone hat!',
  gold: 'Gold sword!',
}

export const slash = {
  title: 'Skeleton Slash',
  about:
    'Skeletons march towards your child’s knights, and the king at the back shows a number. Your child slashes through skeletons that add up to it exactly, by drawing a line through them or tapping them. There’s always a pair that does it, until the later levels bring in adding three. Going over makes the skeletons hop closer, so guessing doesn’t win. Each new level they beat wins something for their knight to wear.',
  pairs: 'Pairs of numbers that add up to a total',
  threes: 'Adding three numbers',
  level: (from: number, to: number) => (from === to ? `Making ${to}` : `Making ${from} to ${to}`),
  goal: (n: number) => `Make ${n}`,
  health: 'How strong the king still is',
  left: (n: number) => `${n} more to bonk!`,
  won: ['King bonked!', 'Bye bye, king!', 'What a slash!'],
  /** Followed by the total. */
  sum: (numbers: number[]) => `${numbers.join(' + ')} =`,
  over: (off: number) => `${off} too many!`,
  short: (off: number) => `${off} more needed!`,
  prize: (name: PrizeName) => prizes[name],
  pow: ['SLASH!', 'POW!', 'BONK!', 'WHACK!'],
  say: {
    prize: (name: PrizeName) => `You won something new! ${prizes[name]}`,
    start: (n: number) => `Make ${n}!`,
    count: (n: number) => `${n}`,
    made: (numbers: number[]) => `${numbers.join(' and ')} makes ${numbers.reduce((sum, n) => sum + n, 0)}!`,
    over: (n: number, off: number) => `${n}! That’s ${off} too many!`,
    short: (n: number, off: number) => `${n}! You need ${off} more!`,
    left: (n: number) => `${n} more to bonk. Have another go!`,
  },
}
