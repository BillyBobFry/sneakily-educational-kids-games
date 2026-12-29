import { bridge } from './bridge'
import { dig } from './dig'
import { knight } from './knight'
import { site } from './site'
import { slash } from './slash'
import { wizard } from './wizard'

/** British English. Each game's words are in a file of their own. */
export const enGB = { ...site, bridge, dig, knight, slash, wizard }

export type Locale = typeof enGB
