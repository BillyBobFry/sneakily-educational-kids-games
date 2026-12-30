# UI Kit

The parts that make every game work the same way round the edges. The rules behind them are in [`ux-principles.md`](ux-principles.md).

See every control in every state at `/ui-kit.html`, when running the site or on any deployed version.

The kit is the innermost layer, so it uses nothing else in the project. Words come in from outside. Controls are plain functions that return page elements, with no framework.

The screens around a game are in `src/shell/`, which is built from the kit. [Building a game](../building-a-game.md) explains how they fit together.

## Controls

| Control | Use it for |
| --- | --- |
| `bigButton` | The one thing to do next. At most one on a screen (UX-12). |
| `hearEveryTap` | Not a control, but added to a button that’s pressed in the middle of dragging things. Chrome loses a tap that comes straight after a drag, and this catches it. |
| `roundButton` | Everything else a child can press |
| `pillButton` | A short fact that can sometimes be pressed, such as the level |
| `tileButton` | One of a grid of choices, open or locked |
| `letterButton` | One letter to choose. All look alike until one is chosen or spent (UX-209). |
| `textButton` | Buttons in dialogs: `main` finishes, `quiet` is anything else |
| `sureButton` | Deleting something. It asks twice on the button itself, then says what happened (UX-15). If deleting draws the page again, call `sayDone` on the new button. |
| `createDialog` | Any panel over a page. It always has a close button in its top right corner, which stays there while the rest scrolls. A long one can also have a `done` button at the end. For half a second after a tap closes it, another tap in the same spot does nothing, so a double tap can’t press what was behind. |
| `selectField`, `checkField`, `newTabLink` | Grown-ups' settings only. A field can have a note under it, and a check that does nothing for now says why. |
| `foldRow` | Grown-ups' settings only. A row that opens to show more, with one fact always in view |
| `wordmark`, `banner` | A game's name, and words on top of a game |
| `pictureCard` | A game to choose on the front page |
| `wordTiles` | A short word, with the letter that the player is changing in gold. `madeUp` makes it wobble, with a note that it isn't a real word |
| `sumBoard` | What the player has just worked out, with how far off it was, on top of a game |
| `sumPicture` | A sum drawn with the shapes that numbers have in the game, for showing how to play. An empty shield still needs somebody |
| `pointer` | A big bouncing arrow over what to press next, with a word on it. Only for showing how to play, or for a player who has stopped (UX-25) |
| `thought` | A picture of what somebody in the game needs |
| `goalBadge`, `starRow`, `progressBar` | What to aim for, how it went, and loading |
| `icon` | Every pictogram, from `icons.ts` |

## Styles

- Colours, sizes and shapes are in `src/ui/tokens.css`. Use those names, and add one if it's missing.
- Classes start with `ui-` in the kit, `shell-` in the shell, and the game's name in a game.
- A game's stylesheet never mentions a `ui-` class.

## Changing the kit

1. Check that an existing control won't do.
2. Add it to `src/ui/`, with its sizes, states and reduced motion.
3. Add every state to `src/ui-kit.ts`, and a line to the table above.
4. Look at it at the sizes in UX-38.

`npm test` checks that games make no controls or icons of their own, that English text has no em dashes or emoji, and that the main text colours have enough contrast (`src/ui/rules.test.ts`).
