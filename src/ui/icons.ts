/**
 * Every pictogram on the site, drawn on a 24 by 24 grid. Icons follow the text
 * colour, except `colour`, `face` and `wizard`, which show a choice in `--swatch`.
 */
const paths = {
  play: '<path d="M7 4.6v14.8c0 1 1.1 1.6 2 1.1l11.5-7.4c.8-.5.8-1.7 0-2.2L9 3.5c-.9-.5-2 .1-2 1.1z" fill="currentColor"/>',
  /** Stops everything until the player is ready. */
  pause:
    '<path d="M8 5.200v13.600M16 5.200v13.600" fill="none" stroke="currentColor" stroke-width="4.600" stroke-linecap="round"/>',
  /** Hurries up something that's already going. */
  faster:
    '<path d="M3 5.4v13.2c0 .9 1 1.400 1.700.9l7.300-5.600v4.700c0 .9 1 1.400 1.700.9l8.200-6.600c.6-.5.6-1.300 0-1.800l-8.200-6.600c-.7-.5-1.700 0-1.700.9v4.700L4.700 4.500C4 4 3 4.500 3 5.400z" fill="currentColor"/>',
  retry:
    '<path d="M19.5 12a7.5 7.5 0 1 1-2.4-5.5M19.8 3v5h-5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
  home: '<path d="M4 11.5 12 4.5l8 7M6.5 10v9h11v-9" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
  helmet:
    '<path d="M4 14.5C4 8.3 7.5 4 12 4s8 4.3 8 10.5V17h-5.5v-3.5h-5V17H4z" fill="currentColor"/><path d="M12 11v8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  sword:
    '<path d="M20.5 3.5 19.8 8 10.5 17.3 6.7 13.5 16 4.2zM4.5 13l6.5 6.5M7.3 16.7 3.8 20.2" fill="currentColor" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  colour:
    '<path d="M4 4h16v7c0 5-3.5 8-8 10-4.5-2-8-5-8-10z" fill="var(--swatch)" stroke="#2b2140" stroke-width="2" stroke-linejoin="round"/>',
  face: '<circle cx="12" cy="12" r="9.5" fill="var(--swatch)" stroke="#2b2140" stroke-width="2"/><circle cx="8.8" cy="10.5" r="1.4" fill="#2b2140"/><circle cx="15.2" cy="10.5" r="1.4" fill="#2b2140"/><path d="M8.5 14.5q3.5 3.2 7 0" fill="none" stroke="#2b2140" stroke-width="1.8" stroke-linecap="round"/>',
  sound:
    '<path d="M4 9.5v5h3.5l5 4v-13l-5 4z" fill="currentColor"/><path d="M16 9a4.2 4.2 0 0 1 0 6M18.5 6.5a7.8 7.8 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  mute: '<path d="M4 9.5v5h3.5l5 4v-13l-5 4z" fill="currentColor"/><path d="m16 9.5 5 5m0-5-5 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  settings:
    '<path d="M4 7h9m5 0h2M4 17h2m5 0h9" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><circle cx="15.5" cy="7" r="2.5" fill="none" stroke="currentColor" stroke-width="2.6"/><circle cx="8.5" cy="17" r="2.5" fill="none" stroke="currentColor" stroke-width="2.6"/>',
  /** Cast a spell. */
  wand: '<path d="M4.6 21.4 2.6 19.4 13.2 8.8l2 2z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="m17 1.6 1.4 3.7 3.9.2-3 2.5 1 3.8-3.3-2.1-3.3 2.1 1-3.8-3-2.5 3.9-.2z" fill="currentColor"/>',
  /** One spell, for counting how many are left. */
  spell:
    '<path d="M12 1.5c.9 6 3.6 8.7 10 10.5-6.4 1.8-9.1 4.5-10 10.5-.9-6-3.6-8.7-10-10.5 6.4-1.8 9.1-4.5 10-10.500z" fill="currentColor"/>',
  wizard:
    '<path d="M12.8 1.8 18 15.500H6z" fill="var(--swatch)" stroke="#2b2140" stroke-width="2" stroke-linejoin="round"/><ellipse cx="12" cy="17" rx="10" ry="3.6" fill="var(--swatch)" stroke="#2b2140" stroke-width="2"/><path d="m11.8 8 .8 1.9 2 .2-1.5 1.3.5 2-1.8-1.1-1.8 1.1.5-2L9 10.100l2-.2z" fill="#ffd23f"/>',
  lock: '<path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.6"/><rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor"/>',
  castle: '<path d="M3 21V6h3.5v2.5h3V6h5v2.5h3V6H21v15h-6.5v-4a2.5 2.5 0 0 0-5 0v4z" fill="currentColor"/>',
  star: '<path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
  hand: '<path d="M9 12V4.7a1.7 1.7 0 0 1 3.4 0V10l5.3 1.1c1.3.3 2.1 1.4 1.9 2.7l-.7 4.7A3 3 0 0 1 16 21h-4.4a3 3 0 0 1-2.4-1.2L5.3 14.6a1.6 1.6 0 0 1 2.3-2.2z" fill="#fff" stroke="#2b2140" stroke-width="1.6" stroke-linejoin="round"/>',
  knight:
    '<path d="M5 21v-9a7 7 0 0 1 14 0v9z" fill="currentColor"/><path d="M7.5 12h9M12 9v8" stroke="#2b2140" stroke-width="2.2" stroke-linecap="round"/>',
  crown:
    '<path d="M3 7.5 7.6 11 12 4.5l4.4 6.5L21 7.5 19.2 17H4.8z" fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M4.8 20.4h14.4" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
  /** Skeletons, for counting how many are still to come. */
  skull:
    '<path d="M12 2.500c-5.200 0-9 3.500-9 8.300 0 3 1.500 5 3.500 6.200v3.500c0 .6.400 1 1 1h9c.6 0 1-.4 1-1V17c2-1.200 3.500-3.200 3.500-6.200 0-4.800-3.800-8.300-9-8.300z" fill="currentColor"/><circle cx="8.300" cy="11.500" r="2.300" fill="#2b2140"/><circle cx="15.700" cy="11.500" r="2.300" fill="#2b2140"/><path d="M12 14.500v1.500M10 18.500v3M14 18.500v3" stroke="#2b2140" stroke-width="1.600" stroke-linecap="round"/>',
  bow: '<path d="M7 3c9 1 13 5 14 14" fill="none" stroke="currentColor" stroke-width="2.800" stroke-linecap="round"/><path d="m7 3 14 14" stroke="currentColor" stroke-width="1.300"/><path d="M4 20 18 6M4 20l.5-4M4 20l4-.5M18.500 5.500l-4.500.8 3.700 3.700z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  /** Points down at something to press. */
  arrow:
    '<path d="M8.500 2.500h7v9h5L12 21.500 3.500 11.500h5z" fill="currentColor" stroke="#2b2140" stroke-width="2.200" stroke-linejoin="round"/>',
  /** Opens to show more underneath. It turns over when open. */
  more: '<path d="m5 9 7 7 7-7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
  close: '<path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/>',
  newTab:
    '<path d="M10 5H5v14h14v-5M14 4h6v6M20 4l-9 9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
}

export type IconName = keyof typeof paths

export const iconNames = Object.keys(paths) as IconName[]

/** Icons are decoration. The control they sit in carries the name (UX-36). */
export function icon(name: IconName): SVGSVGElement {
  const template = document.createElement('template')
  template.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name]}</svg>`
  return template.content.firstElementChild as SVGSVGElement
}
