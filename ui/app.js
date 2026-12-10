/* Qazi Island — renderer (single-line pill; the only thing that ever drops below it is the notification stack) */
(() => {
'use strict';
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const island = $('#island'), glow = $('#glow'), stackEl = $('#stack'), stackList = $('#stack-list'), stackHead = $('#stack-head');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ------------------------------------------------------------ icons
const S = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
const ICONS = {
  play: '<path fill="currentColor" d="M8 5.2v13.6a1 1 0 0 0 1.5.9l11-6.8a1 1 0 0 0 0-1.8l-11-6.8A1 1 0 0 0 8 5.2z"/>',
  pause: '<rect fill="currentColor" x="6" y="5" width="4.4" height="14" rx="1.2"/><rect fill="currentColor" x="13.6" y="5" width="4.4" height="14" rx="1.2"/>',
  next: '<path fill="currentColor" d="M5 6.3v11.4a.8.8 0 0 0 1.3.7l8-5.7a.8.8 0 0 0 0-1.4l-8-5.7A.8.8 0 0 0 5 6.3z"/><rect fill="currentColor" x="16.5" y="5.5" width="2.6" height="13" rx="1.2"/>',
  prev: '<path fill="currentColor" d="M19 6.3v11.4a.8.8 0 0 1-1.3.7l-8-5.7a.8.8 0 0 1 0-1.4l8-5.7a.8.8 0 0 1 1.3.7z"/><rect fill="currentColor" x="4.9" y="5.5" width="2.6" height="13" rx="1.2"/>',
  volume: `<path fill="currentColor" d="M4 9.5v5h3.5l4.5 4v-13l-4.5 4z"/><path ${S} d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>`,
  muted: `<path fill="currentColor" d="M4 9.5v5h3.5l4.5 4v-13l-4.5 4z"/><path ${S} d="M16 9.5l5 5M21 9.5l-5 5"/>`,
  shot: `<path ${S} d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><circle ${S} cx="12" cy="12" r="2.6"/>`,
  clipboard: `<rect ${S} x="6" y="5" width="12" height="15.5" rx="2.5"/><path ${S} d="M9.5 5V4.2a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1V5M9.2 11h5.6M9.2 15h3.4"/>`,
  pin: `<path ${S} d="M9 4h6l-1 6 3 3.5H7L10 10zM12 13.5V20"/>`,
  pinned: `<path fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M9 4h6l-1 6 3 3.5H7L10 10z"/><path ${S} d="M12 13.5V20"/>`,
  timer: `<circle ${S} cx="12" cy="13.5" r="7"/><path ${S} d="M12 10v3.5l2.2 1.6M9.5 3h5"/>`,
  bell: `<path ${S} d="M9.5 19.5a2.6 2.6 0 0 0 5 0M6 16.5h12c-1-1.3-1.6-2.6-1.6-5V10a4.4 4.4 0 0 0-8.8 0v1.5c0 2.4-.6 3.7-1.6 5z"/>`,
  close: `<path ${S} d="M7 7l10 10M17 7L7 17"/>`,
  more: '<circle fill="currentColor" cx="5.5" cy="12" r="1.9"/><circle fill="currentColor" cx="12" cy="12" r="1.9"/><circle fill="currentColor" cx="18.5" cy="12" r="1.9"/>',
  minus: `<path ${S} d="M6 12h12"/>`,
  plus: `<path ${S} d="M6 12h12M12 6v12"/>`,
  reset: `<path ${S} d="M5 12a7 7 0 1 0 2.2-5.1M5 5v4h4"/>`,
  note: '<path fill="currentColor" d="M10 4v10.2a3.2 3.2 0 1 0 2 3V8h5V4z"/>',
  copy: `<rect ${S} x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path ${S} d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>`,
  image: `<rect ${S} x="4" y="5" width="16" height="14" rx="3"/><circle ${S} cx="9" cy="10" r="1.6"/><path ${S} d="M5 17l4.5-4 3.5 3 2.5-2 3.5 3"/>`,
  file: `<path ${S} d="M7 3.5h6.5L18 8v10.5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2zM13 3.5V8h5"/>`,
  tray: `<path ${S} d="M4 13l2.2-7a2 2 0 0 1 1.9-1.4h7.8A2 2 0 0 1 17.8 6L20 13v4.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 13h4.5l1 2.5h5l1-2.5H20"/>`,
  download: `<path ${S} d="M12 4v10.5M7.5 10.5L12 15l4.5-4.5M5 19.5h14"/>`,
  bolt: '<path fill="currentColor" d="M13.2 2.5L5.6 13.2a.6.6 0 0 0 .5.95h4.6l-1 7.1a.4.4 0 0 0 .72.3l7.6-10.7a.6.6 0 0 0-.5-.95h-4.6l1-7.1a.4.4 0 0 0-.72-.3z"/>',
  plug: `<path ${S} d="M9 3v5M15 3v5M6.5 8h11v3.5a5.5 5.5 0 0 1-11 0zM12 17v4"/>`,
  bluetooth: `<path ${S} d="M7 7.5l10 9-5 4v-17l5 4-10 9"/>`,
  headphones: `<path ${S} d="M5 16v-3.5a7 7 0 0 1 14 0V16"/><rect ${S} x="4" y="14" width="4" height="6" rx="1.8"/><rect ${S} x="16" y="14" width="4" height="6" rx="1.8"/>`,
  jot: `<path ${S} d="M6 4h12a2 2 0 0 1 2 2v8l-6 6H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM20 14h-4a2 2 0 0 0-2 2v4M8 9h8M8 13h4"/>`,
  key: `<circle ${S} cx="8.5" cy="15.5" r="4"/><path ${S} d="M11.5 12.5L20 4M16.5 7.5l2.5 2.5M14 10l2 2"/>`,
  check: `<path ${S} d="M5 12.5l4.5 4.5L19 7.5"/>`,
  eye: `<path ${S} d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle ${S} cx="12" cy="12" r="2.6"/>`,
  user: `<circle ${S} cx="12" cy="8.5" r="3.6"/><path ${S} d="M5 20c.8-3.6 3.5-5.5 7-5.5s6.200 1.900 7 5.5"/>`,
  scan: `<path ${S} d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M8.5 9.5h7M12 9.5v6"/>`,
  wifi: `<path ${S} d="M4.5 10a11 11 0 0 1 15 0M7.5 13.2a6.6 6.6 0 0 1 9 0"/><circle fill="currentColor" cx="12" cy="17" r="1.6"/>`,
  wifioff: `<path ${S} d="M4.5 10a11 11 0 0 1 15 0M7.5 13.2a6.6 6.6 0 0 1 9 0M5 4l14 16"/><circle fill="currentColor" cx="12" cy="17" r="1.6"/>`,
  shield: `<path ${S} d="M12 3.5l7 2.6v5.4c0 4.3-2.9 7.6-7 9-4.1-1.4-7-4.7-7-9V6.1z"/><path ${S} d="M9 12l2.2 2.2 3.8-4.2"/>`,
  mic: `<rect ${S} x="9.2" y="3.5" width="5.6" height="10.5" rx="2.8"/><path ${S} d="M6 11.5a6 6 0 0 0 12 0M12 17.5v3"/>`,
  cam: `<rect ${S} x="3.5" y="7" width="12" height="10" rx="2.5"/><path ${S} d="M15.5 10.5l5-2.5v8l-5-2.5"/>`,
  link: `<path ${S} d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>`,
  calc: `<rect ${S} x="5" y="3.5" width="14" height="17" rx="2.5"/><path ${S} d="M8.5 7.5h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01"/>`,
  cal: `<rect ${S} x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path ${S} d="M4 10h16M8.5 3.5V7M15.5 3.5V7"/>`,
  drop: '<path fill="currentColor" d="M12 3.5c3.2 3.9 5.5 6.7 5.5 9.800a5.500 5.500 0 0 1-11 0c0-3.100 2.300-5.900 5.500-9.800z"/>',
  search: `<circle ${S} cx="10.5" cy="10.5" r="6"/><path ${S} d="M15 15l5 5"/>`,
  pulse: `<path ${S} d="M3 12.5h4l2.5-7 4 13 2.5-6H21"/>`,
  phone: `<rect ${S} x="7" y="3" width="10" height="18" rx="2.5"/><path ${S} d="M11 17.5h2"/>`,
  edit: `<path ${S} d="M4.5 19.5h4l10-10-4-4-10 10zM13 7l4 4"/>`,
  gear: `<circle ${S} cx="12" cy="12" r="2.8"/><path ${S} d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4L18 18M18 6l-1.6 1.6M7.6 16.4L6 18"/>`,
  monitor: `<rect ${S} x="3" y="4" width="18" height="12" rx="2.2"/><path ${S} d="M8 20h8M12 16v4"/>`,
  activity: `<path ${S} d="M3 12h4l2.5-6 4 12 2.5-6H21"/>`,
  wand: `<path ${S} d="M15 4l5 5L8 21l-5-5zM13 6l5 5"/>`,
  lyrics: `<path ${S} d="M4 7h9M4 12h7M4 17h6M16.5 15V6l3.5-1v3"/><circle fill="currentColor" cx="14.5" cy="16.2" r="2.3"/>`,
  speaker: `<rect ${S} x="5.5" y="3.5" width="13" height="17" rx="2.5"/><circle ${S} cx="12" cy="14" r="3.2"/><circle fill="currentColor" cx="12" cy="7.5" r="1.1"/>`,
};
const svg = (name) => `<svg viewBox="0 0 24 24">${ICONS[name] || ''}</svg>`;
const setIcon = (el, name) => { if (el.dataset.cur !== name) { el.innerHTML = svg(name); el.dataset.cur = name; } };
$$('[data-icon]').forEach((el) => setIcon(el, el.dataset.icon));
const badge = document.createElement('i'); badge.className = 'badge'; $('#t-inbox').appendChild(badge);
const shelfBadge = document.createElement('i'); shelfBadge.className = 'badge quiet'; $('#t-shelf').appendChild(shelfBadge);
const gearBadge = document.createElement('i'); gearBadge.className = 'badge dot'; gearBadge.title = 'An update is ready'; $('#t-gear').appendChild(gearBadge);

// ------------------------------------------------------------ state
const st = {
  hover: false, enteredAt: 0, leftAt: 0, picking: false,
  manual: null,                 // 'tools' | 'timer' chosen by the user while hovering
  notif: null, queue: [], notifEndsAt: 0,
  history: [], unseen: 0, stackOpen: false, openGroups: new Set(),       // mirrors the Windows notification center
  stackKind: 'notifs',                             // what the stack under the pill lists: 'notifs' | 'files' | 'clips'
  clips: [],                                       // clipboard history (previews; the full texts stay in the main process)
  dragOut: false,                                  // a shelf file is being dragged out right now
  hudUntil: 0,                                     // short status line (copied / charger / Bluetooth / files held)
  shelf: [], dragAt: 0, heldHidden: false,         // files parked on the pill; heldHidden when folded via three dots
  scrubbing: false,
  volUntil: 0, volSeen: false, vol: 50, mute: false, volLocalAt: 0, volApp: '',
  media: { active: false, playing: false, title: '', artist: '', pos: 0, dur: 0, at: 0, key: '', video: false },
  pausedAt: 0, force: null,
  // menu mode: while music plays the pill behaves like the normal clock/menu instead of the player,
  // and stays that way until the user switches back to the track
  menuMode: false,
  // settings
  autoHide: true, hideVideo: true, calendar: 'gregorian', deviceAlerts: true, shelfOn: true, visuals: true,
  // auto-hide: tuck above the screen edge while an app window sits underneath (always for fullscreen apps)
  covered: false, full: false, game: false, gamePeek: false, tucked: false, peekSince: 0, revealUntil: 0,
  typing: false, holdUntil: 0,                     // a text field is open on the pill / something opened from outside stays put
  parked: false,                                   // a password step waits on the pill while the user works in another window
  keys: false,                                     // a search box under the pill holds the keyboard
  face: 'eyes', settings: {}, notes: [], vault: { items: [] }, ctx: {}, lastUser: '',
  vaultQ: '', vaultSel: 0,                         // the search over saved passwords, and the row Enter would copy
  gen: { pass: '', len: 18, symbols: true },
  skin: 'black',                                   // what the pill wears at rest
  net: { online: true, vpn: '', proxy: false }, sensors: { mic: [], cam: [] },
  telem: {}, agent: { state: 'idle' }, ambientMode: 'off', caches: null,
  smartCopy: true, hudAct: null, muteClipUntil: 0, react: true, soundFx: true,
  gameStealth: true, agentPulse: true, watchdogAlerts: true, chameleonGlass: true, persianHotkeys: true,
  rescueUntil: 0,
  liquidGlass: true, lyricsMode: true,
  lyrics: { key: '', status: '', track: '', artist: '', synced: [], plain: '', instrumental: false, offsetMs: 0 },
  lyricsIdx: -1, lyricsUserScrollAt: 0, lyricsQueryOpen: false, outputs: [],
  onSecondary: false, monitorCount: 1, dualMonitors: false, secondaryAlwaysOpen: true, pillDrag: false,
};
// the window takes the mouse only while the cursor is on the island (or a text field is open)
let mouseSent = null;
function syncMouse(force) {
  const want = st.hover || (st.typing && !st.parked) || st.dragOut || st.pillDrag;
  if (force || want !== mouseSent) { mouseSent = want; window.qazi.setInteractive(want); }
}
setInterval(() => { if (mouseSent) syncMouse(true); }, 500);      // fallback heartbeat only while window is interactive
const timer = { left: 25 * 60000, total: 25 * 60000, endAt: 0, running: false, done: false };
const pad = (n) => String(n).padStart(2, '0');
const faDigits = (s) => String(s).replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
const fWeek = new Intl.DateTimeFormat('en-GB', { weekday: 'short' });
const CALENDARS = ['gregorian', 'shamsi', 'shamsi-fa', 'both'];
const rmMq = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
const _ = {
  cur: 'idle', lastMediaW: 0, sideN: null, morphUntil: 0,
  idleSettled: false, tuckSettled: false, lastTopCleared: false,
  prefersReducedMotion: !!(rmMq && rmMq.matches),
  lookNow: null, lookDrawn: 'sky', skyA: 0, aura: null,
  bass: 0, bassSlow: 0, energy: 0, glMode: 0.0, glActiveUntil: 0,
  liveDragMag: 0, liveDragHot: false, liveDragCharge: 0, liveAbsorbing: false, liveAbsorbP: 0,
  liveDirX: 0, liveDirY: 0, liveApproachX: -1, prevMergeHot: false,
  mergePullActive: false, dragGlowActive: false, flowT: 0, suppressClickUntil: 0,
};
if (rmMq && rmMq.addEventListener) rmMq.addEventListener('change', (e) => { _.prefersReducedMotion = e.matches; });
const Q = window.__qazi = {
  _, panels: {},
  $, $$, island, glow, stackEl, stackList, stackHead, clamp, pad, faDigits, fWeek, CALENDARS,
  svg, setIcon, gearBadge, st, timer, syncMouse,
};

const pillBox = { left: 448, top: 8, width: 84, height: 36, right: 532, bottom: 44, cx: 490, cy: 26 };
function refreshPillBox() {
  const r = island.getBoundingClientRect();
  if (r.width > 0) {
    pillBox.left = r.left; pillBox.top = r.top; pillBox.width = r.width; pillBox.height = r.height;
    pillBox.right = r.right; pillBox.bottom = r.bottom;
    pillBox.cx = (r.left + r.right) * 0.5; pillBox.cy = (r.top + r.bottom) * 0.5;
  }
}
window.addEventListener('resize', refreshPillBox);
island.addEventListener('transitionend', (e) => { if (e.propertyName === 'width' || e.propertyName === 'height' || e.propertyName === 'transform') refreshPillBox(); });

// _.idleSettled / _.tuckSettled live on Q._
function wakeVisuals() {
  _.idleSettled = false;
  _.tuckSettled = false;
  if (Q.glPoke) Q.glPoke(420);
}
const views = Object.fromEntries($$('.view').map((v) => [v.dataset.view, v]));
// _.cur lives on Q._

// music counts only when it is not a video and nothing is running fullscreen (a film, a game)
const musicOn = () => st.media.active && !(st.hideVideo && (st.media.video || st.full));

const glanceOpen = () => st.onSecondary && st.secondaryAlwaysOpen;
function pickView() {
  const now = Date.now();
  if (st.force) return st.force;
  if (st.game && st.gamePeek) return 'game';
  if (st.typing) return 'input';
  if (dragging()) return 'drop';
  if (now < st.rescueUntil) return 'rescue';
  if (st.notif) return 'notif';
  if (now < st.volUntil) return 'vol';
  if (now < st.hudUntil) return 'hud';
  if (st.manual) return st.manual;
  if (st.shelfOn && st.shelf.length && !st.heldHidden) return 'held';      // held files stay on the pill until they are taken out
  const m = st.media;
  if (musicOn() && !st.menuMode && (m.playing || now - st.pausedAt < 12000)) return 'media';
  if (st.hover && now - st.enteredAt > 130) return 'tools';
  if ((st.hover || now - st.leftAt < 380) && _.cur === 'tools') return 'tools';
  return glanceOpen() ? 'tools' : 'idle';
}
const dragging = () => st.shelfOn && Date.now() - st.dragAt < 350;
function updateTuck() {
  const now = Date.now();
  const glance = glanceOpen();
  const want = !st.force && !st.pillDrag && !st.gamePeek && (st.game || (glance ? (st.full && st.hideVideo) : (st.full || (st.autoHide && st.covered))));
  // dwelling on the very top edge of the screen peeks the island back out (disabled during fullscreen games unless Ctrl+Alt+G)
  if (want && !st.game && st.tucked && st.peekSince && now - st.peekSince > 220) { st.revealUntil = now + 1400; st.peekSince = 0; }
  const reveal = st.gamePeek || (!st.game && (st.notif || now < st.rescueUntil || now < st.volUntil || now < st.hudUntil || dragging() || st.dragOut || st.scrubbing || st.hover || st.typing || timer.running || (st.shelfOn && st.shelf.length && !st.full) || st.stackOpen || st.manual === 'gen' || now < st.revealUntil || now < st.holdUntil || (!st.tucked && now - st.leftAt < 900)));
  const tucked = !!(want && !reveal);
  island.classList.toggle('full', st.full);
  island.classList.toggle('game', st.game && !st.gamePeek);
  if (tucked !== st.tucked) {
    st.tucked = tucked;
    _.tuckSettled = false;
    _.idleSettled = false;
    island.classList.toggle('tucked', tucked);
    glow.classList.toggle('off', tucked);
    if (tucked && st.hover) { st.hover = false; island.classList.remove('hover'); syncMouse(); }
    if (tucked) window.qazi.setPillWidth(0);
    if (!tucked) {
      evalHover(st.cx, st.cy); wakeVisuals();
      if (st.skin === 'batman' && window.__v11 && window.__v11.batSurge) window.__v11.batSurge();
    }
  }
  const lyrBtn = $('#b-lyr');
  if (lyrBtn) lyrBtn.classList.toggle('active', !!(st.stackOpen && st.stackKind === 'lyrics'));
}
let lyrGlideT = 0, prevPillW = 84, mblurPulseT = 0;
function render() {
  // nothing closes while a file is on its way out, while typing, or right after it was opened from the tray / a shortcut
  const now = Date.now(), away = !st.hover && !st.dragOut && !st.typing && now > st.holdUntil;
  // vault, active phone beam and live eyedropper stay open while user works with another window or screen area
  if (st.stackOpen && st.stackKind !== 'vault' && st.stackKind !== 'beam' && st.stackKind !== 'eyedrop' && away && now - st.leftAt > 650) setStack(false);
  if (away && !st.stackOpen && now - st.leftAt > 380 && st.manual !== 'gen') st.manual = null;
  const viz = st.media.playing && musicOn() && st.visuals;
  if (viz !== st.vizOn) { st.vizOn = viz; window.qazi.setViz(viz); }
  updateTuck();
  if (!st.tucked && st.cx !== undefined) hoverNow();      // the pill may have grown or shrunk under a resting cursor
  island.classList.toggle('dropping', dragging());
  if (dragging() && _.cur === 'idle') Q.emote('gulp', 450);
  if (st.tucked) {
    stopAllMarquees();
    if (rescueBarAnim) { rescueBarAnim.cancel(); rescueBarAnim = null; }
    clearTimeout(mblurPulseT);
    island.classList.remove('mblur-x', 'mblur-drag');
    island.classList.remove('lyric-mode', 'lyr-glide');
    _.lastMediaW = 0;
    if (island.dataset.w !== 'tuck') { island.dataset.w = 'tuck'; island.style.width = '56px'; window.qazi.setPillWidth(0); }
    return;
  }
  const prevCur = _.cur;
  const v = pickView();
  if (v !== _.cur) {
    const was = _.cur;
    views[_.cur].classList.remove('on');
    views[v].classList.add('on');
    _.cur = v;
    document.body.classList.toggle('bat-idle', st.skin === 'batman' && _.cur === 'idle' && !st.tucked);
    if (v === 'tools' && was === 'idle' && st.hover && !st.pillDrag) Q.sfx.tick();
    if (st.skin === 'batman' && (was === 'idle' || v === 'idle')) {
      if (Q.spawnBatSwarm) Q.spawnBatSwarm(v !== 'idle');
      if (v !== 'idle' && Q.spawnEdgeSweep) Q.spawnEdgeSweep(0.85);
      if (was === 'idle' && v !== 'idle' && window.__v11 && window.__v11.batSonar) window.__v11.batSonar();
    }
    if (v === 'media') if (Q.syncLyricLine) Q.syncLyricLine(false);
    if (Q.glPoke) Q.glPoke(540);
  }
  if (_.cur !== 'hud') stopMarquee($('#h-text'));
  if (_.cur !== 'notif') stopMarquee($('#n-body'));
  if (_.cur !== 'rescue' && rescueBarAnim) { rescueBarAnim.cancel(); rescueBarAnim = null; }
  document.body.classList.toggle('bat-idle', st.skin === 'batman' && _.cur === 'idle' && !st.tucked);
  const isLyrMode = _.cur === 'media' && !st.tucked && !!$('.meta')?.classList.contains('has-lyric');
  island.classList.toggle('lyric-mode', isLyrMode);

  let w;
  if (isLyrMode) {
    const rawW = clamp(Math.ceil(views.media.offsetWidth) + 12, 180, 740);
    if (prevCur === 'media' && _.lastMediaW > 0 && Math.abs(rawW - _.lastMediaW) < 14) {
      w = _.lastMediaW;
    } else {
      w = rawW;
      if (prevCur === 'media' && _.lastMediaW > 0 && Math.abs(rawW - _.lastMediaW) >= 22) {
        island.classList.add('lyr-glide');
        clearTimeout(lyrGlideT);
        lyrGlideT = setTimeout(() => island.classList.remove('lyr-glide'), 460);
      }
    }
    _.lastMediaW = w;
  } else {
    w = clamp(Math.ceil(views[_.cur].offsetWidth), 70, 940);
    if (_.cur !== 'media') _.lastMediaW = 0;
  }

  const isCompact = document.body.classList.contains('size-compact');
  const isWide = document.body.classList.contains('size-wide');
  const targetH = isCompact ? 32 : isWide ? 40 : 36;
  const targetTop = st.skin === 'batman' ? 15 : 8;
  pillBox.top = targetTop; pillBox.height = targetH; pillBox.bottom = targetTop + targetH; pillBox.cy = targetTop + targetH * 0.5;

  if (island.dataset.w !== String(w) || (st.tucked === false && island.dataset.w === 'tuck')) {
    const dw = Math.abs(w - prevPillW);
    prevPillW = w;
    if (dw >= 65 && !(isLyrMode && prevCur === 'media') && !_.prefersReducedMotion && (st.settings?.fxLevel || 'cinema') !== 'minimal' && !(st.skin === 'batman' && _.cur === 'idle')) {
      island.classList.add('mblur-x');
      clearTimeout(mblurPulseT);
      mblurPulseT = setTimeout(() => island.classList.remove('mblur-x'), 135);
    }
    island.dataset.w = w;
    island.style.width = w + 'px';
    glow.style.width = w + 50 + 'px'; glow.style.marginLeft = -(w + 50) / 2 + 'px';
    const vw = window.innerWidth || 980;
    pillBox.width = w; pillBox.left = (vw - w) * 0.5; pillBox.right = pillBox.left + w; pillBox.cx = vw * 0.5;
    window.qazi.setPillWidth(w);
    _.morphUntil = performance.now() + 420;
    wakeVisuals();
    if (_.sideN) placeSide(w);
  }
}
// Smart idle scheduling: runs ~2x/s when at rest, snaps to 14x/s while interacting or animating
let renderedAt = 0;
setInterval(() => {
  const now = Date.now();
  const live = st.hover || st.stackOpen || st.typing || st.notif || st.manual || st.dragOut || st.scrubbing || st.peekSince || st.force || st.gamePeek
    || now < st.hudUntil + 400 || now < st.rescueUntil + 350 || now < st.volUntil + 400 || now < st.revealUntil + 400 || now < st.holdUntil + 400
    || now - st.leftAt < 1500 || now - st.dragAt < 700 || now - st.enteredAt < 400;
  const atPureIdle = _.cur === 'idle' && !st.media.playing && !st.pillDrag;
  if (live || (!atPureIdle && now - renderedAt >= 450)) { renderedAt = now; render(); }
}, 70);

// ------------------------------------------------------------ cursor: coalesced hover, specular rim, eye gaze, shake dizzy & drag detection
let shakeLastX = 0, shakeDir = 0, shakeFlips = 0, shakeFirstT = 0, cursorInsideNear = false;
let lastDown = 0, lostClicks = 0, pressTrack = null;
let lastLx = '', lastLy = '', lastBatRy = '', lastBatRx = '', lastMx = '', lastMy = '';
window.qazi.onCursor(({ x, y }) => {
  st.cx = x; st.cy = y;
  if (pressTrack && !st.pillDrag && !st.typing && !st.dragOut) {
    if (Math.hypot(x - pressTrack.x, y - pressTrack.y) > 7) {
      clearTimeout(pressTrack.tm);
      pressTrack = null;
      _.suppressClickUntil = Date.now() + 60000;
      st.pillDrag = true;
      Q.sfx.grab();
      window.qazi.pillDragStart();
    }
  }
  const cowlEl = $('#i-cowl');
  let nextLx = '0px', nextLy = '0px', nextBatRy = '0deg', nextBatRx = '0deg';
  if (!st.pillDrag && !_.mergePullActive && !st.tucked && _.cur === 'idle') {
    const dxG = x - pillBox.cx, dyG = y - pillBox.cy, dG = Math.hypot(dxG, dyG);
    const k = dG < 420 && dG > 1 ? Math.min(1, dG / 120) : 0;
    const edgeBias = (st.dualMonitors && Math.abs(dxG) > 320) ? Math.sign(dxG) * 1.8 : 0;
    nextLx = (k ? dxG / dG * 2.4 * k : edgeBias).toFixed(2) + 'px';
    nextLy = (k ? dyG / dG * 1.6 * k : 0).toFixed(2) + 'px';
    if (cowlEl && st.skin === 'batman' && k > 0) {
      nextBatRy = ((dxG / dG) * 6.5 * k).toFixed(2) + 'deg';
      nextBatRx = ((-dyG / dG) * 5.0 * k).toFixed(2) + 'deg';
    }
  }
  if (nextLx !== lastLx) { lastLx = nextLx; face.style.setProperty('--lx', nextLx); }
  if (nextLy !== lastLy) { lastLy = nextLy; face.style.setProperty('--ly', nextLy); }
  if (cowlEl) {
    if (nextBatRy !== lastBatRy) { lastBatRy = nextBatRy; cowlEl.style.setProperty('--bat-ry', nextBatRy); }
    if (nextBatRx !== lastBatRx) { lastBatRx = nextBatRx; cowlEl.style.setProperty('--bat-rx', nextBatRx); }
  }
  if (!st.tucked) {
    const r = pillBox;
    const dx = x - r.cx, dy = y - r.cy;
    cursorInsideNear = Math.hypot(dx, dy) < 260;
    if (cursorInsideNear && r.width > 10) {
      const mx = clamp((x - r.left) / r.width, 0, 1);
      const my = clamp((y - r.top) / r.height, 0, 1);
      const nextMx = (mx * 100).toFixed(1) + '%';
      const nextMy = (my * 100).toFixed(1) + '%';
      if (nextMx !== lastMx) { lastMx = nextMx; island.style.setProperty('--mx', nextMx); }
      if (nextMy !== lastMy) { lastMy = nextMy; island.style.setProperty('--my', nextMy); }
      if (Q.glSetMouse) Q.glSetMouse(mx, my);
    }
    if (cursorInsideNear) wakeVisuals();
    if (_.cur === 'idle' && st.face === 'eyes' && !st.pillDrag && !_.mergePullActive && Math.hypot(dx, dy) < 170) {
      const mx = x - shakeLastX;
      if (Math.abs(mx) > 10) {
        const s = mx > 0 ? 1 : -1;
        if (shakeDir && s !== shakeDir) {
          const now = performance.now();
          if (now - shakeFirstT > 650) { shakeFlips = 1; shakeFirstT = now; }
          else shakeFlips++;
          if (shakeFlips >= 4) { shakeFlips = 0; Q.emote('dizzy', 1400); }
        }
        shakeDir = s; shakeLastX = x;
      }
    }
  } else cursorInsideNear = false;
  evalHover(x, y);
});
function evalHover(x, y) {
  if (x === undefined) return;
  if (st.tucked) {     // stay click-through; hovering the peeking Batman eyes (y<=24) or bezel (y<=4) brings the whole menu out
    const edgeH = (st.skin === 'batman' && !st.full && !st.game) ? 24 : 4;
    const inZone = Math.abs(x - (window.innerWidth || 980) / 2) < 62 && y <= edgeH;
    if (!inZone) st.peekSince = 0; else if (!st.peekSince) st.peekSince = Date.now();
    return;
  }
  if (hoverNow()) render();
}
function hoverNow() {
  const x = st.cx, y = st.cy, r = pillBox;
  const batPadB = document.body.classList.contains('bat-idle') ? 20 : 8;
  const batPadT = document.body.classList.contains('bat-idle') ? 14 : 10;
  let inside = x >= r.left - 6 && x <= r.right + 6 && y >= r.top - batPadT && y <= r.bottom + batPadB;
  if (!inside && st.stackOpen) {      // the stack and the gap leading to it count as "on the island"
    const s = stackEl.getBoundingClientRect();
    inside = x >= s.left - 4 && x <= s.right + 4 && y >= r.bottom && y <= s.bottom + 10;
  }
  if (!inside && st.force === 'cmd') {
    const cd = $('#cmd-drop');
    if (cd && cd.classList.contains('open')) {
      const c = cd.getBoundingClientRect();
      inside = x >= c.left - 4 && x <= c.right + 4 && y >= r.bottom && y <= c.bottom + 8;
    }
  }
  if (!inside && _.sideN) { const s = side.getBoundingClientRect(); inside = x >= s.left - 8 && x <= s.right + 4 && y >= s.top - 6 && y <= s.bottom + 6; }
  if (inside === st.hover || st.dragOut || st.pillDrag) return false;       // mid-drag the window must not switch to click-through
  st.hover = inside;
  island.classList.toggle('hover', inside && !st.stackOpen && !st.typing);
  syncMouse();
  if (inside) {
    st.enteredAt = Date.now(); wakeVisuals();
    if (st.skin === 'batman' && _.cur === 'idle' && !st.tucked && window.__v11 && window.__v11.batGlint) window.__v11.batGlint();
  } else st.leftAt = Date.now();
  return true;
}

// Every press that Windows delivers to the island is announced here too. If the page's own event for it never
// arrives (it has happened: the pill looked alive but ignored clicks), the click is carried out anyway.
document.addEventListener('pointerdown', () => { lastDown = performance.now(); pressTrack = null; }, true);
window.qazi.onPress(({ x, y }) => {
  const at = performance.now();
  const el = document.elementFromPoint(x, y);
  const canDrag = el && island.contains(el) && !el.closest('input, #seek, .hf, [draggable="true"]');
  const tm = setTimeout(() => {
    if (pressTrack && pressTrack.tm === tm) pressTrack = null;
    if (Math.abs(lastDown - at) < 700 || st.dragOut || st.pillDrag) return;
    const curEl = document.elementFromPoint(x, y);
    window.qazi.lostClick(`#${++lostClicks} at ${Math.round(x)},${Math.round(y)} on ${curEl ? curEl.tagName + '#' + curEl.id : 'nothing'} view=${_.cur}`);
    const target = curEl && curEl.closest('button, .row, [data-view="notif"], [data-view="vol"], [data-view="hud"], .hf, #side, #t-date, input');
    if (target) { if (target.tagName === 'INPUT') target.focus(); else target.click(); }
  }, 260);
  if (canDrag && Math.abs(lastDown - at) > 60 && !st.typing && !st.stackOpen && !st.scrubbing) {
    pressTrack = { x, y, tm };
  }
});
window.qazi.onRelease(() => {
  if (pressTrack) { clearTimeout(pressTrack.tm); pressTrack = null; }
  setTimeout(() => { if (st.scrubbing) if (Q.endScrub) Q.endScrub(true); }, 120);
});   // a scrub whose mouse-up went elsewhere

function bump() { island.classList.remove('bump'); void island.offsetWidth; island.classList.add('bump'); }
let flashT = 0;
function flash(text, color) {
  const f = $('#flash');
  f.textContent = '';
  if (color) { const i = document.createElement('i'); i.style.background = color; f.appendChild(i); }
  f.appendChild(document.createTextNode(text));
  f.classList.add('on');
  clearTimeout(flashT);
  flashT = setTimeout(() => f.classList.remove('on'), 1600);
}

// ------------------------------------------------------------ scrolling text
// A line that does not fit travels to its end and back, forever, so it can be read in full.
// Returns how long one pass takes (ms), or 0 when the text already fits.
const activeMarquees = new Set();
function stopMarquee(box) {
  if (!box) return;
  if (box._anim) { box._anim.cancel(); box._anim = null; }
  box.classList.remove('mq-on');
  activeMarquees.delete(box);
}
function stopAllMarquees(keepBox) {
  for (const b of [...activeMarquees]) {
    if (b !== keepBox) stopMarquee(b);
  }
}
function startMarquee(box, brisk) {
  stopMarquee(box);
  if (!box || st.tucked || !box.isConnected || _.prefersReducedMotion) return 0;
  const vw = box.closest('.view');
  if (vw && !vw.classList.contains('on')) return 0;
  const stk = box.closest('#stack');
  if (stk && (!st.stackOpen || !stk.classList.contains('open'))) return 0;
  const inner = box.firstElementChild;
  if (!inner || box.scrollWidth - box.clientWidth < 6) return 0;
  box.classList.add('mq-on');
  const over = inner.offsetWidth - box.clientWidth;
  if (over < 1) { stopMarquee(box); return 0; }
  const txt = inner.textContent || '';
  const firstStrong = txt.match(/[A-Za-z\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/);
  const rtl = (firstStrong ? /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/.test(firstStrong[0]) : false) || box.dir === 'rtl';
  const pass = over / (brisk ? 85 : 42) * 1000, pause = brisk ? 550 : 1100, D = pass + pause * 2;
  const to = `translateX(${rtl ? over : -over}px)`;
  box._anim = inner.animate([
    { transform: 'translateX(0)', offset: 0 }, { transform: 'translateX(0)', offset: pause / D },
    { transform: to, offset: 1 - pause / D }, { transform: to, offset: 1 },
  ], { duration: D, iterations: Infinity, direction: 'alternate', easing: 'linear' });
  activeMarquees.add(box);
  return pass + pause;
}

// ------------------------------------------------------------ status line (copied / charger / Bluetooth / files held)
function showHud(icon, title, text, ms, tone) {
  if (st.hideVideo && st.full) return;            // never interrupt a fullscreen film or game for this
  const ic = $('#h-icon');
  ic.innerHTML = svg(icon); ic.dataset.cur = icon; ic.className = 'glyph' + (tone ? ' ' + tone : ''); ic.style.color = '';
  st.hudAct = null; views.hud.classList.remove('act');
  $('#h-title').textContent = title || '';
  const box = $('#h-text');
  stopMarquee(box);
  box.firstElementChild.textContent = text || '';
  box.classList.toggle('empty', !text);
  st.hudUntil = Date.now() + (ms || 1700);
  render();
  startMarquee(box, true);
}

// some status lines can be clicked (open the copied link, copy the answer of a sum)
views.hud.addEventListener('click', () => {
  const a = st.hudAct;
  if (!a) return;
  st.hudAct = null; st.hudUntil = 0; a(); render();
});

// ------------------------------------------------------------ notifications (same line, then back)
function showNotif(n) {
  if (!n.title && !n.body) return;
  st.queue.push(n);
  if (st.queue.length > 6) st.queue.shift();
  if (!st.notif && !_.sideN) nextNotif();
}
function paintIcon(el, n) {
  if (n.icon) { el.style.backgroundImage = `url(data:image/png;base64,${n.icon})`; el.textContent = ''; }
  else { el.style.backgroundImage = ''; el.textContent = (n.app || n.title || '•').trim().charAt(0).toUpperCase(); }
}
// While the pill is being used (its menu, a list under it, a text field), a notification must not take the pill
// away from under the cursor: it shows as a small chip beside the pill instead. Click the chip to open it.
const side = $('#side');
let sideT = 0;
const inUse = () => !st.tucked && (st.stackOpen || st.typing || !!st.manual || (st.hover && _.cur === 'tools'));
function placeSide(targetW) {
  const w = Number(targetW) || Number(island.dataset.w) || island.clientWidth || 84;
  const leftPx = Math.round(490 + w / 2 + 8);
  if (leftPx > 910) {
    side.style.display = 'none';
    side.style.maxWidth = '0px';
    return;
  }
  side.style.display = '';
  side.style.left = clamp(leftPx, 10, 910) + 'px';
  side.style.maxWidth = Math.max(30, 970 - leftPx) + 'px';
}
function sideShow(n) {
  _.sideN = n;
  paintIcon(side.firstElementChild, n);
  side.lastElementChild.textContent = n.title || n.body || n.app || '';
  side.title = [n.app, n.title, n.body].filter(Boolean).join(' — ');
  placeSide(); side.classList.add('on');
  clearTimeout(sideT); sideT = setTimeout(sideHide, n.long ? 8000 : st.notifMs || 4000);
}
function sideHide() {
  clearTimeout(sideT); side.classList.remove('on'); _.sideN = null;
  if (st.queue.length) setTimeout(nextNotif, 350);
}
side.addEventListener('click', () => {
  const n = _.sideN;
  if (n) {
    if (n.action === 'dnd') window.qazi.action('dnd');
    else if (n.action === 'download') window.qazi.openDownload(n.path);
    else if (n.action === 'update') window.qazi.updateInstall();
    else if (n.action === 'whatsnew') window.qazi.openUrl('https://github.com/raminturne/peeky/releases/tag/v' + n.version);
    else if (n.action === 'note') { st.holdUntil = Date.now() + 5000; setStack(true, 'notes'); }
    else if (n.action === 'tour') { st.holdUntil = Date.now() + 9000; st.revealUntil = Date.now() + 9000; setStack(true, 'tour'); }
    else if (n.aumid) { window.qazi.activate(n.id, n.aumid); dropHistory(n.id); }
  }
  sideHide();
});
function nextNotif() {
  const n = st.queue.shift();
  if (!n) return;
  if (inUse()) { sideShow(n); return; }
  paintIcon($('#n-icon'), n);
  $('#n-app').textContent = n.app && n.app !== n.title ? n.app : '';
  $('#n-title').textContent = n.title || '';
  const box = $('#n-body'), body = (n.body || '').replace(/\s+/g, ' ').trim();
  stopMarquee(box);
  box.firstElementChild.textContent = body;
  box.classList.toggle('empty', !body);
  if (window.__v11 && window.__v11.onShowNotif) window.__v11.onShowNotif(n);
  st.notif = n;
  bump(); render();
  startMarquee(box, true);                 // long text travels while it is up, but never keeps the notification up
  const base = st.notifMs || 4000;
  st.notifEndsAt = Date.now() + (n.long ? Math.max(base, 8000) : st.queue.length ? Math.min(base, 2800) : base);
  st.notifHovered = false;
}
function endNotif() {
  st.notif = null;
  render();
  setTimeout(() => { if (!st.notif) stopMarquee($('#n-body')); }, 400);
  if (st.queue.length) setTimeout(nextNotif, 380);
}
setInterval(() => {
  if (!st.notif) return;
  if (st.hover) { st.notifHovered = true; return; }             // resting the cursor on it holds it
  if (st.notifHovered) { st.notifHovered = false; st.notifEndsAt = Math.min(st.notifEndsAt, Date.now() + 450); }   // let go: it leaves right away
  if (Date.now() > st.notifEndsAt) endNotif();
}, 120);
// click = what a click on the real Windows notification does (open that chat / page), then dismiss
views.notif.addEventListener('click', () => {
  const n = st.notif;
  if (n) {
    if (n.action === 'dnd') window.qazi.action('dnd');
    else if (n.action === 'download') window.qazi.openDownload(n.path);
    else if (n.action === 'update') window.qazi.updateInstall();
    else if (n.action === 'whatsnew') window.qazi.openUrl('https://github.com/raminturne/peeky/releases/tag/v' + n.version);
    else if (n.action === 'note') { st.holdUntil = Date.now() + 5000; setStack(true, 'notes'); }
    else if (n.action === 'tour') { st.holdUntil = Date.now() + 9000; st.revealUntil = Date.now() + 9000; setStack(true, 'tour'); }
    else if (n.aumid) { window.qazi.activate(n.id, n.aumid); dropHistory(n.id); }
  }
  endNotif();
});

// ------------------------------------------------------------ notification stack
function updateBadge() {       // the count lives on the bell inside the menu only — nothing is added next to the clock
  badge.textContent = st.unseen > 9 ? '9+' : st.unseen;
  badge.classList.toggle('on', st.unseen > 0);
}
const rel = (ts) => {
  const m = Math.floor((Date.now() - ts) / 60000);
  return m < 1 ? 'now' : m < 60 ? m + 'm' : m < 1440 ? Math.floor(m / 60) + 'h' : Math.floor(m / 1440) + 'd';
};
function renderFiles() {
  $('#stack-clear').textContent = 'Clear shelf';
  $('#stack-clear').classList.toggle('hidden', !st.shelf.length);
  if (!st.shelf.length) {
    const e = document.createElement('div'); e.className = 'row empty wide'; e.textContent = 'Drop files on the pill to hold them';
    stackList.appendChild(e); return;
  }
  if (window.__v11 && window.__v11.renderShelfActions) window.__v11.renderShelfActions();
  st.shelf.forEach((f, i) => {
    const row = document.createElement('div'); row.className = 'row file'; row.style.setProperty('--i', Math.min(i, 6));
    row.draggable = true; row.title = 'Drag this out to drop the file somewhere — click to show it in its folder';
    const ic = document.createElement('div'); ic.className = 'ic plain';
    if (f.icon) ic.style.backgroundImage = `url(data:image/png;base64,${f.icon})`; else ic.innerHTML = svg('file');
    const box = document.createElement('span'); box.className = 'mqbox'; box.dir = 'auto';
    const mq = document.createElement('span'); mq.className = 'mq';
    const b = document.createElement('b'); b.textContent = f.name; mq.appendChild(b);
    box.appendChild(mq);
    const x = document.createElement('button'); x.className = 'x show'; x.title = 'Take off the shelf (the file itself is not touched)'; x.innerHTML = svg('close');
    row.append(ic, box, x);
    row.addEventListener('mouseenter', () => startMarquee(box));
    row.addEventListener('mouseleave', () => stopMarquee(box));
    row.addEventListener('dragstart', (e) => { e.preventDefault(); window.qazi.shelfDrag([f.path]); });
    row.addEventListener('click', () => window.qazi.shelfReveal(f.path));
    x.addEventListener('click', (e) => { e.stopPropagation(); window.qazi.shelfRemove(f.path); });
    stackList.appendChild(row);
  });
}
function renderClips() {
  const loose = st.clips.filter((c) => !c.pinned).length;
  $('#stack-clear').textContent = 'Clear history';
  $('#stack-clear').classList.toggle('hidden', !loose);
  if (!st.clips.length) {
    const e = document.createElement('div'); e.className = 'row empty wide'; e.textContent = 'Whatever you copy shows up here';
    stackList.appendChild(e); return;
  }
  st.clips.forEach((c, i) => {
    const row = document.createElement('div'); row.className = 'row clip' + (c.pinned ? ' pinned' : ''); row.style.setProperty('--i', Math.min(i, 6));
    row.title = 'Click to copy it again';
    const pin = document.createElement('button'); pin.className = 'pin'; pin.title = c.pinned ? 'Unpin' : 'Pin (kept on top, and after a restart)'; pin.innerHTML = svg(c.pinned ? 'pinned' : 'pin');
    const box = document.createElement('span'); box.className = 'mqbox'; box.dir = 'auto';
    const mq = document.createElement('span'); mq.className = 'mq'; mq.textContent = c.preview + (c.len > c.preview.length + 20 ? '…' : '');
    box.appendChild(mq);
    const tm = document.createElement('span'); tm.className = 'tm dim';
    const x = document.createElement('button'); x.className = 'x'; x.title = 'Remove'; x.innerHTML = svg('close');
    if (c.kind === 'image') {       // a copied picture: its thumbnail and size
      const im = document.createElement('img'); im.className = 'thumb'; im.src = 'data:image/png;base64,' + c.thumb; im.draggable = false;
      box.classList.add('dim'); tm.innerHTML = '';
      row.append(pin, im, box, tm, x);
    } else {
      tm.textContent = c.len > 999 ? Math.round(c.len / 1000) + 'k' : c.len; tm.title = c.len + ' characters';
      row.append(pin, box, tm, x);
    }
    row.addEventListener('mouseenter', () => startMarquee(box));
    row.addEventListener('mouseleave', () => stopMarquee(box));
    row.addEventListener('click', () => { window.qazi.clipCopy(c.id); flash('Copied — paste with Ctrl+V'); });
    pin.addEventListener('click', (e) => { e.stopPropagation(); window.qazi.clipPin(c.id); });
    x.addEventListener('click', (e) => { e.stopPropagation(); window.qazi.clipRemove(c.id); });
    stackList.appendChild(row);
  });
}
function setClips(list) {
  st.clips = Array.isArray(list) ? list : [];
  if (st.stackOpen && st.stackKind === 'clips') { const y = stackList.scrollTop; renderStack(); stackList.scrollTop = y; }
}
window.qazi.onClips(setClips);
window.qazi.clipsGet().then(setClips);

function stopStackMarquees() {
  for (const b of [...activeMarquees]) {
    if (b.id !== 'h-text' && b.id !== 'n-body') stopMarquee(b);
  }
}
function renderStack() {
  stopStackMarquees();
  stackList.textContent = '';
  stackList.classList.toggle('panel', ['settings', 'beam', 'mon', 'media-card', 'mixer', 'deck', 'eyedrop', 'mirror', 'watchdog', 'lyrics'].includes(st.stackKind));
  if (st.stackKind !== 'vault' && stackHead.dataset.kind) { stackHead.textContent = ''; stackHead.dataset.kind = ''; stackHead.classList.remove('on'); }
  if (st.stackKind === 'files') { renderFiles(); return; }
  if (st.stackKind === 'clips') { renderClips(); return; }
  if (Q.panels[st.stackKind]) { Q.panels[st.stackKind](); return; }
  if (window.__v11 && window.__v11.renderStack && window.__v11.renderStack(st.stackKind)) return;
  $('#stack-clear').textContent = 'Clear all';
  $('#stack-clear').classList.toggle('hidden', !st.history.length);
  if (!st.history.length) {
    const e = document.createElement('div'); e.className = 'row empty'; e.textContent = 'No notifications';
    stackList.appendChild(e); return;
  }
  // Grouped per-app piles: newest shows a count pill; click expands the app's group
  const groups = new Map();
  for (const n of st.history) { const k = n.aumid || n.app || '?'; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(n); }
  let i = 0;
  const line = (n, extra) => {
    const row = document.createElement('div'); row.className = 'row' + (extra ? ' ' + extra : ''); row.style.setProperty('--i', Math.min(i++, 6));
    const ic = document.createElement('div'); ic.className = 'ic'; paintIcon(ic, n);
    const app = document.createElement('span'); app.className = 'app dim'; app.textContent = n.app || '';
    const box = document.createElement('span'); box.className = 'mqbox'; box.dir = 'auto';
    const mq = document.createElement('span'); mq.className = 'mq';
    if (n.title) { const b = document.createElement('b'); b.textContent = n.title; mq.appendChild(b); }
    mq.appendChild(document.createTextNode((n.body || '').replace(/\s+/g, ' ')));
    box.appendChild(mq);
    const tm = document.createElement('span'); tm.className = 'tm dim'; tm.textContent = rel(n.ts);
    const x = document.createElement('button'); x.className = 'x'; x.innerHTML = svg('close');
    row.append(ic, app, box, tm, x);
    row.addEventListener('mouseenter', () => startMarquee(box));
    row.addEventListener('mouseleave', () => stopMarquee(box));
    return { row, x, tm };
  };
  const one = (n, extra) => {
    const { row, x } = line(n, extra); x.title = 'Dismiss';
    row.addEventListener('click', () => { if (n.aumid) window.qazi.activate(n.id, n.aumid); dropHistory(n.id); });
    x.addEventListener('click', (e) => { e.stopPropagation(); dropHistory(n.id); window.qazi.dismiss(n.id); });
    stackList.appendChild(row);
  };
  for (const [k, list] of groups) {
    if (list.length === 1) { one(list[0]); continue; }
    const dropAll = () => { for (const n of list.slice()) { window.qazi.dismiss(n.id); dropHistory(n.id); } };
    if (!st.openGroups.has(k)) {
      const { row, x, tm } = line(list[0], 'pile'); x.title = 'Dismiss all ' + list.length; row.title = 'Click to see all ' + list.length;
      const c = document.createElement('span'); c.className = 'count'; c.textContent = list.length; row.insertBefore(c, tm);
      row.addEventListener('click', () => { st.openGroups.add(k); const y = stackList.scrollTop; renderStack(); stackList.scrollTop = y; });
      x.addEventListener('click', (e) => { e.stopPropagation(); dropAll(); });
      stackList.appendChild(row);
    } else {
      const head = document.createElement('div'); head.className = 'row grouphead'; head.style.setProperty('--i', Math.min(i++, 6));
      const ic = document.createElement('div'); ic.className = 'ic'; paintIcon(ic, list[0]);
      const nm = document.createElement('b'); nm.textContent = list[0].app || 'Notifications';
      const less = document.createElement('button'); less.className = 'go'; less.textContent = 'Show less';
      const all = document.createElement('button'); all.className = 'go'; all.textContent = 'Clear';
      head.append(ic, nm, less, all);
      less.addEventListener('click', () => { st.openGroups.delete(k); const y = stackList.scrollTop; renderStack(); stackList.scrollTop = y; });
      all.addEventListener('click', () => { st.openGroups.delete(k); dropAll(); });
      stackList.appendChild(head);
      list.forEach((n) => one(n, 'member'));
    }
  }
}
let freshT = 0;
function setStack(open, kind) {
  kind = kind || st.stackKind;
  if (!open || kind !== st.stackKind) stopStackMarquees();
  if (st.stackOpen === open && (!open || kind === st.stackKind)) return;
  if (st.stackOpen && (st.stackKind === 'vault' || st.stackKind === 'settings')) Q.releaseKeys(true);      // leaving passwords or snippet inputs: keyboard goes back
  if (open && kind === 'vault') { st.vaultQ = ''; st.vaultSel = 0; stackHead.dataset.kind = ''; }
  if (st.stackOpen && st.stackKind === 'beam' && !(open && kind === 'beam')) if (Q.beamClose) Q.beamClose();
  if (open && kind === 'beam') if (Q.beamOpen) Q.beamOpen();
  if (window.__v11 && window.__v11.onSetStack) window.__v11.onSetStack(open, kind, st.stackOpen, st.stackKind);
  st.stackOpen = open;
  window.qazi.setStackOpen(open);
  if (open) st.stackKind = kind;
  stackEl.classList.toggle('open', open);
  $('#t-inbox').classList.toggle('active', open && st.stackKind === 'notifs');
  $('#t-shelf').classList.toggle('active', open && st.stackKind === 'files');
  $('#t-clips').classList.toggle('active', open && st.stackKind === 'clips');
  $('#t-notes').classList.toggle('active', open && st.stackKind === 'notes');
  const monBtn = $('#t-mon'); if (monBtn) monBtn.classList.toggle('active', open && st.stackKind === 'mon');
  const beamBtn = $('#t-beam'); if (beamBtn) beamBtn.classList.toggle('active', open && st.stackKind === 'beam');
  window.qazi.setMon(open && kind === 'mon');
  $('#t-vault').classList.toggle('active', open && st.stackKind === 'vault');
  const lyrBtn = $('#b-lyr'); if (lyrBtn) lyrBtn.classList.toggle('active', open && st.stackKind === 'lyrics');
  $('#t-watch').classList.toggle('active', open && st.stackKind === 'watchdog');
  $('#t-gear').classList.toggle('active', open && st.stackKind === 'settings');
  $('#t-speedo').classList.toggle('active', open && st.stackKind === 'speedo');
  if (open && kind === 'speedo') if (Q.loadLocations) Q.loadLocations();
  if (open && kind === 'vault') window.qazi.vaultList().then(setVault);
  if (open && kind === 'watchdog') {
    window.qazi.telemetryGet().then((d) => { if (d && d.cpu !== undefined) { st.telem = d; if (st.stackOpen && st.stackKind === 'watchdog') if (Q.panels.watchdog) Q.panels.watchdog(); } });
    if (!st.caches) window.qazi.watchdogScan().then((c) => { st.caches = c; if (st.stackOpen && st.stackKind === 'watchdog') if (Q.panels.watchdog) Q.panels.watchdog(); });
  }
  island.classList.remove('hover');
  if (open) {
    st.manual = 'tools';
    if (kind === 'notifs') { st.unseen = 0; updateBadge(); }
    renderStack();
    stackList.scrollTop = 0;
    stackEl.classList.add('fresh'); clearTimeout(freshT); freshT = setTimeout(() => stackEl.classList.remove('fresh'), 800);
  }
  render();
}
function addHistory(n) {
  st.history = st.history.filter((h) => h.id !== n.id);
  st.history.push(n);
  st.history.sort((a, b) => b.ts - a.ts);
  if (st.history.length > 60) st.history.length = 60;
  if (st.stackOpen && st.stackKind === 'notifs') renderStack();
}
function dropHistory(id) {
  const before = st.history.length;
  st.history = st.history.filter((h) => h.id !== id);
  if (st.history.length !== before && st.stackOpen && st.stackKind === 'notifs') renderStack();
}
function onNotif(m) {
  const n = { id: String(m.id), aumid: m.aumid, app: m.app, title: m.title, body: m.body, icon: m.icon, ts: m.ts || Date.now(), otp: m.otp || null };
  if (!n.title && !n.body) return;
  addHistory(n);
  if (m.old) return;                       // it was already waiting in the notification center
  if (st.stackOpen && st.stackKind === 'notifs') { bump(); return; }    // the list is open: it simply appears on top
  if (timer.running && st.settings && st.settings.focusDnd !== false && !n.otp) return; // Focus DND suppresses non-OTP popups
  st.unseen++; updateBadge();
  if (window.__v11 && window.__v11.onNotif) window.__v11.onNotif(n);
  showNotif(n);
}
$('#stack-clear').addEventListener('click', () => {
  if (st.stackKind === 'files') { window.qazi.shelfClear(); return; }
  if (st.stackKind === 'clips') { window.qazi.clipsClear(); return; }       // pinned entries stay
  if (st.stackKind !== 'notifs') return;
  st.history = []; st.unseen = 0; updateBadge(); renderStack();
  window.qazi.clearNotifs();
});

// ------------------------------------------------------------ file shelf
// Drop files on the pill and they wait there (only their paths are remembered); drag them out again anywhere.
function setShelf(list) {
  const had = st.shelf.length;
  st.shelf = Array.isArray(list) ? list : [];
  const n = st.shelf.length;
  if (n > had || !n) st.heldHidden = false;      // a new file reveals shelf again; empty shelf resets
  $('#t-shelf').classList.toggle('hidden', !n);
  shelfBadge.textContent = n > 9 ? '9+' : n; shelfBadge.classList.toggle('on', n > 0);
  const chip = $('#i-shelf');
  chip.innerHTML = n ? svg('tray') + '<b>' + n + '</b>' : '';
  // on the pill itself: up to five of them side by side (one alone also shows its name)
  const box = $('#hd-files'); box.textContent = '';
  st.shelf.slice(-5).forEach((f) => {
    const el = document.createElement('div'); el.className = 'hf'; el.draggable = true;
    el.title = f.name + ' — drag it out to drop it somewhere, click to show it in its folder';
    const ic = document.createElement('span'); ic.className = 'ic';
    if (f.icon) ic.style.backgroundImage = `url(data:image/png;base64,${f.icon})`; else ic.innerHTML = svg('file');
    el.appendChild(ic);
    if (n === 1) { const nm = document.createElement('span'); nm.className = 'nm'; nm.dir = 'auto'; nm.textContent = f.name; el.appendChild(nm); }
    const rm = document.createElement('button'); rm.className = 'rm'; rm.title = 'Let go of it (the file itself is not touched)'; rm.innerHTML = svg('close');
    el.appendChild(rm);
    el.addEventListener('dragstart', (e) => { e.preventDefault(); window.qazi.shelfDrag([f.path]); });
    el.addEventListener('click', () => window.qazi.shelfReveal(f.path));
    rm.addEventListener('click', (e) => { e.stopPropagation(); window.qazi.shelfRemove(f.path); });
    box.appendChild(el);
  });
  $('#hd-more').textContent = n > 5 ? '+' + (n - 5) : '';
  if (st.stackOpen && st.stackKind === 'files') { if (n) renderStack(); else setStack(false); }
  render();
}
window.qazi.onShelf(setShelf);
window.qazi.shelfGet().then(setShelf);
// dragging over the window must never navigate it to the dropped file
// What can be held: real files (Explorer), and things dragged out of apps — a picture from a chat or a web
// page arrives either as file contents without a path, or only as a link / an <img> tag.
const HOLDABLE = ['Files', 'text/uri-list', 'text/html', 'text/plain'];
document.addEventListener('dragover', (e) => {
  e.preventDefault();
  if (!st.shelfOn || st.dragOut || !HOLDABLE.some((t) => [...e.dataTransfer.types].includes(t))) { e.dataTransfer.dropEffect = 'none'; return; }
  e.dataTransfer.dropEffect = 'copy';
  st.dragAt = Date.now(); render();
});
document.addEventListener('drop', async (e) => {
  e.preventDefault();
  st.dragAt = 0;
  if (!st.shelfOn || st.dragOut) return;
  // everything must be read from the event now; it is emptied as soon as this handler yields
  const dt = e.dataTransfer, paths = [], blobs = [], urls = [], files = [...dt.files];
  const plain = files.length ? '' : (dt.getData('text/plain') || '').trim();
  const uriList = dt.getData('text/uri-list') || '', html = dt.getData('text/html') || '';
  if (!files.length && plain && !uriList.trim() && !/<img/i.test(html)) {
    // a piece of text dragged onto the pill becomes a note
    if (Q.setNotes) Q.setNotes(await window.qazi.noteSave(null, plain.slice(0, 5000), 0)); bump();
    showHud('jot', 'Noted', plain.replace(/\s+/g, ' '), 1900);
    return;
  }
  const found = await window.qazi.pathsFor(files);
  files.forEach((f, i) => { if (found[i]) paths.push(found[i]); else blobs.push(f); });
  if (!files.length) {
    for (const line of uriList.split(/\r?\n/)) { const u = line.trim(); if (u && !u.startsWith('#')) urls.push(u); }
    if (!urls.length) { const m = /<img[^>]+src\s*=\s*["']([^"']+)["']/i.exec(html); if (m) urls.push(m[1].replace(/&amp;/g, '&')); }
  }
  const before = st.shelf.length;
  let list = st.shelf;
  if (paths.length) list = await window.qazi.shelfAdd(paths);
  for (const f of blobs) { try { list = await window.qazi.shelfAddData(f.name, f.type, await f.arrayBuffer()); } catch { /* unreadable */ } }
  for (const u of urls.slice(0, 5)) list = await window.qazi.shelfAddUrl(u);
  setShelf(list); bump();
  const added = list.length - before;
  if (added > 0) showHud('tray', added === 1 ? 'Holding' : 'Holding ' + added + ' files', added === 1 ? list[list.length - 1].name : 'drag them out from here', 1900);
  else showHud('tray', "Can't hold that", 'only files and pictures', 2000, 'faded');
});
// While a file is on its way out, the pill and the list stay exactly as they are.
window.qazi.onShelfDragging((on) => {
  st.dragOut = !!on;
  if (!on) { st.leftAt = Date.now(); evalHover(st.cx, st.cy); }
  render();
});
$('#hd-more').addEventListener('click', () => setStack(!(st.stackOpen && st.stackKind === 'files'), 'files'));
// the three dots put held files away into shelf badge (shelf button restores them)
$('#hd-menu').addEventListener('click', () => { st.heldHidden = true; setStack(false); st.manual = 'tools'; render(); });
// the shelf button itself is a handle for everything on the shelf
$('#t-shelf').addEventListener('dragstart', (e) => { e.preventDefault(); window.qazi.shelfDrag(st.shelf.map((f) => f.path)); });


// ------------------------------------------------------------ volume HUD & instant output switcher
let outRefreshAt = 0;
function paintVolDev() {
  const btn = $('#v-dev');
  if (!btn) return;
  const curOut = st.outputs.find((d) => d.isDefault) || st.outputs[0];
  if (!curOut || st.outputs.length < 2) { btn.classList.add('hidden'); return; }
  btn.classList.remove('hidden');
  const ico = curOut.kind === 'headphones' ? 'headphones' : curOut.kind === 'bluetooth' ? 'bluetooth' : curOut.kind === 'display' ? 'monitor' : 'speaker';
  setIcon($('#v-dev-ico'), ico);
  $('#v-dev-name').textContent = curOut.name;
  btn.title = `${curOut.fullName || curOut.name} — Click to switch audio output`;
}
function ensureOutputs(force) {
  const now = Date.now();
  if (!force && now - outRefreshAt < 4500 && st.outputs.length) return;
  outRefreshAt = now;
  window.qazi.audioOutputs().then((list) => {
    if (Array.isArray(list)) {
      st.outputs = list;
      paintVolDev();
      if (st.stackOpen && st.stackKind === 'lyrics' && Q.panels.lyrics) Q.panels.lyrics();
    }
  });
}
ensureOutputs(true);
$('#v-dev').addEventListener('click', (e) => {
  e.stopPropagation();
  st.volUntil = Date.now() + 2600;
  Q.sfx.tick();
  window.qazi.audioCycleOutput().then((res) => {
    if (res && Array.isArray(res.devices)) {
      st.outputs = res.devices;
      paintVolDev();
      Q.pillGleam(false);
    }
    render();
  });
});
function paintVol() {
  const va = $('#v-app');
  if (va) va.textContent = st.volApp || '';
  $('#v-fill').style.width = (st.mute ? 0 : st.vol) + '%';
  $('#v-num').textContent = (st.mute ? '0' : st.vol) + (st.volApp ? '%' : '');
  const ic = st.mute || st.vol === 0 ? 'muted' : 'volume';
  setIcon($('#v-icon'), ic);
  ensureOutputs(false);
  paintVolDev();
}
views.vol.addEventListener('click', () => { st.volUntil = Date.now() + 1500; window.qazi.toggleMute(); });
let wheelAcc = 0, volSendT = 0;
island.addEventListener('wheel', (e) => {
  e.preventDefault();
  wheelAcc += e.deltaY;
  const steps = Math.trunc(wheelAcc / 50);
  if (!steps) return;
  wheelAcc -= steps * 50;
  st.volApp = '';
  st.vol = clamp(st.vol - steps, 0, 100); st.mute = false;
  st.volLocalAt = Date.now(); st.volUntil = Date.now() + 1300;
  paintVol(); render();
  if (!volSendT) volSendT = setTimeout(() => { volSendT = 0; window.qazi.setVolume(st.vol / 100); }, 60);
}, { passive: false });

let lastAgentSig = '';
function updateAgentChip() {
  const ac = $('#t-agent');
  if (!ac) return;
  const a = st.agent || { state: 'idle' };
  const sig = !st.agentPulse ? 'off' : `${a.state}|${a.step || ''}|${a.pendingBg || ''}`;
  if (sig === lastAgentSig) return;
  lastAgentSig = sig;
  if (!st.agentPulse) {
    ac.className = 'agent-chip';
    ac.textContent = '';
    return;
  }
  if (a.state === 'working') {
    ac.className = 'agent-chip on working';
    ac.innerHTML = '<i></i><span>AGY</span>';
    ac.title = `Antigravity: در حال پردازش (#${a.step || '?'})`;
  } else if (a.state === 'waiting_bg') {
    ac.className = 'agent-chip on waiting_bg';
    ac.innerHTML = '<i></i><span>BG</span>';
    ac.title = `Antigravity: ${a.pendingBg || 1} تسک پس‌زمینه فعال`;
  } else if (a.state === 'ready') {
    ac.className = 'agent-chip on ready';
    ac.innerHTML = '<i></i><span>AGY</span>';
    ac.title = 'Antigravity آماده — کلیک برای باز کردن پنجره';
  } else {
    ac.className = 'agent-chip';
    ac.textContent = '';
  }
}
const agChip = $('#t-agent');
if (agChip) agChip.addEventListener('click', (e) => {
  e.stopPropagation(); Q.sfx.tick();
  window.qazi.agyFocus();
});

let rescueBarAnim = null;
if (views.rescue) views.rescue.addEventListener('click', () => {
  if (st.rescueUntil <= Date.now()) return;
  Q.sfx.tick();
  st.rescueUntil = 0;
  window.qazi.persianRescueNow();
  render();
});

window.qazi.onHelper((m) => {
  if (m.t === 'media') { if (!st.freezeMedia) Q.onMedia(m); }
  else if (m.t === 'thumb') { if (m.key === st.media.key || !st.media.key) Q.setArt(m.data); }
  else if (m.t === 'notif') onNotif(m);
  else if (m.t === 'notifGone') dropHistory(String(m.id));
  else if (m.t === 'cover') {
    st.covered = !!m.covered; st.full = !!m.full; st.game = !!m.game;
    if (!st.game) st.gamePeek = false;
    render();
  }
  else if (m.t === 'ambient' && Array.isArray(m.rgb)) {
    const r = document.documentElement.style;
    r.setProperty('--ch-r', m.rgb[0]); r.setProperty('--ch-g', m.rgb[1]); r.setProperty('--ch-b', m.rgb[2]);
    r.setProperty('--ch-luma', m.luma || 0.2);
    document.body.classList.toggle('bright-under', (m.luma || 0) > 0.58);
    if (Q.glSetChroma) Q.glSetChroma(m.rgb, m.luma || 0.2);
  }
  else if (m.t === 'backdrop') { if (Q.glUploadBackdrop) Q.glUploadBackdrop(m); }
  else if (m.t === 'lyrics') Q.onLyrics(m);
  else if (m.t === 'audio-outputs' && Array.isArray(m.devices)) {
    st.outputs = m.devices;
    paintVolDev();
    if (st.stackOpen && st.stackKind === 'lyrics' && Q.panels.lyrics) Q.panels.lyrics();
  }
  else if (m.t === 'telemetry') {
    st.telem = m;
    st.agent = m.agent || { state: 'idle' };
    updateAgentChip();
    const gs = $('#gm-stats');
    if (gs) {
      const gp = m.gpuTemp != null ? `GPU ${m.gpuTemp}°C` : `RAM ${m.ramPct}%`;
      const vr = m.vramTotalMb ? `VRAM ${Math.round((m.vramUsedMb / m.vramTotalMb) * 100)}%` : `${m.ramUsed}G`;
      gs.textContent = `${gp} · ${vr} · CPU ${m.cpu}%`;
    }
    if (st.stackOpen && st.stackKind === 'watchdog' && Q.panels.watchdog) Q.panels.watchdog();
  }
  else if (m.t === 'agent-done') {
    if (!st.agentPulse || st.game) return;
    st.revealUntil = Math.max(st.revealUntil, Date.now() + 3200);
    Q.pillGleam(true); Q.spawnEdgeSweep(1.0, false); Q.spawnImpactBloom(0.95, false);
    showHud('activity', 'پاسخ Antigravity تکمیل شد', m.preview || 'کلیک برای باز کردن پنجره Antigravity', 4200, 'green pop');
    st.hudAct = () => window.qazi.agyFocus();
    views.hud.classList.add('act');
    Q.emote('happy', 1100);
    if (window.__v11 && window.__v11.batRadar) window.__v11.batRadar();
    if (st.skin === 'batman' && window.__v11 && window.__v11.batSonar) window.__v11.batSonar();
  }
  else if (m.t === 'heavy-done') {
    if (!st.watchdogAlerts || st.game) return;
    st.revealUntil = Math.max(st.revealUntil, Date.now() + 2600);
    Q.pillGleam(true); Q.spawnEdgeSweep(0.95, false); Q.spawnImpactBloom(0.9, false);
    showHud('activity', 'پایان پردازش سنگین', `${m.name} (${m.secs}s)`, 3400, 'green pop');
  }
  else if (m.t === 'mistype-hint') {
    if (!st.persianHotkeys || st.game || st.hideVideo && st.full) return;
    const ttl = Math.max(1500, Number(m.ttlMs) || 5200);
    const firstOpen = Date.now() >= st.rescueUntil;
    st.rescueUntil = Date.now() + ttl;
    st.revealUntil = Math.max(st.revealUntil, st.rescueUntil + 400);
    const rf = $('#rs-from'), rt = $('#rs-to'), rk = $('#rs-key'), rb = $('#rs-bar');
    if (rf) rf.textContent = m.raw || '';
    if (rt) rt.textContent = m.fixed || '';
    if (rk) rk.textContent = 'F8';
    if (rb) {
      if (rescueBarAnim) rescueBarAnim.cancel();
      rescueBarAnim = rb.animate(
        [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }],
        { duration: ttl, easing: 'linear', fill: 'forwards' }
      );
    }
    if (firstOpen) {
      Q.pillGleam(true); Q.spawnEdgeSweep(0.95, false);
      if (Q.sfx && typeof Q.sfx.tick === 'function') Q.sfx.tick();
      Q.emote('curious', 1600);
    }
    render();
  }
  else if (m.t === 'mistype-clear') {
    if (st.rescueUntil > 0) {
      st.rescueUntil = 0;
      if (rescueBarAnim) { rescueBarAnim.cancel(); rescueBarAnim = null; }
      render();
    }
  }
  else if (m.t === 'persian-res') {
    st.rescueUntil = 0;
    if (rescueBarAnim) { rescueBarAnim.cancel(); rescueBarAnim = null; }
    if (m.ok) {
      Q.pillGleam(true); Q.spawnEdgeSweep(0.95, false); Q.spawnImpactBloom(0.85, false);
      const langLbl = m.lang === 'fa' ? 'کیبورد فارسی شد' : m.lang === 'en' ? 'کیبورد انگلیسی شد' : '';
      showHud('wand', m.preview || 'تایپ تصحیح شد', langLbl, 2400, 'green pop');
      Q.emote('happy', 900);
    } else {
      showHud('wand', 'اصلاح متن', m.why || 'متنی یافت نشد', 2000, 'amber');
    }
  }
  else if (m.t === 'webhook' && m.data) {
    const d = m.data;
    st.revealUntil = Math.max(st.revealUntil, Date.now() + 2800);
    Q.pillGleam(false);
    const title = d.title || 'Webhook';
    const text = d.progress !== undefined ? `${d.text || ''} (${d.progress}%)`.trim() : (d.text || '');
    showHud('activity', title, text, 3000, (d.tone || 'blue') + ' pop');
  }
  else if (m.t === 'app-vol') {
    st.volApp = m.app || 'App'; st.vol = Number(m.pct) || 0; st.mute = st.vol === 0;
    st.volLocalAt = Date.now(); st.volUntil = Date.now() + 1500;
    paintVol(); render();
  }
  else if (m.t === 'bt') {
    if (!st.deviceAlerts || st.game) return;
    const audio = /bud|pod|head|ear|speaker|sound|audio|jbl|sony|bose|beats|wh-|wf-|anker|jabra/i.test(m.name);
    const battSuffix = m.battery != null ? ` (${m.battery}%)` : '';
    showHud(audio ? 'headphones' : 'bluetooth', m.name + battSuffix, m.on ? 'Connected' : 'Disconnected', 2600, m.on ? 'blue pop' : 'faded');
  }
  else if (m.t === 'btBatt') {
    if (window.__v11 && window.__v11.onBtBatt) window.__v11.onBtBatt(m.list);
  }
  else if (m.t === 'update') {
    st.update = m.version; gearBadge.classList.add('on');
    showNotif({ app: 'Update', title: 'Version ' + m.version + ' is ready', body: 'click to install now (it also installs by itself when you step away)', action: 'update', long: true });
    if (st.stackOpen && st.stackKind === 'settings') renderStack();
  }
  else if (m.t === 'updated') showNotif({ app: 'Update', title: 'Peeky was updated to ' + m.version, body: "click to see what's new", action: 'whatsnew', version: m.version, long: true });
  else if (m.t === 'net') {
    const was = st.net; st.net = { online: !!m.online, vpn: m.vpn || '', proxy: !!m.proxy }; paintStatus();
    if (m.first || st.game) return;
    if (was.online !== st.net.online) showHud(st.net.online ? 'wifi' : 'wifioff', 'Internet', st.net.online ? 'Back online' : 'No connection', 2800, st.net.online ? 'green pop' : 'red pop');
    else if (was.vpn !== st.net.vpn) showHud('shield', 'VPN', st.net.vpn ? 'On · ' + st.net.vpn : 'Off', 2600, st.net.vpn ? 'green pop' : 'faded');
    else if (was.proxy !== st.net.proxy) showHud('shield', 'Proxy', st.net.proxy ? 'On' : 'Off', 2200, st.net.proxy ? 'green pop' : 'faded');
  }
  else if (m.t === 'sensors') {
    const was = st.sensors; st.sensors = { mic: m.mic || [], cam: m.cam || [] }; paintStatus();
    if (st.game) return;
    if (st.sensors.cam.length && !was.cam.length) showHud('cam', 'Camera', 'in use · ' + st.sensors.cam[0], 2600, 'green pop');
    else if (st.sensors.mic.length && !was.mic.length) showHud('mic', 'Microphone', 'in use · ' + st.sensors.mic[0], 2600, 'amber pop');
  }
  else if (m.t === 'vol') {
    if (!m.fast && Date.now() - st.volLocalAt < 1000) return;
    const v = Math.round(m.level * 100);
    const changed = v !== st.vol || m.mute !== st.mute;
    st.vol = v; st.mute = !!m.mute; st.volApp = ''; paintVol();
    if ((m.fast || (st.volSeen && changed)) && !(st.game && !st.gamePeek)) {
      if (m.fast) st.volLocalAt = Date.now();
      st.volUntil = Date.now() + 1400; render();
    }
    st.volSeen = true;
  }
});

// Small standing signs: a dot in the corner of the pill while the microphone (amber) or the camera (green) is in
// use or the internet is gone (red), and a sleek glass badge while a VPN or proxy is active.
let lastDotsSig = '', lastNetSig = '';
function paintStatus() {
  const d = $('#dots'), s = st.sensors, n = st.net;
  const dSig = `${s.cam.join(',')}|${s.mic.join(',')}|${n.online ? 1 : 0}`;
  if (dSig !== lastDotsSig) {
    lastDotsSig = dSig;
    d.innerHTML = (s.cam.length ? '<i class="cam"></i>' : '') + (s.mic.length ? '<i class="mic"></i>' : '') + (n.online ? '' : '<i class="off"></i>');
    d.title = [s.cam.length ? 'Camera: ' + s.cam.join(', ') : '', s.mic.length ? 'Microphone: ' + s.mic.join(', ') : '', n.online ? '' : 'No internet'].filter(Boolean).join(' · ');
  }
  const nSig = `${n.online ? 1 : 0}|${n.vpn || ''}|${n.proxy ? 1 : 0}`;
  if (nSig !== lastNetSig) {
    lastNetSig = nSig;
    const tn = $('#t-net');
    if (!n.online) {
      tn.innerHTML = '<i class="live-dot off"></i><span>Offline</span>';
      tn.className = 'tag bad';
    } else if (n.vpn) {
      tn.innerHTML = '<i class="live-dot"></i><span>VPN</span>';
      tn.className = 'tag';
    } else if (n.proxy) {
      tn.innerHTML = '<i class="live-dot proxy"></i><span>Proxy</span>';
      tn.className = 'tag';
    } else {
      tn.textContent = '';
      tn.className = 'tag';
    }
    tn.title = !n.online ? 'No internet connection' : n.vpn ? 'VPN: ' + n.vpn : n.proxy ? 'A system proxy is on' : '';
  }
}


// ------------------------------------------------------------ tools
$$('[data-act]').forEach((b) => b.addEventListener('click', async () => {
  const a = b.dataset.act;
  if (a === 'inbox') { setStack(!(st.stackOpen && st.stackKind === 'notifs'), 'notifs'); return; }
  if (a === 'shelf') {
    if (st.heldHidden) { st.heldHidden = false; setStack(false); st.manual = null; render(); return; }
    setStack(!(st.stackOpen && st.stackKind === 'files'), 'files'); return;
  }
  if (a === 'mon') { setStack(!(st.stackOpen && st.stackKind === 'mon'), 'mon'); return; }
  if (a === 'beam') { setStack(!(st.stackOpen && st.stackKind === 'beam'), 'beam'); return; }
  if (a === 'timer') { setStack(false); st.manual = 'timer'; st.holdUntil = Date.now() + 5000; render(); return; }
  if (a === 'settings') { setStack(!(st.stackOpen && st.stackKind === 'settings'), 'settings'); return; }
  if (a === 'notes') { if (st.stackOpen && st.stackKind === 'notes') setStack(false); else Q.quickNote(); return; }
  if (a === 'vault') { setStack(!(st.stackOpen && st.stackKind === 'vault'), 'vault'); return; }
  if (a === 'clips') { setStack(!(st.stackOpen && st.stackKind === 'clips'), 'clips'); return; }
  if (a === 'speedo') { setStack(!(st.stackOpen && st.stackKind === 'speedo'), 'speedo'); return; }
  if (a === 'watchdog') { setStack(!(st.stackOpen && st.stackKind === 'watchdog'), 'watchdog'); return; }
  window.qazi.action(a);
}));


const mmss = (ms) => { const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600); return (h ? h + ':' : '') + pad(Math.floor(s % 3600 / 60)) + ':' + pad(s % 60); };
function syncTimerChips() {
  const mins = Math.round(timer.left / 60000);
  $$('.tm-chip[data-min]').forEach((b) => b.classList.toggle('on', !timer.running && Number(b.dataset.min) === mins));
  const amb = $('#tm-amb');
  if (amb) {
    const label = st.ambientMode === 'brown' ? 'Brown' : st.ambientMode === 'rain' ? 'Rain' : 'Off';
    amb.textContent = label;
    amb.classList.toggle('on', st.ambientMode !== 'off');
  }
}

function nudge(dir) {
  if (timer.running) {
    timer.endAt = Math.max(Date.now() + 1000, timer.endAt + dir * 60000);
    timer.total = Math.max(timer.total, timer.endAt - Date.now());
    return;
  }
  const min = Math.round(timer.left / 60000);
  const step = (dir > 0 ? min >= 10 : min > 10) ? 5 : 1;
  timer.left = clamp(min + dir * step, 1, 180) * 60000;
  timer.total = timer.left;
  timer.done = false;
}
$$('.tm-chip[data-min]').forEach((b) => b.addEventListener('click', () => {
  const min = clamp(Number(b.dataset.min) || 25, 1, 180);
  Q.sfx.tick();
  st.holdUntil = Date.now() + 4000;
  timer.running = false; timer.done = false;
  timer.left = min * 60000; timer.total = timer.left;
  Q.tick(true); render();
}));
const tmAmb = $('#tm-amb');
if (tmAmb) tmAmb.addEventListener('click', () => {
  Q.sfx.tick();
  st.holdUntil = Date.now() + 4000;
  const order = ['off', 'brown', 'rain'];
  const next = order[(order.indexOf(st.ambientMode) + 1) % order.length];
  Q.setAmbientSound(next);
  syncTimerChips();
});
$('#tm-minus').addEventListener('click', () => { Q.sfx.tick(); st.holdUntil = Date.now() + 4000; nudge(-1); Q.tick(true); });
$('#tm-plus').addEventListener('click', () => { Q.sfx.tick(); st.holdUntil = Date.now() + 4000; nudge(1); Q.tick(true); });
$('#tm-start').addEventListener('click', () => {
  Q.sfx.tick();
  st.holdUntil = Date.now() + 3000;
  if (timer.running) { timer.left = Math.max(0, timer.endAt - Date.now()); timer.running = false; }
  else {
    if (timer.left <= 0) timer.left = 25 * 60000;
    timer.total = Math.max(timer.left, 1000);
    timer.done = false; timer.endAt = Date.now() + timer.left; timer.running = true;
  }
  Q.tick(true); render();
});
$('#tm-reset').addEventListener('click', () => { Q.sfx.tick(); st.holdUntil = Date.now() + 3000; timer.running = false; timer.done = false; timer.left = 25 * 60000; timer.total = 25 * 60000; Q.tick(true); render(); });
syncTimerChips();

// ------------------------------------------------------------ one line of typing on the pill
// ask() turns the pill into a text field and resolves with what was typed (null = cancelled).
// With keep:true the field stays open after Enter, for a follow-up question.
// With stay:true (the password steps) clicking another window does not cancel: the field waits on the pill,
// the keyboard goes back to that window, and a click on the field picks it up again.
let askDone = null, askKeep = false, askAt = 0, askStay = false;
const inText = $('#in-text');
function setParked(on) {
  st.parked = on;
  island.classList.toggle('parked', on);
  syncMouse(); render();
}
function closeTyping(restore) {
  if (!st.typing) return;
  st.typing = false; inText.blur();
  if (st.parked) setParked(false);
  window.qazi.setTyping(false, restore);
  st.leftAt = Date.now(); syncMouse(); render();
}
function ask(o) {
  return new Promise((resolve) => {
    if (askDone) { const d = askDone; askDone = null; d(null); }
    setIcon($('#in-icon'), o.icon || 'jot');
    inText.type = o.secret ? 'password' : 'text';
    inText.placeholder = o.placeholder || ''; inText.value = o.value || '';
    $('#in-hint').textContent = o.hint || '';
    askKeep = !!o.keep; askStay = !!o.stay; askAt = Date.now();
    askDone = resolve;
    const first = !st.typing;
    st.keys = false;                       // the field takes over the keyboard that a search box may have held
    st.typing = true; if (st.parked) setParked(false); syncMouse(); render();
    window.qazi.setTyping(true).then((ctx) => {
      if (first && ctx && ctx.title !== undefined) st.ctx = ctx;        // what the user was looking at before
      if (o.fill && !inText.value) inText.value = o.fill() || '';
      setTimeout(() => { inText.focus(); inText.select(); }, first ? 90 : 0);
    });
  });
}
function answer(v) {
  if (!askDone) return;
  const d = askDone; askDone = null;
  if (v === null || !askKeep) closeTyping(true);
  d(v);
}
inText.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); answer(inText.value); }
  else if (e.key === 'Escape') { e.preventDefault(); answer(null); }
});
$('#in-ok').addEventListener('click', () => answer(inText.value));
$('#in-cancel').addEventListener('click', () => answer(null));
// clicking somewhere else puts the field away (without pulling the focus back) — or, for the password steps,
// leaves it waiting on the pill
window.addEventListener('blur', () => {
  if (st.keys) {
    st.keys = false; if (!st.typing) window.qazi.setTyping(false, false);
    if (st.stackOpen && st.stackKind === 'vault' && Q.markSel) Q.markSel();
  }
  if (!st.typing || st.parked) return;
  if (askStay) {
    setTimeout(() => {
      if (st.typing && !st.parked && askStay && !document.hasFocus()) { setParked(true); window.qazi.setTyping(false, false); }
    }, 250);
    return;
  }
  if (Date.now() - askAt < 500) return;
  const d = askDone; askDone = null;
  closeTyping(false);
  if (d) d(null);
});
// back on the waiting field: it takes the keyboard again (its buttons work without that)
views.input.addEventListener('pointerdown', (e) => {
  if (!st.parked || e.target.closest('button')) return;
  setParked(false);
  window.qazi.setTyping(true).then(() => setTimeout(() => inText.focus(), 40));
});

// a search box under the pill borrows the keyboard the same way, and gives it back when it is done
function holdKeys(then) {
  if (st.keys || st.typing) { if (then) then(); return; }
  st.keys = true;
  // the page only gets the keyboard once Windows has brought the window forward: focus after that
  window.qazi.setTyping(true).then(() => setTimeout(() => { if (st.keys && then) then(); }, 90));
}
window.addEventListener('focus', () => {
  const q = $('#v-search');
  if (st.keys && q && st.stackOpen && st.stackKind === 'vault' && document.activeElement !== q) q.focus();
});
// buttons under the pill never take the focus away from a search box
stackEl.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
function releaseKeys(restore) {
  if (!st.keys) return;
  st.keys = false;
  if (!st.typing) window.qazi.setTyping(false, !!restore);
}


// opened from the tray icon, or by starting the app a second time
window.qazi.onOpen((what) => {
  st.holdUntil = Date.now() + 9000; st.revealUntil = Date.now() + 9000;
  setStack(true, what === 'settings' ? 'settings' : st.stackKind);
});
window.qazi.onHotkey((what) => {
  if (what === 'note' && !st.typing) { st.holdUntil = Date.now() + 1500; Q.quickNote(); }
  else if (what === 'game-peek') {
    if (st.game) { st.gamePeek = !st.gamePeek; st.revealUntil = Date.now() + 4500; render(); }
    else { st.holdUntil = Date.now() + 3000; setStack(!(st.stackOpen && st.stackKind === 'watchdog'), 'watchdog'); }
  }
  else if (window.__v11 && window.__v11.onHotkey) window.__v11.onHotkey(what);
});


// ------------------------------------------------------------ the face & living bio-companion behaviors
const face = $('#i-face');
let emoteT = 0, hopT = 0;
function emote(name, ms) {
  face.className = name; clearTimeout(emoteT);
  emoteT = setTimeout(() => { face.className = ''; }, ms);
}
function pillHop() {
  if (st.pillDrag || _.mergePullActive || st.tucked) return;
  island.classList.remove('hop'); void island.offsetWidth; island.classList.add('hop');
  clearTimeout(hopT);
  hopT = setTimeout(() => island.classList.remove('hop'), 520);
}
const blink = () => emote('blink', 120);
function faceLoop() {
  if (_.cur === 'idle' && !st.tucked && !st.game && !_.prefersReducedMotion && st.face === 'eyes' && !face.className && !st.pillDrag && !_.mergePullActive) {
    const r = Math.random(), night = new Date().getHours() < 6;
    const cpuHot = !st.game && ((st.telem.gpuTemp || 0) >= 82 || (st.telem.cpu || 0) >= 88);
    if (!st.net.online) { emote('confused', 2200); }
    else if (cpuHot) { emote('hot', 2100); }
    else if (st.agent && st.agent.state === 'working' && r < 0.72) { emote('agent', 1900); }
    else if (night && r < 0.42) emote('sleepy', 2900);
    else if (r < 0.34) blink();
    else if (r < 0.48) { blink(); setTimeout(() => { blink(); pillHop(); }, 230); }
    else if (st.skin === 'batman') {
      if (r < 0.58) { emote('detective', 1500); face.style.setProperty('--lx', '-2.2px'); setTimeout(() => { if (face.className === 'detective') face.style.setProperty('--lx', '2.2px'); }, 450); window.__v11?.batRadar?.(); }
      else if (r < 0.72) { window.__v11?.batGlint?.(); }
      else if (r < 0.84) { emote('hunt', 1350); }
      else if (r < 0.92) { emote('look-l', 450); setTimeout(() => emote('look-r', 450), 490); }
      else { window.__v11?.batSurge?.(); }
    }
    else if (r < 0.62) { emote('curious', 1500); }
    else if (r < 0.74) { emote('radar', 1350); face.style.setProperty('--lx', '-2.8px'); setTimeout(() => { if (face.className === 'radar') face.style.setProperty('--lx', '2.8px'); }, 450); if (Q.pillGleam) Q.pillGleam(false); }
    else if (r < 0.85) { emote('happy', 1100); pillHop(); }
    else if (r < 0.92) { emote('side-eye', 1200); setTimeout(() => emote('wink', 280), 900); }
    else if (r < 0.97) { emote('look-l', 500); setTimeout(() => emote('look-r', 500), 540); }
    else { emote('shock', 450); setTimeout(blink, 480); }
  }
  setTimeout(faceLoop, 1500 + Math.random() * 2800);
}
// Periodic subtle glass gleam across the smoked surface while idle
function idleVibeLoop() {
  if (!st.tucked && !st.game && !_.prefersReducedMotion && !st.pillDrag && !_.mergePullActive && Math.random() < 0.72 && Q.pillGleam) Q.pillGleam(false);
  setTimeout(idleVibeLoop, 11000 + Math.random() * 9000);
}

// ------------------------------------------------------------ boot
let hinted = false, toured = false;
const applySettings = (s) => {
  if (!s) return;
  st.autoHide = s.autoHide !== false;
  st.hideVideo = s.hideVideo !== false;
  st.notifMs = clamp(Number(s.notifSeconds) || 4, 2, 15) * 1000;
  st.deviceAlerts = s.deviceAlerts !== false;
  st.shelfOn = s.shelf !== false;
  st.visuals = s.visuals !== false;
  st.skin = ['liquid', 'obsidian-gold', 'liquid-frost', 'gotham-carbon', 'batman', 'nebula', 'crystal', 'ember', 'reactor', 'venom', 'aurora', 'neon'].includes(s.skin) ? s.skin : 'black';
  document.body.classList.toggle('skin-neon', st.skin === 'neon');
  document.body.classList.toggle('skin-batman', st.skin === 'batman');
  document.body.classList.toggle('skin-obsidian-gold', st.skin === 'obsidian-gold');
  document.body.classList.toggle('skin-liquid-frost', st.skin === 'liquid-frost');
  document.body.classList.toggle('skin-gotham-carbon', st.skin === 'gotham-carbon');
  document.body.classList.toggle('bat-idle', st.skin === 'batman' && _.cur === 'idle' && !st.tucked);
  document.body.classList.toggle('face-clock', s.face === 'clock');
  for (const sz of ['compact', 'standard', 'wide']) document.body.classList.toggle('size-' + sz, (s.pillSize || 'standard') === sz);
  for (const cl of ['oled', 'frosted', 'clear']) document.body.classList.toggle('clarity-' + cl, (s.glassClarity || 'frosted') === cl);
  for (const fx of ['minimal', 'balanced', 'cinema']) document.body.classList.toggle('fx-' + fx, (s.fxLevel || 'cinema') === fx);
  if (Q.applyPal) Q.applyPal();
  st.smartCopy = s.smartCopy !== false;
  st.react = s.musicReact !== false;
  st.soundFx = s.soundFx !== false;
  st.gameStealth = s.gameStealth !== false;
  st.agentPulse = s.agentPulse !== false;
  st.watchdogAlerts = s.watchdogAlerts !== false;
  st.chameleonGlass = s.chameleonGlass !== false;
  st.persianHotkeys = s.persianHotkeys !== false;
  st.liquidGlass = s.liquidGlass !== false;
  st.lyricsMode = s.lyrics !== false;
  if (st.lyricsMode && st.media.active && !st.media.video && (!st.lyrics.key || st.lyrics.key !== st.media.key)) {
    if (Q.resetLyrics) Q.resetLyrics(st.media.key, st.media.title, st.media.artist);
    window.qazi.lyricsGet(st.media.key, st.media.title || '', st.media.artist || '', Number(st.media.dur) || 0, false);
  }
  if (!st.chameleonGlass) { document.body.classList.remove('bright-under'); document.documentElement.style.setProperty('--ch-r', '18'); document.documentElement.style.setProperty('--ch-g', '24'); document.documentElement.style.setProperty('--ch-b', '42'); }
  if (typeof updateLyricUi === 'function') if (Q.updateLyricUi) Q.updateLyricUi();
  wakeVisuals();
  if (s.netAlerts === false) { st.net = { online: true, vpn: '', proxy: false }; paintStatus(); }
  st.calendar = CALENDARS.includes(s.calendar) ? s.calendar : 'gregorian';
  st.face = s.face === 'clock' ? 'clock' : 'eyes';
  st.dualMonitors = !!s.dualMonitors;
  st.secondaryAlwaysOpen = s.secondaryAlwaysOpen !== false;
  syncMonitorBtn();
  st.settings = s; st.lastUser = s.lastUser || '';
  st.gen.len = Number(s.vaultLength) || 18; st.gen.symbols = s.vaultSymbols !== false;
  if (st.stackOpen && st.stackKind === 'settings') {
    const prevPane = stackList.querySelector('.set-pane');
    const y = prevPane ? prevPane.scrollTop : 0;
    renderStack();
    const nextPane = stackList.querySelector('.set-pane');
    if (nextPane) nextPane.scrollTop = y;
  }
  if (window.__v11 && window.__v11.onSettings) window.__v11.onSettings(s);
  if (Q.tick) Q.tick(); render();
  if (!s.toured && !toured) {        // the first start: say hello and offer the list of what it can do
    toured = true;
    setTimeout(() => {
      showNotif({ app: 'Welcome', title: "Hi, I'm Peeky", body: 'Click to see what I can do', action: 'tour', long: true });
      window.qazi.setSetting('toured', true);
    }, 1800);
  }
  if (!s.dndHint && !hinted) {       // one-time guide: Windows has no switch an app may flip, so point at it
    hinted = true;
    setTimeout(() => {
      showNotif({ app: 'Tip', title: 'Banners only here?', body: 'Click, then switch on "Do not disturb"', action: 'dnd', long: true });
      window.qazi.hintShown();
    }, 3500);
  }
};

// ------------------------------------------------------------ multi-monitor switch, slingshot drag, & magnetic fusion
function syncMonitorBtn() {
  const bt = $('#t-monitor');
  if (!bt) return;
  bt.classList.toggle('hidden', st.monitorCount < 2);
  bt.classList.toggle('active', st.dualMonitors);
  bt.title = st.dualMonitors
    ? 'Showing on both monitors — click for single (right-click toggles)'
    : 'Move to other monitor (right-click: both monitors)';
}
function applyMonitorState(m) {
  if (!m) return;
  st.onSecondary = !m.isPrimary;
  st.monitorCount = Number(m.monitorsCount) || 1;
  st.dualMonitors = !!m.dualMonitors;
  syncMonitorBtn();
  render();
}
const monBtn = $('#t-monitor');
if (monBtn) {
  monBtn.addEventListener('click', (e) => { e.stopPropagation(); Q.sfx.tick(); window.qazi.switchMonitor(); });
  monBtn.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); Q.sfx.tick(); window.qazi.toggleDual(); });
}
window.qazi.onMonitorState(applyMonitorState);
window.qazi.onDragFx((d) => {
  if (!d) return;
  if (d.active) {
    st.pillDrag = true;
    const vx = d.vx || 0, vy = d.vy || 0, spd = Math.hypot(vx, vy);
    const mag = Math.max(d.magnet || 0, d.merge || 0);
    _.liveDragMag = mag; _.liveDragHot = !!d.mergeHot; _.liveAbsorbing = !!d.absorbing; _.liveAbsorbP = d.absorbProgress || 0;
    _.liveDirX = spd > 1 ? clamp(vx / 24, -1, 1) : 0;
    _.liveDirY = spd > 1 ? clamp(vy / 24, -1, 1) : -0.5;
    if (d.mergeHot && !_.prevMergeHot) Q.sfx.charge();
    _.prevMergeHot = !!d.mergeHot;
    if (d.absorbing) {
      const p = clamp(_.liveAbsorbP, 0, 1);
      island.classList.add('absorbing'); island.classList.remove('grabbing', 'snapping');
      const sc = clamp(1 - p * 0.72, 0.22, 1);
      island.style.transform = `translateX(-50%) scale(${sc.toFixed(3)})`;
      island.style.opacity = clamp(1 - p * 0.86, 0.06, 1).toFixed(3);
      glow.classList.add('drag-glow');
      glow.style.opacity = clamp(0.4 + p * 0.42, 0, 0.82).toFixed(3);
      glow.style.transform = `scale(${(1.14 + p * 0.34).toFixed(3)})`;
      Q.pushMotionEcho(vx, vy, true);
      Q.pushSlipstream(vx, vy, true);
      return;
    }
    island.classList.toggle('grabbing', !d.flying); island.classList.toggle('snapping', !!d.flying); island.classList.remove('absorbing');
    island.style.opacity = '';
    const sx = 1 + Math.min(0.16, Math.abs(vx) * 0.0048);
    const sy = 1 / Math.sqrt(sx) + clamp((d.pullY || 0) * 0.0005, 0, 0.08);
    const rot = clamp(vx * 0.14, -4.4, 4.4);
    island.style.transform = `translateX(-50%) scale(${sx.toFixed(3)}, ${sy.toFixed(3)}) rotate(${rot.toFixed(2)}deg)`;
    _.dragGlowActive = true;
    glow.classList.add('drag-glow');
    glow.style.opacity = clamp(0.2 + mag * 0.42 + Math.min(0.22, spd * 0.006), 0, 0.68).toFixed(3);
    glow.style.transform = `scale(${(1.04 + mag * 0.22).toFixed(3)}, ${(1.08 + mag * 0.38).toFixed(3)})`;
    if (_.cur === 'idle' && st.face === 'eyes') {
      face.style.setProperty('--lx', clamp(vx * 0.14, -3.6, 3.6).toFixed(2) + 'px');
      face.style.setProperty('--ly', clamp(vy * 0.12, -2.4, 2.4).toFixed(2) + 'px');
      face.classList.toggle('wind', spd > 13);
      face.classList.toggle('merge-watch', !!d.mergeHot && spd <= 13);
    }
    Q.pushMotionEcho(vx, vy, !!d.mergeHot);
    Q.pushSlipstream(vx, vy, !!d.mergeHot);
    if (spd > 18) Q.pushSlipstream(vx, vy, !!d.mergeHot);
  } else {
    st.pillDrag = false; _.liveDragMag = 0; _.liveDragHot = false; _.liveAbsorbing = false; _.prevMergeHot = false; _.liveDirX = 0; _.liveDirY = 0; _.liveApproachX = 0;
    _.suppressClickUntil = Date.now() + 360;
    island.style.opacity = '';
    island.classList.remove('grabbing', 'absorbing'); island.classList.add('snapping');
    island.style.transform = '';
    face.classList.remove('wind', 'merge-watch');
    setTimeout(() => island.classList.remove('snapping'), 420);
  }
});
window.qazi.onPillLanded((p) => {
  st.pillDrag = false; _.liveDragMag = 0; _.liveDragHot = false; _.liveAbsorbing = false; _.prevMergeHot = false; _.liveDirX = 0; _.liveDirY = 0; _.liveApproachX = 0;
  _.suppressClickUntil = Date.now() + 360;
  island.style.opacity = '';
  island.classList.remove('grabbing', 'absorbing', 'snapping');
  island.style.transform = '';
  face.classList.remove('wind', 'merge-watch');
  bump(); Q.pillGleam(false);
  const imp = clamp(Number(p && p.impact) || 0.6, 0.3, 1.15);
  Q.sfx.snap(imp, !!(p && p.switched));
  if ((p && p.switched) || imp > 0.25) {
    Q.spawnEdgeSweep(imp, false);
    Q.spawnImpactBloom(imp, false);
    if (p && p.switched) Q.spawnPortalSlit(1, false);
  }
  if ((p && p.switched) || imp > 0.52) emote('happy', 750);
  clearTimeout(dragGlowT);
  _.dragGlowActive = true;
  glow.classList.add('drag-glow');
  glow.style.opacity = clamp((p && p.switched ? 0.56 : 0.36) + imp * 0.22, 0.32, 0.78).toFixed(3);
  glow.style.transform = `scale(${(1.16 + imp * 0.16).toFixed(3)}, ${(1.28 + imp * 0.18).toFixed(3)})`;
  dragGlowT = setTimeout(() => { _.dragGlowActive = false; glow.classList.remove('drag-glow'); }, 460);
});
window.qazi.onMergePull((p) => {
  if (p && p.active) {
    _.mergePullActive = true;
    _.liveDragCharge = clamp(p.charge || 0, 0, 1);
    _.liveDragMag = _.liveDragCharge;
    _.liveDirX = clamp(p.dir || 0, -1, 1);
    _.liveApproachX = _.liveDirX;
    _.liveDirY = 0;
    st.revealUntil = Math.max(st.revealUntil, Date.now() + 2600);
    updateTuck(); render();
    if (p.hot && !_.prevMergeHot) Q.sfx.charge();
    _.prevMergeHot = !!p.hot;
    const ch = _.liveDragCharge, dir = _.liveDirX;
    island.classList.add('merge-pull');
    const lx = (dir * (4 + ch * 12)).toFixed(1), sc = (1 + ch * 0.065).toFixed(3);
    island.style.transform = `translateX(calc(-50% + ${lx}px)) scale(${sc})`;
    _.dragGlowActive = true;
    glow.classList.add('drag-glow');
    glow.style.opacity = clamp(0.28 + ch * 0.46, 0, 0.72).toFixed(3);
    glow.style.transform = `translateX(${(dir * 7).toFixed(1)}px) scale(${(1.14 + ch * 0.2).toFixed(3)}, ${(1.28 + ch * 0.26).toFixed(3)})`;
    if (ch > 0.25 && Math.random() < 0.4) Q.pushSlipstream(-dir * (10 + ch * 18), (Math.random() - 0.5) * 4, true);
    if (_.cur === 'idle' && st.face === 'eyes') {
      face.classList.add('merge-watch');
      face.style.setProperty('--lx', (dir * 3.4).toFixed(2) + 'px');
      face.style.setProperty('--ly', '-0.6px');
    }
  } else {
    _.mergePullActive = false; _.liveDragCharge = 0; _.liveDragMag = 0; _.prevMergeHot = false; _.liveDirX = 0; _.liveDirY = 0; _.liveApproachX = 0;
    island.classList.remove('merge-pull');
    island.style.transform = '';
    face.classList.remove('merge-watch');
    if (!st.pillDrag) {
      _.dragGlowActive = false;
      glow.classList.remove('drag-glow');
      glow.style.opacity = 0;
    }
  }
});
window.qazi.onMergeComplete((p) => {
  _.mergePullActive = false; st.pillDrag = false; _.liveDragMag = 0; _.liveDragHot = false; _.liveAbsorbing = false; _.liveDragCharge = 0; _.prevMergeHot = false; _.liveDirX = 0; _.liveDirY = 0; _.liveApproachX = 0;
  st.revealUntil = Math.max(st.revealUntil, Date.now() + 2800);
  updateTuck(); render();
  island.classList.remove('merge-pull', 'grabbing', 'absorbing');
  island.style.opacity = '';
  island.style.transform = '';
  face.classList.remove('merge-watch', 'wind');
  island.classList.remove('merge-burst'); void island.offsetWidth; island.classList.add('merge-burst');
  setTimeout(() => island.classList.remove('merge-burst'), 560);
  bump(); Q.pillGleam(true);
  const imp = clamp(Number(p && p.impact) || 0.95, 0.6, 1.25);
  Q.sfx.merge();
  Q.spawnEdgeSweep(imp, true);
  Q.spawnImpactBloom(imp, true);
  Q.spawnPortalSlit(-1, true); Q.spawnPortalSlit(1, true);
  emote('happy', 1000);
  clearTimeout(dragGlowT);
  _.dragGlowActive = true;
  glow.classList.add('drag-glow');
  glow.style.opacity = '0.78';
  glow.style.transform = 'scale(1.42, 1.56)';
  dragGlowT = setTimeout(() => { _.dragGlowActive = false; glow.classList.remove('drag-glow'); }, 580);
});

let dragWatch = null;
island.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || st.typing || st.stackOpen || st.scrubbing || st.dragOut) return;
  if (e.target.closest('input, #seek, .hf, [draggable="true"]')) return;
  const sx = e.clientX, sy = e.clientY;
  const clean = () => {
    window.removeEventListener('pointermove', onMove, true);
    window.removeEventListener('pointerup', clean, true);
    window.removeEventListener('pointercancel', clean, true);
    dragWatch = null;
  };
  const onMove = (ev) => {
    if (Math.hypot(ev.clientX - sx, ev.clientY - sy) > 7) {
      clean();
      _.suppressClickUntil = Date.now() + 60000;
      st.pillDrag = true;
      Q.sfx.grab();
      window.qazi.pillDragStart();
    }
  };
  if (dragWatch) dragWatch();
  dragWatch = clean;
  window.addEventListener('pointermove', onMove, true);
  window.addEventListener('pointerup', clean, true);
  window.addEventListener('pointercancel', clean, true);
});
document.addEventListener('click', (e) => {
  if ((st.pillDrag || Date.now() < _.suppressClickUntil) && island.contains(e.target)) {
    e.stopImmediatePropagation(); e.preventDefault();
  }
}, true);


let booted = false;
function boot() {
  if (booted) return;
  booted = true;
  window.qazi.onSettings(applySettings);
  window.qazi.getSettings().then(applySettings);
  window.qazi.getMonitorState().then(applyMonitorState);
  paintVol();
  if (Q.tick) Q.tick();
  updateBadge();
  paintStatus();
  render();
  faceLoop();
  setTimeout(idleVibeLoop, 6000);
  if (Q.frame) requestAnimationFrame(Q.frame);
}

Object.assign(Q, {
  views, face, side, boot,
  pillBox, refreshPillBox, musicOn, glanceOpen, updateTuck, render, evalHover,
  wakeVisuals, bump, flash, stopMarquee, startMarquee, showHud, showNotif, onNotif,
  paintIcon, rel, placeSide, updateBadge, renderStack, setStack, setShelf, setClips,
  paintVol, paintVolDev, paintStatus, syncTimerChips, mmss,
  ask, closeTyping, holdKeys, releaseKeys, emote, applySettings, syncMonitorBtn,
  fake: (v) => { st.fakeLevels = v; },
});
})();
