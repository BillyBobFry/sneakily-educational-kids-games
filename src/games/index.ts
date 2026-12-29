import { bridge } from './bridge/info'
import type { GameInfo } from './info'
import { wizard } from './wizard/info'

/** Every game on the front page, in order. */
export const games: GameInfo[] = [bridge, wizard]
