/** The kinds of choice a player can face. Each one practises a specific skill. */
export type SkillId =
  | 'compare-pictures' // which group of dots is bigger?
  | 'compare-adds' // +3 or +5?
  | 'add-or-take' // +2 or −4?
  | 'compare-takes' // −2 or −5? (smaller is better)
  | 'fight-fewer' // which group of skeletons is smaller?
  | 'fight-to-rescue' // fight 2 to free 5, or +4?
  | 'add-in-steps' // +2 then +3, or +4?
  | 'add-then-take' // +6 then −3, or +2?
  | 'double-or-add' // double, or +4? (depends on how many you have)
  | 'add-tens' // +20 then −3, or +15?

/** One level of a game about numbers. */
export interface NumberStep {
  id: string
  /** Shown to grown-ups only. */
  label: string
  skills: SkillId[]
  /** Smallest and largest starting crowd. */
  start: [number, number]
  /** Largest number shown on a single gate. */
  maxChange: number
  /** The crowd never grows beyond this. */
  maxTotal: number
  /** How many choices there are before the castle. */
  choices: number
  /** How many gangs of skeletons charge at the crowd between choices. */
  ambushes: number
  /** The most skeletons in one fight. */
  maxFight: number
  /**
   * How many choices make the crowd smaller whichever side it takes. One, if it doesn't say. With only
   * small numbers it takes two, or always picking the biggest number would win.
   */
  shrinking?: number
}

/** One level of a game about numbers that add up to a total. */
export interface BondStep {
  id: string
  /** Shown to grown-ups only. */
  label: string
  /** The numbers to make. Each round has just one, and winning moves on to the next. */
  targets: number[]
  /** How many numbers it can take to make one: a pair, or three. Never needs more than this. */
  size: 2 | 3
  /** The biggest number on a skeleton. */
  most: number
  /** How many skeletons have to hit the king. */
  health: number
  /** Seconds between new skeletons, how fast they march, and how many there can be at once. */
  every: number
  speed: number
  crowd: number
  /** With fewer than this, more come at once, so that there are always several to choose from. */
  few: number
}

/** One level of a game about taking away until exactly nothing is left. */
export interface TakeAwayStep {
  id: string
  /** Shown to grown-ups only. */
  label: string
  /** How many places there are for archers. Nobody is hit more times than this. */
  posts: 2 | 3
  /** How many archers there are to choose from. It takes four for two pairs of them to make the same number. */
  archers: number
  /** The smallest and biggest numbers on a gang. */
  from: number
  to: number
  /** How many gangs there are in each wave. An archer goes gold after every wave but the last, which ends with the king. */
  waves: number[]
  /** How far they walk in a second. */
  speed: number
}

/** Which letter of a word changes. */
export type LetterPlace = 'first' | 'last' | 'middle'

/** One level of a game about words. The words themselves belong to the locale. */
export interface WordStep {
  id: string
  /** Shown to grown-ups only. */
  label: string
  change: LetterPlace
}

/** What a level can be about. */
export interface Steps {
  /** Adding, taking away, doubling and comparing. */
  numbers: NumberStep[]
  /** Numbers that add up to a total. */
  bonds: BondStep[]
  /** Taking away until nothing is left. */
  takingAway: TakeAwayStep[]
  words: WordStep[]
}
export type Subject = keyof Steps

/**
 * A year at school, with the steps for each subject from easiest to hardest. A subject
 * can have none. Any game can use them. The steps themselves are in steps.ts, for every country to share.
 */
export interface Stage extends Steps {
  /** Settings are saved by this. Two countries can only share one if the children are the same age. */
  id: string
  label: string
  /** How old the youngest children are when the year starts. This matches it with other countries' years. */
  age: number
}

export interface Curriculum {
  id: string
  label: string
  /** The locale used for words, spelling and voice. */
  locale: string
  /** For grown-ups: why a game has words that aren't real, if this curriculum teaches with them. */
  madeUpWords?: string
  stages: Stage[]
}
