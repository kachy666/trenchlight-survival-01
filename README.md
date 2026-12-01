# TRENCHLIGHT — last lamp-keeper of a drowned station

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/kachy666/trenchlight-survival-01/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/kachy666/trenchlight-survival-01/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

You are the last lamp-keeper of a drowned research station, 600 metres down.
Cut glow-kelp, feed the great lamp, dodge the anglerfish — seven dives to
bring the light back. Oxygen is the clock; light is life: inside lamp or
beacon light your oxygen drains half as fast and the fish will not enter.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

WASD / arrows — swim · E — harvest kelp, feed the lamp · 1-4 — craft at the
workbench (O2 tank, light beacon, lamp oil, kelp meal) · T — use O2 tank ·
F — eat · R — refuel lamp · G — place beacon · Space / click — lamp flare ·
Shift — dash · P — pause · M — sound.

## The game

- **7 dives, one quota each:** bring 6 glow-kelp back to the station's great
  lamp before your oxygen runs out. Finish all seven and the station is lit.
- **Day and night, 600 m down:** each dive runs 45 s of faint surface light,
  then 30 s of abyss dark, when the anglerfish hunt. Their pink lures are the
  only warning.
- **Health, hunger, oxygen, lamp fuel:** four bars, all draining. Eat kelp
  meals, breathe at O2 vents, refuel the lamp with oil you craft.
- **Gather and build:** glow-kelp, station scrap and pearls; craft O2 tanks,
  light beacons, lamp oil and kelp meals at the station workbench.
- **Threats:** anglerfish that stalk your lamp light and lunge, urchin spines
  on the seabed, and crush depth below 350 m.
- **Original art, sound and names:** everything drawn and synthesised in code
  — no borrowed assets, no network requests.

## Run it

```sh
node serve.ts
```

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=jiwa666&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
