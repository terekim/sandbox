# big-two rooms

A Cloudflare Worker with one Durable Object per table. It runs the same `Table` from `../engine.js` as the page,
so the server deals, checks every play and only sends each person their own cards.

- `GET /new` gives a fresh 4 letter room code for friends.
- `GET /quick` gives the public table that is still filling up (it starts 30 seconds after the first person sits,
  or at once with four; bots fill empty seats).
- `GET /ws?room=CODE&id=..&name=..` joins a table over a WebSocket.

Friend rooms seat 2, 3 or 4 (the host picks, along with the rule); public tables are always 4.

Someone who drops out is played by a bot until they come back. A friend who joins mid game takes a bot's seat.

Run locally: `npx wrangler dev` here, then open the page with `?server=http://127.0.0.1:8787`.

## Built to keep going

- Connections hibernate, so a table costs nothing while people think. The one pending timer per table lives in a
  Durable Object alarm, and every change is saved, so a restart or an update doesn't lose a game: people reconnect
  (the apps retry for about a minute) and carry on.
- The lobby sends exactly four people to each public table and decides in one step, so a rush never overfills one.
  Public tables deal 12 seconds after the first person sits, pushed back 8 seconds by each newcomer, 30 at most.
- Tables tell the lobby their headcount, which gives the "N playing now" count (`GET /online`).
- `/new` and `/quick` are limited per address (60 and 300 a minute: generous, since mobile carriers share addresses).
- Public names are filtered (`rude()` in `../engine.js`); friend rooms aren't.

## Swarm test

`swarm.mjs` runs fake players over real connections: they find tables, play with a human pause, drop and rejoin.

```bash
npx wrangler dev --var TIME_SCALE:0.1 --var NO_LIMITS:1
node swarm.mjs --scenario burst --players 300 --scale 0.1
```

Scenarios: `trickle` (arrivals over `--over` seconds), `burst` (everyone at once), `churn` (a third drop mid game and
come back), `friends` (private rooms of `--group`). Results on 2026-11-29 (local server, ten times faster):

| Test | Result |
|---|---|
| 300 press Play online at once | all seated with 3 other real people, none turned away, nothing stuck |
| 120 arriving over 7 minutes, 2 games each | 99% of seats had another real person |
| 24 with a third dropping mid game | all 8 drops reconnected, nothing stuck |
| server killed mid game, restarted | all 16 games finished, online count back to 0 |
| arrivals per minute vs met a real person | 0.6: 0%, 1.8: 33%, 4: 75%, 9: 90% |

Roughly 15 people online at once is where strangers usually meet; below that, public games are mostly bots.

Deploy: `npx wrangler deploy` here (needs a Cloudflare API token with Workers Scripts edit). Durable Objects on the
free plan use the SQLite backend, which `wrangler.toml` asks for. Then put the worker's URL in `SERVER` in
`../index.html`.
