import { bones } from './bones'
import { bridge } from './bridge'
import { site } from './site'
import { slash } from './slash'
import { wizard } from './wizard'

/** British English. Each game's words are in a file of their own. */
export const enGB = { ...site, bones, bridge, slash, wizard }

export type Locale = typeof enGB
