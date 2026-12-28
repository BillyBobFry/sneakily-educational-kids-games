import { enGB, type Locale } from './en-GB'

const locales: Record<string, Locale> = { 'en-GB': enGB }

export function getLocale(id: string): Locale {
  return locales[id] ?? enGB
}

export type { Locale }
