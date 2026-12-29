import type { Op } from '../games/bridge/level'

const sayOp = (op: Op): string => {
  if (op.kind === 'double') return 'double'
  if (op.look === 'skeletons' || op.look === 'boss') return `fight ${op.n} ${op.n === 1 ? 'skeleton' : 'skeletons'}`
  if (op.look === 'cage') return `rescue ${op.n}`
  return op.kind === 'add' ? `add ${op.n}` : `take away ${op.n}`
}

export const enGB = {
  lang: 'en-GB',
  gate: { double: 'double' },
  /** Comic-book words for fights. Short, easy to sound out, and fun to shout. */
  pow: ['CLANG!', 'BASH!', 'POW!', 'CLASH!', 'BONK!', 'WHACK!'],
  /** Words shared by every game. */
  shell: {
    play: 'Play',
    loading: 'Loading',
    next: 'Next',
    retry: 'Try again',
    home: 'Home',
    soundOn: 'Turn sound on',
    soundOff: 'Turn sound off',
    level: (n: number) => `Level ${n}`,
    levelUp: (n: number) => `Level ${n}!`,
    levelLocked: (n: number) => `Level ${n}, locked`,
    chooseLevel: 'Choose a level',
    close: 'Close',
    stars: (n: number) => `${n} out of 3 stars`,
    opensNewTab: '(opens in a new tab)',
    loadFailed: 'The game couldn’t start. Check the internet connection, or try a different browser.',
  },
  home: {
    pageTitle: 'Free games for children',
    // The fixed space keeps the first two words together on one line.
    chooseGame: 'Choose\u00a0a game',
  },
  bridge: {
    title: 'Knight Bridge',
    about:
      'Your child leads an army of knights, picking the gate that makes it biggest. Ten knights join up to make a giant, so 23 looks like two giants and three knights. In a fight, each skeleton knocks out one knight.',
    colour: 'Change colour',
    skin: 'Change face',
    helmet: 'Change helmet',
    sword: 'Change sword',
    castleNeeds: (n: number) => `The castle needs ${n}`,
    won: 'You did it!',
    reward: { helmet: 'New helmet!', sword: 'New sword!' },
    missing: (n: number) => `${n} more needed!`,
  },
  say: {
    count: (n: number) => `${n}!`,
    giant: 'Ten! Giant!',
    lanes: (lanes: Op[][]) => `${lanes.map((lane) => lane.map(sayOp).join(', then ')).join('. Or, ')}?`,
    goal: (n: number) => `Get ${n} knights to break the castle!`,
    won: ['Hooray!', 'Smashing!', 'Castle crushed!', 'Brilliant!'],
    missing: (n: number) => `So close! ${n} more needed.`,
  },
  settings: {
    title: 'For grown-ups',
    about:
      'These games are fun first. Winning them takes, and teaches, the maths and English children learn at school.',
    curriculum: 'Curriculum',
    level: 'Level',
    step: (n: number, label: string) => `${n}. ${label}`,
    automatic: 'Automatic (goes up as they play)',
    voice: 'Spoken help',
    privacy:
      'No ads, no accounts, no tracking. Progress is saved only on this device. Like most websites, our host (Vercel) may log visitors’ internet addresses for security.',
    openSource: 'Free and open source',
    credits: 'Licences and credits',
    reset: 'Start this game again from the beginning',
    resetConfirm: 'Tap again to delete this game’s progress',
    done: 'Done',
  },
}

export type Locale = typeof enGB
