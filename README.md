# The Two Who Judged

A grim, story-driven idle ARPG for mobile, web and desktop. This is the **text prototype**: it tests whether the core loop (expeditions, perk choices, idle progress) is fun before any art exists.

## Run

```sh
npm install
npm run dev        # play at http://localhost:5173
npm test           # simulation tests
npm run build      # typecheck + production build in dist/
```

## Structure

```
src/
  sim/     pure game rules: combat, expeditions, perks, corruption, idle, saves (no UI code)
  data/    content as JSON: perks, enemies, zones
  ui/      React presentation layer
```

The simulation knows nothing about the screen. That keeps it testable, lets the server re-run it to verify idle gains later, and makes the desktop strip mode possible without rewriting rules.

## Adding content

- New perk: add an entry to `src/data/perks.json`. `source` is `vael`, `gods` or `haros`; positive `corruption` pushes toward the fallen path.
- New enemy or zone: edit `src/data/enemies.json` / `src/data/zones.json`. The last stage of a zone is its boss.
- `npm test` checks that every reference in the data is valid.
