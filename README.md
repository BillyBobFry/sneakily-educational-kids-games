# Sneakily educational kids' games

Free browser games that are fun first, and happen to run on maths and English. No ads, no accounts, no tracking.

The thinking behind the project is in the [product specification](docs/product-spec.md), and how it should feel to use is in the [UX principles](docs/design/ux-principles.md).

## Games

- **Knight Bridge** (prototype): lead your knights through the best gates, fight off the skeletons, then storm the castle. Covers Year 1 adding, taking away and doubling.

## Running it

You need [Node.js](https://nodejs.org) 22 or later.

```sh
npm install
npm run dev      # also prints an address for phones on the same Wi-Fi
npm test
npm run build    # creates a static site in dist/
```

## Putting it online

The site is hosted on [Vercel](https://vercel.com), set up by [`vercel.json`](vercel.json). Every change to `main` is tested and built, then goes live if everything passes. Other branches get a preview link of their own.

## Finding your way around

| Path | What's there |
| --- | --- |
| `src/curriculum/` | What is taught, in what order. Add a curriculum here and it appears in the settings. |
| `src/locale/` | All words, written and spoken |
| `src/ui/` | The UI Kit: every button, dialog and icon. See them all at `/ui-kit.html` |
| `src/shell/` | The screens around every game: title, top bar, result, levels and grown-ups' settings |
| `src/home/` | The front page, for choosing a game |
| `src/games/index.ts` | The list of games. [How to add one](docs/design/ui-kit.md#adding-a-game) |
| `src/games/bridge/level.ts` | The rules and level generator for Knight Bridge, with tests beside it |
| `src/games/bridge/art/` | Loading and drawing characters and scenery |
| `src/games/bridge/` | The rest of Knight Bridge: movement, effects and controls |
| `art/blender/` | Python scripts that model our own swords, helmets, shields and other equipment |
| `art/kaykit/` | Scripts that prepare the KayKit characters and build the scenery |
| `public/art/` | What those scripts produce |

## Art

The characters and buildings are from [KayKit](https://kaylousberg.com) by Kay Lousberg, rearranged and recoloured. The swords, helmets, shields, tabards and other equipment are our own.

The finished models are in the repository, so you only need this to change them. Download the free KayKit Adventurers, Skeletons, Medieval Hexagon and Dungeon Remastered packs into one folder, run `pip install bpy pillow`, and then:

```sh
node art/kaykit/characters.mjs path/to/folder
node art/kaykit/world.mjs path/to/folder
python art/blender/gear_kaykit.py     # after characters.mjs
node art/slim.mjs                     # last: makes the models smaller to download
```

## Licences

| What | Licence |
| --- | --- |
| Code | [GNU AGPL](LICENSE), version 3 or later |
| Our equipment models (`public/art/kaykit/gear.glb`) | [Creative Commons BY-SA 4.0](art/LICENSE-CC-BY-SA-4.0.txt) |
| KayKit characters and scenery (everything else in `public/art/`) | [CC0](https://creativecommons.org/publicdomain/zero/1.0/), free for any use |

Copyright © 2026 BillyBobFry. In short, you can use, change and share all of this, but if you share or host a changed version you must make its source available under the same terms.

The licences of the other software and fonts included in the game are in [`public/licences.txt`](public/licences.txt).
