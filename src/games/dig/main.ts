import { loadFont } from '../../shell/font'
import '../../shell/styles'
import { startDig } from './ui'

// Comic-book words are drawn onto textures, so the font has to be ready first.
void loadFont().then(() => startDig(document.querySelector('#app')!))
