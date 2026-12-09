/* Peeky v11.3 — Clock, Calendar, Battery, Smart Copy & Offline Persian OCR */
(() => {
'use strict';
const Q = window.__qazi;
const _ = Q._;
const { $, $$, views, island, st, timer, clamp, pad } = Q;

// ------------------------------------------------------------ clock / date / battery
const fGreg = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const fShamsi = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn', { day: 'numeric', month: 'long' });
const fShamsiFa = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { weekday: 'long', day: 'numeric', month: 'long' });
const parts = (f, d) => Object.fromEntries(f.formatToParts(d).map((p) => [p.type, p.value]));
function dateText(d) {
  const wk = Q.fWeek.format(d), g = fGreg.format(d);
  const sp = parts(fShamsi, d), sh = sp.day + ' ' + sp.month;
  if (st.calendar === 'shamsi') return wk + ', ' + sh;
  if (st.calendar === 'shamsi-fa') { const p = parts(fShamsiFa, d); return p.weekday + ' ' + p.day + ' ' + p.month; }
  if (st.calendar === 'both') return g + ' · ' + sh;
  return wk + ', ' + g;
}
$('#t-date').addEventListener('click', () => {
  st.calendar = Q.CALENDARS[(Q.CALENDARS.indexOf(st.calendar) + 1) % Q.CALENDARS.length];
  window.qazi.setCalendar(st.calendar); tick(); Q.render();
});
let lastTickMin = '', lastTickDay = '', lastTimerTxt = '';
function tick(forceDate) {
  const d = new Date(), hm = pad(d.getHours()) + ':' + pad(d.getMinutes());
  const left = timer.running ? Math.max(0, timer.endAt - Date.now()) : timer.left;
  if (timer.running && left <= 0) {
    timer.running = false; timer.left = 0; timer.done = true;
    Q.beep(); Q.showNotif({ app: 'Timer', title: 'Time is up', body: '' });
  }
  const it = $('#i-time');
  const timerTxt = timer.running ? Q.mmss(left) : hm;
  if (timerTxt !== lastTimerTxt || forceDate) {
    lastTimerTxt = timerTxt;
    it.textContent = timerTxt;
    it.classList.toggle('count', timer.running);
    $('#tm-time').textContent = Q.mmss(left);
    $('#tm-time').classList.toggle('done', timer.done);
    $('#m-timer').textContent = timer.running ? Q.mmss(left) : '';
    views.media.classList.toggle('timing', timer.running);
    Q.setIcon($('#tm-start'), timer.running ? 'pause' : 'play');
    Q.syncTimerChips();
  }
  const tp = $('#tm-prog');
  if (tp) {
    const showProg = timer.running && !st.tucked && !(_.cur === 'media' && st.media.dur > 0);
    tp.classList.toggle('on', showProg);
    if (showProg) {
      const ratio = clamp(1 - left / Math.max(1000, timer.total || 25 * 60000), 0, 1);
      tp.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }
  }
  if (hm !== lastTickMin || forceDate) {
    lastTickMin = hm;
    $('#t-time').textContent = hm;
  }
  views.idle.classList.toggle('faceon', (st.face === 'eyes' || st.skin === 'batman') && !timer.running);
  const dayKey = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}-${st.calendar}`;
  if (dayKey !== lastTickDay || forceDate) {
    lastTickDay = dayKey;
    const dt = dateText(d), td = $('#t-date');
    td.dir = st.calendar === 'shamsi-fa' ? 'rtl' : 'ltr';
    if (td.textContent !== dt) td.textContent = dt;
  }
}
setInterval(() => tick(false), 250);

function batSvg(pct, chg) {
  const w = clamp((pct / 100) * 10.5, 1.2, 10.5).toFixed(1);
  const fill = chg ? '#4ade80' : pct <= 15 ? '#ff5d6c' : pct <= 25 ? '#ffb84d' : '#ffffff';
  const bolt = chg ? '<path class="bat-bolt" fill="#ffffff" d="M8.5 1.2L5.7 5.6h2.1l-.8 4.2 2.9-4.5H7.8z"/>' : '';
  return `<svg viewBox="0 0 18 11" aria-hidden="true"><rect x=".7" y="1.4" width="14" height="8.2" rx="2.2" fill="none" stroke="currentColor" stroke-opacity=".55" stroke-width="1.2"/><rect x="15.3" y="3.7" width="1.7" height="3.6" rx=".8" fill="currentColor" fill-opacity=".55"/><rect x="2.4" y="3.1" width="${w}" height="4.8" rx="1" fill="${fill}"/>${bolt}</svg>`;
}
if (navigator.getBattery) {
  navigator.getBattery().then((b) => {
    let warned = false;
    b.addEventListener('chargingchange', () => {       // charger plugged in / pulled out
      if (!st.deviceAlerts) return;
      const pct = Math.round(b.level * 100) + '%';
      if (b.charging) { Q.showHud('bolt', 'Charging', pct, 2600, 'green pop'); Q.emote('happy', 750); }
      else Q.showHud('plug', 'On battery', pct, 2400, 'faded');
    });
    const paint = () => {
      const pct = Math.round(b.level * 100);
      const tb = $('#t-bat');
      // desktops report a permanently full, charging battery — don't show that
      if (b.charging && pct === 100) {
        tb.innerHTML = '';
        tb.className = 'bat-chip dim';
      } else {
        tb.className = 'bat-chip' + (b.charging ? ' chg' : pct <= 15 ? ' crit' : pct <= 25 ? ' low' : '');
        tb.innerHTML = batSvg(pct, b.charging) + `<span>${pct}%</span>`;
      }
      if (!b.charging && b.level <= 0.15 && !warned) { warned = true; Q.showNotif({ app: 'Battery', title: 'Low battery', body: pct + '% left — plug in your charger' }); }
      if (b.charging) warned = false;
    };
    paint(); b.addEventListener('levelchange', paint); b.addEventListener('chargingchange', paint);
  }).catch(() => {});
}

// something was copied: show what, for a moment (can be switched off in Settings)
// Smart copy: some things are worth more than "Copied". A link can be opened, a sum has an answer, a date has
// its twin in the other calendar, a colour can be seen. One click on the line does the obvious thing.
function calc(src) {
  const s = src.replace(/×/g, '*').replace(/÷/g, '/').replace(/,(?=\d{3}(\D|$))/g, '').replace(/\s+/g, '');
  let i = 0;
  const num = () => { const m = /^\d*\.?\d+/.exec(s.slice(i)); if (!m) throw 0; i += m[0].length; let v = parseFloat(m[0]); if (s[i] === '%') { i++; v /= 100; } return v; };
  const atom = () => {
    if (s[i] === '(') { i++; const v = expr(); if (s[i++] !== ')') throw 0; return v; }
    if (s[i] === '-') { i++; return -atom(); }
    if (s[i] === '+') { i++; return atom(); }
    return num();
  };
  const pow = () => { const b = atom(); if (s[i] === '^') { i++; return Math.pow(b, pow()); } return b; };
  const term = () => { let v = pow(); while (s[i] === '*' || s[i] === '/') { const o = s[i++], r = pow(); v = o === '*' ? v * r : v / r; } return v; };
  const expr = () => { let v = term(); while (s[i] === '+' || s[i] === '-') { const o = s[i++], r = term(); v = o === '+' ? v + r : v - r; } return v; };
  try { const v = expr(); return i === s.length && isFinite(v) ? v : null; } catch { return null; }
}
function jalaliToGregorian(jy, jm, jd) {
  jy += 1595;
  let days = -355668 + 365 * jy + Math.floor(jy / 33) * 8 + Math.floor(((jy % 33) + 3) / 4) + jd + (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
  let gy = 400 * Math.floor(days / 146097); days %= 146097;
  if (days > 36524) { gy += 100 * Math.floor(--days / 36524); days %= 36524; if (days >= 365) days++; }
  gy += 4 * Math.floor(days / 1461); days %= 1461;
  if (days > 365) { gy += Math.floor((days - 1) / 365); days = (days - 1) % 365; }
  let gd = days + 1, gm = 1;
  const len = [0, 31, (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  for (; gm <= 12 && gd > len[gm]; gm++) gd -= len[gm];
  return [gy, gm, gd];
}
function smart(raw) {
  const t = Q.faDigits(raw.trim());
  if (!t || t.length > 300) return null;
  const copyIt = (v) => () => window.qazi.copy(v);
  if (/^https?:\/\/[^\s"<>]+$/i.test(t)) {
    let host = t; try { host = new URL(t).host.replace(/^www\./, ''); } catch { return null; }
    return { icon: 'link', title: host, text: 'click to open', tone: 'blue pop', act: () => window.qazi.openUrl(t) };
  }
  let m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(t);
  if (m) {
    const h = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1], n = parseInt(h, 16), rgb = `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`;
    return { icon: 'drop', title: '#' + h.toUpperCase(), text: rgb + ' · click to copy', color: '#' + h, act: copyIt(rgb) };
  }
  m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(t);
  if (m) {
    const y = +m[1], mo = +m[2], d = +m[3];
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    if (y >= 1900 && y <= 2100) {
      const sh = new Intl.DateTimeFormat('fa-IR-u-ca-persian-nu-latn', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(y, mo - 1, d));
      const long = new Intl.DateTimeFormat('en-u-ca-persian', { day: 'numeric', month: 'long', weekday: 'short' }).format(new Date(y, mo - 1, d));
      return { icon: 'cal', title: sh, text: long + ' · click to copy', act: copyIt(sh) };
    }
    if (y >= 1300 && y <= 1500) {
      const [gy, gm, gd] = jalaliToGregorian(y, mo, d), g = `${gy}-${pad(gm)}-${pad(gd)}`;
      const long = new Date(gy, gm - 1, gd).toLocaleDateString('en', { day: 'numeric', month: 'long', weekday: 'short' });
      return { icon: 'cal', title: g, text: long + ' · click to copy', act: copyIt(g) };
    }
    return null;
  }
  // a sum: digits and operators only, and not something that merely looks like one (a phone number, a range)
  if (t.length <= 80 && /^[\d\s+\-*/().,%^×÷]+$/.test(t) && /\d\s*[+*/^×÷]\s*[\d(-]|\d\s+-\s+[\d(]/.test(t) && !/^0\d+-/.test(t)) {
    const v = calc(t);
    if (v === null) return null;
    const out = String(Math.round(v * 1e8) / 1e8);
    return { icon: 'calc', title: '= ' + Number(out).toLocaleString('en', { maximumFractionDigits: 8 }), text: 'click to copy', act: copyIt(out) };
  }
  // Persian messy orthography / missing half-space (ZWNJ) smart-fix chip
  if (/[\u064A\u0643\u0649\u0629]/.test(t) || /(^|\s)(می|نمی)\s+[\u0621-\u06CC]{2,}/.test(t) || /[\u0621-\u06CC]{2,}\s+(ها|های|تر|ترین)(\s|$)/.test(t)) {
    return { icon: 'wand', title: 'اصلاح نگارش فارسی', text: 'کلیک برای کپی با نیم‌فاصله و ی/ک صحیح', tone: 'blue pop', act: async () => { const res = await window.qazi.persianFix('zwnj', raw); window.qazi.copy(res.text || raw); Q.flash('اصلاح و کپی شد'); } };
  }
  // Accidental QWERTY-typed Persian (e.g. "sghl o,fd") -> instant 1-click rescue
  const qwMap = { q:'ض',w:'ص',e:'ث',r:'ق',t:'ف',y:'غ',u:'ع',i:'ه',o:'خ',p:'ح','[':'ج',']':'چ',a:'ش',s:'س',d:'ی',f:'ب',g:'ل',h:'ا',j:'ت',k:'ن',l:'م',';':'ک',"'":'گ',z:'ظ',x:'ط',c:'ز',v:'ر',b:'ذ',n:'د',m:'پ',',':'و',H:'آ' };
  if (/^[A-Za-z,;'\[\].? ]{4,80}$/.test(t) && /[,;'\[\]]/.test(t) && !/\b(the|and|for|with|http|var|const|let)\b/i.test(t)) {
    const conv = t.replace(/./g, (ch) => qwMap[ch] || ch);
    if (/[\u0621-\u06CC]{3,}/.test(conv)) {
      return { icon: 'wand', title: conv.slice(0, 34), text: 'کلیک برای کپی متن فارسی', tone: 'green pop', act: copyIt(conv) };
    }
  }
  return null;
}
// Persian text is read here, by Tesseract (it ships with the app and is loaded the first time it is needed,
// then put away again after a minute of rest).
let ocrWorker = null, ocrRest = 0;
async function readPersian(png) {
  if (!window.Tesseract) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'ocr/tesseract.min.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  const base = new URL('ocr/', location.href).href;
  if (!ocrWorker) ocrWorker = await window.Tesseract.createWorker('fas', 1, { workerPath: base + 'worker.min.js', corePath: base, langPath: base, workerBlobURL: false, cacheMethod: 'none', gzip: true });
  clearTimeout(ocrRest);
  ocrRest = setTimeout(() => { const w = ocrWorker; ocrWorker = null; if (w) w.terminate(); }, 60000);
  const d = (await ocrWorker.recognize('data:image/png;base64,' + png)).data;
  return [d.text || '', d.confidence || 0];
}
window.qazi.onOcrRead(async (m) => {
  Q.showHud('scan', 'Reading…', '', 9000, 'faded');
  let text = '', conf = 0;
  try { [text, conf] = await readPersian(m.png); }
  catch (e) {
    window.__ocrErr = String(e && e.message || e);
    clearTimeout(ocrRest);
    const w = ocrWorker; ocrWorker = null;
    if (w) { try { await w.terminate(); } catch {} }
  }
  window.qazi.ocrDone(text, conf);
});
window.qazi.onOcr((r) => {
  st.muteClipUntil = Date.now() + 1500;
  if (r.ok) Q.showHud('scan', 'Text copied', String(r.text).replace(/\s+/g, ' '), 2800, 'green pop');
  else Q.showHud('scan', 'Text grab', r.why || 'Nothing found', 2400, 'faded');
});
window.qazi.onClip((c) => {
  if (Date.now() < st.muteClipUntil) return;
  let s = c.kind === 'text' && st.smartCopy && c.text ? smart(c.text) : null;
  if (!s && c.kind === 'text' && st.smartCopy && c.text && window.__v11 && window.__v11.smartExtra) s = window.__v11.smartExtra(c.text);
  if (s) {
    Q.showHud(s.icon, s.title, s.text, 4200, s.tone);
    if (s.color) $('#h-icon').style.color = s.color;
    st.hudAct = s.act; views.hud.classList.add('act');
    return;
  }
  if (c.kind === 'text') Q.showHud('copy', 'Copied', c.preview, 1500);
  else if (c.kind === 'image') Q.showHud('image', 'Copied', 'image', 1400);
  else if (c.kind === 'files') Q.showHud('file', 'Copied', 'files', 1400);
  else Q.showHud('copy', 'Copied', '', 1200);
});
// a browser download finished: flash flow-line & one-line notif, click to open it
window.qazi.onDownload((d) => {
  island.classList.add('flow'); clearTimeout(_.flowT); _.flowT = setTimeout(() => island.classList.remove('flow'), 2000);
  Q.showNotif({ app: 'Download finished', title: d.name, body: d.size + (d.risky ? ' · click to show in folder' : ' · click to open'), icon: d.icon, action: 'download', path: d.path });
});

Object.assign(Q, { calc, jalaliToGregorian, smart, tick });
})();
