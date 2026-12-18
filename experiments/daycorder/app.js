import { text } from './osd.js';
import * as sfx from './sfx.js';
import * as db from './store.js';

const W = 640, H = 480, M = 30; // LCD size and OSD margin
const TAPE_SECONDS = 60 * 60;
const POS = { off: -56, camera: 0, vcr: 56 };
const NEXT = { off: 'camera', camera: 'vcr', vcr: 'off' };
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const MONTHS_LC = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const $ = s => document.querySelector(s);
const cam = $('.cam'), rig = $('.rig');
const lcd = $('#lcd'), ctx = lcd.getContext('2d');
const liveV = $('#live'), tapeV = $('#tape');
const ring = $('#ring'), startBtn = $('#start');
const cassette = $('.cassette'), door = $('#door');

// Offscreen buffers: a soft low resolution frame, the recorded frame, film grain.
const buf = document.createElement('canvas'); buf.width = 400; buf.height = 300;
const bctx = buf.getContext('2d');
const rec = document.createElement('canvas'); rec.width = W; rec.height = H;
const rctx = rec.getContext('2d');
const grain = makeGrain(), vignette = makeVignette();

const prefs = Object.assign({ stamp: true, beep: true }, JSON.parse(localStorage.getItem('daycorder.prefs') || '{}'));
const savePrefs = () => localStorage.setItem('daycorder.prefs', JSON.stringify(prefs));

const st = {
  mode: 'off',
  stream: null, camErr: null, camStarting: false,
  recording: false, recStart: 0, recAt: null, recorder: null, chunks: [], mime: '',
  zoom: 1, zoomDir: 0, zoomT: -1e9,
  all: [], tape: monthKey(Date.now()), scenes: [], idx: 0, url: null,
  playing: false, scan: 0, scanTimer: null, glitchT: -1e9,
  menu: null, msg: null, bootT: -1e9, doorOpen: false,
};

/* ---------------- layout ---------------- */

function fit() {
  const r = cam.getBoundingClientRect();
  const cs = getComputedStyle(cam);
  const pt = parseFloat(cs.paddingTop) || 0, pb = parseFloat(cs.paddingBottom) || 0;
  const w = r.width, h = r.height - pt - pb;
  const s = Math.min(w / 390, h / 700);
  rig.style.height = (h / s) + 'px';
  rig.style.transform = `translateX(-50%) scale(${s})`;
  rig.style.setProperty('--st', (pt / s) + 'px');
}
addEventListener('resize', fit);
fit();

/* ---------------- helpers ---------------- */

function monthKey(t) { const d = new Date(t); return d.getFullYear() * 100 + d.getMonth(); }
function monthLabel(k) { return `${MONTHS_LC[k % 100]} ${Math.floor(k / 100)}`; }
function monthCaps(k) { return `${MONTHS[k % 100]} ${Math.floor(k / 100)}`; }
function hms(sec) {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = sec % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
function dateLine(d) { return `${MONTHS[d.getMonth()]} ${String(d.getDate()).padStart(2, ' ')} ${d.getFullYear()}`.replace('  ', ' '); }
function timeLine(d, secs = true) {
  let h = d.getHours(); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;
  return `${h}:${String(d.getMinutes()).padStart(2, '0')}${secs ? ':' + String(d.getSeconds()).padStart(2, '0') : ''} ${ap}`;
}
const tapeScenes = k => st.all.filter(s => monthKey(s.at) === k);
const sum = (a, n = a.length) => a.slice(0, n).reduce((t, s) => t + s.dur, 0);
function say(t, ms = 1600) { st.msg = { t, until: performance.now() + ms }; }

function makeGrain() {
  const c = document.createElement('canvas'); c.width = c.height = 160;
  const x = c.getContext('2d'), d = x.createImageData(160, 160);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = Math.random() * 255;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255;
  }
  x.putImageData(d, 0, 0);
  return c;
}
function makeVignette() {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.38)');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  return c;
}

/* ---------------- power dial ---------------- */

function setRing(deg) { ring.style.setProperty('--rot', deg + 'deg'); }

function setMode(m) {
  if (m === st.mode) { setRing(POS[m]); return; }
  if (st.recording) stopRec();
  closeMenu();
  const prev = st.mode;
  st.mode = m;
  cam.dataset.mode = m;
  ring.setAttribute('aria-valuetext', m);
  setRing(POS[m]);
  sfx.detent(); sfx.haptic(10);

  if (prev === 'camera') stopCamera();
  if (prev === 'vcr') { stopScan(); tapeV.pause(); st.playing = false; }
  if (m !== 'off') {
    st.bootT = performance.now();
    sfx.power();
    if (prefs.beep) setTimeout(() => sfx.beep(1), 180);
  }
  if (m === 'camera') { loadTape(monthKey(Date.now())); startCamera(); }
  if (m === 'vcr') enterVcr();
  motorSync();
}

let drag = null;
function angleAt(e) {
  const r = ring.getBoundingClientRect();
  return Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2))) * 180 / Math.PI;
}
ring.addEventListener('pointerdown', e => {
  e.preventDefault(); wake();
  try { ring.setPointerCapture(e.pointerId); } catch (err) {}
  drag = { a0: angleAt(e), base: POS[st.mode], moved: false };
  ring.classList.add('dragging');
});
ring.addEventListener('pointermove', e => {
  if (!drag) return;
  let d = angleAt(e) - drag.a0;
  if (d > 180) d -= 360; if (d < -180) d += 360;
  if (Math.abs(d) > 5) drag.moved = true;
  if (!drag.moved) return;
  const deg = Math.max(-64, Math.min(64, drag.base + d));
  setRing(deg);
  // snap through detents as the ring passes them
  const near = Object.entries(POS).reduce((a, b) => Math.abs(b[1] - deg) < Math.abs(a[1] - deg) ? b : a)[0];
  if (near !== st.mode && Math.abs(POS[near] - deg) < 14) { setMode(near); setRing(deg); }
});
const endDrag = () => {
  if (!drag) return;
  ring.classList.remove('dragging');
  if (!drag.moved) setMode(NEXT[st.mode]);
  else setRing(POS[st.mode]);
  drag = null;
};
ring.addEventListener('pointerup', endDrag);
ring.addEventListener('pointercancel', endDrag);
document.querySelectorAll('.dlabel').forEach(b => b.addEventListener('pointerdown', e => {
  e.preventDefault(); wake(); setMode(b.dataset.to);
}));

/* ---------------- camera ---------------- */

async function startCamera() {
  if (st.stream || st.camStarting) return;
  st.camStarting = true; st.camErr = null;
  try {
    const video = { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } };
    let s;
    try { s = await navigator.mediaDevices.getUserMedia({ video, audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch (e) {
      if (e.name === 'NotAllowedError' || e.name === 'SecurityError') throw e;
      s = await navigator.mediaDevices.getUserMedia({ video });
    }
    if (st.mode !== 'camera') { s.getTracks().forEach(t => t.stop()); return; }
    st.stream = s;
    liveV.srcObject = s;
    await liveV.play().catch(() => {});
  } catch (e) {
    st.camErr = (e && e.name) || 'Error';
  } finally {
    st.camStarting = false;
  }
}
function stopCamera() {
  if (st.stream) st.stream.getTracks().forEach(t => t.stop());
  st.stream = null; liveV.srcObject = null;
}

function frameIntoBuffer(now) {
  const vw = liveV.videoWidth, vh = liveV.videoHeight;
  if (!vw || !vh) return false;
  let cw = vw, ch = vw * 3 / 4;
  if (ch > vh) { ch = vh; cw = vh * 4 / 3; }
  cw /= st.zoom; ch /= st.zoom;
  bctx.globalCompositeOperation = 'source-over';
  bctx.globalAlpha = 1;
  bctx.drawImage(liveV, (vw - cw) / 2, (vh - ch) / 2, cw, ch, 0, 0, buf.width, buf.height);
  // a warm, slightly lifted late 90s CCD look
  bctx.globalCompositeOperation = 'soft-light';
  bctx.fillStyle = 'rgba(255,186,120,0.32)';
  bctx.fillRect(0, 0, buf.width, buf.height);
  bctx.globalCompositeOperation = 'screen';
  bctx.fillStyle = 'rgba(28,22,40,0.5)';
  bctx.fillRect(0, 0, buf.width, buf.height);
  bctx.globalCompositeOperation = 'overlay';
  bctx.globalAlpha = 0.16;
  bctx.drawImage(grain, -Math.random() * 120, -Math.random() * 120, 400, 400);
  bctx.globalAlpha = 1;
  bctx.globalCompositeOperation = 'source-over';
  return true;
}

function drawStamp(c, d) {
  text(c, timeLine(d), W - M, H - M - 54, 3, '#fff', 'right');
  text(c, dateLine(d), W - M, H - M - 24, 3, '#fff', 'right');
}

function tapePos() {
  if (st.mode === 'camera') return sum(st.scenes) + (st.recording ? (performance.now() - st.recStart) / 1000 : 0);
  if (st.mode === 'vcr') {
    if (st.idx >= st.scenes.length) return sum(st.scenes);
    return sum(st.scenes, st.idx) + Math.min(tapeV.currentTime || 0, st.scenes[st.idx].dur);
  }
  return sum(st.scenes);
}

function drawCamera(now) {
  const have = frameIntoBuffer(now);
  if (have) {
    ctx.save(); ctx.translate(W, 0); ctx.scale(-1, 1);
    ctx.drawImage(buf, 0, 0, W, H);
    ctx.restore();
    ctx.drawImage(vignette, 0, 0);
  } else {
    ctx.fillStyle = '#050607'; ctx.fillRect(0, 0, W, H);
  }
  if (st.recording) {
    if (have) rctx.drawImage(buf, 0, 0, W, H); else { rctx.fillStyle = '#000'; rctx.fillRect(0, 0, W, H); }
    rctx.drawImage(vignette, 0, 0);
    if (prefs.stamp) drawStamp(rctx, new Date());
  }

  // OSD
  const blink = (now % 1000) < 620;
  if (st.recording) {
    if (blink) text(ctx, '●', M, M, 3, '#ff3b2f');
    text(ctx, 'REC', M + 30, M, 3);
  } else text(ctx, 'STBY', M, M, 3);
  const pos = tapePos();
  text(ctx, hms(pos), W - M, M, 3, '#fff', 'right');
  text(ctx, '▭', M, M + 34, 3);
  text(ctx, `${Math.max(0, Math.ceil((TAPE_SECONDS - pos) / 60))}MIN`, M + 48, M + 34, 3);

  if (now - st.zoomT < 1400) drawZoomBar();
  if (prefs.stamp) drawStamp(ctx, new Date());

  if (st.camErr) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, H / 2 - 50, W, 100);
    text(ctx, 'NO CAMERA', W / 2, H / 2 - 30, 4, '#ffd54a', 'center');
    text(ctx, st.camErr === 'NotAllowedError' ? 'ALLOW IT IN SETTINGS' : 'CHECK YOUR CAMERA', W / 2, H / 2 + 8, 3, '#fff', 'center');
  } else if (!have) {
    if (blink) text(ctx, 'WAIT', W / 2, H / 2 - 10, 4, '#fff', 'center');
  } else if (now - st.bootT < 1300) {
    text(ctx, 'CAMERA', W / 2, H / 2 - 14, 4, '#fff', 'center');
  }
}

function drawZoomBar() {
  const x = W / 2 - 110, y = M + 4, w = 220;
  text(ctx, 'W', x - 26, y, 3);
  text(ctx, 'T', x + w + 10, y, 3);
  ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.fillRect(x - 2, y + 4, w + 4, 15);
  ctx.fillStyle = '#fff'; ctx.fillRect(x, y + 6, w, 11);
  ctx.fillStyle = '#1b1b1b'; ctx.fillRect(x + 2, y + 8, w - 4, 7);
  ctx.fillStyle = '#fff';
  ctx.fillRect(x + 2, y + 8, (w - 4) * (st.zoom - 1) / 3, 7);
  if (st.zoom > 1.01) text(ctx, `${st.zoom.toFixed(1).replace('.', '.')}X`.replace('X', 'X'), W / 2, y + 26, 3, '#fff', 'center');
}

/* ---------------- recording ---------------- */

function pickMime() {
  if (!window.MediaRecorder) return null;
  const list = ['video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  return list.find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
}

function startRec() {
  if (st.recording) return;
  if (!st.stream) { say('WAIT'); return; }
  const mime = pickMime();
  if (mime === null || !rec.captureStream) { say('CANNOT RECORD'); return; }
  rctx.fillStyle = '#000'; rctx.fillRect(0, 0, W, H);
  const out = rec.captureStream(30);
  st.stream.getAudioTracks().forEach(t => out.addTrack(t));
  let mr;
  try { mr = new MediaRecorder(out, mime ? { mimeType: mime, videoBitsPerSecond: 2_500_000 } : undefined); }
  catch (e) { try { mr = new MediaRecorder(out); } catch (e2) { say('CANNOT RECORD'); return; } }
  st.chunks = [];
  st.mime = mr.mimeType || mime || 'video/webm';
  mr.ondataavailable = e => { if (e.data && e.data.size) st.chunks.push(e.data); };
  const at = new Date(), t0 = performance.now();
  mr.onstop = () => saveScene(at, (performance.now() - t0) / 1000);
  mr.start(1000);
  st.recorder = mr;
  st.recording = true;
  st.recStart = t0; st.recAt = at;
  cam.classList.add('recording');
  sfx.chunk();
  if (prefs.beep) setTimeout(() => sfx.beep(1), 60);
  motorSync();
}

function stopRec() {
  if (!st.recording) return;
  st.recording = false;
  cam.classList.remove('recording');
  try { st.recorder.stop(); } catch (e) {}
  st.recorder = null;
  sfx.chunk();
  if (prefs.beep) setTimeout(() => sfx.beep(2), 60);
  motorSync();
}

async function saveScene(at, dur) {
  const blob = new Blob(st.chunks, { type: st.mime });
  st.chunks = [];
  if (dur < 0.6 || !blob.size) { say('TOO SHORT'); return; }
  const scene = { id: at.getTime(), at: at.getTime(), dur, type: st.mime, blob };
  st.all.push(scene);
  st.all.sort((a, b) => a.at - b.at);
  if (monthKey(scene.at) === st.tape) st.scenes = tapeScenes(st.tape);
  try { await db.put(scene); } catch (e) { say('SAVE FAILED'); }
}

/* ---------------- tapes and playback ---------------- */

function loadTape(k) {
  st.tape = k;
  st.scenes = tapeScenes(k);
  $('#labelInk').textContent = monthLabel(k);
}

function enterVcr() {
  loadTape(st.tape);
  load(Math.max(0, st.scenes.length - 1), false);
}

function load(i, play) {
  st.idx = i;
  if (st.url) { URL.revokeObjectURL(st.url); st.url = null; }
  const sc = st.scenes[i];
  if (!sc) {
    tapeV.removeAttribute('src'); tapeV.load();
    st.playing = false; motorSync();
    return;
  }
  st.url = URL.createObjectURL(sc.blob);
  tapeV.src = st.url + '#t=0.001';
  tapeV.playbackRate = 1;
  if (play) playTape(); else { st.playing = false; motorSync(); }
}

function playTape() {
  if (!st.scenes[st.idx]) return;
  tapeV.muted = false;
  tapeV.playbackRate = 1;
  const p = tapeV.play();
  if (p && p.catch) p.catch(() => {});
  st.playing = true;
  motorSync();
}

tapeV.addEventListener('ended', () => {
  if (st.mode !== 'vcr' || st.scan) return;
  st.glitchT = performance.now(); sfx.glitch();
  if (st.idx < st.scenes.length - 1) load(st.idx + 1, true);
  else load(st.scenes.length, false); // run off the end into blank tape
});

function drawVcr(now) {
  ctx.clearRect(0, 0, W, H);
  const sc = st.scenes[st.idx];
  if (!sc) {
    ctx.fillStyle = '#1631c4'; ctx.fillRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(255,255,255,0.06)'); g.addColorStop(1, 'rgba(0,0,0,0.12)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (!st.scenes.length) text(ctx, 'BLANK TAPE', W / 2, H / 2 - 10, 4, '#fff', 'center');
  }
  // status
  let icon = '■', word = 'STOP';
  if (st.scan > 0) { icon = '»'; word = 'FF'; }
  else if (st.scan < 0) { icon = '«'; word = 'REW'; }
  else if (st.playing) { icon = '▶'; word = 'PLAY'; }
  else if (sc && tapeV.currentTime > 0.05) { icon = '‖'; word = 'PAUSE'; }
  text(ctx, icon, M, M, 3, '#fff');
  text(ctx, word, M + 32, M, 3);
  text(ctx, hms(tapePos()), W - M, M, 3, '#fff', 'right');
  if (sc) text(ctx, `SCENE ${st.idx + 1}/${st.scenes.length}`, M, H - M - 21, 3);
  if (now - st.bootT < 1300) text(ctx, 'VCR', W / 2, H / 2 - 14, 4, '#fff', 'center');

  // scanning and scene changes tear the picture a little
  const g = now - st.glitchT;
  if (st.scan || g < 220) noiseBars(st.scan ? 3 : 2);
}

function noiseBars(n) {
  for (let i = 0; i < n; i++) {
    const y = Math.random() * H, h = 6 + Math.random() * 22;
    ctx.globalAlpha = 0.55;
    ctx.globalCompositeOperation = 'screen';
    ctx.drawImage(grain, Math.random() * 40, Math.random() * 100, 120, 8, 0, y, W, h);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, y + h, W, 2);
  }
}

function startScan(dir) {
  const sc = st.scenes[st.idx];
  if (!sc) return;
  st.scan = dir;
  st.wasPlaying = st.playing;
  tapeV.muted = true;
  if (dir > 0) {
    tapeV.playbackRate = 6;
    tapeV.play().catch(() => {});
  } else {
    tapeV.pause();
    st.scanTimer = setInterval(() => {
      const t = tapeV.currentTime - 0.35;
      if (t <= 0) {
        if (st.idx > 0) {
          const prev = st.idx - 1;
          load(prev, false); tapeV.muted = true;
          tapeV.addEventListener('loadedmetadata', () => { tapeV.currentTime = Math.max(0, st.scenes[prev].dur - 0.3); }, { once: true });
        } else tapeV.currentTime = 0;
      } else tapeV.currentTime = t;
    }, 60);
  }
  sfx.motor(true, 1.6);
  cassette.classList.add('spin');
  cassette.classList.toggle('back', dir < 0);
}
function stopScan() {
  if (!st.scan) return;
  clearInterval(st.scanTimer); st.scanTimer = null;
  st.scan = 0;
  tapeV.playbackRate = 1;
  tapeV.muted = false;
  if (st.wasPlaying) playTape(); else { tapeV.pause(); st.playing = false; }
  motorSync();
}

/* ---------------- menu ---------------- */

function openMenu() {
  if (st.mode === 'off') return;
  if (st.mode === 'camera') {
    st.menu = { title: 'MENU', sel: 0, items: [
      { label: () => `DATE STAMP  ${prefs.stamp ? 'ON' : 'OFF'}`, act: () => { prefs.stamp = !prefs.stamp; savePrefs(); } },
      { label: () => `BEEP  ${prefs.beep ? 'ON' : 'OFF'}`, act: () => { prefs.beep = !prefs.beep; savePrefs(); } },
      { label: () => 'TAPES', act: () => tapeMenu() },
      { label: () => 'EXIT', act: closeMenu },
    ] };
  } else {
    const sc = st.scenes[st.idx];
    st.menu = { title: 'MENU', sel: 0, items: [
      ...(sc ? [
        { label: () => 'SAVE TO PHONE', act: () => shareScene(sc) },
        { label: () => 'ERASE SCENE', act: () => eraseMenu(sc) },
      ] : []),
      { label: () => 'TAPES', act: () => tapeMenu() },
      { label: () => 'EXIT', act: closeMenu },
    ] };
  }
}
function closeMenu() { st.menu = null; }
function eraseMenu(sc) {
  st.menu = { title: 'ERASE THIS SCENE?', sel: 1, items: [
    { label: () => 'YES', act: async () => {
      closeMenu();
      st.all = st.all.filter(s => s.id !== sc.id);
      try { await db.del(sc.id); } catch (e) {}
      loadTape(st.tape);
      load(Math.min(st.idx, Math.max(0, st.scenes.length - 1)), false);
      say('ERASED');
    } },
    { label: () => 'NO', act: closeMenu },
  ] };
}
function tapeMenu() {
  const keys = [...new Set([monthKey(Date.now()), ...st.all.map(s => monthKey(s.at))])].sort((a, b) => b - a);
  st.menu = { title: 'TAPES', sel: Math.max(0, keys.indexOf(st.tape)), items: keys.slice(0, 6).map(k => ({
    label: () => `${monthCaps(k)}  ${String(tapeScenes(k).length).padStart(2, ' ')}`,
    act: () => swapTape(k),
  })) };
}
function swapTape(k) {
  closeMenu();
  if (k === st.tape) return;
  door.classList.add('open'); sfx.eject();
  setTimeout(() => {
    loadTape(k);
    if (st.mode === 'vcr') enterVcr();
    door.classList.remove('open'); sfx.shut();
    if (st.mode === 'camera' && k !== monthKey(Date.now())) say('RECORDS ON THIS MONTH', 1800);
  }, 650);
}

function menuRows() {
  const m = st.menu, rows = m.items.length;
  const bw = 420, rh = 40, bh = 70 + rows * rh;
  const bx = (W - bw) / 2, by = (H - bh) / 2;
  return { bx, by, bw, bh, rh, rows };
}
function drawMenu() {
  const m = st.menu; if (!m) return;
  const { bx, by, bw, bh, rh } = menuRows();
  ctx.fillStyle = 'rgba(10,26,140,0.86)'; ctx.fillRect(bx, by, bw, bh);
  ctx.strokeStyle = '#e6ecff'; ctx.lineWidth = 3; ctx.strokeRect(bx + 4, by + 4, bw - 8, bh - 8);
  text(ctx, m.title, bx + 24, by + 22, 3, '#9fd0ff');
  m.items.forEach((it, i) => {
    const y = by + 62 + i * rh;
    if (i === m.sel) {
      ctx.fillStyle = 'rgba(255,214,74,0.22)'; ctx.fillRect(bx + 12, y - 8, bw - 24, rh - 4);
      text(ctx, '>', bx + 24, y, 3, '#ffd64a');
    }
    text(ctx, it.label(), bx + 50, y, 3, i === m.sel ? '#ffd64a' : '#fff');
  });
}
function menuPick() {
  const m = st.menu; if (!m) return;
  const it = m.items[m.sel];
  if (it) it.act();
}

$('#screen').addEventListener('click', e => {
  if (!st.menu) return;
  const r = lcd.getBoundingClientRect();
  const y = (e.clientY - r.top) / r.height * H, x = (e.clientX - r.left) / r.width * W;
  const { bx, by, bw, rh, rows } = menuRows();
  if (x < bx || x > bx + bw) { closeMenu(); return; }
  const i = Math.floor((y - (by + 54)) / rh);
  if (i >= 0 && i < rows) { st.menu.sel = i; sfx.press(); menuPick(); }
});

async function shareScene(sc) {
  closeMenu();
  const d = new Date(sc.at);
  const ext = sc.type.includes('mp4') ? 'mp4' : 'webm';
  const name = `daycorder_${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}_${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}.${ext}`;
  const file = new File([sc.blob], name, { type: sc.type.split(';')[0] });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return; }
  } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 8000);
  say('SAVED');
}

/* ---------------- transport keys ---------------- */

function keyDown(k) {
  if (st.mode !== 'vcr' || st.menu) return;
  if (k === 'ff' || k === 'rew') {
    st.holdTimer = setTimeout(() => { st.holdTimer = null; startScan(k === 'ff' ? 1 : -1); }, 330);
  }
}
function keyUp(k) {
  if (st.holdTimer) { clearTimeout(st.holdTimer); st.holdTimer = null; }
  else if (st.scan && (k === 'ff' || k === 'rew')) { stopScan(); return; }

  if (k === 'menu') { st.menu ? closeMenu() : openMenu(); return; }
  if (st.menu) {
    const m = st.menu;
    if (k === 'rew') m.sel = (m.sel + m.items.length - 1) % m.items.length;
    if (k === 'ff') m.sel = (m.sel + 1) % m.items.length;
    if (k === 'play') menuPick();
    if (k === 'stop') closeMenu();
    return;
  }
  if (st.mode !== 'vcr') return;
  const n = st.scenes.length;
  if (k === 'play') {
    if (!n) return;
    if (st.idx >= n) { load(0, true); return; }
    if (st.playing) { tapeV.pause(); st.playing = false; motorSync(); }
    else playTape();
  }
  if (k === 'stop') {
    tapeV.pause(); st.playing = false;
    if (st.scenes[st.idx]) tapeV.currentTime = 0;
    motorSync();
  }
  if (k === 'rew') {
    st.glitchT = performance.now(); sfx.glitch();
    if (st.scenes[st.idx] && tapeV.currentTime > 1.5) tapeV.currentTime = 0;
    else if (st.idx > 0) load(st.idx - 1, st.playing);
    else if (st.scenes[0]) tapeV.currentTime = 0;
  }
  if (k === 'ff') {
    st.glitchT = performance.now(); sfx.glitch();
    if (st.idx < n - 1) load(st.idx + 1, st.playing);
    else if (st.idx === n - 1) load(n, false);
  }
}

function pressable(el, down, up) {
  el.addEventListener('pointerdown', e => {
    e.preventDefault(); wake();
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
    el.classList.add('pressed');
    sfx.press(); sfx.haptic(8);
    down && down(e);
  });
  const end = e => {
    if (!el.classList.contains('pressed')) return;
    el.classList.remove('pressed');
    sfx.release(); wake();
    up && up(e);
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', e => { el.classList.remove('pressed'); if (st.holdTimer) { clearTimeout(st.holdTimer); st.holdTimer = null; } stopScan(); });
}

document.querySelectorAll('.key').forEach(el => pressable(el, () => keyDown(el.dataset.k), () => keyUp(el.dataset.k)));

pressable(startBtn, () => {
  if (st.mode === 'off') { setMode('camera'); return; }
  if (st.mode === 'vcr') { say('SET TO CAMERA'); return; }
  if (st.menu) closeMenu();
  st.recording ? stopRec() : startRec();
});

const zoomEl = $('#zoom');
zoomEl.querySelectorAll('button').forEach(b => {
  pressable(b, () => {
    const dir = +b.dataset.z;
    zoomEl.classList.add(dir > 0 ? 't' : 'w');
    if (st.mode !== 'camera') return;
    st.zoomDir = dir; st.zoomT = performance.now();
    sfx.zoom(true, dir);
  }, () => {
    zoomEl.classList.remove('t', 'w');
    st.zoomDir = 0; sfx.zoom(false);
  });
});

pressable($('#eject'), null, () => {
  if (st.recording) { say('RECORDING'); return; }
  if (st.mode === 'off') {
    st.doorOpen = !st.doorOpen;
    door.classList.toggle('open', st.doorOpen);
    st.doorOpen ? sfx.eject() : sfx.shut();
    return;
  }
  door.classList.add('open'); sfx.eject();
  setTimeout(() => { door.classList.remove('open'); sfx.shut(); }, 700);
  setTimeout(tapeMenu, 250);
});

addEventListener('keydown', e => {
  if (e.repeat) return;
  wake();
  if (e.code === 'Space') { e.preventDefault(); startBtn.dispatchEvent(new PointerEvent('pointerdown')); startBtn.dispatchEvent(new PointerEvent('pointerup')); }
});

/* ---------------- motor and reels ---------------- */

function motorSync() {
  const moving = st.recording || (st.mode === 'vcr' && (st.playing || st.scan));
  if (moving) sfx.motor(true, st.scan ? 1.6 : st.recording ? 0.45 : 0.8);
  else sfx.motor(false);
  cassette.classList.toggle('spin', !!moving);
  if (!st.scan) cassette.classList.remove('back');
}

const packL = $('#packL'), packR = $('#packR');
let lastReel = -1;
function drawReels() {
  const f = Math.min(1, tapePos() / TAPE_SECONDS);
  if (Math.abs(f - lastReel) < 0.0004) return;
  lastReel = f;
  const rMin = 7.2, rMax = 17;
  const rl = Math.sqrt(rMin * rMin + (rMax * rMax - rMin * rMin) * (1 - f));
  const rr = Math.sqrt(rMin * rMin + (rMax * rMax - rMin * rMin) * f);
  packL.setAttribute('r', rl.toFixed(2));
  packR.setAttribute('r', rr.toFixed(2));
  cassette.style.setProperty('--dl', (rl / 7).toFixed(2) + 's');
  cassette.style.setProperty('--dr', (rr / 7).toFixed(2) + 's');
}

/* ---------------- main loop ---------------- */

let lastT = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
  if (st.zoomDir) {
    st.zoom = Math.max(1, Math.min(4, st.zoom * Math.pow(1.9, st.zoomDir * dt)));
    st.zoomT = now;
    if ((st.zoom === 1 && st.zoomDir < 0) || (st.zoom === 4 && st.zoomDir > 0)) sfx.zoom(false);
  }
  if (st.mode === 'camera') drawCamera(now);
  else if (st.mode === 'vcr') drawVcr(now);
  if (st.mode !== 'off') {
    drawMenu();
    if (st.msg && now < st.msg.until) text(ctx, st.msg.t, W / 2, H / 2 + 60, 3, '#fff', 'center');
    const b = now - st.bootT;
    if (b < 260) { ctx.fillStyle = `rgba(225,232,240,${(1 - b / 260) * 0.9})`; ctx.fillRect(0, 0, W, H); }
  }
  drawReels();
}
requestAnimationFrame(loop);

/* ---------------- lifecycle ---------------- */

function wake() { sfx.unlock(); }
addEventListener('touchend', wake, { passive: true });

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (st.recording) stopRec();
    if (st.mode === 'camera') stopCamera();
    if (st.mode === 'vcr') { tapeV.pause(); st.playing = false; stopScan(); }
    motorSync();
  } else if (st.mode === 'camera') startCamera();
});

db.all().then(a => {
  st.all = a;
  loadTape(st.tape);
  lastReel = -1;
}).catch(() => {});
loadTape(st.tape);

// for automated checks
window.__daycorder = { st, setMode };
