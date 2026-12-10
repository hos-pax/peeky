/* Peeky v11.3 — 2D/WebGL2 Visual FX & Web Audio Engine */
(() => {
'use strict';
const Q = window.__qazi;
const _ = Q._;
const { $, island, glow, face, st, pillBox, clamp, wakeVisuals } = Q;

const DEFAULT_PAL = ['#1f0e6b', '#33199a', '#4c2cbf'];     // dark violet night sky (deep enough that white text stays easy to read)
// Skins: animated surfaces the pill can wear. At rest they move slowly; with music they react to the sound.
const THEMES = {
  liquid: { name: 'Liquid Glass', pal: ['#38bdf8', '#818cf8', '#e879f9'] },
  'obsidian-gold': { name: 'Obsidian Gold', pal: ['#f5c56b', '#d4a039', '#fef0c7'] },
  'liquid-frost': { name: 'Liquid Frost', pal: ['#e0f2fe', '#7dd3fc', '#ffffff'] },
  'gotham-carbon': { name: 'Gotham Carbon', pal: ['#38bdf8', '#64748b', '#94a3b8'] },
  batman: { name: 'Armored Batman', pal: ['#475569', '#93c5fd', '#e0f2fe'] },
  nebula: { name: 'Nebula', pal: ['#7a1fd1', '#c0269a', '#ff4f9a'] },
  crystal: { name: 'Sapphire', pal: ['#2b36d9', '#5a48f0', '#9a6bff'] },
  ember: { name: 'Ember', pal: ['#a8081d', '#dc1230', '#ff4a3d'] },
  reactor: { name: 'Reactor', pal: ['#2f8f12', '#6fd61f', '#b6ff3a'] },
  venom: { name: 'Venom', pal: ['#3a3d47', '#8a8f9c', '#e6eaf2'] },
  aurora: { name: 'Aurora', pal: ['#0f8f6a', '#22c7c0', '#7a5cff'] },
  neon: { name: 'Neon edge', pal: ['#7a55f0', '#22d3ee', '#ff4fd8'] },
  cloud: { name: 'Storm cloud', pal: ['#7f93b3', '#b9c8e0', '#ffffff'] },
  water: { name: 'Water', pal: ['#0b5fd6', '#1aa6e8', '#5fe0e6'] },
  lava: { name: 'Lava', pal: ['#e02a0c', '#ff7a18', '#ffd24a'] },
  ice: { name: 'Ice', pal: ['#5aa9e6', '#9fd3f7', '#e9f6ff'] },
};
const palette = DEFAULT_PAL;
// lookNow & lookDrawn live on Q._
const cachedThemeCols = { c1: palette[0], c2: palette[1], c3: palette[2], lyr1: '#6a45ff', lyr2: '#9466ff', lyr3: '#c08cff', fx1: '#38bdf8', fx2: '#818cf8', fx3: '#f472b6' };
function applyPal() {       // the accent colours (glow, switches) follow whatever the pill is wearing
  const p = THEMES[_.lookNow] ? THEMES[_.lookNow].pal : THEMES[st.skin] ? THEMES[st.skin].pal : palette;
  cachedThemeCols.c1 = p[0]; cachedThemeCols.c2 = p[1]; cachedThemeCols.c3 = p[2];
  const r = document.documentElement.style;
  r.setProperty('--c1', p[0]); r.setProperty('--c2', p[1]); r.setProperty('--c3', p[2]);
}

// ------------------------------------------------------------ audio analysis (system loopback)
const NB = 24;
const levels = new Float32Array(NB);
let heard = null, heardAt = 0;
// the Rust side listens to what the speakers play and sends 24 band levels about 40 times a second
window.qazi.onLevels((list) => { heard = list; heardAt = performance.now(); });
function sampleLevels(t, playing) {
  if (st.fakeLevels) { heard = Array.from({ length: NB }, (_, i) => st.fakeLevels * (0.5 + 0.5 * Math.sin(t * 0.006 + i * 1.3))); heardAt = t; }     // debug: pretend there is sound
  if (playing && heard && t - heardAt < 400) {
    for (let i = 0; i < NB; i++) { const v = heard[i] || 0; levels[i] += (v - levels[i]) * (v > levels[i] ? 0.55 : 0.16); }
  } else {
    for (let i = 0; i < NB; i++) levels[i] *= 0.9;
  }
  let b = 0, e = 0;
  for (let i = 0; i < 4; i++) b += levels[i];
  for (let i = 0; i < NB; i++) e += levels[i];
  _.bass += (clamp(b / 4, 0, 1) - _.bass) * 0.5; _.bassSlow += (_.bass - _.bassSlow) * 0.04; _.energy = e / NB;
}

// ------------------------------------------------------------ the night sky: gradient, drifting lights, twinkling stars
const SKY_W = 980, SKY_H = 36;
const sky = $('#sky'), skyG = sky.getContext('2d');
function sizeSky() {
  const dpr = window.devicePixelRatio || 1;
  sky.width = Math.round(SKY_W * dpr); sky.height = Math.round(SKY_H * dpr);
  skyG.setTransform(dpr, 0, 0, dpr, 0, 0);
}
sizeSky(); window.addEventListener('resize', sizeSky);
const stars = Array.from({ length: 72 }, (_, i) => ({
  x: Math.random() * SKY_W, y: 3 + Math.random() * (SKY_H - 6),
  r: 0.45 + Math.random() * 0.75, ph: Math.random() * 6.28, sp: 0.8 + Math.random() * 2.6,
  drift: 1.5 + Math.random() * 5, band: 2 + Math.floor(Math.random() * (NB - 4)), big: i % 9 === 0,
}));
const shooting = [];
let lastShot = 0;
function sparkle(g, x, y, R) {          // four-point star with pinched sides
  g.beginPath();
  g.moveTo(x, y - R); g.quadraticCurveTo(x, y, x + R, y); g.quadraticCurveTo(x, y, x, y + R);
  g.quadraticCurveTo(x, y, x - R, y); g.quadraticCurveTo(x, y, x, y - R); g.fill();
}
// stars: each listens to its own slice of the spectrum
function drawStars(g, t, dt, x0, x1, W, A, every) {
  g.fillStyle = '#fff';
  const n = Math.min(stars.length, Math.round(W / 7.5));
  for (let i = 0; i < n; i += every) {
    const s = stars[i];
    s.x -= s.drift * dt * (1 + _.energy * 3);
    if (s.x < x0 - 4) { s.x = x1 + 4; s.y = 3 + Math.random() * (SKY_H - 6); }
    else if (s.x > x1 + 4) s.x = x0 + Math.random() * W;
    const lv = levels[s.band], tw = 0.5 + 0.5 * Math.sin(t * 0.001 * s.sp + s.ph);
    g.globalAlpha = A * clamp((0.3 + 0.7 * tw) * (0.4 + lv * 1.6), 0, 1);
    if (s.big) sparkle(g, s.x, s.y, Math.min(5.5, s.r * (2.6 + lv * 3 + _.bass * 1.2)));   // capped so text stays readable
    else { g.beginPath(); g.arc(s.x, s.y, s.r * (0.85 + lv * 0.9), 0, 6.283); g.fill(); }
  }
}
// the night sky: smoked translucent glass gradient, soft lights, stars, shooting star on a beat
function paintSky(g, t, dt, x0, x1, W, A) {
  const grad = g.createLinearGradient(x0, 0, x1, SKY_H);
  grad.addColorStop(0, palette[0]); grad.addColorStop(0.55, palette[1]); grad.addColorStop(1, palette[2]);
  g.globalAlpha = A * clamp(0.68 + _.bass * 0.22, 0.65, 0.88); g.fillStyle = grad; g.fillRect(x0, 0, W, SKY_H);

  g.globalCompositeOperation = 'lighter';
  // soft lights that sway and swell with the music (kept faint: three of them on top of each other must not wash the pill out)
  for (let i = 0; i < 3; i++) {
    const v = (levels[i * 7 + 1] + levels[i * 7 + 3] + levels[i * 7 + 5]) / 3;
    const cx = x0 + (0.5 + 0.5 * Math.sin(t * 0.0006 * (1 + i * 0.37) + i * 2.1)) * W;
    const cy = SKY_H / 2 + Math.cos(t * 0.0009 + i * 1.7) * 9, rad = 20 + v * 44;
    const rg = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
    rg.addColorStop(0, `rgba(255,255,255,${clamp(0.03 + v * 0.17, 0, 0.2).toFixed(3)})`); rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.globalAlpha = A; g.fillStyle = rg; g.fillRect(cx - rad, 0, rad * 2, SKY_H);
  }
  drawStars(g, t, dt, x0, x1, W, A, 1);
  if (_.bass - _.bassSlow > 0.14 && t - lastShot > 1500) {
    lastShot = t;
    shooting.push({ x: x0 + Math.random() * W * 0.6, y: -2, vx: 170 + Math.random() * 90, vy: 62, life: 0 });
  }
  for (let i = shooting.length - 1; i >= 0; i--) {
    const s = shooting[i];
    s.life += dt; s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.life > 0.6 || s.y > SKY_H + 6) { shooting.splice(i, 1); continue; }
    const tx = s.x - s.vx * 0.11, ty = s.y - s.vy * 0.11;
    const lg = g.createLinearGradient(s.x, s.y, tx, ty);
    lg.addColorStop(0, 'rgba(255,255,255,.95)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
    g.globalAlpha = A * clamp(1 - s.life / 0.6, 0, 1);
    g.strokeStyle = lg; g.lineWidth = 1.4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(tx, ty); g.stroke();
  }
}

// ---- skins. Smoked translucent liquid camo (dark ~55% glass with glowing veins; computes only active pill width)
const FW = SKY_W / 2, FH = SKY_H / 2;
const fcan = document.createElement('canvas'); fcan.width = FW; fcan.height = FH;
const fctx = fcan.getContext('2d'), fimg = fctx.createImageData(FW, FH);
const LIQ = {
  reactor: { bg: [3, 5, 4], lo: [36, 140, 10], hi: [165, 255, 55], spec: [235, 255, 200], thr: 0.8, speed: 1 },
  ember: { bg: [12, 2, 4], lo: [150, 8, 22], hi: [255, 52, 40], spec: [255, 200, 170], thr: 0.78, speed: 1 },
  crystal: { bg: [9, 8, 46], lo: [44, 48, 205], hi: [140, 105, 255], spec: [236, 232, 255], thr: 0.45, speed: 0.8 },
  venom: { bg: [4, 5, 8], lo: [20, 22, 30], hi: [56, 62, 76], spec: [185, 195, 215], thr: 0.62, speed: 0.55 },
};
function paintLiquid(g, t, x0, x1, W, A, P) {
  const d = fimg.data, tt = t * 0.0006 * P.speed, scroll = t * 0.021 * P.speed;
  const c0 = Math.max(0, Math.floor(x0 / 2) - 1), c1 = Math.min(FW, Math.ceil(x1 / 2) + 1), cw = Math.max(1, c1 - c0);
  const flood = _.energy * 0.9 + _.bass * 0.22, bg = P.bg, lo = P.lo, hi = P.hi, sp = P.spec;
  for (let x = c0; x < c1; x++) {
    const u = (x * 2 + scroll) / 23;
    const thr = Math.max(0.02, P.thr - flood - levels[clamp(Math.floor((x * 2 - x0) / W * NB), 0, NB - 1)] * 0.45);
    for (let y = 0; y < FH; y++) {
      const v = y * 2 / 12;
      const n = 0.6 * Math.sin(u * 2 + 1.7 * Math.sin(v * 2.6 + u * 0.7 + tt * 0.7)) + 0.4 * Math.sin(v * 3.1 - u * 1.1 + 1.3 * Math.sin(u * 1.9 - tt * 0.5));
      const fill = clamp((n - thr) / 0.16, 0, 1);                              // inside a pool of colour
      const vein = 1 - Math.min(1, Math.abs(n - thr + 0.4) / 0.055);           // a hairline some way outside it
      const k = Math.max(fill, vein * 0.85), h = fill * fill, s = clamp((n - thr - 0.3) / 0.12, 0, 1) * 0.7;
      const i = (y * FW + x) * 4;
      for (let c = 0; c < 3; c++) {
        let val = bg[c] + (lo[c] - bg[c]) * k; val += (hi[c] - val) * h; val += (sp[c] - val) * s;
        d[i + c] = val;
      }
      d[i + 3] = Math.round(clamp(165 + k * 50 + h * 26 + s * 14, 158, 245));
    }
  }
  fctx.putImageData(fimg, 0, 0, c0, 0, cw, FH);
  g.globalAlpha = A; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(fcan, c0, 0, cw, FH, c0 * 2, 0, cw * 2, SKY_H);
}
const PAINT = {
  sky: paintSky,
  liquid() {},
  'obsidian-gold'(g, t, dt, x0, x1, W, A) {
    const gr = g.createLinearGradient(x0, 0, x0 + W, SKY_H);
    gr.addColorStop(0, '#070605'); gr.addColorStop(0.5, '#17120a'); gr.addColorStop(1, '#090704');
    g.globalAlpha = A * 0.94; g.fillStyle = gr; g.fillRect(x0, 0, W, SKY_H);
    const sx = x0 + ((Math.sin(t * 0.00055) * 0.5 + 0.5) * W);
    const sg = g.createRadialGradient(sx, 10, 2, sx, 16, Math.max(44, W * 0.28));
    sg.addColorStop(0, `rgba(245, 197, 107, ${(0.18 + _.bass * 0.24).toFixed(3)})`);
    sg.addColorStop(0.55, `rgba(212, 160, 57, ${(0.07 + _.energy * 0.12).toFixed(3)})`);
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sg; g.fillRect(x0, 0, W, SKY_H);
  },
  'liquid-frost'(g, t, dt, x0, x1, W, A) {
    const gr = g.createLinearGradient(x0, 0, x0, SKY_H);
    gr.addColorStop(0, 'rgba(224, 242, 254, 0.34)');
    gr.addColorStop(0.5, 'rgba(186, 230, 253, 0.20)');
    gr.addColorStop(1, 'rgba(125, 211, 252, 0.28)');
    g.globalAlpha = A; g.fillStyle = gr; g.fillRect(x0, 0, W, SKY_H);
    const sx = x0 + ((Math.cos(t * 0.0005) * 0.5 + 0.5) * W);
    const sheen = g.createRadialGradient(sx, 6, 2, sx, 14, Math.max(46, W * 0.32));
    sheen.addColorStop(0, `rgba(255, 255, 255, ${(0.28 + _.bass * 0.22).toFixed(3)})`);
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
    g.fillStyle = sheen; g.fillRect(x0, 0, W, SKY_H);
  },
  'gotham-carbon'(g, t, dt, x0, x1, W, A) {
    const gr = g.createLinearGradient(x0, 0, x0 + W, SKY_H);
    gr.addColorStop(0, '#04060a'); gr.addColorStop(0.5, '#0b1220'); gr.addColorStop(1, '#04060a');
    g.globalAlpha = A * 0.94; g.fillStyle = gr; g.fillRect(x0, 0, W, SKY_H);
    g.fillStyle = 'rgba(148, 163, 184, 0.08)';
    for (let y = 3; y < SKY_H; y += 4) {
      for (let x = x0 + ((y % 8 === 3) ? 2 : 5); x < x0 + W; x += 6) g.fillRect(x, y, 1.4, 1.4);
    }
    const px = x0 + ((Math.sin(t * 0.0008) * 0.5 + 0.5) * W);
    const rim = g.createRadialGradient(px, 14, 1, px, 16, Math.max(42, W * 0.25));
    rim.addColorStop(0, `rgba(56, 189, 248, ${(0.14 + _.bass * 0.24).toFixed(3)})`);
    rim.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rim; g.fillRect(x0, 0, W, SKY_H);
  },
  // a rich dark frosted galaxy: clouds of magenta and violet drifting over ~72% frosted glass
  nebula(g, t, dt, x0, x1, W, A) {
    g.globalAlpha = A; g.fillStyle = 'rgba(8, 4, 15, 0.72)'; g.fillRect(x0, 0, W, SKY_H);
    g.globalCompositeOperation = 'lighter';
    const C = ['255,45,150', '130,60,255', '60,80,230', '255,90,200', '170,40,220'];
    for (let i = 0; i < 5; i++) {
      const v = (levels[2 + i * 4] + levels[3 + i * 4]) / 2;
      const span = W + 120, cx = x0 - 60 + ((((i * 0.2 * span - t * 0.012 * (1 + i * 0.13)) % span) + span) % span);
      const cy = SKY_H / 2 + Math.cos(t * 0.0006 + i * 2.3) * 10, rad = 26 + v * 40 + (i % 2) * 10;
      const rg = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
      rg.addColorStop(0, `rgba(${C[i]},${clamp(0.34 + v * 0.36, 0, 0.62).toFixed(3)})`); rg.addColorStop(1, `rgba(${C[i]},0)`);
      g.globalAlpha = A; g.fillStyle = rg; g.fillRect(cx - rad, 0, rad * 2, SKY_H);
    }
    drawStars(g, t, dt, x0, x1, W, A * 0.85, 2);
  },
  // northern lights: green, teal and violet curtains dancing smoothly
  aurora(g, t, dt, x0, x1, W, A) {
    g.globalAlpha = A; g.fillStyle = '#040a14'; g.fillRect(x0, 0, W, SKY_H);
    g.globalCompositeOperation = 'lighter';
    const C = ['60,255,170', '40,200,255', '150,90,255'], s = t * 0.001;
    for (let b = 0; b < 3; b++) {
      for (let x = 0; x < W; x += 8) {
        const k = x * 0.012 + b * 1.7, lv = bandAt(x0 + x, x0, W);
        const top = 3 + 5 * Math.sin(k * 2.1 + s * (0.5 + b * 0.13)) + 3 * Math.sin(k * 5.3 - s * 0.9);
        const len = 20 + 9 * Math.sin(k * 3.1 + s * 0.7 + b) + lv * 14;
        const a = clamp(0.13 + 0.13 * (0.5 + 0.5 * Math.sin(k * 4 + s * 1.3)) + lv * 0.2, 0, 0.5);
        const gr = g.createLinearGradient(0, top, 0, top + len);
        gr.addColorStop(0, `rgba(${C[b]},0)`); gr.addColorStop(0.3, `rgba(${C[b]},${a.toFixed(3)})`); gr.addColorStop(1, `rgba(${C[b]},0)`);
        g.globalAlpha = A; g.fillStyle = gr; g.fillRect(x0 + x, top, 8, len);
      }
    }
    drawStars(g, t, dt, x0, x1, W, A * 0.55, 3);
  },
  // Matte Stealth Obsidian Batcomputer HUD (Open State): subtle embossed bat silhouette + neutral graphite armor
  batman(g, t, dt, x0, x1, W, A) {
    const gr = g.createLinearGradient(x0, 0, x0 + W, SKY_H);
    gr.addColorStop(0, '#020305');
    gr.addColorStop(0.24, '#07090f');
    gr.addColorStop(0.5, '#0e131e');
    gr.addColorStop(0.76, '#06080d');
    gr.addColorStop(1, '#020305');
    g.globalAlpha = A;
    g.fillStyle = gr;
    g.fillRect(x0, 0, W, SKY_H);

    // Subtle matte carbon micro-dots
    g.fillStyle = 'rgba(203, 213, 225, 0.05)';
    for (let y = 3; y < SKY_H; y += 5) {
      for (let x = x0 + ((y % 10 === 3) ? 3 : 6); x < x0 + W; x += 7) g.fillRect(x, y, 1.3, 1.3);
    }

    // Sleek stealth embossed Bat-Emblem in center background
    if (W > 130) {
      const cx = x0 + W * 0.5, cy = SKY_H * 0.52, s = Math.min(1.26, W / 230) * (1 + _.bass * 0.07);
      g.save();
      g.translate(cx, cy);
      g.scale(s, s);
      g.beginPath();
      g.moveTo(0, -8);
      g.lineTo(3, -12); g.lineTo(5, -6);
      g.bezierCurveTo(10, -6, 18, -11, 28, -9);
      g.bezierCurveTo(22, -3, 21, 2, 23, 5);
      g.quadraticCurveTo(14, 2, 10, 8);
      g.quadraticCurveTo(5, 4, 0, 11);
      g.quadraticCurveTo(-5, 4, -10, 8);
      g.quadraticCurveTo(-14, 2, -23, 5);
      g.bezierCurveTo(-21, 2, -22, -3, -28, -9);
      g.bezierCurveTo(-18, -11, -10, -6, -5, -6);
      g.lineTo(-3, -12);
      g.closePath();
      const logoAlpha = 0.14 + _.bass * 0.14 + _.energy * 0.06;
      g.fillStyle = `rgba(226, 232, 240, ${clamp(logoAlpha, 0.14, 0.30).toFixed(3)})`;
      g.fill();
      g.strokeStyle = `rgba(148, 163, 184, ${clamp(0.18 + _.bass * 0.20, 0.18, 0.42).toFixed(3)})`;
      g.lineWidth = 0.8;
      g.stroke();
      g.restore();
    }

    // Fine Gotham night rain
    const rainSpd = 0.058 + (_.energy * 0.05);
    const colsCount = Math.max(14, Math.floor(W / 16));
    g.strokeStyle = 'rgba(203, 213, 225, 0.14)';
    g.lineWidth = 0.9;
    g.beginPath();
    for (let i = 0; i < colsCount; i++) {
      const seed = (i * 0.6180339) % 1;
      const py = (((t * rainSpd * (0.85 + seed * 0.45) + i * 19) % (SKY_H + 14)) - 10);
      const px = x0 + 8 + seed * (W - 16);
      g.moveTo(px, py);
      g.lineTo(px - 3.2, py + 8);
    }
    g.stroke();

    // Subtle moonlight sweep beam
    const sweepX = x0 + ((Math.sin(t * 0.0007) * 0.5 + 0.5) * W);
    const sheen = g.createRadialGradient(sweepX, 8, 2, sweepX, 16, Math.max(54, W * 0.28));
    const glowAmt = 0.08 + _.bass * 0.16 + _.energy * 0.10;
    sheen.addColorStop(0, `rgba(226, 232, 240, ${clamp(glowAmt, 0.08, 0.26).toFixed(3)})`);
    sheen.addColorStop(0.5, `rgba(148, 163, 184, ${(glowAmt * 0.35).toFixed(3)})`);
    sheen.addColorStop(1, 'rgba(3, 4, 7, 0)');
    g.fillStyle = sheen;
    g.fillRect(x0, 0, W, SKY_H);
  },
};
for (const k of Object.keys(LIQ)) PAINT[k] = (g, t, dt, x0, x1, W, A) => paintLiquid(g, t, x0, x1, W, A, LIQ[k]);

// ---- scenes: skins that are a small picture of something rather than a pattern
const bandAt = (x, x0, W) => levels[clamp(Math.floor((x - x0) / W * NB), 0, NB - 1)];
let storm = 0, strike = 0;                  // the cloud: 0 = white fair-weather cloud, 1 = thundercloud; flash = lightning just struck
const cloudRGB = () => [244, 247, 251].map((v, i) => Math.round(clamp(v + ([50, 56, 68][i] - v) * storm + strike * 95 * storm, 0, 255)));
// a white cloud; when music plays it darkens into a thundercloud (the puffs, rain and lightning are drawn by drawCloud)
PAINT.cloud = (g, t, dt, x0, x1, W, A) => {
  const cr = cloudRGB();
  g.globalAlpha = A; g.fillStyle = `rgba(${cr[0]},${cr[1]},${cr[2]},0.76)`; g.fillRect(x0, 0, W, SKY_H);
  for (let i = 0; i < 5; i++) {        // soft light and shade drifting through it
    const span = W + 100, cx = x0 - 50 + ((((i * 0.2 * span - t * 0.009 * (1 + i * 0.17)) % span) + span) % span), cy = 8 + (i % 3) * 10, rad = 22 + (i % 2) * 12;
    const dark = i % 2 === 1, rg = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
    const col = dark ? '20,26,40' : '255,255,255', a = dark ? 0.08 + storm * 0.28 : 0.45 - storm * 0.34;
    rg.addColorStop(0, `rgba(${col},${a.toFixed(3)})`); rg.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = rg; g.fillRect(cx - rad, 0, rad * 2, SKY_H);
  }
  if (strike > 0.02) { g.globalAlpha = A * strike * 0.6; g.fillStyle = '#e4eeff'; g.fillRect(x0, 0, W, SKY_H); }
};
// Water, lava and ice change the body itself (see drawBody / drawIce); inside, the pill is painted to match.
const SCENE = {
  water: { stops: [[0.05, 'rgba(59,182,246,0.76)'], [0.46, 'rgba(15,92,201,0.78)'], [1, 'rgba(11,73,184,0.82)']], wob: 1.7, r: 4.6, len: 15, every: 1500, g: 520 },
  lava: { stops: [[0.08, 'rgba(20,5,4,0.74)'], [0.3, 'rgba(76,16,5,0.78)'], [0.44, 'rgba(226,74,14,0.82)'], [0.6, 'rgba(255,154,30,0.86)'], [1, 'rgba(255,210,74,0.88)']], wob: 1.2, r: 5.2, len: 11, every: 2400, g: 210 },
};
const ICE = [[0.08, 'rgba(244,251,255,0.76)'], [0.44, 'rgba(185,222,248,0.74)'], [0.62, 'rgba(143,200,240,0.76)'], [1, 'rgba(230,245,255,0.82)']];
function sceneGrad(g, stops, off) {          // one vertical gradient shared by the outside and the inside of the pill
  const gr = g.createLinearGradient(0, -off, 0, 96 - off);
  for (const [p, c] of stops) gr.addColorStop(p, c);
  return gr;
}
const drift = (g, t, x0, W, A, col, a, n) => {       // soft patches of light sliding one way
  for (let i = 0; i < n; i++) {
    const span = W + 100, cx = x0 - 50 + ((((i / n * span - t * 0.011 * (1 + i * 0.19)) % span) + span) % span), cy = 6 + (i % 3) * 9, rad = 16 + (i % 2) * 12;
    const rg = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
    rg.addColorStop(0, `rgba(${col},${a})`); rg.addColorStop(1, `rgba(${col},0)`);
    g.globalAlpha = A; g.fillStyle = rg; g.fillRect(cx - rad, 0, rad * 2, SKY_H);
  }
};
PAINT.water = (g, t, dt, x0, x1, W, A) => {
  g.globalAlpha = A; g.fillStyle = sceneGrad(g, SCENE.water.stops, 8); g.fillRect(x0, 0, W, SKY_H);
  drift(g, t, x0, W, A, '190,235,255', 0.2 + _.energy * 0.4, 5);
};
PAINT.lava = (g, t, dt, x0, x1, W, A) => {
  paintLiquid(g, t, x0, x1, W, A, LIQ.ember);                 // veins of fire moving under the crust
  g.globalAlpha = A * 0.55; g.fillStyle = sceneGrad(g, SCENE.lava.stops, 8); g.fillRect(x0, 0, W, SKY_H);
};
PAINT.ice = (g, t, dt, x0, x1, W, A) => {
  g.globalAlpha = A; g.fillStyle = sceneGrad(g, ICE, 8); g.fillRect(x0, 0, W, SKY_H);
  g.save(); g.transform(1, 0, -0.7, 1, 0, 0);                  // slanted streaks of sheen
  for (let i = 0; i < 4; i++) {
    const span = W + 160, x = x0 + ((((i * 0.27 * span + t * 0.02) % span) + span) % span);
    g.globalAlpha = A * 0.5; g.fillStyle = '#fff'; g.fillRect(x, -2, 3 + (i % 2) * 7, SKY_H + 4);
  }
  g.restore();
};
// Venom: the pill itself turns to black goo. Lumps crawl along its edge and now and then a tendril reaches out
// and snaps back (further on a beat). Drawn on a canvas behind the pill, melted together by an SVG filter.
const goo = $('#goo'), gooG = goo.getContext('2d');
const lumps = Array.from({ length: 44 }, (_, i) => ({ s: Math.random(), v: (0.006 + Math.random() * 0.012) * (Math.random() < 0.5 ? 1 : -1), ph: Math.random() * 6.283, sp: 0.8 + Math.random() * 1.8, r: 6 + Math.random() * 5 }));
const tendrils = Array.from({ length: 8 }, () => ({ s: Math.random(), len: 0, to: 0, at: 0, ph: Math.random() * 6.283 }));
function onEdge(s, W, cx) {          // a point on the outline of the pill (a stadium), and which way is "out"
  const R = SKY_H / 2, top = 8, flat = Math.max(0, W - 2 * R), L = 2 * flat + 2 * Math.PI * R;
  let d = (((s % 1) + 1) % 1) * L;
  const xl = cx - flat / 2, xr = cx + flat / 2, cy = top + R;
  if (d < flat) return [xl + d, top + 2 * R, 0, 1];                    // bottom edge, left to right
  d -= flat;
  if (d < Math.PI * R) { const a = Math.PI / 2 - d / R; return [xr + Math.cos(a) * R, cy + Math.sin(a) * R, Math.cos(a), Math.sin(a)]; }
  d -= Math.PI * R;
  if (d < flat) return [xr - d, top, 0, -1];                           // top edge
  d -= flat;
  const a = -Math.PI / 2 - d / R; return [xl + Math.cos(a) * R, cy + Math.sin(a) * R, Math.cos(a), Math.sin(a)];
}
let gooOn = false;
function drawGoo(t, dt, on, live) {
  if (!on) { if (gooOn) { gooOn = false; gooG.clearRect(0, 0, goo.width, goo.height); goo.style.opacity = 0; } return; }
  if (!gooOn) { gooOn = true; goo.style.opacity = 1; }
  const g = gooG, W = island.clientWidth, cx = goo.width / 2;
  g.clearRect(0, 0, goo.width, goo.height);
  g.fillStyle = 'rgba(5, 6, 10, 0.78)';
  // the outline itself is a slow wave all the way round, so no straight edge is left however wide the pill is
  const L = 2 * Math.max(0, W - SKY_H) + Math.PI * SKY_H;
  g.beginPath();
  for (let d = 0; d < L; d += 4) {
    const [x, y, nx, ny] = onEdge(d / L, W, cx);
    const off = 2.2 + 2.4 * Math.sin(d * 0.085 + t * 0.0021) + 1.9 * Math.sin(d * 0.041 - t * 0.0013 + 1.3) + 1.2 * Math.sin(d * 0.19 + t * 0.004) + _.bass * 4;
    if (d === 0) g.moveTo(x + nx * off, y + ny * off); else g.lineTo(x + nx * off, y + ny * off);
  }
  g.closePath(); g.fill();
  const nLumps = clamp(Math.round(L / 24), 8, lumps.length), nTen = clamp(Math.round(3 + W / 110), 3, tendrils.length);
  for (let li = 0; li < nLumps; li++) {
    const l = lumps[li];
    l.s += l.v * dt * (1 + _.energy * 4);
    const [x, y, nx, ny] = onEdge(l.s, W, cx), out = -3 + 8 * (0.5 + 0.5 * Math.sin(t * 0.0016 * l.sp + l.ph)) + _.bass * 7;
    g.beginPath(); g.arc(x + nx * out, y + ny * out, l.r + Math.sin(t * 0.002 * l.sp + l.ph * 2) * 1.5, 0, 6.283); g.fill();
  }
  for (let ti = 0; ti < nTen; ti++) {
    const td = tendrils[ti];
    if (t > td.at) {       // choose what it does next: mostly rest, sometimes reach out
      const reach = Math.random() < (live ? 0.5 + bass : 0.3);
      td.to = reach ? 11 + Math.random() * (live ? 14 + _.bass * 16 : 12) : 0;
      if (td.len < 1 && reach) td.s = Math.random() * 0.5 + (Math.random() < 0.8 ? 0 : 0.5);      // mostly from the bottom edge and the right end
      td.at = t + (reach ? 500 + Math.random() * 700 : 700 + Math.random() * 2600);
    }
    td.len += (td.to - td.len) * Math.min(1, dt * (td.to > td.len ? 7 : 3.2));
    if (td.len < 0.6) continue;
    const [x, y, nx, ny] = onEdge(td.s, W, cx), n = 6;
    for (let i = 0; i <= n; i++) {
      const q = i / n, w = Math.sin(t * 0.004 + td.ph + q * 3) * 2.2 * q;
      g.beginPath(); g.arc(x + nx * td.len * q - ny * w, y + ny * td.len * q + nx * w, 7 * (1 - q * 0.7), 0, 6.283); g.fill();
    }
  }
}
// The cloud outside the pill: puffs all round its edge (melted together like the goo), and under a thundercloud
// rain, and a bolt of lightning on every strong beat.
const fx = $('#fx'), fxG = fx.getContext('2d');
const puffs = Array.from({ length: 52 }, () => [Math.random(), Math.random(), Math.random() * 6.283]);
const drops = Array.from({ length: 26 }, () => ({ x: Math.random(), y: Math.random(), v: 0.9 + Math.random() * 0.8 }));
const bolts = [];
let cloudOn = false, lastBolt = 0;
function drawCloud(t, dt, on, live) {
  if (!on) {
    if (cloudOn) { cloudOn = false; storm = 0; strike = 0; gooG.clearRect(0, 0, goo.width, goo.height); fxG.clearRect(0, 0, fx.width, fx.height); goo.style.opacity = 0; document.body.classList.remove('daylight', 'cloud'); }
    return;
  }
  if (!cloudOn) { cloudOn = true; goo.style.opacity = 1; document.body.classList.add('cloud'); }
  storm += ((live ? 1 : 0) - storm) * Math.min(1, dt * 1.5);
  strike *= Math.pow(0.002, dt);
  document.body.classList.toggle('daylight', storm < 0.5);
  const g = gooG, W = island.clientWidth, cx = goo.width / 2;
  g.clearRect(0, 0, goo.width, goo.height);
  g.fillStyle = `rgb(${cloudRGB()})`;
  g.beginPath(); g.roundRect(cx - W / 2 + 1, 9, W - 2, SKY_H - 2, 17); g.fill();
  const L = 2 * Math.max(0, W - SKY_H) + Math.PI * SKY_H, n = clamp(Math.round(L / 15), 8, puffs.length);
  for (let i = 0; i < n; i++) {
    const [a, b, ph] = puffs[i], [x, y, nx, ny] = onEdge(i / n + t * 0.000007, W, cx);
    const out = -1 + b * 3.5;
    g.beginPath(); g.arc(x + nx * out, y + ny * out, 6.5 + a * 5 + (ny < -0.5 ? 2 : 0) + Math.sin(t * 0.0011 + ph) * 1.2 + _.bass * 2.5 * storm, 0, 6.283); g.fill();
  }
  const f = fxG; f.clearRect(0, 0, fx.width, fx.height);
  if (storm < 0.25) return;
  f.strokeStyle = `rgba(170,195,235,${(0.5 * storm).toFixed(2)})`; f.lineWidth = 1; f.beginPath();
  for (const d of drops) {
    d.y += d.v * dt * (1.5 + _.energy * 2); if (d.y > 1) { d.y = 0; d.x = Math.random(); }
    const x = cx - W / 2 + 8 + d.x * (W - 16), y = 50 + d.y * 50;
    f.moveTo(x, y); f.lineTo(x - 1.5, y + 6);
  }
  f.stroke();
  if (live && _.bass - _.bassSlow > 0.11 && t - lastBolt > 420) {
    lastBolt = t; strike = 1;
    let x = cx - W / 2 + 14 + Math.random() * (W - 28), y = 46; const pts = [[x, y]], end = 70 + Math.random() * 28;
    while (y < end) { x += (Math.random() - 0.5) * 14; y += 5 + Math.random() * 7; pts.push([x, y]); }
    bolts.push({ pts, life: 1 });
  }
  f.strokeStyle = '#fff'; f.shadowColor = '#9cc0ff'; f.shadowBlur = 9; f.lineWidth = 1.7; f.lineJoin = 'round';
  for (let i = bolts.length - 1; i >= 0; i--) {
    const b = bolts[i]; b.life -= dt * 4.5;
    if (b.life <= 0) { bolts.splice(i, 1); continue; }
    f.globalAlpha = b.life; f.beginPath(); f.moveTo(b.pts[0][0], b.pts[0][1]);
    for (let k = 1; k < b.pts.length; k++) f.lineTo(b.pts[k][0], b.pts[k][1]);
    f.stroke();
  }
  f.globalAlpha = 1; f.shadowBlur = 0;
}
// Water and lava: the pill becomes a blob of liquid. Its outline rolls, and drops swell under it, hang, and fall
// (faster with the music). Lava also throws sparks on a beat.
const drips = Array.from({ length: 9 }, () => ({ x: Math.random(), len: 0, phase: 0, y: 0, vy: 0, at: 0 }));
const embers = [];
let bodyOn = null;
function drawBody(t, dt, key, live) {
  if (!key) { if (bodyOn) { bodyOn = null; gooG.clearRect(0, 0, goo.width, goo.height); fxG.clearRect(0, 0, fx.width, fx.height); goo.style.opacity = 0; embers.length = 0; } return; }
  if (bodyOn !== key) { bodyOn = key; goo.style.opacity = 1; for (const d of drips) { d.phase = 0; d.at = t + Math.random() * 1500; } }
  const P = SCENE[key], g = gooG, f = fxG, W = island.clientWidth, cx = goo.width / 2;
  g.clearRect(0, 0, goo.width, goo.height); f.clearRect(0, 0, fx.width, fx.height);
  g.fillStyle = sceneGrad(g, P.stops, 0);
  const L = 2 * Math.max(0, W - SKY_H) + Math.PI * SKY_H;
  g.beginPath();
  for (let d = 0; d < L; d += 4) {
    const [x, y, nx, ny] = onEdge(d / L, W, cx);
    const off = 1.5 + P.wob * (Math.sin(d * 0.07 + t * 0.0019) + 0.8 * Math.sin(d * 0.033 - t * 0.0012 + 1.3)) + _.bass * 2.5;
    if (d === 0) g.moveTo(x + nx * off, y + ny * off); else g.lineTo(x + nx * off, y + ny * off);
  }
  g.closePath(); g.fill();
  const n = clamp(Math.round(W / 50), 2, drips.length), speed = live ? 1 + _.energy * 3 + bass : 1;
  for (let i = 0; i < n; i++) {
    const d = drips[i], bx = cx - W / 2 + 16 + d.x * (W - 32), by = 43;
    if (d.phase === 0) { if (t > d.at) { d.phase = 1; d.x = Math.random(); d.len = 0; } continue; }
    if (d.phase === 1) {
      d.len += dt * P.len * 0.9 * speed;
      for (let q = 0; q <= 1; q += 0.2) { g.beginPath(); g.arc(bx, by + d.len * q, P.r * (q > 0.75 ? 0.95 : 0.85 - q * 0.45), 0, 6.283); g.fill(); }
      if (d.len >= P.len) { d.phase = 2; d.y = by + d.len; d.vy = 12; }
    } else {
      d.vy += dt * P.g; d.y += d.vy * dt; d.len *= Math.pow(0.02, dt);
      g.beginPath(); g.arc(bx, d.y, P.r * 0.85, 0, 6.283); g.fill();
      g.beginPath(); g.arc(bx, by + d.len * 0.4, P.r * 0.7, 0, 6.283); g.fill();          // what is left behind draws back in
      if (key === 'water') { f.globalAlpha = 0.75; f.fillStyle = '#fff'; f.beginPath(); f.arc(bx - 1.4, d.y - 1.6, 1.1, 0, 6.283); f.fill(); }
      if (d.y > 100) { d.phase = 0; d.at = t + P.every * (0.4 + Math.random()) / speed; }
    }
  }
  if (key === 'water') {        // a glint of light along the top
    f.globalAlpha = 0.5; f.strokeStyle = '#fff'; f.lineWidth = 1.4; f.lineCap = 'round';
    f.beginPath(); f.moveTo(cx - W / 2 + 16, 12.5); f.lineTo(cx - W / 2 + Math.min(46, W * 0.4), 12.5); f.stroke();
  } else {
    if (live && _.bass - _.bassSlow > 0.11 && embers.length < 40) for (let k = 0; k < 4; k++) embers.push({ x: cx - W / 2 + 10 + Math.random() * (W - 20), y: 44, vx: (Math.random() - 0.5) * 50, vy: -10 + Math.random() * 50, life: 1 });
    f.fillStyle = '#ffd98a'; f.shadowColor = '#ff7a18'; f.shadowBlur = 6;
    for (let i = embers.length - 1; i >= 0; i--) {
      const e = embers[i]; e.vy += dt * 160; e.x += e.vx * dt; e.y += e.vy * dt; e.life -= dt * 1.5;
      if (e.life <= 0 || e.y > 108) { embers.splice(i, 1); continue; }
      f.globalAlpha = e.life; f.beginPath(); f.arc(e.x, e.y, 1.2, 0, 6.283); f.fill();
    }
    f.shadowBlur = 0;
  }
  f.globalAlpha = 1;
}
// Ice: a frozen pill with icicles hanging from it. They grow and shrink with the music; snow drifts down.
const icicles = Array.from({ length: 44 }, () => ({ w: 5 + Math.random() * 6, len: 0, base: 5 + Math.random() * 13, gap: 3 + Math.random() * 9, band: 1 + Math.floor(Math.random() * (NB - 3)), ph: Math.random() * 6.283 }));
const flakes = Array.from({ length: 22 }, () => ({ x: Math.random(), y: Math.random(), v: 0.12 + Math.random() * 0.2, ph: Math.random() * 6.283 }));
let iceOn = false;
function drawIce(t, dt, on, live) {
  if (!on) { if (iceOn) { iceOn = false; fxG.clearRect(0, 0, fx.width, fx.height); document.body.classList.remove('daylight'); } return; }
  if (!iceOn) { iceOn = true; document.body.classList.add('daylight'); }
  const f = fxG, W = island.clientWidth, cx = fx.width / 2, x0 = cx - W / 2;
  f.clearRect(0, 0, fx.width, fx.height);
  f.fillStyle = sceneGrad(f, ICE, 0);
  f.beginPath(); f.roundRect(x0 - 1, 7, W + 2, SKY_H + 2, 19); f.fill();           // a rim of ice just outside the pill
  let x = x0 + 15, i = 0;
  while (x < x0 + W - 12 && i < icicles.length) {
    const ic = icicles[i++];
    const want = ic.base * (live ? 0.55 + levels[ic.band] * 2 + _.bass * 0.5 : 0.8 + 0.12 * Math.sin(t * 0.0011 + ic.ph));
    ic.len += (want - ic.len) * Math.min(1, dt * 9);
    f.beginPath(); f.moveTo(x - ic.w / 2, 43); f.lineTo(x + ic.w / 2, 43); f.lineTo(x + ic.w * 0.08, 43 + ic.len); f.closePath(); f.fill();
    f.globalAlpha = 0.7; f.strokeStyle = '#fff'; f.lineWidth = 0.8; f.beginPath(); f.moveTo(x - ic.w * 0.22, 44); f.lineTo(x, 43 + ic.len * 0.8); f.stroke(); f.globalAlpha = 1;
    x += ic.w + ic.gap;
  }
  f.fillStyle = '#fff';
  for (const s of flakes) {
    s.y += s.v * dt * (1 + _.energy * 2); if (s.y > 1) { s.y = 0; s.x = Math.random(); }
    f.globalAlpha = 0.75 * (1 - s.y); f.beginPath(); f.arc(x0 + s.x * W + Math.sin(t * 0.0015 + s.ph) * 5, 48 + s.y * 56, 1.1, 0, 6.283); f.fill();
  }
  if (live && _.bass > 0.3) for (let k = 0; k < 3; k++) { f.globalAlpha = _.bass; sparkle(f, x0 + 12 + ((k * 0.37 + t * 0.0002) % 1) * (W - 24), 13 + k * 9, 3 + _.bass * 4); }
  f.globalAlpha = 1;
}
// whichever of these the current skin needs; the rest are switched off first so two never share the canvas
let batmanOn = false, skyBlank = false, lastFaceEs = '';
function drawBatman(t, dt, on, live) {
  if (!on || _.cur === 'idle') {
    if (batmanOn) { batmanOn = false; fxG.clearRect(0, 0, fx.width, fx.height); }
    return;
  }
  batmanOn = true;
  const f = fxG;
  f.clearRect(0, 0, fx.width, fx.height);
  const rect = pillBox;
  if (rect.width < 44 || rect.bottom < 2) return;

  const lx = rect.left, rx = rect.right, topY = rect.top;
  const earTipY = Math.max(1.0, topY - 14.5);

  f.save();
  // Expanded cowl mode (media / tools / notifs): sharp halftone outer Bat-ears integrated onto pill corners
  [-1, 1].forEach((side) => {
    const ox = side < 0 ? lx + 1.5 : rx - 1.5;
    const tipX = ox - side * 2.2;
    const innerX = ox - side * 16;
    const rootY = topY + 10;
    const grad = f.createLinearGradient(tipX, earTipY, innerX, rootY);
    grad.addColorStop(0, '#232c3b');
    grad.addColorStop(0.55, '#0b0e14');
    grad.addColorStop(1, '#040507');
    f.beginPath();
    f.moveTo(ox, rootY);
    f.lineTo(ox - side * 0.4, topY + 1.5);
    f.lineTo(tipX, earTipY);
    f.lineTo(innerX, topY + 1.5);
    f.lineTo(innerX, rootY);
    f.closePath();
    f.fillStyle = grad;
    f.fill();

    f.beginPath();
    f.moveTo(ox, topY + 4);
    f.lineTo(ox - side * 0.4, topY + 1.5);
    f.lineTo(tipX, earTipY);
    f.lineTo(innerX, topY + 1.5);
    f.strokeStyle = live ? `rgba(219, 234, 254, ${(0.45 + _.bass * 0.42).toFixed(3)})` : 'rgba(203, 213, 225, 0.56)';
    f.lineWidth = 1.15;
    f.lineJoin = 'round';
    f.stroke();
  });
  f.restore();
}
function drawAura(t, dt, live) {
  const want = !st.tucked && _.skyA > 0.5 && ['venom', 'cloud', 'water', 'lava', 'ice'].includes(_.lookNow) ? lookNow : null;
  if (want !== _.aura) { drawGoo(t, 0, false); drawCloud(t, 0, false); drawBody(t, 0, null); drawIce(t, 0, false); _.aura = want; document.body.classList.toggle('scene', !!want); document.body.classList.toggle('venom', want === 'venom'); }
  if (want === 'venom') { drawBatman(t, dt, false, false); drawGoo(t, dt, true, live); }
  else if (want === 'cloud') { drawBatman(t, dt, false, false); drawCloud(t, dt, true, live); }
  else if (want === 'ice') { drawBatman(t, dt, false, false); drawIce(t, dt, true, live); }
  else if (want) { drawBatman(t, dt, false, false); drawBody(t, dt, want, live); }
  else drawBatman(t, dt, !st.tucked && _.skyA > 0.5 && _.lookNow === 'batman', live);
}
let dimA = 1;
function drawLook(t, dt, live) {
  if ((_.lookDrawn === 'batman' && _.cur === 'idle') || _.lookDrawn === 'liquid') {
    if (!skyBlank) { skyG.clearRect(0, 0, SKY_W, SKY_H); skyBlank = true; }
    return;
  }
  const g = skyG;
  if (_.skyA < 0.01) {
    if (!skyBlank) { g.clearRect(0, 0, SKY_W, SKY_H); skyBlank = true; }
    return;
  }
  g.clearRect(0, 0, SKY_W, SKY_H);
  skyBlank = false;
  // behind a row of buttons or a line of text the skin steps back, so everything stays easy to read
  const want = _.cur === 'idle' || ['cloud', 'water', 'lava', 'ice'].includes(_.lookDrawn) ? 1 : _.cur === 'media' || _.cur === 'held' ? 0.72 : _.lookDrawn === 'sky' ? 0.8 : 0.55;
  dimA += (want - dimA) * 0.18;
  const W = pillBox.width || 84, x0 = (SKY_W - W) / 2;
  (PAINT[_.lookDrawn] || paintSky)(g, t, dt, x0, x0 + W, W, _.skyA * dimA * (live || ['cloud', 'water', 'lava', 'ice'].includes(_.lookDrawn) ? 1 : 0.9));
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
}
const barsC = $('#bars'), barsG = barsC.getContext('2d');
const fxTop = $('#fx-top'), fxTopG = fxTop.getContext('2d'), FX_W = 980, FX_H = 170;
function sizeFxTop() {
  const dpr = window.devicePixelRatio || 1;
  fxTop.width = Math.round(FX_W * dpr); fxTop.height = Math.round(FX_H * dpr);
  fxTopG.setTransform(dpr, 0, 0, dpr, 0, 0);
}
sizeFxTop(); window.addEventListener('resize', sizeFxTop);

// High-craft organic Web Audio UI sound engine (shared limiter graph, 180Hz HPF tactile clicks, auto-suspend)
let actx = null, masterComp = null, audioOut = null, clickHpf = null, noiseBuf = null, lastTickAt = 0, lastChargeSfxAt = 0, audioIdleTm = 0;
function armAudioIdleSuspend() {
  clearTimeout(audioIdleTm);
  if (st.ambientMode !== 'off') return;
  audioIdleTm = setTimeout(() => {
    if (actx && actx.state === 'running' && st.ambientMode === 'off') actx.suspend().catch(() => {});
  }, 8000);
}
const ensureAudio = (forAmbient = false) => {
  if (!forAmbient && !st.soundFx) return null;
  if (!actx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      actx = new AC();
      const lim = actx.createDynamicsCompressor();
      lim.threshold.value = -12; lim.knee.value = 12; lim.ratio.value = 6; lim.attack.value = 0.003; lim.release.value = 0.15;
      const mg = actx.createGain(); mg.gain.value = 0.92;
      mg.connect(lim); lim.connect(actx.destination);
      masterComp = lim; audioOut = mg;
      const hpf = actx.createBiquadFilter(); hpf.type = 'highpass'; hpf.frequency.value = 180; hpf.Q.value = 0.7;
      hpf.connect(audioOut);
      clickHpf = hpf;
    }
  }
  if (actx && actx.state === 'suspended') actx.resume().catch(() => {});
  if (actx && !noiseBuf) {
    noiseBuf = actx.createBuffer(1, Math.floor(actx.sampleRate * 0.25), actx.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  }
  if (!forAmbient) armAudioIdleSuspend();
  return actx;
};
const sfx = {
  tick() {
    const now = performance.now(); if (now - lastTickAt < 200) return; lastTickAt = now;
    const c = ensureAudio(); if (!c || !clickHpf) return;
    try {
      const t = c.currentTime;
      const o = c.createOscillator(), og = c.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(118, t + 0.018);
      og.gain.setValueAtTime(0.001, t); og.gain.linearRampToValueAtTime(0.045, t + 0.002); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.022);
      o.connect(og); og.connect(clickHpf); o.start(t); o.stop(t + 0.026);
      const ns = c.createBufferSource(); ns.buffer = noiseBuf;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(1150, t); bp.Q.setValueAtTime(3.2, t);
      const ng = c.createGain();
      ng.gain.setValueAtTime(0.001, t); ng.gain.linearRampToValueAtTime(0.026, t + 0.0015); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.012);
      ns.connect(bp); bp.connect(ng); ng.connect(clickHpf); ns.start(t); ns.stop(t + 0.016);
    } catch { /* audio blocked */ }
  },
  grab() {
    const c = ensureAudio(); if (!c || !clickHpf) return;
    try {
      const t = c.currentTime;
      const o = c.createOscillator(), og = c.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(92, t + 0.032);
      og.gain.setValueAtTime(0.001, t); og.gain.linearRampToValueAtTime(0.062, t + 0.003); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.036);
      o.connect(og); og.connect(clickHpf); o.start(t); o.stop(t + 0.04);
      const ns = c.createBufferSource(); ns.buffer = noiseBuf;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(1450, t); bp.Q.setValueAtTime(1.8, t);
      const ng = c.createGain();
      ng.gain.setValueAtTime(0.001, t); ng.gain.linearRampToValueAtTime(0.024, t + 0.002); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.018);
      ns.connect(bp); bp.connect(ng); ng.connect(clickHpf); ns.start(t); ns.stop(t + 0.022);
    } catch {}
  },
  snap(impact = 0.6, switched = false) {
    const c = ensureAudio(); if (!c || !audioOut) return;
    try {
      const t = c.currentTime, p = clamp(impact, 0.35, 1.15);
      const sub = c.createOscillator(), sg = c.createGain();
      sub.type = 'sine'; sub.frequency.setValueAtTime(92 + p * 18, t); sub.frequency.exponentialRampToValueAtTime(36, t + 0.075);
      sg.gain.setValueAtTime(0.001, t); sg.gain.linearRampToValueAtTime(0.095 * p, t + 0.004); sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.088);
      sub.connect(sg); sg.connect(audioOut); sub.start(t); sub.stop(t + 0.095);
      const ns = c.createBufferSource(); ns.buffer = noiseBuf;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(760, t); bp.frequency.exponentialRampToValueAtTime(220, t + 0.075); bp.Q.setValueAtTime(1.4, t);
      const ng = c.createGain();
      ng.gain.setValueAtTime(0.001, t); ng.gain.linearRampToValueAtTime(0.032 * p, t + 0.005); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);
      ns.connect(bp); bp.connect(ng); ng.connect(audioOut); ns.start(t); ns.stop(t + 0.095);
      if (switched) {
        const gl = c.createOscillator(), lp = c.createBiquadFilter(), gg = c.createGain();
        lp.type = 'lowpass'; lp.frequency.setValueAtTime(980, t);
        gl.type = 'sine'; gl.frequency.setValueAtTime(392, t); gl.frequency.exponentialRampToValueAtTime(388, t + 0.11);
        gg.gain.setValueAtTime(0.001, t); gg.gain.linearRampToValueAtTime(0.04, t + 0.006); gg.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
        gl.connect(lp); lp.connect(gg); gg.connect(audioOut); gl.start(t); gl.stop(t + 0.13);
      }
    } catch {}
  },
  charge() {
    const now = performance.now(); if (now - lastChargeSfxAt < 750) return; lastChargeSfxAt = now;
    const c = ensureAudio(); if (!c || !audioOut) return;
    try {
      const t = c.currentTime, o = c.createOscillator(), lp = c.createBiquadFilter(), g = c.createGain();
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(420, t);
      o.type = 'sine'; o.frequency.setValueAtTime(145, t); o.frequency.exponentialRampToValueAtTime(195, t + 0.095);
      g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.042, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
      o.connect(lp); lp.connect(g); g.connect(audioOut); o.start(t); o.stop(t + 0.12);
    } catch {}
  },
  merge() {
    const c = ensureAudio(); if (!c || !audioOut) return;
    try {
      const t = c.currentTime;
      const sub = c.createOscillator(), sg = c.createGain();
      sub.type = 'sine'; sub.frequency.setValueAtTime(118, t); sub.frequency.exponentialRampToValueAtTime(32, t + 0.17);
      sg.gain.setValueAtTime(0.001, t); sg.gain.linearRampToValueAtTime(0.15, t + 0.006); sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      sub.connect(sg); sg.connect(audioOut); sub.start(t); sub.stop(t + 0.21);
      const ns = c.createBufferSource(); ns.buffer = noiseBuf;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(380, t); bp.frequency.exponentialRampToValueAtTime(980, t + 0.08); bp.frequency.exponentialRampToValueAtTime(240, t + 0.22); bp.Q.setValueAtTime(1.2, t);
      const ng = c.createGain();
      ng.gain.setValueAtTime(0.001, t); ng.gain.linearRampToValueAtTime(0.038, t + 0.015); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      ns.connect(bp); bp.connect(ng); ng.connect(audioOut); ns.start(t); ns.stop(t + 0.23);
      const masterLp = c.createBiquadFilter(); masterLp.type = 'lowpass'; masterLp.frequency.setValueAtTime(1250, t);
      masterLp.connect(audioOut);
      [261.63, 392.0, 587.33].forEach((freq, idx) => {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'sine';
        const dt = idx * 0.018;
        o.frequency.setValueAtTime(freq, t + dt);
        g.gain.setValueAtTime(0.0001, t + dt); g.gain.linearRampToValueAtTime(0.044 / (1 + idx * 0.25), t + dt + 0.018);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dt + 0.34);
        o.connect(g); g.connect(masterLp); o.start(t + dt); o.stop(t + dt + 0.36);
      });
    } catch {}
  },
};

const dragEchoes = [], edgeSweeps = [], slipstreams = [], impactBlooms = [], portalSlits = [], lyricMotes = [], batSwarms = [];
// _.dragGlowActive, _.mergePullActive, _.lastTopCleared live on Q._
// liveDrag* live on Q._
// _.liveApproachX lives on Q._
let gleamT = 0;
function hexRgba(col, a) {
  const s = (col || '').trim();
  if (s.startsWith('#')) {
    let h = s.slice(1);
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (h.length >= 6) {
      const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
      return `rgba(${r},${g},${b},${a})`;
    }
  }
  return `rgba(56,189,248,${a})`;
}
function themeCols() {
  const c1 = cachedThemeCols.c1;
  const isMutedDefault = !_.lookNow || _.lookNow === 'sky' || c1.toLowerCase() === '#1f0e6b';
  if (isMutedDefault) {
    return { c1: cachedThemeCols.fx1, c2: cachedThemeCols.fx2, c3: cachedThemeCols.fx3 };
  }
  return { c1: cachedThemeCols.c1, c2: cachedThemeCols.c2, c3: cachedThemeCols.c3 };
}
function pillGleam(mega = false) {
  const cls = mega ? 'gleaming-mega' : 'gleaming';
  island.classList.remove('gleaming', 'gleaming-mega'); void island.offsetWidth;
  island.classList.add(cls);
  clearTimeout(gleamT);
  gleamT = setTimeout(() => island.classList.remove('gleaming', 'gleaming-mega'), 720);
}
function spawnBatSwarm(opening) {
  if (st.tucked || batSwarms.length > 18) return;
  const cx = FX_W / 2;
  const count = opening ? 10 : 6;
  for (let i = 0; i < count; i++) {
    const dir = i % 2 === 0 ? -1 : 1;
    const rank = (i >> 1);
    batSwarms.push({
      x: cx + dir * (14 + rank * 6),
      y: 26 + (Math.random() - 0.5) * 16,
      vx: dir * (opening ? 105 + Math.random() * 125 : -(32 + Math.random() * 48)),
      vy: (Math.random() - 0.42) * 46,
      rot: (Math.random() - 0.5) * 0.5,
      vr: dir * (2.2 + Math.random() * 2.4),
      phase: i * 1.1,
      sz: opening ? (0.76 + Math.random() * 0.44) : 0.62,
      life: 1,
      fade: opening ? 1.65 : 2.4,
    });
  }
}
function spawnLyricSparkle() {
  if (st.tucked || lyricMotes.length > 14) return;
  const cols = themeCols();
  const lc1 = cachedThemeCols.lyr1 || cols.c1;
  const lc3 = cachedThemeCols.lyr3 || cols.c3;
  const rect = pillBox;
  const rw = rect.width || 280;
  const cx = rect.left ? rect.left + rw * 0.45 : FX_W / 2 - 20;
  for (let i = 0; i < 4; i++) {
    lyricMotes.push({
      x: cx + (Math.random() - 0.5) * Math.min(180, rw * 0.55),
      y: 26 + (Math.random() - 0.5) * 18,
      vx: (Math.random() - 0.5) * 32,
      vy: (Math.random() < 0.65 ? -1 : 1) * (16 + Math.random() * 24),
      r: 1.4 + Math.random() * 1.4,
      life: 1,
      fade: 1.55 + Math.random() * 0.7,
      col: i === 0 ? '#ffffff' : i % 2 ? lc3 : lc1,
    });
  }
}
function spawnPortalSlit(dir = 1, isMerge = false) {
  const cols = themeCols();
  portalSlits.push({
    x: FX_W / 2 + (dir >= 0 ? 1 : -1) * Math.min(280, (island.clientWidth || 84) * 0.65 + 48),
    h: isMerge ? 76 : 58,
    life: 1,
    fade: isMerge ? 1.55 : 2.1,
    c1: cols.c1,
    c3: cols.c3,
  });
}
function spawnEdgeSweep(power = 0.85, isMerge = false) {
  const cols = themeCols();
  edgeSweeps.push({
    cx: FX_W / 2,
    r: Math.max(22, (island.clientWidth || 84) * 0.42),
    maxR: isMerge ? 345 : 220 + power * 115,
    speed: isMerge ? 2100 : 1520 + power * 420,
    decel: isMerge ? 2.6 : 3.2,
    life: 1,
    fade: isMerge ? 1.5 : 2.0,
    isMerge,
    c1: cols.c1,
    c3: cols.c3,
  });
}
function spawnImpactBloom(power = 0.9, isMerge = false) {
  const cols = themeCols();
  impactBlooms.push({
    cx: FX_W / 2,
    cy: 26,
    r0: (island.clientWidth || 84) * 0.45,
    rMax: isMerge ? 290 : 165 + power * 85,
    life: 1,
    fade: isMerge ? 1.45 : 2.0,
    isMerge,
    c1: cols.c1,
    c3: cols.c3,
  });
}
function pushSlipstream(vx, vy, isMerge) {
  const spd = Math.hypot(vx, vy);
  if (spd < 4.5 || slipstreams.length >= 24) return;
  const cols = themeCols();
  const pw = island.clientWidth || 84;
  const nx = -vx / spd, ny = -vy / spd;
  const sideEdge = (vx >= 0 ? -1 : 1) * (pw * (0.25 + Math.random() * 0.25));
  const yOff = 10 + Math.random() * 32;
  slipstreams.push({
    x: FX_W / 2 + sideEdge,
    y: yOff,
    nx,
    ny,
    len: clamp(spd * 1.9, 26, isMerge ? 120 : 88),
    curve: (Math.random() - 0.5) * 20,
    w: isMerge ? 2.6 : 1.9,
    life: 1,
    fade: 4.1 + Math.random() * 1.8,
    col: Math.random() > 0.45 ? cols.c3 : cols.c1,
  });
}
function pushMotionEcho(vx, vy, isMerge) {
  const spd = Math.hypot(vx, vy);
  if (spd < 4.0 || dragEchoes.length >= 7) return;
  const cols = themeCols();
  const nx = -vx / spd, ny = -vy / spd;
  const shift = clamp(spd * 0.85, 8, 36);
  dragEchoes.push({
    dx: nx * shift,
    dy: ny * shift * 0.65,
    w: island.clientWidth || 84,
    life: 1,
    fade: isMerge ? 5.2 : 6.4,
    a: isMerge ? 0.46 : clamp(spd * 0.011, 0.20, 0.36),
    col: dragEchoes.length % 2 === 0 ? cols.c1 : cols.c3,
  });
}
function drawTopFx(t, dt) {
  const f = fxTopG;
  f.clearRect(0, 0, FX_W, FX_H);
  if (st.tucked && !_.mergePullActive && !impactBlooms.length && !edgeSweeps.length && !portalSlits.length) return;
  const rect = pillBox;
  const rw = rect.width || 84;
  const rh = rect.height || 36;
  const rx = rect.left || (FX_W / 2 - rw / 2);
  const ry = rect.top || 8;
  const cx = rx + rw / 2;
  const cy = ry + rh / 2;
  const pw = rw;
  const cols = themeCols();

  // 1) Ferrofluid translucent chromatic echoes along velocity tail aligned 1:1 with live pill bounds
  for (let i = dragEchoes.length - 1; i >= 0; i--) {
    const e = dragEchoes[i];
    e.life -= dt * e.fade;
    if (e.life <= 0) { dragEchoes.splice(i, 1); continue; }
    const k = clamp(e.life, 0, 1);
    f.save();
    f.globalAlpha = k * k * e.a;
    f.strokeStyle = hexRgba(e.col, 0.95);
    f.fillStyle = hexRgba(e.col, 0.24);
    f.shadowColor = e.col;
    f.shadowBlur = 10;
    f.lineWidth = 1.6;
    f.beginPath();
    f.roundRect(cx - (e.w || rw) / 2 + e.dx, ry + e.dy, e.w || rw, rh, rh / 2);
    f.fill();
    f.stroke();
    f.restore();
  }

  // 3) Bezel Portal Vertical Chromatic Slits on monitor transitions & magnetic merge
  for (let i = portalSlits.length - 1; i >= 0; i--) {
    const p = portalSlits[i];
    p.life -= dt * p.fade;
    if (p.life <= 0) { portalSlits.splice(i, 1); continue; }
    const k = Math.pow(clamp(p.life, 0, 1), 1.2);
    const y0 = 26 - p.h * 0.5 * k, y1 = 26 + p.h * 0.5 * k;
    const g = f.createLinearGradient(p.x, y0, p.x, y1);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.3, hexRgba(p.c1, 0.92));
    g.addColorStop(0.5, '#ffffff');
    g.addColorStop(0.7, hexRgba(p.c3, 0.92));
    g.addColorStop(1, 'rgba(255,255,255,0)');
    f.save();
    f.globalAlpha = k;
    f.strokeStyle = g;
    f.shadowColor = p.c1;
    f.shadowBlur = 18;
    f.lineWidth = 3.2 * k;
    f.lineCap = 'round';
    f.beginPath(); f.moveTo(p.x, y0); f.lineTo(p.x, y1); f.stroke();
    f.restore();
  }

  // 4) Chromatic aerodynamic slipstream ribbons (crisp source-over core + radiant shadow)
  for (let i = slipstreams.length - 1; i >= 0; i--) {
    const s = slipstreams[i];
    s.life -= dt * s.fade;
    s.x += s.nx * 105 * dt;
    s.y += s.ny * 65 * dt;
    if (s.life <= 0) { slipstreams.splice(i, 1); continue; }
    const k = clamp(s.life, 0, 1);
    const x2 = s.x + s.nx * s.len * (1.25 - k * 0.25);
    const y2 = s.y + s.ny * s.len * 0.72 * (1.25 - k * 0.25);
    const mx = (s.x + x2) * 0.5, my = (s.y + y2) * 0.5 + s.curve * (1 - k);
    const g = f.createLinearGradient(s.x, s.y, x2, y2);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.38, hexRgba(s.col, 0.95));
    g.addColorStop(1, hexRgba(s.col, 0));
    f.save();
    f.globalAlpha = k * 0.94;
    f.strokeStyle = g;
    f.shadowColor = s.col;
    f.shadowBlur = 10;
    f.lineWidth = s.w * (0.4 + k * 0.6);
    f.lineCap = 'round';
    f.beginPath(); f.moveTo(s.x, s.y); f.quadraticCurveTo(mx, my, x2, y2); f.stroke();
    f.restore();
  }

  // 5) Soft Aurora Impact Bloom + optical lens halo (layered source-over + additive burst)
  for (let i = impactBlooms.length - 1; i >= 0; i--) {
    const b = impactBlooms[i];
    b.life -= dt * b.fade;
    if (b.life <= 0) { impactBlooms.splice(i, 1); continue; }
    const p = 1 - clamp(b.life, 0, 1);
    const ease = 1 - Math.pow(1 - p, 3);
    const r = b.r0 + (b.rMax - b.r0) * ease;
    const alpha = Math.pow(clamp(b.life, 0, 1), 1.25);
    const rg = f.createRadialGradient(b.cx, b.cy, 6, b.cx, b.cy, r);
    rg.addColorStop(0, `rgba(255,255,255,${(alpha * (b.isMerge ? 0.62 : 0.44)).toFixed(3)})`);
    rg.addColorStop(0.28, hexRgba(b.c3, (alpha * (b.isMerge ? 0.72 : 0.54)).toFixed(3)));
    rg.addColorStop(0.62, hexRgba(b.c1, (alpha * (b.isMerge ? 0.45 : 0.34)).toFixed(3)));
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    f.save();
    f.fillStyle = rg;
    f.beginPath(); f.ellipse(b.cx, b.cy, r * 1.28, r * 0.48, 0, 0, Math.PI * 2); f.fill();
    f.restore();
  }

  // 6) Continuous rotating Apple-Intelligence iridescent rim during drag / spring / merge (1:1 live DOM rect)
  const rimAmp = _.liveAbsorbing ? 1.0 : _.mergePullActive ? clamp(0.55 + _.liveDragCharge * 0.45, 0.52, 1.0) : st.pillDrag ? clamp(0.5 + _.liveDragMag * 0.5, 0.48, 0.98) : 0;
  if (rimAmp > 0.05) {
    let rimGrad;
    if (typeof f.createConicGradient === 'function') {
      rimGrad = f.createConicGradient(t * 0.004, cx, cy);
      rimGrad.addColorStop(0, cols.c1);
      rimGrad.addColorStop(0.22, cols.c3);
      rimGrad.addColorStop(0.45, '#ffffff');
      rimGrad.addColorStop(0.68, '#38bdf8');
      rimGrad.addColorStop(0.86, '#f472b6');
      rimGrad.addColorStop(1, cols.c1);
    } else {
      rimGrad = f.createLinearGradient(rx, ry, rx + rw, ry + rh);
      rimGrad.addColorStop(0, cols.c1); rimGrad.addColorStop(0.5, '#ffffff'); rimGrad.addColorStop(1, cols.c3);
    }
    f.save();
    f.globalAlpha = rimAmp;
    f.strokeStyle = rimGrad;
    f.shadowColor = cols.c3;
    f.shadowBlur = _.liveDragHot || _.liveAbsorbing ? 16 : 11;
    f.lineWidth = _.liveDragHot || _.liveAbsorbing ? 2.4 : 1.9;
    f.beginPath(); f.roundRect(rx, ry, rw, rh, Math.min(rh / 2, 19)); f.stroke();
    f.restore();
  }

  // 7) Curved magnetic _.energy filaments pulling secondary -> main
  if (_.mergePullActive && _.liveDragCharge > 0.06) {
    const dir = _.liveApproachX !== 0 ? (_.liveApproachX > 0 ? 1 : -1) : -1;
    const edgeX = cx + dir * (pw * 0.48);
    const farX = edgeX + dir * (74 + _.liveDragCharge * 84);
    for (let k = 0; k < 5; k++) {
      const sy = 12 + k * 7;
      const ey = 26 + (k - 2) * 3.2;
      const sway = Math.sin(t * 0.011 + k * 1.7) * (7 + _.liveDragCharge * 7);
      const fg = f.createLinearGradient(farX, sy + sway, edgeX, ey);
      fg.addColorStop(0, 'rgba(255,255,255,0)');
      fg.addColorStop(0.45, hexRgba(k % 2 ? cols.c3 : cols.c1, 0.92));
      fg.addColorStop(1, '#ffffff');
      f.save();
      f.globalAlpha = clamp(0.45 + _.liveDragCharge * 0.55, 0.4, 1);
      f.strokeStyle = fg;
      f.shadowColor = cols.c1;
      f.shadowBlur = 11;
      f.lineWidth = 1.8 + _.liveDragCharge * 0.9;
      f.lineCap = 'round';
      f.beginPath();
      f.moveTo(farX, sy + sway * 1.3);
      f.quadraticCurveTo((farX + edgeX) * 0.52, (sy + ey) * 0.5 - sway * 0.85, edgeX, ey);
      f.stroke();
      f.restore();
    }
  }

  // 8) Decelerating wide chromatic top-bezel wave (visible clearly on dark & light windows)
  for (let i = edgeSweeps.length - 1; i >= 0; i--) {
    const wv = edgeSweeps[i];
    wv.r += wv.speed * dt;
    wv.speed *= Math.exp(-wv.decel * dt);
    wv.life -= dt * wv.fade;
    if (wv.life <= 0 || wv.r > wv.maxR) { edgeSweeps.splice(i, 1); continue; }
    const a = Math.pow(clamp(wv.life, 0, 1), 1.1);
    const len = Math.min(145, wv.r * 0.62);
    const yBeam = 8.5;
    for (const dir of [-1, 1]) {
      const tip = wv.cx + dir * wv.r;
      const tail = wv.cx + dir * Math.max(0, wv.r - len);
      const mist = f.createLinearGradient(tail, yBeam, tip, yBeam);
      mist.addColorStop(0, 'rgba(0,0,0,0)');
      mist.addColorStop(0.35, hexRgba(wv.c1, 0.88));
      mist.addColorStop(0.78, hexRgba(wv.c3, 0.96));
      mist.addColorStop(1, '#ffffff');
      f.save();
      f.globalAlpha = a * (wv.isMerge ? 0.96 : 0.86);
      f.strokeStyle = mist;
      f.shadowColor = wv.c3;
      f.shadowBlur = wv.isMerge ? 18 : 13;
      f.lineWidth = wv.isMerge ? 4.8 : 3.6;
      f.lineCap = 'round';
      f.beginPath(); f.moveTo(tail, yBeam); f.lineTo(tip, yBeam); f.stroke();

      f.shadowColor = '#ffffff';
      f.shadowBlur = 7;
      f.strokeStyle = '#ffffff';
      f.lineWidth = wv.isMerge ? 2.0 : 1.6;
      f.beginPath(); f.moveTo(tail + dir * len * 0.45, yBeam); f.lineTo(tip, yBeam); f.stroke();
      f.restore();
    }
  }

  // 9) Kinetic Lyric Prismatic Motion-Blurred Streaks on line transitions
  for (let i = lyricMotes.length - 1; i >= 0; i--) {
    const m = lyricMotes[i];
    m.life -= dt * m.fade;
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    m.vy *= Math.exp(-1.8 * dt);
    if (m.life <= 0) { lyricMotes.splice(i, 1); continue; }
    const a = Math.sin(clamp(m.life, 0, 1) * Math.PI);
    const spd = Math.hypot(m.vx, m.vy);
    const tx = m.x - (spd > 1 ? (m.vx / spd) * Math.min(16, spd * 0.14) : 0);
    const ty = m.y - (spd > 1 ? (m.vy / spd) * Math.min(16, spd * 0.14) : 0);
    f.save();
    f.globalAlpha = a * 0.92;
    f.strokeStyle = m.col;
    f.shadowColor = m.col;
    f.shadowBlur = 10;
    f.lineWidth = m.r * (0.7 + 0.5 * a) * 1.45;
    f.lineCap = 'round';
    f.beginPath();
    f.moveTo(tx, ty);
    f.lineTo(m.x, m.y);
    f.stroke();
    f.fillStyle = '#ffffff';
    f.beginPath();
    f.arc(m.x, m.y, m.r * 0.45, 0, Math.PI * 2);
    f.fill();
    f.restore();
  }

  // 10) Expanding Bat-Wing & Batarang Silhouette Morph Burst with 3-Sample Velocity Motion Blur
  for (let i = batSwarms.length - 1; i >= 0; i--) {
    const b = batSwarms[i];
    b.life -= dt * b.fade;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vx *= Math.exp(-3.1 * dt);
    b.rot += b.vr * dt;
    if (b.life <= 0) { batSwarms.splice(i, 1); continue; }
    const a = Math.pow(clamp(b.life, 0, 1), 1.15);
    const bob = Math.sin(t * 0.018 + (b.phase || 0)) * 3.5;
    const flap = b.sz * (0.76 + 0.34 * Math.sin(t * 0.026 + (b.phase || 0)));
    const drawBatPath = () => {
      f.beginPath();
      f.moveTo(0, -3.5);
      f.lineTo(1.6, -5.2); f.lineTo(2.5, -2.5);
      f.bezierCurveTo(5, -2.5, 8.5, -5.0, 12.5, -4.0);
      f.bezierCurveTo(9.5, -1.2, 9.2, 1.2, 10.2, 2.5);
      f.quadraticCurveTo(6.2, 1.0, 4.5, 3.8);
      f.quadraticCurveTo(2.2, 1.8, 0, 5.2);
      f.quadraticCurveTo(-2.2, 1.8, -4.5, 3.8);
      f.quadraticCurveTo(-6.2, 1.0, -10.2, 2.5);
      f.bezierCurveTo(-9.2, 1.2, -9.5, -1.2, -12.5, -4.0);
      f.bezierCurveTo(-8.5, -5.0, -5, -2.5, -2.5, -2.5);
      f.lineTo(-1.6, -5.2);
      f.closePath();
    };
    const ghosts = [[3, 0.07], [2, 0.15], [1, 0.28]];
    for (const [k, ga] of ghosts) {
      f.save();
      f.translate(b.x - b.vx * k * 0.014, b.y + bob - b.vy * k * 0.014);
      f.rotate(b.rot);
      f.scale(b.sz, flap);
      f.globalAlpha = a * ga;
      f.fillStyle = 'rgba(125, 211, 252, 0.55)';
      drawBatPath();
      f.fill();
      f.restore();
    }
    f.save();
    f.translate(b.x, b.y + bob);
    f.rotate(b.rot);
    f.scale(b.sz, flap);
    f.globalAlpha = a * 0.95;
    f.fillStyle = '#090c12';
    f.strokeStyle = 'rgba(224, 242, 254, 0.80)';
    f.lineWidth = 0.95;
    drawBatPath();
    f.fill();
    f.stroke();
    f.restore();
  }
}
// ------------------------------------------------------------ WebGL2 Optical Liquid Glass Engine (Snell SDF refraction + RGB chromatic dispersion)
const glassC = $('#glass-gl');
let glCtx = null, glProg = null, glTex = null, glUni = null;
let glCleared = false, glInitFailed = false;
let glMouseX = 0.5, glMouseY = 0.2, glSmx = 0.5, glSmy = 0.2;
let glChR = 18 / 255, glChG = 24 / 255, glChB = 42 / 255, glLuma = 0.2;
let glPal = [[0.22, 0.74, 0.97], [0.51, 0.55, 0.97], [0.91, 0.47, 0.98]];
function hexToRgb01(h) {
  const n = parseInt(String(h || '#38bdf8').replace('#', ''), 16) || 0x38bdf8;
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
function glPoke(ms) { _.glActiveUntil = Math.max(_.glActiveUntil, performance.now() + (ms || 420)); }
function glSetMouse(mx, my) { glMouseX = mx; glMouseY = my; }
function wantsGlass() {
  return !!(!st.tucked && !_.aura && st.skin !== 'neon' && st.skin !== 'batman'
    && (st.liquidGlass || _.lookNow === 'liquid' || _.lookNow === 'liquid-frost'));
}
function glSetChroma(rgb, luma) {
  glChR = clamp((rgb[0] || 0) / 255, 0, 1);
  glChG = clamp((rgb[1] || 0) / 255, 0, 1);
  glChB = clamp((rgb[2] || 0) / 255, 0, 1);
  glLuma = clamp(Number(luma) || 0.2, 0, 1);
  if (wantsGlass()) glPoke(300);
}
function initGlassGL() {
  if (!glassC) return;
  const g = glassC.getContext('webgl2', { alpha: true, premultipliedAlpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
  if (!g) return;
  const vsSrc = `#version 300 es
precision highp float;
const vec2 P[3] = vec2[](vec2(-1.0,-1.0), vec2(3.0,-1.0), vec2(-1.0,3.0));
out vec2 v_uv;
void main() {
  vec2 p = P[gl_VertexID];
  v_uv = p * 0.5 + 0.5;
  v_uv.y = 1.0 - v_uv.y;
  gl_Position = vec4(p, 0.0, 1.0);
}`;
  const fsSrc = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 o_col;
uniform sampler2D u_tex;
uniform vec2 u_res;
uniform vec2 u_mouse;
uniform vec3 u_pal0;
uniform vec3 u_pal1;
uniform vec3 u_pal2;
uniform vec3 u_ch;
uniform float u_luma;
uniform float u_time;
uniform float u_bass;
uniform float u_drag;
uniform float u_mode;

float sdCapsule(vec2 p, vec2 res) {
  float r = min(res.x, res.y) * 0.5;
  vec2 b = max(res * 0.5 - vec2(r), vec2(0.0));
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float hashGrain(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

// Single-pass 5-tap frosted chromatic dispersion (~66% lower texture bandwidth)
vec3 sampleFrostDisp(vec2 uv, vec2 dispVec) {
  vec2 px = vec2(0.045, 0.14);
  vec2 uvR = clamp(uv + dispVec, 0.01, 0.99);
  vec2 uvB = clamp(uv - dispVec, 0.01, 0.99);
  float r = texture(u_tex, uvR).r * 0.44
    + texture(u_tex, clamp(uvR + vec2( px.x,  px.y), 0.01, 0.99)).r * 0.28
    + texture(u_tex, clamp(uvR + vec2(-px.x, -px.y), 0.01, 0.99)).r * 0.28;
  float g = texture(u_tex, uv).g * 0.36
    + texture(u_tex, clamp(uv + vec2( px.x,  px.y), 0.01, 0.99)).g * 0.16
    + texture(u_tex, clamp(uv + vec2(-px.x,  px.y), 0.01, 0.99)).g * 0.16
    + texture(u_tex, clamp(uv + vec2( px.x, -px.y), 0.01, 0.99)).g * 0.16
    + texture(u_tex, clamp(uv + vec2(-px.x, -px.y), 0.01, 0.99)).g * 0.16;
  float b = texture(u_tex, uvB).b * 0.44
    + texture(u_tex, clamp(uvB + vec2(-px.x,  px.y), 0.01, 0.99)).b * 0.28
    + texture(u_tex, clamp(uvB + vec2( px.x, -px.y), 0.01, 0.99)).b * 0.28;
  return vec3(r, g, b);
}

void main() {
  vec2 p = (v_uv - 0.5) * u_res;
  float d = sdCapsule(p, u_res);
  float mask = smoothstep(0.9, -0.7, d);
  if (mask <= 0.001) discard;

  vec2 eps = vec2(1.1, 0.0);
  vec2 n = normalize(vec2(
    sdCapsule(p + eps.xy, u_res) - sdCapsule(p - eps.xy, u_res),
    sdCapsule(p + eps.yx, u_res) - sdCapsule(p - eps.yx, u_res)
  ) + vec2(1e-4));

  float edge = clamp(-d / 10.5, 0.0, 1.0);
  float dome = 1.0 - edge;
  float sq = dome * dome;

  float asp = max(u_res.x / max(u_res.y, 1.0), 1.0);
  vec2 mDelta = (v_uv - clamp(u_mouse, 0.0, 1.0)) * vec2(asp, 1.0);
  float mDist = length(mDelta);
  float mGlow = exp(-mDist * mDist * 3.4);

  vec2 wave = vec2(
    sin(p.x * 0.055 + u_time * 1.4) * cos(p.y * 0.15 - u_time * 1.05),
    cos(p.x * 0.048 - u_time * 1.15) * sin(p.y * 0.17 + u_time * 1.3)
  ) * (0.3 + 0.9 * u_mode + 0.8 * mGlow + 1.1 * u_bass);

  float refrAmt = sq * (0.048 + 0.036 * u_mode + 0.025 * u_drag + 0.016 * u_bass);
  vec2 baseUv = clamp(v_uv - n * refrAmt + wave * 0.0045, 0.015, 0.985);
  float disp = (0.0055 + 0.0115 * u_mode + 0.007 * u_drag) * (0.28 + 0.72 * dome);

  vec3 refrCol = sampleFrostDisp(baseUv, n * disp);

  // Dark frosted obsidian core keeps white UI & glowing text legible on bright screens
  vec3 obsidian = vec3(0.024, 0.032, 0.058) + u_ch * (0.06 + 0.08 * dome);
  float darkCore = mix(0.74, 0.56, sq) - 0.11 * u_mode + clamp(u_luma - 0.45, 0.0, 0.55) * 0.22;
  vec3 col = mix(refrCol * 0.88 + vec3(0.015), obsidian, clamp(darkCore, 0.42, 0.88));

  // Prismatic edge dispersion & caustic accent gradient
  float gradT = clamp(v_uv.x + 0.16 * sin(u_time * 0.55 + p.x * 0.018), 0.0, 1.0);
  vec3 prism = mix(u_pal0, mix(u_pal1, u_pal2, gradT), gradT);
  float fresnel = pow(dome, 2.35) * (0.22 + 0.36 * mGlow + 0.36 * u_mode + 0.16 * u_bass);
  col += prism * fresnel * 0.72;

  // Specular top bevel sheen & subtle mouse rim glint
  float rimLine = smoothstep(2.0, 0.0, abs(d + 0.95));
  float topBevel = smoothstep(0.62, 0.0, v_uv.y);
  col += vec3(0.86, 0.94, 1.0) * rimLine * (0.18 * topBevel + 0.28 * mGlow + 0.12 * u_mode);

  // Micro frost-grain dithering (~2.2%) breaks 8-bit dark OLED banding
  col += (hashGrain(gl_FragCoord.xy) - 0.5) * 0.022;

  float alpha = mix(0.84, 0.72, u_mode * 0.65) + 0.12 * sq + clamp(u_luma - 0.5, 0.0, 0.5) * 0.14;
  o_col = vec4(col, clamp(alpha, 0.64, 0.95) * mask);
}`;
  const compile = (type, src) => {
    const sh = g.createShader(type);
    g.shaderSource(sh, src);
    g.compileShader(sh);
    if (!g.getShaderParameter(sh, g.COMPILE_STATUS)) { g.deleteShader(sh); return null; }
    return sh;
  };
  const vs = compile(g.VERTEX_SHADER, vsSrc);
  const fs = compile(g.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) return;
  const prog = g.createProgram();
  g.attachShader(prog, vs); g.attachShader(prog, fs); g.linkProgram(prog);
  g.deleteShader(vs); g.deleteShader(fs);
  if (!g.getProgramParameter(prog, g.LINK_STATUS)) { g.deleteProgram(prog); return; }

  const tex = g.createTexture();
  g.bindTexture(g.TEXTURE_2D, tex);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
  const seed = new Uint8Array([
    16, 22, 42, 22, 34, 62, 36, 44, 78, 18, 26, 48,
    12, 16, 30, 26, 28, 52, 32, 38, 68, 14, 20, 38,
  ]);
  g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
  g.texImage2D(g.TEXTURE_2D, 0, g.RGB, 4, 2, 0, g.RGB, g.UNSIGNED_BYTE, seed);

  glCtx = g; glProg = prog; glTex = tex;
  glUni = {
    tex: g.getUniformLocation(prog, 'u_tex'),
    res: g.getUniformLocation(prog, 'u_res'),
    mouse: g.getUniformLocation(prog, 'u_mouse'),
    pal0: g.getUniformLocation(prog, 'u_pal0'),
    pal1: g.getUniformLocation(prog, 'u_pal1'),
    pal2: g.getUniformLocation(prog, 'u_pal2'),
    ch: g.getUniformLocation(prog, 'u_ch'),
    luma: g.getUniformLocation(prog, 'u_luma'),
    time: g.getUniformLocation(prog, 'u_time'),
    bass: g.getUniformLocation(prog, 'u_bass'),
    drag: g.getUniformLocation(prog, 'u_drag'),
    mode: g.getUniformLocation(prog, 'u_mode'),
  };
  glPoke(600);
}
function ensureGlassGL() {
  if (glCtx && glProg) return true;
  if (glInitFailed) return false;
  initGlassGL();
  if (!glCtx || !glProg) { glInitFailed = true; return false; }
  return true;
}
if (glassC) {
  glassC.addEventListener('webglcontextlost', (e) => { e.preventDefault(); glCtx = null; glProg = null; document.body.classList.remove('gl-glass-on'); });
  glassC.addEventListener('webglcontextrestored', () => { glInitFailed = false; if (wantsGlass()) ensureGlassGL(); });
}
function glUploadBackdrop(m) {
  if (!wantsGlass() || !m || !m.rgb || !m.w || !m.h) return;
  if (!ensureGlassGL() || !glCtx || !glTex) return;
  try {
    const bin = atob(m.rgb);
    const len = m.w * m.h * 3;
    if (bin.length < len) return;
    const arr = new Uint8Array(len);
    for (let i = 0; i < len; i++) arr[i] = bin.charCodeAt(i);
    glCtx.bindTexture(glCtx.TEXTURE_2D, glTex);
    glCtx.pixelStorei(glCtx.UNPACK_ALIGNMENT, 1);
    glCtx.texImage2D(glCtx.TEXTURE_2D, 0, glCtx.RGB, m.w, m.h, 0, glCtx.RGB, glCtx.UNSIGNED_BYTE, arr);
    glPoke(320);
  } catch { /* ignore malformed backdrop chunk */ }
}
function glassActive() {
  return !!(wantsGlass() && ensureGlassGL());
}
function drawGlassGL(t, dt) {
  const on = glassActive();
  document.body.classList.toggle('gl-glass-on', on);
  if (!on) {
    if (!glCleared && glCtx) { glCtx.clearColor(0, 0, 0, 0); glCtx.clear(glCtx.COLOR_BUFFER_BIT); glCleared = true; }
    return;
  }
  glCleared = false;
  const dpr = 1;
  const w = Math.max(70, island.clientWidth || pillBox.width || 84), h = Math.max(30, island.clientHeight || pillBox.height || 36);
  const bw = Math.round(w * dpr), bh = Math.round(h * dpr);
  if (glassC.width !== bw || glassC.height !== bh) { glassC.width = bw; glassC.height = bh; }
  const g = glCtx;
  g.viewport(0, 0, bw, bh);
  g.clearColor(0, 0, 0, 0);
  g.clear(g.COLOR_BUFFER_BIT);
  glSmx += (glMouseX - glSmx) * Math.min(1, dt * 12 + 0.14);
  glSmy += (glMouseY - glSmy) * Math.min(1, dt * 12 + 0.14);
  const targetMode = (_.lookNow === 'liquid' || _.lookNow === 'liquid-frost') ? 1.0 : 0.0;
  _.glMode += (targetMode - _.glMode) * Math.min(1, dt * 8 + 0.12);
  const pSrc = (THEMES[_.lookNow] && THEMES[_.lookNow].pal) ? THEMES[_.lookNow].pal : ['#38bdf8', '#818cf8', '#e879f9'];
  glPal = [hexToRgb01(pSrc[0]), hexToRgb01(pSrc[1]), hexToRgb01(pSrc[2])];

  g.useProgram(glProg);
  g.activeTexture(g.TEXTURE0);
  g.bindTexture(g.TEXTURE_2D, glTex);
  g.uniform1i(glUni.tex, 0);
  g.uniform2f(glUni.res, w, h);
  g.uniform2f(glUni.mouse, glSmx, glSmy);
  g.uniform3f(glUni.pal0, glPal[0][0], glPal[0][1], glPal[0][2]);
  g.uniform3f(glUni.pal1, glPal[1][0], glPal[1][1], glPal[1][2]);
  g.uniform3f(glUni.pal2, glPal[2][0], glPal[2][1], glPal[2][2]);
  g.uniform3f(glUni.ch, glChR, glChG, glChB);
  g.uniform1f(glUni.luma, glLuma);
  g.uniform1f(glUni.time, t * 0.001);
  g.uniform1f(glUni.bass, _.bass);
  g.uniform1f(glUni.drag, clamp(_.liveDragMag, 0, 1));
  g.uniform1f(glUni.mode, _.glMode);
  g.drawArrays(g.TRIANGLES, 0, 3);
}

let idleFrames = 0, lastT = 0, lastPaint = 0, lastLyrSyncT = 0;
const mblurXG = $('#mblur-x-g');
const barSmooth = new Float32Array(24);
let prevIslandW = 0, mblurAmt = 0, mblurOn = false;
function clearMotionBlur() {
  if (mblurOn) {
    mblurOn = false;
    mblurAmt = 0;
    island.classList.remove('mblur');
    if (mblurXG) mblurXG.setAttribute('stdDeviation', '0 0');
  }
  prevIslandW = 0;
}
function frame(t) {
  const wait = frameBody(t);
  if (wait > 0) setTimeout(() => requestAnimationFrame(frame), wait);
  else requestAnimationFrame(frame);
}
function frameBody(t) {
  const playing = st.media.playing && Q.musicOn();
  const v11Active = !!(window.__v11 && window.__v11.hasActiveFx && window.__v11.hasActiveFx());
  const morphing = t < (_.morphUntil || 0);
  const hasTopFx = !!(dragEchoes.length || edgeSweeps.length || slipstreams.length || impactBlooms.length || portalSlits.length || lyricMotes.length || batSwarms.length || st.pillDrag || _.mergePullActive || v11Active);
  const plain = st.skin === 'black' || st.skin === 'neon';
  const look = !plain ? st.skin : playing && st.visuals && st.react ? 'sky' : null;
  if (look !== _.lookNow) {
    if (look && _.lookNow) _.skyA = Math.min(_.skyA, 0.2);
    _.lookNow = look; applyPal();
    wakeVisuals();
  }
  if (look) _.lookDrawn = look;
  const targetSkyA = look ? 1 : 0;
  _.skyA += (targetSkyA - _.skyA) * (st.tucked ? 0.35 : 0.07);
  if (Math.abs(targetSkyA - _.skyA) < 0.008) _.skyA = targetSkyA;
  const skySettled = Math.abs(targetSkyA - _.skyA) < 0.01;
  island.classList.toggle('sky', _.skyA > 0.4);
  if (Q.paintSeek) Q.paintSeek();
  if (_.cur === 'media' && playing && t - lastLyrSyncT > 16) { lastLyrSyncT = t; if (Q.syncLyricLine) Q.syncLyricLine(false); }
  if (st.tucked) {
    clearMotionBlur();
    if (!_.tuckSettled) {
      _.tuckSettled = true;
      drawAura(t, 0, false);
      drawGlassGL(t, 0);
      if (!_.lastTopCleared) { fxTopG.clearRect(0, 0, FX_W, FX_H); _.lastTopCleared = true; }
      if (!skyBlank) { skyG.clearRect(0, 0, SKY_W, SKY_H); skyBlank = true; }
      barsG.clearRect(0, 0, barsC.width, barsC.height);
      glow.style.opacity = 0;
    }
    lastT = t;
    return 250;
  }
  _.tuckSettled = false;

  const hasGlass = glassActive();
  const glAwake = hasGlass && (playing || t < _.glActiveUntil || hasTopFx || st.pillDrag || _.mergePullActive || morphing);
  const batAwake = _.lookNow === 'batman' && (playing || hasTopFx || st.pillDrag || (_.cur !== 'idle' && t < _.glActiveUntil) || morphing);
  const animatedScene = !!(_.aura || (_.skyA > 0.05 && ['aurora', 'nebula', 'reactor', 'ember', 'crystal'].includes(_.lookNow))) && !_.prefersReducedMotion && st.hover;
  if (!playing && _.energy < 0.004 && !hasTopFx && !glAwake && !batAwake && skySettled && !animatedScene && !morphing) {
    clearMotionBlur();
    if (!_.idleSettled) {
      _.idleSettled = true;
      drawLook(t, 0, false);
      drawAura(t, 0, false);
      drawGlassGL(t, 0.016);
      if (!_.lastTopCleared) { fxTopG.clearRect(0, 0, FX_W, FX_H); _.lastTopCleared = true; }
      glow.style.opacity = 0;
      if (_.skyA < 0.01) if (!skyBlank) { skyG.clearRect(0, 0, SKY_W, SKY_H); skyBlank = true; }
      barsG.clearRect(0, 0, barsC.width, barsC.height);
    }
    lastT = t;
    return 240;
  }
  if (!playing && _.energy < 0.004 && !hasTopFx && !glAwake && !batAwake && !morphing) {
    clearMotionBlur();
    const gap = (_.aura ? 28 : 48) - (t - lastPaint);
    if (gap > 0) return Math.max(4, gap);
  }
  _.idleSettled = false;
  idleFrames = 0; _.lastTopCleared = false;
  const dt = Math.min(0.05, Math.max(0.004, (t - lastT) / 1000)); lastT = t; lastPaint = t;

  // Real velocity-driven horizontal directional motion blur on fast width morphs & drags
  if (morphing || st.pillDrag || _.mergePullActive) {
    const curW = island.getBoundingClientRect().width || pillBox.width || 84;
    const velX = prevIslandW > 0 ? Math.abs(curW - prevIslandW) / Math.max(0.008, dt) : 0;
    prevIslandW = curW;
    const dragVel = (st.pillDrag || _.mergePullActive) ? _.liveDragMag * 460 : 0;
    const fxOff = (st.settings?.fxLevel === 'minimal') || _.prefersReducedMotion || (st.skin === 'batman' && _.cur === 'idle' && !st.pillDrag);
    const targetBlur = fxOff ? 0 : clamp((velX + dragVel) * 0.0044, 0, 3.6);
    mblurAmt += (targetBlur - mblurAmt) * Math.min(1, dt * 28);
    if (mblurAmt >= 0.35 && mblurXG) {
      if (!mblurOn) { mblurOn = true; island.classList.add('mblur'); }
      mblurXG.setAttribute('stdDeviation', mblurAmt.toFixed(2) + ' 0');
    } else if (mblurOn) {
      mblurOn = false;
      mblurAmt = 0;
      island.classList.remove('mblur');
      if (mblurXG) mblurXG.setAttribute('stdDeviation', '0 0');
    }
  } else {
    clearMotionBlur();
  }

  sampleLevels(t, playing);
  drawGlassGL(t, dt);

  if (!st.pillDrag && !_.dragGlowActive && !_.mergePullActive) {
    glow.style.opacity = playing && st.react && (!_.aura || _.aura === 'lava') ? (_.skyA * clamp(0.1 + _.bass * 0.34, 0, 0.42)).toFixed(3) : 0;
    glow.style.transform = `scale(${(1 + _.bass * 0.1).toFixed(3)}, ${(1 + _.bass * 0.45).toFixed(3)})`;
  }
  const nextFaceEs = (playing && st.react && _.cur === 'idle' && (st.face === 'eyes' || st.skin === 'batman'))
    ? (1 + _.bass * 0.11).toFixed(3) : '1';
  if (nextFaceEs !== lastFaceEs) { lastFaceEs = nextFaceEs; face.style.setProperty('--es', nextFaceEs); }
  if (st.react) { drawLook(t, dt, playing); drawAura(t, dt, playing); }
  else {
    const keep = levels.slice(), b = _.bass, bs = _.bassSlow, e = _.energy;
    levels.fill(0); _.bass = 0; _.bassSlow = 0; _.energy = 0;
    drawLook(t, dt, false); drawAura(t, dt, false);
    levels.set(keep); _.bass = b; _.bassSlow = bs; _.energy = e;
  }
  if (hasTopFx) drawTopFx(t, dt);
  else if (!_.lastTopCleared) { fxTopG.clearRect(0, 0, FX_W, FX_H); _.lastTopCleared = true; }

  if (_.cur === 'media') {
    const w = barsC.width, h = barsC.height, n = 5, bw = 6, gap = 5, x0 = (w - (n * bw + (n - 1) * gap)) / 2;
    barsG.clearRect(0, 0, w, h);
    if (document.body.classList.contains('daylight')) {
      barsG.fillStyle = '#18222f';
    } else {
      const l1 = cachedThemeCols.lyr1 || '#6a45ff';
      const l3 = cachedThemeCols.lyr3 || '#e0f2fe';
      const bg = barsG.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, l3);
      bg.addColorStop(0.5, '#ffffff');
      bg.addColorStop(1, l1);
      barsG.fillStyle = bg;
      barsG.shadowColor = l3;
      barsG.shadowBlur = 6;
    }
    for (let i = 0; i < n; i++) {
      const raw = clamp(levels[1 + i * 4] * 1.55, 0.14, 1);
      barSmooth[i] += (raw - barSmooth[i]) * Math.min(1, dt * (raw > barSmooth[i] ? 24 : 10));
      const bh = barSmooth[i] * (h - 4);
      barsG.beginPath(); barsG.roundRect(x0 + i * (bw + gap), (h - bh) / 2, bw, bh, 3); barsG.fill();
    }
    barsG.shadowBlur = 0;
  }
  if (window.__v11 && window.__v11.onFrame) window.__v11.onFrame(t, dt, { playing, bass: _.bass, energy: _.energy, levels, pillBox });
  return 0;
}

// Offline Procedural Deep-Work Ambient Soundscape (Zero external assets; soft lowpassed Brown / Warm Rain)
let ambNode = null, ambGain = null;
function setAmbientSound(mode) {
  st.ambientMode = mode;
  Q.syncTimerChips();
  if (ambNode) { try { ambNode.stop(); ambNode.disconnect(); } catch {} ambNode = null; }
  if (ambGain) { try { ambGain.disconnect(); } catch {} ambGain = null; }
  if (mode === 'off') {
    armAudioIdleSuspend();
    if (st.stackOpen && st.stackKind === 'watchdog' && Q.panels.watchdog) Q.panels.watchdog();
    return;
  }
  clearTimeout(audioIdleTm);
  const c = ensureAudio(true);
  if (!c || !audioOut) return;
  try {
    const len = c.sampleRate * 3;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const ch = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (mode === 'brown') { last = (last + 0.025 * w) / 1.025; ch[i] = last * 3.4; }
      else { last = last * 0.72 + w * 0.28; ch[i] = last * 0.55; }
    }
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = mode === 'brown' ? 320 : 1850;
    const g = c.createGain(); g.gain.value = mode === 'brown' ? 0.14 : 0.09;
    src.connect(lp); lp.connect(g); g.connect(audioOut); src.start();
    ambNode = src; ambGain = g;
  } catch {}
  if (st.stackOpen && st.stackKind === 'watchdog' && Q.panels.watchdog) Q.panels.watchdog();
}

function beep() {
  const c = ensureAudio(true);
  if (!c || !audioOut) return;
  try {
    const base = c.currentTime;
    const masterLp = c.createBiquadFilter(); masterLp.type = 'lowpass'; masterLp.frequency.setValueAtTime(1950, base);
    masterLp.connect(audioOut);
    [523.25, 659.25, 783.99, 523.25, 659.25, 1046.5].forEach((freq, i) => {
      const t = base + (i < 3 ? i * 0.20 : 0.78 + (i - 3) * 0.20);
      const o = c.createOscillator(), h = c.createOscillator(), g = c.createGain(), hg = c.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(freq, t);
      h.type = 'triangle'; h.frequency.setValueAtTime(freq * 2, t);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.14, t + 0.014); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      hg.gain.setValueAtTime(0.0001, t); hg.gain.linearRampToValueAtTime(0.035, t + 0.01); hg.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o.connect(g); g.connect(masterLp); h.connect(hg); hg.connect(masterLp);
      o.start(t); o.stop(t + 0.30); h.start(t); h.stop(t + 0.18);
    });
  } catch { /* no audio device */ }
}

Object.assign(Q, {
  THEMES, PAINT, cachedThemeCols, levels, sfx, setAmbientSound, beep, applyPal,
  pillGleam, spawnEdgeSweep, spawnImpactBloom, spawnPortalSlit, spawnBatSwarm,
  spawnLyricSparkle, pushMotionEcho, pushSlipstream, glPoke, glSetMouse,
  glSetChroma, glUploadBackdrop, drawGlassGL, frame, frameBody,
  getBass: () => _.bass, getEnergy: () => _.energy, getLevels: () => levels,
  getPillBox: () => pillBox, getCur: () => _.cur, getGoo: () => goo,
  getGooCtx: () => gooG, getFxTopCtx: () => fxTopG,
  getIdleSettled: () => _.idleSettled, getSideN: () => _.sideN, getGlMode: () => _.glMode,
});
})();
