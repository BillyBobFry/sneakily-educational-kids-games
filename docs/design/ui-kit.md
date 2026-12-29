# UI Kit

The parts that make every game work the same way round the edges. The rules behind them are in [`ux-principles.md`](ux-principles.md).

See every control in every state at `/ui-kit.html`, when running the site or on any deployed version.

## Three layers

| Folder | What it holds | What it may use |
| --- | --- | --- |
| `src/ui/` | Single controls: buttons, dialogs, fields, stars, icons | Nothing else in the project. Words come in from outside. |
| `src/shell/` | Whole screens around a game: title, top bar, result, level picker, settings, loading | `ui/`, plus progress, levels, sound and the locale |
| `src/games/<name>/` | The game itself | Both of the above |

They are plain functions that return page elements. There is no framework, because the shell is small and each game draws its own world.

## Adding a game

```ts
const shell = createShell(root, { name, about, goalIcon, loadingIcon, extras, toTitle, play, next, retry })
shell.world.append(canvas)            // the game draws here
await shell.load(loadEverything)      // the loading screen, with a retry button
shell.loaded()

shell.showTitle()
shell.showPlaying()
shell.setGoal('12', 'The castle needs 12')
shell.showResult({ won, heading, stars, picture, levelUp })
```

`extras` are the game's own buttons above Play, made with `roundButton`. After a loss, `picture` shows what was missing (UX-202).

The game decides when to show the result, so that its own ending can finish first. Everything else (levels, settings, sound, focus and keyboard) is the shell's job.

## Controls

| Control | Use it for |
| --- | --- |
| `bigButton` | The one thing to do next. At most one on a screen (UX-12). |
| `roundButton` | Everything else a child can press |
| `pillButton` | A short fact that can sometimes be pressed, such as the level |
| `tileButton` | One of a grid of choices, open or locked |
| `textButton` | Buttons in dialogs: `main` finishes, `quiet` is anything else |
| `createDialog` | Any panel over a game |
| `selectField`, `checkField`, `newTabLink` | Grown-ups' settings only |
| `wordmark`, `banner` | A game's name, and words on top of a game |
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
