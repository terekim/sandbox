'use strict';
/*
  Ink: hand drawn canvas helpers.
  Every shape gets a thick ink outline and wobbly vertices that "boil"
  (re-jitter) about eight times a second, like hand drawn animation.
  All coordinates are stage units (the stage is 720 x 1280).
*/
const Ink = (() => {
  const C = {
    ink: '#1e1a24', paper: '#fff4e0', cream: '#ffe7bf', red: '#ff5a3c', orange: '#ff9a2e',
    yellow: '#ffd23f', lime: '#b5e04a', green: '#3ccf8e', teal: '#22b5ad', sky: '#5cbcff',
    blue: '#3d6cff', grape: '#8b5cf6', pink: '#ff7eb3', brown: '#a5653a', tan: '#e9b77c',
    white: '#ffffff', grey: '#bdb7c7', dark: '#3a3442', skin: '#ffc89a'
  };
  const DISPLAY = '"Bagel", "Arial Rounded MT Bold", system-ui, sans-serif';
  const UI = '"Rubik", system-ui, sans-serif';

  let c = null, boil = 0, n = 0, frozen = false;
  let amp = 2.4;

  // cheap integer hash to [-0.5, 0.5)
  function h(a) {
    a |= 0;
    a = Math.imul(a ^ (a >>> 16), 0x45d9f3b);
    a = Math.imul(a ^ (a >>> 16), 0x45d9f3b);
    a ^= a >>> 16;
    return ((a >>> 0) % 100000) / 100000 - 0.5;
  }
  function jit(i) { return h(boil * 7919 + n * 1543 + i * 97 + 13) * 2 * amp; }

  function begin(ctx, time) {
    c = ctx;
    n = 0;
    if (!frozen) boil = Math.floor(time * 8) % 997;
  }
  function freeze(on) { frozen = on; if (on) boil = 3; }
  function setAmp(a) { amp = a; }

  // colour helpers
  function hex(col) {
    const v = parseInt(col.slice(1), 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  }
  function shade(col, amt) { // amt < 0 darker, > 0 lighter
    const [r, g, b] = hex(col);
    const f = (x) => Math.round(amt < 0 ? x * (1 + amt) : x + (255 - x) * amt);
    return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')';
  }
  function alpha(col, a) { const [r, g, b] = hex(col); return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')'; }

  // path builders
  function smoothClosed(pts) {
    const p = new Path2D(), m = pts.length >> 1;
    const lx = pts[(m - 1) * 2], ly = pts[(m - 1) * 2 + 1];
    p.moveTo((lx + pts[0]) / 2, (ly + pts[1]) / 2);
    for (let i = 0; i < m; i++) {
      const k = ((i + 1) % m) * 2;
      p.quadraticCurveTo(pts[i * 2], pts[i * 2 + 1], (pts[i * 2] + pts[k]) / 2, (pts[i * 2 + 1] + pts[k + 1]) / 2);
    }
    p.closePath();
    return p;
  }
  function sharpClosed(pts) {
    const p = new Path2D();
    p.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) p.lineTo(pts[i], pts[i + 1]);
    p.closePath();
    return p;
  }
  function smoothOpen(pts) {
    const p = new Path2D(), m = pts.length >> 1;
    p.moveTo(pts[0], pts[1]);
    if (m === 2) { p.lineTo(pts[2], pts[3]); return p; }
    for (let i = 1; i < m - 1; i++) {
      p.quadraticCurveTo(pts[i * 2], pts[i * 2 + 1], (pts[i * 2] + pts[i * 2 + 2]) / 2, (pts[i * 2 + 1] + pts[i * 2 + 3]) / 2);
    }
    p.lineTo(pts[(m - 1) * 2], pts[(m - 1) * 2 + 1]);
    return p;
  }

  function finish(p, fill, o) {
    const lw = o && o.lw != null ? o.lw : 6;
    const stroke = o && o.stroke !== undefined ? o.stroke : C.ink;
    const a = o && o.alpha != null ? o.alpha : 1;
    if (a !== 1) { c.save(); c.globalAlpha *= a; }
    if (o && o.shade) {
      c.save();
      c.translate(o.shade === true ? 0 : o.shade[0], o.shade === true ? 8 : o.shade[1]);
      c.fillStyle = 'rgba(30,26,36,.22)';
      c.fill(p);
      if (stroke && lw) { c.lineWidth = lw; c.strokeStyle = 'rgba(30,26,36,.22)'; c.lineJoin = 'round'; c.stroke(p); }
      c.restore();
    }
    if (fill) { c.fillStyle = fill; c.fill(p); }
    if (stroke && lw) {
      c.lineWidth = lw; c.strokeStyle = stroke; c.lineJoin = 'round'; c.lineCap = 'round';
      c.stroke(p);
    }
    if (a !== 1) c.restore();
    n++;
    return p;
  }

  function ellipsePts(x, y, rx, ry, rot, wob) {
    const k = Math.max(10, Math.min(40, Math.round((rx + ry) * 0.12) + 8));
    const pts = new Array(k * 2);
    const cr = Math.cos(rot || 0), sr = Math.sin(rot || 0);
    for (let i = 0; i < k; i++) {
      const a = (i / k) * Math.PI * 2;
      const j = wob ? jit(i) : 0;
      const ex = Math.cos(a) * (rx + j), ey = Math.sin(a) * (ry + j);
      pts[i * 2] = x + ex * cr - ey * sr;
      pts[i * 2 + 1] = y + ex * sr + ey * cr;
    }
    return pts;
  }

  function circle(x, y, r, fill, o) {
    return finish(smoothClosed(ellipsePts(x, y, r, r, 0, !(o && o.still))), fill, o);
  }
  function ellipse(x, y, rx, ry, fill, o) {
    return finish(smoothClosed(ellipsePts(x, y, rx, ry, o && o.rot, !(o && o.still))), fill, o);
  }

  // rounded or sharp rectangle; o.r corner radius, o.rot rotation about centre
  function rectPts(x, y, w, h, r, wob) {
    r = Math.max(0, Math.min(r || 0, w / 2, h / 2));
    const pts = [];
    const seg = 46;
    const corner = (cx, cy, a0) => {
      if (r < 1) { pts.push(cx, cy); return; }
      for (let i = 0; i <= 4; i++) {
        const a = a0 + (i / 4) * Math.PI / 2;
        pts.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
    };
    const edge = (x1, y1, x2, y2) => {
      const len = Math.hypot(x2 - x1, y2 - y1), k = Math.floor(len / seg);
      for (let i = 1; i < k; i++) pts.push(x1 + (x2 - x1) * i / k, y1 + (y2 - y1) * i / k);
    };
    if (r < 1) {
      pts.push(x, y); edge(x, y, x + w, y);
      pts.push(x + w, y); edge(x + w, y, x + w, y + h);
      pts.push(x + w, y + h); edge(x + w, y + h, x, y + h);
      pts.push(x, y + h); edge(x, y + h, x, y);
    } else {
      corner(x + w - r, y + r, -Math.PI / 2); edge(x + w, y + r, x + w, y + h - r);
      corner(x + w - r, y + h - r, 0); edge(x + w - r, y + h, x + r, y + h);
      corner(x + r, y + h - r, Math.PI / 2); edge(x, y + h - r, x, y + r);
      corner(x + r, y + r, Math.PI); edge(x + r, y, x + w - r, y);
    }
    if (wob) for (let i = 0; i < pts.length; i++) pts[i] += jit(i) * 0.7;
    return pts;
  }
  function rotPts(pts, cx, cy, rot) {
    if (!rot) return pts;
    const cr = Math.cos(rot), sr = Math.sin(rot);
    for (let i = 0; i < pts.length; i += 2) {
      const dx = pts[i] - cx, dy = pts[i + 1] - cy;
      pts[i] = cx + dx * cr - dy * sr; pts[i + 1] = cy + dx * sr + dy * cr;
    }
    return pts;
  }
  function rect(x, y, w, h, fill, o) {
    const r = o && o.r || 0;
    const pts = rotPts(rectPts(x, y, w, h, r, !(o && o.still)), x + w / 2, y + h / 2, o && o.rot);
    return finish(sharpClosed(pts), fill, o);
  }
  // rect by centre
  function box(cx, cy, w, h, fill, o) { return rect(cx - w / 2, cy - h / 2, w, h, fill, o); }

  // polygon from flat [x,y,...]; o.smooth for curvy blobs
  function poly(pts, fill, o) {
    const smooth = o && o.smooth;
    let out;
    if (smooth) {
      out = pts.slice();
    } else {
      out = [];
      const m = pts.length >> 1;
      for (let i = 0; i < m; i++) {
        const x1 = pts[i * 2], y1 = pts[i * 2 + 1], k = ((i + 1) % m) * 2;
        out.push(x1, y1);
        const len = Math.hypot(pts[k] - x1, pts[k + 1] - y1), s = Math.floor(len / 50);
        for (let q = 1; q < s; q++) out.push(x1 + (pts[k] - x1) * q / s, y1 + (pts[k + 1] - y1) * q / s);
      }
    }
    if (!(o && o.still)) for (let i = 0; i < out.length; i++) out[i] += jit(i) * 0.7;
    return finish(smooth ? smoothClosed(out) : sharpClosed(out), fill, o);
  }

  // stroked line, slightly wobbly
  function line(x1, y1, x2, y2, o) {
    const len = Math.hypot(x2 - x1, y2 - y1), k = Math.max(1, Math.floor(len / 36));
    const nx = -(y2 - y1) / (len || 1), ny = (x2 - x1) / (len || 1);
    const pts = [];
    for (let i = 0; i <= k; i++) {
      const t = i / k, j = (i === 0 || i === k) ? jit(i) * 0.3 : jit(i) * 0.6;
      pts.push(x1 + (x2 - x1) * t + nx * j, y1 + (y2 - y1) * t + ny * j);
    }
    return strokePath(smoothOpen(pts), o);
  }
  // open polyline through points (smoothed)
  function path(pts, o) {
    const out = pts.slice();
    if (!(o && o.still)) for (let i = 0; i < out.length; i++) out[i] += jit(i) * 0.5;
    return strokePath(smoothOpen(out), o);
  }
  function strokePath(p, o) {
    c.lineWidth = o && o.lw != null ? o.lw : 6;
    c.strokeStyle = o && o.color || C.ink;
    c.lineCap = o && o.cap || 'round'; c.lineJoin = 'round';
    if (o && o.alpha != null) { c.save(); c.globalAlpha *= o.alpha; c.stroke(p); c.restore(); }
    else c.stroke(p);
    n++;
    return p;
  }
  function arc(x, y, r, a0, a1, o) {
    const k = Math.max(4, Math.ceil(Math.abs(a1 - a0) * r / 22));
    const pts = [];
    for (let i = 0; i <= k; i++) { const a = a0 + (a1 - a0) * i / k; pts.push(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    return path(pts, o);
  }

  function star(x, y, r, fill, o) {
    const pts = [], pnt = o && o.points || 5, inner = o && o.inner || 0.48, rot = (o && o.rot || 0) - Math.PI / 2;
    for (let i = 0; i < pnt * 2; i++) {
      const a = rot + i * Math.PI / pnt, rr = i % 2 ? r * inner : r;
      pts.push(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    return poly(pts, fill, o);
  }

  // text with a thick ink outline; size in stage units
  function text(s, x, y, size, fill, o) {
    o = o || {};
    c.save();
    c.font = (o.weight || '') + ' ' + size + 'px ' + (o.font === 'ui' ? UI : DISPLAY);
    c.textAlign = o.align || 'center';
    c.textBaseline = o.base || 'middle';
    let rot = o.rot || 0;
    if (o.boil !== false && !frozen) { rot += h(boil * 31 + n * 7) * 0.025; }
    c.translate(x, y); if (rot) c.rotate(rot);
    if (o.scale) c.scale(o.scale, o.scale);
    if (o.alpha != null) c.globalAlpha *= o.alpha;
    const lw = o.lw != null ? o.lw : Math.max(4, size * 0.16);
    if (o.shade !== false && lw) {
      c.fillStyle = 'rgba(30,26,36,.25)';
      c.lineWidth = lw; c.strokeStyle = 'rgba(30,26,36,.25)'; c.lineJoin = 'round';
      const sd = o.shadeY != null ? o.shadeY : size * 0.07;
      c.strokeText(s, 0, sd); c.fillText(s, 0, sd);
    }
    if (lw) { c.lineWidth = lw; c.strokeStyle = o.stroke || C.ink; c.lineJoin = 'round'; c.strokeText(s, 0, 0); }
    c.fillStyle = fill || C.white;
    c.fillText(s, 0, 0);
    c.restore();
    n++;
  }
  function measure(s, size, font) {
    c.save(); c.font = size + 'px ' + (font === 'ui' ? UI : DISPLAY);
    const w = c.measureText(s).width; c.restore(); return w;
  }

  // googly eye looking toward (tx, ty) (a point) or with a dx,dy direction when o.dir
  function eye(x, y, r, tx, ty, o) {
    circle(x, y, r, C.white, { lw: o && o.lw || Math.max(3, r * 0.22) });
    let dx = tx - x, dy = ty - y;
    if (o && o.dir) { dx = tx; dy = ty; }
    const d = Math.hypot(dx, dy) || 1, m = Math.min(1, d / (r * 2)) * r * 0.42;
    const pr = r * (o && o.pupil || 0.5);
    circle(x + dx / d * m, y + dy / d * m, pr, C.ink, { lw: 0, still: true });
    if (!(o && o.noShine)) circle(x + dx / d * m - pr * 0.3, y + dy / d * m - pr * 0.35, pr * 0.28, C.white, { lw: 0, still: true });
  }
  // closed happy eye (an arc), for squinting / blissful faces
  function happyEye(x, y, r, o) { arc(x, y + r * 0.3, r * 0.7, Math.PI * 1.15, Math.PI * 1.85, { lw: o && o.lw || Math.max(4, r * 0.3) }); }
  function deadEye(x, y, r) {
    const k = r * 0.55, lw = Math.max(4, r * 0.28);
    line(x - k, y - k, x + k, y + k, { lw }); line(x - k, y + k, x + k, y - k, { lw });
  }

  // simple ground shadow
  function shadow(x, y, rx, a) {
    c.save(); c.fillStyle = 'rgba(30,26,36,' + (a == null ? 0.18 : a) + ')';
    c.beginPath(); c.ellipse(x, y, rx, rx * 0.22, 0, 0, Math.PI * 2); c.fill(); c.restore();
  }

  // gloss highlight streak inside a round thing
  function gloss(x, y, r, a) {
    c.save(); c.globalAlpha *= (a == null ? 0.55 : a);
    c.strokeStyle = '#fff'; c.lineWidth = Math.max(3, r * 0.14); c.lineCap = 'round';
    c.beginPath(); c.arc(x, y, r * 0.68, Math.PI * 1.08, Math.PI * 1.42); c.stroke();
    c.restore();
  }

  function ctx() { return c; }

  return {
    C, DISPLAY, UI, begin, freeze, setAmp, shade, alpha, circle, ellipse, rect, box, poly, line, path, arc,
    star, text, measure, eye, happyEye, deadEye, shadow, gloss, ctx, hash: h
  };
})();
