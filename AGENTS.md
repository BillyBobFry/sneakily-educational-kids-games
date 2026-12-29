# AGENTS.md

A website of free browser games for children aged around 6. The games are fun first, and quietly teach maths and English. TypeScript, Vite and Three.js, with no server.

Read the file that matches the task before starting, and follow it.

| When | Read |
| --- | --- |
| Deciding what a game does, or adding one | `docs/product-spec.md` |
| Changing anything a player or grown-up sees, hears or presses | `docs/design/ux-principles.md` |
| Adding or changing a button, dialog, icon, colour or screen | `docs/design/ui-kit.md` |
| Changing characters or scenery | `README.md`, Art |

## Commands

- `npm run dev`: run it locally. The UI Kit is at `/ui-kit.html`.
- `npm test` and `npm run build`: both must pass before pushing. Vercel runs both, and `main` goes live.

## Rules

- **No guns, in any game.** Swords, arrows and cartoon bonking are welcome.
- **The learning is the mechanic.** Never add a question that interrupts play.
- **Nothing that tracks, advertises or needs an account.** No analytics, and no fonts, scripts or images from other sites.
- **This repository is public.** Never add anything about a real child or family.
- **Controls come from `src/ui/`, and the screens around a game from `src/shell/`** (UX-37).
- **Every word comes from `src/locale/`** (UX-32).
- **Keep saved progress working.** Never rename the storage key or a saved field without converting old saves.
- **Only add art, sound or fonts with a licence that allows it,** and record it in `public/licences.txt`.
- A change that adds or alters a UX rule or a kit control updates its document in the same change.

## Checking your work

- Play it in a browser at the sizes in UX-38. Tests can't tell you whether it's fun or looks right.
- Level rules live apart from graphics, so test them with many random levels, as `src/games/bridge/level.test.ts` does.
