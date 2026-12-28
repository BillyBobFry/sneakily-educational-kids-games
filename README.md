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
| `src/games/bridge/` | The rest of Knight Bridge: graphics, movement and screens |
