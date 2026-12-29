import { bridge } from './bridge'
import { site } from './site'

/** British English. Each game's words are in a file of their own. */
export const enGB = { ...site, bridge }

export type Locale = typeof enGB
