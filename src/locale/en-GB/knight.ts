export const knight = {
  title: 'Number Knight',
  about:
    'Your child is a knight whose number is their strength. Beating a skeleton with a smaller number adds it to theirs, and bumping into a bigger one costs 1. They work out who to fight first until they’re strong enough for the boss. One chest adds a few and the other doubles, and they can only open one.',
  levels: 'Adding and comparing',
  level: (most: number) => `Skeletons up to ${most}`,
  boss: (n: number) => `The boss is ${n}`,
  double: 'double',
  plus: (n: number) => `+${n}`,
  minus: (n: number) => `−${n}`,
  same: 'Same!',
  won: ['Boss bonked!', 'Bye bye, boss!', 'What a whack!'],
  pow: ['POW!', 'BONK!', 'WHACK!', 'CLANG!'],
  say: {
    start: (boss: number) => `The boss is ${boss}! Get stronger!`,
    count: (n: number) => `${n}!`,
    bigger: (foe: number, me: number) => `Ouch! ${foe} is bigger than ${me}!`,
    same: 'The same! Clang!',
    doubled: (from: number, to: number) => `Double ${from} is ${to}!`,
    ready: (n: number) => `Take that! ${n}!`,
  },
}
