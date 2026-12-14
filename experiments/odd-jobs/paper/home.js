'use strict';
/*
  The front door: the waiting room of Odd Jobs Inc.
  A hanging sign, the queue of applicants, and the time card waiting in the punch clock.
  Everything static is cut once into one sprite; the sign, the people and the card move.
*/
const Home = (() => {
  const P = Paper, C = P.PAL;
  const TYPE = '"Typer", ui-monospace, monospace';
  const FLOOR = 1060;
  const QUEUE = ['s07', 's03', 's15', 's05', 's23', 's02', 's16', 's13', 's06', 's21', 's19', 's25'];
  const H = { punchT: -1, nudgeT: -1 };
  const inBox = (b, x, y) => b && x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3];
  // what a tap on the front page touched
  H.hit = (x, y) => inBox(H.cardBox, x, y) ? 'card' : inBox(H.gramBox, x, y) ? 'gram' : null;

  // ---------- the room ----------
  function room(c, v) {
    // ceiling and cornice
    P.lay(c, P.rect(v.x - 30, v.y - 30, v.w + 60, 90 - v.y, 3, 0), C.cream, 0, { tex: 0.6, edge: false });
    // wallpaper: teal with a broad stripe and a fine cream pinstripe either side
    P.lay(c, P.rect(v.x - 30, 60, v.w + 60, FLOOR - 60, 4, 0), C.teal, 0, { tex: 0.7, edge: false });
    const x0 = Math.floor((v.x - 80) / 96) * 96;
    for (let x = x0; x < v.x + v.w + 96; x += 96) {
      P.lay(c, P.rect(x, 60, 34, 760, 10 + x, 0.8), C.teal2, 0.2, { tex: 0.5, edge: false });
      P.lay(c, P.rect(x - 12, 60, 3, 760, 11 + x, 0.4), 'rgba(239,230,210,.22)', 0, { tex: 0, edge: false });
      P.lay(c, P.rect(x + 43, 60, 3, 760, 12 + x, 0.4), 'rgba(239,230,210,.22)', 0, { tex: 0, edge: false });
    }
    P.lay(c, P.rect(v.x - 30, 52, v.w + 60, 30, 5, 1), C.navy, 2.2);
    P.lay(c, P.rect(v.x - 30, 78, v.w + 60, 10, 6, 0.8), C.mustard, 2.4);
    // wainscot panels under a cream dado rail
    P.lay(c, P.rect(v.x - 30, 820, v.w + 60, FLOOR - 820, 7, 0), C.brown, 0.5, { tex: 0.7, edge: false });
    for (let x = Math.floor((v.x - 60) / 150) * 150; x < v.x + v.w + 150; x += 150) {
      P.lay(c, P.rect(x + 18, 852, 114, FLOOR - 890, 20 + x, 1.2), '#6c4426', 0.8, { tex: 0.6 });
    }
    P.lay(c, P.rect(v.x - 30, 808, v.w + 60, 24, 8, 1), C.cream, 2.4);
    P.lay(c, P.rect(v.x - 30, FLOOR - 18, v.w + 60, 18, 9, 1), C.coffee, 1.6);
    // a chequered floor, rows deepening toward us
    let y = FLOOR, row = 0;
    P.lay(c, P.rect(v.x - 30, FLOOR, v.w + 60, v.y + v.h - FLOOR + 30, 30, 0), '#e6d8bb', 0, { tex: 0.6, edge: false });
    while (y < v.y + v.h + 20) {
      const hgt = 40 * Math.pow(1.42, row), w = 110;
      for (let x = Math.floor((v.x - w) / w) * w + (row % 2 ? w : 0); x < v.x + v.w + w; x += w * 2) {
        P.lay(c, P.rect(x, y, w, hgt, 40 + row * 31 + x, 1.2), '#a8916d', 0.15, { tex: 0.6, edge: false });
      }
      y += hgt; row++;
    }
    // the clock
  }
  function clock(c, x, y, r, seed) {
    P.lay(c, P.ell(x, y, r + 8, r + 8, seed, 1.4), C.coffee, 2.4);
    P.lay(c, P.ell(x, y, r, r, seed + 1, 1.2), C.card, 0.8);
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; P.lay(c, P.rect(x + Math.cos(a) * (r - 13) - 2.5, y + Math.sin(a) * (r - 13) - 2.5, 5, 5, seed + 3 + i, 0.3), C.ink, 0.2, { tex: 0, edge: false }); }
    P.text(c, 'ODD JOBS', x, y + r * 0.42, 11, TYPE, C.ink);
  }
  function hands(c, x, y, r, t) {
    // the real time, so the clock is right
    const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60, h = (d.getHours() % 12) + m / 60;
    const s = (k, w, l, col, a) => { c.save(); c.translate(x, y); c.rotate(a); P.lay(c, P.rect(-w / 2, -l, w, l + 8, k, 0.5), col, 1.2, { tex: 0, edge: false }); c.restore(); };
    s(81, 7, r * 0.5, C.ink, h / 12 * 6.283); s(82, 5, r * 0.75, C.ink, m / 60 * 6.283);
    s(83, 2, r * 0.82, C.tomato, Math.floor(d.getSeconds() + d.getMilliseconds() / 1000) / 60 * 6.283);
    P.lay(c, P.ell(x, y, 5, 5, 84, 0.3), C.tomato, 1.4, { tex: 0 });
  }


  // ---------- the gramophone ----------
  // a brass horn, an oak cabinet, a 78 on the platter. Tap it to start or stop the record.
  function horn() {
    return P.sprite('home:horn', 260, 300, (c) => {
      const L = 236, w = (u) => 7 + 100 * Math.pow(u, 2.6), pts = [];
      for (let u = 0; u <= 1.001; u += 0.05) pts.push([-w(u), 118 - u * L]);
      for (let u = 1; u >= -0.001; u -= 0.05) pts.push([w(u), 118 - u * L]);
      P.lay(c, P.poly(pts, 610, 1), C.mustard, 3);
      // seams between the brass petals
      c.save(); c.strokeStyle = 'rgba(120,84,20,.45)'; c.lineWidth = 2;
      [-0.55, 0, 0.55].forEach(f => { c.beginPath(); for (let u = 0.15; u <= 1; u += 0.05) c.lineTo(f * w(u), 118 - u * L); c.stroke(); });
      c.restore();
      P.lay(c, P.ell(0, 118 - L, 107, 30, 611, 1.4), '#c9952c', 1.6);
      P.lay(c, P.ell(0, 120 - L, 90, 21, 612, 1.2), '#5b3f12', 0.4, { tex: 0.4 });
    });
  }
  function cabinet() {
    return P.sprite('home:gram', 230, 170, (c) => {
      P.lay(c, P.rect(-92, -40, 184, 112, 620, 1.4), C.coffee, 3.2);
      P.lay(c, P.rect(-76, -24, 152, 80, 621, 1.2), '#7a4a26', 0.8);
      P.lay(c, P.rect(-98, -52, 196, 16, 622, 1), '#5e3a1d', 2.4);
      // the crank
      P.lay(c, P.rect(92, 6, 22, 6, 623, 0.4), C.ink, 1.2, { tex: 0 });
      P.lay(c, P.rect(108, 6, 6, 26, 624, 0.4), C.ink, 1.2, { tex: 0 });
      P.lay(c, P.ell(111, 34, 7, 7, 625, 0.4), C.mustard, 1.2);
      P.lay(c, P.rect(-78, 70, 14, 12, 626, 0.4), '#3b2412', 1.2); P.lay(c, P.rect(64, 70, 14, 12, 627, 0.4), '#3b2412', 1.2);
    });
  }
  function note(k) {
    return P.sprite('home:note' + k, 60, 80, (c) => {
      P.lay(c, P.ell(-8, 18, 13, 10, 640 + k, 1), C.navy, 2.2);
      P.lay(c, P.rect(2, -26, 5, 46, 642 + k, 0.4), C.navy, 2.2, { tex: 0 });
      if (k) P.lay(c, P.poly([[5, -26], [22, -14], [20, -6], [5, -16]], 644, 0.6), C.navy, 2.2, { tex: 0 });
    });
  }
  function gramophone(c, v, t, on) {
    const gx = Math.max(v.x + 120, 104), gy = Math.min(v.y + v.h - 34, 1252), k = P.back((t - 1.4) / 0.45);
    if (k <= 0) return;
    c.save(); c.translate(0, (1 - k) * 420);
    const nx = gx + 66, ny = gy - 132, ang = -0.5;
    const hcx = nx + 118 * Math.sin(ang), hcy = ny - 118 * Math.cos(ang);
    P.put(c, horn(), hcx, hcy, ang);
    P.put(c, cabinet(), gx, gy - 72);
    // the record spins; a glint goes round with it
    const rx = gx - 6, ry = gy - 128;
    P.lay(c, P.ell(rx, ry, 70, 17, 630, 0.6), '#1c1a18', 1.6, { tex: 0.2 });
    P.lay(c, P.ell(rx, ry, 20, 5, 631, 0.3), C.tomato, 0.2, { tex: 0 });
    if (on) { const a = t * 4.6; c.fillStyle = 'rgba(255,245,220,.35)'; c.beginPath(); c.ellipse(rx + Math.cos(a) * 44, ry + Math.sin(a) * 10, 12, 2.5, 0, 0, 6.3); c.fill(); }
    // the tone arm swings onto the record when it plays
    const arm = H.armK = (H.armK || 0) + ((on ? 1 : 0) - (H.armK || 0)) * 0.12;
    const ax = gx + 64, ay = gy - 138, hx = ax - 30 - arm * 18, hy = ay + 2 + arm * 10 - (1 - arm) * 14;
    c.save(); c.strokeStyle = C.mustard; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(ax, ay); c.lineTo(hx, hy); c.stroke(); c.restore();
    P.lay(c, P.rect(hx - 9, hy - 5, 14, 12, 632, 0.3), C.ink, 1.2, { tex: 0 });
    // notes drift out of the horn
    if (on) {
      const mx = hcx + 118 * Math.sin(ang), my = hcy - 118 * Math.cos(ang);
      for (let i = 0; i < 4; i++) {
        const ph = (t * 0.42 + i / 4) % 1, a = Math.sin(ph * Math.PI);
        c.globalAlpha = a; P.put(c, note(i % 2), mx - 40 + ph * 150 + Math.sin(t * 2 + i) * 16, my - 20 - ph * 230, Math.sin(t * 1.5 + i) * 0.25, 1.1 + 0.4 * ph, 1.1 + 0.4 * ph); c.globalAlpha = 1;
      }
    }
    c.restore();
    H.gramBox = [gx - 130, ny - 260, gx + 130, gy + 10];
  }

  // ---------- the sign ----------
  function board() {
    return P.sprite('home:board', 650, 430, (c) => {
      P.lay(c, P.rect(-316, -206, 632, 412, 300, 2.4), C.navy, 4);
      P.lay(c, P.rect(-298, -188, 596, 376, 301, 2), C.mustard, 0.8);
      P.lay(c, P.rect(-286, -176, 572, 352, 302, 2), C.navy, 0.8);
      // brass eyelets for the strings
      [-220, 220].forEach((x, i) => { P.lay(c, P.ell(x, -176, 11, 11, 310 + i, 0.6), C.mustard, 1.2); P.lay(c, P.ell(x, -176, 5, 5, 312 + i, 0.4), C.ink, 0, { tex: 0, edge: false }); });
    });
  }
  function sign(c, v, t) {
    const drop = P.back(t / 0.7), sway = Math.sin(t * 1.25) * 0.016 * Math.min(1, t) + (1 - Math.min(1, t / 0.9)) * 0.08;
    const top = 92, cy = 330 - (1 - drop) * 700;
    // strings run from the cornice to the eyelets; they swing with the board
    const ex = [-220, 220].map(x => [360 + Math.cos(sway) * x - Math.sin(sway) * (cy - 176 - top - 30), cy - 176 + Math.sin(sway) * x]);
    c.save(); c.strokeStyle = 'rgba(42,38,34,.75)'; c.lineWidth = 2.4;
    ex.forEach(([x, y], i) => { c.beginPath(); c.moveTo(360 + (i ? 150 : -150), top); c.lineTo(x, y); c.stroke(); });
    c.restore();
    c.save(); c.translate(360, top); c.rotate(sway); c.translate(0, cy - top);
    P.put(c, board(), 0, 0);
    P.letters(c, 'ODD', 0, -62, 142, t - 0.45, 11, { font: '"Title"', mode: 'cut', paper: C.cream, gap: 0.06, depth: 2.6 });
    P.letters(c, 'JOBS', 0, 104, 142, t - 0.6, 21, { font: '"Title"', mode: 'cut', paper: C.mustard, gap: 0.05, depth: 2.6 });
    c.restore();
    // a small tag hung off the corner
    const tk = P.back((t - 1.1) / 0.35);
    if (tk > 0) {
      const s = P.sprite('home:inc', 120, 60, (g) => { P.lay(g, P.rect(-52, -22, 104, 44, 330, 1.6), C.tomato, 2.4); P.text(g, 'INC.', 0, 11, 30, '"Label"', C.card); });
      P.put(c, s, 360 - 262, cy + 206, -0.2 + Math.sin(t * 2.1) * 0.04, tk, tk);
    }
  }

  // ---------- the card and the punch clock ----------
  function card(best) {
    return P.sprite('home:card:' + best, 340, 190, (c) => {
      P.lay(c, P.rect(-160, -84, 320, 168, 400, 1.6), C.card, 3);
      P.lay(c, P.rect(-160, -84, 320, 14, 401, 1), C.tomato, 3.1);
      for (let i = 0; i < 3; i++) P.lay(c, P.rect(-136, 42 + i * 14, 272, 1.5, 402 + i, 0.3), 'rgba(43,58,103,.35)', 0, { tex: 0, edge: false });
      P.text(c, 'CLOCK IN', 0, 22, 42, '"Label"', C.navy);
      P.text(c, best ? 'BEST  ' + best : 'NEW HIRE', 0, -36, 18, TYPE, C.navy);
    });
  }
  function punch() {
    return P.sprite('home:punch', 300, 300, (c) => {
      // a cast iron time recorder: rounded hood, a dial, a brass plate, the card slot on top
      const body = [[-120, -100], [-96, -128], [96, -128], [120, -100], [128, 150], [-128, 150]];
      P.lay(c, P.poly(body, 420, 1.6), C.navy, 3.6);
      P.lay(c, P.rect(-104, -142, 208, 26, 421, 1), C.ink, 3.8, { tex: 0.3 });
      P.lay(c, P.rect(-82, -133, 164, 8, 422, 0.6), '#111', 0, { tex: 0, edge: false });
      P.lay(c, P.ell(0, -8, 74, 74, 423, 1.2), C.mustard, 1.6);
      P.lay(c, P.ell(0, -8, 64, 64, 424, 1), C.card, 0.6);
      for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; P.lay(c, P.rect(Math.cos(a) * 52 - 2, -8 + Math.sin(a) * 52 - 2, 4, 4, 430 + i, 0.2), C.ink, 0, { tex: 0, edge: false }); }
      P.lay(c, P.rect(-62, 96, 124, 30, 425, 1), C.mustard, 1.4);
      P.text(c, 'NO. 40', 0, 117, 17, TYPE, C.ink);
    });
  }

  H.draw = (c, v, t, best) => {
    P.put(c, P.sprite('home:room:' + v.w.toFixed(0) + 'x' + v.h.toFixed(0), v.w, v.h, (g) => { g.translate(-(v.x + v.w / 2), -(v.y + v.h / 2)); room(g, v); }), v.x + v.w / 2, v.y + v.h / 2);
    sign(c, v, t);
    // the queue, facing the punch clock
    const all = QUEUE.map(P.who).filter(Boolean), pool = all.length > 4 ? all : P.cast.filter(d => !d.boss);
    const fit = Math.max(5, Math.min(pool.length, Math.floor((v.w + 60) / 104))), step = Math.min(150, (v.w + 40) / fit);
    // keep the middle of the queue: drop people from both ends
    const cut = Math.floor((pool.length - fit) / 2), list = pool.slice(cut, cut + fit), n = list.length;
    list.forEach((d, i) => {
      const x = 360 + (i - (n - 1) / 2) * step, k = P.back((t - 0.9 - Math.abs(i - (n - 1) / 2) * 0.08) / 0.45);
      if (k <= 0) return;
      // shuffling in line: a small lean, now and then a step
      const lean = Math.sin(t * 1.7 + i * 2.1) * 0.018 + (Math.sin(t * 0.37 + i) > 0.97 ? 0.05 : 0);
      P.stand(c, d, x, FLOOR + 18 + (i % 2) * 16 + (1 - k) * 640, 470 + ((i * 37) % 3) * 26, x < 360 ? 1 : -1, lean);
    });
    gramophone(c, v, t, Records.name === 'home');
    // the time recorder and the card, which bobs until it is punched
    const bottom = v.y + v.h, py = Math.min(bottom - 150, 1250);
    const ck = P.back((t - 1.25) / 0.45);
    if (ck > 0) {
      P.put(c, punch(), 360, py + (1 - ck) * 400);
      hands(c, 360, py - 8 + (1 - ck) * 400, 46, t + 0.5);
      const pt = H.punchT >= 0 ? (t - H.punchT) : -1;
      const into = pt >= 0 ? P.ease(pt / 0.16) : 0;
      const nud = H.nudgeT >= 0 ? Math.max(0, 1 - (t - H.nudgeT) / 0.5) : 0;
      const cy = py - 214 + (1 - ck) * 500 + Math.sin(t * 2.6) * 6 * (1 - into) + into * 120 - Math.sin(nud * Math.PI) * 26;
      H.cardBox = [360 - 180, cy - 110, 360 + 180, py + 160];
      c.save(); c.beginPath(); c.rect(v.x, v.y, v.w, py - 134 - v.y); c.clip();
      P.put(c, card(best), 360, cy, (Math.sin(t * 1.9) * 0.02 - 0.03) * (1 - into));
      c.restore();
    }
    // light from a lamp above the sign, and a vignette
    P.put(c, P.sprite('home:light:' + v.w.toFixed(0) + 'x' + v.h.toFixed(0), v.w, v.h, (g) => {
      const cx0 = 360 - (v.x + v.w / 2), cy0 = 360 - (v.y + v.h / 2);
      let gr = g.createRadialGradient(cx0, cy0, 40, cx0, cy0, 760);
      gr.addColorStop(0, 'rgba(255,236,190,.22)'); gr.addColorStop(1, 'rgba(255,236,190,0)');
      g.fillStyle = gr; g.fillRect(-v.w / 2, -v.h / 2, v.w, v.h);
      gr = g.createRadialGradient(cx0, cy0 + 200, 300, cx0, cy0 + 200, Math.max(v.w, v.h) * 0.85);
      gr.addColorStop(0, 'rgba(20,14,8,0)'); gr.addColorStop(1, 'rgba(20,14,8,.42)');
      g.fillStyle = gr; g.fillRect(-v.w / 2, -v.h / 2, v.w, v.h);
    }), v.x + v.w / 2, v.y + v.h / 2);
  };
  return H;
})();
