# Granite & Aurora — Championship Curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/dukun22/curling-dukun22/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/dukun22/curling-dukun22/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

A complete curling match under the northern lights. You skip the red rink
against Sigrid "Aurora" Lund and her championship yellow rink on a floodlit
outdoor sheet ringed by pine forest, crowd and aurora ribbons.

**4 ends · 8 stones per team per end · hammer + extra end · draw / guard /
takeout shot calls · mouse aim with trajectory preview · hold-to-charge
weight meter · in-turn/out-turn curl · sweep to stretch the slide and hold
the line, with brush trail and ice spray · stone physics with collisions,
takeouts and freezes · hog line, back line and free-guard-zone rules ·
counting-stone highlights and measuring callouts · AI skip who reads the
house and shouts her calls · 3 difficulties · synthesized WebAudio rumble,
granite clack, brush hiss and crowd. No network, no assets, static files
only.**

![Mid-sweep under the aurora, house contested](screenshots/1-cover.jpg)

## Play

Open `game/index.html` in a desktop browser, or serve the folder:

```
node serve.ts   # then open http://localhost:8080
```

- Mouse aims, ←/→ fine aim, `1` draw · `2` guard · `3` takeout, `C` curl
- Hold Space / mouse to charge weight, release to deliver
- While the stone slides, hold Space / mouse to sweep
- `H` help · `M` mute · `R` restart

## Layout

- `game/src/world.js` — sheet geometry, match state, scoring
- `game/src/physics.js` — friction, curl, sweeping, collisions, aim preview
- `game/src/ai.js` — the Aurora skip's shot selection
- `game/src/render.js` — aurora night sheet, stones, sweepers, HUD
- `game/src/audio.js` — synthesized sound, no files
- `game/src/main.js` — match flow, input, staged screenshot scenes
  (`?shot=cover|house|aim|score`)

MIT licensed. Original art, names and sounds; no external assets.
