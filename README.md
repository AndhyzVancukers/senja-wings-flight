# Senja Wings

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/AndhyzVancukers/senja-wings-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/AndhyzVancukers/senja-wings-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

A dusk flight game over the Lantern Isles: nine hand-placed islands, a
lantern-lit home runway, and a cream-and-coral taildragger that stalls,
glides, and lands exactly as gently as you fly her.

## Missions

1. **Lantern Ring Run** — thread 8 lantern rings weaving between the
   isles, then land back home. Par 2:30 for gold.
2. **Island Post Tour** — buzz the beacon over 5 named islands and
   bring the mail home. Par 3:30 for gold.
3. **Free Dusk Flight** — no clock, no cargo, just the last light.

## Flying

| Keys | Action |
| --- | --- |
| W / S or ↑ / ↓ | pitch nose down / up |
| A / D or ← / → | bank left / right |
| Shift / Ctrl | throttle up / down |
| Space | boost (burns extra fuel) |
| B | wheel brakes on the ground |
| C | camera: chase / cockpit / orbit |
| M | mute |
| P or Esc | pause |
| R | restart the sortie |

Mouse-drag also steers. Take off with Shift for full throttle, pull S
at about 65 kt, follow the gold arrow, and flare wings-level under
150 kt to land. Fuel, hull, stall warning, compass ribbon, attitude
ball and a chart of the isles are all on the HUD.

## Run it

No build step, no network requests: plain HTML, CSS and ES modules
under `game/`, split by job (`config.js` tuning, `world.js` the isles
and ring course, `flight.js` the flight model, `render.js` the chase
view and HUD, `input.js` controls, `sound.js` synthesized audio,
`main.js` missions and flow). Serve the folder with any static server
and open `game/index.html`.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` to `out/` and writes
`out/dossier.json` with the kit's `buildDossier`.

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
