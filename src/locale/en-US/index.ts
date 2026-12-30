import { enGB, type Locale } from '../en-GB'

const { shell, settings, bridge, slash, bones } = enGB

/**
 * American English. Only what differs from British English is here, so anything new is in both
 * straight away. Check whether it needs a line here too.
 */
export const enUS: Locale = {
  ...enGB,
  lang: 'en-US',
  shell: { ...shell, carryOn: 'Keep going', change: { ...shell.change, colour: 'Change color' } },
  settings: {
    ...settings,
    about: 'These games are fun first. Winning them takes, and teaches, the math and English children learn at school.',
    year: 'Grade',
    hideTooHard: 'Hide games that are too hard for their grade',
    credits: 'Licenses and credits',
    resetDone: 'This game will start again. Colors and faces are kept.',
  },
  bridge: { ...bridge, say: { ...bridge.say, won: ['Hooray!', 'Smash!', 'Castle crushed!', 'Awesome!'] } },
  slash: {
    ...slash,
    about: slash.about.replaceAll('towards', 'toward'),
    say: { ...slash.say, left: (n) => `${n} more to bonk. Try again!` },
  },
  bones: { ...bones, say: { ...bones.say, left: (n) => `${n} more to bonk. Try again!` } },
}
