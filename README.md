# IPL Auction

A real-time, multiplayer IPL auction game to play with friends. Claim one of 10 franchises, bid on 249 players, build your lineup and see whose squad ranks best.

**Play now:** https://playauction.site

Created by [Gnaaneswaran](https://github.com/gnaaneswaran).

## Features

- Private or public rooms with invite links, AI bidders for empty seats, and live chat
- Spectator view when all 10 teams are taken
- **My Previous Rooms** to revisit results saved in your browser
- IPL and other T20 stats for players
- Lineup builder (1-11 plus Impact), squad rankings and fantasy league
- Player trading, including several players for one
- Team themes and a layout for both phones and laptops
- Downloadable squad and lineup images

## How to play

1. Enter a nickname, pick a franchise and create a room.
2. Share the invite link. The host starts the auction.
3. Bid, pass, and set your lineup as your squad grows.
4. Compare teams in **Squad Analyzer** when the auction ends.

## Auction rules

| Rule | Limit |
|---|---|
| Purse per team | Rs 120 Cr |
| Spend on marquee players | Rs 80 Cr |
| Squad size | 25 |
| Overseas players in squad | 8 |
| Overseas players in the lineup of 12 | 4 |
| Players bought for Rs 15 Cr or more | 4 |
| Of those, players at Rs 20 Cr or more | 1 |
| To qualify for ranking | 18 players, including a wicketkeeper |

Only the chosen lineup counts towards the ranking.

**Trading** opens from player 25 and closes 20 minutes after the auction ends.

## Run locally

You need [Node.js](https://nodejs.org) 18 or later.

```bash
git clone https://github.com/gnaaneswaran/ipl-auction.git
cd ipl-auction
npm install
npm start
```

Open http://localhost:3000. To test with two players, use a second browser or a private window.

## Deploy on Render

1. Push the code to GitHub.
2. On [render.com](https://render.com), choose **New > Web Service** and pick the repository.
3. Set the build command to `npm install` and the start command to `npm start`.

## Good to know

- The host's tab runs the clock, so keep it open and visible.
- Rooms live in server memory. A restart or redeploy clears them.
- A seat belongs to the browser that claimed it. If someone loses it, the host can remove that seat so they can rejoin.

## Updating stats

Data comes from [Cricsheet](https://cricsheet.org).

- **IPL:** download `ipl_json.zip`, then run `python tools/build_stats.py ipl_json.zip`
- **Other T20:** run `python tools/build_extra_t20.py` and put the resulting CSV in `public/`

## Project structure

| Path | Purpose |
|---|---|
| `server.js` | Rooms and real-time messaging |
| `public/app.js` | Auction rules and ranking |
| `public/online.js` | Multiplayer sync |
| `public/trade.js` | Trading |
| `public/v*.js`, `public/v*.css` | Later features and styling |
| `tools/` | Stats scripts |

This is a fan project and is not affiliated with the IPL or BCCI.
