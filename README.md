# yardworks-physics-sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/rivafdlh89/yardworks-physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/rivafdlh89/yardworks-physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Bounty: [best-physics-sandbox-game-20261129-0300 on make.fun](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

# YARDWORKS — Beam, Break, Rebuild

A complete, original 2D physics sandbox game that runs offline in a desktop
browser from static files. Build bridges, towers and rovers from wood, steel,
rope, wheels and thrusters on a workshop yard, then test them until they
break — and rebuild them better.

The physics is a verlet engine written from scratch for this game
(`game/src/physics.js`); there is no vendored engine. Beams show their stress
live (green → yellow → red as the load grows), joints snap and throw dust and
debris when they fail, and a blast keg can blow a whole tower apart.

## How to play

- **Build** with the docked toolbar at the bottom (13 buttons, big icons +
  labels): WOOD / STEEL / ROPE / WHEEL / THRUST / CRATE / BLAST / ERASE /
  GRAB / UNDO / PAUSE / TEST / RESET. Parts snap to a 20px grid; drag to
  place beams, click to drop wheels, crates and kegs.
- **Grab and drag** any part to nudge it; **erase** to remove it; **undo**
  (Ctrl+Z) to take a placement back; **reset** to clear the yard.
- **Three challenges** (pick one, then press TEST):
  - **BRIDGE** — bridge the gap and hold 3 crates in a load test.
  - **TOWER** — build tall, then survive the shake test.
  - **ROVER** — drive a rover to the flag.
- **Score** is live on the HUD with a saved best score; a bridge that
  collapses scores 0 for the crates it dropped, so build it to hold.

Controls: mouse to click and drag everything; **P** pause, **T** test,
**R** reset, **Ctrl+Z** undo. No network, no build step, no accounts.

## Run it

```sh
# Play it: serve game/ over HTTP and open index.html
cd game && python3 -m http.server 8080
# -> http://localhost:8080/index.html

# Build the submission output (Node 22, stdlib only):
MAKEFUN_OUTPUT_DIR=out node main.ts
# -> out/game/ + out/screenshots/ + out/dossier.json
```

## Files

- `game/` (61,446 bytes, 11 files) — `index.html` + `src/`:
  `config.js`, `random.js`, `physics.js` (verlet engine), `parts.js`,
  `goals.js` (3 challenges + scoring), `toolbar.js`, `render.js`,
  `input.js`, `shots.js`, `main.js`. One file, one job.
- `screenshots/` — 4 deterministic screenshots, 1280×720 JPEG, staged from
  the real game via `?shot=cover|action|build|aftermath&seed=7`:
  `1-cover.jpg` (88,194 B), `2-action.jpg` (86,816 B),
  `3-build.jpg` (84,936 B), `4-aftermath.jpg` (84,422 B).
- `main.ts` (8,831 bytes) — Node entry program: copies `game/` and
  `screenshots/` and writes `dossier.json` (523,777 bytes) with the vendored
  make.fun library. Running it twice produces byte-identical output.
- `vendor/makefun-game.ts` — the kit's library, byte-identical to the
  official kit, never edited.

## Build notes

- Built 29 Nov 2026 for make.fun's `best-physics-sandbox-game-20261129-0300`
  bounty ($100, 50 places, deadline 30 Nov 2026 10:00 WIB).
- Play-tested headlessly (Playwright Chromium): boot, beam placement,
  undo, bridge load test, pause — 0 JS errors, 0 console errors.
- Screenshots are real renders of this code at seed 7, not edited or
  composited. The aftermath shot shows the bridge collapsed with 0/3 crates
  held, because that is what the scene actually is.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
