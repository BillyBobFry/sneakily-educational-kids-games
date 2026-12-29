import { loadFont } from '../../shell/font'
import '../../shell/styles'
import { startWizard } from './ui'

// Comic-book words are drawn onto textures, so the font has to be ready first.
void loadFont().then(() => startWizard(document.querySelector('#app')!))
