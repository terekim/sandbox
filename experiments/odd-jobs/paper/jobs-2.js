'use strict';
// Paper jobs: sneak, dont, pump, nod. Ported from ../js/games-core.js and ../js/games-boss.js. See STYLE.md.
Object.assign(Jobs, (() => {
  const P = Paper, C = P.PAL, J = {};
  const MONO = '"Typer", ui-monospace, monospace', ULTRA = '"Label"';

  // ---------- local helpers ----------
  // a soft contact shadow on the floor (cheap: one ellipse, no blur)
  function blob(c, x, y, rx, ry, a = 0.24) { c.fillStyle = `rgba(40,20,10,${a})`; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); }
  // a flat fill with no shadow or fibre: for fine repeated patterns baked into scenery
  function flat(c, pts, col) { c.fillStyle = col; P.path(c, pts); c.fill(); }
  // a rounded box centred on 0,0, with an optional tail on the bottom edge: { x, w, tx, ty }
  function rbox(w, h, r, tail) {
    const pts = [], x0 = -w / 2, y0 = -h / 2, x1 = w / 2, y1 = h / 2;
    const arc = (cx, cy, a0) => { for (let i = 0; i <= 4; i++) { const a = a0 + i / 4 * Math.PI / 2; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
    arc(x1 - r, y0 + r, -Math.PI / 2); arc(x1 - r, y1 - r, 0);
    if (tail) { pts.push([tail.x + tail.w, y1]); pts.push([tail.tx, tail.ty]); pts.push([tail.x - tail.w, y1]); }
    arc(x0 + r, y1 - r, Math.PI / 2); arc(x0 + r, y0 + r, Math.PI);
    return pts;
  }
  // a speech bubble cut from card, its words fitted to the width
  function bubble(key, word, o) {
    const w = o.w, h = o.h;
    return P.sprite('j2bub:' + key + ':' + word, w + 40, h + 90, (c) => {
      P.lay(c, P.poly(rbox(w, h, o.r || 34, o.tail), o.seed || 77, 2.2, 16), o.col || C.card, o.depth || 3);
      c.font = o.size + 'px ' + (o.font || ULTRA);
      const fw = c.measureText(word).width, s = Math.min(o.size, o.size * (w - 56) / fw);
      P.text(c, word, 0, s * 0.36, s, o.font || ULTRA, o.ink || C.ink);
    });
  }
  // sprites a job will need later, cut one per frame while the command card covers the scene,
  // so nothing is cut mid play (a first look, a new word, a bigger balloon)
  function warmer(list) { return () => { if (list.length) list.shift()(); }; }
  // a little tag with one word or sign on it
  function tag(key, word, w, h, col, ink, size, seed, rot = 0) {
    return P.sprite('j2tag:' + key, w + 20, h + 20, (c) => { c.rotate(rot); P.lay(c, P.rect(-w / 2, -h / 2, w, h, seed, 2), col, 2.6); P.text(c, word, 0, size * 0.36, size, ULTRA, ink); });
  }

  // ======================================================================
  // SNEAK: hold to tiptoe across the parlour; freeze when the reader looks up.
  // ======================================================================
  J.sneak = {
    id: 'sneak', verb: 'Sneak', hint: 'hold', dur: 5, fired: 'Got caught',
    make(g) {
      const v = g.view, FY = 1120, X0 = 120, X1 = 560, SPD = 210;
      const AX = 380, SEAT = 800, RH = 520, RFEET = 1050, SH = 470;
      const p = { x: X0, moving: false, walk: 0, caught: false, got: false, stepT: 0 };
      let holding = false, heySaid = false, tt = 0, caughtT = -1, gotT = -1;
      // the reader's routine: read, a tell (the paper twitches), then a look
      const readFirst = g.rand(1.3, 1.7);
      const tellLen = [0.45, 0.36, 0.28][g.level - 1];
      const lookLen = [0.75, 0.85, 0.95][g.level - 1];
      const w = { st: 'read', t: 0, next: readFirst, k: 0, tellT: -9 };
      // who reads (sometimes the boss) and who sneaks
      const watcher = g.chance(0.5) ? g.boss() : g.staff(1)[0];
      const sneaker = g.staff(3).find(d => d !== watcher) || g.staff(1)[0];
      const wp = watcher ? g.puppet(watcher) : null, sp = sneaker ? g.puppet(sneaker) : null;

      const scene = () => g.bake('sneak', (c) => {
        const WB = 880;
        // forest wallpaper with a small leaf lattice
        Jobs.wall(c, v, C.forest, WB);
        c.save(); c.globalAlpha = 0.28;
        for (let y = Math.floor(v.y / 64) * 64; y < 650; y += 64) for (let x = Math.floor(v.x / 64) * 64 - 64; x < v.x + v.w + 64; x += 64) {
          const ox = x + ((y / 64) % 2 ? 32 : 0);
          flat(c, [[ox, y - 13], [ox + 8, y], [ox, y + 13], [ox - 8, y]], C.leaf);
        }
        c.restore();
        // the dado rail and wainscot
        P.lay(c, P.rect(v.x - 30, 640, v.w + 60, WB - 640, 1101, 0), C.brown, 0.6, { tex: 0.7, edge: false });
        for (let x = Math.floor((v.x - 60) / 140) * 140; x < v.x + v.w + 140; x += 140) P.lay(c, P.rect(x + 16, 676, 108, WB - 712, 1110 + x, 1.2), C.coffee, 0.5, { tex: 0.6 });
        P.lay(c, P.rect(v.x - 30, 628, v.w + 60, 24, 1102, 1), C.kraft2, 2.2);
        // night window between red drapes
        P.lay(c, P.rect(244, 118, 272, 322, 1120, 1.5), C.card, 1.6);
        P.lay(c, P.rect(262, 136, 236, 286, 1121, 1.2), C.navy, 0.4);
        P.lay(c, P.ell(430, 210, 40, 40, 1122, 1.2), C.mustard, 1);
        P.lay(c, P.ell(450, 196, 36, 36, 1123, 1.2), C.navy, 0.2, { edge: false });
        [[300, 180], [350, 250], [290, 330], [460, 330], [400, 160]].forEach(([x, y], i) => P.lay(c, P.star(x, y, 7, 3, 4, 1124 + i), C.cream, 0.6, { tex: 0 }));
        P.lay(c, P.rect(374, 136, 12, 286, 1130, 0.8), C.card, 1.2); P.lay(c, P.rect(262, 274, 236, 12, 1131, 0.8), C.card, 1.2);
        P.lay(c, P.rect(232, 424, 296, 22, 1132, 1), C.cream, 2);
        for (const s of [-1, 1]) {
          const m = (x) => s < 0 ? x : 760 - x;
          P.lay(c, P.poly([[m(192), 100], [m(304), 100], [m(274), 300], [m(300), 524], [m(186), 524], [m(214), 300]], 1140 + s, 2.4), C.tomato, 2.2);
          for (let k = 0; k < 3; k++) { const x = m(222 + k * 26); P.lay(c, P.poly([[x - 2, 106], [x + 2, 106], [x + 3, 512], [x - 3, 512]], 1145 + k + s * 3, 1), 'rgba(200,69,45,.8)', 0, { tex: 0.3, edge: false }); }
          P.lay(c, P.rect(m(244) - 42, 292, 84, 18, 1150 + s, 1), C.mustard, 2.6);
        }
        P.lay(c, P.rect(196, 88, 368, 14, 1155, 0.8), C.mustard, 2.4);
        P.lay(c, P.ell(196, 95, 13, 13, 1156, 0.8), C.mustard, 2.6); P.lay(c, P.ell(564, 95, 13, 13, 1157, 0.8), C.mustard, 2.6);
        // a little framed ship on the right
        P.lay(c, P.rect(590, 200, 106, 130, 1160, 1.5), C.kraft2, 1.8);
        P.lay(c, P.rect(602, 212, 82, 106, 1161, 1), C.sky, 0.4);
        P.lay(c, P.rect(602, 284, 82, 34, 1162, 1), C.teal2, 0.3, { edge: false });
        P.lay(c, P.poly([[620, 280], [668, 280], [660, 294], [628, 294]], 1163, 0.6), C.brown, 1);
        P.lay(c, P.poly([[642, 228], [642, 276], [618, 276]], 1164, 0.6), C.card, 1);
        P.lay(c, P.poly([[646, 236], [646, 276], [666, 276]], 1165, 0.6), C.cream, 1);
        // the floor: oak boards, deeper toward us
        P.lay(c, P.rect(v.x - 30, WB, v.w + 60, v.y + v.h - WB + 30, 1170, 0), C.kraft, 0, { tex: 0.7, edge: false });
        let y = WB, row = 0;
        while (y < v.y + v.h + 20) {
          const hh = 30 * Math.pow(1.22, row), wd = 230, off = (row * 97) % wd;
          P.lay(c, P.rect(v.x - 30, y, v.w + 60, 2.5, 1180 + row, 0.3), 'rgba(90,54,32,.45)', 0, { tex: 0, edge: false });
          for (let x = Math.floor(v.x / wd) * wd - off; x < v.x + v.w + wd; x += wd) P.lay(c, P.rect(x, y, 2.5, hh, 1190 + row * 13 + x, 0.2), 'rgba(90,54,32,.35)', 0, { tex: 0, edge: false });
          if (row % 2) P.lay(c, P.rect(v.x - 30, y + 3, v.w + 60, hh - 3, 1200 + row, 0), 'rgba(184,138,85,.45)', 0, { tex: 0, edge: false });
          y += hh; row++;
        }
        P.lay(c, P.rect(v.x - 30, WB - 22, v.w + 60, 24, 1171, 1), C.coffee, 1.6);
        // the rug the sneaker crosses
        P.lay(c, P.ell(380, 1060, 372, 122, 1210, 3), C.navy, 0.8);
        P.lay(c, P.ell(380, 1060, 346, 106, 1211, 2), C.mustard, 0.3);
        P.lay(c, P.ell(380, 1060, 322, 92, 1212, 2), C.tomato, 0.3);
        P.lay(c, P.ell(380, 1060, 230, 58, 1213, 2), C.mustard, 0.2, { edge: false });
        P.lay(c, P.ell(380, 1060, 210, 50, 1214, 2), C.tomato2, 0.2, { edge: false });
        // the standard lamp, and its warm light on the wall
        P.lay(c, P.ell(104, 950, 54, 14, 1220, 1), C.ink, 1.6);
        P.lay(c, P.rect(98, 470, 12, 480, 1221, 0.6), C.mustard, 1.8);
        P.lay(c, P.ell(104, 700, 14, 8, 1222, 0.4), C.mustard, 2);
        P.lay(c, P.poly([[46, 470], [162, 470], [140, 372], [68, 372]], 1223, 1.6), C.mustard, 3);
        P.lay(c, P.rect(44, 462, 120, 12, 1224, 0.8), C.tomato, 3.2);
        let gr = c.createRadialGradient(104, 420, 20, 104, 420, 420);
        gr.addColorStop(0, 'rgba(255,226,150,.38)'); gr.addColorStop(1, 'rgba(255,226,150,0)');
        c.fillStyle = gr; c.fillRect(v.x - 30, v.y - 30, 560 - v.x, 1000 - v.y);
        // the side table, where the jar waits
        P.lay(c, P.ell(650, 930, 48, 12, 1230, 1), C.coffee, 1.6);
        P.lay(c, P.poly([[640, 772], [660, 772], [666, 930], [634, 930]], 1231, 0.8), C.brown, 2);
        P.lay(c, P.ell(650, 768, 78, 18, 1232, 1.2), C.coffee, 2.4);
        P.lay(c, P.ell(650, 762, 78, 18, 1233, 1.2), C.brown, 2.6);
        // the wingback: crest, buttoned back
        const back = [[200, 830], [196, 590], [214, 536], [270, 500], [380, 486], [490, 500], [546, 536], [564, 590], [560, 830]];
        P.lay(c, P.poly(back, 1240, 1.8), C.tomato, 2.4);
        P.lay(c, P.poly([[232, 820], [228, 600], [250, 556], [300, 530], [380, 520], [460, 530], [510, 556], [532, 600], [528, 820]], 1241, 1.4), C.tomato2, 0.4, { edge: false });
        for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) P.lay(c, P.ell(290 + k * 60 + (r % 2) * 30 - 15, 580 + r * 70, 6, 6, 1250 + r * 5 + k, 0.4), C.tomato, 1, { tex: 0 });
        // a vignette: the room falls into the dark at the edges
        gr = c.createRadialGradient(360, 640, 260, 360, 640, Math.max(v.w, v.h) * 0.8);
        gr.addColorStop(0, 'rgba(20,14,8,0)'); gr.addColorStop(1, 'rgba(20,14,8,.4)');
        c.fillStyle = gr; c.fillRect(v.x - 30, v.y - 30, v.w + 60, v.h + 60);
        P.put(c, front(), 380, 720);
      });
      // the chair's wings, arms and seat. Baked with the room: the reader is clipped to the gap between them
      const front = () => P.sprite('j2:sneak:chair', 460, 470, (c) => {
        c.translate(-380, -720);
        for (const s of [-1, 1]) {
          const ox = s < 0 ? 0 : 760;   // mirror around x = 380
          const m = (pts) => pts.map(([x, y]) => [s < 0 ? x : ox - x, y]);
          P.lay(c, P.poly(m([[168, 830], [164, 610], [190, 566], [244, 580], [250, 830]]), 1260 + s, 1.6), C.tomato, 2.6);
          P.lay(c, P.poly(m([[150, 760], [254, 760], [258, 912], [150, 912]]), 1262 + s, 1.6), C.tomato, 3);
          P.lay(c, P.ell(s < 0 ? 204 : 556, 756, 58, 30, 1264 + s, 1.4), C.tomato, 3.2);
          P.lay(c, P.ell(s < 0 ? 204 : 556, 756, 30, 18, 1266 + s, 1), C.tomato2, 3.3, { edge: false });
          P.lay(c, P.rect(s < 0 ? 176 : 562, 926, 22, 30, 1268 + s, 0.8), C.coffee, 2);
        }
        P.lay(c, P.poly([[238, 796], [522, 796], [530, 858], [230, 858]], 1270, 1.4), C.tomato, 2.6);
        P.lay(c, P.rect(236, 790, 288, 10, 1271, 0.8), C.mustard, 2.7);
        P.lay(c, P.rect(160, 856, 440, 74, 1272, 1.6), C.tomato2, 2.4);
        for (let x = 190; x < 590; x += 44) P.lay(c, P.rect(x, 860, 3, 64, 1273 + x, 0.4), 'rgba(90,30,20,.35)', 0, { tex: 0, edge: false });
        P.lay(c, P.rect(158, 918, 444, 14, 1274, 0.8), C.mustard, 2.6);
      });
      const paperS = () => P.sprite('j2:sneak:paper', 350, 290, (c) => {
        P.lay(c, P.poly([[-168, -128], [-4, -138], [-4, 138], [-164, 128]], 1280, 1.4), C.card, 2.8);
        P.lay(c, P.poly([[4, -138], [168, -128], [164, 128], [4, 138]], 1281, 1.4), C.cream, 2.8);
        P.text(c, 'DAILY', -84, -88, 40, ULTRA, C.ink); P.text(c, 'ODD', 84, -88, 40, ULTRA, C.ink);
        P.lay(c, P.rect(-150, -74, 138, 3, 1282, 0.3), C.ink, 0, { tex: 0, edge: false }); P.lay(c, P.rect(14, -74, 138, 3, 1283, 0.3), C.ink, 0, { tex: 0, edge: false });
        P.lay(c, P.rect(-148, -60, 128, 18, 1284, 0.6), C.ink, 0, { tex: 0, edge: false });
        for (let i = 0; i < 7; i++) { P.lay(c, P.rect(-148, -30 + i * 20, 58, 6, 1285 + i, 0.4), C.grey, 0, { tex: 0, edge: false }); P.lay(c, P.rect(-80, -30 + i * 20, 60, 6, 1295 + i, 0.4), C.grey, 0, { tex: 0, edge: false }); }
        P.lay(c, P.rect(22, -58, 126, 84, 1305, 0.8), C.grey, 0.4, { tex: 0.5, edge: false });
        P.lay(c, P.poly([[22, 26], [60, -16], [90, 8], [116, -20], [148, 26]], 1306, 0.6), C.ink, 0.2, { edge: false });
        for (let i = 0; i < 4; i++) P.lay(c, P.rect(22, 44 + i * 20, 126, 6, 1310 + i, 0.4), C.grey, 0, { tex: 0, edge: false });
        c.fillStyle = 'rgba(42,38,34,.18)'; c.fillRect(-4, -138, 8, 276);
      });
      const qS = () => P.sprite('j2:sneak:q', 110, 120, (c) => { P.lay(c, P.ell(0, 0, 46, 46, 1320, 2), C.mustard, 3); P.text(c, '?', 2, 24, 72, ULTRA, C.ink); });
      const heyS = () => bubble('hey', 'HEY', { w: 220, h: 116, r: 40, size: 80, ink: C.tomato, tail: { x: 50, w: 20, tx: 104, ty: 100 }, seed: 1330 });
      const heyR = () => bubble('heyr', 'HEY', { w: 220, h: 116, r: 40, size: 80, ink: C.tomato, tail: { x: -50, w: 20, tx: -104, ty: 100 }, seed: 1331 });
      const jarS = () => P.sprite('j2:sneak:jar2', 150, 190, (c) => {
        c.scale(1.2, 1.2);
        P.lay(c, P.rect(-48, -40, 96, 102, 1340, 1.4), C.card, 2.2);
        [[-22, 34, C.kraft], [18, 26, C.mustard], [-4, 4, C.kraft], [24, 46, C.kraft], [-26, -8, C.mustard], [16, -6, C.kraft]].forEach(([x, y, col], i) => {
          P.lay(c, P.ell(x, y, 19, 19, 1341 + i, 1.4), col, 1.2);
          for (let k = 0; k < 3; k++) P.lay(c, P.ell(x + (k - 1) * 8, y + (k % 2 ? -6 : 5), 3.2, 3.2, 1350 + i * 3 + k, 0.4), C.coffee, 0, { tex: 0, edge: false });
        });
        c.globalAlpha = 0.22; P.lay(c, P.rect(-48, -40, 96, 102, 1340, 1.4), C.sky, 0, { tex: 0.2, edge: false }); c.globalAlpha = 1;
        P.lay(c, P.rect(-38, -32, 9, 80, 1360, 0.6), 'rgba(248,244,234,.75)', 0, { tex: 0, edge: false });
        P.lay(c, P.rect(-42, -60, 84, 24, 1361, 1), C.tomato, 2.6);
        P.lay(c, P.ell(0, -66, 14, 10, 1362, 0.8), C.tomato2, 2.8);
      });

      const warm = warmer([paperS, qS, heyS, heyR, jarS, () => watcher && P.card(watcher, RH, -1), () => watcher && P.card(watcher, RH, 1), () => sneaker && P.card(sneaker, SH, 1)]);
      return {
        update(dt) {
          tt += dt; w.t += dt;
          if (wp) wp.update(dt);
          if (sp) sp.update(dt);
          if (!p.caught && w.t >= w.next) {
            w.t = 0;
            if (w.st === 'read') { w.st = 'tell'; w.next = tellLen; w.tellT = tt; g.sfx('blip'); }
            else if (w.st === 'tell') { w.st = 'look'; w.next = lookLen; g.sfx('swish'); if (wp) wp.kick(4); }
            else { w.st = 'read'; w.next = g.rand(0.7, 1.2) - (g.level - 1) * 0.12; }
          }
          const target = (w.st === 'look' || p.caught) ? 1 : w.st === 'tell' ? 0.42 : 0;
          w.k += (target - w.k) * Math.min(1, dt * (target > w.k ? 30 : 9));
          p.moving = holding && !p.caught && !p.got && !g.done;
          if (p.moving) {
            p.x += SPD * dt; p.walk += dt;
            p.stepT -= dt; if (p.stepT <= 0) { p.stepT = 0.18; g.sfx('step'); }
          }
          if (w.st === 'look' && p.moving && w.t > 0.06 && !g.done) {
            p.caught = true; caughtT = tt; g.sfx('hey'); g.sfx('alarm', 0.1); g.shake(10); g.lose();
          }
          if (p.caught && !heySaid) { heySaid = true; if (wp) { g.speak(wp, { n: 2, pitch: 0.9 }); wp.kick(8); } if (sp) { sp.kick(-6); sp.hop(360); } }
          if (p.x >= X1 && !p.got && !g.done) {
            p.got = true; p.x = X1; gotT = tt; g.sfx('coin'); g.win();
            if (sp) { sp.kick(6); sp.hop(420); }
            g.burst(640, 640, { n: 12, kind: 'star', colors: [C.mustard, C.card], speed: 460, size: 18 });
          }
        },
        draw(c) {
          g.put(scene()); warm();
          const look = w.st === 'look' || p.caught, dir = p.x < AX ? -1 : 1;
          // the reader, cut off at the seat; he turns to the sneaker when he looks
          if (wp) {
            c.save(); c.beginPath(); c.rect(v.x - 20, v.y - 20, v.w + 40, 566 - v.y + 20); c.rect(252, 560, 256, SEAT - 8 - 560); c.clip();
            const shake = p.caught ? Math.sin(tt * 34) * 0.035 : 0;
            wp.draw(c, AX, RFEET, RH, look ? dir : 1, { rot: shake + (look ? 0.035 * dir : 0) });
            c.restore();
          }
          // the newspaper: up while he reads, twitching on the tell, dropped to his lap on a look
          const k = w.k, rust = w.st === 'tell' && !p.caught ? Math.sin(tt * 60) : 0;
          P.put(c, paperS(), AX + rust * 5 + k * 6, 590 + k * 250, -0.02 + rust * 0.02 + k * 0.07, 1 - k * 0.08, 1 - k * 0.42);
          if (w.st === 'tell' && !p.caught && !g.done) { const qk = P.back((tt - w.tellT) / 0.16); P.put(c, qS(), AX + 176, 444 + Math.sin(tt * 20) * 4, 0.18 + rust * 0.06, qk, qk); }
          // the jar
          if (!p.got) P.put(c, jarS(), 650, 680);
          if (p.caught) { const hk = P.back((tt - caughtT) / 0.18), side = p.x < AX ? -1 : 1; P.put(c, side < 0 ? heyS() : heyR(), AX + side * 200, 560, side * 0.06, hk, hk); }
          // the sneaker on tiptoe
          const x = p.x, st = Math.sin(p.walk * 14);
          let tilt = 0, sq = 0, bob = 0;
          if (p.caught) tilt = -0.16;
          else if (p.moving) { tilt = 0.12 + st * 0.06; bob = Math.abs(st) * 14; sq = Math.abs(st) * 0.04; }
          else if (p.got) bob = Math.abs(Math.sin((tt - gotT) * 9)) * 18;
          blob(c, x + 4, FY + 3, 52 - bob * 0.6, 11);
          if (sp) sp.draw(c, x, FY - bob, SH, 1, { rot: tilt, squash: sq });
          if (p.got) P.put(c, jarS(), x + 4, FY - SH - 64 - bob + (sp ? sp.y : 0), Math.sin(tt * 8) * 0.08);
        },
        down() { holding = true; },
        up() { holding = false; },
        // for tests: what the reader is doing and how far the sneaker got
        peek: () => ({ st: w.st, x: p.x, caught: p.caught, got: p.got })
      };
    }
  };

  // ======================================================================
  // DON'T TOUCH: the museum's big red button, under a spotlight. Leave it.
  // ======================================================================
  J.dont = {
    id: 'dont', verb: "Don't touch", hint: 'wait', mode: 'survive', dur: 3.5, weight: 0.5, fired: 'Touched it',
    make(g) {
      const v = g.view, BX = 360, BY = 742, PB = 1080;
      let pressed = false, pT = 0, beg = 0, tt = 0, wonT = -1, swing = 0, swingV = 0;
      const guard = g.staff(1)[0], gp = guard ? g.puppet(guard) : null;
      const GX = 648, GF = 1130, GH = 450;
      const cone = (c, a, w0, w1) => { c.beginPath(); c.moveTo(BX - w0, v.y - 30); c.lineTo(BX + w0, v.y - 30); c.lineTo(BX + w1, PB + 20); c.lineTo(BX - w1, PB + 20); c.closePath(); };
      const scene = () => g.bake('dont', (c) => {
        const WB = 920;
        // a gallery after hours: navy walls, a picture rail, two paintings
        Jobs.wall(c, v, C.navy, WB);
        for (let x = Math.floor((v.x - 40) / 240) * 240; x < v.x + v.w + 240; x += 240) {
          P.lay(c, P.rect(x + 20, 170, 200, 500, 1400 + x, 1.2), 'rgba(38,35,31,.22)', 0, { tex: 0, edge: false });
          P.lay(c, P.rect(x + 26, 176, 188, 488, 1410 + x, 1.2), C.navy, 0.3, { tex: 0.6 });
        }
        P.lay(c, P.rect(v.x - 30, 130, v.w + 60, 12, 1401, 0.6), C.mustard, 1.4);
        P.lay(c, P.rect(v.x - 30, 716, v.w + 60, 16, 1402, 0.6), C.ink, 1.2);
        // left: a red sun on cream; right: blocks
        P.lay(c, P.rect(24, 262, 170, 214, 1420, 1.5), C.mustard, 2.2);
        P.lay(c, P.rect(38, 276, 142, 186, 1421, 1.2), C.cream, 0.4);
        P.lay(c, P.ell(110, 346, 44, 44, 1422, 1.4), C.tomato, 1.2);
        P.lay(c, P.rect(38, 400, 142, 62, 1423, 1), C.teal, 0.6);
        P.lay(c, P.rect(530, 232, 168, 210, 1430, 1.5), C.mustard, 2.2);
        P.lay(c, P.rect(544, 246, 140, 182, 1431, 1.2), C.card, 0.4);
        P.lay(c, P.rect(544, 246, 70, 96, 1432, 1), C.navy, 0.6);
        P.lay(c, P.rect(622, 350, 62, 78, 1433, 1), C.tomato, 0.6);
        P.lay(c, P.rect(544, 362, 62, 66, 1434, 1), C.mustard, 0.6);
        // a dark polished floor
        P.lay(c, P.rect(v.x - 30, WB, v.w + 60, v.y + v.h - WB + 30, 1440, 0), C.black, 0, { tex: 0.6, edge: false });
        let y = WB, row = 0;
        while (y < v.y + v.h + 20) { const hh = 26 * Math.pow(1.3, row); P.lay(c, P.rect(v.x - 30, y, v.w + 60, 2, 1441 + row, 0.3), 'rgba(154,151,143,.28)', 0, { tex: 0, edge: false }); y += hh; row++; }
        P.lay(c, P.rect(v.x - 30, WB - 16, v.w + 60, 18, 1450, 1), C.ink, 1.4);
        // the spotlight: a cone of light and a pool on the floor
        c.save();
        c.fillStyle = 'rgba(255,240,205,.12)'; cone(c, 0, 50, 290); c.fill();
        c.fillStyle = 'rgba(255,240,205,.08)'; cone(c, 0, 30, 200); c.fill();
        const gr = c.createRadialGradient(BX, PB + 10, 20, BX, PB + 10, 320);
        gr.addColorStop(0, 'rgba(255,240,205,.3)'); gr.addColorStop(1, 'rgba(255,240,205,0)');
        c.fillStyle = gr; c.beginPath(); c.ellipse(BX, PB + 10, 320, 70, 0, 0, 7); c.fill();
        c.restore();
        // the plinth
        P.lay(c, P.rect(200, PB - 40, 320, 44, 1460, 1.4), C.cream, 2);
        P.lay(c, P.rect(228, BY + 50, 264, PB - BY - 88, 1461, 1.4), C.card, 1.8);
        P.lay(c, P.rect(440, BY + 50, 52, PB - BY - 88, 1462, 1), 'rgba(154,151,143,.35)', 0, { tex: 0.4, edge: false });
        P.lay(c, P.rect(196, BY + 18, 328, 40, 1463, 1.4), C.cream, 2.4);
        P.lay(c, P.rect(298, 900, 124, 40, 1464, 1), C.mustard, 2.4);
        P.text(c, 'THE BUTTON', 360, 926, 16, MONO, C.ink);
        // the velvet rope on brass posts
        for (const x of [116, 604]) {
          P.lay(c, P.ell(x, 1132, 40, 11, 1470 + x, 1), C.mustard, 1.6);
          P.lay(c, P.rect(x - 7, 944, 14, 188, 1472 + x, 0.6), C.mustard, 2);
          P.lay(c, P.ell(x, 940, 15, 15, 1474 + x, 0.8), C.mustard, 2.4);
        }
        const rope = [], rope2 = [];
        for (let i = 0; i <= 20; i++) { const t = i / 20, x = P.lerp(116, 604, t), sag = Math.sin(t * Math.PI) * 74; rope.push([x, 938 + sag]); rope2.unshift([x, 956 + sag * 1.04]); }
        P.lay(c, rope.concat(rope2), C.tomato, 2.8);
        P.put(c, ringS(), BX, BY + 6);
      });
      const domeS = () => P.sprite('j2:dont:dome2', 380, 400, (c) => {
        const body = P.ell(0, 0, 166, 168, 1480, 1.4, Math.PI, Math.PI * 2).concat(P.ell(0, 0, 166, 34, 1481, 1, 0, Math.PI));
        P.lay(c, body, C.tomato, 2.6);
        c.save(); P.path(c, body); c.clip();
        P.lay(c, P.ell(120, -20, 120, 200, 1482, 2), C.tomato2, 0, { tex: 0.4, edge: false });
        P.lay(c, P.ell(0, 8, 170, 30, 1484, 1), C.tomato2, 0, { tex: 0.4, edge: false });
        c.restore();
        c.globalAlpha = 0.55; P.lay(c, P.ell(-66, -110, 42, 20, 1483, 1), C.card, 0, { tex: 0.2, edge: false }); c.globalAlpha = 1;
      });
      const ringS = () => P.sprite('j2:dont:ring', 420, 110, (c) => {
        P.lay(c, P.ell(0, 10, 196, 48, 1490, 1.4), C.ink, 2.2);
        P.lay(c, P.ell(0, 0, 182, 40, 1491, 1.2), C.mustard, 2.4);
        P.lay(c, P.ell(0, -4, 170, 30, 1492, 1), C.ink, 0.4, { edge: false });
      });
      // a placard; its eyelets sit at (+-120, -46)
      const signS = (word, col, ink) => P.sprite('j2:dont:sign:' + word, 380, 170, (c) => {
        P.lay(c, P.rect(-170, -70, 340, 140, 1500 + word.length, 2), col, 3.2);
        c.strokeStyle = ink; c.lineWidth = 4; c.setLineDash([10, 8]); P.path(c, P.rect(-152, -54, 304, 108, 1502, 1)); c.stroke(); c.setLineDash([]);
        c.font = '100px ' + ULTRA; const s = Math.min(100, 100 * 260 / c.measureText(word).width);
        P.text(c, word, 0, s * 0.36 + 6, s, ULTRA, ink);
        P.lay(c, P.ell(-120, -46, 9, 9, 1503, 0.6), C.ink, 1, { tex: 0 }); P.lay(c, P.ell(120, -46, 9, 9, 1504, 0.6), C.ink, 1, { tex: 0 });
      });
      const arrowS = () => P.sprite('j2:dont:arrow', 120, 150, (c) => P.lay(c, P.poly([[-22, -60], [22, -60], [22, 4], [50, 4], [0, 60], [-50, 4], [-22, 4]], 1510, 1.6), C.mustard, 3));
      const zS = (i) => P.sprite('j2:dont:z' + i, 60, 60, (c) => P.text(c, 'z', 0, 16, 56 - i * 10, '"Hand"', C.card));
      const heyS = () => bubble('dhey2', 'HEY', { w: 170, h: 96, r: 32, size: 60, ink: C.tomato, tail: { x: 0, w: 16, tx: 14, ty: 90 }, seed: 1520 });
      const SX = 360, SY = 372, EL = [SX - 120, SY - 46];
      const warm = warmer([domeS, () => signS('PUSH', C.mustard, C.tomato), () => signS('OOPS', C.tomato, C.card), arrowS, () => zS(0), () => zS(1), heyS, () => guard && P.card(guard, GH, -1)]);
      return {
        update(dt) {
          tt += dt; beg += dt;
          if (pressed) pT += dt;
          if (gp) gp.update(dt);
          if (g.done === 'win' && wonT < 0) { wonT = tt; swingV = 5; g.sfx('snip'); g.sfx('swish', 0.05); }
          // after a win one string lets go and the sign swings from the other
          if (wonT >= 0) { swingV += ((1.32 - swing) * 60 - swingV * 4) * dt; swing += swingV * dt; }
        },
        draw(c) {
          g.put(scene()); warm();
          // when it's pressed the gallery flashes red
          if (pressed && Math.floor(pT * 8) % 2 === 0) { c.fillStyle = 'rgba(224,85,58,.3)'; cone(c, 0, 50, 290); c.fill(); }
          // the guard, dozing on his feet beside the rope
          if (gp) {
            const doze = pressed ? 0 : Math.sin(tt * 1.6) * 0.03 - 0.02;
            blob(c, GX + 8, GF + 3, 56, 11);
            gp.draw(c, GX, GF, GH, -1, { rot: doze });
            if (!pressed) for (let i = 0; i < 3; i++) { const ph = (tt * 0.6 + i / 3) % 1; c.globalAlpha = Math.min(1, (1 - ph) * 2) * Math.min(1, ph * 5); P.put(c, zS(i % 2), GX - 30 - ph * 40, GF - GH - 20 - ph * 130, -0.2); c.globalAlpha = 1; }
            else { const hk = P.back(pT / 0.18); P.put(c, heyS(), GX - 30, GF - GH - 92, 0.05, hk, hk); }
          }
          // the button: it fidgets, swells a little, wants you
          const squish = pressed ? 0.45 : 1 + Math.sin(beg * 10) * 0.03;
          const wig = pressed ? 0 : Math.sin(beg * 23) * Math.max(0, Math.sin(beg * 3)) * 0.06;
          c.save(); c.translate(BX, BY); c.rotate(wig);
          P.put(c, domeS(), 0, -4, 0, 1 + (1 - Math.min(1, squish)) * 0.14, squish);
          c.restore();
          // the sign hangs on two strings from the ceiling
          c.strokeStyle = 'rgba(239,230,210,.6)'; c.lineWidth = 2.5;
          if (!pressed) {
            const pulse = wonT >= 0 ? 1 : 1 + Math.max(0, Math.sin(beg * 9)) * 0.06, sway = wonT >= 0 ? swing : Math.sin(beg * 2.2) * 0.02;
            const er = [EL[0] + Math.cos(sway) * 240, EL[1] + Math.sin(sway) * 240];
            c.beginPath(); c.moveTo(EL[0], v.y - 10); c.lineTo(EL[0], EL[1]);
            if (wonT < 0) { c.moveTo(SX + 120, v.y - 10); c.lineTo(er[0], er[1]); } else { c.moveTo(SX + 120, v.y - 10); c.lineTo(SX + 120 + Math.sin(tt * 3) * 6, SY - 160); }
            c.stroke();
            c.save(); c.translate(EL[0], EL[1]); c.rotate(sway); c.translate(120, 46);
            P.put(c, signS('PUSH', C.mustard, C.tomato), 0, 0, 0, pulse, pulse);
            c.restore();
            const by = Math.sin(beg * 12) * 14;
            if (wonT < 0) P.put(c, arrowS(), BX, 518 + by);
            else { const k = tt - wonT; P.put(c, arrowS(), BX + k * 90, 518 + k * k * 1600, k * 5); }
          } else {
            const k = P.back(pT / 0.2);
            c.beginPath(); c.moveTo(EL[0], v.y - 10); c.lineTo(EL[0] + 4, 470); c.moveTo(SX + 120, v.y - 10); c.lineTo(SX + 116, 470); c.stroke();
            P.put(c, signS('OOPS', C.tomato, C.card), SX, 586, -0.08, k, k);
          }
        },
        down() {
          if (pressed) return;
          pressed = true; g.sfx('click'); g.sfx('alarm', 0.06); g.shake(16);
          g.burst(BX, 640, { n: 16, kind: 'star', colors: [C.tomato, C.mustard, C.card], speed: 600, size: 16 });
          if (gp) { gp.hop(380); gp.kick(8); g.speak(gp, { n: 2, pitch: 1.1 }); }
          g.lose();
        }
      };
    }
  };

  // ======================================================================
  // PUMP: mash the pump until the balloon pops.
  // ======================================================================
  J.pump = {
    id: 'pump', verb: 'Pump', hint: 'mash', dur: 4,
    make(g) {
      const v = g.view, base = [9, 12, 15][g.level - 1];
      const need = Math.max(6, Math.round(base / (0.55 + 0.45 * g.speed)));
      const col = g.pick([C.tomato, C.mustard, C.pink]), shade = col === C.tomato ? C.tomato2 : 'rgba(200,69,45,.3)';
      let pumps = 0, r = 64, rv = 0, handle = 0, popped = false, popT = 0, idle = 0, tt = 0;
      const target = () => 64 + 180 * Math.min(1, pumps / need);
      const BX = 360, NZ = 712, TOP = 792, PX = 590, FOOT = 1104;
      const guest = g.staff(1)[0], gp = guest ? g.puppet(guest) : null;
      const scene = () => g.bake('pump', (c) => {
        const WB = 930;
        // a party room: sky blue paper with cream dots, bunting across the top
        Jobs.wall(c, v, C.sky, WB);
        c.save(); c.globalAlpha = 0.5;
        for (let y = Math.floor(v.y / 70) * 70; y < 760; y += 70) for (let x = Math.floor(v.x / 70) * 70 - 70; x < v.x + v.w + 70; x += 70) { const ox = x + ((y / 70) % 2 ? 35 : 0); flat(c, P.ell(ox, y, 7, 7, 1600, 0.4), C.card); }
        c.restore();
        P.lay(c, P.rect(v.x - 30, 760, v.w + 60, WB - 760, 1601, 0), C.cream, 0.6, { tex: 0.6, edge: false });
        for (let x = Math.floor(v.x / 36) * 36; x < v.x + v.w + 36; x += 36) P.lay(c, P.rect(x, 772, 3, WB - 772, 1603 + x, 0.3), 'rgba(236,159,176,.6)', 0, { tex: 0, edge: false });
        P.lay(c, P.rect(v.x - 30, 750, v.w + 60, 20, 1602, 1), C.pink, 2);
        // the floor
        P.lay(c, P.rect(v.x - 30, WB, v.w + 60, v.y + v.h - WB + 30, 1610, 0), C.kraft2, 0, { tex: 0.7, edge: false });
        let y = WB, row = 0;
        while (y < v.y + v.h + 20) { const hh = 32 * Math.pow(1.25, row); P.lay(c, P.rect(v.x - 30, y, v.w + 60, 2.5, 1611 + row, 0.3), 'rgba(90,54,32,.4)', 0, { tex: 0, edge: false }); y += hh; row++; }
        P.lay(c, P.rect(v.x - 30, WB - 18, v.w + 60, 20, 1620, 1), C.card, 1.6);
        // bunting: two strings of pennants
        const cols = [C.tomato, C.mustard, C.teal, C.pink, C.navy, C.leaf];
        [[86, 64, 0], [176, 52, 3]].forEach(([y0, sag, o], si) => {
          const x0 = v.x - 40, x1 = v.x + v.w + 40, n = Math.ceil((x1 - x0) / 66);
          const at = (t) => [P.lerp(x0, x1, t), y0 + Math.sin(t * Math.PI) * sag];
          c.strokeStyle = 'rgba(42,38,34,.7)'; c.lineWidth = 2.4; c.beginPath();
          for (let i = 0; i <= 40; i++) { const [x, yy] = at(i / 40); i ? c.lineTo(x, yy) : c.moveTo(x, yy); } c.stroke();
          for (let i = 0; i < n; i++) {
            const [ax, ay] = at(i / n), [bx, by] = at((i + 0.8) / n), mx = (ax + bx) / 2, my = (ay + by) / 2;
            P.lay(c, P.poly([[ax, ay], [bx, by], [mx + 2, my + 62]], 1630 + i + si * 50, 1.2, 20), cols[(i + o) % cols.length], 2);
          }
        });
        // two balloons that made it, stuck to the ceiling, strings hanging
        for (const [x, y, rr, cc, sd] of [[612, 318, 44, C.teal, 1640], [686, 352, 38, C.mustard, 1645], [64, 340, 40, C.pink, 1650]]) {
          c.save(); c.strokeStyle = 'rgba(42,38,34,.55)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y + rr * 1.1);
          c.bezierCurveTo(x - 16, y + rr + 80, x + 18, y + rr + 160, x - 4, y + rr + 250); c.stroke(); c.restore();
          P.lay(c, P.ell(x, y, rr * 0.94, rr * 1.06, sd, 1.2), cc, 2.4);
          c.globalAlpha = 0.55; P.lay(c, P.ell(x - rr * 0.4, y - rr * 0.45, rr * 0.16, rr * 0.26, sd + 1, 0.6), C.card, 0, { tex: 0, edge: false }); c.globalAlpha = 1;
          P.lay(c, P.poly([[x - 5, y + rr * 1.04], [x + 5, y + rr * 1.04], [x + 7, y + rr * 1.04 + 9], [x - 7, y + rr * 1.04 + 9]], sd + 2, 0.4), cc, 2.5);
        }
        // a gift by the wall
        P.lay(c, P.rect(26, 1000, 116, 92, 1690, 1.4), C.navy, 2.2);
        P.lay(c, P.rect(74, 1000, 20, 92, 1691, 0.8), C.mustard, 2.4); P.lay(c, P.rect(26, 1032, 116, 18, 1692, 0.8), C.mustard, 2.4);
        P.lay(c, P.ell(68, 994, 20, 12, 1693, 0.8), C.mustard, 2.6); P.lay(c, P.ell(100, 994, 20, 12, 1694, 0.8), C.mustard, 2.6);
        // the round table under a scalloped cloth
        blob(c, BX + 8, 1094, 170, 16, 0.22);
        const hem = [];
        for (let i = 0; i <= 14; i++) { const t = i / 14, x = P.lerp(BX + 168, BX - 168, t); hem.push([x, 1086 + (i % 2 ? 10 : 0)]); }
        P.lay(c, [[BX - 140, TOP], [BX + 140, TOP], [BX + 168, 1080]].concat(hem).concat([[BX - 168, 1080]]), C.pink, 1.8);
        for (let k = -2; k <= 2; k++) P.lay(c, P.poly([[BX + k * 52 - 2, TOP + 20], [BX + k * 52 + 2, TOP + 20], [BX + k * 62 + 3, 1076], [BX + k * 62 - 3, 1076]], 1695 + k, 0.8), 'rgba(200,69,45,.18)', 0, { tex: 0, edge: false });
        const sc = [];
        for (let i = 0; i <= 28; i++) { const t = i / 28, x = P.lerp(BX - 170, BX + 170, t); sc.push([x, 1070 + Math.abs(Math.sin(t * Math.PI * 7)) * 18]); }
        P.lay(c, [[BX - 170, 1058], [BX + 170, 1058]].concat(sc.reverse()), C.mustard, 2);
        P.lay(c, P.ell(BX, TOP, 146, 26, 1696, 1.4), C.card, 2.2);
        P.lay(c, P.ell(BX, TOP + 2, 120, 18, 1697, 1), C.cream, 0.3, { edge: false });
        // the hose: from the pump's foot across the floor, up the cloth to the nozzle
        const hose = (c2) => { c2.beginPath(); c2.moveTo(PX - 52, FOOT - 12); c2.bezierCurveTo(540, 1150, 470, 1130, 486, 1010); c2.bezierCurveTo(500, 880, 470, TOP - 4, BX + 22, TOP - 6); };
        c.save(); P.shadow(c, 1.8); c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = C.ink; c.lineWidth = 18; hose(c); c.stroke();
        c.shadowColor = 'transparent'; c.strokeStyle = 'rgba(154,151,143,.45)'; c.lineWidth = 4; c.translate(-4, -3); hose(c); c.stroke(); c.restore();
        // the brass nozzle on the table
        P.lay(c, P.ell(BX, TOP, 34, 9, 1680, 0.6), C.ink, 2.4);
        P.lay(c, P.rect(BX - 11, NZ + 8, 22, TOP - NZ - 8, 1681, 0.6), C.mustard, 2.6);
        P.lay(c, P.rect(BX - 17, NZ + 34, 34, 12, 1682, 0.6), C.mustard, 2.8);
      });
      const balloonS = (R) => P.sprite('j2:pump:b' + col + R, R * 2 + 20, R * 2.3 + 40, (c) => {
        const body = P.ell(0, 0, R * 0.94, R * 1.06, 1700 + R, 2);
        P.lay(c, body, col, 2.6);
        c.save(); P.path(c, body); c.clip();
        P.lay(c, P.ell(R * 0.5, R * 0.36, R * 0.95, R * 1.08, 1701, 2), shade, 0, { tex: 0.4, edge: false });
        c.restore();
        c.globalAlpha = 0.6; P.lay(c, P.ell(-R * 0.4, -R * 0.46, R * 0.16, R * 0.27, 1702, 1), C.card, 0, { tex: 0.2, edge: false });
        c.globalAlpha = 0.4; P.lay(c, P.ell(-R * 0.62, -R * 0.06, R * 0.05, R * 0.1, 1704, 0.6), C.card, 0, { tex: 0, edge: false }); c.globalAlpha = 1;
        P.lay(c, P.poly([[-R * 0.1, R * 1.04], [R * 0.1, R * 1.04], [R * 0.14, R * 1.04 + 16], [-R * 0.14, R * 1.04 + 16]], 1703, 0.6), col, 2.8);
      });
      const neckS = () => P.sprite('j2:pump:neck' + col, 60, 60, (c) => P.lay(c, P.poly([[-16, 20], [16, 20], [9, -14], [-9, -14]], 1710, 0.8), col, 2.6));
      const shredS = () => P.sprite('j2:pump:shred' + col, 120, 90, (c) => P.lay(c, P.poly([[-12, 30], [12, 30], [26, -6], [40, -22], [16, -10], [8, -34], [-4, -12], [-30, -26], [-18, -2]], 1711, 1.2, 8), col, 2.6));
      const popS = () => P.sprite('j2:pump:pop', 460, 460, (c) => {
        P.lay(c, P.star(0, 0, 210, 120, 12, 1720), C.card, 3.4);
        P.lay(c, P.star(0, 0, 150, 96, 12, 1721), C.mustard, 3.6);
        P.text(c, 'POP', 0, 36, 104, ULTRA, C.tomato);
      });
      const barrelS = () => P.sprite('j2:pump:barrel2', 200, 280, (c) => {
        // centre at the gauge; foot plate, barrel, a gauge with a red zone
        P.lay(c, P.rect(-96, 136, 192, 22, 1730, 1.2), C.ink, 2);
        P.lay(c, P.rect(-24, 126, 48, 16, 1737, 0.6), C.ink, 2.1);
        P.lay(c, P.rect(-50, -70, 100, 202, 1731, 1.4), C.navy, 2.4);
        P.lay(c, P.rect(-38, -62, 13, 186, 1732, 0.6), 'rgba(143,195,214,.35)', 0, { tex: 0, edge: false });
        P.lay(c, P.rect(-56, -84, 112, 22, 1733, 1), C.ink, 2.6);
        P.lay(c, P.rect(-50, 82, 100, 22, 1734, 0.8), C.tomato, 2.6);
        P.lay(c, P.ell(0, 0, 44, 44, 1735, 1), C.mustard, 3);
        P.lay(c, P.ell(0, 0, 36, 36, 1736, 0.8), C.card, 0.6);
        c.strokeStyle = C.tomato; c.lineWidth = 8; c.beginPath(); c.arc(0, 0, 27, -0.55, 0.25); c.stroke();
        c.strokeStyle = C.ink; c.lineWidth = 2;
        for (let i = 0; i <= 6; i++) { const a = P.lerp(Math.PI * 0.85, Math.PI * 2.08, i / 6); c.beginPath(); c.moveTo(Math.cos(a) * 21, Math.sin(a) * 21); c.lineTo(Math.cos(a) * 31, Math.sin(a) * 31); c.stroke(); }
      });
      const needleS = () => P.sprite('j2:pump:needle', 60, 20, (c) => { P.lay(c, P.poly([[-4, -3], [26, 0], [-4, 3]], 1740, 0.2), C.ink, 1.2, { tex: 0, edge: false }); P.lay(c, P.ell(0, 0, 5, 5, 1741, 0.3), C.tomato, 1.4, { tex: 0 }); });
      const rodS = () => P.sprite('j2:pump:rod2', 20, 260, (c) => P.lay(c, P.rect(-6, -130, 12, 260, 1742, 0.5), C.grey, 1.4, { tex: 0.3 }));
      const handleS = () => P.sprite('j2:pump:handle', 220, 60, (c) => {
        P.lay(c, P.rect(-92, -13, 184, 26, 1750, 1.2), C.ink, 3);
        P.lay(c, P.rect(-104, -18, 50, 36, 1751, 1), C.tomato, 3.2); P.lay(c, P.rect(54, -18, 50, 36, 1752, 1), C.tomato, 3.2);
        P.lay(c, P.rect(-8, 10, 16, 14, 1753, 0.5), C.ink, 3);
      });
      const GY = 990;
      const warm = warmer([() => balloonS(100), neckS, barrelS, needleS, rodS, handleS, () => balloonS(170), () => balloonS(244), shredS, popS, () => guest && P.card(guest, 480, 1)]);
      return {
        update(dt) {
          tt += dt;
          handle = Math.max(0, handle - dt * 7);
          idle += dt;
          if (gp) gp.update(dt);
          if (!popped) {
            if (idle > 0.5 && pumps > 0) pumps = Math.max(0, pumps - dt * 0.8);
            const tg = target();
            rv += (tg - r) * 180 * dt; rv *= Math.pow(0.02, dt);
            r += rv * dt;
          } else popT += dt;
        },
        draw(c) {
          g.put(scene()); warm();
          const k = Math.min(1, pumps / need), kr = P.cl((r - 64) / 180);
          // a guest, leaning further away the bigger it gets
          if (gp) {
            const lean = popped ? -0.06 * Math.max(0, 1 - popT * 2) : -kr * 0.2 + (kr > 0.75 ? Math.sin(tt * 40) * 0.015 : 0);
            blob(c, 150, 1124, 56, 11);
            gp.draw(c, 140, 1120, 480, 1, { rot: lean });
          }
          // the pump: the rod and handle plunge, the needle climbs
          const hy = 746 + handle * 104;
          P.put(c, rodS(), PX, hy + 130);
          blob(c, PX + 10, FOOT + 6, 104, 12, 0.2);
          P.put(c, barrelS(), PX, GY);
          P.put(c, needleS(), PX, GY, Math.PI * 0.85 + P.lerp(0, Math.PI * 1.23, Math.min(1, kr * 1.05)));
          P.put(c, handleS(), PX, hy, Math.sin(handle * 3) * 0.02);
          // the balloon
          if (!popped) {
            const tremble = k > 0.75 ? Math.sin(tt * 70) * 5 * (k - 0.75) * 4 : 0;
            const R = r < 100 ? 100 : r < 170 ? 170 : 244, s = r / R, wob = P.cl(rv / 2400, -0.08, 0.08);
            P.put(c, neckS(), BX, NZ + 2);
            P.put(c, balloonS(R), BX + tremble, NZ - r * 1.05, tremble * 0.004, s * (1 - wob * 0.5), s * (1 + wob));
          } else {
            P.put(c, shredS(), BX, NZ - 18);
            const pk = Math.min(1, popT * 6), fade = 1 - P.cl((popT - 0.35) / 0.3);
            if (fade > 0) { c.globalAlpha = fade; P.put(c, popS(), BX, NZ - 230, -0.08, 0.7 + pk * 0.4, 0.7 + pk * 0.4); c.globalAlpha = 1; }
          }
        },
        down() {
          if (popped) return;
          handle = 1; idle = 0; pumps += 1;
          g.sfx('pump');
          g.beep(220 + 500 * Math.min(1, pumps / need), 0.08, { type: 'sine', vol: 0.12 });
          rv += 120;
          if (pumps >= need) {
            popped = true; g.sfx('bang'); g.shake(22); g.vibrate(30);
            g.burst(BX, NZ - r, { n: 30, kind: 'confetti', colors: [col, C.card, C.mustard, C.teal], speed: 900, size: 18, grav: 900, life: 1.2 });
            g.burst(BX, NZ - r, { n: 10, kind: 'shard', color: col, speed: 700, size: 16, life: 0.8 });
            if (gp) { gp.hop(460); gp.kick(-8); g.speak(gp, { n: 2, pitch: 1.3 }); }
            g.win();
          }
        }
      };
    }
  };

  // ======================================================================
  // NOD: the boss talks. Stamp YES on every "RIGHT?". Boss job.
  // Windows are set in real seconds (the shift speeds the clock up), and one
  // nervous tap per lull is forgiven; a second one, or a missed RIGHT?, is a strike.
  // ======================================================================
  J.nod = {
    id: 'nod', verb: 'Nod on RIGHT?', hint: 'tap', dur: 8, boss: true, fired: "Didn't nod",
    make(g) {
      const v = g.view;
      const cues = [[4, 7, 10, 13], [3, 6, 8, 11, 13], [3, 5, 7, 9, 11, 13]][g.level - 1];
      // about 0.22 s early and 0.45 s late in real time, capped so windows never overlap
      const gap = Math.min(...cues.slice(1).map((b, i) => b - cues[i])) * 0.5;
      const EARLY = Math.min(0.3 * gap, 0.22 * g.speed), LATE = Math.min(0.6 * gap, 0.45 * g.speed);
      let warned = -1, stun = 0;
      const st = cues.map(b => ({ t: b * 0.5, hit: false, miss: false, at: -9 }));
      let misses = 0, lastBeat = -1, bounce = 0, lastWord = '', said = false, tt = 0, bubT = -9, stunT = -9;
      const missT = [-9, -9];
      const lines = g.shuffle(['BLAH', 'SYNERGY', 'Q3', 'BANDWIDTH', 'PIVOT', 'METRICS', 'CIRCLE BACK', 'BLAH']);
      const bossD = g.boss(), boss = bossD ? g.puppet(bossD) : null;
      const DESK = 820, MX = 404, MY = 1000;
      // where each YES lands on the memo, in order
      const slots = [[-108, -8], [2, 0], [112, -12], [-102, 62], [8, 68], [114, 56]];
      const stamp = { t: 9, slot: 0, from: 0, prints: [] };
      function current() {
        // what the bubble says right now
        for (let i = 0; i < st.length; i++) {
          const q = st[i], d = q.t - g.t;
          if (d <= 0 && d > -LATE) return { word: 'RIGHT?', hot: true };
          if (d > 0 && d <= 1.0) return { word: lines[i % lines.length] + (d <= 0.5 ? ' BLAH' : ''), hot: false };
        }
        return null;
      }
      const scene = () => g.bake('nod', (c) => {
        // the corner office: oxblood paper over oak panels, the blinds, a chart going the wrong way
        Jobs.wall(c, v, C.carpet2, DESK);
        for (let x = Math.floor((v.x - 40) / 56) * 56; x < v.x + v.w + 56; x += 56) P.lay(c, P.rect(x, v.y - 30, 22, 680 - v.y, 1800 + x, 0.8), 'rgba(140,90,74,.55)', 0, { tex: 0.4, edge: false });
        P.lay(c, P.rect(v.x - 30, 640, v.w + 60, DESK - 640, 1801, 0), C.brown, 0.8, { tex: 0.7, edge: false });
        for (let x = Math.floor((v.x - 60) / 150) * 150; x < v.x + v.w + 150; x += 150) P.lay(c, P.rect(x + 16, 672, 118, DESK - 700, 1810 + x, 1.2), C.coffee, 0.4, { tex: 0.6 });
        P.lay(c, P.rect(v.x - 30, 628, v.w + 60, 22, 1802, 1), C.kraft2, 2.2);
        P.lay(c, P.rect(v.x - 30, 110, v.w + 60, 16, 1803, 0.8), C.kraft2, 1.8);
        // blinds
        P.lay(c, P.rect(26, 370, 176, 240, 1811, 1.5), C.card, 1.8);
        P.lay(c, P.rect(38, 382, 152, 216, 1812, 1.2), C.sky, 0.3);
        for (let y = 390; y < 592; y += 22) P.lay(c, P.rect(36, y, 156, 12, 1813 + y, 0.6), C.cream, 1.2, { tex: 0.3 });
        P.lay(c, P.rect(20, 364, 188, 16, 1814, 0.8), C.card, 2.2);
        P.lay(c, P.rect(150, 380, 3, 150, 1815, 0.3), C.ink, 1.6, { tex: 0, edge: false }); P.lay(c, P.ell(151, 534, 6, 8, 1816, 0.4), C.mustard, 1.8);
        // the chart on an easel
        P.lay(c, P.poly([[560, 600], [574, 600], [644, DESK], [630, DESK]], 1820, 0.6), C.coffee, 1.6);
        P.lay(c, P.poly([[660, 600], [646, 600], [576, DESK], [590, DESK]], 1821, 0.6), C.coffee, 1.6);
        c.save(); c.translate(612, 500); c.rotate(0.04);
        P.lay(c, P.rect(-92, -120, 184, 236, 1822, 1.6), C.card, 2.4);
        for (let i = 0; i < 4; i++) P.lay(c, P.rect(-74, -84 + i * 44, 148, 2, 1823 + i, 0.3), 'rgba(43,58,103,.3)', 0, { tex: 0, edge: false });
        c.lineCap = 'round'; c.lineJoin = 'round'; c.save(); P.shadow(c, 0.8); c.strokeStyle = C.tomato; c.lineWidth = 9;
        c.beginPath(); c.moveTo(-70, -78); c.lineTo(-34, -46); c.lineTo(-6, -62); c.lineTo(26, 12); c.lineTo(62, 36); c.stroke(); c.restore();
        P.lay(c, P.poly([[50, 22], [78, 46], [46, 52]], 1827, 0.6), C.tomato, 1.2, { tex: 0 });
        P.text(c, 'Q3', -72, 92, 30, ULTRA, C.navy, 'left');
        c.restore();
        P.lay(c, P.rect(510, 612, 204, 14, 1828, 0.8), C.coffee, 2);
        // the desk: a long top in dark wood, a green leather blotter
        P.lay(c, P.rect(v.x - 30, DESK, v.w + 60, v.y + v.h - DESK + 30, 1830, 0), C.brown, 1.2, { tex: 0.7, edge: false });
        for (let y = DESK + 34; y < v.y + v.h; y += 40) P.lay(c, P.rect(v.x - 30, y, v.w + 60, 2, 1831 + y, 1.5), 'rgba(90,54,32,.35)', 0, { tex: 0, edge: false });
        P.lay(c, P.rect(v.x - 30, DESK - 14, v.w + 60, 32, 1832, 1), C.coffee, 2.6);
        P.lay(c, P.rect(46, 878, 628, 290, 1833, 2), C.forest, 1.4);
        c.strokeStyle = 'rgba(227,173,46,.5)'; c.lineWidth = 2; c.setLineDash([8, 6]); P.path(c, P.rect(60, 892, 600, 262, 1834, 1)); c.stroke(); c.setLineDash([]);
        for (const [x, y, sx, sy] of [[46, 878, 1, 1], [674, 878, -1, 1], [46, 1168, 1, -1], [674, 1168, -1, -1]]) P.lay(c, P.poly([[x, y], [x + sx * 62, y], [x, y + sy * 62]], 1835 + x + y, 0.8), C.coffee, 1.8);
        // the strikes card
        c.save(); c.translate(132, 978); c.rotate(-0.04);
        P.lay(c, P.rect(-62, -52, 124, 104, 1840, 1.4), C.cream, 1.8);
        P.text(c, 'STRIKES', 0, -28, 15, MONO, C.ink);
        for (let i = 0; i < 2; i++) P.lay(c, P.rect(-49 + i * 56, -14, 42, 42, 1841 + i, 1), C.card, 0.4);
        c.restore();
        // the memo
        c.save(); c.translate(MX, MY); c.rotate(-0.025);
        P.lay(c, P.rect(-170, -104, 340, 214, 1850, 1.6), C.cream, 1.4);
        P.lay(c, P.rect(-162, -112, 340, 214, 1851, 1.6), C.card, 1.8);
        P.text(c, 'MEMO', -146, -80, 22, MONO, C.navy, 'left');
        P.text(c, 'RE: Q3', 160, -80, 18, MONO, C.navy, 'right');
        P.lay(c, P.rect(-146, -70, 312, 2, 1852, 0.3), 'rgba(43,58,103,.5)', 0, { tex: 0, edge: false });
        c.restore();
        // nameplate, a mug
        P.lay(c, P.poly([[62, 846], [218, 846], [210, 886], [70, 886]], 1860, 1), C.mustard, 2.6);
        P.text(c, 'THE BOSS', 140, 874, 19, MONO, C.ink);
        Jobs.mug(c, 624, 1110, 1870, C.navy);
      });
      const printS = (i) => P.sprite('j2:nod:print' + i, 120, 70, (c) => {
        c.rotate(((i * 37) % 7 - 3) * 0.04);
        c.globalAlpha = 0.9; c.strokeStyle = C.tomato; c.lineWidth = 4.5; P.path(c, P.rect(-46, -24, 92, 48, 1880 + i, 2.4)); c.stroke();
        P.text(c, 'YES', 0, 13, 34, ULTRA, C.tomato);
      });
      // the stamp: its rubber face is at y = +70
      const stampS = () => P.sprite('j2:nod:stamp', 160, 200, (c) => {
        P.lay(c, P.rect(-52, 62, 104, 12, 1890, 0.6), C.tomato2, 1.6, { tex: 0.2 });
        P.lay(c, P.rect(-60, 20, 120, 46, 1891, 1.2), C.navy, 2.2);
        P.lay(c, P.rect(-60, 20, 120, 10, 1892, 0.6), C.teal2, 2.3);
        P.lay(c, P.poly([[-13, 22], [13, 22], [9, -30], [-9, -30]], 1893, 0.6), C.brown, 2.4);
        P.lay(c, P.ell(0, -50, 32, 28, 1894, 1), C.brown, 2.6);
        P.lay(c, P.ell(-10, -60, 10, 7, 1895, 0.5), 'rgba(248,244,234,.35)', 0, { tex: 0, edge: false });
      });
      const xS = () => P.sprite('j2:nod:x', 60, 60, (c) => { P.lay(c, P.rect(-24, -6, 48, 12, 1900, 0.8), C.tomato, 1.6); P.lay(c, P.rect(-6, -24, 12, 48, 1901, 0.8), C.tomato, 1.8); });
      const bub = (word, hot) => bubble('nod' + (hot ? 'h' : ''), word, { w: 520, h: 150, r: 40, size: hot ? 104 : 84, col: hot ? C.tomato : C.card, ink: hot ? C.card : C.ink, tail: { x: 30, w: 26, tx: 4, ty: 136 }, seed: hot ? 1910 : 1911 });
      const hmS = () => bubble('hm', 'HM?', { w: 170, h: 96, r: 30, size: 60, tail: { x: 40, w: 16, tx: 80, ty: 86 }, seed: 1920 });
      const burstS = () => P.sprite('j2:nod:burst', 680, 300, (c) => P.lay(c, P.star(0, 0, 330, 250, 20, 1930).map(([x, y]) => [x, y * 0.42]), C.mustard, 2.2));
      const warm = warmer([stampS, () => bossD && P.card(bossD, 760, 1), () => bub('RIGHT?', true), burstS, hmS, xS].concat(lines.flatMap(l => [() => bub(l, false), () => bub(l + ' BLAH', false)])).concat([0, 1, 2, 3, 4, 5].map(i => () => printS(i))));
      function thump() { stamp.t = 0; stamp.from = Math.min(stamp.slot, slots.length - 1); }
      return {
        update(dt) {
          tt += dt; stamp.t += dt;
          stun = Math.max(0, stun - dt);
          const beat = Math.floor(g.t / 0.5);
          if (beat !== lastBeat) { lastBeat = beat; bounce = 1; }
          bounce = Math.max(0, bounce - dt * 6);
          if (boss) boss.update(dt);
          // the boss says every word out loud
          const cur = g.done ? null : current();
          const w = cur ? cur.word : '';
          if (w && w !== lastWord && boss) {
            if (cur.hot) { g.speak(boss, { n: 2, ask: true, vol: 0.34 }); boss.kick(4); }
            else g.speak(boss, { n: 3, rate: 1.2, vol: 0.26 });
          }
          if (w !== lastWord && w && (!lastWord || cur.hot || lastWord === 'RIGHT?')) bubT = tt;
          lastWord = w;
          if (g.done) {
            if (!said && boss) { said = true; if (g.done === 'win') { boss.kick(4); boss.hop(300); g.speak(boss, { n: 2 }); } else { boss.kick(-8); g.speak(boss, { n: 5, pitch: 0.85, rate: 1.4 }); } }
            return;
          }
          for (const q of st) {
            if (!q.hit && !q.miss && g.t > q.t + LATE) {
              q.miss = true; missT[Math.min(1, misses)] = tt; misses++; g.sfx('buzz'); if (boss) boss.kick(-6);
              if (misses >= 2) { g.lose(); g.shake(10); return; }
            }
          }
          if (st.every(q => q.hit || q.miss)) { g.win(); g.burst(560, 300, { n: 12, kind: 'star', colors: [C.mustard, C.tomato, C.card], speed: 420, size: 18, grav: 300 }); }
        },
        draw(c) {
          g.put(scene()); warm();
          const cur = g.done ? null : current();
          // the boss behind his desk
          if (boss) {
            c.save(); c.beginPath(); c.rect(v.x - 20, v.y - 20, v.w + 40, DESK - v.y + 20); c.clip();
            const lean = stun > 0 && !g.done ? -0.05 : 0;
            boss.draw(c, 380, 1248 - bounce * 8, 760, 1, { rot: lean + (g.done === 'lose' ? Math.sin(tt * 30) * 0.02 : 0) });
            c.restore();
          }
          // the speech bubble; on RIGHT? it turns red and a burst goes off behind it
          if (cur) {
            const pop = P.back((tt - bubT) / 0.14), hk = 1 + Math.max(0, 0.25 - (g.t % 0.5)), s = (cur.hot ? hk : 1) * (0.6 + 0.4 * pop);
            if (cur.hot) P.put(c, burstS(), 380, 262, Math.sin(tt * 3) * 0.04, s * 0.95, s * 0.95);
            P.put(c, bub(cur.word, cur.hot), 380, 262, cur.hot ? -0.03 : 0.015, s, s);
          }
          if (stun > 0 && !g.done) P.put(c, hmS(), 150, 430, -0.08);
          // strikes
          for (let i = 0; i < Math.min(2, misses); i++) { const k = P.back((tt - missT[i]) / 0.2); c.save(); c.translate(132, 978); c.rotate(-0.04); P.put(c, xS(), -28 + i * 56, 7, 0.785, k * 1.15, k * 1.15); c.restore(); }
          // the YES prints so far, and the stamp over the next empty spot
          c.save(); c.translate(MX, MY); c.rotate(-0.025);
          for (const pr of stamp.prints) P.put(c, printS(pr.i), slots[pr.i][0], slots[pr.i][1]);
          c.restore();
          const sl = slots[Math.min(stamp.slot, slots.length - 1)], s0 = slots[stamp.from], mk = P.ease((stamp.t - 0.12) / 0.22);
          const fx = MX + P.lerp(s0[0], sl[0], mk), fy = MY + P.lerp(s0[1], sl[1], mk);
          // down in 0.05 s, a beat on the paper, then back up
          const t2 = stamp.t, down = t2 < 0.05 ? t2 / 0.05 : t2 < 0.11 ? 1 : Math.max(0, 1 - (t2 - 0.11) / 0.2);
          const lift = 1 - down, sx = fx + 64 * lift, sy = fy - 56 - 48 * lift;
          blob(c, sx + 6 + 18 * lift, sy + 64 + 40 * lift, 46 + 6 * lift, 11, 0.2 - 0.08 * lift);
          P.put(c, stampS(), sx, sy, 0.22 * lift, 0.86 + 0.1 * lift, 0.86 + 0.1 * lift);
        },
        down() {
          if (g.done) return;
          thump();
          // a nod mid stare doesn't count, and keeps the stare going (no mashing)
          if (stun > 0) { stun = 0.3 * g.speed; g.sfx('thud'); return; }
          const q = st.find(q => !q.hit && !q.miss && g.t >= q.t - EARLY && g.t <= q.t + LATE);
          const next = st.findIndex(q => !q.hit && !q.miss);
          if (!q && warned !== next) {
            // first stray nod this lull: the boss just stares
            warned = next; stun = 0.3 * g.speed; stunT = tt; g.sfx('tick'); g.sfx('thud'); if (boss) boss.kick(-4);
          } else if (q) {
            q.hit = true; g.sfx('stamp'); g.beep(880, 0.08, { type: 'sine', vol: 0.15 });
            const sl = slots[Math.min(stamp.slot, slots.length - 1)];
            stamp.prints.push({ i: Math.min(stamp.slot, slots.length - 1) }); stamp.slot++;
            g.burst(MX + sl[0], MY + sl[1], { n: 6, kind: 'star', colors: [C.mustard, C.tomato], speed: 320, size: 14, grav: 400 });
            if (boss) boss.kick(3);
          } else {
            missT[Math.min(1, misses)] = tt; misses++; g.sfx('buzz'); g.sfx('thud'); g.shake(6); if (boss) boss.kick(-6);
            if (misses >= 2) g.lose();
          }
          void stunT;
        },
        // for tests: the cue times (job seconds) and the windows
        peek: () => ({ cues: st.map(q => q.t), hit: st.map(q => q.hit), misses, EARLY, LATE, stun })
      };
    }
  };

  return J;
})());
