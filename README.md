# Sneakily educational kids' games

Free browser games that are fun first, and happen to run on maths and English. No ads, no accounts, no tracking.

The thinking behind the project is in the [product specification](docs/product-spec.md), and how it should feel to use is in the [UX principles](docs/design/ux-principles.md).

## Games

- **Knight Bridge** (prototype): lead your knights through the best gates, fight off the skeletons, then storm the castle. Covers adding, taking away and doubling, from Reception to Year 2.
- **Skeleton Slash** (first version): slash through skeletons whose numbers add up to the king's number. Covers number bonds from 3 to 20, then adding three numbers.
- **Stop the Bones** (first version): tower defence. Choose the archers whose numbers take each gang of skeletons to exactly nothing. Covers taking away and number bonds within 10, then 20.
- **Word Wizard** (first version): change one letter of a word to change the world, and get past the skeletons to their king. Covers reading and spelling three-letter words.

## Running it

You need [Node.js](https://nodejs.org) 22 or later.

```sh
npm install
npm run dev      # also prints an address for phones on the same Wi-Fi
npm run lint     # and `npm run format` to tidy up
npm test
npm run build    # creates a static site in dist/
npm run test:browser   # opens every game in a real browser
```

## Putting it online

The site is hosted on [Vercel](https://vercel.com), set up by [`vercel.json`](vercel.json). Every change to `main` is tested and built, then goes live if everything passes. Other branches get a preview link of their own.

Changes reach `main` through pull requests, which GitHub only merges once [its checks](.github/workflows/checks.yml) pass. [Shipping a change](docs/shipping-a-change.md) explains how they are reviewed.

## Finding your way around

| Path | What's there |
| --- | --- |
| `src/curriculum/` | What is taught, in what order. Every level is in `steps.ts`, and each country (the four countries of the UK, and the USA, so far) picks from them. Add a curriculum here and it appears in the settings. |
| `src/locale/` | All words, written and spoken |
| `src/ui/` | The UI Kit: every button, dialog and icon. See them all at `/ui-kit.html` |
| `src/shell/` | The screens around every game: title, top bar, result, levels and grown-ups' settings |
| `src/home/` | The front page, for choosing a game |
| `src/world/` | The 3D parts any game can use: characters, scenery, sky, sea and effects |
| `src/games/` | The games, each in a folder of its own |
| `art/blender/` | Python scripts that model our own objects and equipment |
| `art/kaykit/` | Scripts that prepare the KayKit characters and build the scenery |
| `public/art/` | What those scripts produce |

[Building a game](docs/building-a-game.md) explains how these fit together, and how to add a game.

## Art

The characters and buildings are from [KayKit](https://kaylousberg.com) by Kay Lousberg, rearranged and recoloured. The swords, helmets, shields, tabards and other equipment are our own, and so are the things that words turn into.

The finished models are in the repository, so you only need this to change them. Download the free KayKit Adventurers, Skeletons, Medieval Hexagon and Dungeon Remastered packs into one folder, run `pip install bpy pillow`, and then:

```sh
node art/kaykit/characters.mjs path/to/folder
node art/kaykit/bridge.mjs path/to/folder
node art/kaykit/forest.mjs path/to/folder
python art/blender/gear_kaykit.py     # after characters.mjs
python art/blender/things.py          # or name the ones you want, such as cat hat
node art/slim.mjs                     # last: makes the models smaller to download
```

## Licences

| What | Licence |
| --- | --- |
| Code | [GNU AGPL](LICENSE), version 3 or later |
| Our own models (`*-gear.glb`, `scenery/tools.glb` and `things/` in `public/art/`) | [Creative Commons BY-SA 4.0](art/LICENSE-CC-BY-SA-4.0.txt) |
| KayKit characters and scenery (everything else in `public/art/`) | [CC0](https://creativecommons.org/publicdomain/zero/1.0/), free for any use |

Copyright © 2026 BillyBobFry. In short, you can use, change and share all of this, but if you share or host a changed version you must make its source available under the same terms.

The licences of the other software and fonts included in the game are in [`public/licences.txt`](public/licences.txt).
