# THE ICE REMEMBERS

[![Competition](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![Rank](https://make.fun/badge/best-curling-game-20261228-2125/duborui117-jpg/the-ice-remembers-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![Reward](https://make.fun/badge/best-curling-game-20261228-2125/duborui117-jpg/the-ice-remembers-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

**Every brushstroke stays, and the next stone must ride it.**  
12 rinks · 96 ends · up to 1,536 remembered lanes · pure offline ES modules, Canvas 2D, and WebAudio synthesis.

## The Central Law: Ice Memory

Every time sweepers scrub the ice ahead of a moving stone, they glaze a thick, glossy scarlet or gold lane into a real sampled 2D field (`game/src/ice-memory.js`) that persists for the entire match (fading gently between ends, never vanishing completely):

- **Polished Lane Core**: Stones riding inside a remembered lane experience up to **34% less friction** and **48% less curl**, running straighter and carrying 1–3 meters farther through the house.
- **Scraped Frost Edge**: Brooms push frost shavings outward into rough ridges flanking each lane. A stone crossing a lane edge gets **kicked into extra lateral curl**, letting sharp skips hook around guards—or punishing sloppy lines.
- **Shared Geography**: Early guards literally pave the road that late hammer draws and takeouts ride—and your rival skip will happily hijack *your* scarlet lane against you.

## Features

- **Complete Regulation Curling**: 8-end matches (plus extra ends on ties), 8 stones per team per end, hammer transfer (blank ends retain hammer), Free Guard Zone enforcement on the first 4 stones (illegally removed opponent guards are restored and the thrown stone is pulled), hog-line violations, out-of-play removals, and brass measurement calipers.
- **Physics-Matched Aiming & Sweeping**: Fixed-timestep (`1/60s`) slide, late-breaking curl, elastic granite collisions, and spin rotation. The live dotted aim trajectory runs the exact physics + lane field so previews match outcomes; while sweeping, an unswept ghost line stays visible so you see sweeping bend the stone's path in real time.
- **Tactical Shot-Call Cards & Simulation-Backed AI Skip**: Three clickable cards (`DRAW TO THE BUTTON`, `TAKEOUT`, `GUARD THE LANE`) compute real physics presets with plain-English risk summaries. Twelve distinct rival skips search candidate draws, freezes, guards, takeouts, and lane-riding lines through the live physics engine.
- **12-Rink Campaign Ladder**: Climb from *St. Andrews Frost Barn* to *Inverness Grand Ice Hall*, each with unique ice chemistry (pebble friction, curl, lane-memory strength/decay), painted board sponsors, crowd banners, and rival skip portrait + personality. Progress and settings persist in `localStorage`.
- **Synthesized WebAudio**: Speed-tied granite pebble rumble, crisp modal collision clacks, rhythmic broom swish, frost-edge hiss, crowd murmur swells on big shots, and gentle end chimes.

## Controls

| Action | Control |
| --- | --- |
| Aim line from hack | Move mouse over sheet |
| Adjust weight (`GUARD / DRAW / FREEZE / HIT / PEEL`) | Drag on sheet or weight gauge, Mouse Wheel, or `↑`/`↓` (`W`/`S`) |
| Toggle curl (`IN-TURN ↻` / `OUT-TURN ↺`) | `A`/`D`, `Q`/`E`, `←`/`→`, or click Turn toggle |
| Apply Shot-Call Card preset | Click card or press `1`, `2`, `3` |
| Throw stone | Click ice / `THROW` button / `Space` |
| Sweep while stone slides | Hold `Space` or Left Mouse Button |
| Mute / 12-Rink Ladder / Restart | `M` / `L` / `R` |

## Run Locally

Requires Node 22+ (no external packages or build step):

```bash
node serve.ts
```

Open `http://localhost:8080` in any modern desktop browser to jump directly into live play.

Deterministic screenshot scenes (`1280x480`):
- `http://localhost:8080/?shot=cover&seed=7`
- `http://localhost:8080/?shot=takeout&seed=7`
- `http://localhost:8080/?shot=house&seed=7`
- `http://localhost:8080/?shot=score&seed=7`

Package dossier check:

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
