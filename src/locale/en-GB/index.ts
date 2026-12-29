import { bridge } from './bridge'
import { site } from './site'
import { wizard } from './wizard'

/** British English. Each game's words are in a file of their own. */
export const enGB = { ...site, bridge, wizard }

export type Locale = typeof enGB
