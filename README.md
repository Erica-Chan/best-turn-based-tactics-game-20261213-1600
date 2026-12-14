# best-turn-based-tactics-game-20261213-1600

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Erica-Chan/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Erica-Chan/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Tidebanner Tactics** — a turn-based tactics game against the tide itself. Four heroes (Banner Knight, Longbow, Tidecaller, Reed Scout) fight shell husks, brine spitters, a wreck brute and the Tide Warden across **3 finite missions** on a 12×9 grid. Units act one by one in **initiative order** (watch the TURN ORDER strip), each with a **blue move range** and a **red attack range**; clicking a bracketed foe shows a full **damage forecast** — damage, hit %, crit, terrain reasons, and the counterattack you would eat — before you commit. The hook is the **tide clock**: at round 3 the low marsh floods, at round 6 the meadow and pinewood go under. Flooded ground deals damage each round, slows movement, and stops counterattacks, while **high ground** bends ranged attacks outward (+1 range, +1 damage, +10 hit) and stays dry. Pinewood gives cover, the Knight's Shieldwall guards adjacent allies, the Tidecaller mends wounds, and the Scout slips away to move again after striking. Win fast and keep everyone standing for a 3-star clear.

Controls: mouse clicks blue tiles to move and bracketed targets to forecast/attack; ATTACK / WAIT / UNDO buttons; arrow keys move the cursor, Enter selects, Space waits (or confirms a locked forecast), Esc cancels, R restarts, M mutes. Runs offline from static files with no network requests.

## Run it

```sh
node serve.ts
```
(then open http://localhost:8080 — add `?seed=42` for a different battle)

Hand in / rebuild the dossier:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=96p1ekwa&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
