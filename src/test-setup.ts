/** Node has a browser language of its own, which depends on the computer. Tests start in British English. */
Object.defineProperty(globalThis, 'navigator', {
  value: { language: 'en-GB' },
  configurable: true,
  writable: true,
})
