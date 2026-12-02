# Lantern Bay Drift

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/honoka-citle/lantern-bay-drift/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/honoka-citle/lantern-bay-drift/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

**Lantern Bay Drift** is a complete, original racing game that plays
offline in a desktop browser from its own static files. You race 3 laps
of a coastal circuit against three rivals — Rin in the fast Ember, Sora
in the grippy Moss, Noa in the long-drifting Violet — on the Lantern Bay
Circuit, a closed loop with a hairpin, S-curves, a bay-side straight and
a checkered finish line.

- **A track you can read** — the whole circuit is visible from the start
  grid, with red-and-white kerbs on the sharp corners, a grandstand by
  the finish line, and a minimap that always shows where every car is.
- **Corners that reward braking early** — brake before the hairpin and
  the S-curves or you will run wide onto the grass, where the car drags
  and the wall scrapes speed off with sparks.
- **Drift and boost** — hold Space to drift the tail out through a
  corner, trailing smoke; glowing cyan boost pads on the straights throw
  you forward when you cross them at speed.
- **Four cars, four drives** — pick your car on the title screen with
  the mouse: Comet (balanced, yours by default), Ember (fastest on the
  straights), Moss (grips the corners), Violet (drifts longest). Each
  rival keeps its own line through the race, so the field stays close.
- **A real race** — 3-2-1-GO lights, lap counter, speed in km/h, race
  time, position out of 4, lap times and a best lap that is remembered
  between visits, and a finish screen with your place and total time.

This repository is an entry to the [make.fun](https://make.fun) bounty
[Make the best racing game](https://make.fun/bounty/best-racing-game-20261202-2000).

## Play it

    node serve.ts
    # then open http://localhost:8080 in a desktop browser

No build step, no dependencies and no network: `game/index.html` and
the ES modules under `game/src/` are the whole game. Arrows / WASD to
drive, Space to drift, P to pause, R to restart, M to mute.
