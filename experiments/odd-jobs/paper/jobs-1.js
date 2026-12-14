'use strict';
// Paper jobs: jump, pour, wipe, feed. Ported from ../js/games-core.js and ../js/games-boss.js. See STYLE.md.
Object.assign(Jobs, (() => {
  const P = Paper, C = P.PAL, J = {};
  // every sprite key in this file starts with j1: so it never meets another file's
  const S = (key, w, h, fn) => P.sprite('j1:' + key, w, h, fn);
  // Big layers cut at screen resolution are drawn 1:1. The shell's camera sits on fractions of a pixel, so
  // with smoothing on each one is resampled (about 5 times slower on a phone); nearest pixel is exact here.
  const flat = (c, fn) => { const k = c.imageSmoothingEnabled; c.imageSmoothingEnabled = false; fn(); c.imageSmoothingEnabled = k; };
  const putFlat = (c, s, x, y) => flat(c, () => P.put(c, s, x, y));
  const bake = (g, c, s) => flat(c, () => g.put(s));
  // a band of scenery the full width of the view, from y0 to y1, cut once: returns a draw function
  const band = (key, v, y0, y1, fn) => {
    const s = S(key + ':' + v.w.toFixed(0) + 'x' + v.h.toFixed(0), v.w + 60, y1 - y0, (c) => { c.translate(-(v.x + v.w / 2), -(y0 + y1) / 2); fn(c); });
    return (c) => putFlat(c, s, v.x + v.w / 2, (y0 + y1) / 2);
  };
  // a soft contact shadow on the surface under something
  const shade = (c, x, y, rx, ry, a) => { c.fillStyle = 'rgba(45,28,12,' + a.toFixed(3) + ')'; c.beginPath(); c.ellipse(x, y, Math.max(1, rx), Math.max(1, ry), 0, 0, 7); c.fill(); };
  // staff whose print is big enough to show large (never by id: the set changes)
  const sharp = (g, minH) => { const all = g.staff(99), big = all.filter(d => d.img && d.img.height >= minH); return (big.length ? big : all)[0] || null; };
  // where a figure's mouth sits on its print, as fractions of the image: found once from the skin tones in
  // the top of the print, nudged down the face and toward the way it looks
  const heads = new Map();
  function headOf(d) {
    let h = heads.get(d.id); if (h) return h;
    h = { x: 0.5, y: 0.12 };
    try {
      const im = d.img, w = 64, hh = Math.max(8, Math.round(64 * im.height / im.width));
      const cv = document.createElement('canvas'); cv.width = w; cv.height = hh;
      const x = cv.getContext('2d'); x.drawImage(im, 0, 0, w, hh);
      const a = x.getImageData(0, 0, w, hh).data;
      let top = 0; find: for (; top < hh; top++) for (let i = 0; i < w; i++) if (a[(top * w + i) * 4 + 3] > 128) break find;
      let sx = 0, sy = 0, n = 0, x0 = w, x1 = 0, y0 = hh, y1 = 0;
      for (let j = top; j < top + hh * 0.22 && j < hh; j++) for (let i = 0; i < w; i++) {
        const k = (j * w + i) * 4, r = a[k], gg = a[k + 1], b = a[k + 2];
        if (a[k + 3] > 128 && r > 140 && r > gg + 12 && gg > b - 5 && r - b > 35 && gg > 70) { sx += i; sy += j; n++; x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); }
      }
      if (n > 20) h = { x: (sx / n + (d.face || 1) * (x1 - x0) * 0.22) / w, y: (sy / n + (y1 - y0) * 0.22) / hh };
    } catch (e) { /* keep the guess */ }
    heads.set(d.id, h); return h;
  }

  // ======================================================================
  // JUMP: late for work, running down the street. Tap to hop what is in the way.
  // ======================================================================
  J.jump = {
    id: 'jump', verb: 'Jump', hint: 'tap', mode: 'survive', dur: 4, fired: 'Fell flat',
    make(g) {
      const v = g.view, GY = 900, RX = 190, V = 640, HR = 300;
      const kinds = ['cone', 'crate', 'hydrant', 'cactus'];
      const obs = [];
      let at = g.rand(1.45, 1.8);
      for (let i = 0; i < g.level; i++) {
        const k = g.pick(kinds);
        obs.push({ k, x: RX + V * at, w: k === 'crate' ? 84 : 64, h: k === 'cone' ? 86 : k === 'crate' ? 84 : k === 'cactus' ? 118 : 100, hit: false, knock: 0 });
        at += g.rand(0.78, 1.0) - (g.level === 3 ? 0.08 : 0);
      }
      const who = g.staff(1)[0], pup = who ? g.puppet(who) : null;
      const p = { y: 0, vy: 0, air: false, buf: -1, run: 0, dead: false, rot: 0, dx: 0 };
      let scroll = 0, cheered = false, dust = 0;
      const L = v.x - 40, R = v.x + v.w + 40;

      const sky = band('jump:sky', v, v.y - 10, GY - 30, (c) => {
        P.lay(c, P.rect(v.x - 30, v.y - 30, v.w + 60, GY - v.y + 30, 1, 0), C.sky, 0, { tex: 0.6, edge: false });
        // a low morning sun with a cut paper halo
        P.lay(c, P.star(540, 250, 128, 100, 16, 3), C.cream, 0.5, { tex: 0.5 });
        P.lay(c, P.ell(540, 250, 82, 82, 4, 1.6), C.mustard, 1.4);
        P.lay(c, P.ell(522, 232, 40, 40, 5, 1.2), 'rgba(248,244,234,.25)', 0, { tex: 0, edge: false });
      });
      // two rows of office blocks: a hazy far row and a near row with windows. Each tile repeats.
      const TW = 1260;
      const skyline = (near) => S('jump:city' + (near ? 'n' : 'f'), TW, 560, (c) => {
        const r = P.rng(near ? 77 : 41), base = 280;
        let x = -TW / 2 + 10;
        while (x < TW / 2 - 120) {
          const w = near ? 130 + r() * 90 : 110 + r() * 120, h = near ? 200 + r() * 250 : 260 + r() * 230;
          if (x + w > TW / 2 - 10) break;
          if (!near) {
            c.save(); c.globalAlpha = 0.5;
            P.lay(c, P.rect(x, base - h, w, h + 20, 100 + x | 0, 1.2), C.card, 0, { tex: 0.4, edge: false });
            if (r() < 0.5) P.lay(c, P.rect(x + w * 0.3, base - h - 40, w * 0.4, 44, 200 + x | 0, 1), C.card, 0, { tex: 0, edge: false });
            c.restore();
          } else {
            const col = [C.navy, C.teal2, C.brown, C.teal, C.carpet][(r() * 5) | 0];
            P.lay(c, P.rect(x, base - h, w, h + 20, 300 + x | 0, 1.4), col, 1.4, { tex: 0.6 });
            P.lay(c, P.rect(x - 6, base - h - 6, w + 12, 14, 310 + x | 0, 1), col, 1.8, { tex: 0.6 });
            P.lay(c, P.rect(x - 6, base - h + 2, w + 12, 6, 311 + x | 0, 0.6), 'rgba(42,38,34,.35)', 0, { tex: 0, edge: false });
            const cols = Math.max(2, Math.floor((w - 24) / 38)), gap = (w - cols * 20) / (cols + 1);
            for (let wy = base - h + 34; wy < base - 30; wy += 48) for (let k = 0; k < cols; k++) {
              const lit = r() < 0.28;
              P.lay(c, P.rect(x + gap + k * (20 + gap), wy, 20, 26, (wy * 7 + k * 13 + x) | 0, 0.6), lit ? C.mustard : C.cream, 0.4, { tex: 0, edge: false });
            }
            if (r() < 0.45) { // a water tank on stilts
              const tx = x + w * (0.25 + r() * 0.4);
              P.lay(c, P.rect(tx - 4, base - h - 40, 4, 34, 320 + x | 0, 0.4), C.ink, 0.6, { tex: 0 });
              P.lay(c, P.rect(tx + 34, base - h - 40, 4, 34, 321 + x | 0, 0.4), C.ink, 0.6, { tex: 0 });
              P.lay(c, P.rect(tx - 8, base - h - 84, 50, 48, 322 + x | 0, 1), C.kraft2, 1.4);
              P.lay(c, P.poly([[tx - 12, base - h - 84], [tx + 46, base - h - 84], [tx + 17, base - h - 104]], 323 + x | 0, 0.8), C.brown, 1.5);
            }
          }
          x += w + (near ? 14 + r() * 40 : 6 + r() * 30);
        }
      });
      const cloudS = (k) => S('jump:cloud' + k, 260, 120, (c) => {
        const r = P.rng(50 + k); c.scale(1 - k * 0.12, 1 - k * 0.12);
        P.lay(c, P.ell(0, 12, 100, 30, 60 + k, 2.4), C.card, 1.2);
        P.lay(c, P.ell(-44, 0, 50, 38, 61 + k, 2), C.card, 1.2);
        P.lay(c, P.ell(26 + r() * 10, -14, 58, 48, 62 + k, 2.4), C.card, 1.2);
      });
      const treeS = () => S('jump:tree', 200, 330, (c) => {
        P.lay(c, P.rect(-8, 20, 16, 140, 70, 0.8), C.brown, 1.4);
        P.lay(c, P.ell(-30, -20, 62, 64, 71, 3), C.forest, 1.8);
        P.lay(c, P.ell(34, -8, 58, 58, 72, 3), C.forest, 1.8);
        P.lay(c, P.ell(0, -70, 66, 60, 73, 3), C.forest, 2);
        P.lay(c, P.ell(-14, -84, 34, 26, 74, 2), C.leaf, 2.2);
        P.lay(c, P.ell(36, -20, 22, 18, 75, 1.5), C.leaf, 2.1);
      });
      const lampS = () => S('jump:lamp', 120, 360, (c) => {
        P.lay(c, P.rect(-7, -140, 14, 300, 80, 0.8), C.navy, 1.6);
        P.lay(c, P.rect(-14, 140, 28, 22, 81, 0.6), C.navy, 1.8);
        P.lay(c, P.poly([[-26, -150], [26, -150], [16, -176], [-16, -176]], 82, 0.8), C.navy, 2);
        P.lay(c, P.poly([[-20, -150], [20, -150], [14, -124], [-14, -124]], 83, 0.8), C.mustard, 2.1);
        P.lay(c, P.ell(0, -180, 8, 8, 84, 0.5), C.navy, 2.2);
      });
      const street = band('jump:street', v, GY - 90, v.y + v.h + 30, (c) => {
        // grass verge, the pavement, the kerb, the road
        P.lay(c, P.rect(v.x - 30, GY - 78, v.w + 60, 40, 90, 1.5), C.leaf, 1, { tex: 0.6 });
        P.lay(c, P.rect(v.x - 30, GY - 46, v.w + 60, 78, 91, 1.2), C.grey, 1.4, { tex: 0.7 });
        P.lay(c, P.rect(v.x - 30, GY + 28, v.w + 60, 18, 92, 1), C.card, 1.8, { tex: 0.5 });
        P.lay(c, P.rect(v.x - 30, GY + 44, v.w + 60, 16, 93, 1), C.grey, 1.2, { tex: 0.6 });
        P.lay(c, P.rect(v.x - 30, GY + 58, v.w + 60, 190, 94, 1.4), C.black, 1.4, { tex: 0.7 });
        P.lay(c, P.rect(v.x - 30, GY + 244, v.w + 60, 16, 97, 1), C.card, 1.8, { tex: 0.5 });
        P.lay(c, P.rect(v.x - 30, GY + 258, v.w + 60, v.y + v.h - GY - 200, 98, 1.2), C.grey, 1.4, { tex: 0.7 });
      });
      // the near side of the street: a hedge that rushes past
      const hedgeS = (k) => S('jump:hedge' + k, 300, 200, (c) => {
        const r = P.rng(500 + k * 31);
        P.lay(c, P.rect(-150, 10, 300, 100, 501 + k, 2), C.forest, 2.6, { tex: 0.7 });
        for (let i = 0; i < 6; i++) P.lay(c, P.ell(-130 + i * 52 + r() * 10, 6 - r() * 26, 44 + r() * 14, 40 + r() * 16, 510 + k * 9 + i, 3), i % 2 ? C.forest : '#356b3f', 2.8, { tex: 0.7 });
        for (let i = 0; i < 5; i++) P.lay(c, P.ell(-110 + i * 56 + r() * 16, -14 - r() * 24, 14 + r() * 8, 11, 530 + k * 9 + i, 1.5), C.leaf, 3, { tex: 0.5 });
      });
      const dashS = () => S('jump:dash', 110, 20, (c) => P.lay(c, P.rect(-50, -7, 100, 14, 95, 1), C.mustard, 0.8, { tex: 0.4 }));
      // obstacles: base at local y 0; sprites are centred 70 above the base
      const obS = (k) => S('jump:ob:' + k, 160, 200, (c) => {
        c.translate(0, 70);
        if (k === 'cone') {
          P.lay(c, P.poly([[-30, -12], [30, -12], [9, -86], [-9, -86]], 101, 1), C.tomato, 2);
          P.lay(c, P.poly([[-21, -36], [21, -36], [16, -54], [-16, -54]], 102, 0.6), C.card, 2.2);
          P.lay(c, P.poly([[-13, -64], [13, -64], [10, -74], [-10, -74]], 103, 0.5), C.card, 2.2);
          P.lay(c, P.rect(-42, -14, 84, 14, 104, 1), C.tomato2, 2.4);
        } else if (k === 'crate') {
          P.lay(c, P.rect(-42, -84, 84, 84, 110, 1.2), C.kraft, 2);
          P.lay(c, P.poly([[-36, -14], [-24, -14], [36, -70], [24, -70]], 111, 0.8), C.kraft2, 2.2);
          P.lay(c, P.rect(-42, -84, 84, 13, 112, 0.8), C.brown, 2.3);
          P.lay(c, P.rect(-42, -13, 84, 13, 113, 0.8), C.brown, 2.3);
          for (const [x, y] of [[-35, -78], [35, -78], [-35, -7], [35, -7]]) P.lay(c, P.ell(x, y, 2.5, 2.5, 114 + x + y, 0.2), C.ink, 2.4, { tex: 0, edge: false });
        } else if (k === 'hydrant') {
          P.lay(c, P.rect(-32, -12, 64, 12, 120, 0.8), C.brown, 2);
          P.lay(c, P.rect(-24, -82, 48, 72, 121, 1), C.mustard, 2.2);
          P.lay(c, P.rect(-40, -64, 80, 22, 122, 0.8), C.mustard, 2.4);
          P.lay(c, P.ell(-40, -53, 6, 11, 123, 0.4), C.navy, 2.6); P.lay(c, P.ell(40, -53, 6, 11, 124, 0.4), C.navy, 2.6);
          P.lay(c, P.ell(0, -84, 30, 18, 125, 0.8), C.navy, 2.5, { tex: 0.4 });
          P.lay(c, P.rect(-5, -110, 10, 14, 126, 0.4), C.navy, 2.6);
        } else {
          P.lay(c, P.rect(-16, -118, 32, 100, 130, 1), C.forest, 2);
          P.lay(c, P.ell(0, -116, 16, 10, 131, 0.6), C.forest, 2);
          P.lay(c, P.poly([[-16, -62], [-36, -62], [-36, -94], [-24, -94], [-24, -74], [-16, -74]], 132, 0.6), C.forest, 2.1);
          P.lay(c, P.poly([[16, -48], [36, -48], [36, -82], [24, -82], [24, -60], [16, -60]], 133, 0.6), C.forest, 2.1);
          P.lay(c, P.rect(-6, -112, 6, 86, 134, 0.4), 'rgba(106,168,79,.7)', 0, { tex: 0, edge: false });
          for (let i = 0; i < 7; i++) P.lay(c, P.ell(-10 + (i % 2) * 20, -104 + i * 12, 2, 2, 135 + i, 0.2), C.card, 2.2, { tex: 0, edge: false });
          P.lay(c, P.poly([[-26, -30], [26, -30], [20, 0], [-20, 0]], 140, 0.8), C.tomato2, 2.3);
          P.lay(c, P.rect(-30, -36, 60, 12, 141, 0.6), C.tomato, 2.5);
        }
      });
      function drawRunner(c) {
        const x = RX + p.dx, feet = GY + 2 - p.y;
        shade(c, x + 6, GY + 6, 52 * (1 - Math.min(0.6, p.y / 400)), 11 * (1 - Math.min(0.6, p.y / 400)), 0.28);
        if (!pup) return;
        // speed lines: torn card strips streaming off behind
        if (!p.dead && !g.done) {
          c.fillStyle = 'rgba(248,244,234,.75)'; c.beginPath();
          for (let i = 0; i < 3; i++) { const ph = (p.run * 3.2 + i * 0.37) % 1, len = 40 + ((i * 37) % 30), lx = x - 70 - ph * 90, ly = feet - HR * (0.3 + i * 0.2); c.rect(lx - len, ly, len * (1 - ph * 0.6), 5); }
          c.fill();
        }
        const step = Math.sin(p.run * 22);
        let rot, sq = 0, bob = 0;
        if (p.dead) rot = p.rot;
        else if (p.air) { rot = 0.16 - g.clamp(p.vy / 4000, -0.3, 0.3); sq = -0.05; }
        else { rot = 0.1 + step * 0.06; bob = Math.abs(step) * 10; sq = Math.abs(step) * 0.04; }
        if (g.done === 'win' && !p.air) { rot = Math.sin(g.t * 9) * 0.05; bob = Math.abs(Math.sin(g.t * 9)) * 26; }
        pup.draw(c, x, feet - bob, HR, 1, { rot, squash: sq });
      }
      return {
        update(dt) {
          if (pup) pup.update(dt);
          if (g.done === 'win' && !cheered) { cheered = true; if (pup) { g.speak(pup, { n: 2, pitch: 1.2 }); pup.kick(6); } }
          for (const o of obs) o.knock = Math.max(0, o.knock - dt * 1.4);
          if (!p.dead) {
            scroll += V * dt;
            for (const o of obs) o.x -= V * dt;
            p.run += dt;
            if (!p.air) { dust -= dt; if (dust <= 0) { dust = 0.1; g.burst(RX - 30, GY - 4, { n: 1, kind: 'puff', colors: [C.card, C.cream], speed: 260, angle: Math.PI + 0.25, spread: 0.25, grav: -80, life: 0.32, size: 6, drag: 0.15 }); } }
          } else { p.rot += 7 * dt; if (p.y > 0) p.dx += 120 * dt; if (p.rot > Math.PI / 2) p.rot = Math.PI / 2; }
          if (p.air || p.dead) {
            p.vy -= 3600 * dt; p.y += p.vy * dt;
            if (p.y <= 0) {
              p.y = 0; p.vy = 0; p.air = false;
              if (p.dead) {
                p.rot = Math.PI / 2; g.sfx('whap'); g.shake(6);
                for (const [dx, a] of [[-10, Math.PI], [HR * 0.95, 0]]) g.burst(RX + p.dx + dx, GY + 6, { n: 3, kind: 'puff', colors: [C.card, C.cream], speed: 220, angle: a - 0.3 * Math.sign(Math.cos(a)), spread: 0.35, grav: -30, life: 0.45, size: 8 });
              }
              else {
                g.burst(RX, GY - 2, { n: 4, kind: 'puff', colors: [C.card, C.cream], speed: 220, angle: -Math.PI / 2, spread: 1.5, grav: -40, life: 0.35, size: 10 });
                if (p.buf >= 0 && g.t - p.buf < 0.14) { p.air = true; p.vy = 1150; g.sfx('jump'); }
              }
            }
          }
          if (p.dead) return;
          for (const o of obs) {
            if (o.hit) continue;
            const hw = o.w / 2 - 12;
            if (Math.abs(o.x - RX) < hw + 24 && p.y < o.h - 14) {
              o.hit = true; o.knock = 1; p.dead = true; p.air = true; p.vy = 700;
              g.sfx('thud'); g.shake(14);
              g.burst(RX + 30, GY - 160, { n: 9, kind: 'star', colors: [C.mustard, C.card], speed: 420, size: 18, grav: 900 });
              g.lose();
            }
          }
        },
        draw(c) {
          sky(c);
          for (let i = 0; i < 3; i++) {
            const span = v.w + 360, x = v.x - 180 + (((i * 330 + 150 - scroll * 0.08) % span) + span) % span;
            putFlat(c, cloudS(i), x, 150 + i * 92 - (i === 1 ? 30 : 0));
          }
          for (const [near, k, y] of [[0, 0.12, GY - 340], [1, 0.25, GY - 320]]) {
            const s = skyline(near), off = (((scroll * k + (near ? 300 : 0)) % TW) + TW) % TW;
            for (let x = v.x - off; x < v.x + v.w + 20; x += TW) putFlat(c, s, x + TW / 2, y);
          }
          // trees and lamps along the verge
          const gap = 340, off = ((scroll * 0.55) % (gap * 2) + gap * 2) % (gap * 2);
          for (let x = L - off; x < R + gap; x += gap) {
            const idx = Math.round((x + off - L) / gap);
            if (idx % 2) putFlat(c, lampS(), x, GY - 228); else putFlat(c, treeS(), x, GY - 150);
          }
          street(c);
          const ds = dashS();
          c.fillStyle = 'rgba(42,38,34,.28)'; c.beginPath();
          for (let x = L - (scroll % 120); x < R + 120; x += 120) { c.moveTo(x - 6, GY - 44); c.lineTo(x - 2, GY - 44); c.lineTo(x + 5, GY + 32); c.lineTo(x + 1, GY + 32); c.closePath(); }
          c.fill();
          flat(c, () => { for (let x = L - ((scroll * 1.15) % 220); x < R + 220; x += 220) P.put(c, ds, x, GY + 150); });
          for (const o of obs) {
            if (o.x < L - 120 || o.x > R + 120) continue;
            shade(c, o.x + 8, GY + 4, o.w * 0.62, 9, 0.24);
            const kn = o.knock, rot = kn > 0 ? -Math.sin((1 - kn) * 14) * 0.25 * kn : 0;
            if (rot) { c.save(); c.translate(o.x, GY); c.rotate(rot); P.put(c, obS(o.k), 0, -70); c.restore(); }
            else putFlat(c, obS(o.k), o.x, GY - 70);
          }
          drawRunner(c);
          const hs = 290, ho = (scroll * 1.4) % hs;
          flat(c, () => { for (let x = L - ho, i = Math.floor(scroll * 1.4 / hs); x < R + hs; x += hs, i++) P.put(c, hedgeS(((i % 3) + 3) % 3), x, GY + 312); });
        },
        peek: () => ({ obs, p }),
        down() {
          if (p.dead) return;
          if (!p.air) { p.air = true; p.vy = 1150; g.sfx('jump'); g.burst(RX - 10, GY - 2, { n: 4, kind: 'puff', colors: [C.card, C.cream], speed: 200, angle: Math.PI, spread: 0.8, grav: -40, life: 0.35, size: 10 }); }
          else p.buf = g.t;
        }
      };
    }
  };

  // ======================================================================
  // FILL IT: the drinks dispenser at a diner counter. Hold the tap, let go on the line.
  // ======================================================================
  J.pour = {
    id: 'pour', verb: 'Fill it', hint: 'hold', dur: 4.5,
    make(g) {
      const v = g.view;
      const drinks = [
        { k: 'juice', c: C.tomato, foam: null }, { k: 'beer', c: C.mustard, foam: C.card },
        { k: 'shake', c: C.pink, foam: null }, { k: 'cola', c: C.coffee, foam: null }
      ];
      const dr = g.pick(drinks);
      const GX = 400, GB = 960, GT = 600, GW = 230, TOP = GB + 4;
      const band = [[0.6, 0.82], [0.66, 0.82], [0.7, 0.82]][g.level - 1];
      const rate = [0.42, 0.5, 0.6][g.level - 1];
      let fill = 0, tilt = 0, holding = false, flow = 0, spill = 0, judged = false, settle = 0, dropT = 0;
      let snd = null;
      const bubbles = [];
      for (let i = 0; i < 9; i++) bubbles.push({ x: g.rand(-0.8, 0.8), y: g.rand(0, 1), s: g.rand(0.6, 1.1), v: g.rand(0.15, 0.4) });
      const surfY = () => GB - (GB - GT) * Math.min(fill, 1.04);
      const glassPts = (inset) => { const bw = GW * 0.8; return [[GX - GW / 2 + inset, GT], [GX + GW / 2 - inset, GT], [GX + bw / 2 - inset, GB - inset], [GX - bw / 2 + inset, GB - inset]]; };
      const wAt = (y) => GW * 0.8 + (GW * 0.2) * (GB - y) / (GB - GT);
      const NZ = { x: GX + 10, y: 512 };   // the nozzle
      const PIV = { x: 552, y: 452 };      // the tap handle's pivot

      const room = () => g.bake('j1:pour:room', (c) => {
        // tiled wall: cream tiles with grout, a band of tomato tiles at the dado
        P.lay(c, P.rect(v.x - 30, v.y - 30, v.w + 60, TOP - v.y + 30, 200, 0), C.card, 0, { tex: 0.5, edge: false });
        const T = 90;
        for (let y = TOP - T; y > v.y - T; y -= T) for (let x = Math.floor(v.x / T) * T - T; x < v.x + v.w + T; x += T) {
          const red = y < 190 && y > 100;
          P.lay(c, P.rect(x + 4, y + 4, T - 8, T - 8, (x * 3 + y * 7) | 0, 0.8), red ? C.tomato : C.cream, 0.25, { tex: 0.45, edge: !red });
        }
        // a shelf on the left with three upturned glasses and a jar of lemons
        P.lay(c, P.rect(40, 330, 230, 16, 210, 1), C.brown, 2.2);
        P.lay(c, P.poly([[60, 346], [80, 346], [80, 380]], 211, 0.5), C.brown, 1.8);
        P.lay(c, P.poly([[230, 346], [250, 346], [250, 380]], 212, 0.5), C.brown, 1.8);
        for (let i = 0; i < 3; i++) {
          const x = 78 + i * 52;
          P.lay(c, P.poly([[x - 18, 330], [x + 18, 330], [x + 22, 262], [x - 22, 262]], 213 + i, 0.8), 'rgba(248,244,234,.55)', 1.2, { tex: 0.2 });
          P.lay(c, P.rect(x - 14, 270, 5, 52, 216 + i, 0.3), 'rgba(255,255,255,.55)', 0, { tex: 0, edge: false });
        }
        P.lay(c, P.rect(222, 268, 40, 62, 220, 1), 'rgba(248,244,234,.6)', 1.4, { tex: 0.2 });
        for (let i = 0; i < 3; i++) P.lay(c, P.ell(232 + (i % 2) * 18, 318 - i * 16, 10, 9, 221 + i, 0.6), C.mustard, 1.5, { tex: 0.3 });
        P.lay(c, P.rect(218, 258, 48, 12, 225, 0.6), C.tomato, 1.6);
        // the counter: a card top with a chrome edge, a teal front with a cream stripe
        P.lay(c, P.rect(v.x - 30, TOP, v.w + 60, 46, 230, 1.2), C.card, 1.6, { tex: 0.5 });
        P.lay(c, P.rect(v.x - 30, TOP + 40, v.w + 60, 14, 231, 0.8), C.grey, 2);
        P.lay(c, P.rect(v.x - 30, TOP + 52, v.w + 60, v.y + v.h - TOP, 232, 1), C.teal, 1.4, { tex: 0.7 });
        P.lay(c, P.rect(v.x - 30, TOP + 92, v.w + 60, 14, 233, 0.8), C.cream, 1.6);
        P.lay(c, P.rect(v.x - 30, TOP + 112, v.w + 60, 5, 234, 0.4), C.cream, 1.2, { tex: 0 });
        // two stools at the counter
        for (const x of [150, 610]) {
          P.lay(c, P.rect(x - 9, TOP + 160, 18, 220, 236 + x, 0.6), C.grey, 2.2);
          P.lay(c, P.ell(x, TOP + 162, 92, 24, 237 + x, 1.4), C.card, 2.6);
          P.lay(c, P.ell(x, TOP + 150, 86, 24, 238 + x, 1.6), C.tomato, 2.8);
          P.lay(c, P.ell(x - 18, TOP + 144, 40, 8, 239 + x, 1), 'rgba(248,244,234,.3)', 0, { tex: 0, edge: false });
        }
        // a napkin box and a cup of straws on the counter
        P.lay(c, P.rect(70, TOP - 74, 120, 84, 240, 1), C.grey, 2.2);
        P.lay(c, P.rect(80, TOP - 64, 100, 54, 241, 0.6), C.navy, 0.4, { tex: 0.5 });
        P.lay(c, P.poly([[96, TOP - 72], [164, TOP - 72], [150, TOP - 98], [108, TOP - 96]], 242, 1.4), C.card, 2.4);
        for (let i = 0; i < 4; i++) {
          const x = 606 + i * 12, a = (i - 1.5) * 0.12;
          c.save(); c.translate(x, TOP - 60); c.rotate(a);
          P.lay(c, P.rect(-4, -110, 8, 110, 245 + i, 0.4), i % 2 ? C.tomato : C.card, 1.8, { tex: 0 });
          c.restore();
        }
        P.lay(c, P.poly([[586, TOP - 92], [670, TOP - 92], [662, TOP + 4], [594, TOP + 4]], 250, 1), C.tomato, 2.2);
        P.lay(c, P.rect(586, TOP - 62, 84, 14, 251, 0.6), C.card, 2.3);
        // a cork coaster under the glass
        P.lay(c, P.ell(GX, TOP + 4, 136, 16, 255, 1.2), C.kraft, 1);
        P.lay(c, P.ell(GX, TOP + 3, 120, 11, 256, 0.8), C.kraft2, 0.2, { edge: false });
      });
      // the dispenser on its wall bracket, with a window on its tank
      const dispS = () => S('pour:disp', 280, 400, (c) => {
        c.translate(-410, -330);
        P.lay(c, P.rect(306, 140, 208, 24, 260, 1), C.card, 2.4);
        P.lay(c, P.ell(410, 142, 92, 26, 261, 1.4), C.card, 2.6);
        P.lay(c, P.ell(410, 118, 18, 10, 262, 0.6), C.navy, 2.8);
        P.lay(c, P.rect(300, 160, 220, 312, 263, 1.6), C.navy, 2.2);
        P.lay(c, P.rect(322, 190, 176, 200, 264, 1), C.card, 2.4);
        P.lay(c, P.rect(296, 412, 228, 20, 266, 1), C.card, 2.5);
        P.lay(c, P.rect(386, 468, 48, 22, 267, 0.8), C.grey, 2.6);
        P.lay(c, P.rect(510, 444, 44, 16, 269, 0.6), C.grey, 2.6);
        P.lay(c, P.poly([[398, 488], [422, 488], [418, 512], [402, 512]], 268, 0.6), C.grey, 2.8);
      });
      const tankFront = () => S('pour:tankfront', 200, 220, (c) => {
        P.lay(c, P.rect(-84, -96, 16, 192, 270, 0.4), 'rgba(255,255,255,.5)', 0, { tex: 0, edge: false });
        P.lay(c, P.rect(-60, -96, 6, 192, 271, 0.3), 'rgba(255,255,255,.35)', 0, { tex: 0, edge: false });
        for (let i = 0; i < 4; i++) P.lay(c, P.rect(60, -60 + i * 40, 20, 4, 272 + i, 0.3), C.navy, 0.6, { tex: 0 });
      });
      const handleS = () => S('pour:handle' + (dr.c === C.tomato ? 'm' : 't'), 60, 150, (c) => {
        P.lay(c, P.poly([[-9, 0], [9, 0], [15, -96], [-15, -96]], 280, 0.6), C.ink, 3, { tex: 0.3 });
        P.lay(c, P.ell(0, -98, 16, 9, 281, 0.5), C.ink, 3.1, { tex: 0.3 });
        P.lay(c, P.rect(-11, -30, 22, 12, 283, 0.4), C.mustard, 3.2);
        P.lay(c, P.ell(0, 4, 15, 15, 282, 0.6), C.grey, 3.2);
        P.lay(c, P.ell(0, 4, 5, 5, 284, 0.3), C.ink, 3.3, { tex: 0 });
      });
      const glassBack = () => S('pour:glassback', GW + 40, GB - GT + 40, (c) => {
        c.translate(-GX, -(GT + GB) / 2);
        P.lay(c, glassPts(0), 'rgba(248,244,234,.32)', 1.6, { tex: 0.25, edge: false });
      });
      const glassFront = () => S('pour:glassfront', GW + 40, GB - GT + 60, (c) => {
        c.translate(-GX, -(GT + GB) / 2);
        const gp = glassPts(0);
        c.save(); c.strokeStyle = 'rgba(42,38,34,.38)'; c.lineWidth = 3; P.path(c, gp); c.stroke(); c.restore();
        // the heavy base and the rim
        P.lay(c, P.poly([[GX - GW * 0.4 + 3, GB - 18], [GX + GW * 0.4 - 3, GB - 18], [GX + GW * 0.4 - 1, GB], [GX - GW * 0.4 + 1, GB]], 290, 0.6), 'rgba(248,244,234,.6)', 0, { tex: 0.2 });
        c.save(); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 4; c.beginPath(); c.ellipse(GX, GT, GW / 2 - 2, 9, 0, 0, 7); c.stroke();
        c.strokeStyle = 'rgba(42,38,34,.3)'; c.lineWidth = 2; c.beginPath(); c.ellipse(GX, GT + 1, GW / 2, 10, 0, 0.1, Math.PI - 0.1); c.stroke(); c.restore();
        // glints
        P.lay(c, P.poly([[GX - GW / 2 + 20, GT + 26], [GX - GW / 2 + 36, GT + 26], [GX - GW * 0.4 + 28, GB - 40], [GX - GW * 0.4 + 14, GB - 40]], 291, 0.6), 'rgba(255,255,255,.55)', 0, { tex: 0, edge: false });
        P.lay(c, P.poly([[GX - GW / 2 + 46, GT + 26], [GX - GW / 2 + 52, GT + 26], [GX - GW * 0.4 + 42, GB - 120], [GX - GW * 0.4 + 36, GB - 120]], 292, 0.4), 'rgba(255,255,255,.4)', 0, { tex: 0, edge: false });
        P.lay(c, P.poly([[GX + GW / 2 - 22, GT + 40], [GX + GW / 2 - 16, GT + 40], [GX + GW * 0.4 - 12, GB - 60], [GX + GW * 0.4 - 18, GB - 60]], 293, 0.4), 'rgba(255,255,255,.3)', 0, { tex: 0, edge: false });
      });
      // the fill line: a pale band with two cut dashes, and an arrow pointing at it
      const y1 = GB - (GB - GT) * band[1], y0 = GB - (GB - GT) * band[0];
      const markS = () => S('pour:mark' + g.level, GW + 40, y0 - y1 + 40, (c) => {
        const my = (y0 + y1) / 2; c.translate(-GX, -my);
        c.fillStyle = 'rgba(248,244,234,.3)'; c.beginPath(); c.moveTo(GX - wAt(y1) / 2 + 6, y1); c.lineTo(GX + wAt(y1) / 2 - 6, y1); c.lineTo(GX + wAt(y0) / 2 - 6, y0); c.lineTo(GX - wAt(y0) / 2 + 6, y0); c.fill();
        for (const y of [y0, y1]) { const hw = wAt(y) / 2 - 8; for (let x = -hw; x < hw - 10; x += 34) P.lay(c, P.rect(GX + x, y - 3, Math.min(20, hw - x), 6, (x + y) | 0, 0.5), C.card, 1.2, { tex: 0 }); }
      });
      const arrowS = () => S('pour:arrow', 80, 70, (c) => P.lay(c, P.poly([[-30, 0], [10, -28], [10, -12], [34, -12], [34, 12], [10, 12], [10, 28]], 300, 1), C.tomato, 2.4));
      const bubS = () => S('pour:bub', 16, 16, (c) => P.lay(c, P.ell(0, 0, 5, 5, 301, 0.4), 'rgba(248,244,234,.7)', 0, { tex: 0, edge: false }));
      return {
        update(dt) {
          tilt += ((holding && !judged ? 1 : 0) - tilt) * Math.min(1, dt * 14);
          const want = tilt > 0.55 ? 1 : 0;
          flow += (want - flow) * Math.min(1, dt * (want ? 18 : 22));
          if (flow < 0.02) flow = 0;
          fill += flow * rate * dt;
          if (snd) snd.set(flow);
          for (const b of bubbles) { b.y += b.v * dt; if (b.y > 1) { b.y = 0; b.x = g.rand(-0.8, 0.8); } }
          if (flow > 0.3 && !g.done) { dropT -= dt; if (dropT <= 0) { dropT = 0.09; g.burst(NZ.x, Math.min(surfY(), GB - 4) - 4, { n: 2, kind: 'drop', color: dr.c, speed: 260, angle: -Math.PI / 2, spread: 0.9, grav: 1600, life: 0.3, size: 8 }); } }
          if (fill > 1 && !g.done) { spill = 1e-3; g.lose(); g.sfx('splash'); g.burst(GX, GT, { n: 14, kind: 'drop', color: dr.c, speed: 420, size: 10, up: 200 }); }
          if (fill > 1) spill += dt;
          if (!holding && flow === 0 && fill > 0 && !g.done) {
            settle += dt;
            if (settle > 0.08) {
              if (fill >= band[0] && fill <= band[1]) { judged = true; g.win(); g.sfx('ding'); g.burst(GX, surfY(), { n: 10, kind: 'star', colors: [C.card, C.mustard], size: 16, speed: 380 }); }
              else if (fill > band[1]) { judged = true; g.lose(); }
            }
          } else settle = 0;
        },
        draw(c) {
          bake(g, c, room());
          // the dispenser: the drink in its tank drops as the glass fills
          putFlat(c, dispS(), 410, 330);
          const lvl = P.cl(0.86 - fill * 0.55, 0.06, 1), ty = 390 - 196 * lvl;
          P.lay(c, P.rect(326, ty, 168, 390 - ty, 305, 0.8), dr.c, 0, { edge: false, tex: 0.4 });
          if (dr.foam) P.lay(c, P.rect(326, ty - 8, 168, 12, 306, 1), dr.foam, 0.4, { tex: 0.3 });
          putFlat(c, tankFront(), 410, 290);
          c.save(); c.translate(PIV.x, PIV.y); c.rotate(tilt * 1.15); P.put(c, handleS(), 0, -4); c.restore();
          // the stream
          if (flow > 0.01) {
            const w = 8 + 14 * flow, by = Math.min(surfY(), GB - 4), r = P.rng(((g.t * 14) | 0) + 9), pts = [];
            for (let y = NZ.y; y < by; y += 24) pts.push([NZ.x - w / 2 + (r() - 0.5) * 3, y]);
            pts.push([NZ.x - w / 2 - 2, by]); pts.push([NZ.x + w / 2 + 2, by]);
            for (let y = by - 24; y > NZ.y; y -= 24) pts.push([NZ.x + w / 2 + (r() - 0.5) * 3, y]);
            pts.push([NZ.x + w / 2, NZ.y]);
            P.lay(c, pts, dr.c, 1.2, { tex: 0.4 });
          }
          putFlat(c, glassBack(), GX, (GT + GB) / 2);
          // the drink
          const sy = surfY();
          if (fill > 0.001) {
            c.save(); P.path(c, glassPts(9)); c.clip();
            const wob = Math.sin(g.t * 18) * 6 * flow;
            P.lay(c, [[GX - 200, sy + wob], [GX + 200, sy - wob], [GX + 200, GB + 20], [GX - 200, GB + 20]], dr.c, 0, { tex: 0.45, edge: false });
            c.fillStyle = 'rgba(248,244,234,.35)'; c.beginPath(); c.moveTo(GX - 200, sy + wob); c.lineTo(GX + 200, sy - wob); c.lineTo(GX + 200, sy - wob + 6); c.lineTo(GX - 200, sy + wob + 6); c.fill();
            if (dr.foam) P.lay(c, P.poly([[GX - 200, sy - 14 - wob], [GX + 200, sy - 14 + wob], [GX + 200, sy + 12], [GX - 200, sy + 12]], 307, 3, 18), dr.foam, 0.6, { tex: 0.3 });
            const bs = bubS();
            for (const b of bubbles) { const by = GB - (GB - sy) * b.y; if (by > sy + 16) P.put(c, bs, GX + b.x * 80, by, 0, b.s, b.s); }
            if (flow > 0.05) { c.fillStyle = 'rgba(248,244,234,.6)'; c.beginPath(); c.ellipse(NZ.x, sy + 2, 14 + 18 * flow, 5, 0, 0, 7); c.fill(); }
            c.restore();
          }
          putFlat(c, markS(), GX, (y0 + y1) / 2);
          putFlat(c, glassFront(), GX, (GT + GB) / 2);
          const my = (y0 + y1) / 2, pul = judged ? 0 : Math.sin(g.t * 10) * 6;
          putFlat(c, arrowS(), GX + wAt(my) / 2 + 46 + pul, my);
          // over the rim and onto the counter
          if (spill > 0) {
            const k = Math.min(1, spill * 3);
            // sheets of drink running down both sides of the glass
            for (const sd of [-1, 1]) {
              const bot = GT + (GB - GT + 4) * k, xs = (y) => GX + sd * (GW / 2 - (GW * 0.1) * (y - GT) / (GB - GT)), pts = [], r = P.rng(320 + sd);
              for (let y = GT - 6; y < bot; y += 22) pts.push([xs(y) + sd * (10 + r() * 6), y]);
              pts.push([xs(bot) + sd * 14, bot]); pts.push([xs(bot) + sd * 4, bot + 10]); pts.push([xs(bot) - sd * 8, bot]);
              for (let y = bot - 22; y > GT - 6; y -= 22) pts.push([xs(y) - sd * 8, y]);
              pts.push([xs(GT) - sd * 30, GT - 8]);
              P.lay(c, pts, dr.c, 1, { tex: 0.4 });
            }
            P.lay(c, P.ell(GX, TOP + 10, 140 + 120 * k, 12 + 8 * k, 312, 3), dr.c, 0.4, { tex: 0.4 });
          }
        },
        peek: () => ({ fill, band }),
        down() { if (judged || fill > 1) return; holding = true; if (!snd) snd = g.hold('pour'); },
        up() { holding = false; }
      };
    }
  };

  // ======================================================================
  // WIPE: the window over the radiator has steamed up. Clear it to see who is waving.
  // ======================================================================
  J.wipe = {
    id: 'wipe', verb: 'Wipe', hint: 'drag', dur: 4.5,
    make(g) {
      const v = g.view, X = 130, Y = 280, WW = 460, WH = 640;
      const GX = 12, GY = 16, grid = new Uint8Array(GX * GY);
      const need = [0.72, 0.8, 0.86][g.level - 1];
      const who = sharp(g, 700), pup = who ? g.puppet(who) : null, dir = who && (who.face || 1) < 0 ? -1 : 1;
      let last = null, rub = null, cleared = 0, moved = 0, sq = 0, hi = false, wave = 0, fogA = 1, suds = 0;
      const sp = { x: X + WW - 40, y: Y + WH + 4, rot: -0.1, held: false };
      // the fog: frosted paper with beads of water, cut once at screen resolution
      const fq = P.q, fog = document.createElement('canvas');
      fog.width = Math.ceil(WW * fq); fog.height = Math.ceil(WH * fq);
      const fc = fog.getContext('2d');
      {
        fc.scale(fq, fq);
        const r = P.rng((Math.random() * 1e6) | 0);
        fc.fillStyle = 'rgba(236,232,222,.9)'; fc.fillRect(0, 0, WW, WH);
        for (let i = 0; i < 46; i++) {
          const x = r() * WW, y = r() * WH, rr = 40 + r() * 110, gr = fc.createRadialGradient(x, y, 0, x, y, rr);
          gr.addColorStop(0, r() < 0.5 ? 'rgba(255,255,255,.28)' : 'rgba(190,200,200,.16)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
          fc.fillStyle = gr; fc.fillRect(x - rr, y - rr, rr * 2, rr * 2);
        }
        for (let i = 0; i < 220; i++) {
          const x = r() * WW, y = r() * WH, s = 1.5 + r() * r() * 6;
          fc.fillStyle = 'rgba(120,150,160,.28)'; fc.beginPath(); fc.ellipse(x, y, s, s * 1.15, 0, 0, 7); fc.fill();
          fc.fillStyle = 'rgba(255,255,255,.8)'; fc.beginPath(); fc.arc(x - s * 0.3, y - s * 0.35, s * 0.35, 0, 7); fc.fill();
        }
        // a few drops have run down already, leaving clear trails
        fc.globalCompositeOperation = 'destination-out'; fc.lineCap = 'round';
        for (let i = 0; i < 5; i++) {
          let x = 20 + r() * (WW - 40), y = r() * WH * 0.6; const end = y + 100 + r() * 220;
          fc.lineWidth = 2 + r() * 3; fc.globalAlpha = 0.55; fc.beginPath(); fc.moveTo(x, y);
          while (y < end) { y += 14; x += (r() - 0.5) * 3; fc.lineTo(x, y); }
          fc.stroke(); fc.globalAlpha = 1; fc.beginPath(); fc.arc(x, y, fc.lineWidth * 0.9, 0, 7); fc.fill();
        }
        fc.globalCompositeOperation = 'source-over'; fc.setTransform(1, 0, 0, 1, 0, 0);
      }
      function wipe(x0, y0, x1, y1) {
        fc.save(); fc.setTransform(fq, 0, 0, fq, 0, 0); fc.globalCompositeOperation = 'destination-out';
        fc.lineCap = 'round'; fc.lineJoin = 'round'; fc.lineWidth = 120; fc.strokeStyle = '#000'; fc.globalAlpha = 0.93;
        fc.beginPath(); fc.moveTo(x0 - X, y0 - Y); fc.lineTo(x1 - X, y1 - Y); fc.stroke();
        fc.restore();
        const len = Math.hypot(x1 - x0, y1 - y0), steps = Math.max(1, Math.ceil(len / 20));
        for (let s = 0; s <= steps; s++) {
          const px = x0 + (x1 - x0) * s / steps, py = y0 + (y1 - y0) * s / steps;
          for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
            const cx2 = X + (i + 0.5) * WW / GX, cy2 = Y + (j + 0.5) * WH / GY;
            if ((cx2 - px) * (cx2 - px) + (cy2 - py) * (cy2 - py) < 62 * 62) grid[j * GX + i] = 1;
          }
        }
        let k = 0; for (let i = 0; i < grid.length; i++) k += grid[i];
        cleared = k / grid.length;
      }
      const room = () => g.bake('j1:wipe:room', (c) => {
        // forest wallpaper with a small leaf print
        P.lay(c, P.rect(v.x - 30, v.y - 30, v.w + 60, v.h + 60, 400, 0), C.forest, 0, { tex: 0.65, edge: false });
        for (let y = Math.floor(v.y / 70) * 70; y < v.y + v.h; y += 70) for (let x = Math.floor(v.x / 70) * 70 + ((y / 70) % 2 ? 35 : 0); x < v.x + v.w + 35; x += 70) {
          c.save(); c.translate(x, y); c.rotate(0.7); P.lay(c, P.ell(0, 0, 5, 10, (x * 5 + y) | 0, 0.6), 'rgba(106,168,79,.55)', 0, { tex: 0, edge: false }); c.restore();
        }
        // skirting and the radiator that steamed it up
        P.lay(c, P.rect(v.x - 30, 1150, v.w + 60, v.y + v.h - 1120, 401, 1), C.cream, 1.6);
        P.lay(c, P.rect(X + 10, 1000, WW - 20, 8, 402, 0.6), C.grey, 1.4);
        for (let i = 0; i < 11; i++) P.lay(c, P.rect(X + 24 + i * 38, 1014, 30, 134, 410 + i, 1), C.card, 2);
        P.lay(c, P.rect(X + 14, 1132, WW - 28, 14, 425, 0.8), C.cream, 2.2);
        P.lay(c, P.ell(X + 30, 1160, 12, 10, 426, 0.6), C.mustard, 2.4);
        // outside: sky, sun, hills, a town
        P.lay(c, P.rect(X - 10, Y - 10, WW + 20, WH + 20, 430, 0), C.sky, 0, { tex: 0.5, edge: false });
        c.save(); c.beginPath(); c.rect(X, Y, WW, WH); c.clip();
        P.lay(c, P.ell(X + WW - 92, Y + 112, 54, 54, 431, 1.4), C.mustard, 1.2);
        P.lay(c, P.ell(X + 110, Y + 170, 60, 20, 432, 2), C.card, 1); P.lay(c, P.ell(X + 80, Y + 156, 34, 22, 433, 2), C.card, 1); P.lay(c, P.ell(X + 140, Y + 150, 40, 28, 434, 2), C.card, 1);
        for (let i = 0; i < 6; i++) {
          const bx = X + 10 + i * 80, bh = 90 + ((i * 53) % 4) * 26;
          P.lay(c, P.rect(bx, Y + WH * 0.52 - bh, 66, bh + 30, 440 + i, 1), i % 2 ? C.wall : C.cream, 0.8);
          P.lay(c, P.poly([[bx - 6, Y + WH * 0.52 - bh], [bx + 72, Y + WH * 0.52 - bh], [bx + 33, Y + WH * 0.52 - bh - 34]], 450 + i, 1), C.tomato2, 1);
        }
        P.lay(c, P.ell(X + 120, Y + WH + 20, 300, 170, 460, 3), C.leaf, 1.2);
        P.lay(c, P.ell(X + WW - 40, Y + WH + 60, 260, 190, 461, 3), C.forest, 1.4);
        c.restore();
        // curtains, gathered at the sides, and the rod
        const curt = (x0, s, sd) => {
          const pts = [[x0, Y - 70], [x0 + s * 120, Y - 70], [x0 + s * 96, Y + 200], [x0 + s * 62, Y + 330], [x0 + s * 88, Y + WH + 60], [x0, Y + WH + 60]];
          P.lay(c, P.poly(pts, sd, 2, 16), C.tomato, 3);
          for (let k = 1; k < 4; k++) P.lay(c, P.poly([[x0 + s * k * 26, Y - 66], [x0 + s * (k * 26 + 8), Y - 66], [x0 + s * (k * 16 + 4), Y + WH + 56], [x0 + s * k * 16, Y + WH + 56]], sd + k, 1, 20), 'rgba(200,69,45,.8)', 0, { tex: 0, edge: false });
          P.lay(c, P.rect(Math.min(x0 + s * 40, x0 + s * 104), Y + 300, 64, 22, sd + 9, 1), C.mustard, 3.4);
        };
        curt(X - 160, 1, 500);
        curt(X + WW + 160, -1, 510);
        P.lay(c, P.rect(v.x - 30, Y - 92, v.w + 60, 14, 520, 0.6), C.brown, 3.6);
        P.lay(c, P.ell(X - 120, Y - 85, 14, 14, 521, 0.6), C.mustard, 3.8); P.lay(c, P.ell(X + WW + 120, Y - 85, 14, 14, 522, 0.6), C.mustard, 3.8);
      });
      const front = () => S('wipe:front', WW + 140, WH + 120, (c) => {
        c.translate(-(X + WW / 2), -(Y + WH / 2 + 20));
        // reflections on the pane
        c.save(); c.beginPath(); c.rect(X, Y, WW, WH); c.clip();
        P.lay(c, P.poly([[X + 40, Y + WH], [X + 150, Y + WH], [X + WW, Y + 170], [X + WW, Y + 60]], 470, 1, 30), 'rgba(255,255,255,.1)', 0, { tex: 0, edge: false });
        P.lay(c, P.poly([[X + 190, Y + WH], [X + 220, Y + WH], [X + WW, Y + 330], [X + WW, Y + 290]], 471, 1, 30), 'rgba(255,255,255,.08)', 0, { tex: 0, edge: false });
        c.restore();
        // the frame: four sides and the glazing bars
        const fr = (x, y, w, h, s, d) => P.lay(c, P.rect(x, y, w, h, s, 1.2), C.card, d);
        fr(X - 34, Y - 34, WW + 68, 36, 480, 2.4); fr(X - 34, Y + WH - 2, WW + 68, 36, 481, 2.4);
        fr(X - 34, Y - 34, 36, WH + 68, 482, 2.4); fr(X + WW - 2, Y - 34, 36, WH + 68, 483, 2.4);
        fr(X + WW / 2 - 10, Y, 20, WH, 484, 1.6); fr(X, Y + WH / 2 - 10, WW, 20, 485, 1.8);
        // the sill
        P.lay(c, P.rect(X - 60, Y + WH + 26, WW + 120, 30, 486, 1.2), C.cream, 2.6);
        P.lay(c, P.rect(X - 50, Y + WH + 54, WW + 100, 14, 487, 0.8), C.wall, 2);
        // a spray bottle on the sill
        const bx = X - 4, by = Y + WH + 28;
        P.lay(c, P.poly([[bx - 26, by], [bx + 26, by], [bx + 22, by - 96], [bx - 22, by - 96]], 490, 0.8), C.teal, 2.6);
        P.lay(c, P.rect(bx - 22, by - 70, 44, 30, 491, 0.6), C.card, 2.7);
        P.lay(c, P.rect(bx - 10, by - 126, 22, 32, 492, 0.6), C.navy, 2.8);
        P.lay(c, P.poly([[bx + 10, by - 126], [bx + 40, by - 120], [bx + 40, by - 110], [bx + 10, by - 108]], 493, 0.5), C.navy, 2.9);
        P.lay(c, P.poly([[bx + 4, by - 104], [bx + 18, by - 104], [bx + 22, by - 76], [bx + 14, by - 76]], 494, 0.5), C.navy, 2.9);
      });
      const spongeS = () => S('wipe:sponge', 150, 110, (c) => {
        P.lay(c, P.rect(-62, -38, 124, 56, 530, 2.4), C.mustard, 2.6, { tex: 0.7 });
        P.lay(c, P.rect(-62, 14, 124, 26, 531, 1.6), C.leaf, 2.8, { tex: 0.7 });
        for (let i = 0; i < 9; i++) P.lay(c, P.ell(-48 + (i % 5) * 24 + (i > 4 ? 12 : 0), -24 + (i > 4 ? 18 : 0), 3.5, 3, 532 + i, 0.4), 'rgba(122,78,45,.35)', 0, { tex: 0, edge: false });
      });
      return {
        update(dt) {
          wave += dt;
          if (pup) pup.update(dt);
          if (rub) rub.set(Math.min(1, moved / 30));
          moved *= Math.pow(0.001, dt);
          sq -= dt; suds -= dt;
          if (g.done === 'win') fogA = Math.max(0, fogA - dt * 5);
          const tx = sp.held ? g.ptr.x : X + WW - 40, ty = sp.held ? g.ptr.y : Y + WH + 4;
          sp.x += (tx - sp.x) * Math.min(1, dt * (sp.held ? 30 : 10)); sp.y += (ty - sp.y) * Math.min(1, dt * (sp.held ? 30 : 10));
          if (!hi && cleared > 0.45 && pup) { hi = true; g.speak(pup, { n: 2, pitch: 1.1 }); pup.kick(5); }
          if (!g.done && cleared >= need) {
            g.win();
            if (pup) { g.speak(pup, { n: 3, pitch: 1.2 }); pup.kick(8); pup.hop(380); }
            g.burst(X + WW / 2, Y + WH / 2, { n: 14, kind: 'star', colors: [C.card, C.mustard], speed: 600, size: 18, grav: 400 });
          }
        },
        draw(c) {
          bake(g, c, room());
          if (pup) {
            c.save(); c.beginPath(); c.rect(X, Y, WW, WH); c.clip();
            // the face sits in the top left pane; the figure sways from the hips
            const hd = headOf(who), HW = 760, w = HW * who.img.width / who.img.height, flip = (who.face || 1) * dir < 0;
            const hx = X + WW * 0.27, hy = Y + WH * 0.27, px = hx - ((flip ? 1 - hd.x : hd.x) - 0.5) * w, feet = hy + HW * (1 - hd.y);
            const rot = g.done === 'win' ? Math.sin(g.t * 12) * 0.03 : Math.sin(wave * 7) * 0.07;
            c.translate(px, Y + WH + 60); c.rotate(rot);
            pup.draw(c, 0, feet - (Y + WH + 60), HW, dir);
            c.restore();
          }
          if (fogA > 0) { c.globalAlpha = fogA; flat(c, () => c.drawImage(fog, X, Y, WW, WH)); c.globalAlpha = 1; }
          putFlat(c, front(), X + WW / 2, Y + WH / 2 + 20);
          const k = sp.held ? Math.min(1, moved / 30) : 0;
          if (sp.held) shade(c, sp.x + 10, sp.y + 30, 56, 14, 0.18);
          P.put(c, spongeS(), sp.x, sp.y, sp.held ? Math.sin(g.t * 30) * 0.08 * (0.3 + k) : sp.rot, sp.held ? 1.05 + k * 0.06 : 0.9, sp.held ? 1.05 - k * 0.08 : 0.9);
        },
        peek: () => ({ cleared }),
        down(x, y) {
          last = { x, y }; sp.held = true; if (!rub) rub = g.hold('rub'); wipe(x, y, x + 1, y + 1);
        },
        move(x, y) {
          if (!last) return;
          const d = Math.hypot(last.x - x, last.y - y);
          moved += d;
          wipe(last.x, last.y, x, y);
          if (d > 25 && sq <= 0) { g.sfx('squeak'); sq = 0.18; }
          if (d > 18 && suds <= 0 && x > X && x < X + WW && y > Y && y < Y + WH) { suds = 0.12; g.burst(x, y + 20, { n: 2, kind: 'dot', colors: [C.card, C.cream], speed: 160, grav: 500, life: 0.45, size: 7 }); }
          last = { x, y };
        },
        up() { last = null; sp.held = false; if (rub) rub.set(0); }
      };
    }
  };

  // ======================================================================
  // FEED: a hungry colleague behind the desk. Drag the snack up to them.
  // ======================================================================
  J.feed = {
    id: 'feed', verb: 'Feed', hint: 'drag', dur: 4,
    make(g) {
      const v = g.view, snack = g.pick(['cookie', 'donut', 'drumstick', 'sandwich']);
      const home = { x: g.rand(220, 500), y: 1030 };
      const f = { x: home.x, y: home.y, held: false, eaten: false, vx: 0, vy: 0 };
      const m = { x: 360, y: 470, open: 0.5, chew: 0, ph: g.rand(0, 6) };
      const who = sharp(g, 880), pup = who ? g.puppet(who) : null;
      const HS = 1000, DT = 800, DB = 1110;
      const dir = who ? (home.x < 360 ? -1 : 1) : 1;
      let grabDx = 0, grabDy = 0, closedK = 0, said = false, asked = false;
      const mouthOpen = () => g.level < 3 || Math.sin(g.t * 3.4 + m.ph) > -0.45;
      const wallS = () => g.bake('j1:feed:wall', (c) => {
        // navy wallpaper with a thin mustard stripe, a picture rail
        P.lay(c, P.rect(v.x - 30, v.y - 30, v.w + 60, DT - v.y + 40, 600, 0), C.navy, 0, { tex: 0.65, edge: false });
        for (let x = Math.floor(v.x / 64) * 64 - 64; x < v.x + v.w + 64; x += 64) P.lay(c, P.rect(x, v.y - 30, 3, DT - v.y + 40, 601 + x, 0.4), 'rgba(227,173,46,.35)', 0, { tex: 0, edge: false });
        P.lay(c, P.rect(v.x - 30, 150, v.w + 60, 14, 602, 0.8), C.brown, 1.8);
        // the notice board, pinned notes
        c.save(); c.translate(585, 300); c.rotate(0.03);
        P.lay(c, P.rect(-96, -78, 192, 156, 610, 1.4), C.brown, 2);
        P.lay(c, P.rect(-84, -66, 168, 132, 611, 1.2), C.kraft, 0.4, { tex: 0.9 });
        c.restore();
        const note = (x, y, w, h, r, col, s) => { c.save(); c.translate(x, y); c.rotate(r); P.lay(c, P.rect(-w / 2, -h / 2, w, h, s, 1.4), col, 1.4); for (let i = 0; i < 3; i++) P.lay(c, P.rect(-w / 2 + 8, -h / 2 + 18 + i * 10, w - 16, 2, s + 1 + i, 0.2), 'rgba(42,38,34,.4)', 0, { tex: 0, edge: false }); P.lay(c, P.ell(0, -h / 2 + 7, 5, 5, s + 9, 0.3), C.tomato, 2, { tex: 0 }); c.restore(); };
        note(545, 280, 68, 58, -0.08, C.card, 620); note(626, 296, 54, 70, 0.07, C.slip, 630); note(570, 340, 60, 40, 0.04, C.mustard, 640);
        // a framed print on the left
        c.save(); c.translate(120, 300); c.rotate(-0.02);
        P.lay(c, P.rect(-70, -86, 140, 172, 650, 1.4), C.mustard, 2);
        P.lay(c, P.rect(-56, -72, 112, 144, 651, 1), C.cream, 0.4);
        P.lay(c, P.ell(10, -26, 22, 22, 652, 1), C.tomato, 0.8);
        P.lay(c, P.poly([[-56, 72], [-56, 20], [-14, -10], [20, 26], [56, 0], [56, 72]], 653, 1.2), C.forest, 0.8);
        c.restore();
      });
      const deskS = band('feed:desk', v, DT - 40, v.y + v.h + 10, (c) => {
        P.lay(c, P.rect(v.x - 30, DT - 16, v.w + 60, 30, 660, 1.4), C.coffee, 3.2);
        P.lay(c, P.rect(v.x - 30, DT + 8, v.w + 60, DB - DT, 661, 1.4), C.brown, 2.6, { tex: 0.7 });
        for (let i = 0; i < 6; i++) P.lay(c, P.rect(v.x - 30, DT + 40 + i * 46 + (i % 2) * 8, v.w + 60, 3, 662 + i, 1.2), 'rgba(90,54,32,.35)', 0, { tex: 0, edge: false });
        P.lay(c, P.rect(v.x - 30, DB, v.w + 60, v.y + v.h - DB + 30, 670, 1.4), C.coffee, 2.2, { tex: 0.7 });
        P.lay(c, P.rect(v.x - 30, DB, v.w + 60, 12, 671, 0.8), C.brown, 2.4);
        // papers, a pencil, the mug
        c.save(); c.translate(115, 905); c.rotate(-0.1);
        P.lay(c, P.rect(-78, -54, 156, 108, 680, 1.4), C.cream, 1.6); P.lay(c, P.rect(-72, -60, 150, 106, 681, 1.4), C.card, 1.8);
        for (let i = 0; i < 5; i++) P.lay(c, P.rect(-58, -40 + i * 16, 112 - (i % 3) * 18, 3, 682 + i, 0.2), 'rgba(42,38,34,.35)', 0, { tex: 0, edge: false });
        c.restore();
        c.save(); c.translate(150, 990); c.rotate(-0.35); P.lay(c, P.rect(-70, -6, 140, 12, 690, 0.6), C.mustard, 2); P.lay(c, P.poly([[70, -6], [90, 0], [70, 6]], 691, 0.3), C.kraft, 2); c.restore();
        c.save(); c.translate(600, 960); c.scale(1.45, 1.45); Jobs.mug(c, 0, 0, 700, C.teal); c.restore();
      });
      const plateS = () => S('feed:plate', 280, 70, (c) => { P.lay(c, P.ell(0, 0, 124, 28, 710, 1.6), C.card, 1.8); P.lay(c, P.ell(0, -2, 96, 18, 711, 1.2), C.cream, 0.3); });
      const snackS = () => S('feed:snack:' + snack, 260, 230, (c) => {
        c.scale(1.3, 1.3);
        if (snack === 'cookie') {
          P.lay(c, P.ell(0, 0, 64, 64, 720, 2.6), C.kraft, 2.4, { tex: 0.8 });
          P.lay(c, P.ell(-8, -8, 50, 50, 721, 2), 'rgba(227,173,46,.25)', 0, { tex: 0, edge: false });
          [[-24, -18], [20, -26], [6, 16], [-28, 22], [30, 18], [-4, -40]].forEach(([a, b], i) => P.lay(c, P.poly([[a - 8, b - 6], [a + 8, b - 7], [a + 6, b + 7], [a - 7, b + 6]], 722 + i, 1.5, 5), C.coffee, 2.6, { tex: 0 }));
        } else if (snack === 'donut') {
          P.lay(c, P.ell(0, 0, 66, 66, 730, 2), C.kraft, 2.2);
          P.lay(c, P.poly([[-58, -8], [-40, -46], [0, -60], [44, -44], [60, -6], [52, 20], [28, 12], [8, 30], [-16, 14], [-36, 26], [-54, 16]], 731, 1.6, 14), C.pink, 2.6);
          [[-30, -30, 0.5, C.card], [26, -36, -0.4, C.mustard], [38, 0, 1.2, C.teal], [-40, 2, 0.2, C.card], [6, -46, -1, C.teal], [-12, 18, 0.9, C.mustard]].forEach(([a, b, r, col], i) => { c.save(); c.translate(a, b); c.rotate(r); P.lay(c, P.rect(-8, -3, 16, 6, 732 + i, 0.4), col, 2.8, { tex: 0 }); c.restore(); });
          c.globalCompositeOperation = 'destination-out'; P.path(c, P.ell(0, -4, 20, 20, 740, 1)); c.fill(); c.globalCompositeOperation = 'source-over';
        } else if (snack === 'drumstick') {
          c.rotate(0.5);
          P.lay(c, P.rect(24, -9, 72, 18, 750, 0.6), C.card, 2);
          P.lay(c, P.ell(98, -11, 14, 14, 751, 0.8), C.card, 2.1); P.lay(c, P.ell(98, 11, 14, 14, 752, 0.8), C.card, 2.1);
          const meat = P.ell(-20, 0, 60, 52, 753, 2.4, Math.PI * 0.35, Math.PI * 1.65).concat([[34, -18], [48, -8], [48, 8], [34, 18]]);
          P.lay(c, meat, C.kraft2, 2.4, { tex: 0.7 });
          c.save(); P.path(c, meat); c.clip();
          P.lay(c, P.ell(-14, 34, 74, 34, 754, 2), 'rgba(122,78,45,.55)', 0, { tex: 0, edge: false });
          P.lay(c, P.ell(-36, -22, 24, 12, 755, 1.2), 'rgba(248,244,234,.35)', 0, { tex: 0, edge: false });
          c.restore();
        } else {
          P.lay(c, P.poly([[-76, 34], [76, 34], [0, -58]], 760, 1.4), C.cream, 2.2);
          P.lay(c, P.poly([[-70, 26], [70, 26], [62, 40], [-62, 40]], 761, 2, 10), C.leaf, 2.4);
          P.lay(c, P.poly([[-66, 18], [66, 18], [66, 28], [-66, 28]], 762, 1), C.tomato, 2.5);
          P.lay(c, P.poly([[-62, 12], [62, 12], [58, 20], [-58, 20]], 763, 1), C.mustard, 2.6);
          P.lay(c, P.poly([[-78, 52], [78, 52], [0, -42]], 764, 1.4), C.kraft, 2.8);
          P.lay(c, P.poly([[-62, 43], [62, 43], [0, -24]], 765, 1.2), C.card, 0.5, { edge: false });
        }
      });
      const signS = () => S('feed:closed', 260, 120, (c) => {
        P.lay(c, P.rect(-112, -46, 224, 92, 770, 1.6), C.card, 3.4);
        P.lay(c, P.rect(-102, -36, 204, 72, 771, 1), C.tomato, 0.6);
        P.text(c, 'CLOSED', 0, 17, 46, '"Ultra"', C.card);
        P.lay(c, P.ell(-60, -36, 5, 5, 772, 0.3), C.ink, 3.6, { tex: 0 }); P.lay(c, P.ell(60, -36, 5, 5, 773, 0.3), C.ink, 3.6, { tex: 0 });
      });
      return {
        update(dt) {
          m.ph += dt;
          if (pup) pup.update(dt);
          if (g.level >= 2 && !f.eaten) m.x = 360 + Math.sin(g.t * 2.1) * 150;
          if (g.level >= 2) m.y = 470 + Math.sin(g.t * 4.2) * 20;
          const near = Math.hypot(f.x - m.x, f.y - (m.y + 60)) < 320 && !f.eaten;
          const tgt = f.eaten ? 0 : !mouthOpen() ? 0.0 : near ? 1 : 0.45 + Math.sin(g.t * 5) * 0.05;
          m.open += (tgt - m.open) * Math.min(1, dt * 12);
          closedK += ((g.level >= 3 && !f.eaten && !mouthOpen() ? 1 : 0) - closedK) * Math.min(1, dt * 16);
          if (near && mouthOpen() && pup && !pup.talk) pup.say(0.25);
          if (f.eaten) m.chew += dt;
          if (!f.held && !f.eaten) {
            f.vx += (home.x - f.x) * 60 * dt; f.vy += (home.y - f.y) * 60 * dt;
            f.vx *= Math.pow(0.002, dt); f.vy *= Math.pow(0.002, dt);
            f.x += f.vx * dt; f.y += f.vy * dt;
          }
          if (f.held && !f.eaten && mouthOpen() && Math.abs(f.x - m.x) < 120 && Math.abs(f.y - (m.y + 70)) < 95) {
            f.eaten = true; f.held = false;
            g.sfx('chomp'); g.sfx('gulp', 0.45); g.shake(10);
            if (pup) { pup.kick(6); pup.say(0.7); pup.hop(260); }
            g.burst(m.x, m.y + 80, { n: 14, kind: 'scrap', colors: snack === 'donut' ? [C.pink, C.kraft] : snack === 'sandwich' ? [C.cream, C.leaf] : [C.kraft, C.brown], speed: 420, size: 9 });
            g.win();
          }
          if (g.done === 'lose' && !said) { said = true; if (pup) g.speak(pup, { n: 3, pitch: 0.8 }); }
        },
        draw(c) {
          bake(g, c, wallS());
          if (pup && who) {
            const hd = headOf(who), flip = (who.face || 1) * dir < 0, w = HS * who.img.width / who.img.height;
            const fx = flip ? 1 - hd.x : hd.x, tx = m.x, ty = m.y + 70;
            const X = tx - (fx - 0.5) * w, feet = ty + HS * (1 - hd.y);
            // lean toward the snack when it is near, sway while waiting, shake when it never came
            let rot = g.clamp((f.x - m.x) / 3000, -0.08, 0.08) * m.open + pup.nod * 2;
            if (g.done === 'lose') rot = Math.sin(g.t * 16) * 0.05;
            const sq = pup.talk ? Math.abs(Math.sin(pup.t * 16)) * 0.012 : 0, PY = DT + 60;
            // only what shows above the desk is drawn
            c.save(); c.beginPath(); c.rect(v.x - 20, v.y - 20, v.w + 40, DT + 10 - v.y); c.clip();
            c.translate(tx, PY); c.rotate(rot); c.scale(1 + sq, 1 - sq);
            P.stand(c, who, X - tx, feet - PY + pup.y - (f.eaten ? Math.abs(Math.sin(m.chew * 14)) * 6 * Math.max(0, 1 - m.chew) : 0), HS, dir);
            c.restore();
          }
          // closed for now: a sign comes down on strings in front of the face
          if (closedK > 0.01) {
            const sy = m.y + 70 - (1 - closedK) * 640, sw = Math.sin(g.t * 9) * 0.05 * closedK;
            c.save(); c.strokeStyle = 'rgba(248,244,234,.8)'; c.lineWidth = 2.5;
            c.beginPath(); c.moveTo(m.x - 60, v.y - 10); c.lineTo(m.x - 60 + sw * 60, sy - 36); c.moveTo(m.x + 60, v.y - 10); c.lineTo(m.x + 60 + sw * 60, sy - 36); c.stroke(); c.restore();
            P.put(c, signS(), m.x, sy, sw);
          }
          deskS(c);
          putFlat(c, plateS(), home.x, 1086);
          if (!f.eaten) {
            if (f.held) {
              shade(c, f.x + 16, f.y + 96, 62, 14, 0.2);
              // where it goes: a dashed ring on the face while the snack is in hand
              if (mouthOpen()) {
                c.save(); c.setLineDash([14, 10]); c.lineDashOffset = -g.t * 40; c.lineWidth = 5; c.strokeStyle = 'rgba(227,173,46,' + (0.75 + Math.sin(g.t * 10) * 0.2).toFixed(2) + ')';
                c.beginPath(); c.ellipse(m.x, m.y + 70, 100, 80, 0, 0, 7); c.stroke(); c.restore();
              }
            }
            const s = f.held ? 1.45 : 1.3;
            P.put(c, snackS(), f.x, f.y, f.held ? Math.sin(g.t * 6) * 0.05 : 0, s / 1.3, s / 1.3);
          }
        },
        peek: () => ({ m, f, open: mouthOpen() }),
        down(x, y) {
          if (f.eaten) return;
          if (Math.hypot(x - f.x, y - f.y) < 130) { f.held = true; grabDx = f.x - x; grabDy = f.y - y; g.sfx('tap'); if (pup && !asked) { asked = true; g.speak(pup, { n: 2, pitch: 1.15, ask: true }); } }
        },
        move(x, y) { if (f.held) { f.x = x + grabDx * 0.6; f.y = y + grabDy * 0.6; } },
        up() { if (f.held) { f.held = false; f.vx = 0; f.vy = 0; g.sfx('boing'); } }
      };
    }
  };
  return J;
})());
