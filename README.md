# Puzzle Island

A 3D island you explore as a cat or dog. Each town is a different game.

```
npm install
npm run dev      # play at http://localhost:5173
npm run phone    # also play from a phone on the same Wi-Fi, at the "Network" address it prints
npm test         # game rules
npm run build    # production files in dist/
```

## Publishing

Every push to `main` runs `.github/workflows/pages.yml`, which tests and builds the game and publishes it to
https://hokushin.github.io/GHGames/. This needs **Settings > Pages > Source** set to **GitHub Actions** once.

## Adding a town

The island has 8 plots. Any plot without a town shows a "coming soon" site.

1. **Make the game.** Create `src/games/<your-game>/index.ts` exporting `mount(root)`. It builds the game inside
   `root` and returns a function that stops it (timers, animation frames, window listeners). `src/games/panel.ts` has
   a score bar, best-score saving, a result card and a sharp canvas. Keep the rules in a separate `logic.ts` so they
   can be tested in `tests/`.
2. **Design the town.** Add a `build...Town` function to `src/towns/themes.ts`. Coordinates are relative to the town:
   the portal is at the center and +Z faces the visitor's arrival.
3. **Register it.** Add an entry to `TOWNS` in `src/towns/index.ts` with a free `slot`. The arch, portal, minimap
   marker, prompt and saved best score come from that entry.

All 8 slots are in use, so a new town needs a bigger island first.

## Making the island bigger

Raise `SLOT_COUNT` and `RING_RADIUS` together in `src/world/layout.ts` (12 and 108 work well). The coast, hills, paths,
trees and minimap adapt. Slots are spread evenly around the ring, so towns move; the player starts out facing the
middle slot (`SLOT_COUNT / 2`), and `slot` numbers in `TOWNS` can be adjusted to match.

## Sound

All effects and music are generated in the browser, so there are no audio files. Effects are described in
`src/sound-recipes.ts` and played with `sound.play("name")`; `src/music.ts` composes the background music.

## Credits

`src/games/word-guess/dictionary.ts` is derived from
[an-array-of-english-words](https://github.com/words/an-array-of-english-words) (MIT). The build drops license comments, so the notices for it and
three.js are published in `public/licenses.txt`.
