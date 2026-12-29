import { bridge } from './bridge'
import { dig } from './dig'
import { knight } from './knight'
import { site } from './site'
import { wizard } from './wizard'

/** British English. Each game's words are in a file of their own. */
export const enGB = { ...site, bridge, dig, knight, wizard }

export type Locale = typeof enGB
