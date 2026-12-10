'use strict';
/*
  Cast: the staff. Public domain caricatures (Vanity Fair and friends, 1870s to 1920s), cut out,
  printed in the current job's two inks as paper stickers, and rigged as bobblehead puppets.

  Cast.draw(c, who, x, y, h, o)   who is a figure id or a puppet; feet at (x, y); h = height in stage units.
     o: { flip, nod (radians), open (0..1, mouth), tilt (whole body), squash, shadow (true), big (head scale),
          paper (sticker border, true) }
     returns anchors { neck: {x, y}, chest: {x, y}, top, head: {x, y, r} }
  Cast.head(c, who, x, y, size, o)   just the head (hinged mouth), centred on (x, y), size = head height
  Cast.tag(c, x, y, name, o)          the HELLO name tag every member wears ({ rot, s })
  Cast.puppet(id)                     state { id, nod, open, talk, say(seconds), kick(v), update(dt) } for talking and nodding
  Cast.ids(filter)                    figure ids; filter { kind, build, hat, noBoss }
  Cast.name(id)                       their name
  Cast.BOSS                           the boss's id

  Draw calls must come from inside a Press print pass (the context knows its drum).
*/
const Cast = (() => {
  let defs = [], byId = {}, imgs = {}, BOSS = null;
  const PRINT_H = 820;       // print px for a whole figure
  const BIG = 1.42;          // heads are this much too big
  const HR = 1.8;            // heads print finer than bodies: they get looked at, and shown big

  const NAMES = {
    man: ['Gary', 'Nigel', 'Clive', 'Percy', 'Cyril', 'Stan', 'Roy', 'Bert', 'Walter', 'Hugh', 'Neville', 'Gus', 'Desmond', 'Rex', 'Lionel'],
    woman: ['Doris', 'Mabel', 'Edna', 'Agnes', 'Mavis', 'Ida', 'Vera', 'Ethel', 'Irene', 'Phyllis', 'Brenda', 'Gladys', 'Hilda'],
    other: ['Pat', 'Sam', 'Jo', 'Lou', 'Kit']
  };

  async function load(url) {
    try {
      const base = url.replace(/[^/]*$/, '');
      const list = await (await fetch(url)).json();
      const used = {};
      await Promise.all(list.map(d => new Promise((res) => {
        const im = new Image();
        im.onload = () => { imgs[d.id] = im; res(); };
        im.onerror = () => res();
        im.src = base + d.file;
      })));
      defs = list.filter(d => imgs[d.id]);
      defs.forEach((d, i) => {
        if (d.boss) BOSS = d.id;
        if (!d.name) {
          const pool = NAMES[d.kind] || NAMES.other;
          let k = (i * 7) % pool.length;
          while (used[pool[k]]) k = (k + 1) % pool.length;
          d.name = pool[k]; used[d.name] = 1;
        }
        byId[d.id] = d;
      });
      if (!BOSS && defs.length) BOSS = defs[0].id;
      if (BOSS) byId[BOSS].name = 'The Boss';
    } catch (e) { console.warn('cast', e); }
    return defs.length;
  }

  // ---------- printing ----------
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };

  function dots(c, w, h, f, cell, ang) {
    const a = ang * Math.PI / 180, co = Math.cos(a), si = Math.sin(a), R = Math.hypot(w, h);
    c.beginPath();
    for (let u = -R; u < R; u += cell) for (let v = -R; v < R; v += cell) {
      const x = w / 2 + u * co - v * si, y = h / 2 + u * si + v * co;
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const t = f(x, y); if (t <= 0.04) continue;
      const r = cell * 0.68 * Math.sqrt(Math.min(1, t));
      c.moveTo(x + r, y); c.arc(x, y, r, 0, 7);
    }
    c.fill();
  }

  // a piece of a figure: source rect in figure px, printed at k print px per source px
  // keep(x, y) in piece px, optional: pixels outside it are dropped (a jaw is rounded, not cut square)
  // each figure's own darkest and lightest tones, so faint prints and heavy engravings carry the same ink
  let LEV = [0, 1];
  function levelsOf(img) {
    const n = 160, sc = Math.min(1, n / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * sc)), h = Math.max(1, Math.round(img.height * sc));
    const c = mk(w, h).getContext('2d'); c.drawImage(img, 0, 0, w, h);
    const a = c.getImageData(0, 0, w, h).data, Ls = [];
    for (let i = 0; i < a.length; i += 4) if (a[i + 3] > 200) Ls.push((0.3 * a[i] + 0.59 * a[i + 1] + 0.11 * a[i + 2]) / 255);
    if (Ls.length < 50) return [0, 1];
    Ls.sort((x, y) => x - y);
    let lo = Ls[Math.floor(Ls.length * 0.03)], hi = Ls[Math.floor(Ls.length * 0.97)];
    lo = Math.min(lo, 0.25); hi = Math.max(hi, lo + 0.5);
    return [lo, Math.min(1, hi + 0.04)];
  }
  function printPiece(img, sx, sy, sw, sh, k, fine, seed, keep) {
    sx = Math.max(0, Math.floor(sx)); sy = Math.max(0, Math.floor(sy));
    sw = Math.min(img.width - sx, Math.ceil(sw)); sh = Math.min(img.height - sy, Math.ceil(sh));
    const pad = Math.round(6 + 4 * k);
    const w = sw * k + pad * 2, h = sh * k + pad * 2;
    const src = mk(sw, sh), sc = src.getContext('2d');
    sc.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    const idata = sc.getImageData(0, 0, sw, sh), px = idata.data;
    if (keep) {
      for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) if (!keep(x, y, sw, sh)) px[(y * sw + x) * 4 + 3] = 0;
      sc.putImageData(idata, 0, 0);
    }
    const at = (x, y) => {
      const ix = Math.min(sw - 1, Math.max(0, ((x - pad) / k) | 0)), iy = Math.min(sh - 1, Math.max(0, ((y - pad) / k) | 0));
      return (iy * sw + ix) * 4;
    };
    // silhouette, grown into a sticker with a slightly rough edge
    const sil = mk(w, h), sl = sil.getContext('2d');
    sl.imageSmoothingQuality = 'high';
    sl.drawImage(src, 0, 0, sw, sh, pad, pad, sw * k, sh * k);
    sl.globalCompositeOperation = 'source-in'; sl.fillStyle = '#000'; sl.fillRect(0, 0, w, h);
    const st = mk(w, h), stc = st.getContext('2d');
    const grow = pad * 0.62;
    for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283, r = grow * (0.72 + 0.28 * Math.sin(i * 2.7 + seed)); stc.drawImage(sil, Math.cos(a) * r, Math.sin(a) * r); }
    stc.drawImage(sil, 0, 0);
    const cl = v => v < 0 ? 0 : v > 1 ? 1 : v;
    const role = (n) => {
      const m = mk(w, h), c = m.getContext('2d'); c.fillStyle = '#000';
      const f = (x, y) => {
        const i = at(x, y); if (px[i + 3] < 128) return 0;
        const r = px[i] / 255, g = px[i + 1] / 255, b = px[i + 2] / 255, L = 0.3 * r + 0.59 * g + 0.11 * b;
        if (n === 0) { const v = 1 - cl((L - LEV[0]) / (LEV[1] - LEV[0])); return v > 0.8 ? 1 : Math.pow(cl((v - 0.3) / 0.5), 1.3); }
        return cl((r - b) * 3.2 - 0.12) * cl((L - 0.28) / 0.25) * 0.72;
      };
      dots(c, w, h, f, (n === 0 ? 4.6 : 5.2) * fine, n === 0 ? 22 : 67);
      return m;
    };
    return { w, h, pad, k, sticker: st, d: [role(0), role(1)] };
  }

  // hair that pokes a little past the head box would be sliced flat: widen the box to take it in
  function fitHead(d, img) {
    if (d.__fit) return;
    d.__fit = true;
    const c = mk(img.width, d.mouth).getContext('2d');
    c.drawImage(img, 0, 0);
    const a = c.getImageData(0, 0, img.width, d.mouth).data;
    let L = img.width, R = 0;
    for (let y = 0; y < d.mouth; y++) for (let x = 0; x < img.width; x++) if (a[(y * img.width + x) * 4 + 3] > 128) { if (x < L) L = x; if (x > R) R = x; }
    const cap = 0.13 * (d.hr - d.hl);
    if (L < d.hl && d.hl - L <= cap) d.hl = Math.max(0, L - 2);
    if (R > d.hr && R - d.hr <= cap) d.hr = Math.min(img.width, R + 3);
  }

  const printed = {};
  function piecesOf(id) {
    let P = printed[id];
    if (P) return P;
    const d = byId[id], img = imgs[id];
    fitHead(d, img);
    LEV = levelsOf(img);
    const k = PRINT_H / d.h;
    const hl = d.hl, hw = d.hr - d.hl;
    // the jaw narrows toward the neck, like a chin, so collars and shoulders are not cut square
    // the top of the head is rounded at the corners, so collars and shoulders that rise beside it drop out
    const dome = (x, y, w, h) => { const u = Math.abs((x - w / 2) / (w / 2 + 2)), v = Math.abs((y - h * 0.45) / (h * 0.6)); return u * u * u + v * v * v <= 1; };
    const chin = (x, y, w, h) => { const u = (x - w / 2) / (w / 2 + 2), v = y / (h * 1.3); return u * u + v * v <= 1; };
    P = printed[id] = {
      k,
      body: printPiece(img, 0, d.neck - 2, d.w, d.h - d.neck + 2, k, 1, 1),
      jaw: printPiece(img, hl, d.mouth, hw, d.neck - d.mouth + 4, k * BIG * HR, 0.8, 2, chin),
      top: printPiece(img, hl, 0, hw, d.mouth + 1, k * BIG * HR, 0.8, 3, dome)
    };
    return P;
  }
  function preprint(onDone) {
    const ids = defs.map(d => d.id); let i = 0;
    const step = () => {
      const t0 = performance.now();
      while (i < ids.length && performance.now() - t0 < 30) piecesOf(ids[i++]);
      if (i < ids.length) setTimeout(step, 16); else if (onDone) onDone();
    };
    step();
  }

  // coloured copies, kept in a small cache
  const colored = new Map();
  function tint(canvas, key, col) {
    const kk = key + col;
    let v = colored.get(kk);
    if (v) { colored.delete(kk); colored.set(kk, v); return v; }
    v = mk(canvas.width, canvas.height);
    const c = v.getContext('2d');
    c.drawImage(canvas, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = col; c.fillRect(0, 0, v.width, v.height);
    colored.set(kk, v);
    if (colored.size > 90) colored.delete(colored.keys().next().value);
    return v;
  }
  let uid = 0;
  function keyOf(o) { if (!o.__k) o.__k = 'p' + (uid++) + ':'; return o.__k; }

  // print one piece on the current drum at (x, y) top left, size (w, h) in stage units
  function stamp(c, pc, x, y, s, o) {
    const k = c.__drum;
    if (k == null) return;
    const w = pc.w * s, h = pc.h * s;
    const g0 = c.globalCompositeOperation;
    if (o.paper !== false) {
      c.globalCompositeOperation = 'destination-out';
      c.__draw(pc.sticker, x, y, w, h);
      c.globalCompositeOperation = g0;
    }
    c.__draw(tint(pc.d[k], keyOf(pc) + k, Press.ink(k)), x, y, w, h);
  }

  // ---------- puppets ----------
  function draw(c, who, x, y, hgt, o) {
    o = o || {};
    const P = typeof who === 'object' ? who : null;
    const id = P ? P.id : who;
    const d = byId[id];
    if (!d) return null;
    const pr = piecesOf(id);
    const nod = (o.nod != null ? o.nod : P ? P.nod : 0) || 0;
    const open = Math.max(0, Math.min(1, (o.open != null ? o.open : P ? P.open : 0) || 0));
    const big = o.big || 1;
    const s = hgt / (d.h * pr.k);      // stage units per print px
    const flip = (o.flip ? -1 : 1);
    const sq = o.squash || 0;
    c.save();
    c.translate(x, y);
    if (o.tilt) c.rotate(o.tilt);
    c.scale(flip * (1 + sq * 0.5), 1 - sq);
    // ground shadow
    if (o.shadow !== false) {
      c.save(); c.fillStyle = 'rgba(30,26,36,.28)';
      c.beginPath(); c.ellipse(0, 0, d.w * pr.k * s * 0.4, 12 * s / 0.6, 0, 0, 7); c.fill(); c.restore();
    }
    const left = -d.hx * pr.k * s;
    // body
    const b = pr.body, bodyTop = -(d.h - d.neck + 2) * pr.k * s;
    stamp(c, b, left - b.pad * s, bodyTop - b.pad * s, s, o);
    // head on a spring at the neck
    const neckY = bodyTop + 6 * s;
    c.translate(0, neckY);
    c.rotate(nod);
    if (big !== 1) c.scale(big, big);
    const anchors = headAt(c, pr, d, s, open, o);
    c.restore();
    const R = d.hx;
    return {
      neck: { x: x, y: y + neckY },
      chest: { x: x + flip * ((d.hx * 0.15)) * pr.k * s, y: y + neckY + (d.h - d.neck) * pr.k * s * 0.2 },
      top: y + neckY - (d.neck * pr.k * BIG * s * big),
      head: { x: x + flip * anchors.cx, y: y + neckY + anchors.cy * big, r: anchors.r * big },
      w: d.w * pr.k * s, R
    };
  }
  // draws a head whose neck pivot is at the current origin
  function headAt(c, pr, d, s, open, o) {
    const K = pr.k * BIG * s;
    const hx0 = (d.hl - d.hx) * K;
    const jaw = pr.jaw, top = pr.top, hs = s / HR;
    const jawTop = -(d.neck - d.mouth) * K;
    const topY = jawTop - d.mouth * K;
    const hw = (d.hr - d.hl) * K, jh = (d.neck - d.mouth) * K;
    const side = d.face > 0 ? 1 : d.face < 0 ? -1 : 0;
    // profiles open on a hinge behind the ear; faces seen from the front drop the jaw
    const back = side > 0 ? d.hl : side < 0 ? d.hr : (d.hl + d.hr) / 2;
    const pvx = (back - d.hx) * K, pvy = jawTop;
    const drop = side ? 0 : open * jh * 0.5;
    if (open > 0.04) {
      // the dark inside the mouth, only at the front of the face
      c.save();
      c.beginPath();
      if (side) {
        const fx = side > 0 ? hx0 + hw * 0.42 : hx0 - hw * 0.08;
        c.rect(fx, jawTop - hw * 0.25, hw * 0.66, hw * 0.5);
        c.clip();
        c.translate(hx0 - top.pad * hs, topY - top.pad * hs);
        if (c.__drum === 0) c.__draw(tint(top.sticker, keyOf(top) + 'm', Press.ink(0)), 0, top.h * hs * 0.03, top.w * hs, top.h * hs * 0.99);
        else { const g0 = c.globalCompositeOperation; c.globalCompositeOperation = 'destination-out'; c.__draw(top.sticker, 0, top.h * hs * 0.03, top.w * hs, top.h * hs * 0.99); c.globalCompositeOperation = g0; }
      } else {
        c.ellipse(hx0 + hw / 2, jawTop + drop * 0.45, hw * 0.2, drop * 0.55 + hw * 0.03, 0, 0, 7);
        c.fillStyle = Press.tone(1, 0); c.fill();
      }
      c.restore();
    }
    stamp(c, jaw, hx0 - jaw.pad * hs, jawTop + drop - jaw.pad * hs, hs, o);
    c.save();
    c.translate(pvx, pvy); c.rotate(-side * open * 0.1); c.translate(-pvx, -pvy);
    stamp(c, top, hx0 - top.pad * hs, topY - top.pad * hs, hs, o);
    c.restore();
    return { cx: hx0 + hw / 2, cy: topY + (d.neck * K) / 2, r: Math.max(hw, d.neck * K) / 2 };
  }
  // just the head, centred, size = its height
  function head(c, who, x, y, size, o) {
    o = o || {};
    const P = typeof who === 'object' ? who : null;
    const id = P ? P.id : who, d = byId[id];
    if (!d) return;
    const pr = piecesOf(id);
    const s = size / (d.neck * pr.k * BIG);
    const open = (o.open != null ? o.open : P ? P.open : 0) || 0;
    const nod = (o.nod != null ? o.nod : P ? P.nod : 0) || 0;
    c.save();
    c.translate(x, y);
    if (o.flip) c.scale(-1, 1);
    c.rotate(nod);
    const K = pr.k * BIG * s, midX = ((d.hl + d.hr) / 2 - d.hx) * K;
    c.translate(-midX, size / 2);
    headAt(c, pr, d, s, open, o);
    c.restore();
  }

  // a bust: neck at (x, y), head height = size, the body hangs below (behind a desk or a wall)
  function bust(c, who, x, y, size, o) {
    const id = typeof who === 'object' ? who.id : who, d = byId[id];
    if (!d) return null;
    const pr = piecesOf(id);
    const hgt = size * d.h / (d.neck * BIG);
    const s = hgt / (d.h * pr.k);
    return draw(c, who, x, y + (d.h - d.neck + 2) * pr.k * s - 6 * s, hgt, o);
  }

  function puppet(id) {
    const p = {
      id, nod: 0, nodV: 0, nodTo: 0, open: 0, talk: false, talkLeft: 0, t: Math.random() * 10,
      say(dur) { p.talkLeft = Math.max(p.talkLeft, dur); },
      update(dt) {
        p.t += dt;
        if (p.talkLeft > 0) { p.talkLeft -= dt; p.talk = true; } else if (p.talkLeft > -1) { p.talkLeft = -1; p.talk = false; }
        p.open = p.talk ? Math.max(0, Math.sin(p.t * 17) * 0.62 + Math.sin(p.t * 29 + 1) * 0.38) : p.open * Math.pow(0.001, dt);
        // springy nod toward nodTo
        const k = 90, damp = 9;
        p.nodV += ((p.nodTo - p.nod) * k - p.nodV * damp) * dt;
        p.nod += p.nodV * dt;
      },
      kick(v) { p.nodV += v; }
    };
    return p;
  }

  // ---------- name tag ----------
  function tag(c, x, y, name, o) {
    o = o || {};
    const s = o.s || 1;
    c.save(); c.translate(x, y); c.rotate(o.rot || 0); c.scale(s, s);
    c.fillStyle = '#fbf6ec';
    c.beginPath(); c.roundRect(-58, -38, 116, 76, 7); c.fill();
    c.fillStyle = Press.tone(1, 0);
    c.beginPath(); c.roundRect(-58, -38, 116, 26, [7, 7, 0, 0]); c.fill();
    c.fillStyle = '#fbf6ec'; c.font = '18px Anton'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.fillText('HELLO', 0, -18);
    c.fillStyle = Press.tone(1, 0.35);
    const fs = name.length > 7 ? 21 : name.length > 5 ? 25 : 29;
    c.font = fs + 'px Marker'; c.fillText(name, 0, 26);
    c.restore();
  }

  function ids(f) {
    f = f || {};
    return defs.filter(d => (!f.kind || d.kind === f.kind) && (!f.build || d.build === f.build) && (f.hat == null || !!d.hat === f.hat) && (!f.noBoss || d.id !== BOSS)).map(d => d.id);
  }

  return {
    load, preprint, draw, bust, head, puppet, tag, ids,
    name: (id) => byId[id] ? byId[id].name : '',
    def: (id) => byId[id],
    get BOSS() { return BOSS; },
    get count() { return defs.length; }
  };
})();
