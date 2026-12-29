import { sfx } from '../audio'
import { roundButton, setSwatch } from '../ui/buttons'
import type { IconName } from '../ui/icons'

/** One thing a player can change about how they look. */
export interface Choice {
  id: string
  icon: IconName
  label: string
  /** Everything they can pick from now. The button only appears once there's something to swap. */
  options: () => readonly number[]
  chosen: () => number
  choose: (option: number) => void
  /** What each option looks like, for icons that show a colour. */
  swatches?: readonly string[]
}

/** The buttons above Play for dressing up. Each press puts on the next thing they have. */
export function createWardrobe(choices: Choice[], onChange: () => void) {
  const made = choices.map((choice) => ({
    choice,
    button: roundButton({
      id: choice.id,
      icon: choice.icon,
      label: choice.label,
      onPress: () => {
        const options = choice.options()
        choice.choose(options[(options.indexOf(choice.chosen()) + 1) % options.length])
        onChange()
        show()
        sfx.pick()
      },
    }),
  }))
  /** Call this when they may have won something new. */
  const show = () => {
    for (const { choice, button } of made) {
      button.hidden = choice.options().length < 2
      if (choice.swatches) setSwatch(button, choice.swatches[choice.chosen() % choice.swatches.length])
    }
  }
  show()
  return { buttons: made.map(({ button }) => button), show }
}

/** The first so many options. */
export const upTo = (n: number) => Array.from({ length: n }, (_, i) => i)
