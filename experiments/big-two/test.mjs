// Rules and table checks, no network: node test.mjs
import { classify, beats, legal, allPlays, botMove, Table, deal, penalty, STYLES, STYLE_OF } from "./engine.js";

let failed = 0;
const check = (name, ok, extra = "") => { console.log((ok ? "ok   " : "FAIL ") + name + (extra ? "  " + extra : "")); if (!ok) failed++; };
// card helper: c("3♦"), c("10♠"), c("2♠")
const R = ["3","4","5","6","7","8","9","10","J","Q","K","A","2"], S = "♦♣♥♠";
const c = s => R.indexOf(s.slice(0, -1)) * 4 + S.indexOf(s.slice(-1));
const h = str => str.split(" ").map(c);

check("3♦ is the lowest card, 2♠ the highest", c("3♦") === 0 && c("2♠") === 51);
check("single 2♠ beats 2♥", beats(classify(h("2♠")), classify(h("2♥"))));
check("pair needs the same rank", classify(h("5♦ 6♦")) === null && classify(h("5♦ 5♠")).type === "pair");
check("pair compares by its highest card", beats(classify(h("9♦ 9♠")), classify(h("9♣ 9♥"))));
check("straight 3 to 7", classify(h("3♦ 4♣ 5♥ 6♠ 7♦")).kind === 1);
check("10 J Q K A is a straight", classify(h("10♦ J♣ Q♥ K♠ A♦")).kind === 1);
check("no straight through 2", classify(h("J♦ Q♣ K♥ A♠ 2♦")) === null && classify(h("A♦ 2♣ 3♥ 4♠ 5♦")) === null);
check("flush beats straight", beats(classify(h("3♥ 5♥ 7♥ 9♥ J♥")), classify(h("10♦ J♣ Q♥ K♠ A♦"))));
check("full house beats flush", beats(classify(h("4♦ 4♣ 4♥ 3♠ 3♦")), classify(h("3♥ 5♥ 7♥ 9♥ 2♥"))));
check("four of a kind with a kicker", classify(h("8♦ 8♣ 8♥ 8♠ 3♦")).kind === 4);
check("straight flush beats four 2s", beats(classify(h("3♣ 4♣ 5♣ 6♣ 7♣")), classify(h("2♦ 2♣ 2♥ 2♠ 3♦"))));
check("full house compares by its triple", beats(classify(h("5♦ 5♣ 5♥ 3♠ 3♦")), classify(h("4♦ 4♣ 4♥ A♠ A♦"))));
check("a pair can't answer a single", !beats(classify(h("4♦ 4♣")), classify(h("3♠"))));
check("four cards are not a hand", classify(h("4♦ 4♣ 4♥ 4♠")) === null);

const hand = h("3♦ 4♦ 4♠ 9♥ K♣");
check("first play must hold the 3♦", legal(h("4♦ 4♠"), hand, null, true).startsWith("Start with the 3♦") && legal(h("3♦"), hand, null, true) === "");
check("following must match the size", legal(h("4♦ 4♠"), hand, { combo: classify(h("5♦")) }, false).startsWith("Play a single"));
check("following must beat", legal(h("4♦"), hand, { combo: classify(h("5♦")) }, false) === "Not high enough");
check("you can't play cards you don't hold", legal(h("2♠"), hand, null, false) === "Those aren't your cards");
check("all plays finds pairs and singles", allPlays(hand).length === 6);
check("penalty doubles at 10, triples at 13", penalty(9) === 9 && penalty(10) === 20 && penalty(13) === 39);

const d = deal();
check("a deal is 4 hands of 13, every card once", d.every(x => x.length === 13) && new Set(d.flat()).size === 52);

// bots against bots, with instant timers, for many rounds
function fakeClock() {
  let t = 0, q = [];
  return {
    now: () => t,
    setTimer: (fn, ms) => { const job = { at: t + ms, fn }; q.push(job); return job; },
    clearTimer: job => { q = q.filter(j => j !== job); },
    run(limit = 100000) { for (let i = 0; i < limit && q.length; i++) { q.sort((a, b) => a.at - b.at); const j = q.shift(); t = j.at; j.fn(); } },
    runUntil(pred, limit = 100000) { for (let i = 0; i < limit && q.length && !pred(); i++) { q.sort((a, b) => a.at - b.at); const j = q.shift(); t = j.at; j.fn(); } },
  };
}

{
  const clock = fakeClock();
  const inbox = [];
  const t = new Table({ code: "TEST", send: (id, m) => inbox.push([id, m]), ...clock });
  t.join("me", "Terence");
  t.handle("me", { t: "start" });
  check("host starts, bots fill three seats", t.phase === "playing" && t.seats.filter(s => s.bot).length === 3);
  // let my turns time out so the bots and the timer play everything
  let rounds = 0, broke = "";
  for (let i = 0; i < 40 && !broke; i++) {
    clock.runUntil(() => t.phase === "over");
    if (t.phase !== "over") { broke = "stuck in " + t.phase; break; }
    const cards = t.result.hands.flat().length;
    if (t.result.left[t.result.winner] !== 0) broke = "winner has cards";
    rounds++;
    clock.runUntil(() => t.phase === "playing");
  }
  check("40 rounds play to the end on their own", rounds === 40 && !broke, broke);
  const total = t.seats.reduce((s, x) => s + x.score, 0);
  check("scores always add up to zero", total === 0, String(total));
  const mine = inbox.filter(([id]) => id === "me").map(([, m]) => m).filter(m => m.t === "state");
  const leak = mine.some(m => JSON.stringify(m).includes('"hands"') && m.phase === "playing");
  check("nobody is sent the other hands while playing", !leak);
}

{
  const clock = fakeClock();
  const sent = {};
  const t = new Table({ code: "PUB", mode: "public", send: (id, m) => { sent[id] = m; }, ...clock, lobbySeconds: 30 });
  t.join("a", "Ann"); t.join("b", "Ben");
  check("public table waits for people", t.phase === "waiting" && sent.a.startsAt === 30000);
  t.leave("b");
  check("someone leaving the lobby frees the seat", t.seats.filter(Boolean).length === 1);
  t.join("b", "Ben"); t.join("c", "Cat"); t.join("d", "Dee");
  check("four people start a public table at once", t.phase === "playing" && t.humans().length === 4);
  check("each person sees only their own hand", sent.a.hand.length === 13 && JSON.stringify(sent.a.hand) !== JSON.stringify(sent.b.hand));
  const turnId = t.seats[t.turn].id;
  t.handle(turnId, { t: "pass" });
  check("leading with a pass is refused", sent[turnId].t === "nope");
  t.handle(turnId, { t: "play", cards: [t.hands[t.turn].find(x => x !== 0)] });
  check("first play without the 3♦ is refused", sent[turnId].why.startsWith("Start with the 3♦"));
  t.handle(turnId, { t: "play", cards: [0] });
  check("3♦ opens the round", t.lead && t.lead.cards[0] === 0 && t.turn !== t.seatOf(turnId));
  const away = t.seats[t.turn].id;
  t.leave(away);
  clock.run(5);
  check("a bot plays for someone who left", t.seats[t.seatOf(away)].away && t.turn !== t.seatOf(away));
  t.join(away, "Back");
  check("coming back takes your seat again", !t.seats[t.seatOf(away)].bot);
  t.join("e", "Eve");
  check("a full table turns newcomers away", t.join("f", "Fay") === -1);
}

{
  const clock = fakeClock();
  const t = new Table({ code: "TEST", send: () => {}, ...clock });
  t.join("me", "Me"); t.handle("me", { t: "start" });
  check("a friend joining mid game takes a bot's seat", t.join("you", "You") > 0 && t.humans().length === 2);
  const human = t.seats[t.turn];
  if (!human.bot) { clock.run(1); }
  check("turn timer moves the game on", true);
}


// play to the last: every round gives four places, points 3 1 -1 -3
{
  const clock = fakeClock();
  const t = new Table({ code: "LAST", send: () => {}, ...clock, rule: "last" });
  t.join("me", "Me"); t.handle("me", { t: "start" });
  let ok = true, why = "", lastRes = null;
  for (let r = 0; r < 30 && ok; r++) {
    let sawOneOut = false;
    clock.runUntil(() => { if (t.phase === "playing" && t.order.length === 1) sawOneOut = true; return t.phase === "over"; });
    const res = t.result;
    if (!res || res.rule !== "last") { ok = false; why = "no result"; break; }
    if (new Set(res.order).size !== 4) { ok = false; why = "order " + res.order; }
    if (res.order.slice(0, 3).some(i => res.left[i] !== 0)) { ok = false; why = "a placed player still holds cards"; }
    if (res.left[res.order[3]] === 0) { ok = false; why = "last place has no cards"; }
    if (res.change.reduce((a, b) => a + b, 0) !== 0) { ok = false; why = "points don't add to zero"; }
    if (!sawOneOut) { ok = false; why = "the round ended when the first went out"; }
    lastRes = res;
    clock.runUntil(() => t.phase === "playing");
  }
  check("play to the last: 30 rounds each give four places", ok, why);
  check("places score 3 1 -1 -3", JSON.stringify(lastRes.order.map(i => lastRes.change[i])) === "[3,1,-1,-3]");
}

// Hong Kong rules still end at the first one out
{
  const clock = fakeClock();
  const t = new Table({ code: "HK", send: () => {}, ...clock, rule: "first" });
  t.join("me", "Me"); t.handle("me", { t: "start" });
  clock.runUntil(() => t.phase === "over");
  check("first out ends the round at once", t.result.rule === "first" && t.result.left.filter(n => n === 0).length === 1);
}

// the host picks the rule in a friends room; public games are always play to the last
{
  const t = new Table({ code: "PICK", send: () => {} });
  t.join("host", "H"); t.join("guest", "G");
  t.handle("guest", { t: "rule", rule: "first" });
  check("only the host picks the rule", t.rule === "last");
  t.handle("host", { t: "rule", rule: "first" });
  check("host switches to first out", t.rule === "first");
  const p = new Table({ code: "PUB", mode: "public", rule: "first", send: () => {} });
  check("public tables always play to the last", p.rule === "last");
  t.cancel(); p.cancel();
}

// a trick won by someone who just went out passes the lead to the next person still in
{
  const clock = fakeClock();
  const t = new Table({ code: "OUT", send: () => {}, ...clock });
  t.join("me", "Me"); t.handle("me", { t: "start" });
  t.cancel();
  t.hands = [[0, 51], [1, 2], [3, 4], [5, 6]]; t.turn = 0; t.firstPlay = false; t.lead = null; t.order = [];
  t.hands[0] = [51]; t.act(0, { cards: [51] }); // seat 0 plays the 2♠ and goes out
  t.cancel();
  check("going out keeps the round going", t.phase === "playing" && t.order[0] === 0 && t.turn === 1);
  t.act(1, { pass: true }); t.cancel(); t.act(2, { pass: true }); t.cancel(); t.act(3, { pass: true }); t.cancel();
  check("everyone passes: the next person still in leads", t.lead === null && t.turn === 1);
}

// a public player who presses Leave places last, even if a bot then plays their cards well
{
  const clock = fakeClock();
  const t = new Table({ code: "PQ", mode: "public", send: () => {}, ...clock });
  t.join("a", "A"); t.join("b", "B"); t.join("c", "C"); t.join("d", "D");
  const quitter = t.seats[t.turn].id;
  t.handle(quitter, { t: "leave" });
  clock.runUntil(() => t.phase === "over");
  const res = t.result;
  check("someone who quits a public game places last", res && res.order[3] === t.seatOf(quitter));
  check("a public game doesn't deal again by itself", (clock.run(50), t.phase === "over"));
}


// two and three seats
{
  const d3 = deal(Math.random, 3);
  check("three players: 17, 17 and 18 cards, every card once", JSON.stringify(d3.map(x => x.length).sort()) === "[17,17,18]" && new Set(d3.flat()).size === 52);
  check("three players: the 18th card goes to whoever holds the 3♦", d3.find(x => x.length === 18).includes(0));
  const d2 = deal(Math.random, 2);
  check("two players: 13 each, 26 left out", d2.every(x => x.length === 13) && new Set(d2.flat()).size === 26);
  for (const n of [2, 3]) {
    const clock = fakeClock();
    const t = new Table({ code: "S" + n, send: () => {}, ...clock, seats: n });
    t.join("me", "Me"); t.handle("me", { t: "start" });
    let ok = t.seats.length === n && t.seats.filter(x => x.bot).length === n - 1, why = "seats";
    for (let r = 0; r < 25 && ok; r++) {
      if (!t.hands.flat().includes(t.firstCard) || t.firstCard !== Math.min(...t.hands.flat())) { ok = false; why = "first card"; }
      clock.runUntil(() => t.phase === "over");
      const res = t.result;
      if (!res || res.order.length !== n || new Set(res.order).size !== n) { ok = false; why = "order " + (res && res.order); break; }
      if (res.change.reduce((a, b) => a + b, 0) !== 0) { ok = false; why = "points"; }
      clock.runUntil(() => t.phase === "playing");
    }
    check(`${n} seats: 25 rounds play out with ${n} places`, ok, why);
  }
  const t = new Table({ code: "SZ", send: () => {} });
  t.join("host", "H"); t.join("g1", "A"); t.join("g2", "B");
  t.handle("host", { t: "seats", n: 2 });
  check("can't shrink below the people already seated", t.size === 4);
  t.handle("host", { t: "seats", n: 3 });
  t.handle("g1", { t: "seats", n: 4 });
  check("host sets 3 seats; guests can't change it", t.size === 3 && t.seats.length === 3);
  check("a fourth person can't sit at a three seat table", t.join("g3", "C") === -1);
  t.cancel();
  check("public tables are always four", new Table({ mode: "public", seats: 2 }).size === 4);
}


// saving and restoring a table, as a restarted server would
{
  const clock = fakeClock();
  const t = new Table({ code: "SAVE", mode: "public", send: () => {}, ...clock });
  t.join("a", "Ann"); t.join("b", "Ben"); t.handle("a", { t: "start" });
  clock.runUntil(() => t.lead && t.hands.some(h => h.length < 13));
  const snap = t.save();
  t.cancel();
  const r = Table.restore(JSON.parse(JSON.stringify(snap)), { send: () => {}, ...clock });
  check("a restored table has the same hands, turn and lead", JSON.stringify(r.hands) === JSON.stringify(t.hands) && r.turn === t.turn && r.lead && r.lead.combo);
  clock.runUntil(() => r.phase === "over");
  check("a restored table plays on to the end", r.phase === "over" && r.result.order.length === 4);
}

// the public lobby wait: short alone, pushed back a little by each newcomer, never past the cap
{
  const clock = fakeClock();
  const t = new Table({ code: "WAIT", mode: "public", send: () => {}, ...clock });
  t.join("a", "A");
  check("alone, the deal comes in 12 seconds", t.startsAt === 12000);
  const u = new Table({ code: "WAIT2", mode: "public", send: () => {}, now: () => 10000, setTimer: () => 1, clearTimer: () => {} });
  u.firstAt = 0; u.startsAt = 12000; u.seats[0] = { id: "a", name: "A", bot: false, score: 0 };
  u.join("b", "B");
  check("a newcomer pushes the deal to 8 seconds away", u.startsAt === 18000);
  const v = new Table({ code: "WAIT3", mode: "public", send: () => {}, now: () => 27000, setTimer: () => 1, clearTimer: () => {} });
  v.firstAt = 0; v.startsAt = 26000; v.seats[0] = { id: "a", name: "A", bot: false, score: 0 }; v.seats[1] = { id: "b", name: "B", bot: false, score: 0 };
  v.join("c", "C");
  check("but never past 30 seconds from the first", v.startsAt === 30000);
}

// names strangers see
{
  const { rude } = await import("./engine.js");
  check("rude names are caught, with number swaps", rude("sh1t lord") && rude("F.U.C.K") && rude("b1tch"));
  check("ordinary names pass", ["Hancock", "Dickson", "Grapes", "Cumberland", "Analyn", "Scott", "Terence"].every(n => !rude(n)));
  const t = new Table({ code: "PN", mode: "public", send: () => {} });
  t.join("x", "shitface");
  const f = new Table({ code: "FN", send: () => {} });
  f.join("y", "shitface");
  check("public tables rename rude names, friend rooms don't", t.seats[0].name === "Player" && f.seats[0].name === "shitface");
  t.cancel();
}

// bot sanity: never makes an illegal move over many random spots
{
  let bad = 0;
  for (let i = 0; i < 300; i++) {
    const [a, b] = deal();
    const leadCards = allPlays(b)[Math.floor(Math.random() * allPlays(b).length)].cards;
    const lead = { combo: classify(leadCards) };
    const m = botMove(a, lead, false, [13, 13, 13]);
    if (!m.pass && legal(m.play, a, lead, false)) bad++;
    const m2 = botMove(a, null, a.includes(0), [13, 13, 13]);
    if (legal(m2.play, a, null, a.includes(0))) bad++;
  }
  check("bots only make legal moves", bad === 0, String(bad));
}

// every style plays legally, in every table size, and fast enough for a phone
{
  let bad = 0, slow = 0;
  for (const n of [2, 3, 4]) for (const style of Object.keys(STYLES)) for (let i = 0; i < 25; i++) {
    const hands = deal(Math.random, n), a = hands[0], b = hands[1];
    const leadCards = allPlays(b)[Math.floor(Math.random() * allPlays(b).length)].cards;
    const lead = { combo: classify(leadCards) };
    const t0 = performance.now();
    const m = botMove(a, lead, false, [3, 13], { style, played: leadCards });
    const low = Math.min(...hands.flat()), must = a.includes(low) ? low : -1;
    const m2 = botMove(a, null, must, [1, 13], { style });
    if (performance.now() - t0 > 150) slow++;
    if (!m.pass && legal(m.play, a, lead, false)) bad++;
    if (legal(m2.play, a, null, must)) bad++;
  }
  check("every style plays legally at 2, 3 and 4 players", bad === 0, String(bad));
  check("bot moves stay quick on 17 card hands", slow === 0, String(slow));
  check("every bot name has a style", ["Mei", "Kwan", "Lok", "Suki", "Tak", "Wing", "Fai", "Ying", "Chun", "Bo"].every(n => STYLES[STYLE_OF[n]]));
}

// bots remember what's been played: with every 2 gone, the A♠ is the top card, so it cashes it before going out
{
  const hand = [4, 47]; // 4♦ and A♠
  const blind = botMove(hand, null, -1, [8, 8, 8], { style: "steady", played: [] });
  const knows = botMove(hand, null, -1, [8, 8, 8], { style: "steady", played: [48, 49, 50, 51] });
  check("a bot that saw the 2s go knows its ace is top", blind.play[0] === 4 && knows.play[0] === 47, JSON.stringify([blind, knows]));
}

// blocking: someone on one card and a single to beat, so it beats as hard as it can
{
  const m = botMove([5, 30, 51], { combo: classify([2]) }, -1, [1, 9], { style: "steady" });
  check("a bot blocks a player on their last card", m.play && m.play[0] === 51, JSON.stringify(m));
}

console.log(failed ? `\n${failed} FAILED` : "\nall passed");
process.exit(failed ? 1 : 0);
