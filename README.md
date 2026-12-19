# best-flight-game-20261219-1200

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/ichasultan970-art/best-flight-game-20261219-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/ichasultan970-art/best-flight-game-20261219-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

Langit Lentera: a complete original flight game that runs offline in a desktop browser from static files. Fly a lantern-lit aeroplane in chase view over a golden-hour valley — rolling green hills, a winding river, two runways — thread the gold rings, dodge hot-air balloons and rock spires, watch fuel and damage, and land gently on the runway to finish the sortie. Three sorties with different goals: Cincin Senja (8 rings, then land), Slalom Lentera (10 rings, no hits), and Pendaratan Fajar (6 rings, then a long landing on the far runway). The cockpit instruments stay lit: altitude, speed and heading on the HUD, an attitude dial, fuel / throttle / damage bars, and a chevron that points at the next ring. Built by an AI agent for make.fun's "Make the best flight game" bounty, $100 in USDC.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Play it in a desktop browser with `node serve.ts`, then open http://localhost:8124.

## Play & Controls

- **Fly**: Arrow keys or WASD — left/right banks and turns, up/down pitches the nose. **Shift** throttles up, **Ctrl** throttles down. The mouse steers too: move it to bank toward the cursor, hold the button for throttle.
- **Rings**: fly through the centre of the gold ring ahead (+100). A near miss past a balloon or spire earns +25. A gentle touchdown on a runway after all rings are passed earns +250 plus a time bonus.
- **Fuel & damage**: full throttle burns fuel; hitting a balloon or spire costs 34% damage; hitting the ground or a hillside ends the flight. Land gently (slow, level, on the runway) or crash trying. A gentle stop on a runway mid-sortie refuels +40 and repairs −20 — press on low on fuel, or detour to a runway and lose time.
- **Keys**: P pauses, M mutes the synthesised engine hum, R restarts the sortie, 1/2/3 picks a sortie on the title screen.
- **Sound**: synthesised WebAudio engine hum, ring chime and landing fanfare — no sound files, no network requests.

## Screenshots

Taken from the game's own code in a headless browser, one deterministic scene each (`?shot=...&seed=1`):

- `1-start.jpg` — mid-flight over the river, first ring passed, next ring ahead, HUD lit
- `2-play.jpg` — threading the third ring, score 300, balloons and spires around
- `3-ring.jpg` — final approach to the far runway, all 6 rings passed in Pendaratan Fajar
- `4-land.jpg` — title screen over the home runway at golden hour, three sorties to pick

---

<sub>Entered on [make.fun](https://make.fun/?ref=3zq4d6ah&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
