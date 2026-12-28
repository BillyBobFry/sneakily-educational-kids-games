/** Settings and progress, kept only in this browser. */
export interface Progress {
  curriculum: string
  /** Position along the curriculum's steps. The whole part is the current step. */
  skill: number
  /** A step id chosen by a grown-up, or null to adjust automatically. */
  fixedStep: string | null
  wins: number
  hat: number
  sound: boolean
  voice: boolean
}

const KEY = 'bridge-bunch'

const defaults: Progress = {
  curriculum: 'england',
  skill: 0,
  fixedStep: null,
  wins: 0,
  hat: 0,
  sound: true,
  voice: true,
}

function load(): Progress {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return { ...defaults }
  }
}

export const progress = load()

export function save(changes: Partial<Progress> = {}) {
  Object.assign(progress, changes)
  try {
    localStorage.setItem(KEY, JSON.stringify(progress))
  } catch {
    // Private browsing can block storage. The game still works without it.
  }
}

export function resetProgress() {
  save({ skill: 0, fixedStep: null, wins: 0, hat: 0 })
}
