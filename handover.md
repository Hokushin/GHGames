# Puzzle Island: handover

Status on 23 December 2026, at commit `2ca1955`.

## Where it stands

Puzzle Island is a browser game: a 3D island you explore as a cat or dog, where each town is a different game. All
eight plots have a finished, playable town. All 23 rule tests pass and the production build works.

The code is in a public GitHub repository, https://github.com/Hokushin/GHGames. Every push to `main`
publishes the game to https://hokushin.github.io/GHGames/, once **Settings > Pages > Source** is set to **GitHub
Actions**. It has not been tried on a real phone.

## Running it

From `G:\LLM\GHGames`:

| Command | What it does |
|---|---|
| `npm run dev` | Development version at http://localhost:5173, updates as you edit |
| `npm run phone` | Builds the game and serves it to phones on the same network, at the "Network" address it prints |
| `npm test` | Tests the game rules |
| `npm run build` | Type-checks, then writes the version to publish into `dist/` |

- Vite allows one development server per project. If `npm run dev` complains that another is running, use that one or
  stop it first. `npm run phone` is not affected.
- `npm run phone` serves a finished build. Restart it to pick up changes. Anyone on the network can open the game
  while it runs.
- Built with Node 26.15, three.js 0.188, TypeScript 7.1 and Vite 8.4. There are no other dependencies.

## What is in it

| Slot | Town | Game | Notes |
|---|---|---|---|
| 0 | Retro Town | Classic Snake | Grid Snake on an old green screen; speeds up as you eat |
| 1 | Sudoku Town | Sudoku | Three levels, one solution each, pencil notes |
| 2 | 2048 Town | 2048 | Continues past 2048 |
| 3 | Fruit Town | Fruit Merge | Switch between fruit and 11 dinosaurs |
| 4 | Word Town | Word Guess | Unlimited rounds, win and streak stats |
| 5 | Block Town | Block Puzzle | Combo scoring |
| 6 | Mine Town | Minesweeper | Three levels, first dig is always safe |
| 7 | Snake Town | Snake Arena | 11 computer rivals, no online play |

- **Controls:** keyboard and mouse, or an on-screen joystick with Run and Jump buttons. The touch controls appear
  when a finger is used and hide when a mouse is.
- **Sound:** effects, nature sounds and music are all generated in code. Music (N) and sounds (M) switch separately.
- **Saves:** kept in the browser's `localStorage`, under keys starting with `island:`. Best scores and unfinished games
  are saved, except that every run of either Snake game starts fresh. Clearing browser data erases them.

## Finding your way around the code

| Path | Contents |
|---|---|
| `src/main.ts` | Sets up the scene and runs the main loop |
| `src/ui.ts` | Minimap, prompts, start screen and the window games open in |
| `src/pet.ts`, `src/player.ts` | The cat and dog models; movement |
| `src/input.ts`, `src/touch-controls.ts`, `src/follow-camera.ts` | Keyboard, touch and camera |
| `src/sound.ts`, `src/sound-recipes.ts`, `src/music.ts` | Playback, effects and music |
| `src/world/` | Terrain, water, sky, plants, props and island layout |
| `src/towns/` | `index.ts` lists the towns; the theme files hold their buildings |
| `src/games/<game>/` | `logic.ts` has the rules, `index.ts` the screen |
| `tests/` | Rule tests for all eight games |

[README.md](README.md) explains how to add a town and how to make the island bigger. The three.js guides in
`.claude/skills/` are for Claude Code; the game does not use them.

## Decisions so far

- **Pets:** keep the current cat and dog, drawn in code. Kenney's Cube Pets and Quaternius's animals were considered and
  not used. Neither was downloaded.
- **Sound and music:** the generated versions were approved. Free recordings remain an option for the animal voices.
- **Fruit Merge:** fruit and dinosaurs are both kept, with a switch.
- **Names:** the word and block games are called Word Guess and Block Puzzle, to avoid other companies' names.
  `src/storage.ts` moves scores saved under the old names.
- **Git:** commits go to `main` under the name Hokushin, set for this project only. Commits use a GitHub
  no-reply email address, also set for this project only, because the repository is public.

## Not checked yet

- **Real phones.** Touch was tested with simulated fingers at 360×640 and 740×360. Check smoothness, joystick feel,
  Snake steering, and whether sound starts after the first tap. Minesweeper's hard squares are only about 23 pixels
  wide on a small phone.
- **Browsers other than Chromium,** including Safari on iPhone.
- **Island frame rate with all eight towns.** It held 144 fps with three. Since then only drawing time has been measured,
  at about 3 ms per frame on an RTX 3060 Ti.

## Names and licenses

- Check whether the names 2048, Fruit Merge and Snake Arena are safe to use.
- Keep the MIT license notices in `src/games/word-guess/dictionary.ts` and `public/licenses.txt`.

## Suggested next steps

1. Play it on a phone and fix what feels slow, small or awkward.
2. Enlarge the island to 12 plots if you want more towns. The larger size was tried and worked, before the newest art and towns.
3. Check the remaining game names.

Online multiplayer for Snake would need a server, so treat it as a separate project.

## Tips for whoever works on this next

- The browser slows the game to a few frames per second when its window is hidden or minimized. Check that before
  looking for a performance problem.
- Testing in the browser overwrites real scores and saved games. Back up the `island:` keys first and restore them after.
- In development, `window.game` gives access to the scene, player, camera and sound from the browser console.
- The build warns that one file is over 500 kB. Most of that is three.js (168 kB compressed for the whole file), and it
  can be ignored.
