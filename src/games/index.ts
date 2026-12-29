import { bones } from './bones/info'
import { bridge } from './bridge/info'
import type { GameInfo } from './info'
import { slash } from './slash/info'
import { wizard } from './wizard/info'

/** Every game on the front page, in order. */
export const games: GameInfo[] = [bridge, slash, bones, wizard]
