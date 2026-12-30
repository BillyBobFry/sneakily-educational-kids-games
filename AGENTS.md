# AGENTS.md

A website of free browser games for children aged around 6. The games are fun first, and quietly teach maths and English. TypeScript, Vite and Three.js, with no server.

Read the file that matches the task before starting, and follow it.

| When | Read |
| --- | --- |
| Making any change | `docs/shipping-a-change.md` |
| Deciding what a game does | `docs/product-spec.md` |
| Adding a game, or code or art that games share | `docs/building-a-game.md` |
| Changing anything a player or grown-up sees, hears or presses | `docs/design/ux-principles.md` |
| Adding or changing a button, dialog, icon, colour or screen | `docs/design/ui-kit.md` |
| Changing characters or scenery | `README.md`, Art |

## Commands

- `npm run dev`: run it locally. The UI Kit is at `/ui-kit.html`.
- `npm run lint`, `npm test`, `npm run build` and `npm run test:browser`: all must pass before pushing. GitHub runs them again before anything can merge, and `main` goes live.
- `npm run format`: tidies the code, and fixes what the linter can.

## Rules

- **Every change is reviewed by agents that didn't write it,** then merged through a pull request, as `docs/shipping-a-change.md` says.
- **No guns, in any game.** Swords, arrows and cartoon bonking are welcome.
- **The learning is the mechanic.** Never add a question that interrupts play.
- **Nothing that tracks, advertises or needs an account.** No analytics, and no fonts, scripts or images from other sites.
- **This repository is public.** Never add anything about a real child or family.
- **Games never use each other's code.** Shared 3D parts go in `src/world/`. The linter checks this.
- **Controls come from `src/ui/`, and the screens around a game from `src/shell/`** (UX-37).
- **Every word comes from `src/locale/`** (UX-32).
- **Keep saved progress working.** Never rename a storage key or a saved field without converting old saves.
- **Only add art, sound or fonts with a licence that allows it,** and record it in `public/licences.txt`.
- A change that adds or alters a UX rule or a kit control updates its document in the same change.

## Checking your work

- Play it in a browser at the sizes in UX-38. Tests can't tell you whether it's fun or looks right.
- Level rules live apart from graphics, so test them with many random levels, as `src/games/bridge/level.test.ts` does.
