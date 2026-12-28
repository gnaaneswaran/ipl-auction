# IPL Auction (online rooms)

## Run on your laptop
    npm install
    npm start
Open http://localhost:3000. To test two players, use a second browser or a private window.

## Put it online (Render)
1. Push this folder to a GitHub repository.
2. On render.com: New > Web Service > pick the repository.
3. Build command: npm install     Start command: npm start
4. Share the URL Render gives you.

## Good to know
- The host's tab runs the clock. Keep it open and visible. If it closes, the auction waits until the host returns.
- Rooms are held in server memory. A server restart or redeploy clears them.
- A seat is tied to the browser. If someone loses it (cleared data, private window closed), the host kicks that seat and they join again.

- Fixed cross-client poolOrder sync, timer/clock sync, bid/leader sync, and paused/resumed banner auto-dismiss.

## Trading and ratings
- TRADE_FROM_LOT and TRADE_AFTER_MS are at the top of public/trade.js.
- Refresh stats: download ipl_json.zip from cricsheet.org, then run `python3 tools/build_stats.py ipl_json.zip`.
