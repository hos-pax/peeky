/* Peeky v11.3 — Stack Panels (Watchdog, Notes, Vault, Beam, Monitor, Speedo, Settings, Tour) */
(() => {
'use strict';
const Q = window.__qazi;
const _ = Q._;
const { $, $$, island, stackHead, stackList, st, timer, clamp, pad, svg, rel, gearBadge } = Q;

function renderWatchdog() {
  if (!st.stackOpen || st.stackKind !== 'watchdog') return;
  $('#stack-clear').classList.add('hidden');
  const m = st.telem || {};
  let root = stackList.querySelector('[data-wd-mounted="1"]');
  if (!root) {
    stackList.textContent = '';
    root = document.createElement('div');
    root.dataset.wdMounted = '1';
    root.style.display = 'contents';

    // 1) Live CPU / RAM / GPU vitals bar
    const top = document.createElement('div'); top.className = 'row wd';
    const lbl = document.createElement('span'); lbl.className = 'lbl'; lbl.dir = 'auto'; lbl.dataset.wd = 'vitals';
    const met = document.createElement('span'); met.className = 'meter';
    const mf = document.createElement('i'); mf.dataset.wd = 'meter';
    met.appendChild(mf); top.append(lbl, met);
    root.appendChild(top);

    // 2) Antigravity Agent Pulse status + Focus Soundscape toggle
    const ag = document.createElement('div'); ag.className = 'row wd-head';
    const al = document.createElement('span'); al.className = 'lbl'; al.dir = 'auto'; al.dataset.wd = 'agent';
    const ambSeg = document.createElement('div'); ambSeg.className = 'seg'; ambSeg.dataset.wd = 'amb';
    for (const [val, txt] of [['off', 'Silence'], ['brown', 'Brown'], ['rain', 'Rain']]) {
      const bt = document.createElement('button'); bt.textContent = txt; bt.dataset.ambVal = val;
      bt.addEventListener('click', () => { Q.sfx.tick(); Q.setAmbientSound(val); });
      ambSeg.appendChild(bt);
    }
    ag.append(al, ambSeg); root.appendChild(ag);

    // 3) Background Render / Encode / Archive Processes container (only rebuilt when job signature changes)
    const jobsBox = document.createElement('div');
    jobsBox.dataset.wd = 'jobs';
    jobsBox.style.display = 'contents';
    root.appendChild(jobsBox);

    // 4) Cache & Temp Watch + 1-click Purge Temp
    const cr = document.createElement('div'); cr.className = 'row wd-head';
    const cl = document.createElement('span'); cl.className = 'lbl'; cl.dir = 'auto'; cl.dataset.wd = 'caches';
    const cb1 = document.createElement('button'); cb1.className = 'go'; cb1.textContent = 'اسکن';
    cb1.addEventListener('click', async () => { cl.textContent = 'اسکن…'; st.caches = await window.qazi.watchdogScan(); renderWatchdog(); });
    const cb2 = document.createElement('button'); cb2.className = 'go'; cb2.textContent = 'پاک‌سازی Temp';
    cb2.addEventListener('click', async () => {
      const r = await window.qazi.watchdogClean();
      st.caches = await window.qazi.watchdogScan();
      Q.flash(r.ok ? `${r.freedMb} MB پاک شد` : 'پاک‌سازی انجام شد');
      renderWatchdog();
    });
    cr.append(cl, cb1, cb2); root.appendChild(cr);
    stackList.appendChild(root);
  }

  // Patch live slots in-place without tearing down buttons or resetting hover state
  const gpuTxt = m.gpuTemp != null ? `GPU ${m.gpuTemp}°C (${m.gpuUtil ?? 0}% · ${m.vramUsedMb ?? 0}MB)` : 'GPU N/A';
  const vEl = root.querySelector('[data-wd="vitals"]');
  const vTxt = `CPU ${m.cpu ?? 0}% · RAM ${m.ramUsed ?? 0}/${m.ramTotal ?? 0}GB · ${gpuTxt}`;
  if (vEl && vEl.textContent !== vTxt) vEl.textContent = vTxt;
  const mEl = root.querySelector('[data-wd="meter"]');
  if (mEl) mEl.style.width = clamp(Number(m.cpu) || 0, 4, 100) + '%';

  const a = m.agent || st.agent || { state: 'idle' };
  const aEl = root.querySelector('[data-wd="agent"]');
  const aTxt = a.state === 'working' ? `Antigravity: در حال پردازش (#${a.step || '?'})` : a.state === 'ready' ? `Antigravity: آماده (#${a.step || '✓'})` : 'Antigravity: بی‌کار';
  if (aEl && aEl.textContent !== aTxt) aEl.textContent = aTxt;

  root.querySelectorAll('[data-wd="amb"] button').forEach((bt) => {
    bt.classList.toggle('on', bt.dataset.ambVal === st.ambientMode);
  });

  const jobs = Array.isArray(m.jobs) ? m.jobs.slice(0, 4) : [];
  const jobsSig = jobs.map((j) => `${j.pid}:${j.name}:${j.cpu}:${j.io}`).join('|');
  const jobsBox = root.querySelector('[data-wd="jobs"]');
  if (jobsBox && jobsBox.dataset.sig !== jobsSig) {
    jobsBox.dataset.sig = jobsSig;
    jobsBox.textContent = '';
    if (jobs.length) {
      jobs.forEach((j) => {
        const jr = document.createElement('div'); jr.className = 'row wd';
        const jl = document.createElement('span'); jl.className = 'lbl'; jl.dir = 'auto';
        jl.textContent = `${j.name} · CPU ${j.cpu}% · IO ${j.io}MB/s`;
        const jb = document.createElement('button'); jb.className = 'go danger'; jb.textContent = 'Kill';
        jb.addEventListener('click', async () => {
          if (await window.qazi.watchdogKill(j.pid)) { Q.flash(j.name + ' بسته شد'); }
        });
        jr.append(jl, jb); jobsBox.appendChild(jr);
      });
    } else {
      const nj = document.createElement('div'); nj.className = 'row wd';
      nj.innerHTML = '<span class="lbl dim" dir="auto">پردازش سنگین رندر یا اکسترکت فعال نیست</span>';
      jobsBox.appendChild(nj);
    }
  }

  const caches = Array.isArray(st.caches) ? st.caches : [];
  const cEl = root.querySelector('[data-wd="caches"]');
  const cTxt = caches.length ? caches.map((c) => `${c.name.split(' ')[0]} ${c.mb}MB`).join(' · ') : 'در حال اسکن کش و Temp…';
  if (cEl && cEl.textContent !== cTxt) cEl.textContent = cTxt;
}


// ------------------------------------------------------------ quick notes
// Jot a line and it is kept. A time in the line ("call Ali in 20m", "at 18:30 gym", "۱۰ دقیقه دیگه چای")
// turns it into a reminder that comes back as a notification.
function parseReminder(raw) {
  const text = Q.faDigits(raw);
  const clean = (m) => (text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim() || raw.trim();
  let m = /(?:^|\s)(?:in|after)\s+(\d+(?:\.\d+)?)\s*(s|secs?|seconds?|m|mins?|minutes?|h|hrs?|hours?)(?=\s|$)/i.exec(text);
  if (m) {
    const u = m[2][0].toLowerCase(), k = u === 's' ? 1000 : u === 'm' ? 60000 : 3600000;
    return { text: clean(m), at: Date.now() + Math.round(parseFloat(m[1]) * k) };
  }
  m = /(\d+)\s*(ثانیه|دقیقه|ساعت)\s*(?:دیگه|دیگر|بعد)/.exec(text);
  if (m) { const k = m[2] === 'ثانیه' ? 1000 : m[2] === 'دقیقه' ? 60000 : 3600000; return { text: clean(m), at: Date.now() + Number(m[1]) * k }; }
  m = /(?:^|\s)(tomorrow\s+|فردا\s+)?(?:at|ساعت)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?(?=\s|$)/i.exec(text);
  if (m) {
    let h = Number(m[2]); const min = Number(m[3] || 0), ap = (m[4] || '').toLowerCase();
    if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0;
    if (h > 23 || min > 59) return { text: raw.trim(), at: 0 };
    const d = new Date(); d.setHours(h, min, 0, 0);
    if (m[1] || d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);
    return { text: clean(m), at: d.getTime() };
  }
  return { text: raw.trim(), at: 0 };
}
const fmtWhen = (ts) => {
  const d = new Date(ts), left = ts - Date.now();
  if (left > 0 && left < 3600000) return 'in ' + Math.max(1, Math.round(left / 60000)) + 'm';
  const day = d.toDateString() === new Date().toDateString() ? '' : Q.fWeek.format(d) + ' ';
  return day + pad(d.getHours()) + ':' + pad(d.getMinutes());
};
function setNotes(list) {
  st.notes = Array.isArray(list) ? list : [];
  if (st.stackOpen && st.stackKind === 'notes') { const y = stackList.scrollTop; Q.renderStack(); stackList.scrollTop = y; }
}
window.qazi.onNotes(setNotes);
window.qazi.notesGet().then(setNotes);
async function quickNote(edit) {
  Q.setStack(true, 'notes');
  const v = await Q.ask({ icon: 'jot', placeholder: 'Jot it down…  “call Ali in 20m” reminds you', value: edit ? edit.text : '', hint: '↵' });
  if (v === null || !v.trim()) return;
  const r = parseReminder(v);
  setNotes(await window.qazi.noteSave(edit ? edit.id : null, r.text, r.at));
  Q.setStack(false);
  Q.showHud(r.at ? 'bell' : 'jot', r.at ? 'Reminder ' + fmtWhen(r.at) : 'Noted', r.text, 2000, 'pop');
  Q.emote('happy', 1200);
}
function renderNotes() {
  $('#stack-clear').classList.add('hidden');
  if (!st.notes.length) {
    const e = document.createElement('div'); e.className = 'row empty wide'; e.textContent = 'Nothing noted yet — type and press Enter';
    stackList.appendChild(e); return;
  }
  st.notes.forEach((n, i) => {
    const row = document.createElement('div'); row.className = 'row clip note' + (n.pinned ? ' pinned' : '') + (n.remind && n.fired ? ' done' : ''); row.style.setProperty('--i', Math.min(i, 6));
    row.title = 'Click to copy — double-click to edit';
    const pin = document.createElement('button'); pin.className = 'pin'; pin.title = n.pinned ? 'Unpin' : 'Pin on top'; pin.innerHTML = svg(n.pinned ? 'pinned' : 'pin');
    const box = document.createElement('span'); box.className = 'mqbox'; box.dir = 'auto';
    const mq = document.createElement('span'); mq.className = 'mq'; mq.textContent = n.text.replace(/\s+/g, ' ');
    box.appendChild(mq);
    row.append(pin, box);
    if (n.remind) {
      const chip = document.createElement('span'); chip.className = 'chip' + (n.fired ? ' off' : ''); chip.innerHTML = svg('bell') + fmtWhen(n.remind);
      chip.title = n.fired ? 'Reminded' : 'Reminder at ' + new Date(n.remind).toLocaleString();
      row.appendChild(chip);
    }
    const tm = document.createElement('span'); tm.className = 'tm dim'; tm.textContent = rel(n.at);
    const x = document.createElement('button'); x.className = 'x'; x.title = 'Delete'; x.innerHTML = svg('close');
    row.append(tm, x);
    row.addEventListener('mouseenter', () => Q.startMarquee(box));
    row.addEventListener('mouseleave', () => Q.stopMarquee(box));
    let clickT = 0;
    row.addEventListener('click', () => { clearTimeout(clickT); clickT = setTimeout(() => { window.qazi.copy(n.text); Q.flash('Copied — paste with Ctrl+V'); }, 230); });
    row.addEventListener('dblclick', () => { clearTimeout(clickT); quickNote(n); });
    pin.addEventListener('click', (e) => { e.stopPropagation(); window.qazi.notePin(n.id).then(setNotes); });
    x.addEventListener('click', (e) => { e.stopPropagation(); window.qazi.noteRemove(n.id).then(setNotes); });
    stackList.appendChild(row);
  });
}
// reminders that are due come back as a notification (even over a fullscreen app: you asked for it)
setInterval(() => {
  const now = Date.now();
  for (const n of st.notes) {
    if (!n.remind || n.fired || n.remind > now) continue;
    n.fired = true;
    window.qazi.noteFired(n.id).then(setNotes);
    Q.beep(); Q.showNotif({ app: 'Reminder', title: n.text.replace(/\s+/g, ' '), body: '', long: true, action: 'note' });
  }
}, 3000);

// ------------------------------------------------------------ passwords
// The vault lives encrypted on the Rust side; the page only ever sees names, never the stored passwords.
function setVault(v) {
  st.vault = v && Array.isArray(v.items) ? v : { items: [] };
  if (st.stackOpen && st.stackKind === 'vault') { const y = stackList.scrollTop; Q.renderStack(); stackList.scrollTop = y; }
}
window.qazi.onVault(setVault);
const BROWSERS = /\s[-–—]\s(Google Chrome|Mozilla Firefox|Microsoft​? ?Edge|Brave|Opera|Vivaldi|Firefox|Chromium|Arc)[^-–—]*$/i;
function guessSite(ctx) {       // "Sign up · GitHub - Google Chrome" → "GitHub"
  if (!ctx) return '';
  let t = (ctx.title || '').replace(/\s[-–—]\s(Personal|Profile \d+|Work)\b.*$/i, '');
  if (BROWSERS.test(t)) {
    t = t.replace(BROWSERS, '');
    const parts = t.split(/\s[-–—|·•:]\s/).map((s) => s.trim()).filter(Boolean);
    return (parts[parts.length - 1] || '').slice(0, 60);
  }
  const exe = (ctx.exe || '').replace(/\.exe$/i, '');
  return /^(explorer|searchhost|shellexperiencehost|applicationframehost)$/i.test(exe) ? '' : exe.charAt(0).toUpperCase() + exe.slice(1);
}
async function newGen() {
  st.gen.pass = await window.qazi.vaultGenerate(st.gen.len, st.gen.symbols);
  $('#g-pass').textContent = st.gen.pass; $('#g-len').textContent = st.gen.len;
  $('#g-sym').classList.toggle('off', !st.gen.symbols);
  Q.render();
}
// the fresh password stays on the pill until it is used (✓) or put away (✕), whatever else is clicked meanwhile
async function openGen() { Q.setStack(false); await newGen(); st.manual = 'gen'; Q.render(); }
$('#g-cancel').addEventListener('click', () => { st.manual = null; st.gen.pass = ''; $('#g-pass').textContent = ''; st.leftAt = Date.now(); Q.render(); });
$('#g-again').addEventListener('click', newGen);
$('#g-minus').addEventListener('click', () => { st.gen.len = clamp(st.gen.len - 2, 8, 40); window.qazi.setSetting('vaultLength', st.gen.len); newGen(); });
$('#g-plus').addEventListener('click', () => { st.gen.len = clamp(st.gen.len + 2, 8, 40); window.qazi.setSetting('vaultLength', st.gen.len); newGen(); });
$('#g-sym').addEventListener('click', () => { st.gen.symbols = !st.gen.symbols; window.qazi.setSetting('vaultSymbols', st.gen.symbols); newGen(); });
$('#g-ok').addEventListener('click', async () => {
  const pass = st.gen.pass; st.manual = null;
  const ctx = await window.qazi.fgContext();          // the page it is for, read before anything takes the focus from it
  if (ctx && ctx.title !== undefined) st.ctx = ctx;
  await window.qazi.copySecret(pass);                 // ready to paste into the sign-up form right away
  saveLogin(pass, true);
});
// A password is kept the moment it is made (or typed in), under the name the window suggests. The questions after
// that only name it: leaving them halfway, or for good, never loses the password.
async function saveLogin(pass, generated) {
  if (!generated) {
    pass = await Q.ask({ icon: 'key', placeholder: 'Type or paste the password', secret: true, hint: '1/3', keep: true, stay: true });
    if (!pass) { if (pass !== null) Q.closeTyping(true); return; }
  }
  const guess = guessSite(st.ctx) || 'Untitled';
  const id = await window.qazi.vaultSave(guess, '', pass);
  if (!id) {
    Q.closeTyping(true);
    Q.showHud('key', 'Could not save', generated ? 'the password is still on your clipboard' : '', 3200, 'faded');
    return;
  }
  const n = generated ? 2 : 3;
  const site = await Q.ask({ icon: 'key', placeholder: 'Saved. What is it for?  (site or app)', value: guess === 'Untitled' ? '' : guess, hint: (n - 1) + '/' + n, keep: true, stay: true });
  if (site === null) { Q.showHud('key', 'Saved as ' + guess, 'rename it any time under Passwords', 2800, 'green'); return; }
  const name = site.trim() || guess;
  const user = await Q.ask({ icon: 'user', placeholder: 'Email or username', value: st.lastUser, hint: n + '/' + n, stay: true });
  const ok = await window.qazi.vaultEdit(id, name, user === null ? '' : user);
  Q.showHud('key', 'Saved', name + (ok ? '' : ' · the name could not be changed') + (generated ? ' · password is on your clipboard' : ''), 2600, ok ? 'green pop' : 'faded');
  Q.emote('happy', 1200);
}
// rename an entry / fix its username (the password stays)
async function editLogin(v) {
  const site = await Q.ask({ icon: 'key', placeholder: 'Site or app', value: v.site, hint: '1/2', keep: true, stay: true });
  if (site === null) return;
  const user = await Q.ask({ icon: 'user', placeholder: 'Email or username', value: v.user, hint: '2/2', stay: true });
  if (user === null) return;
  const ok = await window.qazi.vaultEdit(v.id, site, user);
  Q.showHud('key', ok ? 'Updated' : 'Could not update', site.trim() || 'Untitled', 2000, ok ? 'green' : 'faded');
}
// The list stays open while you go back and forth to the page you are signing in to. A search box on top
// narrows it; Enter copies the password of the highlighted row, Shift+Enter its username, Esc clears / closes.
function vaultFound() {
  const q = st.vaultQ.trim().toLowerCase();
  if (!q) return st.vault.items;
  const words = q.split(/\s+/);
  const rank = (v) => { const s = (v.site || '').toLowerCase(); return s.startsWith(q) ? 0 : s.includes(q) ? 1 : 2; };
  return st.vault.items
    .filter((v) => { const hay = ((v.site || '') + ' ' + (v.user || '')).toLowerCase(); return words.every((w) => hay.includes(w)); })
    .sort((a, b) => rank(a) - rank(b));
}
function markSel() {
  const on = !!(st.vaultQ.trim() || st.keys);
  $$('#stack-list .row.vault').forEach((r, i) => {
    r.classList.toggle('sel', on && i === st.vaultSel);
    if (on && i === st.vaultSel) r.scrollIntoView({ block: 'nearest' });
  });
}
async function copyLogin(v, what) {
  const ok = await window.qazi.vaultCopy(v.id, what);
  Q.flash(!ok ? 'Could not copy' : what === 'user' ? 'Username copied' : 'Password copied — clears in 30s');
  if (!ok) return;
  const btn = stackList.querySelector(`.row.vault[data-id="${v.id}"] .act.${what}`);
  if (btn) {
    btn.classList.add('ok'); btn.innerHTML = svg('check');
    setTimeout(() => { btn.classList.remove('ok'); btn.innerHTML = svg(what === 'user' ? 'user' : 'key'); }, 1500);
  }
  Q.releaseKeys(true);       // straight back to the page being filled in, so Ctrl+V pastes there
}
function vaultHead() {
  if (stackHead.dataset.kind === 'vault') return;
  stackHead.dataset.kind = 'vault'; stackHead.textContent = ''; stackHead.classList.add('on');
  const box = document.createElement('label'); box.className = 'search'; box.innerHTML = svg('search');
  const q = document.createElement('input'); q.id = 'v-search'; q.type = 'text'; q.spellcheck = false; q.autocomplete = 'off'; q.dir = 'auto';
  q.placeholder = 'Search'; q.value = st.vaultQ;
  box.title = 'Enter copies the password · Shift+Enter the username · Esc clears';
  box.appendChild(q);
  box.addEventListener('pointerdown', () => { Q.holdKeys(() => q.focus()); markSel(); });
  q.addEventListener('focus', () => { Q.holdKeys(); markSel(); });
  q.addEventListener('input', () => { st.vaultQ = q.value; st.vaultSel = 0; Q.renderStack(); stackList.scrollTop = 0; });
  q.addEventListener('keydown', (e) => {
    const list = vaultFound();
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      st.vaultSel = clamp(st.vaultSel + (e.key === 'ArrowDown' ? 1 : -1), 0, Math.max(0, list.length - 1)); markSel();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const v = list[st.vaultSel]; if (v) copyLogin(v, e.shiftKey ? 'user' : 'pass');
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (q.value) { q.value = ''; st.vaultQ = ''; st.vaultSel = 0; Q.renderStack(); } else Q.setStack(false);
    }
  });
  const btn = (icon, label, title, fn) => {
    const b = document.createElement('button'); b.className = 'pillbtn'; b.title = title;
    b.innerHTML = svg(icon) + (label ? `<span>${label}</span>` : ''); b.addEventListener('click', fn); return b;
  };
  const g = btn('bolt', 'New', 'Make a new password', openGen);
  const a = btn('plus', 'Add', 'Save a password you already have', () => { Q.setStack(false); saveLogin('', false); });
  const x = btn('close', '', 'Close the passwords', () => Q.setStack(false)); x.classList.add('round');
  stackHead.append(box, g, a, x);
}
function renderVault() {
  $('#stack-clear').classList.add('hidden');
  vaultHead();
  const note = (text) => { const e = document.createElement('div'); e.className = 'row empty wide'; e.textContent = text; stackList.appendChild(e); };
  if (st.vault.locked) note('Saved passwords could not be opened on this account');
  const list = vaultFound();
  st.vaultSel = clamp(st.vaultSel, 0, Math.max(0, list.length - 1));
  if (!st.vault.items.length) { if (!st.vault.locked) note('No passwords yet — New makes one'); return; }
  if (!list.length) { note('Nothing matches “' + st.vaultQ.trim() + '”'); return; }
  const showSel = !!(st.vaultQ.trim() || st.keys);
  list.forEach((v, i) => {
    const row = document.createElement('div'); row.className = 'row vault' + (showSel && i === st.vaultSel ? ' sel' : ''); row.style.setProperty('--i', Math.min(i + 1, 6));
    row.dataset.id = v.id;
    row.title = 'Click to copy the password (it leaves the clipboard after 30 seconds)';
    const ic = document.createElement('div'); ic.className = 'ic'; ic.textContent = (v.site || '•').trim().charAt(0).toUpperCase();
    const box = document.createElement('span'); box.className = 'mqbox'; box.dir = 'auto';
    const mq = document.createElement('span'); mq.className = 'mq'; const b = document.createElement('b'); b.textContent = v.site || 'Untitled'; mq.appendChild(b);
    box.appendChild(mq);
    const who = document.createElement('span'); who.className = 'who dim'; who.textContent = v.user; who.dir = 'ltr';
    const cu = document.createElement('button'); cu.className = 'act user'; cu.title = 'Copy the email / username'; cu.innerHTML = svg('user');
    const cp = document.createElement('button'); cp.className = 'act pass'; cp.title = 'Copy the password'; cp.innerHTML = svg('key');
    const ey = document.createElement('button'); ey.className = 'act'; ey.title = 'Show the password for a moment'; ey.innerHTML = svg('eye');
    const ed = document.createElement('button'); ed.className = 'act'; ed.title = 'Rename / change the username'; ed.innerHTML = svg('edit');
    const x = document.createElement('button'); x.className = 'x show'; x.title = 'Delete'; x.innerHTML = svg('close');
    row.append(ic, box, who);
    if (v.user) row.appendChild(cu);
    row.append(cp, ey, ed, x);
    ed.addEventListener('click', (e) => { e.stopPropagation(); editLogin(v); });
    row.addEventListener('mouseenter', () => Q.startMarquee(box));
    row.addEventListener('mouseleave', () => Q.stopMarquee(box));
    row.addEventListener('click', () => { st.vaultSel = i; markSel(); copyLogin(v, 'pass'); });
    cu.addEventListener('click', (e) => { e.stopPropagation(); st.vaultSel = i; markSel(); copyLogin(v, 'user'); });
    cp.addEventListener('click', (e) => { e.stopPropagation(); st.vaultSel = i; markSel(); copyLogin(v, 'pass'); });
    ey.addEventListener('click', async (e) => {
      e.stopPropagation();
      const p = await window.qazi.vaultReveal(v.id); if (!p) return;
      who.textContent = p; who.classList.remove('dim'); who.style.fontFamily = 'Consolas, monospace';
      setTimeout(() => { who.textContent = v.user; who.classList.add('dim'); who.style.fontFamily = ''; }, 4000);
    });
    let sureT = 0;
    x.addEventListener('click', (e) => {       // two clicks: the first one only arms it
      e.stopPropagation();
      if (x.classList.contains('sure')) { window.qazi.vaultRemove(v.id); return; }
      x.classList.add('sure'); x.title = 'Click again to delete'; clearTimeout(sureT); sureT = setTimeout(() => x.classList.remove('sure'), 2500);
    });
    stackList.appendChild(row);
  });
}

// ------------------------------------------------------------ beam: files to and from a phone on the same Wi-Fi
const beam = { info: null, peer: false, jobs: [], fresh: false, doneUntil: 0, doneOk: true };
const beamDot = document.createElement('i'); beamDot.className = 'badge dot';
const tBeamBtn = $('#t-beam');
if (tBeamBtn) tBeamBtn.appendChild(beamDot);
function beamLink(on) {
  beam.peer = on;
  beamDot.classList.toggle('on', on);
  if (tBeamBtn) tBeamBtn.title = on ? 'Phone connected — click to open' : 'Send to phone / get from phone';
}
let beamTry = 0;
function beamOpen() {
  beam.info = null; beam.fresh = true; beam.doneUntil = 0;
  const mine = ++beamTry;
  setTimeout(() => {
    if (mine === beamTry && !beam.info && st.stackOpen && st.stackKind === 'beam') { beam.info = { ok: false, why: 'This is taking too long', retry: true }; Q.renderStack(); }
  }, 5000);
  window.qazi.beamStart().then((r) => {
    if (mine !== beamTry) return;
    beam.info = r;
    if (!r.kept) { beam.jobs = []; beamLink(false); } else beamLink(!!r.peer);
    if (st.stackOpen && st.stackKind === 'beam') Q.renderStack();
  });
}
function beamClose() { window.qazi.beamStop(false).then((stays) => { if (!stays) beamLink(false); }); }
function drawQr(cv, qr, slowly) {
  const n = qr.n, px = cv.width, q = 4, m = px / (n + q * 2), g = cv.getContext('2d'), t0 = performance.now() - (slowly ? 0 : 5000);
  const step = (now) => {
    const k = clamp((now - t0) / 380, 0, 1);
    g.clearRect(0, 0, px, px); g.fillStyle = '#000';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (qr.cells[r * n + c] !== '1') continue;
      const d = clamp(k * 2.4 - Math.hypot(r - n / 2, c - n / 2) / n * 1.6, 0, 1);
      if (d <= 0) continue;
      const s = m * d, x = (c + q) * m + (m - s) / 2, y = (r + q) * m + (m - s) / 2;
      g.fillRect(Math.floor(x), Math.floor(y), Math.ceil(s) + (d === 1 ? 0.4 : 0), Math.ceil(s) + (d === 1 ? 0.4 : 0));
    }
    if (k < 1 && cv.isConnected) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
const beamNow = () => {
  for (let i = beam.jobs.length - 1; i >= 0; i--) {
    const j = beam.jobs[i];
    if (!j.done && Date.now() - j.at > 45000) { j.done = true; j.ok = false; }
    if (!j.done) return j;
  }
  return null;
};
function beamPaint() {
  const card = $('.beam-card'); if (!card || !card.querySelector('.tank')) return;
  const j = beamNow(), done = !j && Date.now() < beam.doneUntil;
  card.classList.toggle('busy', !!j); card.classList.toggle('done', done); card.classList.toggle('failed', done && !beam.doneOk);
  card.dataset.dir = j ? j.dir : '';
  const more = beam.jobs.filter((x) => !x.done).length - 1;
  if (j) {
    card.querySelector('.liq').style.height = (10 + j.p * 90).toFixed(1) + '%';
    card.querySelector('.pct').textContent = Math.round(j.p * 100) + '%';
    card.querySelector('.tank .nm').textContent = j.name + (more > 0 ? '  +' + more : '');
    card.querySelector('.beam-side b').textContent = j.dir === 'in' ? 'Receiving from your phone' : 'Sending to your phone';
  } else if (done) {
    card.querySelector('.liq').style.height = '100%';
    card.querySelector('.beam-side b').textContent = beam.doneOk ? 'Done' : 'Stopped halfway';
  } else card.querySelector('.beam-side b').textContent = beam.peer ? 'Phone connected' : 'Scan with your phone';
}
function renderBeam() {
  $('#stack-clear').classList.add('hidden');
  const card = document.createElement('div'); card.className = 'beam-card' + (beam.fresh ? ' fresh' : '');
  const r = beam.info;
  if (!r) { card.classList.add('wait'); card.innerHTML = '<span class="dim">Opening…</span>'; }
  else if (!r.ok) {
    card.classList.add('wait'); const e = document.createElement('span'); e.className = 'dim'; e.textContent = r.why || 'Could not start'; card.appendChild(e);
    const again = document.createElement('button'); again.className = 'go'; again.textContent = 'Try again'; again.addEventListener('click', () => { beamOpen(); Q.renderStack(); }); card.appendChild(again);
  }
  else {
    const box = document.createElement('div'); box.className = 'qrbox';
    const cv = document.createElement('canvas'); cv.width = cv.height = 336; cv.className = 'qr';
    const tank = document.createElement('div'); tank.className = 'tank';
    tank.innerHTML = '<i class="liq"></i><i class="chip"></i><div class="tank-info"><b class="pct"></b><span class="nm" dir="auto"></span></div><div class="tick">' + svg('check') + '</div><div class="cross">' + svg('close') + '</div>';
    box.append(cv, tank);
    const side = document.createElement('div'); side.className = 'beam-side';
    const h = document.createElement('b'); h.textContent = beam.peer ? 'Phone connected' : 'Scan with your phone';
    const d = document.createElement('span'); d.className = 'dim'; d.textContent = beam.peer ? 'Pick files on the phone, or drop files on the pill to send them' : 'Same Wi-Fi, nothing to install. Send files either way, and text too';
    side.append(h, d);
    const past = beam.jobs.filter((j) => j.done).slice(-3).reverse();
    if (past.length) {
      d.remove();
      const log = document.createElement('div'); log.className = 'beam-log';
      past.forEach((j) => {
        const li = document.createElement('div'); li.className = j.ok ? '' : 'bad'; li.title = j.name + (j.ok ? (j.dir === 'in' ? ' — received' : ' — sent') : ' — stopped');
        li.innerHTML = svg(j.dir === 'in' ? 'download' : 'phone'); const n = document.createElement('span'); n.textContent = j.name; n.dir = 'auto'; li.appendChild(n);
        if (j.dir === 'in' && j.ok) { li.classList.add('can'); li.addEventListener('click', () => Q.setStack(true, 'files')); }
        log.appendChild(li);
      });
      side.appendChild(log);
    }
    const link = document.createElement('button'); link.className = 'go icon'; link.title = 'Copy the link (to open it on the phone by hand)'; link.innerHTML = svg('link');
    link.addEventListener('click', () => { window.qazi.copy(r.url); link.innerHTML = svg('check'); setTimeout(() => { link.innerHTML = svg('link'); }, 1400); });
    const x = document.createElement('button'); x.className = 'go'; x.textContent = beam.peer ? 'Hide' : 'Close'; x.title = beam.peer ? 'The phone stays connected' : ''; x.addEventListener('click', () => Q.setStack(false));
    const acts = document.createElement('div'); acts.className = 'beam-acts'; acts.append(link, x);
    if (beam.peer) {
      const off = document.createElement('button'); off.className = 'go off'; off.textContent = 'Disconnect';
      off.addEventListener('click', () => { window.qazi.beamStop(true); beamLink(false); Q.setStack(false); });
      acts.appendChild(off);
    }
    side.appendChild(acts); card.append(box, side);
    drawQr(cv, r.qr, beam.fresh);
    if (beam.peer) card.classList.add('peer');
  }
  if (r) beam.fresh = false;
  stackList.appendChild(card);
  beamPaint();
}
window.qazi.onBeam((m) => {
  const open = st.stackOpen && st.stackKind === 'beam';
  if (m.t === 'peer') { if (!beam.peer) { beamLink(true); Q.emote('happy', 1200); if (open) Q.renderStack(); else Q.showHud('phone', 'Phone connected', '', 1800, 'green'); } return; }
  if (m.t === 'left') { if (beam.peer) { beamLink(false); if (open) Q.renderStack(); } return; }
  if (m.t === 'closed' && (!beam.info || (beam.info.id && m.id && beam.info.id !== m.id))) return;
  if (m.t === 'closed') { const was = beam.peer; beamLink(false); beam.info = null; if (open) Q.setStack(false); else if (was) Q.showHud('phone', 'Phone disconnected', '', 1800, 'faded'); return; }
  if (m.t === 'text') { st.muteClipUntil = Date.now() + 1500; Q.showHud('phone', 'From your phone', String(m.text).replace(/\s+/g, ' ') + ' · copied', 3200, 'green pop'); return; }
  let j = beam.jobs.find((x) => !x.done && x.dir === m.dir && x.name === m.name);
  if (!j) { j = { name: m.name, dir: m.dir, p: 0, done: false, ok: false, at: Date.now() }; beam.jobs.push(j); if (beam.jobs.length > 30) beam.jobs.shift(); }
  j.at = Date.now();
  if (m.t === 'progress') j.p = clamp(m.p, 0, 1);
  if (m.t === 'done') {
    j.done = true; j.ok = !!m.ok; beam.doneUntil = Date.now() + 1300; beam.doneOk = j.ok;
    if (m.ok && !open) { Q.showHud(m.dir === 'in' ? 'download' : 'phone', m.dir === 'in' ? 'From your phone' : 'Sent to your phone', m.name, 2600, 'green pop'); }
    if (m.ok) Q.emote('happy', 1000);
    if (open) { Q.renderStack(); setTimeout(() => { if (st.stackOpen && st.stackKind === 'beam') beamPaint(); }, 1350); }
    return;
  }
  if (open) beamPaint();
  else if (!st.typing) Q.showHud(m.dir === 'in' ? 'download' : 'phone', Math.round(j.p * 100) + '%', m.name, 900, 'faded');
});

// ------------------------------------------------------------ system monitor: liquid gauges under the pill
const mon = { last: null, down: [], up: [], top: 256 * 1024, gpu: undefined };
const speedText = (b) => b >= 1048576 ? (b / 1048576).toFixed(b >= 10485760 ? 0 : 1) + ' MB/s' : b >= 1024 ? Math.round(b / 1024) + ' KB/s' : Math.round(b) + ' B/s';
function renderMon() {
  $('#stack-clear').classList.add('hidden');
  const card = document.createElement('div'); card.className = 'mon-card';
  const tiles = [['cpu', 'Processor'], ['mem', 'Memory'], ['disk', 'Drive ' + ((mon.last && mon.last.diskName) || 'C:')], ['net', 'Network']];
  if (mon.gpu !== false) tiles.push(['gpu', 'Graphics'], ['temp', 'Graphics heat']);
  card.classList.toggle('four', tiles.length === 4);
  for (const [id, label] of tiles) {
    const g = document.createElement('div'); g.className = 'gauge'; g.dataset.id = id;
    g.innerHTML = '<i class="liq"></i>' + (id === 'net' ? '<canvas class="spark" width="236" height="104"></canvas>' : '') + '<div class="gv"><b>–</b><span></span></div><em>' + label + '</em>';
    card.appendChild(g);
  }
  stackList.appendChild(card);
  if (mon.last) paintMon(mon.last);
}
function niceTop(v) { const p = Math.pow(10, Math.floor(Math.log10(Math.max(v, 1)))); const f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; }
function drawSpark(cv) {
  if (!cv) return;
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, n = 60;
  const peak = Math.max(64 * 1024, ...mon.down, ...mon.up), want = niceTop(peak * 1.15);
  if (want > mon.top || want < mon.top / 4) mon.top = want;
  g.clearRect(0, 0, W, H);
  const c1 = Q.cachedThemeCols.c1 || '#33199a', c3 = Q.cachedThemeCols.c3 || '#7a55f0';
  const path = (arr) => { g.beginPath(); arr.forEach((v, i) => { const x = W - (arr.length - 1 - i) * (W / (n - 1)), y = H - 4 - clamp(v / mon.top, 0, 1) * (H - 14); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); };
  if (mon.down.length > 1) {
    path(mon.down); g.lineTo(W, H); g.lineTo(W - (mon.down.length - 1) * (W / (n - 1)), H); g.closePath();
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, c3); gr.addColorStop(1, c1);
    g.globalAlpha = 0.85; g.fillStyle = gr; g.fill(); g.globalAlpha = 1;
    path(mon.down); g.strokeStyle = '#fff'; g.lineWidth = 2; g.lineJoin = 'round'; g.globalAlpha = 0.9; g.stroke();
    path(mon.up); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.setLineDash([4, 5]); g.globalAlpha = 0.55; g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
  }
}
function paintMon(m) {
  if (m !== mon.last) { mon.down.push(m.down); mon.up.push(m.up); if (mon.down.length > 60) { mon.down.shift(); mon.up.shift(); } }
  mon.last = m;
  const has = m.gpu !== null && m.gpu !== undefined;
  if (mon.gpu !== has) { mon.gpu = has; if (st.stackOpen && st.stackKind === 'mon') { Q.renderStack(); return; } }
  const card = $('.mon-card'); if (!card) return;
  const set = (id, level, big, small, hot) => {
    const g = card.querySelector(`[data-id="${id}"]`); if (!g) return;
    if (level !== null) g.querySelector('.liq').style.height = (6 + clamp(level, 0, 1) * 94).toFixed(1) + '%';
    g.querySelector('b').textContent = big; g.querySelector('span').textContent = small;
    g.classList.toggle('hot', !!hot);
  };
  set('cpu', m.cpu, Math.round(m.cpu * 100) + '%', '', m.cpu > 0.85);
  set('mem', m.mem, Math.round(m.mem * 100) + '%', m.memUsed.toFixed(1) + ' of ' + Math.round(m.memTotal) + ' GB', m.mem > 0.9);
  set('net', null, '↓ ' + speedText(m.down), '↑ ' + speedText(m.up), false);
  if (m.disk !== null && m.disk !== undefined) set('disk', m.disk, Math.round(m.disk * 100) + '%', Math.round(m.diskTotal - m.diskUsed) + ' GB free', m.disk > 0.92);
  if (has) {
    set('gpu', m.gpu, Math.round(m.gpu * 100) + '%', '', m.gpu > 0.9);
    const t = m.gpuTemp; if (t !== null && t !== undefined) set('temp', (t - 30) / 60, t + '°', t >= 85 ? 'hot' : t >= 70 ? 'warm' : 'cool', t >= 85);
  }
  drawSpark(card.querySelector('.spark'));
}
window.qazi.onMon(paintMon);

// flowT lives on Q._
window.qazi.onDownloading((d) => {
  island.classList.add('flow'); clearTimeout(_.flowT); _.flowT = setTimeout(() => island.classList.remove('flow'), 2500);
  if (st.typing || st.notif) return;
  st.revealUntil = Math.max(st.revealUntil, Date.now() + 2000);
  Q.showHud('download', d.have + ' · ' + d.speed, d.name, 1900, 'blue pop');
});

// ------------------------------------------------------------ Speedo VPN, driven from the pill
// Shows up only when Speedo is running and offers its control pipe: one switch to connect, one for its
// firewall, and the list of locations (click one to move there).
let speedo = { present: false }, spLocs = [], spLocsAt = 0;
async function loadLocations() {
  if (Date.now() - spLocsAt < 60000 && spLocs.length) return;
  const r = await window.qazi.speedo('locations');
  if (r && r.ok && Array.isArray(r.locations)) { spLocs = r.locations; spLocsAt = Date.now(); if (st.stackOpen && st.stackKind === 'speedo') Q.renderStack(); }
}
window.qazi.onSpeedo((s) => {
  const was = speedo; speedo = s || { present: false };
  const bt = $('#t-speedo');
  bt.classList.toggle('hidden', !speedo.present);
  bt.classList.toggle('live', speedo.state === 'connected');
  bt.title = 'Speedo VPN' + (speedo.state === 'connected' && speedo.location ? ' · ' + speedo.location.name : '');
  if (!speedo.present && st.stackOpen && st.stackKind === 'speedo') Q.setStack(false);
  else if (st.stackOpen && st.stackKind === 'speedo') { const y = stackList.scrollTop; Q.renderStack(); stackList.scrollTop = y; }
  if (was.present && speedo.present && was.state !== speedo.state && (speedo.state === 'connected' || was.state === 'connected'))
    Q.showHud('shield', 'Speedo', speedo.state === 'connected' ? 'Connected' + (speedo.location ? ' · ' + speedo.location.name : '') : 'Disconnected', 2400, speedo.state === 'connected' ? 'green pop' : 'faded');
});
function renderSpeedo() {
  $('#stack-clear').classList.add('hidden');
  const s = speedo, on = s.state === 'connected', busy = s.state === 'connecting';
  const code = (c) => { const e = document.createElement('span'); e.className = 'cc'; e.textContent = (c || '··').slice(0, 2).toUpperCase(); return e; };
  const head = document.createElement('div'); head.className = 'row set sp';
  const lbl = document.createElement('span'); lbl.className = 'lbl';
  const name = document.createElement('b'); name.textContent = s.location ? s.location.name : 'Speedo';
  const sub = document.createElement('span'); sub.className = 'dim'; sub.textContent = !s.signedIn ? 'Sign in inside Speedo first' : busy ? 'Connecting…' : on ? 'Connected' + (s.ip ? ' · ' + s.ip : '') : 'Not connected';
  lbl.append(name, sub);
  const sw = document.createElement('button'); sw.className = 'sw big' + (on ? ' on' : '') + (busy ? ' busy' : ''); sw.title = on || busy ? 'Disconnect' : 'Connect';
  sw.addEventListener('click', () => {
    if (!s.signedIn) { window.qazi.speedo('show'); return; }
    sw.classList.add('busy'); sw.classList.toggle('on');
    window.qazi.speedo(on || busy ? 'disconnect' : 'connect').then((r) => { if (r && r.ok === false) Q.showHud('shield', 'Speedo', r.error || 'Could not do that', 2600, 'red'); });
  });
  head.append(code(s.location && s.location.code), lbl, sw);
  stackList.appendChild(head);
  if (s.firewall !== undefined && s.signedIn) {
    const fw = document.createElement('div'); fw.className = 'row set';
    const l = document.createElement('span'); l.className = 'lbl'; l.textContent = 'Firewall (block traffic outside the VPN)';
    const f = document.createElement('button'); f.className = 'sw' + (s.firewall ? ' on' : '');
    f.addEventListener('click', () => { f.classList.toggle('on'); window.qazi.speedo('firewall', { on: !s.firewall }); });
    fw.append(l, f); stackList.appendChild(fw);
  }
  if (!s.signedIn) return;
  const cur = s.location && s.location.id;
  [...spLocs].sort((a, b) => (b.fav ? 1 : 0) - (a.fav ? 1 : 0)).slice(0, 80).forEach((loc, i) => {
    const row = document.createElement('div'); row.className = 'row loc' + (loc.id === cur ? ' cur' : ''); row.style.setProperty('--i', Math.min(i + 2, 6));
    row.title = loc.id === cur && on ? 'Connected here' : 'Connect to ' + loc.name;
    const box = document.createElement('span'); box.className = 'mqbox'; const b = document.createElement('b'); b.textContent = loc.name; box.appendChild(b);
    row.append(code(loc.code), box);
    if (loc.fav) { const st2 = document.createElement('span'); st2.className = 'dim tm'; st2.textContent = '★'; row.appendChild(st2); }
    if (loc.ping) { const p = document.createElement('span'); p.className = 'dim who'; p.textContent = loc.ping + ' ms'; row.appendChild(p); }
    row.addEventListener('click', () => { row.classList.add('cur'); window.qazi.speedo('connect', { id: loc.id }).then((r) => { if (r && r.ok === false) Q.showHud('shield', 'Speedo', r.error || 'Could not connect', 2600, 'red'); }); });
    stackList.appendChild(row);
  });
}

// ------------------------------------------------------------ settings, as a clean 5-tab card under the pill
const SETTINGS = {
  autoStart: ['toggle', 'Start with Windows'],
  autoUpdate: ['toggle', 'Update automatically', 'Installs when you step away'],
  noteHotkey: ['toggle', 'Keyboard shortcuts', 'Ctrl+Alt+N note · Ctrl+Alt+T text grab'],
  soundFx: ['toggle', 'Sound effects', 'Soft tactile tones & drops'],
  tour: ['button', 'What Peeky can do', '', 'Show me'],
  skin: ['swatch', 'Theme', '', ['black', 'liquid', 'obsidian-gold', 'liquid-frost', 'gotham-carbon', 'batman', 'nebula', 'crystal', 'ember', 'reactor', 'venom', 'aurora', 'neon']],
  pillSize: ['seg', 'Pill size', 'Compact, Standard or Wide density', [['compact', 'Compact'], ['standard', 'Std'], ['wide', 'Wide']]],
  glassClarity: ['seg', 'Glass clarity', 'OLED dark, Frosted or Clear translucent', [['oled', 'OLED'], ['frosted', 'Frost'], ['clear', 'Clear']]],
  fxLevel: ['seg', 'FX & Motion energy', 'Cinema adds spring physics & prismatic beat rim', [['minimal', 'Min'], ['balanced', 'Bal'], ['cinema', 'Cinema']]],
  liquidGlass: ['toggle', 'WebGL2 Liquid Glass', 'Optical specular refraction inside pill'],
  chameleonGlass: ['toggle', 'Adaptive chameleon tint', 'Matches bright/dark apps underneath'],
  musicReact: ['toggle', 'Theme moves with music'],
  visuals: ['toggle', 'Night sky with music', 'On the black theme'],
  lyrics: ['toggle', 'Always-on kinetic lyrics', 'Word-by-word phrases on the player'],
  face: ['seg', 'Resting pill shows', '', [['eyes', 'Eyes'], ['clock', 'Clock']]],
  calendar: ['seg', 'Date', '', [['gregorian', 'Greg.'], ['shamsi', 'Shamsi'], ['shamsi-fa', 'شمسی'], ['both', 'Both']]],
  autoHide: ['toggle', 'Hide over windows', 'Tucks away while a window is underneath'],
  hideVideo: ['toggle', 'Stay out of videos', 'No player or alerts over a film or game'],
  dualMonitors: ['toggle', 'Show on both monitors', 'Mirrors & enables slingshot merge'],
  secondaryAlwaysOpen: ['toggle', 'Keep 2nd pill awake', 'Always open on secondary monitor'],
  gameStealth: ['toggle', 'Fullscreen game stealth', 'Ctrl+Alt+G compact GPU telemetry bar'],
  notifSeconds: ['step', 'A notification stays for', '', 2, 10, 's'],
  dnd: ['button', "Windows' own banners", 'Turn them off so they do not show twice', 'Open'],
  focusDnd: ['toggle', 'Focus timer DND', 'Silently queues alerts while Focus Timer runs (2FA still pops)'],
  deviceAlerts: ['toggle', 'Charger and Bluetooth'],
  downloadAlerts: ['toggle', 'Downloads', 'Progress and finished files'],
  netAlerts: ['toggle', 'Internet and VPN changes'],
  sensorDot: ['toggle', 'Microphone or camera in use'],
  copyPreview: ['toggle', 'Show what was copied'],
  agentPulse: ['toggle', 'Antigravity Agent pulse', 'Live status chip & completion alert (no list hub)'],
  watchdogAlerts: ['toggle', 'Render & archive watchdog', 'Alerts when long background renders finish (ignores games & IDEs)'],
  shelf: ['toggle', 'File shelf', 'Drop files on the pill to hold them'],
  clipHistory: ['toggle', 'Clipboard history'],
  smartCopy: ['toggle', 'Smart copy', 'Links, sums and dates become one click'],
  persianHotkeys: ['toggle', 'Smart En↔Fa mistype detector', 'Auto-detects wrong keyboard layout & rescues with F8'],
  beamDir: ['button', 'Files from your phone go to', '', ''],
  audioOut: ['button', 'Audio output device', 'Cycle Headphones ⇄ Speakers', 'Switch'],
};
const SETTINGS_TABS = [
  ['general', 'gear', 'General', ['autoStart', 'autoUpdate', 'noteHotkey', 'soundFx', 'tour']],
  ['look', 'drop', 'Look', ['skin', 'pillSize', 'glassClarity', 'fxLevel', 'liquidGlass', 'chameleonGlass', 'musicReact', 'visuals', 'lyrics', 'face', 'calendar']],
  ['pill', 'eye', 'Behaviour', ['autoHide', 'hideVideo', 'dualMonitors', 'secondaryAlwaysOpen', 'gameStealth', 'focusDnd', 'notifSeconds', 'dnd']],
  ['alerts', 'bell', 'Alerts', ['deviceAlerts', 'downloadAlerts', 'netAlerts', 'sensorDot', 'copyPreview', 'agentPulse', 'watchdogAlerts']],
  ['tools', 'tray', 'Tools', ['shelf', 'clipHistory', 'smartCopy', 'persianHotkeys', 'beamDir', 'audioOut']],
];
let setTab = 'general';
function settingControl(key, s) {
  const [type, , , a, b, unit] = SETTINGS[key];
  if (type === 'toggle') {
    const on = key === 'autoStart' ? !!s.autoStartOn : key === 'dualMonitors' ? !!s.dualMonitors : s[key] !== false;
    const sw = document.createElement('button'); sw.className = 'sw' + (on ? ' on' : '');
    sw.setAttribute('role', 'switch');
    sw.setAttribute('aria-checked', on ? 'true' : 'false');
    sw.addEventListener('click', () => {
      const next = !sw.classList.contains('on');
      sw.classList.toggle('on', next);
      sw.setAttribute('aria-checked', next ? 'true' : 'false');
      window.qazi.setSetting(key, next);
    });
    return sw;
  }
  if (type === 'seg') {
    const seg = document.createElement('div'); seg.className = 'seg';
    for (const [val, text] of a) {
      const bt = document.createElement('button'); bt.textContent = text; if ((s[key] || a[0][0]) === val) bt.className = 'on';
      bt.addEventListener('click', () => window.qazi.setSetting(key, val));
      seg.appendChild(bt);
    }
    return seg;
  }
  if (type === 'swatch') {
    const now = s[key] || a[0], box = document.createElement('div'); box.className = 'sws';
    for (const val of a) {
      const bt = document.createElement('button'); bt.className = 'sw-' + val + (val === now ? ' on' : '');
      bt.title = val === 'black' ? 'Plain black' : Q.THEMES[val] ? Q.THEMES[val].name : val;
      bt.addEventListener('click', () => window.qazi.setSetting(key, val));
      box.appendChild(bt);
    }
    return box;
  }
  if (type === 'step') {
    const cur = clamp(Number(s[key]) || a, a, b), box = document.createElement('div'); box.className = 'stepper';
    const mk = (icon, d) => { const bt = document.createElement('button'); bt.className = 'ib small'; bt.innerHTML = svg(icon); bt.addEventListener('click', () => window.qazi.setSetting(key, clamp(cur + d, a, b))); return bt; };
    const num = document.createElement('span'); num.className = 'num'; num.textContent = cur + unit;
    box.append(mk('minus', -1), num, mk('plus', 1));
    return box;
  }
  const bt = document.createElement('button'); bt.className = 'go'; bt.textContent = a;
  if (key === 'beamDir') {
    const dir = String(s.beamDir || '');
    bt.textContent = dir ? dir.replace(/[\\/]+$/, '').split(/[\\/]/).pop() : 'Ask the first time';
    bt.title = dir || 'The first file from the phone asks where to save';
    bt.classList.add('path');
  } else if (key === 'audioOut') {
    const curDev = st.outputs && st.outputs.find((d) => d.isDefault);
    bt.textContent = curDev ? curDev.name : 'Switch';
    bt.title = curDev ? `${curDev.name} — click to switch output` : 'Cycle audio output device';
    bt.classList.add('path');
  }
  bt.addEventListener('click', () => {
    if (key === 'tour') Q.setStack(true, 'tour');
    else if (key === 'beamDir') window.qazi.beamPickDir();
    else if (key === 'audioOut') {
      Q.sfx.tick();
      window.qazi.audioCycleOutput().then((res) => { if (res && res.devices) { st.outputs = res.devices; Q.paintVolDev(); Q.renderStack(); } });
    } else window.qazi.action(key);
  });
  return bt;
}
function renderSettings() {
  $('#stack-clear').classList.add('hidden');
  const s = st.settings || {};
  const card = document.createElement('div'); card.className = 'set-card';
  const tabs = document.createElement('div'); tabs.className = 'set-tabs';
  for (const [id, icon, name] of SETTINGS_TABS) {
    const t = document.createElement('button'); t.className = id === setTab ? 'on' : ''; t.innerHTML = svg(icon); t.appendChild(document.createTextNode(name));
    t.addEventListener('click', () => { setTab = id; Q.renderStack(); });
    tabs.appendChild(t);
  }
  const ver = document.createElement('span'); ver.className = 'set-ver'; ver.textContent = (s.appName || 'Peeky') + ' ' + (s.version || '');
  tabs.appendChild(ver);
  const pane = document.createElement('div'); pane.className = 'set-pane';
  if (st.update) {
    const up = document.createElement('div'); up.className = 'set-upd';
    const l = document.createElement('div'); l.className = 'lbl';
    const b = document.createElement('b'); b.textContent = 'Version ' + st.update + ' is ready';
    const d = document.createElement('span'); d.textContent = s.autoUpdate !== false ? 'Installs by itself when you step away' : 'Takes a few seconds, then Peeky is back';
    l.append(b, d);
    const go = document.createElement('button'); go.className = 'go solid'; go.textContent = 'Install now';
    go.addEventListener('click', () => { go.textContent = 'Installing…'; window.qazi.updateInstall(); });
    up.append(l, go); pane.appendChild(up);
  }
  const tab = SETTINGS_TABS.find((t) => t[0] === setTab) || SETTINGS_TABS[0];
  for (const key of tab[3]) {
    if ((key === 'dualMonitors' || key === 'secondaryAlwaysOpen') && (st.monitorCount || 1) < 2) continue;
    const [type, label, hint] = SETTINGS[key];
    const row = document.createElement('div');
    const visualsDim = key === 'visuals' && st.skin !== 'black';
    row.className = 'srow' + (type === 'swatch' ? ' tall' : '') + (visualsDim ? ' dimmed' : '');
    const l = document.createElement('div'); l.className = 'lbl'; l.dir = 'auto';
    const b = document.createElement('b'); b.textContent = label; l.appendChild(b);
    const sub = type === 'swatch' ? ((s[key] || 'black') === 'black' ? 'Black' : Q.THEMES[s[key]] ? Q.THEMES[s[key]].name : '') : visualsDim ? 'Only on the black theme (overridden by active theme)' : hint;
    if (sub) { const h = document.createElement('span'); h.textContent = sub; l.appendChild(h); }
    row.append(l, settingControl(key, s));
    pane.appendChild(row);
  }
  if (setTab === 'general' && !st.update) {
    const row = document.createElement('div'); row.className = 'srow';
    const l = document.createElement('div'); l.className = 'lbl'; const b = document.createElement('b'); b.textContent = 'Updates'; l.appendChild(b);
    const h = document.createElement('span'); h.textContent = 'You have ' + (s.version || ''); l.appendChild(h);
    const up = document.createElement('button'); up.className = 'go'; up.textContent = 'Check now';
    up.addEventListener('click', async () => {
      up.textContent = 'Checking…';
      const r = await window.qazi.updateCheck();
      if (r.startsWith('ready')) { st.update = r.slice(6); gearBadge.classList.add('on'); Q.renderStack(); return; }
      up.textContent = r === 'none' ? 'Up to date' : 'Could not check';
    });
    row.append(l, up); pane.appendChild(row);
  }
  card.append(tabs, pane);
  stackList.appendChild(card);
  if (window.__v11 && window.__v11.afterRenderSettings) window.__v11.afterRenderSettings(setTab, pane, s);
}
// What Peeky can do: one row per feature, under the pill. A click on a row tries the thing itself.
const TOUR = [
  ['note', 'Now playing & Kinetic Lyrics', 'Always-on 2–4 word karaoke phrases & tap-to-seek drawer'],
  ['phone', 'Send to phone & get back', 'Scan the QR code on the same Wi-Fi — files & clipboard either way', 'beam'],
  ['pulse', 'System vitals at a glance', 'CPU, memory, drive, network graph, GPU load and heat', 'mon'],
  ['headphones', 'Hover Volume & Audio Switcher', 'Scroll mouse over pill for volume; click chip to swap output'],
  ['bell', 'Notifications', 'Grouped per app on the list; click to open that chat', 'inbox'],
  ['link', 'Smart copy', 'Copy a link, a sum or a date, then click the line'],
  ['tray', 'File shelf', 'Drop files on the pill. Drag them out when you need them'],
  ['scan', 'Text grab', 'Drag a box on the screen, the text is copied', 'ocr', 'Ctrl Alt T'],
  ['jot', 'Quick note', 'One line. "call Ali in 20m" becomes a reminder', 'notes', 'Ctrl Alt N'],
  ['clipboard', 'Clipboard history', 'Everything you copied, with images and pins', 'clips'],
  ['key', 'Passwords', 'Makes one, asks what it is for, keeps it encrypted', 'vault'],
  ['timer', 'Timer', 'Stays in sight while it runs', 'timer'],
  ['activity', 'System & Render Watchdog', 'CPU/GPU vitals, focus sounds, Temp cleanup & render alerts', 'watchdog'],
  ['wand', 'Smart En↔Fa Auto-Rescue', 'Detects wrong keyboard layout while typing — tap F8 to convert', 'settings', 'F8'],
  ['gear', 'Themes & Armored Batman', 'Liquid Glass, Armored Batman cowl/eyes, Aurora, Neon & Venom', 'settings'],
];
function renderTour() {
  $('#stack-clear').classList.add('hidden');
  const head = document.createElement('div'); head.className = 'row empty wide'; head.textContent = 'Hover the pill to open its menu';
  stackList.appendChild(head);
  TOUR.forEach(([icon, title, text, act, keys], i) => {
    const row = document.createElement('div'); row.className = 'row set sp tour' + (act ? ' can' : ''); row.style.setProperty('--i', Math.min(i + 1, 6));
    const ic = document.createElement('div'); ic.className = 'ic plain'; ic.innerHTML = svg(icon);
    const lbl = document.createElement('span'); lbl.className = 'lbl';
    const b = document.createElement('b'); b.textContent = title;
    const d = document.createElement('span'); d.className = 'dim'; d.textContent = text;
    lbl.append(b, d); row.append(ic, lbl);
    if (keys) { const k = document.createElement('span'); k.className = 'keys'; k.textContent = keys; row.appendChild(k); }
    if (act) {
      row.title = 'Try it';
      row.addEventListener('click', () => { st.holdUntil = Date.now() + 6000; const bt = $('[data-act="' + act + '"]'); if (act === 'ocr') Q.setStack(false); if (bt) bt.click(); });
    }
    stackList.appendChild(row);
  });
}

Object.assign(Q.panels, {
  watchdog: renderWatchdog,
  notes: renderNotes,
  vault: renderVault,
  beam: renderBeam,
  mon: renderMon,
  speedo: renderSpeedo,
  settings: renderSettings,
  tour: renderTour,
});
Q.markSel = markSel;
Object.assign(Q, {
  SETTINGS, SETTINGS_TABS, quickNote, parseReminder, guessSite, openGen,
  saveLogin, setNotes, beamOpen, beamClose, loadLocations,
});
})();
