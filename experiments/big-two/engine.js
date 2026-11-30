// Big Two: rules, bots and the table. Shared by the page (games against bots on the phone)
// and the server (rooms with real people), so both play exactly the same game.
//
// A card is a number 0..51: rank * 4 + suit. Ranks run 3 4 5 6 7 8 9 10 J Q K A 2 (0..12),
// suits run diamonds clubs hearts spades (0..3). So a bigger number is always a stronger single,
// and 0 is the 3 of diamonds, which starts every round.

export const RANKS = ["3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A", "2"];
export const SUITS = ["♦", "♣", "♥", "♠"];
export const rank = c => c >> 2;
export const suit = c => c & 3;
export const label = c => RANKS[rank(c)] + SUITS[suit(c)];
const byValue = (a, b) => a - b;

export const FIVE = ["", "Straight", "Flush", "Full house", "Four of a kind", "Straight flush"];

// What a set of cards is, or null when it isn't a hand you can play.
// Straights run 3 to A (a 2 never sits in a straight) and compare by their top card.
export function classify(cards) {
  const c = [...cards].sort(byValue);
  const n = c.length;
  if (n === 1) return { type: "single", size: 1, kind: 0, key: c[0] };
  const ranks = c.map(rank);
  if (n === 2 || n === 3) {
    if (!ranks.every(r => r === ranks[0])) return null;
    return { type: n === 2 ? "pair" : "triple", size: n, kind: 0, key: n === 2 ? c[1] : ranks[0] };
  }
  if (n !== 5) return null;
  const flush = c.every(x => suit(x) === suit(c[0]));
  const straight = ranks[4] <= 11 && ranks.every((r, i) => r === ranks[0] + i);
  const counts = {};
  for (const r of ranks) counts[r] = (counts[r] || 0) + 1;
  const groups = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  if (straight && flush) return { type: "five", size: 5, kind: 5, key: c[4] };
  if (groups[0][1] === 4) return { type: "five", size: 5, kind: 4, key: Number(groups[0][0]) };
  if (groups[0][1] === 3 && groups[1][1] === 2) return { type: "five", size: 5, kind: 3, key: Number(groups[0][0]) };
  if (flush) return { type: "five", size: 5, kind: 2, key: c[4] };
  if (straight) return { type: "five", size: 5, kind: 1, key: c[4] };
  return null;
}

export function beats(a, b) {
  if (!a || !b || a.type !== b.type) return false;
  if (a.type === "five" && a.kind !== b.kind) return a.kind > b.kind;
  return a.key > b.key;
}

export function describe(combo) {
  if (!combo) return "";
  if (combo.type === "five") return FIVE[combo.kind];
  return combo.type[0].toUpperCase() + combo.type.slice(1);
}

// Every hand you could play from these cards.
export function allPlays(hand) {
  const h = [...hand].sort(byValue);
  const out = [];
  const byRank = {};
  for (const c of h) (byRank[rank(c)] ||= []).push(c);
  for (const c of h) out.push([c]);
  for (const g of Object.values(byRank)) {
    for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) {
      out.push([g[i], g[j]]);
      for (let k = j + 1; k < g.length; k++) out.push([g[i], g[j], g[k]]);
    }
  }
  const n = h.length;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++)
    for (let d = c + 1; d < n; d++) for (let e = d + 1; e < n; e++) {
      const five = [h[a], h[b], h[c], h[d], h[e]];
      if (classify(five)) out.push(five);
    }
  return out.map(cards => ({ cards, combo: classify(cards) }));
}

// The card the opening play must include: 3♦ normally, the lowest card dealt when the 3♦ sits out (two players).
// `true` still means the 3♦; false or -1 means nothing is required.
const required = must => (must === true ? 0 : typeof must === "number" && must >= 0 ? must : -1);
const named = c => RANKS[rank(c)] + SUITS[suit(c)] + "\uFE0E"; // \uFE0E keeps iPhones from drawing the suit as emoji

// Is this play allowed right now?
export function legal(cards, hand, lead, firstPlay) {
  if (!cards.length || new Set(cards).size !== cards.length) return "Pick some cards";
  if (!cards.every(c => hand.includes(c))) return "Those aren't your cards";
  const combo = classify(cards);
  if (!combo) return "Not a hand";
  const must = required(firstPlay);
  if (must >= 0 && !cards.includes(must)) return `Start with the ${named(must)}`;
  if (lead) {
    if (combo.size !== lead.combo.size) return `Play ${lead.combo.size === 1 ? "a single" : lead.combo.size + " cards"}`;
    if (!beats(combo, lead.combo)) return "Not high enough";
  }
  return "";
}

// The plain bot (the first one): get rid of low cards, beat with the cheapest hand that works, keep 2s for later.
export function plainMove(hand, lead, firstPlay, othersLeft) {
  const must = required(firstPlay);
  firstPlay = must >= 0;
  const plays = allPlays(hand);
  const weight = p => p.cards.reduce((s, c) => s + c, 0) / p.cards.length;
  if (!lead) {
    let pool = firstPlay ? plays.filter(p => p.cards.includes(must)) : plays;
    const low = Math.min(...hand);
    if (!firstPlay) pool = pool.filter(p => p.cards.includes(low));
    pool.sort((a, b) => b.combo.size - a.combo.size || weight(a) - weight(b));
    return { play: pool[0].cards };
  }
  const options = plays.filter(p => p.combo.size === lead.combo.size && beats(p.combo, lead.combo));
  if (!options.length) return { pass: true };
  options.sort((a, b) => (a.combo.kind - b.combo.kind) || (a.combo.key - b.combo.key));
  const pick = options[0];
  const danger = Math.min(...othersLeft) <= 3;
  if (!danger && hand.length > 4 && pick.cards.some(c => rank(c) === 12)) return { pass: true };
  return { play: pick.cards };
}

// ---- bots with a style ----
// Every bot plays the same way underneath: it splits its hand into the fewest, strongest plays it can (its plan),
// remembers every card played so it knows when a card is the top one left, and blocks when someone is close to out.
// What differs is temperament, and each bot name keeps one style, so a table plays differently depending on who sits at it.
//   hold   a play this strong is saved to win the lead back later (1 never saves, lower saves more)
//   alarm  starts blocking when someone is down to this many cards
//   eager  how readily it plays instead of passing (negative passes more)
//   shed   leads its biggest hands first to empty out fast
//   spare  how many sure winners it keeps in reserve before it will spend one
//   late   once someone is down to this many cards it stops saving anything and goes for it
export const STYLES = {
  steady:  { hold: 0.8,  alarm: 2, eager: 0.3,  shed: true,  spare: 1 }, // plays the plan
  bold:    { hold: 1.01, alarm: 1, eager: 0.8,  shed: false, spare: 0 }, // takes every lead it can, spends 2s early
  patient: { hold: 0.55, alarm: 3, eager: 0.2,  shed: false, spare: 2, late: 5 }, // sits on aces and 2s, strikes late
  quick:   { hold: 0.9,  alarm: 1, eager: 0.5,  shed: true,  spare: 1 }, // dumps big hands first, races to go out
  wall:    { hold: 0.75, alarm: 4, eager: 0.3,  shed: true,  spare: 1 }, // blocks early and hard
};
export const STYLE_OF = { Mei: "bold", Bo: "bold", Tak: "patient", Chun: "patient", Suki: "quick", Fai: "quick",
                          Kwan: "wall", Ying: "wall", Lok: "steady", Wing: "steady" };

// How likely a play is to stand, from 0 (anyone can beat it) to 1 (nothing left can), judged only by the cards
// nobody has seen yet: never by peeking at hands.
function strengthOf(combo, cards, unseen) {
  if (combo.type === "single") {
    let n = 0; for (const c of unseen) if (c > cards[0]) n++;
    return n === 0 ? 1 : Math.max(0, 1 - n / 7);
  }
  if (combo.type === "pair" || combo.type === "triple") {
    const need = combo.size, top = Math.max(...cards), r0 = rank(top);
    const byRank = new Array(13).fill(0), above = new Array(13).fill(0);
    for (const c of unseen) { byRank[rank(c)]++; if (rank(c) === r0 && c > top) above[r0]++; }
    let n = 0;
    for (let r = r0 + 1; r < 13; r++) if (byRank[r] >= need) n++;
    if (need === 2 && above[r0] && byRank[r0] >= 2) n++; // a higher pair of the same rank
    return n === 0 ? 1 : Math.max(0, 1 - n / (need === 2 ? 4 : 3));
  }
  // five card hands are rarely answered; the higher the kind, the safer
  const top = combo.kind === 3 || combo.kind === 4 ? combo.key : rank(combo.key); // full houses and fours keep a rank, the rest a card
  return Math.min(1, [0, 0.35, 0.5, 0.65, 0.9, 1][combo.kind] + (top / 12) * 0.15);
}

function botMind(hand, played) {
  const mine = new Set(hand), gone = new Set(played);
  const unseen = [];
  for (let c = 0; c < 52; c++) if (!mine.has(c) && !gone.has(c)) unseen.push(c);
  const plays = allPlays(hand).map(p => ({ ...p, s: strengthOf(p.combo, p.cards, unseen) }));
  const withCard = new Map(hand.map(c => [c, []]));
  for (const p of plays) for (const c of p.cards) withCard.get(c).push(p);
  // keep the search small: of the five card hands holding a card, for each kind only the three lowest (to dump)
  // and the three strongest (to win with)
  const sum = p => p.cards.reduce((a, c) => a + c, 0);
  for (const [c, list] of withCard) {
    const keep = new Set();
    for (let k = 1; k <= 5; k++) {
      const kind = list.filter(p => p.combo.size === 5 && p.combo.kind === k);
      if (kind.length <= 6) { kind.forEach(p => keep.add(p)); continue; }
      [...kind].sort((a, b) => sum(a) - sum(b)).slice(0, 3).forEach(p => keep.add(p));
      [...kind].sort((a, b) => b.s - a.s).slice(0, 3).forEach(p => keep.add(p));
    }
    withCard.set(c, list.filter(p => p.combo.size < 5 || keep.has(p)));
  }
  const memo = new Map();
  // the cheapest way to play out these cards: each play costs 1 minus its strength, so a 2 is nearly free
  // and every weak play is a turn you have to get rid of
  function plan(cards) {
    if (!cards.length) return { cost: 0, plays: [] };
    const key = cards.join(",");
    if (memo.has(key)) return memo.get(key);
    const left = new Set(cards);
    let best = null;
    for (const p of withCard.get(cards[0])) {
      if (!p.cards.every(c => left.has(c))) continue;
      const rest = plan(cards.filter(c => !p.cards.includes(c)));
      const cost = rest.cost + 1 - p.s;
      if (!best || cost < best.cost - 1e-9) best = { cost, plays: [p, ...rest.plays] };
    }
    memo.set(key, best);
    return best;
  }
  const without = cards => { const out = new Set(cards); return [...hand].sort(byValue).filter(c => !out.has(c)); };
  return { plays, plan, without, unseen };
}

export function botMove(hand, lead, firstPlay, othersLeft, { style = "steady", played = [] } = {}) {
  const st = STYLES[style] || STYLES.steady;
  const must = required(firstPlay);
  const mind = botMind(hand, played);
  const sorted = [...hand].sort(byValue);
  const now = mind.plan(sorted);
  const threat = othersLeft.length ? Math.min(...othersLeft) : 99;
  const alarm = threat <= st.alarm;
  const weight = p => p.cards.reduce((s, c) => s + c, 0) / p.cards.length;

  if (!lead) {
    let pool = must >= 0 ? mind.plays.filter(p => p.cards.includes(must)) : mind.plays;
    // nearly out: if every play but one is a sure winner, cash the winners first, then go out
    const weak = now.plays.filter(p => p.s < 0.95);
    if (must < 0 && now.plays.length > 1 && weak.length <= 1) {
      const sure = now.plays.find(p => p.s >= 0.95);
      if (sure) return { play: sure.cards };
    }
    let best = null, bestScore = Infinity;
    for (const p of pool) {
      let score = mind.plan(mind.without(p.cards)).cost;
      // someone close to out can't follow a hand bigger than what they hold; don't hand them a single they can top
      if (threat < p.combo.size) score -= 0.3;
      else if (threat === p.combo.size && alarm) score += 1.2 * (1 - p.s);
      if (st.shed) score -= p.combo.size * 0.12;
      score += weight(p) / 5200; // ties: the lower cards go first
      if (score < bestScore) { bestScore = score; best = p; }
    }
    return { play: best.cards };
  }

  const options = mind.plays.filter(p => p.combo.size === lead.combo.size && beats(p.combo, lead.combo));
  if (!options.length) return { pass: true };
  const winners = now.plays.filter(p => p.s >= st.hold).length;
  const late = threat <= (st.late ?? 0);
  // blocking: someone could go out on this trick, so beat it as hard as possible
  if (alarm && threat <= lead.combo.size + 1) {
    const top = options.reduce((a, b) => (b.s > a.s || (b.s === a.s && b.combo.key > a.combo.key) ? b : a));
    return { play: top.cards };
  }
  let best = null, bestScore = -Infinity;
  for (const o of options) {
    const after = mind.plan(mind.without(o.cards));
    if (!after) continue;
    // what playing it saves: a weak card from the plan saves about 1; breaking up a straight costs more than it saves
    let score = now.cost - after.cost + st.eager + (late ? 0.5 : 0);
    const endgame = after.plays.length <= 1 || (after.plays.length === 2 && o.s >= 0.95);
    if (o.s >= st.hold && winners <= (st.spare ?? 1) && !endgame && !alarm && !late) score -= 2; // saved to win the lead back later
    if (endgame) score += 1;
    score -= o.combo.key / 5200;
    if (score > bestScore) { bestScore = score; best = o; }
  }
  return best && bestScore > 0.3 ? { play: best.cards } : { pass: true };
}

// How many cards each person gets: four players 13, three players 17 (the 52nd card goes to whoever holds the 3♦),
// two players 13 with the other 26 left out, face down.
export const SIZES = [2, 3, 4];
export const DEALT = { 2: 13, 3: 17, 4: 13 };

export function deal(random = Math.random, players = 4) {
  const deck = Array.from({ length: 52 }, (_, i) => i);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const each = DEALT[players] || 13;
  const hands = Array.from({ length: players }, (_, s) => deck.slice(s * each, s * each + each));
  if (players === 3) {
    const extra = deck[51];
    const holder = Math.max(0, hands.findIndex(h => h.includes(0))); // the 3♦ is the extra card itself: seat 0 takes it
    hands[holder].push(extra);
  }
  return hands.map(h => h.sort(byValue));
}

// Penalty for cards left: 1 each, doubled from 10, tripled if you never played a card.
export const penalty = (n, dealt = 13) => (n >= dealt ? n * 3 : n >= 10 ? n * 2 : n);

// Two ways to end a round:
//   "last"  play on until only one person holds cards; points by place (public games always use this)
//   "first" the round ends when someone goes out; everyone else pays for the cards they hold (Hong Kong rules)
export const RULES = ["last", "first"];
export const PLACE_POINTS = { 4: [3, 1, -1, -3], 3: [2, 0, -2], 2: [1, -1] };

const BOT_NAMES = ["Mei", "Kwan", "Lok", "Suki", "Tak", "Wing", "Fai", "Ying", "Chun", "Bo"];

// One table of two to four seats (public tables always four). The server runs one per room; the page runs one for games against bots.
// `send(playerId, message)` delivers to a person. Timers are injected so tests can run them instantly.
export class Table {
  constructor({ code = "", mode = "private", send = () => {}, setTimer = (fn, ms) => setTimeout(fn, ms), clearTimer = t => clearTimeout(t),
                now = Date.now, random = Math.random, turnSeconds = 30, botDelay = [700, 1400], rule = "last", seats = 4,
                lobbySeconds = 12, lobbyExtend = 8, lobbyMax = 30, nextSeconds = 9, onChange = () => {} } = {}) {
    // Public tables: the deal comes lobbySeconds after the first person sits; each newcomer pushes it to at least
    // lobbyExtend seconds away, but never past lobbyMax after the first. Four people deal at once.
    Object.assign(this, { code, mode, send, setTimer, clearTimer, now, random, turnSeconds, botDelay,
                          lobbySeconds, lobbyExtend, lobbyMax, nextSeconds, onChange });
    this.rule = mode === "public" ? "last" : RULES.includes(rule) ? rule : "last";
    this.size = mode === "public" ? 4 : SIZES.includes(seats) ? seats : 4;
    this.seats = this.empty(); // { id, name, bot, away, score }
    this.phase = "waiting";
    this.round = 0;
    this.timer = null;
    this.task = null; // the one pending timer, by name, so a server can keep it in an alarm and run it after a restart
    this.startsAt = 0;
    this.history = [];
  }

  empty() { return Array(this.size).fill(null); }
  all() { return [...Array(this.size).keys()]; }

  // ---- people ----
  humans() { return this.seats.filter(s => s && !s.bot); }
  seatOf(id) { return this.seats.findIndex(s => s && s.id === id); }
  status() { return { phase: this.phase, humans: this.humans().length, mode: this.mode }; }

  join(id, name) {
    name = String(name || "Player").replace(/\s+/g, " ").trim().slice(0, 14) || "Player";
    if (this.mode === "public" && rude(name)) name = "Player"; // strangers see public names
    let i = this.seatOf(id);
    if (i >= 0) { // coming back
      const s = this.seats[i];
      s.away = false; s.name = name;
      if (s.wasHuman) { s.bot = false; delete s.wasHuman; if (this.phase === "playing" && this.turn === i) this.queueTurn(); }
      this.broadcast();
      return i;
    }
    if (this.phase !== "waiting") {
      if (this.mode === "public") return -1; // strangers start fresh tables, never a bot's half played hand
      // mid game a newcomer takes over a bot's seat, cards and score included (friend rooms)
      i = this.seats.findIndex(s => s && s.bot && !s.wasHuman);
      if (i < 0) return -1;
      Object.assign(this.seats[i], { id, name, bot: false, away: false });
      if (this.phase === "playing" && this.turn === i) this.queueTurn();
      this.broadcast();
      return i;
    }
    i = this.seats.findIndex(s => !s);
    if (i < 0) return -1;
    this.seats[i] = { id, name, bot: false, away: false, score: 0 };
    if (this.mode === "public") {
      if (this.humans().length === this.size) this.start();
      else {
        const now = this.now();
        if (!this.startsAt) { this.firstAt = now; this.startsAt = now + this.lobbySeconds * 1000; }
        else this.startsAt = Math.min(this.firstAt + this.lobbyMax * 1000, Math.max(this.startsAt, now + this.lobbyExtend * 1000));
        this.schedule(this.startsAt - now, { k: "start" });
      }
    }
    this.broadcast();
    return i;
  }

  // `quit` is someone pressing Leave, not a dropped connection: in a public game they place last.
  leave(id, quit = false) {
    const i = this.seatOf(id);
    if (i < 0) return;
    const s = this.seats[i];
    if (quit && this.mode === "public" && this.phase === "playing" && !this.isOut(i)) s.quit = true;
    if (this.phase === "waiting") {
      this.seats[i] = null;
      // keep seats packed so the host is always seat 0
      this.seats = [...this.seats.filter(Boolean), ...this.empty()].slice(0, this.size);
      if (!this.humans().length) { this.cancel(); this.startsAt = 0; }
    } else {
      s.away = true; s.wasHuman = true; s.bot = true; // a bot plays for you until you come back
      if (!this.humans().length) { this.cancel(); this.phase = "waiting"; this.seats = this.empty(); this.startsAt = 0; this.onChange(this); return; }
      if (this.phase === "playing" && this.turn === i) this.queueTurn();
    }
    this.broadcast();
  }

  // ---- game ----
  start() {
    if (this.phase !== "waiting" || !this.humans().length) return;
    const used = new Set(this.seats.filter(Boolean).map(s => s.name));
    const names = BOT_NAMES.filter(n => !used.has(n));
    for (let i = 0; i < this.size; i++) if (!this.seats[i]) {
      const name = names.splice(Math.floor(this.random() * names.length), 1)[0];
      this.seats[i] = { id: "bot" + i, name, bot: true, away: false, score: 0 };
    }
    this.startsAt = 0;
    this.deal();
  }

  deal() {
    this.cancel();
    this.hands = deal(this.random, this.size);
    this.dealtTo = this.hands.map(h => h.length); // for the never played a card penalty
    this.firstCard = Math.min(...this.hands.flat()); // the 3♦, unless it sits out of a two player deal
    this.phase = "playing";
    this.round++;
    this.turn = this.hands.findIndex(h => h.includes(this.firstCard));
    this.lead = null;      // { seat, cards, combo }
    this.firstPlay = true;
    this.passed = this.all().map(() => false);
    this.last = null;      // what just happened, for the page to animate
    this.result = null;
    this.order = [];       // seats in the order they went out
    this.played = [];      // every card played this round, which bots may remember (anyone watching could)
    this.seats.forEach(s => { delete s.quit; });
    this.queueTurn();
    this.broadcast();
  }

  isOut(seat) { return this.order.includes(seat); }
  active() { return this.all().filter(i => !this.isOut(i)); }
  nextActive(seat) {
    for (let k = 1; k <= this.size; k++) { const i = (seat + k) % this.size; if (!this.isOut(i)) return i; }
    return -1;
  }

  act(seat, move) {
    if (this.phase !== "playing" || seat !== this.turn) return "Not your turn";
    const hand = this.hands[seat];
    if (move.pass) {
      if (!this.lead) return "You're leading, play something";
      this.passed[seat] = true;
      this.last = { seat, pass: true };
      this.next();
      return "";
    }
    const cards = (move.cards || []).map(Number);
    const why = legal(cards, hand, this.lead, this.firstPlay ? this.firstCard : -1);
    if (why) return why;
    this.hands[seat] = hand.filter(c => !cards.includes(c));
    (this.played ||= []).push(...cards);
    this.lead = { seat, cards: [...cards].sort(byValue), combo: classify(cards) };
    this.firstPlay = false;
    this.passed = this.all().map(() => false);
    this.last = { seat, cards: this.lead.cards };
    if (!this.hands[seat].length) {
      this.order.push(seat);
      if (this.rule === "first") return this.finish(seat), "";
      if (this.active().length === 1) { this.order.push(this.active()[0]); return this.finishPlaces(), ""; }
    }
    this.next();
    return "";
  }

  next() {
    if (this.lead && this.active().filter(i => i !== this.lead.seat).every(i => this.passed[i])) {
      // everyone still in passed: the trick is won. Its winner leads, or the next person still in if they went out.
      this.turn = this.isOut(this.lead.seat) ? this.nextActive(this.lead.seat) : this.lead.seat;
      this.lead = null;
      this.passed = this.all().map(() => false);
    } else {
      this.turn = this.nextActive(this.turn);
    }
    this.queueTurn();
    this.broadcast();
  }

  // Play to the last: points by place. Anyone who quit a public game drops below everyone who stayed.
  finishPlaces() {
    this.cancel();
    const stayed = this.order.filter(i => !this.seats[i].quit), quit = this.order.filter(i => this.seats[i].quit);
    const order = [...stayed, ...quit];
    const change = this.all().map(() => 0);
    order.forEach((seat, place) => { change[seat] = PLACE_POINTS[this.size][place]; });
    this.seats.forEach((s, i) => { s.score += change[i]; });
    this.result = { rule: "last", winner: order[0], order, change, left: this.hands.map(h => h.length), hands: this.hands.map(h => [...h]) };
    this.history.push({ round: this.round, winner: this.seats[order[0]].name });
    this.phase = "over";
    this.turn = -1;
    this.lead = null;
    if (this.mode === "public") { this.nextAt = 0; } // one round is one public game; people queue again from the results
    else { this.nextAt = this.now() + this.nextSeconds * 1000; this.schedule(this.nextSeconds * 1000, { k: "again" }); }
    this.broadcast();
  }

  finish(winner) {
    this.cancel();
    const left = this.hands.map(h => h.length);
    const lost = left.map((n, i) => (i === winner ? 0 : penalty(n, this.dealtTo[i])));
    const won = lost.reduce((a, b) => a + b, 0);
    this.seats.forEach((s, i) => { s.score += i === winner ? won : -lost[i]; });
    this.result = { rule: "first", winner, left, change: lost.map((l, i) => (i === winner ? won : -l)), hands: this.hands.map(h => [...h]) };
    this.history.push({ round: this.round, winner: this.seats[winner].name });
    this.phase = "over";
    this.turn = -1;
    this.nextAt = this.now() + this.nextSeconds * 1000;
    this.schedule(this.nextSeconds * 1000, { k: "again" });
    this.broadcast();
  }

  again() {
    if (this.phase !== "over") return;
    this.deal();
  }

  queueTurn() {
    this.cancel();
    const seat = this.turn;
    const s = this.seats[seat];
    if (!s) return;
    if (s.bot) {
      const [lo, hi] = this.botDelay;
      this.deadline = 0;
      this.schedule(lo + this.random() * (hi - lo), { k: "bot", seat });
    } else {
      this.deadline = this.now() + this.turnSeconds * 1000;
      this.schedule(this.turnSeconds * 1000, { k: "timeout", seat });
    }
  }

  botPlay(seat) {
    if (this.phase !== "playing" || this.turn !== seat) return;
    const others = this.active().filter(i => i !== seat).map(i => this.hands[i].length);
    const s = this.seats[seat];
    const style = s.wasHuman ? "steady" : STYLE_OF[s.name] || "steady"; // a bot sitting in for someone just plays the plan
    const m = (this.botFor ? this.botFor(seat) : botMove)(this.hands[seat], this.lead, this.firstPlay ? this.firstCard : -1, others, { style, played: this.played || [] });
    if (this.act(seat, m.pass ? { pass: true } : { cards: m.play })) this.timeout(seat);
  }

  // Ran out of time: pass, or play your lowest card when you have to lead.
  timeout(seat) {
    if (this.phase !== "playing" || this.turn !== seat) return;
    if (this.lead) this.act(seat, { pass: true });
    else this.act(seat, { cards: [this.hands[seat][0]] });
  }

  schedule(ms, task) {
    this.cancel();
    this.task = task; this.taskAt = this.now() + ms;
    this.timer = this.setTimer(() => this.fire(), ms);
  }
  cancel() { if (this.timer) this.clearTimer(this.timer); this.timer = null; this.task = null; }
  // run the pending timer (a server's alarm calls this too)
  fire() {
    const t = this.task;
    this.timer = null; this.task = null;
    if (!t) return;
    if (t.k === "start") this.start();
    else if (t.k === "again") this.again();
    else if (t.k === "bot") this.botPlay(t.seat);
    else if (t.k === "timeout") this.timeout(t.seat);
  }

  // ---- saving: everything but the connections, so a restarted server picks the game up where it was ----
  save() {
    const keep = ["code", "mode", "rule", "size", "seats", "phase", "round", "startsAt", "firstAt", "history", "hands", "dealtTo",
      "firstCard", "turn", "firstPlay", "passed", "last", "result", "order", "played", "nextAt", "deadline", "task", "taskAt"];
    const out = {};
    for (const k of keep) if (this[k] !== undefined) out[k] = this[k];
    out.lead = this.lead ? { seat: this.lead.seat, cards: this.lead.cards } : null;
    return JSON.parse(JSON.stringify(out));
  }
  static restore(data, options) {
    const t = new Table({ ...options, code: data.code, mode: data.mode, rule: data.rule, seats: data.size });
    Object.assign(t, data);
    if (data.lead) t.lead = { ...data.lead, combo: classify(data.lead.cards) };
    t.task = null;
    if (data.task) { const wait = Math.max(0, data.taskAt - t.now()); t.schedule(wait, data.task); }
    return t;
  }

  // ---- messages from people ----
  handle(id, msg) {
    const seat = this.seatOf(id);
    if (seat < 0 || !msg) return;
    if (msg.t === "start") {
      if (this.mode === "private" ? seat === 0 : true) this.start();
    } else if (msg.t === "rule") {
      if (this.mode === "private" && seat === 0 && this.phase === "waiting" && RULES.includes(msg.rule)) { this.rule = msg.rule; this.broadcast(); }
    } else if (msg.t === "seats") {
      // the host sets how many sit at a friends table; never fewer than the people already here
      const n = Number(msg.n);
      if (this.mode === "private" && seat === 0 && this.phase === "waiting" && SIZES.includes(n) && n >= this.humans().length) {
        this.size = n;
        this.seats = [...this.seats.filter(Boolean), ...this.empty()].slice(0, n);
        this.broadcast();
      }
    } else if (msg.t === "leave") {
      this.leave(id, true);
    } else if (msg.t === "play" || msg.t === "pass") {
      const err = this.act(seat, msg.t === "pass" ? { pass: true } : { cards: msg.cards });
      if (err) this.send(id, { t: "nope", why: err });
    } else if (msg.t === "react") {
      const e = String(msg.e || "").slice(0, 8);
      if (REACTIONS.includes(e)) this.broadcastRaw({ t: "react", seat, e });
    }
  }

  // ---- what each person sees ----
  view(seat) {
    return {
      t: "state",
      code: this.code, mode: this.mode, rule: this.rule, size: this.size, phase: this.phase, round: this.round, you: seat,
      order: this.phase === "playing" ? this.order : [],
      startsAt: this.startsAt, nextAt: this.nextAt || 0, now: this.now(),
      seats: this.seats.map((s, i) => s && {
        name: s.name, bot: s.bot && !s.wasHuman, away: !!s.away, score: s.score,
        count: this.hands && this.phase !== "waiting" ? this.hands[i].length : 0,
        passed: this.phase === "playing" ? this.passed[i] : false,
      }),
      turn: this.phase === "playing" ? this.turn : -1,
      deadline: this.phase === "playing" ? this.deadline : 0,
      lead: this.lead ? { seat: this.lead.seat, cards: this.lead.cards, name: describe(this.lead.combo) } : null,
      firstPlay: !!this.firstPlay,
      firstCard: this.firstCard ?? 0,
      last: this.last,
      result: this.phase === "over" ? this.result : null,
      hand: this.hands && seat >= 0 && this.phase !== "waiting" ? this.hands[seat] : [],
    };
  }

  broadcast() {
    this.seats.forEach((s, i) => { if (s && !s.bot) this.send(s.id, this.view(i)); });
    this.onChange(this);
  }

  broadcastRaw(msg) {
    this.seats.forEach(s => { if (s && !s.bot) this.send(s.id, msg); });
  }
}

export const REACTIONS = ["😂", "😤", "👏", "🙏", "😈", "🫠"];

// A plain filter for names strangers see. Letters only, common number swaps undone, so "sh1t" and "s.h.i.t" match too.
// Only words that don't hide inside ordinary names (so no "cock" for Hancock, "rape" for Grapes, "dick" for Dickson).
const RUDE = ["fuck", "shit", "cunt", "nigg", "faggot", "nazi", "hitler", "porn", "pussy", "whore", "slut", "bitch",
  "retard", "penis", "vagina", "jizz", "wank", "chink", "kike", "rapist"];
export function rude(name) {
  const plain = String(name).toLowerCase()
    .replace(/[0@4]/g, m => ({ 0: "o", "@": "a", 4: "a" })[m]).replace(/[1!|]/g, "i").replace(/3/g, "e").replace(/[5$]/g, "s").replace(/7/g, "t")
    .replace(/[^a-z]/g, "");
  return RUDE.some(w => plain.includes(w));
}
