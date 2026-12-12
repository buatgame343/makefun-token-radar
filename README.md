# Token Launch Radar

[![make.fun competition](https://make.fun/badge/competition/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![make.fun rank](https://make.fun/badge/rank/token-radar-01/buatgame343/makefun-token-radar.svg)](https://make.fun/bounty/token-radar-01)
[![make.fun reward](https://make.fun/badge/reward/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)

A radar for protocols that record no token yet. `main.ts` (Node 22, standard library
only) reads the sealed DefiLlama snapshot, covers the whole watchlist, adds the best
early finds below the floor, and ranks 198 pre-token protocols by implied launch value.

## The model

Implied value = TVL × peer mcap/TVL multiple × growth × age × breadth, where:

- the multiple is the median mcap/TVL of same-category protocols whose token already
  trades (clamped 0.08–1.2×; global median when a category has fewer than 3 peers) —
  token-trading protocols price the board, they are never ranked on it;
- growth damps the 7-day TVL change, age rewards years running with no token recorded,
  and breadth rewards multi-chain reach;
- wrapped, staked, bridged, versioned and exchange-branded products are excluded, so
  the early board stays genuinely pre-token.

Every row carries a concrete farm plan: wallet setup, the category's core action,
capital tier, weekly cadence, community tasks, monthly checks and an exit rule.

## Run

```sh
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts --input ../bounty-kits/token-radar-01-kit/input/snapshot.json
```

Writes `out/board.json`, `out/dashboard/` (static, no network), `out/screenshots/`
and `out/dossier.json` via the kit's `vendor/makefun-board.ts`, byte for byte.

A protocol *records* no token in the snapshot; that is not proof it has none, and
implied value is this board's claim, not a prediction that a token will launch.

![make.fun](https://make.fun/badge/token-radar-01.svg)
![rank](https://make.fun/badge/token-radar-01/buatgame343/makefun-token-radar/rank.svg)
![reward](https://make.fun/badge/token-radar-01/buatgame343/makefun-token-radar/reward.svg)



