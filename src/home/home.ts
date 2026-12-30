import { games } from '../games'
import { createGrownUps } from '../shell/grown-ups'
import { soundButton, speakLocale, startPage } from '../shell/page'
import { roundButton } from '../ui/buttons'
import { pictureCard, wordmark } from '../ui/display'
import { el } from '../ui/dom'
import './home.css'

/** The front page: a picture of each game to choose from, and the grown-ups' settings. */
export function startHome(root: HTMLElement) {
  startPage(root)
  const show = () => {
    const t = speakLocale((words) => words.home.pageTitle)
    const sound = soundButton(t)
    const grownUps = createGrownUps(t, games, {
      // The words may be in a different language now, so start afresh and carry on.
      onCurriculum: () => show().open(),
      onSound: sound.show,
    })
    root.replaceChildren(
      el(
        'main',
        { class: 'home' },
        wordmark(t.home.chooseGame),
        el(
          'nav',
          { class: 'home-games' },
          ...games.map(({ id, picture, name }) => pictureCard({ href: id, picture, name: name(t) })),
        ),
      ),
      el(
        'header',
        { class: 'shell-top' },
        roundButton({ id: 'settings', icon: 'settings', label: t.settings.title, onPress: grownUps.open }),
        sound.element,
      ),
      grownUps.element,
    )
    return grownUps
  }
  show()
}
