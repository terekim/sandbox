// big-two: rooms for Big Two. One Durable Object per table runs the same Table as the page,
// so the server deals, checks every play and only ever tells you your own cards.
//
//   GET  /new                 a fresh private room code
//   GET  /quick               a public table that is still filling up, plus how many people are playing
//   GET  /online              how many people are playing
//   GET  /ws?room=CODE&id=..&name=..   join a table (WebSocket)
//
// Built to keep going: connections hibernate (a table costs nothing while people think), the one pending
// timer lives in a Durable Object alarm, and every change is saved, so a server restart or an update
// doesn't lose a game. People reconnect and carry on.

import { Table } from "../engine.js";

// web pages allowed to call; the phone apps send no Origin at all and are always let in
const ALLOWED_ORIGINS = ["https://terekim.github.io", "http://localhost:8000", "http://127.0.0.1:8000", "http://localhost:8081"];
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ"; // no I, L, O: easy to read out loud
// per address per minute; generous because mobile carriers put many people behind one address,
// but enough to stop one script spamming rooms (NO_LIMITS turns them off for the swarm test)
const LIMITS = { new: 60, quick: 300 };

export default {
  async fetch(request, env) {
    const origin = request.headers.get("origin") || "";
    const cors = ALLOWED_ORIGINS.includes(origin) ? corsHeaders(origin) : {};
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    const url = new URL(request.url);
    const lobby = () => env.TABLES.get(env.TABLES.idFromName("lobby"));
    const ip = request.headers.get("cf-connecting-ip") || "local";

    if (["/new", "/quick", "/online"].includes(url.pathname)) {
      if (origin && !cors["access-control-allow-origin"]) return json({ error: "not allowed" }, 403, {});
      const r = await lobby().fetch(`https://do/lobby${url.pathname}?ip=${encodeURIComponent(ip)}`);
      return json(await r.json(), r.status, cors);
    }

    if (url.pathname === "/ws") {
      if (request.headers.get("upgrade") !== "websocket") return new Response("expected a websocket", { status: 426 });
      if (origin && !ALLOWED_ORIGINS.includes(origin)) return new Response("not allowed", { status: 403 });
      const code = (url.searchParams.get("room") || "").toUpperCase();
      if (!/^[A-Z]{4}$|^P[A-Z0-9]{7}$/.test(code)) return new Response("bad room", { status: 400 });
      return env.TABLES.get(env.TABLES.idFromName(code)).fetch(request);
    }

    if (url.pathname === "/") return new Response("big-two rooms are up", { headers: cors });
    return json({ error: "not found" }, 404, cors);
  },
};

// Each Durable Object is either one table or the lobby (the object named "lobby").
export class Tables {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.table = null;
    this.lobbyState = null;
    this.reported = -1;
    this.reportedAt = 0;
    this.pending = []; // reports to the lobby, awaited before each event finishes so none are dropped
    // pings answered without waking the table
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"t":"ping"}', '{"t":"pong"}'));
    ctx.blockConcurrencyWhile(async () => {
      const saved = await ctx.storage.get("table");
      if (saved) this.table = Table.restore(saved, this.options());
      this.lobbyState = (await ctx.storage.get("lobby")) || null;
    });
  }

  // timings can be sped up for the swarm test with TIME_SCALE (0.1 = ten times faster)
  options() {
    const k = Number(this.env.TIME_SCALE || 1);
    return {
      send: (id, msg) => this.deliver(id, msg),
      onChange: t => this.changed(t),
      setTimer: (fn, ms) => { this.ctx.storage.setAlarm(Date.now() + ms); return 1; },
      clearTimer: () => { this.ctx.storage.deleteAlarm(); },
      turnSeconds: 30 * k, lobbySeconds: 12 * k, lobbyExtend: 8 * k, lobbyMax: 30 * k, nextSeconds: 9 * k,
      botDelay: [700 * k, 1400 * k],
    };
  }

  async alarm() {
    const t = this.table;
    if (!t || !t.task) return;
    if (Date.now() < t.taskAt - 5) { await this.ctx.storage.setAlarm(t.taskAt); return; }
    t.fire();
    await this.flush();
  }
  async flush() { while (this.pending.length) await Promise.all(this.pending.splice(0)); }

  // every change: save it, and tell the lobby how many people sit here
  changed(t) {
    this.ctx.storage.put("table", t.save());
    if (t.mode === "public" || t.code.length === 4) {
      const humans = t.humans().length;
      // on every change in headcount, and every few minutes anyway so a long quiet game stays counted
      const key = humans + t.phase;
      if (key !== this.reported || Date.now() - this.reportedAt > 5 * 60 * 1000) {
        this.reported = key;
        this.reportedAt = Date.now();
        const lobby = this.env.TABLES.get(this.env.TABLES.idFromName("lobby"));
        this.pending.push(lobby.fetch(`https://do/lobby/report?code=${t.code}&humans=${humans}&phase=${t.phase}&at=${Date.now()}`).catch(() => {}));
      }
    }
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/lobby")) return this.lobby(url);
    if (url.pathname === "/status") {
      const t = this.table;
      return json(t ? { ...t.status(), empty: t.status().humans === 0 && t.phase === "waiting" } : { empty: true, phase: "waiting", humans: 0 }, 200, {});
    }

    // a person joining over a WebSocket
    const code = url.searchParams.get("room").toUpperCase();
    const id = (url.searchParams.get("id") || "").slice(0, 40);
    const name = url.searchParams.get("name") || "Player";
    const mode = code.startsWith("P") && code.length === 8 ? "public" : "private";
    if (!id) return new Response("no id", { status: 400 });
    if (!this.table || (this.table.phase === "waiting" && this.table.humans().length === 0)) {
      if (this.table) this.table.cancel();
      this.table = new Table({ code, mode, ...this.options() });
    }
    // an older connection for the same person (another tab, a reconnect) is closed, quietly
    for (const old of this.ctx.getWebSockets(id)) { try { old.serializeAttachment({ id, replaced: true }); old.close(4000, "opened elsewhere"); } catch {} }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server, [id]);
    server.serializeAttachment({ id });
    const seat = this.table.join(id, name);
    if (seat < 0) {
      server.send(JSON.stringify({ t: "full" }));
      server.serializeAttachment({ id, replaced: true });
      server.close(4001, "full");
    }
    await this.flush();
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, data) {
    const { id } = ws.deserializeAttachment() || {};
    if (!id || !this.table) return;
    let msg; try { msg = JSON.parse(data); } catch { return; }
    if (msg.t === "ping") return ws.send('{"t":"pong"}');
    this.table.handle(id, msg);
    await this.flush();
  }

  async webSocketClose(ws) { this.gone(ws); await this.flush(); }
  async webSocketError(ws) { this.gone(ws); await this.flush(); }
  gone(ws) {
    const { id, replaced } = ws.deserializeAttachment() || {};
    if (!id || replaced || !this.table) return;
    const still = this.ctx.getWebSockets(id).some(w => w !== ws && w.readyState === 1);
    if (!still) this.table.leave(id);
  }

  deliver(id, msg) {
    const text = JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets(id)) { try { ws.send(text); } catch {} }
  }

  // ---- the lobby ----
  // It hands out one public table at a time and sends exactly four people to it, so a rush never overfills a
  // table. Someone who takes a code and never shows up just leaves a seat for a bot.
  // Tables report how many people sit at them, which gives the online count. It also limits how fast
  // one visitor can make rooms.
  async lobby(url) {
    const L = this.lobbyState ||= { open: null, tables: {}, hits: {} };
    const now = Date.now();
    const path = url.pathname.replace("/lobby", "");
    const ip = url.searchParams.get("ip") || "?";

    if (path === "/report") {
      const code = url.searchParams.get("code"), humans = Number(url.searchParams.get("humans")) || 0;
      const at = Number(url.searchParams.get("at")) || now;
      const known = L.tables[code];
      if (known && known.sent > at) return json({ ok: true, stale: true }, 200, {}); // an older report arriving late
      L.tables[code] = { humans, at: now, sent: at };
      // the open public table has dealt: send the next people to a new one
      if (L.open && L.open.code === code && url.searchParams.get("phase") !== "waiting") L.open.started = true;
      await this.ctx.storage.put("lobby", L);
      return json({ ok: true }, 200, {});
    }

    for (const [code, t] of Object.entries(L.tables)) if (now - t.at > 15 * 60 * 1000 || (t.humans === 0 && now - t.at > 60 * 1000)) delete L.tables[code];
    const online = Object.values(L.tables).reduce((n, t) => n + t.humans, 0);
    if (path === "/online") return json({ online }, 200, {});

    // per visitor limits for making rooms and finding games
    const minute = Math.floor(now / 60000);
    for (const k of Object.keys(L.hits)) if (!k.startsWith(minute + ":")) delete L.hits[k];
    const key = `${minute}:${path}:${ip}`;
    L.hits[key] = (L.hits[key] || 0) + 1;
    const limit = path === "/new" ? LIMITS.new : LIMITS.quick;
    if (L.hits[key] > limit && !this.env.NO_LIMITS) return json({ error: "slow down" }, 429, {});

    if (path === "/new") {
      for (let i = 0; i < 6; i++) {
        const code = randomCode(4);
        const st = await (await this.env.TABLES.get(this.env.TABLES.idFromName(code)).fetch("https://do/status")).json();
        if (st.empty) { await this.ctx.storage.put("lobby", L); return json({ code }, 200, {}); }
      }
      return json({ error: "try again" }, 503, {});
    }

    if (path === "/quick") {
      // decided and counted in one step, with nothing awaited in between, so a rush can't overfill a table
      const open = L.open;
      const maxAge = 40 * 1000 * Number(this.env.TIME_SCALE || 1); // a table deals within 30 seconds
      if (open && open.given < 4 && !open.started && now - open.at < maxAge) {
        open.given++;
        await this.ctx.storage.put("lobby", L);
        return json({ code: open.code, online }, 200, {});
      }
      L.open = { code: "P" + randomCode(7, LETTERS + "23456789"), at: now, given: 1 };
      await this.ctx.storage.put("lobby", L);
      return json({ code: L.open.code, online }, 200, {});
    }
    return json({ error: "not found" }, 404, {});
  }
}

function randomCode(n, alphabet = LETTERS) {
  const bytes = crypto.getRandomValues(new Uint8Array(n));
  return [...bytes].map(b => alphabet[b % alphabet.length]).join("");
}

function corsHeaders(origin) {
  return { "access-control-allow-origin": origin, "access-control-allow-methods": "GET, OPTIONS", "access-control-max-age": "86400", vary: "origin" };
}

function json(body, status, cors) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...cors } });
}
