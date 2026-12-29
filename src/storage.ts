/** Something kept in this browser between visits. Nothing is ever sent anywhere. */
export interface Saved<T> {
  readonly data: T
  save(changes: Partial<T>): void
}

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
  const write = () => {
    try {
      localStorage.setItem(key, JSON.stringify(data))
    } catch {
      // Private browsing can block storage. The games still work without it.
    }
  }

  const stored = readSaved(key)
  const data: T = { ...defaults, ...known(stored ?? convert()) }
  if (!stored) write()

  return {
    data,
    save(changes) {
      // Another tab or page may have saved since this one opened, so start from what's there now.
      Object.assign(data, known(readSaved(key)), changes)
      write()
    },
  }
}
