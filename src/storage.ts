/** Something kept in this browser between visits. Nothing is ever sent anywhere. */
export interface Saved<T> {
  readonly data: T
  save(changes: Partial<T>): void
  /** Puts everything back to how it began, except the fields named. */
  clear(keep?: readonly (keyof T)[]): void
}

/**
 * Each save carries a random mark, which changes only when it is cleared. A tab
 * that was already open can then tell that what it remembers has been deleted.
 */
const MARK = 'mark'
/** The mark of a save from before there were marks. */
const UNMARKED = ''
const markOf = (save: Record<string, unknown> | null) =>
  save && (typeof save[MARK] === 'string' ? save[MARK] : UNMARKED)

/** Makes each store on this page forget what it remembers. */
const forgetters = new Set<() => void>()

export function readSaved(key: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
    return value && typeof value === 'object' ? { ...value } : null
  } catch {
    return null
  }
}

/** `convert` finds a first value when there is nothing under this key yet, such as an older kind of save. */
export function saved<T extends object>(
  key: string,
  defaults: T,
  convert: () => Record<string, unknown> | null = () => null,
): Saved<T> {
  // Only fields we know about, in case an older save held something else as well.
  const known = (from: Record<string, unknown> | null) =>
    Object.fromEntries(Object.entries(from ?? {}).filter(([name]) => name in defaults)) as Partial<T>
  const stored = readSaved(key)
  const data: T = { ...defaults, ...known(stored ?? convert()) }
  /** The mark of the save that `data` belongs to, or null if nothing has been saved. */
  let mark = markOf(stored)
  let justCleared = false

  const write = (withMark: string) => {
    try {
      localStorage.setItem(key, JSON.stringify({ ...data, [MARK]: withMark }))
      mark = withMark
    } catch {
      // Private browsing can block storage. The games still work without it.
    }
  }
  const newMark = () => Math.random().toString(36).slice(2)
  if (!stored) write(newMark())

  /** If this was cleared somewhere else, forgets it here too, and says so. */
  const catchUp = () => {
    const now = readSaved(key)
    if (mark === null || markOf(now) === mark) return false
    Object.assign(data, defaults, known(now))
    mark = markOf(now)
    return true
  }
  // Tells an open tab at once, so that it carries on from the beginning.
  globalThis.addEventListener?.('storage', (event) => {
    if (event.key === key || event.key === null) catchUp()
  })
  forgetters.add(() => {
    Object.assign(data, defaults)
    mark = null
  })

  return {
    data,
    save(changes) {
      // These changes were worked out from progress that has been deleted, and so
      // is anything else saved in the same breath, such as the level after a win.
      if (catchUp()) {
        justCleared = true
        queueMicrotask(() => (justCleared = false))
      }
      if (justCleared) return
      // Another tab or page may have saved since this one opened, so start from what's there now.
      const now = readSaved(key)
      Object.assign(data, known(now), changes)
      write(markOf(now) ?? newMark())
    },
    clear(keep = []) {
      const latest: T = { ...data, ...known(readSaved(key)) }
      Object.assign(data, defaults, Object.fromEntries(keep.map((name) => [name, latest[name]])))
      write(newMark())
    },
  }
}

/**
 * Deletes everything the site has saved on this device: every game and every
 * setting. This page's own copies go back to the beginning too, but anything
 * already drawn from them needs drawing again.
 */
export function deleteEverything() {
  try {
    localStorage.clear()
  } catch {
    // If storage is blocked, there is nothing saved to delete.
  }
  for (const forget of forgetters) forget()
}
