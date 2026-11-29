// A swarm of fake players for the rooms server: real WebSocket connections that find games, play like people
// (with the bot logic and a human pause), drop out and come back. It shows what matching does at any crowd size.
//
//   node swarm.mjs --url http://127.0.0.1:8787 --players 20 --over 60 --games 2 --scenario trickle
//
// Scenarios:
//   trickle  people arrive at random over --over seconds (the normal day)
//   burst    everyone presses Play online in the same instant
//   churn    like trickle, but a third of people drop mid game and reconnect a few seconds later
//   friends  groups of --group open private rooms and play together
//
// Run the server faster for this: `npx wrangler dev --var TIME_SCALE:0.1` (and --scale 0.1 here to match the waits).
import { botMove, classify } from "../engine.js";

const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const URL_ = arg("url", "http://127.0.0.1:8787");
const PLAYERS = Number(arg("players", 12));
const OVER = Number(arg("over", 30));
const GAMES = Number(arg("games", 1));
const SCENARIO = arg("scenario", "trickle");
const GROUP = Number(arg("group", 3));
const SCALE = Number(arg("scale", 0.1));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const WS = URL_.replace(/^http/, "ws");

const stats = { games: 0, waits: [], humansAtDeal: [], full: 0, retries: 0, nopes: 0, stuck: 0, errors: [], quickMs: [], drops: 0, rejoins: 0, finished: 0 };

async function api(path) {
  const t = Date.now();
  for (let i = 0; i < 5; i++) {
    const r = await fetch(URL_ + path);
    if (r.status === 429) { await sleep(500); continue; }
    stats.quickMs.push(Date.now() - t);
    return r.json();
  }
  throw new Error("rate limited");
}

// one person: find a table, play it out, maybe again
async function person(n, startDelay, room) {
  await sleep(startDelay);
  const id = `swarm-${n}-${Math.random().toString(36).slice(2, 7)}`;
  const name = `P${n}`;
  for (let g = 0; g < GAMES; g++) {
    let code = room || (await api("/quick")).code;
    let tries = 0;
    for (;;) {
      const r = await playOne(id, name, code, n);
      if (r !== "full") break;
      stats.full++;
      if (room || ++tries > 4) { stats.errors.push(`${name} turned away from ${code}`); return; }
      stats.retries++;
      code = (await api("/quick")).code;
    }
  }
  stats.finished++;
}

function playOne(id, name, code, n) {
  return new Promise(resolve => {
    const joinedAt = Date.now();
    let ws, view = null, dealt = false, done = false, lastChange = Date.now(), dropped = false, acting = false;
    const willDrop = SCENARIO === "churn" && n % 3 === 0;
    const finish = r => { if (done) return; done = true; clearInterval(watch); try { ws.close(); } catch {} resolve(r); };
    // nothing at all for a long while (scaled) means the table is stuck
    const watch = setInterval(() => {
      if (Date.now() - lastChange > Math.max(20000, 90000 * SCALE)) { stats.stuck++; stats.errors.push(`${name} stuck at ${code} in ${view && view.phase}`); finish("stuck"); }
    }, 1000);

    const open = () => {
      ws = new WebSocket(`${WS}/ws?room=${code}&id=${id}&name=${name}`);
      ws.onmessage = async e => {
        const m = JSON.parse(e.data);
        lastChange = Date.now();
        if (m.t === "full") return finish("full");
        if (m.t === "nope") { stats.nopes++; stats.errors.push(`${name}: ${m.why}`); return; }
        if (m.t !== "state") return;
        view = m;
        if (m.phase === "playing" && !dealt) {
          dealt = true;
          stats.waits.push((Date.now() - joinedAt) / 1000);
          stats.humansAtDeal.push(m.seats.filter(s => s && !s.bot).length);
          // drop out partway through, come back a few seconds later
          if (willDrop && !dropped) {
            dropped = true;
            setTimeout(() => { stats.drops++; ws.onclose = null; ws.close(); setTimeout(() => { stats.rejoins++; open(); }, 2000 + Math.random() * 3000); }, 1500 + Math.random() * 3000);
          }
        }
        if (m.phase === "over") { stats.games++; return finish("ok"); }
        if (m.phase === "playing" && m.turn === m.you && !m.order.includes(m.you) && !acting) {
          acting = true;
          await sleep(150 + Math.random() * 600); // a person's pause
          acting = false;
          if (!view || view.turn !== m.you || view.round !== m.round || ws.readyState !== 1) return;
          const lead = view.lead && view.lead.seat !== view.you ? { combo: classify(view.lead.cards) } : null;
          const others = view.seats.map((s, i) => (i === view.you ? null : s.count)).filter(c => c);
          const move = botMove(view.hand, lead, view.firstPlay ? view.firstCard : -1, others.length ? others : [13]);
          ws.send(JSON.stringify(move.pass ? { t: "pass" } : { t: "play", cards: move.play }));
        }
        // finished early in a public game: take the next one, like pressing Next game
        if (m.phase === "playing" && m.order.includes(m.you) && m.mode === "public") { stats.games++; finish("ok"); }
      };
      // retry on close or on error, once per attempt: a failed reconnect can fire only "error"
      let again = false;
      const retry = code => { if (again || done || code === 4000 || code === 4001) return; again = true; setTimeout(open, 500); };
      ws.onerror = () => retry();
      ws.onclose = e => retry(e.code);
    };
    open();
  });
}

async function main() {
  console.log(`swarm: ${PLAYERS} players, ${SCENARIO}, over ${OVER}s, ${GAMES} game(s) each, against ${URL_}`);
  const t0 = Date.now();
  const runs = [];
  if (SCENARIO === "friends") {
    for (let g = 0; g * GROUP < PLAYERS; g++) {
      const { code } = await api("/new");
      for (let k = 0; k < GROUP && g * GROUP + k < PLAYERS; k++) runs.push(person(g * GROUP + k, Math.random() * 2000, code));
      // the first in each room starts it once everyone's in
      setTimeout(async () => {
        const ws = new WebSocket(`${WS}/ws?room=${code}&id=host-${g}&name=Host${g}`);
        ws.onmessage = e => { const m = JSON.parse(e.data); if (m.t === "state" && m.phase === "waiting" && m.seats.filter(Boolean).length >= GROUP) ws.send('{"t":"start"}'); if (m.t === "state" && m.phase === "over") ws.close(); };
      }, 0);
    }
  } else {
    for (let n = 0; n < PLAYERS; n++) runs.push(person(n, SCENARIO === "burst" ? 0 : Math.random() * OVER * 1000));
  }
  await Promise.all(runs);
  const online = (await api("/online")).online;
  const avg = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const hist = {};
  for (const h of stats.humansAtDeal) hist[h] = (hist[h] || 0) + 1;
  const pct = (a, p) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * p)] : 0);
  console.log(`done in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  console.log(`  people finished          ${stats.finished} of ${PLAYERS}`);
  console.log(`  games played (per person) ${stats.games}`);
  console.log(`  real people at each deal  ${Object.entries(hist).map(([k, v]) => `${k} people: ${v} seats`).join(", ")}`);
  console.log(`  played with someone real  ${Math.round((100 * stats.humansAtDeal.filter(h => h > 1).length) / Math.max(1, stats.humansAtDeal.length))}% of seats`);
  console.log(`  wait before the deal      avg ${avg(stats.waits).toFixed(1)}s, worst ${Math.max(0, ...stats.waits).toFixed(1)}s`);
  console.log(`  finding a table (/quick)  median ${pct(stats.quickMs, 0.5)}ms, p95 ${pct(stats.quickMs, 0.95)}ms`);
  console.log(`  turned away (table full)  ${stats.full}, found another ${stats.retries}`);
  console.log(`  dropped and came back     ${stats.drops} dropped, ${stats.rejoins} came back`);
  console.log(`  refused moves             ${stats.nopes}`);
  console.log(`  stuck tables              ${stats.stuck}`);
  console.log(`  online after              ${online}`);
  if (stats.errors.length) console.log("  problems:\n    " + [...new Set(stats.errors)].slice(0, 12).join("\n    "));
}
main().catch(e => { console.error(e); process.exit(1); });
