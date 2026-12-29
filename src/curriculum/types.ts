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

/** A year at school. Each subject has steps of its own, from easiest to hardest, and any game can use them. */
export interface Stage {
  id: string
  label: string
  numbers: NumberStep[]
  words: WordStep[]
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
