import { loadFont } from '../../shell/font'
import '../../shell/styles'
import { startKnight } from './ui'

// Comic-book words are drawn onto textures, so the font has to be ready first.
void loadFont().then(() => startKnight(document.querySelector('#app')!))
