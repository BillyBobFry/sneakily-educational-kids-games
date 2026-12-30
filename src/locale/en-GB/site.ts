/** Words for the site itself, and any that several games use. */
export const site = {
  lang: 'en-GB',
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
    change: {
      colour: 'Change colour',
      skin: 'Change face',
      helmet: 'Change helmet',
      sword: 'Change sword',
    },
    stars: (n: number) => `${n} out of 3 stars`,
    opensNewTab: '(opens in a new tab)',
    loadFailed: 'The game couldn’t start. Check the internet connection, or try a different browser.',
  },
  home: {
    pageTitle: 'Free games for children',
    // The fixed space keeps the first two words together on one line.
    chooseGame: 'Choose\u00a0a game',
  },
  settings: {
    title: 'For grown-ups',
    about:
      'These games are fun first. Winning them takes, and teaches, the maths and English children learn at school.',
    curriculum: 'Curriculum',
    year: 'School year',
    yearNote: 'Sets the level each game starts at. Easier levels stay open, and nobody ever moves back.',
    sound: 'Sound',
    allGames: 'All games',
    eachGame: 'Each game',
    level: 'Level',
    fixedAt: (n: number) => `Always level ${n}`,
    step: (n: number, label: string) => `${n}. ${label}`,
    levelNow: (n: number, label: string) => `Now on level ${n}: ${label}`,
    automatic: 'Goes up as they play',
    voice: 'Spoken help',
    voiceNeedsSound: 'Turn sound on to hear spoken help.',
    privacy:
      'No ads, no accounts, no tracking. Progress is saved only on this device. Like most websites, our host (Vercel) may log visitors’ internet addresses for security.',
    openSource: 'Free and open source',
    credits: 'Licences and credits',
    reset: 'Start this game again',
    resetConfirm: 'Tap again to delete its levels, wins and prizes',
    resetDone: 'This game will start again. Colours and faces are kept.',
    deleteAll: 'Delete everything saved on this device',
    deleteAllConfirm: 'Tap again to delete every game’s progress, and these settings',
    deleteAllDone: 'Everything has been deleted.',
    done: 'Done',
  },
}
