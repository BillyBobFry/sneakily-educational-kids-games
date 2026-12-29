# Sneakily educational kids' games

Free browser games that are fun first, and happen to run on maths and English. No ads, no accounts, no tracking.

The thinking behind the project is in the [product specification](docs/product-spec.md).

## Games

- **Knight Bridge** (prototype): lead your knights through the best gates, fight off the goblins, then storm the castle. Covers Year 1 adding, taking away and doubling.

## Running it

You need [Node.js](https://nodejs.org) 22 or later.

```sh
npm install
npm run dev      # also prints an address for phones on the same Wi-Fi
npm test
npm run build    # creates a static site in dist/
```

## Finding your way around

| Path | What's there |
| --- | --- |
| `src/curriculum/` | What is taught, in what order. Add a curriculum here and it appears in the settings. |
| `src/locale/` | All words, written and spoken |
| `src/games/bridge/level.ts` | The rules and level generator for Knight Bridge, with tests beside it |
| `src/games/bridge/art/` | Loading and drawing characters and scenery |
| `src/games/bridge/` | The rest of Knight Bridge: movement, effects and screens |
| `art/blender/` | Python scripts that model, paint, rig and animate everything in the original art set |
| `art/kaykit/` | Scripts that prepare the free art set |
| `public/art/` | What those scripts produce |

## Art

There are two sets of art while we decide between them. `npm run dev` has a switch for them on the title screen, and a close-up viewer.

- **Original:** made from scratch by the scripts in `art/blender/`.
- **Free set:** characters and buildings from [KayKit](https://kaylousberg.com) by Kay Lousberg, which are free for any use ([CC0](https://creativecommons.org/publicdomain/zero/1.0/)). The swords, helmets, shields and other equipment are our own, from `art/blender/gear.py`.

The finished models are in the repository, so you only need these to change them. The Blender scripts need Python and `pip install bpy pillow`:

```sh
python art/blender/knight.py     # also goblin.py, ogre.py and world.py
DRAFT=1 python art/blender/knight.py     # rougher pictures, but much faster
```

Afterwards, run `node art/slim.mjs` to make the models smaller to download.

For the free set, download the KayKit Adventurers, Skeletons, Medieval Hexagon and Dungeon Remastered packs into one folder:

```sh
node art/kaykit/characters.mjs path/to/folder
node art/kaykit/world.mjs path/to/folder
python art/blender/gear_kaykit.py     # run this after characters.mjs
```
