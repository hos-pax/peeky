/* Peeky v11.0 Modular Frontend — All 6 Pillars */
(() => {
'use strict';

const Q = window.__qazi;
const B = window.qazi;
if (!Q || !B) return;

const $ = (s) => document.querySelector(s);
const { st, timer, island, side, stackHead, stackList, face } = Q;

const ALL_PINNABLE_TOOLS = [
  ['cmd', 'Command Bar (Ctrl+Alt+Space)'],
  ['deck', 'Quick Control Deck'],
  ['mixer', 'Per-App Audio Mixer'],
  ['eyedrop', 'Screen Eyedropper'],
  ['mirror', 'Mirror Peek (Webcam)'],
  ['screenshot', 'Screenshot'],
  ['ocr', 'Grab Text OCR'],
  ['clips', 'Clipboard History'],
  ['notes', 'Quick Note'],
  ['mon', 'System Monitor'],
  ['beam', 'Phone Beam'],
  ['vault', 'Password Vault'],
  ['watchdog', 'System Watchdog'],
  ['timer', 'Focus Timer'],
  ['inbox', 'Notifications'],
  ['settings', 'Settings'],
];

const v11State = {
  micMuted: false,
  caff: { active: false, label: 'Off' },
  btBatts: [],
  lowBattAlerted: new Set(),
  batSonarAt: 0,
  batSonarCleared: true,
  batGlintTimer: 0,
  batSurgeTimer: 0,
  batRadarTimer: 0,
  sdfDrawn: false,
  sideWasOn: false,
  sideAnimUntil: 0,
  lastRimOp: '',
  lastMcSyncAt: 0,
  eyeTimer: 0,
  eyeInFlight: false,
  eyeFrozen: false,
  eyeLast: null,
  eyeRefreshHist: null,
  eyeHistory: (() => { try { return JSON.parse(localStorage.getItem('peeky.eyeHist') || '[]'); } catch { return []; } })(),
  mirrorStream: null,
  mirrorReq: 0,
  mirrorLit: false,
  mcShowLyr: false,
  cmTimer: 0,
  cmLastAction: null,
  cmItems: [],
  cmSel: 0,
  snippets: [],
  pinnedTools: new Set(['cmd', 'deck', 'mixer', 'eyedrop', 'mirror', 'screenshot', 'ocr', 'clips', 'notes', 'mon', 'beam', 'vault', 'watchdog', 'timer', 'inbox', 'settings']),
};

function syncRangeFill(rng) {
  if (!rng) return;
  const mn = Number(rng.min) || 0;
  const mx = Number(rng.max) || 100;
  const val = Number(rng.value) || 0;
  const pct = mx > mn ? ((val - mn) / (mx - mn)) * 100 : 0;
  rng.style.setProperty('--pct', Math.max(0, Math.min(100, pct)).toFixed(1) + '%');
}

function triggerCopySpark(label) {
  Q.sfx.tick();
  if (Q.pillGleam) Q.pillGleam(true);
  if ((st.settings?.fxLevel || 'cinema') !== 'minimal' && Q.spawnEdgeSweep) Q.spawnEdgeSweep(0.75, false);
  if (label) Q.flash(label);
}

function cleanSnippets(arr) {
  if (!Array.isArray(arr)) return [];
  const out = [];
  const seen = new Set();
  for (const it of arr) {
    if (!it || typeof it !== 'object') continue;
    const k = String(it.key || '').trim().replace(/^;+/, '').toLowerCase();
    const text = String(it.text || '').trim();
    if (!k || k.length > 32 || /\s/.test(k) || !text || text.length > 2000 || seen.has(k)) continue;
    seen.add(k);
    out.push({ key: k, text });
    if (out.length >= 50) break;
  }
  return out;
}

function saveSnippets(nextArr) {
  const clean = cleanSnippets(nextArr);
  v11State.snippets = clean;
  if (st.settings) st.settings.snippets = clean;
  B.setSetting('snippets', clean);
  return clean;
}

function setupCardSheen(container) {
  if (!container) return;
  let lastCard = null, lastCx = -999, lastCy = -999;
  container.addEventListener('pointermove', (e) => {
    const card = e.target.closest('.v11-card, .set-card, .mon-card, .beam-card, #cmd-drop');
    if (lastCard && lastCard !== card) {
      lastCard.style.setProperty('--card-lit', '0');
      lastCx = -999; lastCy = -999;
    }
    lastCard = card;
    if (!card) return;
    const r = card.getBoundingClientRect();
    const cx = e.clientX - r.left, cy = e.clientY - r.top;
    if (Math.hypot(cx - lastCx, cy - lastCy) < 3) return;
    lastCx = cx; lastCy = cy;
    card.style.setProperty('--cx', cx.toFixed(1) + 'px');
    card.style.setProperty('--cy', cy.toFixed(1) + 'px');
    card.style.setProperty('--card-lit', '1');
  });
  container.addEventListener('pointerleave', () => {
    if (lastCard) { lastCard.style.setProperty('--card-lit', '0'); lastCard = null; }
    lastCx = -999; lastCy = -999;
  });
}

// ================================================================ PILLAR 1: SDF smin LIQUID MERGE, BATMAN v2 & PRISMATIC RIM
function sdfRoundBox(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - (hw - r);
  const qy = Math.abs(py - cy) - (hh - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}
function smin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

function drawSideLiquidBridge() {
  const goo = Q.getGoo();
  const g = Q.getGooCtx();
  if (!goo || !g) return;
  const sideOn = side && side.classList.contains('on') && !st.tucked && (st.settings?.fxLevel || 'balanced') !== 'minimal' && st.skin !== 'venom';
  if (!sideOn) {
    if (v11State.sdfDrawn) {
      v11State.sdfDrawn = false;
      g.clearRect(0, 0, goo.width, goo.height);
      if (st.skin !== 'venom') goo.style.opacity = 0;
    }
    return;
  }
  const ir = island.getBoundingClientRect();
  const sr = side.getBoundingClientRect();
  const gr = goo.getBoundingClientRect();
  if (!ir.width || !sr.width || sr.left < ir.right - 2) return;

  const xA = ir.right - gr.left;
  const xB = sr.left - gr.left;
  const gap = xB - xA;
  if (gap > 26) return;

  v11State.sdfDrawn = true;
  goo.style.opacity = 1;
  g.clearRect(0, 0, goo.width, goo.height);

  const midY = (ir.top + ir.height * 0.5) - gr.top;
  const minX = Math.max(0, Math.floor(xA - 10));
  const maxX = Math.min(goo.width, Math.ceil(xB + 10));
  const k = 12;

  g.save();
  g.beginPath();
  const topPts = [];
  const botPts = [];
  for (let x = minX; x <= maxX; x += 2) {
    // Evaluate column meniscus from smin(sdRoundBox_island, sdRoundBox_side, k)
    let topY = null, botY = null;
    for (let y = Math.max(0, Math.floor(midY - 18)); y <= Math.min(goo.height, Math.ceil(midY + 18)); y++) {
      const d1 = sdfRoundBox(x, y, (ir.left + ir.right) * 0.5 - gr.left, midY, ir.width * 0.5, ir.height * 0.5, ir.height * 0.5);
      const d2 = sdfRoundBox(x, y, (sr.left + sr.right) * 0.5 - gr.left, (sr.top + sr.height * 0.5) - gr.top, sr.width * 0.5, sr.height * 0.5, sr.height * 0.5);
      if (smin(d1, d2, k) <= 0) {
        if (topY === null) topY = y;
        botY = y;
      }
    }
    if (topY !== null) {
      topPts.push([x, topY]);
      botPts.push([x, botY]);
    }
  }
  if (topPts.length >= 2) {
    g.moveTo(topPts[0][0], topPts[0][1]);
    for (const [x, y] of topPts) g.lineTo(x, y);
    for (let i = botPts.length - 1; i >= 0; i--) g.lineTo(botPts[i][0], botPts[i][1]);
    g.closePath();
    const grad = g.createLinearGradient(minX, midY - 10, maxX, midY + 10);
    grad.addColorStop(0, 'rgba(125, 211, 252, 0.34)');
    grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.42)');
    grad.addColorStop(1, 'rgba(125, 211, 252, 0.34)');
    g.fillStyle = grad;
    g.fill();
  }
  g.restore();
}

function triggerBatGlint() {
  if (!face) return;
  clearTimeout(v11State.batGlintTimer);
  const eyes = face.querySelectorAll('i');
  eyes.forEach((el) => {
    el.classList.remove('bat-glint');
    void el.offsetWidth;
    el.classList.add('bat-glint');
  });
  const cowl = $('#i-cowl');
  if (cowl) {
    cowl.classList.remove('bat-armor-glint');
    void cowl.offsetWidth;
    cowl.classList.add('bat-armor-glint');
  }
  v11State.batGlintTimer = setTimeout(() => {
    eyes.forEach((el) => el.classList.remove('bat-glint'));
    if (cowl) cowl.classList.remove('bat-armor-glint');
  }, 650);
}

function triggerBatSurge() {
  if (!face) return;
  clearTimeout(v11State.batSurgeTimer);
  face.classList.remove('bat-surge');
  void face.offsetWidth;
  face.classList.add('bat-surge');
  const cowl = $('#i-cowl');
  if (cowl) {
    cowl.classList.remove('bat-armor-glint');
    void cowl.offsetWidth;
    cowl.classList.add('bat-armor-glint');
  }
  v11State.batSurgeTimer = setTimeout(() => {
    face.classList.remove('bat-surge');
    if (cowl) cowl.classList.remove('bat-armor-glint');
  }, 700);
}

function triggerBatRadar() {
  if (!face) return;
  clearTimeout(v11State.batRadarTimer);
  const eyes = face.querySelectorAll('i');
  eyes.forEach((el) => {
    el.classList.remove('bat-radar');
    void el.offsetWidth;
    el.classList.add('bat-radar');
  });
  v11State.batRadarTimer = setTimeout(() => eyes.forEach((el) => el.classList.remove('bat-radar')), 1750);
}

function triggerBatSonar() {
  v11State.batSonarAt = performance.now();
  v11State.batSonarCleared = false;
  Q.wakeVisuals();
}

function drawBatSonarFrame(t) {
  const fxG = Q.getFxTopCtx();
  if (!v11State.batSonarAt) {
    if (!v11State.batSonarCleared) v11State.batSonarCleared = true;
    return;
  }
  const elapsed = performance.now() - v11State.batSonarAt;
  if (elapsed > 740) {
    v11State.batSonarAt = 0;
    v11State.batSonarCleared = true;
    return;
  }
  if (!fxG) return;
  const p = elapsed / 740;
  const pb = Q.getPillBox();
  const cx = pb.cx || 490;
  const cy = pb.cy || 26;
  fxG.save();
  for (let ring = 0; ring < 3; ring++) {
    const rp = Math.max(0, p - ring * 0.13);
    if (rp <= 0 || rp >= 1) continue;
    const ease = 1 - Math.pow(1 - rp, 2.4);
    const rad = 16 + ease * 82;
    const alpha = Math.pow(1 - rp, 1.3) * (ring === 0 ? 0.62 : ring === 1 ? 0.36 : 0.20);
    // Motion-blurred trailing bloom + sharp wavefront
    fxG.beginPath();
    fxG.arc(cx, cy, rad - 3.5, 0, Math.PI * 2);
    fxG.strokeStyle = `rgba(56, 189, 248, ${(alpha * 0.38).toFixed(3)})`;
    fxG.lineWidth = 4.5;
    fxG.stroke();

    fxG.beginPath();
    fxG.arc(cx, cy, rad, 0, Math.PI * 2);
    fxG.strokeStyle = `rgba(186, 230, 253, ${alpha.toFixed(3)})`;
    fxG.lineWidth = 1.7 - rp * 0.85;
    fxG.stroke();
  }
  // Tactical corner tick arcs on primary sweep
  const tp = Math.min(1, p * 1.15);
  if (tp > 0 && tp < 1) {
    const rArc = 24 + (1 - Math.pow(1 - tp, 2)) * 68;
    const aArc = (1 - tp) * 0.55;
    fxG.strokeStyle = `rgba(224, 242, 254, ${aArc.toFixed(3)})`;
    fxG.lineWidth = 1.4;
    for (const ang of [-0.65, 0.65, Math.PI - 0.65, Math.PI + 0.65]) {
      fxG.beginPath();
      fxG.arc(cx, cy, rArc, ang - 0.18, ang + 0.18);
      fxG.stroke();
    }
  }
  fxG.restore();
}

const cowlEl = $('#i-cowl');
if (cowlEl) {
  cowlEl.addEventListener('click', (e) => {
    if (st.skin === 'batman' && !st.tucked) {
      e.stopPropagation();
      triggerBatGlint();
      triggerBatRadar();
      triggerBatSurge();
      triggerBatSonar();
      Q.sfx.tick();
    }
  });
}

// ================================================================ PILLAR 2: EXPANDED MEDIA CARD, MIRROR WAVEFORM & MIXER
function drawMirrorWaveform() {
  const cv = $('#mc-wave');
  if (!cv || !st.stackOpen || st.stackKind !== 'media-card') return;
  const g = cv.getContext('2d');
  if (!g) return;
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(200, Math.round(cv.clientWidth || 356));
  const h = 34;
  const bwTarget = Math.round(w * dpr), bhTarget = Math.round(h * dpr);
  if (cv.width !== bwTarget || cv.height !== bhTarget) {
    cv.width = bwTarget;
    cv.height = bhTarget;
  }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  const lv = Q.getLevels();
  const n = Math.min(24, lv.length || 24);
  const bw = Math.floor((w - 16) / n) - 2;
  const startX = (w - n * (bw + 2)) * 0.5;
  const l1 = Q.cachedThemeCols.lyr1 || '#38bdf8';
  const l3 = Q.cachedThemeCols.lyr3 || '#e0f2fe';
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, l1);
  gr.addColorStop(0.5, '#ffffff');
  gr.addColorStop(1, l3);
  g.fillStyle = gr;
  for (let i = 0; i < n; i++) {
    const val = st.media.playing ? Math.max(0.12, Math.min(1, (lv[i] || 0) * 1.55)) : 0.1;
    const barH = Math.max(3, val * (h - 6));
    g.beginPath();
    g.roundRect(startX + i * (bw + 2), (h - barH) * 0.5, bw, barH, 2);
    g.fill();
  }
}

function renderMediaCard() {
  $('#stack-clear').classList.add('hidden');
  const m = st.media;
  const card = document.createElement('div');
  card.className = 'v11-card mc-card';

  const top = document.createElement('div');
  top.className = 'mc-top';
  const art = document.createElement('div');
  art.className = 'mc-art';
  const artBg = $('#art')?.style.backgroundImage;
  if (artBg) art.style.backgroundImage = artBg;
  else art.innerHTML = Q.svg('note');

  const meta = document.createElement('div');
  meta.className = 'mc-meta';
  const ti = document.createElement('div');
  ti.className = 'mc-title';
  ti.dir = 'auto';
  ti.textContent = m.title || 'Nothing Playing';
  const ar = document.createElement('div');
  ar.className = 'mc-artist';
  ar.dir = 'auto';
  ar.textContent = m.artist || (m.app || 'Media Control');
  meta.append(ti, ar);

  const lyrTog = document.createElement('button');
  lyrTog.className = 'v11-chip' + (v11State.mcShowLyr ? ' on' : '');
  lyrTog.textContent = 'Lyrics';
  lyrTog.addEventListener('click', () => {
    v11State.mcShowLyr = !v11State.mcShowLyr;
    Q.renderStack();
  });
  top.append(art, meta, lyrTog);

  const wave = document.createElement('canvas');
  wave.id = 'mc-wave';
  wave.width = 356;
  wave.height = 34;

  // Timeline hover-preview scrubber
  const seekWrap = document.createElement('div');
  seekWrap.className = 'mc-seek-wrap';
  const curPos = Q.mediaPos ? Q.mediaPos() : (m.pos || 0);
  const tCur = document.createElement('span');
  tCur.id = 'mc-tcur';
  tCur.textContent = Q.fmtT ? Q.fmtT(curPos) : '0:00';
  const track = document.createElement('div');
  track.className = 'mc-track';
  const fill = document.createElement('div');
  fill.id = 'mc-fill';
  fill.className = 'mc-fill';
  const dur = Math.max(1, Number(m.dur) || 0);
  fill.style.width = m.dur ? `${Math.min(100, (curPos / dur) * 100).toFixed(1)}%` : '0%';
  const hTip = document.createElement('span');
  hTip.id = 'mc-hover-t';
  track.append(fill, hTip);
  const tTot = document.createElement('span');
  tTot.textContent = Q.fmtT ? Q.fmtT(m.dur || 0) : '0:00';

  track.addEventListener('pointermove', (e) => {
    if (!m.dur) return;
    const r = track.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width)));
    hTip.style.left = `${(ratio * 100).toFixed(1)}%`;
    hTip.textContent = Q.fmtT(ratio * m.dur);
    hTip.style.opacity = '1';
  });
  track.addEventListener('pointerleave', () => { hTip.style.opacity = '0'; });
  track.addEventListener('click', (e) => {
    if (!m.dur) return;
    const r = track.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width)));
    B.seek(Math.round(ratio * m.dur));
    Q.sfx.tick();
  });
  seekWrap.append(tCur, track, tTot);

  // Controls + Output Switcher + Mixer shortcut
  const ctrls = document.createElement('div');
  ctrls.className = 'v11-row';
  const mkBtn = (ico, lbl, fn) => {
    const b = document.createElement('button');
    b.className = 'v11-chip';
    b.textContent = lbl;
    b.addEventListener('click', fn);
    return b;
  };
  const left = document.createElement('div');
  left.className = 'v11-chips';
  left.append(
    mkBtn('prev', '⏮ Prev', () => B.media('prev')),
    mkBtn('play', m.playing ? '⏸ Pause' : '▶ Play', () => B.media('toggle')),
    mkBtn('next', 'Next ⏭', () => B.media('next')),
  );
  const curOut = (st.outputs || []).find((d) => d.isDefault);
  const right = document.createElement('div');
  right.className = 'v11-chips';
  const outBtn = mkBtn('headphones', curOut ? curOut.name.slice(0, 14) : 'Output', async () => {
    const res = await B.audioCycleOutput();
    if (res && Array.isArray(res.devices)) { st.outputs = res.devices; Q.renderStack(); }
  });
  const mixBtn = mkBtn('speaker', 'Mixer', () => Q.setStack(true, 'mixer'));
  right.append(outBtn, mixBtn);
  ctrls.append(left, right);

  card.append(top, wave, seekWrap, ctrls);

  // Optional inline 3-line synced lyrics
  if (v11State.mcShowLyr) {
    const lyr = st.lyrics || {};
    const lines = Array.isArray(lyr.synced) ? lyr.synced : [];
    const lbox = document.createElement('div');
    lbox.id = 'mc-lyr';
    lbox.className = 'mc-lyr-box';
    lbox.dir = 'auto';
    if (!lines.length) {
      lbox.innerHTML = `<span class="adj">${lyr.instrumental ? '♪ Instrumental ♪' : 'Synced lyrics unavailable'}</span>`;
    } else {
      const idx = Math.max(0, st.lyricsIdx >= 0 ? st.lyricsIdx : 0);
      const prevTxt = lines[idx - 1]?.text || ' ';
      const curTxt = lines[idx]?.text || '♪';
      const nextTxt = lines[idx + 1]?.text || ' ';
      const pEl = document.createElement('div'); pEl.className = 'adj'; pEl.textContent = prevTxt;
      const cEl = document.createElement('div'); cEl.className = 'cur'; cEl.textContent = curTxt;
      const nEl = document.createElement('div'); nEl.className = 'adj'; nEl.textContent = nextTxt;
      lbox.append(pEl, cEl, nEl);
    }
    card.appendChild(lbox);
  }

  stackList.appendChild(card);
  drawMirrorWaveform();
}

// Click album art or right-click media view to open Expanded Media Card; dblclick left/right edges to skip
const artEl = $('#art');
if (artEl) {
  artEl.style.cursor = 'pointer';
  artEl.title = 'Open Expanded Media Card';
  artEl.addEventListener('click', (e) => {
    e.stopPropagation();
    st.holdUntil = Date.now() + 6000;
    Q.setStack(!(st.stackOpen && st.stackKind === 'media-card'), 'media-card');
  });
}
if (Q.views.media) {
  Q.views.media.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    st.holdUntil = Date.now() + 6000;
    Q.setStack(true, 'media-card');
  });
  Q.views.media.addEventListener('dblclick', (e) => {
    if (e.target.closest('button, #art')) return;
    const r = Q.views.media.getBoundingClientRect();
    const rel = (e.clientX - r.left) / Math.max(1, r.width);
    if (rel < 0.25) { B.media('prev'); Q.sfx.tick(); }
    else if (rel > 0.75) { B.media('next'); Q.sfx.tick(); }
  });
}

// Per-App Audio Mixer Stack Card
let mixerDebounce = new Map();
async function renderMixer() {
  $('#stack-clear').classList.add('hidden');
  const card = document.createElement('div');
  card.className = 'v11-card';
  card.innerHTML = '<div class="v11-head"><span>Per-App Audio Mixer</span><span class="v11-sub">Loading apps…</span></div>';
  stackList.appendChild(card);

  const list = await B.deckMixerList();
  if (!st.stackOpen || st.stackKind !== 'mixer') return;
  card.innerHTML = '';
  const head = document.createElement('div');
  head.className = 'v11-head';
  head.innerHTML = `<span>Per-App Audio Mixer</span><span class="v11-sub">${Array.isArray(list) ? list.length : 0} apps</span>`;
  card.appendChild(head);

  if (!Array.isArray(list) || !list.length) {
    const emp = document.createElement('div');
    emp.className = 'v11-sub';
    emp.textContent = 'No active application audio sessions.';
    card.appendChild(emp);
    return;
  }

  list.slice(0, 7).forEach((app, idx) => {
    const row = document.createElement('div');
    row.className = 'v11-row';
    row.style.setProperty('--ri', String(idx));
    const ic = document.createElement('div');
    ic.className = 'ic plain';
    ic.style.width = '18px';
    ic.style.height = '18px';
    if (app.icon) ic.style.backgroundImage = `url(data:image/png;base64,${app.icon})`;
    else ic.innerHTML = Q.svg('speaker');

    const nm = document.createElement('span');
    nm.dir = 'auto';
    nm.style.cssText = 'width:82px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11.5px;font-weight:600';
    nm.textContent = app.name;
    nm.title = app.name;

    const slider = document.createElement('input');
    slider.type = 'range';
    slider.className = 'v11-range';
    slider.min = '0';
    slider.max = '100';
    slider.value = String(app.vol ?? 100);
    syncRangeFill(slider);

    const pct = document.createElement('span');
    pct.style.cssText = 'width:32px;text-align:right;font-size:11px;font-variant-numeric:tabular-nums';
    pct.textContent = (app.muted ? 'Mute' : (app.vol ?? 100) + '%');

    const mbtn = document.createElement('button');
    mbtn.className = 'v11-chip' + (app.muted ? ' on' : '');
    mbtn.style.height = '22px';
    mbtn.textContent = app.muted ? 'Muted' : 'Mute';

    slider.addEventListener('input', () => {
      syncRangeFill(slider);
      const v = Number(slider.value);
      pct.textContent = v + '%';
      clearTimeout(mixerDebounce.get(app.pid));
      mixerDebounce.set(app.pid, setTimeout(() => { B.deckMixerSet(app.pid, v / 100, false); }, 50));
    });
    mbtn.addEventListener('click', async () => {
      app.muted = !app.muted;
      mbtn.classList.toggle('on', app.muted);
      mbtn.textContent = app.muted ? 'Muted' : 'Mute';
      pct.textContent = app.muted ? 'Mute' : slider.value + '%';
      await B.deckMixerSet(app.pid, null, app.muted);
    });

    row.append(ic, nm, slider, pct, mbtn);
    card.appendChild(row);
  });
}

function updateMicBadge(muted) {
  v11State.micMuted = !!muted;
  const el = $('#i-mic-muted');
  if (el) {
    el.innerHTML = Q.svg('mic');
    el.classList.toggle('hidden', !v11State.micMuted);
  }
}
B.deckMicState().then((s) => s && updateMicBadge(s.muted));
B.onMic((m) => {
  if (!m) return;
  updateMicBadge(m.muted);
  Q.showHud('mic', m.muted ? 'Microphone Muted' : 'Microphone Live', m.name || '', 1900, m.muted ? 'red pop' : 'green pop');
});

// ================================================================ PILLAR 3: COMMAND BAR + LIVE AUTOCOMPLETE + QUICK SNIPPETS
const cmdDrop = $('#cmd-drop');
const CMD_CATALOG = [
  { key: 'deck', tag: 'PANEL', lbl: 'Quick Control Deck', desc: 'Brightness, Keep Awake, Mic, BT battery', fill: 'deck', kbd: 'run' },
  { key: 'mixer', tag: 'AUDIO', lbl: 'Per-App Audio Mixer', desc: 'Volume & mute per running application', fill: 'mixer', kbd: 'run' },
  { key: 'pick', tag: 'COLOR', lbl: 'Screen Eyedropper', desc: 'Live 11x magnifier · HEX / RGB / HSL', fill: 'pick', kbd: 'run' },
  { key: 'mirror', tag: 'CAM', lbl: 'Webcam Mirror Peek', desc: 'Quick camera check with ring light', fill: 'mirror', kbd: 'run' },
  { key: 'tm 25', tag: 'TIMER', lbl: 'Focus Timer (tm <mins>)', desc: 'Start 25m countdown (e.g. tm 15, tm 45)', fill: 'tm 25', kbd: 'tm 25' },
  { key: 'caff 1h', tag: 'AWAKE', lbl: 'Keep Awake (caff <30m|1h|∞|off>)', desc: 'Prevent display & system sleep', fill: 'caff 1h', kbd: 'caff' },
  { key: 'mute', tag: 'MIC', lbl: 'Toggle Microphone Mute', desc: 'Mute / unmute active capture device', fill: 'mute', kbd: 'toggle' },
  { key: 'desk', tag: 'DESK', lbl: 'Toggle Desktop Icons', desc: 'Show or hide desktop icons instantly', fill: 'desk', kbd: 'toggle' },
  { key: 'clean', tag: 'WATCH', lbl: 'Clean Temp Files', desc: 'Safe temp & cache purge via Watchdog', fill: 'clean', kbd: 'purge' },
  { key: 'bright 80', tag: 'DISP', lbl: 'Display Brightness (bright <0-100>)', desc: 'Set primary monitor DDC/CI or backlight', fill: 'bright 80', kbd: '0-100' },
  { key: 'tr ', tag: 'TRANS', lbl: 'Translate En ⇄ Fa (tr <text>)', desc: 'Instant translation & copy on Enter', fill: 'tr ', kbd: 'tr' },
  { key: ';add', tag: 'SNIP', lbl: 'Add Quick Snippet (;add <key> <text>)', desc: 'Save reusable text copied in 1 keystroke', fill: ';add ', kbd: ';add' },
];

function renderCmdDrop(items) {
  v11State.cmItems = Array.isArray(items) ? items.slice(0, 6) : [];
  if (v11State.cmSel >= v11State.cmItems.length) v11State.cmSel = 0;
  if (!cmdDrop) return;
  cmdDrop.textContent = '';
  const show = v11State.cmItems.length > 0 && st.force === 'cmd';
  cmdDrop.classList.toggle('open', show);
  if (!show) return;
  v11State.cmItems.forEach((it, idx) => {
    const row = document.createElement('button');
    row.type = 'button';
    row.role = 'option';
    row.className = 'cm-item' + (idx === v11State.cmSel ? ' sel' : '');
    row.style.setProperty('--ci', String(idx));
    const tag = document.createElement('span');
    tag.className = 'cm-tag' + (it.kind === 'snip' ? ' snip' : it.kind === 'calc' ? ' calc' : '');
    tag.textContent = it.tag || 'CMD';
    const main = document.createElement('span');
    main.className = 'cm-main';
    const lbl = document.createElement('span');
    lbl.className = 'cm-lbl';
    lbl.dir = 'auto';
    lbl.textContent = it.lbl;
    const desc = document.createElement('span');
    desc.className = 'cm-desc';
    desc.dir = 'auto';
    desc.textContent = it.desc || '';
    main.append(lbl, desc);
    row.append(tag, main);
    if (it.kbd) {
      const k = document.createElement('span');
      k.className = 'cm-kbd';
      k.textContent = it.kbd;
      row.appendChild(k);
    }
    row.addEventListener('mousedown', (e) => e.preventDefault());
    row.addEventListener('mouseenter', () => {
      if (v11State.cmSel === idx) return;
      v11State.cmSel = idx;
      [...cmdDrop.children].forEach((ch, ci) => ch.classList.toggle('sel', ci === idx));
    });
    row.addEventListener('click', (e) => {
      e.preventDefault();
      executeCmdItem(it);
    });
    cmdDrop.appendChild(row);
  });
}

function updateCmdSel(delta) {
  const n = v11State.cmItems.length;
  if (!n) return;
  v11State.cmSel = (v11State.cmSel + delta + n) % n;
  if (!cmdDrop) return;
  [...cmdDrop.children].forEach((ch, ci) => {
    const on = ci === v11State.cmSel;
    ch.classList.toggle('sel', on);
    if (on && ch.scrollIntoView) ch.scrollIntoView({ block: 'nearest' });
  });
}

function updateCmdSuggestions(raw, evalItem) {
  const q = String(raw || '').trim();
  const low = q.toLowerCase();
  const out = [];
  if (evalItem) out.push(evalItem);

  const snips = v11State.snippets || [];
  if (!q) {
    for (const s of snips.slice(0, 3)) {
      out.push({ kind: 'snip', tag: ';' + s.key, lbl: s.text, desc: 'اسنیپت سریع · Enter برای کپی فوری', fill: ';' + s.key, snip: s, kbd: 'copy' });
    }
    for (const c of CMD_CATALOG.slice(0, snips.length ? 4 : 6)) {
      out.push({ kind: 'cmd', ...c, cmd: c.fill });
    }
    v11State.cmSel = 0;
    renderCmdDrop(out);
    return;
  }

  if (low.startsWith(';')) {
    const addM = /^;add\s+(\S+)\s+([\s\S]+)$/i.exec(q);
    if (addM) {
      const sk = addM[1].replace(/^;+/, '').toLowerCase();
      const sv = addM[2].trim();
      out.push({ kind: 'snip', tag: 'SAVE', lbl: `ذخیره ;${sk}`, desc: sv, addSnip: { key: sk, text: sv }, fill: q, kbd: 'Enter' });
      v11State.cmSel = 0;
      renderCmdDrop(out);
      return;
    }
    const delM = /^;del\s+(\S+)$/i.exec(q);
    if (delM) {
      const sk = delM[1].replace(/^;+/, '').toLowerCase();
      out.push({ kind: 'snip', tag: 'DEL', lbl: `حذف ;${sk}`, desc: 'حذف از اسنیپت‌های ذخیره‌شده', delSnip: sk, fill: q, kbd: 'Enter' });
      v11State.cmSel = 0;
      renderCmdDrop(out);
      return;
    }
    const sq = low.slice(1);
    for (const s of snips) {
      if (!sq || s.key.includes(sq) || s.text.toLowerCase().includes(sq)) {
        out.push({ kind: 'snip', tag: ';' + s.key, lbl: s.text, desc: 'Enter یا کلیک برای کپی', fill: ';' + s.key, snip: s, kbd: 'copy' });
      }
    }
    if (!out.length) {
      out.push({ kind: 'snip', tag: 'TIP', lbl: 'افزودن: ;add mail name@example.com', desc: 'یا حذف با ;del mail · همچنین در Settings → Tools', fill: ';add ', kbd: 'template' });
    }
    v11State.cmSel = 0;
    renderCmdDrop(out);
    return;
  }

  for (const s of snips) {
    if (s.key.includes(low) || s.text.toLowerCase().includes(low)) {
      out.push({ kind: 'snip', tag: ';' + s.key, lbl: s.text, desc: 'اسنیپت سریع · Enter برای کپی', fill: ';' + s.key, snip: s, kbd: 'copy' });
    }
  }
  for (const c of CMD_CATALOG) {
    if (c.key.toLowerCase().includes(low) || c.lbl.toLowerCase().includes(low) || c.desc.toLowerCase().includes(low)) {
      out.push({ kind: 'cmd', ...c, cmd: c.fill });
    }
  }
  v11State.cmSel = 0;
  renderCmdDrop(out);
}

async function executeCmdItem(it) {
  if (!it) return false;
  if (it.addSnip) return runCmdAction(`;add ${it.addSnip.key} ${it.addSnip.text}`);
  if (it.delSnip) return runCmdAction(`;del ${it.delSnip}`);
  if (it.snip) {
    B.copy(it.snip.text);
    closeCmdBar();
    triggerCopySpark('کپی شد: ;' + it.snip.key);
    return true;
  }
  if (it.copy) {
    B.copy(it.copy);
    closeCmdBar();
    triggerCopySpark('Copied: ' + String(it.copy).slice(0, 28));
    return true;
  }
  if (it.cmd) {
    if (it.cmd.endsWith(' ')) {
      const inp = $('#cm-in');
      if (inp) { inp.value = it.cmd; inp.focus(); updateCmdSuggestions(it.cmd); }
      return true;
    }
    return runCmdAction(it.cmd);
  }
  if (it.fill && $('#cm-in')) {
    const inp = $('#cm-in');
    inp.value = it.fill;
    inp.focus();
    updateCmdSuggestions(it.fill);
    return true;
  }
  return false;
}

function closeCmdBar() {
  const inp = $('#cm-in');
  if (st.force === 'cmd') st.force = null;
  if (cmdDrop) cmdDrop.classList.remove('open');
  v11State.cmItems = [];
  if (st.typing) {
    st.typing = false;
    if (inp) inp.blur();
    B.setTyping(false, true);
  }
  Q.render();
  if (Q.syncMouse) Q.syncMouse(true);
}

let cmdOpenedAt = 0;
function openCmdBar() {
  Q.setStack(false);
  cmdOpenedAt = Date.now();
  st.force = 'cmd';
  st.typing = true;
  st.holdUntil = Date.now() + 2000;
  Q.render();
  if (Q.syncMouse) Q.syncMouse(true);
  const inp = $('#cm-in');
  const resEl = $('#cm-res');
  if (inp) {
    inp.value = '';
    if (resEl) resEl.classList.add('hidden');
    v11State.cmLastAction = null;
  }
  updateCmdSuggestions('');
  B.setTyping(true, true).then(() => {
    setTimeout(() => {
      if (st.force === 'cmd' && inp) inp.focus();
    }, 60);
  });
}
window.addEventListener('blur', () => {
  if (st.force === 'cmd' && Date.now() - cmdOpenedAt > 450) closeCmdBar();
});

async function runCmdAction(raw) {
  const q = raw.trim();
  const low = q.toLowerCase();
  if (!q) return false;

  const addSn = /^;add\s+(\S+)\s+([\s\S]+)$/i.exec(q);
  if (addSn) {
    const sk = addSn[1].replace(/^;+/, '').toLowerCase();
    const sv = addSn[2].trim();
    if (!sk || !sv) return false;
    const next = [{ key: sk, text: sv }, ...(v11State.snippets || []).filter((s) => s.key !== sk)];
    saveSnippets(next);
    closeCmdBar();
    triggerCopySpark('Snippet saved: ;' + sk);
    return true;
  }
  const delSn = /^;del\s+(\S+)$/i.exec(q);
  if (delSn) {
    const sk = delSn[1].replace(/^;+/, '').toLowerCase();
    const before = (v11State.snippets || []).length;
    const next = (v11State.snippets || []).filter((s) => s.key !== sk);
    saveSnippets(next);
    closeCmdBar();
    Q.flash(next.length < before ? 'Snippet removed: ;' + sk : 'Snippet not found');
    return true;
  }
  if (low.startsWith(';')) {
    const sk = low.slice(1).trim();
    const hit = (v11State.snippets || []).find((s) => s.key === sk)
      || (v11State.snippets || []).find((s) => s.key.startsWith(sk));
    if (hit) {
      B.copy(hit.text);
      closeCmdBar();
      triggerCopySpark('کپی شد: ;' + hit.key);
      return true;
    }
  }

  if (low === 'deck') { closeCmdBar(); st.holdUntil = Date.now() + 8000; Q.setStack(true, 'deck'); return true; }
  if (low === 'mixer') { closeCmdBar(); st.holdUntil = Date.now() + 8000; Q.setStack(true, 'mixer'); return true; }
  if (low === 'pick' || low === 'color' || low === 'eyedrop') { closeCmdBar(); st.holdUntil = Date.now() + 12000; Q.setStack(true, 'eyedrop'); return true; }
  if (low === 'mirror' || low === 'cam') { closeCmdBar(); st.holdUntil = Date.now() + 12000; Q.setStack(true, 'mirror'); return true; }
  if (low === 'mute' || low === 'mic') { closeCmdBar(); await B.deckMicToggle(); return true; }
  if (low === 'desk' || low === 'desktop') { closeCmdBar(); const r = await B.deckDesktopToggle(); Q.showHud('monitor', 'Desktop Icons', r.hidden ? 'Hidden' : 'Visible', 1800); return true; }
  if (low === 'clean' || low === 'purge') { closeCmdBar(); const r = await B.watchdogClean(); Q.showHud('activity', 'Temp Cleaned', `${r.freedMb || 0} MB freed`, 2200, 'green pop'); return true; }

  const skinMap = { bat: 'batman', batman: 'batman', liquid: 'liquid', black: 'black', gold: 'obsidian-gold', frost: 'liquid-frost', carbon: 'gotham-carbon', nebula: 'nebula', aurora: 'aurora' };
  if (skinMap[low]) { closeCmdBar(); B.setSetting('skin', skinMap[low]); Q.flash('Theme: ' + skinMap[low]); return true; }

  let m = /^tm\s+(\d+)$/.exec(low);
  if (m) {
    const mins = Math.max(1, Math.min(180, Number(m[1])));
    timer.running = true;
    timer.total = mins * 60000;
    timer.left = timer.total;
    timer.endAt = Date.now() + timer.left;
    timer.done = false;
    closeCmdBar();
    Q.tick(true);
    Q.showHud('timer', `Focus Timer: ${mins}m`, 'Running', 1800, 'amber pop');
    return true;
  }

  m = /^caff(?:\s+(off|0|\u221e|inf|\d+h?m?))?$/.exec(low);
  if (m) {
    const arg = m[1] || '60';
    const mins = (arg === 'off' || arg === '0') ? 0 : (arg === 'inf' || arg === '\u221e') ? -1 : arg.endsWith('h') ? parseInt(arg, 10) * 60 : parseInt(arg, 10);
    closeCmdBar();
    await B.deckCaffeineSet(isNaN(mins) ? 60 : mins);
    return true;
  }

  m = /^bright\s+(\d+)$/.exec(low);
  if (m) {
    const val = Math.max(0, Math.min(100, Number(m[1])));
    const list = await B.deckBrightnessList();
    if (Array.isArray(list) && list[0]) await B.deckBrightnessSet(list[0].key, val);
    closeCmdBar();
    return true;
  }

  if (v11State.cmLastAction && v11State.cmLastAction.copy) {
    B.copy(v11State.cmLastAction.copy);
    closeCmdBar();
    triggerCopySpark('Copied: ' + v11State.cmLastAction.copy.slice(0, 28));
    return true;
  }
  return false;
}

const cmIn = $('#cm-in');
const cmRes = $('#cm-res');
const cmClose = $('#cm-close');
if (cmClose) cmClose.addEventListener('click', closeCmdBar);
if (cmRes) cmRes.addEventListener('click', () => { if (cmIn) runCmdAction(cmIn.value); });
if (cmIn) {
  cmIn.addEventListener('keydown', async (e) => {
    if (e.key === 'Escape') { e.preventDefault(); closeCmdBar(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); updateCmdSel(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); updateCmdSel(-1); }
    else if (e.key === 'Tab') {
      const sel = v11State.cmItems[v11State.cmSel];
      if (sel && sel.fill) {
        e.preventDefault();
        cmIn.value = sel.fill;
        updateCmdSuggestions(sel.fill);
      }
    }
    else if (e.key === 'Enter') {
      e.preventDefault();
      let ran = false;
      const val = cmIn.value.trim();
      const sel = v11State.cmItems[v11State.cmSel];
      if (/^;(?:add|del)\b/i.test(val) || v11State.cmLastAction) {
        ran = await runCmdAction(cmIn.value);
      }
      if (!ran && sel) {
        ran = await executeCmdItem(sel);
      } else if (!ran) {
        ran = await runCmdAction(cmIn.value);
      }
      if (!ran && val) {
        cmRes.textContent = 'دستور نامعتبر';
        cmRes.classList.remove('hidden');
        Q.render();
      }
    }
  });
  cmIn.addEventListener('input', () => {
    clearTimeout(v11State.cmTimer);
    v11State.cmLastAction = null;
    const val = cmIn.value.trim();
    if (!val) { cmRes.classList.add('hidden'); updateCmdSuggestions(''); return; }

    const low = val.toLowerCase();
    const quickHints = { deck: 'Open Quick Deck', mixer: 'Per-App Audio Mixer', pick: 'Screen Eyedropper', mirror: 'Webcam Mirror', mute: 'Toggle Mic Mute', desk: 'Toggle Desktop Icons', clean: 'Clean Temp Files' };
    if (quickHints[low] || /^(tm|caff|bright)\b/.test(low) || ['bat', 'batman', 'gold', 'frost', 'carbon', 'liquid', 'black'].includes(low)) {
      cmRes.textContent = quickHints[low] || `Run: ${val}`;
      cmRes.classList.remove('hidden');
      v11State.cmLastAction = { run: true };
      updateCmdSuggestions(val);
      Q.render();
      return;
    }

    if (low.startsWith(';')) {
      cmRes.classList.add('hidden');
      updateCmdSuggestions(val);
      Q.render();
      return;
    }

    if (/^tr\s+.+/.test(low)) {
      cmRes.textContent = 'در حال ترجمه…';
      cmRes.classList.remove('hidden');
      updateCmdSuggestions(val);
      v11State.cmTimer = setTimeout(async () => {
        const res = await B.cmdTranslate(val.slice(3));
        if (cmIn.value.trim() !== val) return;
        if (res && res.ok) {
          cmRes.textContent = res.translated;
          v11State.cmLastAction = { copy: res.translated };
          updateCmdSuggestions(val, { kind: 'calc', tag: 'TR', lbl: res.translated, desc: 'Enter برای کپی ترجمه', copy: res.translated, kbd: 'copy' });
        } else {
          cmRes.textContent = res?.error || 'Offline';
          v11State.cmLastAction = null;
        }
        Q.render();
      }, 240);
      return;
    }

    updateCmdSuggestions(val);
    v11State.cmTimer = setTimeout(async () => {
      const res = await B.cmdEval(val);
      if (cmIn.value.trim() !== val) return;
      if (res && res.ok) {
        cmRes.textContent = '= ' + res.result;
        cmRes.classList.remove('hidden');
        v11State.cmLastAction = { copy: String(res.result) };
        updateCmdSuggestions(val, { kind: 'calc', tag: '=', lbl: String(res.result), desc: res.detail || 'Enter برای کپی نتیجه', copy: String(res.result), kbd: 'copy' });
      } else {
        cmRes.classList.add('hidden');
        v11State.cmLastAction = null;
      }
      Q.render();
    }, 60);
  });
}

// ================================================================ PILLAR 4: QUICK CONTROL DECK + MIRROR PEEK + BT BATTERY
function updateCaffBadge(c) {
  if (!c) return;
  v11State.caff = c;
  const el = $('#i-caff');
  if (el) {
    el.innerHTML = Q.svg('bolt');
    el.classList.toggle('hidden', !c.active);
    el.title = c.active ? `Caffeine Active (${c.label})` : 'Caffeine Off';
  }
}
B.deckCaffeineState().then(updateCaffBadge);
B.onCaffeine((c) => {
  updateCaffBadge(c);
  if (st.stackOpen && st.stackKind === 'deck') Q.renderStack();
});
B.onBrightness((b) => {
  if (!b || !b.ok) return;
  Q.showHud('monitor', b.name || 'Display Brightness', `${b.value}%`, 1500, 'blue pop');
});

async function renderDeck() {
  $('#stack-clear').classList.add('hidden');
  const card = document.createElement('div');
  card.className = 'v11-card';
  card.innerHTML = '<div class="v11-head"><span>Quick Control Deck</span><span class="v11-sub">Hardware & Focus</span></div>';
  stackList.appendChild(card);

  const [displays, desk, batts] = await Promise.all([
    B.deckBrightnessList(),
    B.deckDesktopState(),
    B.deckBtBatteries(),
  ]);
  if (!st.stackOpen || st.stackKind !== 'deck') return;

  // 1. Monitor DDC/CI Brightness
  if (Array.isArray(displays) && displays.length) {
    displays.slice(0, 2).forEach((d, idx) => {
      const row = document.createElement('div');
      row.className = 'v11-row';
      row.style.setProperty('--ri', String(idx));
      const lbl = document.createElement('span');
      lbl.dir = 'auto';
      lbl.style.cssText = 'width:92px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px;font-weight:600';
      lbl.textContent = d.name;
      const rng = document.createElement('input');
      rng.type = 'range';
      rng.className = 'v11-range';
      rng.min = '0';
      rng.max = '100';
      rng.value = String(d.value);
      syncRangeFill(rng);
      const val = document.createElement('span');
      val.style.cssText = 'width:32px;text-align:right;font-size:11px';
      val.textContent = d.value + '%';
      let t = 0;
      rng.addEventListener('input', () => {
        syncRangeFill(rng);
        val.textContent = rng.value + '%';
        clearTimeout(t);
        t = setTimeout(() => B.deckBrightnessSet(d.key, Number(rng.value)), 70);
      });
      row.append(lbl, rng, val);
      card.appendChild(row);
    });
  } else {
    const noB = document.createElement('div');
    noB.className = 'v11-sub';
    noB.textContent = 'DDC/CI / Backlight not reported by monitor';
    card.appendChild(noB);
  }

  // 2. Caffeine Keep Awake chips
  const caffRow = document.createElement('div');
  caffRow.className = 'v11-row';
  caffRow.innerHTML = '<span style="font-size:11.5px;font-weight:600">Keep Awake</span>';
  const cChips = document.createElement('div');
  cChips.className = 'v11-chips';
  for (const [mins, txt] of [[0, 'Off'], [30, '30m'], [60, '1h'], [120, '2h'], [-1, '∞']]) {
    const b = document.createElement('button');
    const active = mins === 0 ? !v11State.caff.active : (v11State.caff.active && v11State.caff.minutes === mins);
    b.className = 'v11-chip' + (active ? ' on' : '');
    b.textContent = txt;
    b.addEventListener('click', async () => {
      const r = await B.deckCaffeineSet(mins);
      updateCaffBadge(r);
      if (st.stackOpen && st.stackKind === 'deck') Q.renderStack();
    });
    cChips.appendChild(b);
  }
  caffRow.appendChild(cChips);
  card.appendChild(caffRow);

  // 3. System Utility Switches
  const sysRow = document.createElement('div');
  sysRow.className = 'v11-chips';
  const mkToggle = (txt, active, onClick) => {
    const b = document.createElement('button');
    b.className = 'v11-chip' + (active ? ' on' : '');
    b.textContent = txt;
    b.addEventListener('click', onClick);
    return b;
  };
  sysRow.append(
    mkToggle(v11State.micMuted ? 'Mic: Muted' : 'Mic: Live', v11State.micMuted, async () => {
      const r = await B.deckMicToggle();
      updateMicBadge(r.muted);
      if (st.stackOpen && st.stackKind === 'deck') Q.renderStack();
    }),
    mkToggle(desk?.hidden ? 'Desktop: Hidden' : 'Clean Desktop', !!desk?.hidden, async () => {
      await B.deckDesktopToggle();
      if (st.stackOpen && st.stackKind === 'deck') Q.renderStack();
    }),
    mkToggle('Mirror Peek', false, () => { st.holdUntil = Date.now() + 12000; Q.setStack(true, 'mirror'); }),
    mkToggle('Eyedropper', false, () => { st.holdUntil = Date.now() + 12000; Q.setStack(true, 'eyedrop'); }),
    mkToggle('App Mixer', false, () => { st.holdUntil = Date.now() + 9000; Q.setStack(true, 'mixer'); }),
  );
  card.appendChild(sysRow);

  // 4. Wireless Device Batteries
  const bList = Array.isArray(batts) && batts.length ? batts : v11State.btBatts;
  if (bList.length) {
    const bWrap = document.createElement('div');
    bWrap.className = 'v11-chips';
    for (const dev of bList.slice(0, 4)) {
      const tag = document.createElement('span');
      tag.className = 'v11-chip';
      if (dev.percent <= 15) tag.style.color = '#fca5a5';
      tag.textContent = `${dev.name.slice(0, 14)} · ${dev.percent}%`;
      bWrap.appendChild(tag);
    }
    card.appendChild(bWrap);
  }
}

function stopMirror() {
  v11State.mirrorReq++;
  if (v11State.mirrorStream) {
    try { v11State.mirrorStream.getTracks().forEach((tr) => tr.stop()); } catch {}
    v11State.mirrorStream = null;
  }
}
window.addEventListener('blur', () => {
  if (st.stackOpen && st.stackKind === 'mirror') {
    stopMirror();
    st.holdUntil = 0;
    st.manual = null;
    Q.setStack(false);
  }
});

async function renderMirror() {
  $('#stack-clear').classList.add('hidden');
  stopMirror();
  const reqId = v11State.mirrorReq;
  const card = document.createElement('div');
  card.className = 'v11-card mirror-wrap';
  const ring = document.createElement('div');
  ring.className = 'mirror-ring' + (v11State.mirrorLit ? ' lit' : '');
  const vid = document.createElement('video');
  vid.id = 'mirror-vid';
  vid.autoplay = true;
  vid.playsInline = true;
  vid.muted = true;
  ring.appendChild(vid);

  const bar = document.createElement('div');
  bar.className = 'v11-chips';
  const lightBtn = document.createElement('button');
  lightBtn.className = 'v11-chip' + (v11State.mirrorLit ? ' on' : '');
  lightBtn.textContent = 'Ring Light';
  lightBtn.addEventListener('click', () => {
    v11State.mirrorLit = !v11State.mirrorLit;
    ring.classList.toggle('lit', v11State.mirrorLit);
    lightBtn.classList.toggle('on', v11State.mirrorLit);
  });
  const closeBtn = document.createElement('button');
  closeBtn.className = 'v11-chip';
  closeBtn.textContent = 'Close Camera';
  closeBtn.addEventListener('click', () => {
    stopMirror();
    st.holdUntil = 0;
    st.manual = null;
    Q.setStack(false);
  });
  bar.append(lightBtn, closeBtn);
  const status = document.createElement('div');
  status.className = 'v11-sub';
  status.textContent = 'Starting webcam preview…';
  card.append(ring, bar, status);
  stackList.appendChild(card);

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 320 }, audio: false });
    if (reqId !== v11State.mirrorReq || !st.stackOpen || st.stackKind !== 'mirror') {
      stream.getTracks().forEach((tr) => tr.stop());
      return;
    }
    v11State.mirrorStream = stream;
    vid.srcObject = stream;
    status.textContent = 'Live mirror (camera stops automatically on close)';
  } catch (e) {
    if (reqId !== v11State.mirrorReq) return;
    status.textContent = 'Webcam unavailable or permission denied';
  }
}

// ================================================================ PILLAR 5: OTP HUNTER, EYEDROPPER, SMART COPY v2 & SHELF OPS
function stopEyedrop() {
  if (v11State.eyeTimer) { clearInterval(v11State.eyeTimer); v11State.eyeTimer = 0; }
  v11State.eyeInFlight = false;
  v11State.eyeRefreshHist = null;
  B.setEyedropActive(false);
}

function saveEyeHistory(hex) {
  v11State.eyeHistory = [hex, ...v11State.eyeHistory.filter((h) => h !== hex)].slice(0, 5);
  try { localStorage.setItem('peeky.eyeHist', JSON.stringify(v11State.eyeHistory)); } catch {}
}

function toggleEyedropFreeze() {
  v11State.eyeFrozen = !v11State.eyeFrozen;
  const freezeBtn = $('#eye-freeze');
  if (freezeBtn) {
    freezeBtn.classList.toggle('on', v11State.eyeFrozen);
    freezeBtn.textContent = v11State.eyeFrozen ? 'Resume (Space)' : 'Pause (Space)';
  }
  if (v11State.eyeFrozen && v11State.eyeLast) {
    saveEyeHistory(v11State.eyeLast.hex);
    if (v11State.eyeRefreshHist) v11State.eyeRefreshHist();
  }
  Q.sfx.tick();
}

window.addEventListener('keydown', (e) => {
  if (!st.stackOpen || st.stackKind !== 'eyedrop') return;
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  if (e.code === 'Space' || e.key === ' ') {
    e.preventDefault();
    toggleEyedropFreeze();
  } else if (e.key === 'Escape') {
    e.preventDefault();
    stopEyedrop();
    st.holdUntil = 0;
    st.manual = null;
    Q.setStack(false);
  }
});

function renderEyedrop() {
  $('#stack-clear').classList.add('hidden');
  stopEyedrop();
  v11State.eyeFrozen = false;
  const card = document.createElement('div');
  card.className = 'v11-card';
  card.innerHTML = `
    <div class="v11-head">
      <span>Screen Eyedropper (11×11 Loupe)</span>
      <div class="v11-chips">
        <button class="v11-chip" id="eye-freeze">Pause (Space)</button>
        <button class="v11-chip" id="eye-close" title="Close (Esc)">✕</button>
      </div>
    </div>
    <div class="eye-wrap">
      <canvas id="eye-loupe" width="110" height="110"></canvas>
      <div style="flex:1;display:flex;flex-direction:column;gap:6px">
        <div class="v11-chips" id="eye-vals"></div>
        <div class="eye-swatches" id="eye-hist"></div>
      </div>
    </div>`;
  stackList.appendChild(card);

  const cv = $('#eye-loupe');
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;
  const freezeBtn = $('#eye-freeze');
  const closeBtn = $('#eye-close');
  const valsBox = $('#eye-vals');
  const histBox = $('#eye-hist');

  const drawHist = () => {
    histBox.innerHTML = '';
    for (const hx of v11State.eyeHistory) {
      const s = document.createElement('button');
      s.className = 'eye-sw';
      s.style.background = hx;
      s.title = 'Copy ' + hx;
      s.addEventListener('click', () => { B.copy(hx); Q.flash('Copied ' + hx); });
      histBox.appendChild(s);
    }
  };
  v11State.eyeRefreshHist = drawHist;
  drawHist();

  const paintSample = (d) => {
    if (!d || !d.ok || !Array.isArray(d.grid) || d.grid.length < 363) return;
    v11State.eyeLast = d;
    g.clearRect(0, 0, 110, 110);
    for (let y = 0; y < 11; y++) {
      for (let x = 0; x < 11; x++) {
        const idx = (y * 11 + x) * 3;
        g.fillStyle = `rgb(${d.grid[idx]},${d.grid[idx + 1]},${d.grid[idx + 2]})`;
        g.fillRect(x * 10, y * 10, 10, 10);
      }
    }
    // Draw outer reticle around center pixel (5,5) without tinting pixel (5,5) itself
    g.strokeStyle = 'rgba(0,0,0,0.65)';
    g.lineWidth = 2;
    g.strokeRect(49, 49, 12, 12);
    g.strokeStyle = 'rgba(255,255,255,0.95)';
    g.lineWidth = 1;
    g.strokeRect(49.5, 49.5, 11, 11);

    valsBox.innerHTML = '';
    for (const [lbl, val] of [['HEX', d.hex], ['RGB', d.rgb], ['OKLCH', d.oklch]]) {
      const b = document.createElement('button');
      b.className = 'v11-chip';
      b.textContent = val;
      b.title = `Copy ${lbl}`;
      b.addEventListener('click', () => {
        saveEyeHistory(d.hex);
        drawHist();
        B.copy(val);
        Q.flash('Copied ' + val);
      });
      valsBox.appendChild(b);
    }
  };

  freezeBtn.addEventListener('click', toggleEyedropFreeze);
  closeBtn.addEventListener('click', () => {
    stopEyedrop();
    st.holdUntil = 0;
    st.manual = null;
    Q.setStack(false);
  });

  B.setEyedropActive(true);
  v11State.eyeTimer = setInterval(async () => {
    if (!st.stackOpen || st.stackKind !== 'eyedrop') { stopEyedrop(); return; }
    if (v11State.eyeFrozen || v11State.eyeInFlight) return;
    v11State.eyeInFlight = true;
    try {
      const sample = await B.eyedropSample();
      if (!st.stackOpen || st.stackKind !== 'eyedrop' || v11State.eyeFrozen) return;
      paintSample(sample);
    } finally {
      v11State.eyeInFlight = false;
    }
  }, 55);
}

async function shelfConvertToWebp(path) {
  const res = await B.shelfReadB64(path);
  if (!res || !res.ok || !res.b64) { Q.flash(res?.error || 'Could not read image'); return; }
  const img = new Image();
  img.onload = async () => {
    const c = document.createElement('canvas');
    c.width = img.naturalWidth || img.width;
    c.height = img.naturalHeight || img.height;
    c.getContext('2d').drawImage(img, 0, 0);
    const stem = (res.name || 'image').replace(/\.[^.]+$/, '');
    const blob = await new Promise((resolve) => c.toBlob(resolve, 'image/webp', 0.88));
    if (!blob) { Q.flash('WebP unsupported'); return; }
    const buf = await blob.arrayBuffer();
    const list = await B.shelfAddData(`${stem}.webp`, 'image/webp', buf);
    if (Array.isArray(list)) { Q.setShelf(list); Q.flash(`Saved ${stem}.webp`); }
    else Q.flash('Failed to save WebP');
  };
  img.onerror = () => Q.flash('Unsupported image');
  img.src = `data:${res.mime || 'image/png'};base64,${res.b64}`;
}

function renderShelfActions() {
  if (!st.shelf || !st.shelf.length) return;
  const bar = document.createElement('div');
  bar.className = 'shelf-acts';
  const latestImg = [...st.shelf].reverse().find((f) => /\.(png|jpe?g|webp|bmp|gif)$/i.test(f.name || ''));
  const mk = (txt, fn, dis) => {
    const b = document.createElement('button');
    b.className = 'v11-chip';
    b.style.height = '22px';
    b.textContent = txt;
    b.disabled = !!dis;
    b.addEventListener('click', fn);
    return b;
  };
  const refreshShelf = async () => {
    try {
      const next = await B.shelfGet();
      if (Array.isArray(next)) Q.setShelf(next);
    } catch {}
  };
  if (latestImg) {
    bar.append(
      mk('→ WebP', () => shelfConvertToWebp(latestImg.path)),
      mk('→ PNG', async () => {
        const r = await B.shelfConvert(latestImg.path, 'png');
        if (r.ok) await refreshShelf();
        Q.flash(r.ok ? `Saved ${r.name}` : (r.error || 'Failed'));
      }),
      mk('→ JPG', async () => {
        const r = await B.shelfConvert(latestImg.path, 'jpg');
        if (r.ok) await refreshShelf();
        Q.flash(r.ok ? `Saved ${r.name}` : (r.error || 'Failed'));
      }),
    );
  } else {
    const sp = document.createElement('span');
    sp.className = 'v11-sub';
    sp.textContent = `${st.shelf.length} files held`;
    bar.appendChild(sp);
  }
  bar.append(mk('→ ZIP', async () => {
    const r = await B.shelfZip();
    if (r.ok) await refreshShelf();
    Q.flash(r.ok ? `Bundled ${r.count} files into ZIP` : (r.error || 'ZIP failed'));
  }));
  stackList.appendChild(bar);
}

// ================================================================ PILLAR 6: TRAY STUDIO PINNING & WIRE-UP
function applyPinnedTools() {
  const btns = document.querySelectorAll('[data-view="tools"] [data-tool]');
  let order = 0;
  btns.forEach((el) => {
    const id = el.dataset.tool;
    const pinned = v11State.pinnedTools.has(id);
    el.classList.toggle('hidden', !pinned);
    if (pinned) {
      el.style.setProperty('--ti', String(order++));
    }
  });
}

// Wire new tray buttons
const wire = (id, fn) => { const el = $(id); if (el) el.addEventListener('click', (e) => { e.stopPropagation(); Q.sfx.tick(); fn(); }); };
wire('#t-cmd', openCmdBar);
wire('#t-deck', () => { st.holdUntil = Date.now() + 9000; Q.setStack(!(st.stackOpen && st.stackKind === 'deck'), 'deck'); });
wire('#t-mixer', () => { st.holdUntil = Date.now() + 9000; Q.setStack(!(st.stackOpen && st.stackKind === 'mixer'), 'mixer'); });
wire('#t-eyedrop', () => { st.holdUntil = Date.now() + 12000; Q.setStack(!(st.stackOpen && st.stackKind === 'eyedrop'), 'eyedrop'); });
wire('#t-mirror', () => { st.holdUntil = Date.now() + 12000; Q.setStack(!(st.stackOpen && st.stackKind === 'mirror'), 'mirror'); });

// Wire OTP button on Notification Pill
const otpBtn = $('#n-otp');
if (otpBtn) {
  otpBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const code = otpBtn.dataset.code;
    if (!code) return;
    B.copy(code);
    triggerCopySpark('2FA Copied: ' + code);
    otpBtn.classList.add('hidden');
  });
}

// ================================================================ REGISTER window.__v11 HOOKS
window.__v11 = {
  state: v11State,
  openCmdBar,
  closeCmdBar,
  runCmdAction,
  executeCmdItem,
  saveSnippets,
  batRadar: triggerBatRadar,
  batSonar: triggerBatSonar,
  batGlint: triggerBatGlint,
  batSurge: triggerBatSurge,
  applyPinnedTools,
  onSettings(s) {
    if (Array.isArray(s.pinnedTools)) {
      v11State.pinnedTools = new Set(s.pinnedTools);
    }
    if (Array.isArray(s.snippets)) {
      v11State.snippets = cleanSnippets(s.snippets);
      if (st.force === 'cmd') updateCmdSuggestions(cmIn ? cmIn.value : '');
    }
    applyPinnedTools();
  },
  afterRenderSettings(tab, pane, s) {
    if (tab !== 'tools') return;
    const wrap = document.createElement('div');
    wrap.className = 'srow tall';
    wrap.innerHTML = '<div class="lbl"><b>Pin tools to hover tray</b><span>Hide unused icons to keep the pill ultra-clean</span></div>';
    const chips = document.createElement('div');
    chips.className = 'v11-chips';
    for (const [id, label] of ALL_PINNABLE_TOOLS) {
      const b = document.createElement('button');
      b.className = 'v11-chip' + (v11State.pinnedTools.has(id) ? ' on' : '');
      b.style.height = '22px';
      b.textContent = label.split(' (')[0];
      b.addEventListener('click', () => {
        if (v11State.pinnedTools.has(id)) {
          if (id === 'settings') return; // keep settings accessible
          v11State.pinnedTools.delete(id);
        } else {
          v11State.pinnedTools.add(id);
        }
        const nextArr = [...v11State.pinnedTools];
        applyPinnedTools();
        B.setSetting('pinnedTools', nextArr);
      });
      chips.appendChild(b);
    }
    wrap.appendChild(chips);
    pane.appendChild(wrap);

    // Quick Snippets Manager (;key in Command Bar)
    const sw = document.createElement('div');
    sw.className = 'srow tall';
    sw.innerHTML = '<div class="lbl"><b>Quick Snippets (;key)</b><span>تایپ ; در Command Bar یا افزودن با ;add</span></div>';
    const form = document.createElement('div');
    form.className = 'snip-form';
    const kIn = document.createElement('input');
    kIn.className = 'snip-in key';
    kIn.maxLength = 24;
    kIn.placeholder = 'نام (mail)';
    const vIn = document.createElement('input');
    vIn.className = 'snip-in val';
    vIn.dir = 'auto';
    vIn.placeholder = 'متن آماده برای کپی سریع...';
    const addB = document.createElement('button');
    addB.className = 'go';
    addB.textContent = 'Add';
    for (const inp of [kIn, vIn]) {
      inp.addEventListener('pointerdown', () => Q.holdKeys(() => inp.focus()));
      inp.addEventListener('focus', () => Q.holdKeys());
    }
    const doAdd = () => {
      const sk = kIn.value.trim().replace(/^;+/, '').toLowerCase();
      const sv = vIn.value.trim();
      if (!sk || /\s/.test(sk) || !sv) return;
      const next = [{ key: sk, text: sv }, ...(v11State.snippets || []).filter((x) => x.key !== sk)];
      saveSnippets(next);
      Q.sfx.tick();
      Q.renderStack();
    };
    addB.addEventListener('click', doAdd);
    vIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); doAdd(); } });
    form.append(kIn, vIn, addB);
    sw.appendChild(form);

    const listEl = document.createElement('div');
    listEl.className = 'snip-list';
    for (const item of (v11State.snippets || [])) {
      const r = document.createElement('div');
      r.className = 'snip-row';
      const kb = document.createElement('span');
      kb.className = 'snip-key';
      kb.textContent = ';' + item.key;
      const vt = document.createElement('span');
      vt.className = 'snip-val';
      vt.dir = 'auto';
      vt.textContent = item.text;
      vt.title = 'Click to copy';
      vt.style.cursor = 'pointer';
      vt.addEventListener('click', () => { B.copy(item.text); triggerCopySpark('کپی شد: ;' + item.key); });
      const db = document.createElement('button');
      db.className = 'snip-del';
      db.title = 'Remove snippet';
      db.textContent = '×';
      db.addEventListener('click', () => {
        saveSnippets((v11State.snippets || []).filter((x) => x.key !== item.key));
        Q.renderStack();
      });
      r.append(kb, vt, db);
      listEl.appendChild(r);
    }
    sw.appendChild(listEl);
    pane.appendChild(sw);
  },
  onNotif(n) {
    if (st.skin === 'batman') { triggerBatRadar(); triggerBatSonar(); }
  },
  onShowNotif(n) {
    if (!otpBtn) return;
    if (n && n.otp) {
      otpBtn.dataset.code = n.otp;
      otpBtn.setAttribute('dir', 'auto');
      otpBtn.textContent = 'کپی ' + n.otp;
      otpBtn.classList.remove('hidden');
    } else {
      otpBtn.classList.add('hidden');
    }
  },
  onHotkey(what) {
    if (what === 'cmd-bar') openCmdBar();
    else if (what === 'eyedrop-freeze') { if (st.stackOpen && st.stackKind === 'eyedrop') toggleEyedropFreeze(); }
    else if (what === 'eyedrop-close') {
      if (st.stackOpen && st.stackKind === 'eyedrop') {
        stopEyedrop();
        st.holdUntil = 0;
        st.manual = null;
        Q.setStack(false);
      }
    }
  },
  onBtBatt(list) {
    if (!Array.isArray(list)) return;
    v11State.btBatts = list;
    for (const dev of list) {
      if (dev.percent <= 15 && !v11State.lowBattAlerted.has(dev.name)) {
        v11State.lowBattAlerted.add(dev.name);
        Q.showHud('bluetooth', `${dev.name} Low Battery`, `${dev.percent}% remaining`, 3200, 'amber pop');
      }
    }
  },
  renderShelfActions,
  renderStack(kind) {
    if (kind === 'media-card') { renderMediaCard(); return true; }
    if (kind === 'mixer') { renderMixer(); return true; }
    if (kind === 'deck') { renderDeck(); return true; }
    if (kind === 'eyedrop') { renderEyedrop(); return true; }
    if (kind === 'mirror') { renderMirror(); return true; }
    return false;
  },
  onSetStack(open, nextKind, wasOpen, prevKind) {
    if (prevKind === 'mirror' && (!open || nextKind !== 'mirror')) stopMirror();
    if (prevKind === 'eyedrop' && (!open || nextKind !== 'eyedrop')) stopEyedrop();
    if (prevKind === 'mixer' && (!open || nextKind !== 'mixer')) {
      for (const tid of mixerDebounce.values()) clearTimeout(tid);
      mixerDebounce.clear();
    }
    const map = { deck: '#t-deck', mixer: '#t-mixer', eyedrop: '#t-eyedrop', mirror: '#t-mirror' };
    for (const [k, sel] of Object.entries(map)) {
      const btn = $(sel);
      if (btn) btn.classList.toggle('active', open && nextKind === k);
    }
  },
  hasActiveFx() {
    const sideOn = !!(side && side.classList.contains('on'));
    if (sideOn !== v11State.sideWasOn) {
      v11State.sideWasOn = sideOn;
      v11State.sideAnimUntil = performance.now() + 520;
    }
    return !!(v11State.batSonarAt || !v11State.batSonarCleared || v11State.sdfDrawn || performance.now() < v11State.sideAnimUntil);
  },
  onFrame(t, dt, info) {
    drawSideLiquidBridge();
    drawBatSonarFrame(t);
    drawMirrorWaveform();
    // Live Media Card progress, elapsed time & inline lyrics sync (~8 Hz while open)
    if (st.stackOpen && st.stackKind === 'media-card' && t - v11State.lastMcSyncAt > 120) {
      v11State.lastMcSyncAt = t;
      const m = st.media || {};
      const pos = Q.mediaPos ? Q.mediaPos() : (m.pos || 0);
      const dur = Math.max(1, Number(m.dur) || 0);
      const tc = $('#mc-tcur');
      const fl = $('#mc-fill');
      if (tc && Q.fmtT) tc.textContent = Q.fmtT(pos);
      if (fl) fl.style.width = m.dur ? `${Math.min(100, (pos / dur) * 100).toFixed(1)}%` : '0%';
      const lbox = $('#mc-lyr');
      const lines = st.lyrics && Array.isArray(st.lyrics.synced) ? st.lyrics.synced : [];
      if (lbox && lines.length) {
        const idx = Math.max(0, st.lyricsIdx >= 0 ? st.lyricsIdx : 0);
        const spans = lbox.children;
        if (spans.length === 3) {
          spans[0].textContent = lines[idx - 1]?.text || ' ';
          spans[1].textContent = lines[idx]?.text || '♪';
          spans[2].textContent = lines[idx + 1]?.text || ' ';
        }
      }
    }
    // Beat-Reactive Prismatic Rim (cached write so DOM doesn't dirty on unchanged 0.000 at idle)
    const fx = st.settings?.fxLevel || 'cinema';
    const rim = (info.playing && fx !== 'minimal' && !(st.skin === 'batman' && !st.hover && Q.getCur() === 'idle'))
      ? Math.min(0.85, (info.bass || 0) * (fx === 'cinema' ? 1.15 : 0.72) + (info.energy || 0) * 0.25)
      : 0;
    const rimStr = rim.toFixed(3);
    if (rimStr !== v11State.lastRimOp) {
      v11State.lastRimOp = rimStr;
      document.documentElement.style.setProperty('--v11-rim-op', rimStr);
    }
  },
  smartExtra(text) {
    const t = text.trim();
    if (/^\d{10}$/.test(t)) {
      const n = Number(t);
      if (n >= 946684800 && n <= 4102444800) {
        const dt = new Date(n * 1000);
        const sh = new Intl.DateTimeFormat('fa-IR-u-ca-persian-nu-latn', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(dt);
        return { icon: 'cal', title: `${sh} (${dt.toISOString().slice(0, 10)})`, text: 'Smart Timestamp · click to copy', act: () => B.copy(sh) };
      }
    }
    const um = /^(-?\d+(?:\.\d+)?)\s*(°?[cf]|km|mi|kg|lb|lbs|px|gb|mb)$/i.exec(t);
    if (um) {
      const v = Number(um[1]), u = um[2].toLowerCase().replace('°', '');
      const convs = {
        f: `${((v - 32) * 5 / 9).toFixed(1)} °C`,
        c: `${(v * 9 / 5 + 32).toFixed(1)} °F`,
        km: `${(v * 0.621371).toFixed(2)} mi`,
        mi: `${(v / 0.621371).toFixed(2)} km`,
        kg: `${(v * 2.20462).toFixed(2)} lb`,
        lb: `${(v / 2.20462).toFixed(2)} kg`,
        lbs: `${(v / 2.20462).toFixed(2)} kg`,
        px: `${(v / 16).toFixed(3).replace(/\.?0+$/, '')} rem`,
        gb: `${Math.round(v * 1024)} MB`,
        mb: `${(v / 1024).toFixed(2)} GB`,
      };
      if (convs[u]) return { icon: 'calc', title: convs[u], text: 'Smart Unit · click to copy', act: () => B.copy(convs[u]) };
    }
    if (t.length >= 12 && t.length <= 160 && /^[A-Za-z0-9 ,.!?'":;\-()/%$’“”]+$/.test(t) && t.split(/\s+/).length >= 3) {
      return {
        icon: 'search',
        title: 'ترجمه به فارسی',
        text: t.slice(0, 36) + (t.length > 36 ? '…' : ''),
        tone: 'blue pop',
        act: async () => {
          const r = await B.cmdTranslate(t);
          if (r && r.ok) { B.copy(r.translated); Q.showHud('search', 'ترجمه و کپی شد', r.translated, 3600, 'green pop'); }
          else Q.flash(r?.error || 'Offline');
        },
      };
    }
    return null;
  },
};

applyPinnedTools();
setupCardSheen(stackList);
setupCardSheen(cmdDrop);
})();
