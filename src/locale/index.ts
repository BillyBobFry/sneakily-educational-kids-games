import { enGB, type Locale } from './en-GB'
import { enUS } from './en-US'

export const locales: Record<string, Locale> = { 'en-GB': enGB, 'en-US': enUS }

export function getLocale(id: string): Locale {
  return locales[id] ?? enGB
}

export type { Locale }
