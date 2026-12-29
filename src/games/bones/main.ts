import { loadFont } from '../../shell/font'
import '../../shell/styles'
import { startBones } from './ui'

// Numbers are drawn onto textures, so the font has to be ready first.
void loadFont().then(() => startBones(document.querySelector('#app')!))
