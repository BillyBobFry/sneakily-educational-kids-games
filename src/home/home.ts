import { games } from '../games'
import { isHidden } from '../games/info'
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
    const cards = el('nav', { class: 'home-games' })
    const showGames = () =>
      cards.replaceChildren(
        ...games
          .filter((game) => !isHidden(game))
          .map(({ id, picture, name }) => pictureCard({ href: id, picture, name: name(t) })),
      )
    showGames()
    const grownUps = createGrownUps(t, games, {
      // The words may be in a different language now, so start afresh and carry on.
      onCurriculum: (deleted) => show().open(deleted),
      onSound: sound.show,
      onGames: showGames,
    })
    root.replaceChildren(
      el('main', { class: 'home' }, wordmark(t.home.chooseGame), cards),
      el(
        'header',
        { class: 'shell-top' },
        roundButton({ id: 'settings', icon: 'settings', label: t.settings.title, onPress: () => grownUps.open() }),
        sound.element,
      ),
      grownUps.element,
    )
    return grownUps
  }
  show()
}
