import type { Op } from '../games/bridge/level'

const sayOp = (op: Op): string => {
  if (op.kind === 'double') return 'double'
  if (op.look === 'grumps' || op.look === 'boss') return `fight ${op.n}`
  if (op.look === 'cage') return `rescue ${op.n}`
  return op.kind === 'add' ? `add ${op.n}` : `take away ${op.n}`
}

export const enGB = {
  lang: 'en-GB',
  gate: { double: 'double' },
  /** Comic-book words for fights. Short, easy to sound out, and fun to shout. */
  pow: ['POW!', 'BONK!', 'BAM!', 'BIFF!', 'SPLAT!', 'ZAP!'],
  bridge: {
    title: 'Bridge Bunch',
    play: 'Play',
    next: 'Next castle',
    retry: 'Try again',
    home: 'Home',
    hat: 'Change hat',
    soundOn: 'Turn sound on',
    soundOff: 'Turn sound off',
    castleNeeds: (n: number) => `The castle needs ${n}`,
    level: (n: number) => `Castle ${n}`,
    won: 'You did it!',
    newHat: 'New hat!',
    missing: (n: number) => `${n} more needed!`,
    starsLabel: (n: number) => `${n} out of 3 stars`,
  },
  say: {
    count: (n: number) => `${n}!`,
    giant: 'Ten! Giant!',
    lanes: (lanes: Op[][]) =>
      `${lanes.map((lane) => lane.map(sayOp).join(', then ')).join('. Or, ')}?`,
    goal: (n: number) => `Get ${n} to break the castle!`,
    won: ['Hooray!', 'Smashing!', 'Castle crushed!', 'Brilliant!'],
    missing: (n: number) => `So close! ${n} more needed.`,
  },
  settings: {
    title: 'For grown-ups',
    curriculum: 'Curriculum',
    level: 'Maths level',
    automatic: 'Automatic (adjusts as they play)',
    voice: 'Spoken help',
    about:
      'Your child picks the gate that gives them the biggest crowd. Ten little ones join up to make a giant, so 23 looks like two giants and three little ones. In a fight, each Grump knocks out one of the crowd.',
    privacy: 'No ads, no accounts, no tracking. Progress is saved only on this device.',
    reset: 'Start again from the beginning',
    resetConfirm: 'Tap again to delete all progress',
    done: 'Done',
  },
}

export type Locale = typeof enGB
