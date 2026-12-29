import '@fontsource/baloo-2/latin-600.css'
import '@fontsource/baloo-2/latin-800.css'
import './ui/tokens.css'
import './ui/kit.css'
import './shell/shell.css'
import { startBridge } from './games/bridge/ui'

// Gate labels are drawn onto textures, so the font has to be ready first.
// If it fails to load, play anyway with a fallback.
Promise.race([
  Promise.all([document.fonts.load('800 40px "Baloo 2"'), document.fonts.load('600 16px "Baloo 2"')]),
  new Promise((resolve) => setTimeout(resolve, 2500)),
])
  .catch(() => {})
  .then(() => startBridge(document.querySelector('#app')!))
