# Building a game

How the project is laid out so that each new game is mostly new ideas, not new plumbing.

What a game should be like is in the [product specification](product-spec.md) and the [UX principles](design/ux-principles.md).

## What goes where

| Folder | What it holds | What it may use |
| --- | --- | --- |
| `src/ui/` | The [UI Kit](design/ui-kit.md): single controls | Nothing else in the project |
| `src/shell/` | The screens around every game | The kit, settings, levels, sound and words |
| `src/world/` | The 3D parts any game can use | Nothing about any game, screen or word |
| `src/curriculum/` | What is taught, in what order, by subject | Nothing else |
| `src/locale/<language>/` | Every word, with a file for each game | Types from games |
| `src/games/<name>/` | One game | Everything above, but **never another game** |

`npm run lint` checks these rules. When two games need the same thing, move it to `src/world/`, `src/shell/` or `src/ui/`. Don't copy it, and don't import it from the other game.

To let a player steer someone by holding, tapping or using the arrow keys, use `steerWith` from `src/shell/steer.ts`.

## What's in `src/world/`

| File | What it does |
| --- | --- |
| `art.ts` | The catalogue of all the art. A game names what it needs, and only that is downloaded. |
| `stage.ts` | The canvas, camera, sharpness on slow phones, pictures of models, and the loop that runs the game |
| `outdoors.ts` | Sky, sun, sea, foam and clouds, in several colour themes |
| `figure.ts` | One character: where it is, what it wears and what it's doing |
| `props.ts` | Things that aren't characters, one at a time or by the hundred |
| `effects.ts` | Confetti, dust, splashes, sparks and comic-book bangs |
| `actor.ts` | A character in a scene, with whatever it's holding or wearing |
| `island.ts` | A round island with a sandy middle, or a sandy path, and trees behind |
| `label.ts` | A number that floats over somebody's head, in a different shape for each side: circles for skeletons, shields for friends |
| `script.ts` | Scenes written as a story: do this, wait, then do that |
| `skeletons.ts`, `looks.ts`, `badge.ts` | The skeletons' costumes, the player's choices of colour and face, and a number on a shield |

## Adding a game

1. **Words:** add `src/locale/en-GB/<name>.ts`, and list it in the `index.ts` beside it.
2. **Levels:** use the levels for the game's subject. They're all in `src/curriculum/steps.ts`, and each curriculum picks from them for each school year. Every year needs a list for every subject, but it can be empty. Add a subject if the game teaches something new. A child starts at the first level for their school year, so show how to play on `levels.start()`, not on level 1. If all its levels are for older children, the front page hides it unless a grown-up says otherwise.
3. **Progress:** in `src/games/<name>/progress.ts`, use `saved` and `createLevels`. Give it a storage key of its own, and never change that key. Levels are saved by their `id`, so never change an `id` or use it for a different level. Adding, moving and removing levels is safe. To start the game again, use the store's `clear`, not `save`, so that a tab left open can't bring the old progress back. If each level has a prize, use `createBeaten` too.
4. **Description:** in `info.ts`, give its address, picture, name, levels and how to reset it. The front page loads this, so it must not import the game itself.
5. **List it** in `src/games/index.ts`. It then appears on the front page and in the grown-ups' settings.
6. **Page:** add `<id>.html`, copied from `knight-bridge.html`. The build and the browser tests find it by themselves.
7. **Rules:** put them in a file with no graphics, with tests beside it.
8. **The game:** build it on the shell and the world:

```ts
const shell = createShell(root, { game, goalIcon, loadingIcon, extras, toTitle, play, next, retry })
shell.world.append(canvas) // the game draws here

const art = await shell.load((loading) => loadArt({ characters: ['foe'], scenery: ['tools'], things: ['cat'] }, loading))
shell.loaded()
run(game) // calls game.update and game.render for every frame

shell.showTitle()
shell.showPlaying()
shell.setGoal('12', 'The castle needs 12')
shell.showResult({ won, heading, stars, picture, levelUp })
```

`extras` are the game's own buttons above Play. For choosing colours, faces, helmets and the like, use `createWardrobe` from `src/shell/wardrobe.ts`, which only shows a button once there's something to swap. After a loss, `picture` shows what was missing (UX-202).

If taking too long can lose, set `hurries: true` for a pause button (UX-215). Then skip `game.update` and ignore keys and fingers while `shell.paused()`.

The game decides when to show the result, so that its own ending can finish first. Everything else (levels, settings, sound, focus and keyboard) is the shell's job.

## Adding a country or a language

1. **Curriculum:** add a file to `src/curriculum/`, and list it in `index.ts`. It says what is taught in each school year and in which order, and which language to use. Give each year the age that children start it, because years are matched by age when somebody changes curriculum: Kindergarten in the USA is Year 1 in England. Anything about a country's schools goes here, not with the words.
   - **Pick its levels from `steps.ts`**, which every country shares. Use one that's there if it fits, whatever its name says, so that a child who changes curriculum keeps their place and their prizes. Add a new one if not, and never change what an old one teaches to suit another country.
   - **Give every level a year**, in the same order as `steps.ts`, so that nobody loses one by changing country. The tests check this, and play every level.
2. **Language:** copy `src/locale/en-GB/`, and list it in `src/locale/index.ts`. TypeScript points out anything missing. For another kind of English, write only what differs, as `src/locale/en-US/` does. The tests find spellings from another country, using a dictionary for each, so add its own to `src/test-dictionaries.ts`. They can't find words that are spelled right but not used there, such as "towards" in the USA, so add those to the list in `src/ui/rules.test.ts`.
3. **Words in Word Wizard:** choose new ones, don't translate. Each problem names what it looks like, and each real word names the scene it plays, so the same art works in any language. The words can be any length.

## Adding art

| Folder in `public/art/` | What it holds |
| --- | --- |
| `characters/` | Anyone who moves: `<name>.glb`, its colours in `<name>.webp`, and any extra equipment in `<name>-gear.glb` |
| `scenery/` | Sets of scenery, such as everything for the bridge |
| `things/` | Single objects, one to a file, such as `cat.glb`. Any game can use them. |

Add characters and scenery to the catalogue in `src/world/art.ts`. Things need no entry. The name of a thing is the word for it. The scripts that make the art are in `art/`, and [README.md](../README.md#art) says how to run them.
