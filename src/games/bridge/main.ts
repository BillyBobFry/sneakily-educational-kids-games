import { loadFont } from '../../shell/font'
import '../../shell/styles'
import { startBridge } from './ui'

// Gate labels are drawn onto textures, so the font has to be ready first.
void loadFont().then(() => startBridge(document.querySelector('#app')!))
