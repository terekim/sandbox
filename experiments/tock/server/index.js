// Tock's Worker. The page is plain files in web/; this answers /api/ and keeps the ledger of who owns which minute.
import { DurableObject } from 'cloudflare:workers';
import { minuteOf, isOpen } from './minute.js';

const PER_NETWORK = 20;     // keeps a day from one network, so one script can't sweep up every minute
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const hash = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('tock:' + s))).slice(0, 32);

// Who you are is a long random secret in a cookie. The server sets it (Safari throws away what a page saves by itself
// after a week), scripts can't read it, and the ledger holds only its hash.
const SECRET = /^[0-9a-f]{32}$/;
const secretOf = req => { const m = /(?:^|;\s*)tock=([0-9a-f]{32})(?:;|$)/.exec(req.headers.get('cookie') || ''); return m && m[1]; };
const cookie = s => ({ 'set-cookie': `tock=${s}; Path=/; Max-Age=34560000; HttpOnly; Secure; SameSite=Lax` });

export default {
  async fetch(req, env) {
    const url = new URL(req.url), path = url.pathname;
    if (!path.startsWith('/api/')) return env.ASSETS.fetch(req);
    // only the local test server (wrangler dev --var TEST:1) lets a request pick its own time and network
    const test = env.TEST === '1', t = test && +req.headers.get('x-test-now') || Date.now();
    const ledger = env.LEDGER.get(env.LEDGER.idFromName('all'));
    try {
      if (req.method === 'GET') {
        if (path === '/api/now') return json({ t });
        if (path === '/api/shelf') { const s = secretOf(req); return s ? json({ toys: await ledger.shelf(await hash(s)) }, 200, cookie(s)) : json({ toys: [] }); }
        if (path === '/api/link') { const s = secretOf(req); return s ? json({ secret: s }) : json({ error: 'none' }, 404); }
        if (path.startsWith('/api/toy/')) {
          const key = path.slice(9), start = minuteOf(key);
          if (start === null || start > t + 5000) return json({ error: 'no such minute' }, 404);
          // everyone watching a minute asks this every few seconds, so the edge answers most of them
          const id = new Request(url.origin + path), c = caches.default, hit = !test && await c.match(id); if (hit) return hit;
          const r = json({ n: await ledger.find(key) }, 200, { 'cache-control': 'public, max-age=2' });
          if (!test) await c.put(id, r.clone()); return r;
        }
      }
      if (req.method === 'POST') {
        // a form on another site can't send JSON here without asking first, and it would be refused
        if (!(req.headers.get('content-type') || '').startsWith('application/json')) return json({ error: 'json only' }, 415);
        const body = await req.json().catch(() => null) || {};
        if (path === '/api/keep') {
          const start = minuteOf(body.key); if (start === null) return json({ error: 'no such minute' }, 400);
          if (!isOpen(start, t)) return json({ error: 'gone' }, 410);
          const s = secretOf(req) || hex(crypto.getRandomValues(new Uint8Array(16)));
          const net = await hash('net:' + (test && req.headers.get('x-test-ip') || req.headers.get('cf-connecting-ip') || 'local'));
          const r = await ledger.keep(body.key, await hash(s), net, t);
          return r.n ? json(r, 200, cookie(s)) : json(r, r.error === 'taken' ? 409 : 429);
        }
        if (path === '/api/join') {       // open a shelf from another phone with its link
          if (!SECRET.test(body.secret || '')) return json({ error: 'bad link' }, 400);
          const toys = await ledger.shelf(await hash(body.secret)); if (!toys.length) return json({ error: 'bad link' }, 404);
          const mine = secretOf(req);
          if (mine && mine !== body.secret && (await ledger.shelf(await hash(mine))).length) return json({ error: 'has shelf' }, 409);
          return json({ toys }, 200, cookie(body.secret));
        }
      }
    } catch (e) { console.error(e && e.stack || e); return json({ error: 'try again' }, 500); }
    return json({ error: 'not found' }, 404);
  }
};

export class Ledger extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS toys (key TEXT PRIMARY KEY, n INTEGER UNIQUE NOT NULL, owner TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS toys_owner ON toys (owner, key);
      CREATE TABLE IF NOT EXISTS nets (net TEXT, day INTEGER, c INTEGER NOT NULL, PRIMARY KEY (net, day));`);
  }
  one(q, ...a) { return this.sql.exec(q, ...a).toArray()[0]; }
  find(key) { const r = this.one('SELECT n FROM toys WHERE key = ?', key); return r ? r.n : null; }
  shelf(owner) { return this.sql.exec('SELECT key, n FROM toys WHERE owner = ? ORDER BY n DESC', owner).toArray(); }
  // No await anywhere in here: nothing else can run between the check and the write.
  keep(key, owner, net, t) {
    const had = this.one('SELECT n, owner FROM toys WHERE key = ?', key);
    if (had) return had.owner === owner ? { n: had.n } : { error: 'taken' };    // the same tap sent twice is still yours
    const last = this.one('SELECT max(substr(key, 1, 8)) AS d FROM toys WHERE owner = ?', owner).d;
    if (last && key.slice(0, 8) <= last) return { error: 'one a day' };         // later days only, so changing time zones gains nothing
    const day = Math.floor(t / 864e5), used = this.one('SELECT c FROM nets WHERE net = ? AND day = ?', net, day);
    if (used && used.c >= PER_NETWORK) return { error: 'busy network' };
    const n = (this.one('SELECT max(n) AS n FROM toys').n || 0) + 1;
    this.sql.exec('INSERT INTO toys (key, n, owner, at) VALUES (?, ?, ?, ?)', key, n, owner, t);
    this.sql.exec('INSERT INTO nets (net, day, c) VALUES (?, ?, 1) ON CONFLICT (net, day) DO UPDATE SET c = c + 1', net, day);
    this.sql.exec('DELETE FROM nets WHERE day < ?', day - 1);
    return { n };
  }
}
