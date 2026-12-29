/** Waits for the font, but not for long. If it fails to load, a fallback will do. */
export const loadFont = () =>
  Promise.race([
    Promise.all([document.fonts.load('800 40px "Baloo 2"'), document.fonts.load('600 16px "Baloo 2"')]),
    new Promise((resolve) => setTimeout(resolve, 2500)),
  ]).catch(() => {})
