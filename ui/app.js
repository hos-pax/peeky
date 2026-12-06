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
let mouseBeat = 0;
setInterval(() => { if (mouseSent || ++mouseBeat % 4 === 0) syncMouse(true); }, 500);      // fallback heartbeat; interactive transitions emit immediately
const timer = { left: 25 * 60000, total: 25 * 60000, endAt: 0, running: false, done: false };
const rmMq = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
let prefersReducedMotion = !!(rmMq && rmMq.matches);
if (rmMq && rmMq.addEventListener) rmMq.addEventListener('change', (e) => { prefersReducedMotion = e.matches; });

const pillBox = { left: 308, top: 8, width: 84, height: 36, right: 392, bottom: 44, cx: 350, cy: 26 };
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

let rafLoopPending = false, idleSettled = false, tuckSettled = false;
function wakeVisuals() {
  idleSettled = false;
  tuckSettled = false;
  if (typeof glPoke === 'function') glPoke(420);
}
const views = Object.fromEntries($$('.view').map((v) => [v.dataset.view, v]));
let cur = 'idle';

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
  if ((st.hover || now - st.leftAt < 380) && cur === 'tools') return 'tools';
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
    tuckSettled = false;
    idleSettled = false;
    island.classList.toggle('tucked', tucked);
    glow.classList.toggle('off', tucked);
    if (tucked && st.hover) { st.hover = false; island.classList.remove('hover'); syncMouse(); }
    if (tucked) window.qazi.setPillWidth(0);
    if (!tucked) { evalHover(st.cx, st.cy); wakeVisuals(); }
  }
  const lyrBtn = $('#b-lyr');
  if (lyrBtn) lyrBtn.classList.toggle('active', !!(st.stackOpen && st.stackKind === 'lyrics'));
}
let lastMediaW = 0, lyrGlideT = 0;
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
  if (dragging() && cur === 'idle') emote('gulp', 450);
  if (st.tucked) {
    document.body.classList.remove('tools-dock-on');
    island.classList.remove('lyric-mode', 'lyr-glide');
    lastMediaW = 0;
    if (island.dataset.w !== 'tuck') { island.dataset.w = 'tuck'; island.style.width = '56px'; window.qazi.setPillWidth(0); }
    return;
  }
  const prevCur = cur;
  const v = pickView();
  if (v !== cur) {
    const was = cur;
    views[cur].classList.remove('on');
    views[v].classList.add('on');
    cur = v;
    document.body.classList.toggle('bat-idle', st.skin === 'batman' && cur === 'idle' && !st.tucked);
    if (v === 'tools' && was === 'idle' && st.hover && !st.pillDrag) sfx.tick();
    if (st.skin === 'batman' && (was === 'idle' || v === 'idle')) {
      if (typeof spawnBatSwarm === 'function') spawnBatSwarm(v !== 'idle');
      if (v !== 'idle' && typeof spawnEdgeSweep === 'function') spawnEdgeSweep(0.85);
      if (was === 'idle' && v !== 'idle' && window.__v11 && window.__v11.batSonar) window.__v11.batSonar();
    }
    if (v === 'media') syncLyricLine(false);
    if (typeof glPoke === 'function') glPoke(540);
  }
  document.body.classList.toggle('bat-idle', st.skin === 'batman' && cur === 'idle' && !st.tucked);
  const isToolsDock = cur === 'tools' && !st.tucked;
  document.body.classList.toggle('tools-dock-on', isToolsDock);
  const isLyrMode = cur === 'media' && !st.tucked && !!$('.meta')?.classList.contains('has-lyric');
  island.classList.toggle('lyric-mode', isLyrMode);

  let w;
  if (isLyrMode && prevCur === 'media') {
    const rawW = clamp(Math.ceil(views.media.offsetWidth) + 12, 180, 660);
    if (lastMediaW > 0 && Math.abs(rawW - lastMediaW) < 14) {
      w = lastMediaW;
    } else {
      w = rawW;
      if (lastMediaW > 0 && Math.abs(rawW - lastMediaW) >= 22) {
        island.classList.add('lyr-glide');
        clearTimeout(lyrGlideT);
        lyrGlideT = setTimeout(() => island.classList.remove('lyr-glide'), 460);
      }
    }
    lastMediaW = w;
  } else {
    w = clamp(Math.ceil(views[cur].offsetWidth), 70, 680);
    if (cur !== 'media') lastMediaW = 0;
  }

  const isCompact = document.body.classList.contains('size-compact');
  const isWide = document.body.classList.contains('size-wide');
  const targetH = isToolsDock ? (isCompact ? 60 : isWide ? 70 : 66) : (isCompact ? 32 : isWide ? 40 : 36);
  const targetTop = st.skin === 'batman' ? 15 : 8;
  pillBox.top = targetTop; pillBox.height = targetH; pillBox.bottom = targetTop + targetH; pillBox.cy = targetTop + targetH * 0.5;

  if (island.dataset.w !== String(w) || (st.tucked === false && island.dataset.w === 'tuck')) {
    island.dataset.w = w;
    island.style.width = w + 'px';
    glow.style.width = w + 50 + 'px'; glow.style.marginLeft = -(w + 50) / 2 + 'px';
    const vw = window.innerWidth || 700;
    pillBox.width = w; pillBox.left = (vw - w) * 0.5; pillBox.right = pillBox.left + w; pillBox.cx = vw * 0.5;
    window.qazi.setPillWidth(w);
    wakeVisuals();
    if (sideN) placeSide();
  }
}
// Smart idle scheduling: runs ~2x/s when at rest, snaps to 14x/s while interacting or animating
let renderedAt = 0;
setInterval(() => {
  const now = Date.now();
  const live = st.hover || st.stackOpen || st.typing || st.notif || st.manual || st.dragOut || st.scrubbing || st.peekSince || st.force || st.gamePeek
    || now < st.hudUntil + 400 || now < st.rescueUntil + 350 || now < st.volUntil + 400 || now < st.revealUntil + 400 || now < st.holdUntil + 400
    || now - st.leftAt < 1500 || now - st.dragAt < 700 || now - st.enteredAt < 400;
  if (live || now - renderedAt >= 450) { renderedAt = now; render(); }
}, 70);

// ------------------------------------------------------------ cursor: coalesced hover, specular rim, eye gaze, shake dizzy & drag detection
let shakeLastX = 0, shakeDir = 0, shakeFlips = 0, shakeFirstT = 0, cursorInsideNear = false;
let lastDown = 0, lostClicks = 0, pressTrack = null;
window.qazi.onCursor(({ x, y }) => {
  st.cx = x; st.cy = y;
  if (pressTrack && !st.pillDrag && !st.typing && !st.dragOut) {
    if (Math.hypot(x - pressTrack.x, y - pressTrack.y) > 7) {
      clearTimeout(pressTrack.tm);
      pressTrack = null;
      suppressClickUntil = Date.now() + 60000;
      st.pillDrag = true;
      sfx.grab();
      window.qazi.pillDragStart();
    }
  }
  const cowlEl = $('#i-cowl');
  if (!st.pillDrag && !mergePullActive && !st.tucked) {
    const dxG = x - pillBox.cx, dyG = y - pillBox.cy, dG = Math.hypot(dxG, dyG);
    const k = dG < 420 && dG > 1 ? Math.min(1, dG / 120) : 0;
    const edgeBias = (st.dualMonitors && Math.abs(dxG) > 320) ? Math.sign(dxG) * 1.8 : 0;
    face.style.setProperty('--lx', (k ? dxG / dG * 2.4 * k : edgeBias).toFixed(2) + 'px');
    face.style.setProperty('--ly', (k ? dyG / dG * 1.6 * k : 0).toFixed(2) + 'px');
    if (cowlEl) {
      if (st.skin === 'batman' && cur === 'idle' && k > 0) {
        cowlEl.style.setProperty('--bat-ry', ((dxG / dG) * 6.5 * k).toFixed(2) + 'deg');
        cowlEl.style.setProperty('--bat-rx', ((-dyG / dG) * 5.0 * k).toFixed(2) + 'deg');
      } else {
        cowlEl.style.setProperty('--bat-ry', '0deg');
        cowlEl.style.setProperty('--bat-rx', '0deg');
      }
    }
  } else if (cowlEl) {
    cowlEl.style.setProperty('--bat-ry', '0deg');
    cowlEl.style.setProperty('--bat-rx', '0deg');
  }
  if (!st.tucked) {
    const r = pillBox;
    if (r.width > 10) {
      const mx = clamp((x - r.left) / r.width, 0, 1);
      const my = clamp((y - r.top) / r.height, 0, 1);
      island.style.setProperty('--mx', (mx * 100).toFixed(1) + '%');
      island.style.setProperty('--my', (my * 100).toFixed(1) + '%');
      if (typeof glSetMouse === 'function') glSetMouse(mx, my);
    }
    const dx = x - r.cx, dy = y - r.cy;
    cursorInsideNear = Math.hypot(dx, dy) < 260;
    if (cursorInsideNear) wakeVisuals();
    if (cur === 'idle' && st.face === 'eyes' && !st.pillDrag && !mergePullActive && Math.hypot(dx, dy) < 170) {
      const mx = x - shakeLastX;
      if (Math.abs(mx) > 10) {
        const s = mx > 0 ? 1 : -1;
        if (shakeDir && s !== shakeDir) {
          const now = performance.now();
          if (now - shakeFirstT > 650) { shakeFlips = 1; shakeFirstT = now; }
          else shakeFlips++;
          if (shakeFlips >= 4) { shakeFlips = 0; emote('dizzy', 1400); }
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
    const inZone = Math.abs(x - (window.innerWidth || 700) / 2) < 62 && y <= edgeH;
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
  if (!inside && sideN) { const s = side.getBoundingClientRect(); inside = x >= s.left - 8 && x <= s.right + 4 && y >= s.top - 6 && y <= s.bottom + 6; }
  if (inside === st.hover || st.dragOut || st.pillDrag) return false;       // mid-drag the window must not switch to click-through
  st.hover = inside;
  island.classList.toggle('hover', inside && !st.stackOpen && !st.typing);
  syncMouse();
  if (inside) { st.enteredAt = Date.now(); wakeVisuals(); } else st.leftAt = Date.now();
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
    window.qazi.lostClick(`#${++lostClicks} at ${Math.round(x)},${Math.round(y)} on ${curEl ? curEl.tagName + '#' + curEl.id : 'nothing'} view=${cur}`);
    const target = curEl && curEl.closest('button, .row, [data-view="notif"], [data-view="vol"], [data-view="hud"], .hf, #side, #t-date, input');
    if (target) { if (target.tagName === 'INPUT') target.focus(); else target.click(); }
  }, 260);
  if (canDrag && Math.abs(lastDown - at) > 60 && !st.typing && !st.stackOpen && !st.scrubbing) {
    pressTrack = { x, y, tm };
  }
});
window.qazi.onRelease(() => {
  if (pressTrack) { clearTimeout(pressTrack.tm); pressTrack = null; }
  setTimeout(() => { if (st.scrubbing) endScrub(true); }, 120);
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
function stopMarquee(box) {
  if (box._anim) { box._anim.cancel(); box._anim = null; }
  box.classList.remove('mq-on');
}
function startMarquee(box, brisk) {
  stopMarquee(box);
  if (prefersReducedMotion) return 0;
  const inner = box.firstElementChild;
  if (!inner || box.scrollWidth - box.clientWidth < 6) return 0;
  box.classList.add('mq-on');
  const over = inner.offsetWidth - box.clientWidth;
  if (over < 1) { stopMarquee(box); return 0; }
  const txt = inner.textContent || '';
  const rtl = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/.test(txt) || box.dir === 'rtl';
  const pass = over / (brisk ? 85 : 42) * 1000, pause = brisk ? 550 : 1100, D = pass + pause * 2;
  const to = `translateX(${rtl ? over : -over}px)`;
  box._anim = inner.animate([
    { transform: 'translateX(0)', offset: 0 }, { transform: 'translateX(0)', offset: pause / D },
    { transform: to, offset: 1 - pause / D }, { transform: to, offset: 1 },
  ], { duration: D, iterations: Infinity, direction: 'alternate', easing: 'linear' });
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
  if (!st.notif && !sideN) nextNotif();
}
function paintIcon(el, n) {
  if (n.icon) { el.style.backgroundImage = `url(data:image/png;base64,${n.icon})`; el.textContent = ''; }
  else { el.style.backgroundImage = ''; el.textContent = (n.app || n.title || '•').trim().charAt(0).toUpperCase(); }
}
// While the pill is being used (its menu, a list under it, a text field), a notification must not take the pill
// away from under the cursor: it shows as a small chip beside the pill instead. Click the chip to open it.
const side = $('#side');
let sideN = null, sideT = 0;
const inUse = () => !st.tucked && (st.stackOpen || st.typing || !!st.manual || (st.hover && cur === 'tools'));
function placeSide() {
  const w = island.clientWidth;
  side.style.left = `calc(50% + ${w / 2 + 8}px)`;
  side.style.maxWidth = Math.max(30, 350 - w / 2 - 14) + 'px';
}
function sideShow(n) {
  sideN = n;
  paintIcon(side.firstElementChild, n);
  side.lastElementChild.textContent = n.title || n.body || n.app || '';
  side.title = [n.app, n.title, n.body].filter(Boolean).join(' — ');
  placeSide(); side.classList.add('on');
  clearTimeout(sideT); sideT = setTimeout(sideHide, n.long ? 8000 : st.notifMs || 4000);
}
function sideHide() {
  clearTimeout(sideT); side.classList.remove('on'); sideN = null;
  if (st.queue.length) setTimeout(nextNotif, 350);
}
side.addEventListener('click', () => {
  const n = sideN;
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

function renderStack() {
  stackList.textContent = '';
  stackList.classList.toggle('panel', ['settings', 'beam', 'mon'].includes(st.stackKind));      // one card, not a scrollable list
  if (st.stackKind !== 'vault' && stackHead.dataset.kind) { stackHead.textContent = ''; stackHead.dataset.kind = ''; stackHead.classList.remove('on'); }
  if (st.stackKind === 'files') { renderFiles(); return; }
  if (st.stackKind === 'clips') { renderClips(); return; }
  if (st.stackKind === 'notes') { renderNotes(); return; }
  if (st.stackKind === 'vault') { renderVault(); return; }
  if (st.stackKind === 'settings') { renderSettings(); return; }
  if (st.stackKind === 'speedo') { renderSpeedo(); return; }
  if (st.stackKind === 'watchdog') { renderWatchdog(); return; }
  if (st.stackKind === 'lyrics') { renderLyrics(); return; }
  if (st.stackKind === 'beam') { renderBeam(); return; }
  if (st.stackKind === 'mon') { renderMon(); return; }
  if (st.stackKind === 'tour') { renderTour(); return; }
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
  if (st.stackOpen === open && (!open || kind === st.stackKind)) return;
  if (st.stackOpen && st.stackKind === 'vault') releaseKeys(true);      // leaving the passwords: the keyboard goes back
  if (open && kind === 'vault') { st.vaultQ = ''; st.vaultSel = 0; stackHead.dataset.kind = ''; }
  if (st.stackOpen && st.stackKind === 'beam' && !(open && kind === 'beam')) beamClose();
  if (open && kind === 'beam') beamOpen();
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
  if (open && kind === 'speedo') loadLocations();
  if (open && kind === 'vault') window.qazi.vaultList().then(setVault);
  if (open && kind === 'watchdog') {
    window.qazi.telemetryGet().then((d) => { if (d && d.cpu !== undefined) { st.telem = d; if (st.stackOpen && st.stackKind === 'watchdog') renderWatchdog(); } });
    if (!st.caches) window.qazi.watchdogScan().then((c) => { st.caches = c; if (st.stackOpen && st.stackKind === 'watchdog') renderWatchdog(); });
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
    setNotes(await window.qazi.noteSave(null, plain.slice(0, 5000), 0)); bump();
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

// ------------------------------------------------------------ media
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
let lookNow = null, lookDrawn = 'sky';
const cachedThemeCols = { c1: palette[0], c2: palette[1], c3: palette[2], lyr1: '#6a45ff', lyr2: '#9466ff', lyr3: '#c08cff', fx1: '#38bdf8', fx2: '#818cf8', fx3: '#f472b6' };
function applyPal() {       // the accent colours (glow, switches) follow whatever the pill is wearing
  const p = THEMES[lookNow] ? THEMES[lookNow].pal : THEMES[st.skin] ? THEMES[st.skin].pal : palette;
  cachedThemeCols.c1 = p[0]; cachedThemeCols.c2 = p[1]; cachedThemeCols.c3 = p[2];
  const r = document.documentElement.style;
  r.setProperty('--c1', p[0]); r.setProperty('--c2', p[1]); r.setProperty('--c3', p[2]);
}
// Cover palette extractor: illuminates active karaoke lyrics & art halo from the album cover without changing background skin
const lyrCv = document.createElement('canvas'); lyrCv.width = 16; lyrCv.height = 16;
const lyrG = lyrCv.getContext('2d', { willReadFrequently: true });
function setLyricPalette(c1, c2, c3) {
  const r = document.documentElement.style;
  if (!c1) {
    cachedThemeCols.lyr1 = '#6a45ff'; cachedThemeCols.lyr2 = '#9466ff'; cachedThemeCols.lyr3 = '#c08cff';
    r.removeProperty('--lyr1'); r.removeProperty('--lyr2'); r.removeProperty('--lyr3');
  } else {
    cachedThemeCols.lyr1 = c1; cachedThemeCols.lyr2 = c2; cachedThemeCols.lyr3 = c3;
    r.setProperty('--lyr1', c1); r.setProperty('--lyr2', c2); r.setProperty('--lyr3', c3);
  }
}
function extractCoverLyricPalette(img) {
  try {
    lyrG.clearRect(0, 0, 16, 16);
    lyrG.drawImage(img, 0, 0, 16, 16);
    const d = lyrG.getImageData(0, 0, 16, 16).data;
    let bestS = -1, br = 148, bg = 102, bb = 255;
    let secS = -1, sr = 56, sg = 189, sb = 248;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 160) continue;
      const R = d[i], G = d[i + 1], B = d[i + 2];
      const mx = Math.max(R, G, B), mn = Math.min(R, G, B), l = (mx + mn) / 2;
      if (l < 26 || l > 242) continue;
      const sat = (mx - mn) / Math.max(1, 255 - Math.abs(2 * l - 255));
      const score = sat * (1.2 - Math.abs(l - 135) / 140);
      if (score > bestS) {
        if (Math.hypot(R - br, G - bg, B - bb) > 55) { secS = bestS; sr = br; sg = bg; sb = bb; }
        bestS = score; br = R; bg = G; bb = B;
      } else if (score > secS && Math.hypot(R - br, G - bg, B - bb) > 55) {
        secS = score; sr = R; sg = G; sb = B;
      }
    }
    if (bestS < 0.14) { setLyricPalette(null); return; }
    const lift = (v, k, f = 0) => clamp(Math.round(v * k + f), 58, 252);
    const c1 = `rgb(${lift(br, 0.92)}, ${lift(bg, 0.92)}, ${lift(bb, 0.92)})`;
    const c2 = secS > 0.16
      ? `rgb(${lift(sr, 0.96, 36)}, ${lift(sg, 0.96, 36)}, ${lift(sb, 0.96, 36)})`
      : `rgb(${lift(br, 0.72, 72)}, ${lift(bg, 0.72, 72)}, ${lift(bb, 0.72, 72)})`;
    const c3 = `rgb(${lift(br, 0.56, 112)}, ${lift(bg, 0.56, 112)}, ${lift(bb, 0.56, 112)})`;
    setLyricPalette(c1, c2, c3);
  } catch { setLyricPalette(null); }
}
function setArt(b64) {
  const art = $('#art');
  if (!b64) { art.style.backgroundImage = ''; art.innerHTML = svg('note'); setLyricPalette(null); return; }
  const url = `data:image/png;base64,${b64}`;
  const img = new Image();
  img.onload = () => { art.style.backgroundImage = `url(${url})`; art.innerHTML = ''; extractCoverLyricPalette(img); };
  img.onerror = () => setArt(null);
  img.src = url;
}
// ------------------------------------------------------------ synced song lyrics (always-on 2-4 word phrase-chunked kinetic typography)
let lyrWordEls = [], lyrWordBounds = [], lyrLastWord = -2, lyrBeatT = 0, lyrChunkKey = '', lyrChunkCache = { key: '', chunks: [] };
function fmtLyrT(ms) {
  const s = Math.max(0, Math.floor(ms / 1000)), m = Math.floor(s / 60);
  return m + ':' + String(s % 60).padStart(2, '0');
}
function artBeat() {
  const art = $('#art');
  if (!art) return;
  art.classList.remove('lyr-beat'); void art.offsetWidth; art.classList.add('lyr-beat');
  clearTimeout(lyrBeatT);
  lyrBeatT = setTimeout(() => art.classList.remove('lyr-beat'), 260);
}
function buildPhraseChunks(rawLine, lineStart, lineEnd, rawWords, off) {
  const clean = String(rawLine || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];

  // Enhanced LRC (<mm:ss.xx>word): use exact per-word timestamps directly
  if (Array.isArray(rawWords) && rawWords.length >= 2) {
    const n = rawWords.length;
    const k = clamp(Math.ceil(n / 3), 1, Math.max(1, Math.floor(n / 2) || 1));
    const q = Math.floor(n / k), rem = n % k;
    const out = [];
    let idx = 0;
    for (let i = 0; i < k; i++) {
      const take = q + (i < rem ? 1 : 0);
      const slice = rawWords.slice(idx, idx + take);
      idx += take;
      if (!slice.length) continue;
      const wMs = slice.map((w) => Math.max(0, (Number(w.ms) || 0) + (Number(off) || 0)));
      const sMs = i === 0 ? Math.min(lineStart, wMs[0]) : wMs[0];
      const nextChunkFirst = idx < n ? Math.max(0, (Number(rawWords[idx].ms) || 0) + (Number(off) || 0)) : lineEnd;
      const eMs = i === k - 1 ? Math.max(sMs + 450, lineEnd) : Math.max(sMs + 400, nextChunkFirst);
      out.push({ words: slice.map((w) => w.text), wMs, start: sMs, end: eMs, beamEnd: eMs });
    }
    if (out.length) return out;
  }

  const words = clean.split(' ').filter(Boolean);
  const n = words.length;
  // Cap vocal span when a long instrumental gap separates lines so words finish while sung, not minutes later
  const estVocalSpan = clamp(clean.length * 90 + 1350, 1700, 7200);
  const fullSpan = Math.max(600, lineEnd - lineStart);
  const vocalEnd = fullSpan > estVocalSpan + 2400 ? lineStart + estVocalSpan : lineEnd;
  const span = Math.max(600, vocalEnd - lineStart);

  if (n <= 3 || (n === 4 && clean.length <= 26)) {
    return [{ words, start: lineStart, end: lineEnd, beamEnd: vocalEnd }];
  }
  const byCount = Math.ceil(n / 3);
  const byChars = Math.ceil(clean.length / 26);
  const k = clamp(Math.max(byCount, byChars), 2, Math.max(2, Math.floor(n / 2)));
  const q = Math.floor(n / k), rem = n % k;
  const groups = [];
  let offW = 0;
  for (let i = 0; i < k; i++) {
    const take = q + (i < rem ? 1 : 0);
    groups.push(words.slice(offW, offW + take));
    offW += take;
  }
  const weights = groups.map((cw) => cw.reduce((s, w) => s + Math.max(2, w.length) + 1.8, 0));
  const totalW = Math.max(1, weights.reduce((a, b) => a + b, 0));
  let acc = 0;
  return groups.map((cw, ci) => {
    const sMs = lineStart + (acc / totalW) * span;
    acc += weights[ci];
    const bEnd = lineStart + (acc / totalW) * span;
    const eMs = ci === groups.length - 1 ? lineEnd : bEnd;
    return { words: cw, start: sMs, end: eMs, beamEnd: bEnd };
  });
}
function resetLyrics(key, title, artist) {
  st.lyrics = { key: key || '', status: '', track: title || '', artist: artist || '', synced: [], plain: '', instrumental: false, timedMode: 'none', offsetMs: 0 };
  st.lyricsIdx = -2;
  st.lyricsQueryOpen = false;
  lyrWordEls = []; lyrWordBounds = []; lyrLastWord = -2; lyrChunkKey = ''; lyrChunkCache = { key: '', chunks: [] };
  updateLyricUi();
}
function updateLyricUi() {
  const meta = $('.meta');
  const btn = $('#b-lyr');
  const l = st.lyrics || {};
  const hasSync = !!(st.lyricsMode && st.media.active && !st.media.video && l.key === st.media.key && Array.isArray(l.synced) && l.synced.length);
  const canShow = !!(st.media.active && !st.media.video);
  if (btn) {
    btn.classList.toggle('hidden', !canShow);
    btn.classList.toggle('has-sync', hasSync);
    btn.classList.toggle('active', !!(st.stackOpen && st.stackKind === 'lyrics'));
  }
  if (meta) {
    meta.classList.toggle('has-lyric', hasSync);
    const mt = $('#m-title');
    if (mt && st.media.active && !st.scrubbing) {
      const nextTitle = hasSync && st.media.artist
        ? `${st.media.title || 'Unknown'} · ${st.media.artist}`
        : (st.media.title || 'Unknown title');
      if (mt.textContent !== nextTitle) mt.textContent = nextTitle;
    }
  }
  if (hasSync) syncLyricLine(false);
}
function syncLyricLine(forceUi) {
  const l = st.lyrics;
  if (!st.lyricsMode || !st.media.active || st.media.video || !l || l.key !== st.media.key || !l.synced.length) return;
  const off = Number(l.offsetMs) || 0;
  const pos = mediaPos();
  const arr = l.synced;
  let idx = -1;
  for (let i = 0; i < arr.length; i++) {
    if (arr[i].ms + off <= pos) idx = i;
    else break;
  }
  const curStart = idx >= 0 ? arr[idx].ms + off : 0;
  const nextStart = idx + 1 < arr.length ? arr[idx + 1].ms + off : Math.max(curStart + 4200, st.media.dur || curStart + 4200);
  const curWords = idx >= 0 && Array.isArray(arr[idx].words) ? arr[idx].words : null;
  const lineKey = `${l.key}|${idx}|${off}|${curStart}|${nextStart}|${curWords ? curWords.length : 0}`;
  if (lyrChunkCache.key !== lineKey) {
    const rawLine = idx >= 0 ? (arr[idx].text || '').trim() : '';
    lyrChunkCache = { key: lineKey, chunks: buildPhraseChunks(rawLine, curStart, nextStart, curWords, off) };
  }
  const chunks = lyrChunkCache.chunks;
  let ci = 0;
  if (chunks.length > 1) {
    ci = chunks.findIndex((c) => pos < c.end);
    if (ci < 0) ci = chunks.length - 1;
  }
  const activeChunk = chunks[ci] || null;
  const chunkKey = `${lineKey}#${ci}`;
  const chunkStart = activeChunk ? activeChunk.start : curStart;
  const chunkEnd = activeChunk ? activeChunk.end : nextStart;
  const beamEnd = activeChunk && activeChunk.beamEnd ? activeChunk.beamEnd : chunkEnd;
  const chunkSpan = Math.max(350, beamEnd - chunkStart);

  if (idx !== st.lyricsIdx) {
    st.lyricsIdx = idx;
    if (st.stackOpen && st.stackKind === 'lyrics') {
      const rows = [...stackList.querySelectorAll('.row.lyr')];
      rows.forEach((row, rIdx) => {
        row.classList.toggle('active', rIdx === idx);
        row.classList.toggle('past', rIdx < idx);
      });
      if (idx >= 0 && rows[idx] && Date.now() - st.lyricsUserScrollAt > 3500) {
        const targetTop = Math.max(0, rows[idx].offsetTop - stackList.clientHeight * 0.42);
        stackList.scrollTo({ top: targetTop, behavior: forceUi ? 'auto' : 'smooth' });
      }
    }
  }

  const box = $('#m-lyric'), txt = $('#m-lyric-txt'), meta = $('.meta');
  if (chunkKey !== lyrChunkKey || !txt || !txt.firstChild) {
    const changed = chunkKey !== lyrChunkKey;
    lyrChunkKey = chunkKey;
    lyrLastWord = -2;
    if (meta) meta.classList.add('has-lyric');
    if (box && txt) {
      const isInst = !activeChunk || !activeChunk.words.length;
      box.classList.toggle('inst', isInst);
      txt.textContent = '';
      lyrWordEls = [];
      lyrWordBounds = [];

      if (isInst) {
        box.classList.remove('is-rtl');
        const w = document.createElement('span');
        w.className = 'lyr-inst';
        w.innerHTML = '<i></i><i></i><i></i>';
        txt.appendChild(w);
      } else {
        const chunkText = activeChunk.words.join(' ');
        const isRtl = /[\u0600-\u06FF\u0590-\u05FF]/.test(chunkText);
        box.classList.toggle('is-rtl', isRtl);
        const phraseWrap = document.createElement('span');
        phraseWrap.className = 'lyric-phrase';
        phraseWrap.dir = isRtl ? 'rtl' : 'ltr';
        let totalW = 0;
        const weights = activeChunk.words.map((wd) => { const w = Math.max(2, wd.length + 1.8); totalW += w; return w; });
        let acc = 0;
        activeChunk.words.forEach((wd, wi) => {
          const sp = document.createElement('span');
          sp.className = 'lw';
          sp.style.setProperty('--wi', wi);
          sp.textContent = wd;
          phraseWrap.appendChild(sp);
          lyrWordEls.push(sp);
          acc += weights[wi];
          lyrWordBounds.push(acc / Math.max(1, totalW));
        });
        txt.appendChild(phraseWrap);
        if (changed && !forceUi && idx >= 0) {
          artBeat();
          if (typeof glPoke === 'function') glPoke(540);
          if (typeof spawnLyricSparkle === 'function') spawnLyricSparkle();
        }
      }
      if (changed && cur === 'media' && !st.tucked) render();
    }
  }

  // Real-time word-by-word karaoke beam (exact Enhanced LRC timestamps when present, else natural vocal pace)
  if (lyrWordEls.length) {
    let activeW = 0;
    if (activeChunk && Array.isArray(activeChunk.wMs) && activeChunk.wMs.length === lyrWordEls.length) {
      for (let i = 0; i < activeChunk.wMs.length; i++) {
        if (pos >= activeChunk.wMs[i]) activeW = i;
      }
    } else {
      const prog = clamp((pos - chunkStart) / chunkSpan, 0, 0.999);
      for (let i = 0; i < lyrWordBounds.length; i++) {
        if (prog <= lyrWordBounds[i]) { activeW = i; break; }
        activeW = i;
      }
    }
    if (activeW !== lyrLastWord || forceUi) {
      lyrLastWord = activeW;
      for (let i = 0; i < lyrWordEls.length; i++) {
        const el = lyrWordEls[i];
        el.classList.toggle('lit', i <= activeW);
        el.classList.toggle('now', i === activeW);
      }
    }
  }
}
function onLyrics(m) {
  if (!m || (st.media.key && m.key !== st.media.key)) return;
  st.lyrics = {
    key: m.key || '',
    status: m.status || '',
    track: m.track || st.media.title || '',
    artist: m.artist || st.media.artist || '',
    synced: Array.isArray(m.synced) ? m.synced : [],
    plain: m.plain || '',
    instrumental: !!m.instrumental,
    timedMode: m.timedMode || 'none',
    offsetMs: Number(m.offsetMs) || 0,
  };
  st.lyricsIdx = -2;
  lyrChunkKey = '';
  lyrChunkCache = { key: '', chunks: [] };
  lyrLastWord = -2;
  updateLyricUi();
  render();
  if (st.stackOpen && st.stackKind === 'lyrics') renderLyrics();
}
let lyrScrollHooked = false, lyrSearchResults = null, lyrSearchBusy = false;
function renderLyrics() {
  $('#stack-clear').classList.add('hidden');
  if (!lyrScrollHooked) {
    lyrScrollHooked = true;
    stackList.addEventListener('wheel', () => { if (st.stackKind === 'lyrics') st.lyricsUserScrollAt = Date.now(); }, { passive: true });
    stackList.addEventListener('pointerdown', () => { if (st.stackKind === 'lyrics') st.lyricsUserScrollAt = Date.now(); });
  }
  const prevScroll = stackList.scrollTop;
  const existingQRow = st.lyricsQueryOpen ? stackList.querySelector('.lyr-q') : null;
  if (existingQRow) existingQRow.remove();
  stackList.textContent = '';

  const l = st.lyrics || {};
  const bar = document.createElement('div'); bar.className = 'lyr-bar';
  const meta = document.createElement('span'); meta.className = 'lyr-meta'; meta.dir = 'auto';
  meta.textContent = l.track || st.media.title || 'Lyrics';
  bar.appendChild(meta);
  if (l.timedMode === 'synced' || l.timedMode === 'auto') {
    const bd = document.createElement('span');
    bd.className = 'lyr-badge ' + (l.timedMode === 'synced' ? 'synced' : 'auto');
    bd.textContent = l.timedMode === 'synced' ? '♪ Synced' : '~ Auto';
    bd.title = l.timedMode === 'synced'
      ? 'Exact timestamped lyrics from LRCLIB'
      : 'Approximate timing from plain lyrics — tap 🔍 to pick a synced version';
    bar.appendChild(bd);
  }

  if (l.synced && l.synced.length) {
    const nudgeOff = (delta) => {
      const next = clamp((Number(l.offsetMs) || 0) + delta, -30000, 30000);
      l.offsetMs = next;
      window.qazi.lyricsOffset(l.key, next);
      syncLyricLine(true);
      renderLyrics();
    };
    const bMinus = document.createElement('button'); bMinus.className = 'lyr-chip'; bMinus.textContent = '-0.5s'; bMinus.title = 'Lyrics appear 0.5s earlier';
    bMinus.addEventListener('click', () => nudgeOff(-500));
    const offLbl = document.createElement('span'); offLbl.className = 'lyr-off';
    const sec = (Number(l.offsetMs) || 0) / 1000;
    offLbl.textContent = (sec > 0 ? '+' : '') + sec.toFixed(1) + 's';
    const bPlus = document.createElement('button'); bPlus.className = 'lyr-chip'; bPlus.textContent = '+0.5s'; bPlus.title = 'Lyrics appear 0.5s later';
    bPlus.addEventListener('click', () => nudgeOff(500));
    bar.append(bMinus, offLbl, bPlus);
  }

  if (st.outputs.length >= 2) {
    const curDev = st.outputs.find((d) => d.isDefault) || st.outputs[0];
    const bDev = document.createElement('button'); bDev.className = 'lyr-chip blue';
    bDev.title = `${curDev ? curDev.name : 'Output'} — Switch audio output`;
    bDev.innerHTML = svg(curDev && curDev.kind === 'headphones' ? 'headphones' : 'speaker');
    bDev.addEventListener('click', () => {
      sfx.tick();
      window.qazi.audioCycleOutput().then((res) => { if (res && res.devices) { st.outputs = res.devices; paintVolDev(); renderLyrics(); } });
    });
    bar.appendChild(bDev);
  }

  const bSearch = document.createElement('button'); bSearch.className = 'lyr-chip'; bSearch.title = 'Search another lyrics version';
  bSearch.innerHTML = svg('search');
  bSearch.addEventListener('click', () => {
    st.lyricsQueryOpen = !st.lyricsQueryOpen;
    if (!st.lyricsQueryOpen) lyrSearchResults = null;
    renderLyrics();
  });
  bar.appendChild(bSearch);
  stackList.appendChild(bar);

  if (st.lyricsQueryOpen) {
    if (existingQRow) {
      const goBtn = existingQRow.querySelector('button.lyr-chip');
      if (goBtn) goBtn.textContent = lyrSearchBusy ? '…' : 'Find';
      stackList.appendChild(existingQRow);
    } else {
      const qRow = document.createElement('div'); qRow.className = 'lyr-q';
      const inp = document.createElement('input'); inp.type = 'text'; inp.dir = 'auto'; inp.spellcheck = false;
      inp.placeholder = 'Search song / artist on LRCLIB…';
      inp.value = `${st.media.artist ? st.media.artist + ' ' : ''}${st.media.title || ''}`.trim();
      inp.addEventListener('focus', () => holdKeys());
      inp.addEventListener('blur', () => releaseKeys(false));
      const go = document.createElement('button'); go.className = 'lyr-chip blue'; go.textContent = lyrSearchBusy ? '…' : 'Find';
      const runSearch = async () => {
        const q = inp.value.trim();
        if (!q || lyrSearchBusy) return;
        lyrSearchBusy = true; renderLyrics();
        lyrSearchResults = await window.qazi.lyricsSearch(q, Number(st.media.dur) || 0);
        lyrSearchBusy = false; renderLyrics();
      };
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); runSearch(); }
        else if (e.key === 'Escape') { e.preventDefault(); releaseKeys(false); st.lyricsQueryOpen = false; lyrSearchResults = null; renderLyrics(); }
      });
      go.addEventListener('click', runSearch);
      qRow.append(inp, go);
      stackList.appendChild(qRow);
      setTimeout(() => inp.focus(), 20);
    }
  }

  if (Array.isArray(lyrSearchResults)) {
    if (!lyrSearchResults.length) {
      const em = document.createElement('div'); em.className = 'row empty wide'; em.textContent = 'No LRCLIB results — try simpler English/Persian keywords';
      stackList.appendChild(em);
      return;
    }
    lyrSearchResults.forEach((c) => {
      const r = document.createElement('div'); r.className = 'row wd'; r.style.cursor = 'pointer';
      const lbl = document.createElement('span'); lbl.className = 'lbl'; lbl.dir = 'auto';
      lbl.textContent = `${c.hasSynced ? '♪ ' : ''}${c.artist} — ${c.track} (${fmtLyrT((c.durSec || 0) * 1000)})`;
      const pk = document.createElement('button'); pk.className = 'go'; pk.textContent = 'Use';
      r.addEventListener('click', async () => {
        lyrSearchResults = null; st.lyricsQueryOpen = false;
        await window.qazi.lyricsPick(st.media.key, c.id);
      });
      r.append(lbl, pk);
      stackList.appendChild(r);
    });
    return;
  }

  if (!st.media.active) {
    const e = document.createElement('div'); e.className = 'row empty wide'; e.textContent = 'Play a song to view live synced lyrics';
    stackList.appendChild(e); return;
  }
  if (l.status === 'loading') {
    const e = document.createElement('div'); e.className = 'row empty wide'; e.textContent = 'Fetching synced lyrics from LRCLIB…';
    stackList.appendChild(e); return;
  }
  if (l.synced && l.synced.length) {
    const curIdx = st.lyricsIdx;
    l.synced.forEach((line, i) => {
      const r = document.createElement('div');
      r.className = 'row lyr' + (i === curIdx ? ' active' : i < curIdx ? ' past' : '');
      const tEl = document.createElement('span'); tEl.className = 'lyr-t';
      tEl.textContent = fmtLyrT(line.ms + (Number(l.offsetMs) || 0));
      const txEl = document.createElement('span'); txEl.className = 'lyr-txt'; txEl.dir = 'auto';
      txEl.textContent = line.text.trim() ? line.text : '• • •';
      r.append(tEl, txEl);
      if (st.media.canSeek) {
        r.title = 'Click to jump here';
        r.addEventListener('click', () => {
          const targetMs = Math.max(0, line.ms + (Number(l.offsetMs) || 0));
          st.media.pos = targetMs; st.media.at = performance.now(); st.seekAt = Date.now();
          st.lyricsUserScrollAt = 0;
          window.qazi.seek(targetMs);
          syncLyricLine(true);
        });
      }
      stackList.appendChild(r);
    });
    if (curIdx >= 0 && Date.now() - st.lyricsUserScrollAt > 3500) {
      const rows = stackList.querySelectorAll('.row.lyr');
      if (rows[curIdx]) stackList.scrollTop = Math.max(0, rows[curIdx].offsetTop - stackList.clientHeight * 0.42);
    } else {
      stackList.scrollTop = prevScroll;
    }
    return;
  }
  if (l.plain) {
    const p = document.createElement('div'); p.className = 'row lyr-plain'; p.dir = 'auto'; p.textContent = l.plain;
    stackList.appendChild(p); return;
  }
  const msg = document.createElement('div'); msg.className = 'row empty wide';
  msg.textContent = l.instrumental ? '♪ Instrumental track' : 'No lyrics matched yet — tap 🔍 above to search';
  stackList.appendChild(msg);
}

// Films and series are not "now playing" material: the player says so (kind), or it is a known video app.
const VIDEO_APPS = /vlc|mpv|mpc-hc|mpc-be|potplayer|kmplayer|smplayer|gomplayer|zunevideo|netflix|primevideo|disney|plex|kodi|stremio|filimo|namava|aparat/i;
function onMedia(m) {
  const was = st.media;
  if (!m.active) {
    st.media = { active: false, playing: false, title: '', artist: '', pos: 0, dur: 0, at: 0, key: '', video: false };
    setArt(null);
    resetLyrics('', '', '');
  } else {
    const justSeeked = Date.now() - (st.seekAt || 0) < 1500 && m.key === was.key;     // the player has not caught up yet
    const prevUiPos = was.active ? mediaPos() : 0;
    const sameRate = Number(m.rate || 1) === Number(was.rate || 1);
    const smallJitter = m.key === was.key && m.playing && was.playing && sameRate && Math.abs((Number(m.pos) || 0) - prevUiPos) < 160;
    st.media = { ...m, rate: Number(m.rate) || 1, at: performance.now(), video: m.kind === 'Video' || VIDEO_APPS.test(m.app || '') };
    if (justSeeked || smallJitter) { st.media.pos = was.pos; st.media.at = was.at; }
    if (!st.scrubbing) $('#m-artist').textContent = m.artist || '';
    if (m.key !== was.key) {
      $('#m-title').textContent = m.title || 'Unknown title';
      resetLyrics(m.key, m.title, m.artist);
      lyrSearchResults = null;
      if (st.lyricsMode) window.qazi.lyricsGet(m.key, m.title || '', m.artist || '', Number(m.dur) || 0, false);
    }
    if (musicOn()) {
      if (m.key !== was.key && m.playing && !st.menuMode) { st.revealUntil = Date.now() + 3000; if (was.key) bump(); }   // announce the new track
    }
    if (!m.playing && was.playing) st.pausedAt = Date.now();
  }
  const icon = st.media.playing ? 'pause' : 'play';
  setIcon($('#b-play'), icon); setIcon($('#t-play'), icon);
  $('#t-play').classList.toggle('hidden', !st.media.active);
  $('#t-track').classList.toggle('hidden', !(st.menuMode && musicOn()));
  updateLyricUi();
  render();
}
function setMenuMode(on) {
  st.menuMode = on;
  try { localStorage.setItem('qazi.menuMode', on ? '1' : ''); } catch { /* storage unavailable */ }
  $('#t-track').classList.toggle('hidden', !(on && musicOn()));
  st.manual = null;
  if (on) st.enteredAt = 0;      // the cursor is already on the pill: show the menu at once
  render();
}
try { st.menuMode = localStorage.getItem('qazi.menuMode') === '1'; } catch { /* storage unavailable */ }
const optimisticToggle = () => {      // instant feedback; the helper confirms within ~0.5s
  window.qazi.media('toggle');
  st.pausedAt = st.media.playing ? Date.now() : 0;
};
$('#b-play').addEventListener('click', optimisticToggle);
$('#t-play').addEventListener('click', optimisticToggle);
$('#b-next').addEventListener('click', () => window.qazi.media('next'));
$('#b-prev').addEventListener('click', () => window.qazi.media('prev'));
$('#b-lyr').addEventListener('click', () => {
  st.holdUntil = Date.now() + 5000;
  const open = st.stackOpen && st.stackKind === 'lyrics';
  if (open) setStack(false);
  else {
    if (st.media.active && !st.lyrics.synced.length && !st.lyrics.plain && st.lyrics.status !== 'loading') {
      window.qazi.lyricsGet(st.media.key, st.media.title || '', st.media.artist || '', Number(st.media.dur) || 0, true);
    }
    setStack(true, 'lyrics');
  }
  updateLyricUi();
});
$('#m-lyric').addEventListener('click', () => {
  st.holdUntil = Date.now() + 5000;
  setStack(!(st.stackOpen && st.stackKind === 'lyrics'), 'lyrics');
  updateLyricUi();
});
$('#b-more').addEventListener('click', () => setMenuMode(true));
$('#t-track').addEventListener('click', () => { setStack(false); setMenuMode(false); });
setArt(null);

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
      if (st.stackOpen && st.stackKind === 'lyrics') renderLyrics();
    }
  });
}
ensureOutputs(true);
$('#v-dev').addEventListener('click', (e) => {
  e.stopPropagation();
  st.volUntil = Date.now() + 2600;
  sfx.tick();
  window.qazi.audioCycleOutput().then((res) => {
    if (res && Array.isArray(res.devices)) {
      st.outputs = res.devices;
      paintVolDev();
      pillGleam(false);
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
  e.stopPropagation(); sfx.tick();
  window.qazi.agyFocus();
});

let rescueBarAnim = null;
if (views.rescue) views.rescue.addEventListener('click', () => {
  if (st.rescueUntil <= Date.now()) return;
  sfx.tick();
  st.rescueUntil = 0;
  window.qazi.persianRescueNow();
  render();
});

window.qazi.onHelper((m) => {
  if (m.t === 'media') { if (!st.freezeMedia) onMedia(m); }
  else if (m.t === 'thumb') { if (m.key === st.media.key || !st.media.key) setArt(m.data); }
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
    if (typeof glSetChroma === 'function') glSetChroma(m.rgb, m.luma || 0.2);
  }
  else if (m.t === 'backdrop') { if (typeof glUploadBackdrop === 'function') glUploadBackdrop(m); }
  else if (m.t === 'lyrics') onLyrics(m);
  else if (m.t === 'audio-outputs' && Array.isArray(m.devices)) {
    st.outputs = m.devices;
    paintVolDev();
    if (st.stackOpen && st.stackKind === 'lyrics') renderLyrics();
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
    if (st.stackOpen && st.stackKind === 'watchdog') renderWatchdog();
  }
  else if (m.t === 'agent-done') {
    if (!st.agentPulse || st.game) return;
    st.revealUntil = Math.max(st.revealUntil, Date.now() + 3200);
    pillGleam(true); spawnEdgeSweep(1.0, false); spawnImpactBloom(0.95, false);
    showHud('activity', 'پاسخ Antigravity تکمیل شد', m.preview || 'کلیک برای باز کردن پنجره Antigravity', 4200, 'green pop');
    st.hudAct = () => window.qazi.agyFocus();
    views.hud.classList.add('act');
    emote('happy', 1100);
    if (window.__v11 && window.__v11.batRadar) window.__v11.batRadar();
    if (st.skin === 'batman' && window.__v11 && window.__v11.batSonar) window.__v11.batSonar();
  }
  else if (m.t === 'heavy-done') {
    if (!st.watchdogAlerts || st.game) return;
    st.revealUntil = Math.max(st.revealUntil, Date.now() + 2600);
    pillGleam(true); spawnEdgeSweep(0.95, false); spawnImpactBloom(0.9, false);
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
      pillGleam(true); spawnEdgeSweep(0.95, false);
      if (typeof sfx.tick === 'function') sfx.tick();
      emote('curious', 1600);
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
      pillGleam(true); spawnEdgeSweep(0.95, false); spawnImpactBloom(0.85, false);
      const langLbl = m.lang === 'fa' ? 'کیبورد فارسی شد' : m.lang === 'en' ? 'کیبورد انگلیسی شد' : '';
      showHud('wand', m.preview || 'تایپ تصحیح شد', langLbl, 2400, 'green pop');
      emote('happy', 900);
    } else {
      showHud('wand', 'اصلاح متن', m.why || 'متنی یافت نشد', 2000, 'amber');
    }
  }
  else if (m.t === 'webhook' && m.data) {
    const d = m.data;
    st.revealUntil = Math.max(st.revealUntil, Date.now() + 2800);
    pillGleam(false);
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

// ------------------------------------------------------------ audio analysis (system loopback)
const NB = 24;
const levels = new Float32Array(NB);
let bass = 0, bassSlow = 0, energy = 0, heard = null, heardAt = 0;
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
  bass += (clamp(b / 4, 0, 1) - bass) * 0.5; bassSlow += (bass - bassSlow) * 0.04; energy = e / NB;
}

// ------------------------------------------------------------ the night sky: gradient, drifting lights, twinkling stars
const SKY_W = 700, SKY_H = 36;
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
let skyA = 0, lastShot = 0;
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
    s.x -= s.drift * dt * (1 + energy * 3);
    if (s.x < x0 - 4) { s.x = x1 + 4; s.y = 3 + Math.random() * (SKY_H - 6); }
    else if (s.x > x1 + 4) s.x = x0 + Math.random() * W;
    const lv = levels[s.band], tw = 0.5 + 0.5 * Math.sin(t * 0.001 * s.sp + s.ph);
    g.globalAlpha = A * clamp((0.3 + 0.7 * tw) * (0.4 + lv * 1.6), 0, 1);
    if (s.big) sparkle(g, s.x, s.y, Math.min(5.5, s.r * (2.6 + lv * 3 + bass * 1.2)));   // capped so text stays readable
    else { g.beginPath(); g.arc(s.x, s.y, s.r * (0.85 + lv * 0.9), 0, 6.283); g.fill(); }
  }
}
// the night sky: smoked translucent glass gradient, soft lights, stars, shooting star on a beat
function paintSky(g, t, dt, x0, x1, W, A) {
  const grad = g.createLinearGradient(x0, 0, x1, SKY_H);
  grad.addColorStop(0, palette[0]); grad.addColorStop(0.55, palette[1]); grad.addColorStop(1, palette[2]);
  g.globalAlpha = A * clamp(0.68 + bass * 0.22, 0.65, 0.88); g.fillStyle = grad; g.fillRect(x0, 0, W, SKY_H);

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
  if (bass - bassSlow > 0.14 && t - lastShot > 1500) {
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
  const flood = energy * 0.9 + bass * 0.22, bg = P.bg, lo = P.lo, hi = P.hi, sp = P.spec;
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
    sg.addColorStop(0, `rgba(245, 197, 107, ${(0.18 + bass * 0.24).toFixed(3)})`);
    sg.addColorStop(0.55, `rgba(212, 160, 57, ${(0.07 + energy * 0.12).toFixed(3)})`);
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
    sheen.addColorStop(0, `rgba(255, 255, 255, ${(0.28 + bass * 0.22).toFixed(3)})`);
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
    rim.addColorStop(0, `rgba(56, 189, 248, ${(0.14 + bass * 0.24).toFixed(3)})`);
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
  // Bold Gotham Batcomputer Tactical HUD (Open State): sculpted glowing Bat-Emblem + corner reticle + rain + sonar beam
  batman(g, t, dt, x0, x1, W, A) {
    const gr = g.createLinearGradient(x0, 0, x0 + W, SKY_H);
    gr.addColorStop(0, '#020409');
    gr.addColorStop(0.24, '#0c172b');
    gr.addColorStop(0.5, '#152544');
    gr.addColorStop(0.76, '#081020');
    gr.addColorStop(1, '#020409');
    g.globalAlpha = A;
    g.fillStyle = gr;
    g.fillRect(x0, 0, W, SKY_H);

    // Subtle carbon-mesh armor texture
    g.fillStyle = 'rgba(147, 197, 253, 0.08)';
    for (let y = 3; y < SKY_H; y += 5) {
      for (let x = x0 + ((y % 10 === 3) ? 3 : 6); x < x0 + W; x += 7) g.fillRect(x, y, 1.4, 1.4);
    }

    // Bold sculpted Bat-Emblem in background center pulsing with bass & audio energy
    if (W > 130) {
      const cx = x0 + W * 0.5, cy = SKY_H * 0.52, s = Math.min(1.42, W / 205) * (1 + bass * 0.08);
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
      const logoAlpha = 0.22 + bass * 0.14 + energy * 0.08;
      g.fillStyle = `rgba(191, 219, 254, ${clamp(logoAlpha, 0.22, 0.40).toFixed(3)})`;
      g.shadowColor = 'rgba(56, 189, 248, 0.55)';
      g.shadowBlur = 9;
      g.fill();
      g.shadowBlur = 0;
      g.strokeStyle = `rgba(125, 211, 252, ${clamp(0.34 + bass * 0.28, 0.34, 0.65).toFixed(3)})`;
      g.lineWidth = 0.9;
      g.stroke();
      g.restore();
    }

    // Tactical Batcomputer corner reticle brackets on open bar margins
    if (W > 160) {
      g.strokeStyle = `rgba(125, 211, 252, ${(0.28 + bass * 0.22).toFixed(3)})`;
      g.lineWidth = 1.1;
      g.beginPath();
      g.moveTo(x0 + 10, 11); g.lineTo(x0 + 10, 5); g.lineTo(x0 + 18, 5);
      g.moveTo(x0 + W - 18, 5); g.lineTo(x0 + W - 10, 5); g.lineTo(x0 + W - 10, 11);
      g.moveTo(x0 + 10, SKY_H - 11); g.lineTo(x0 + 10, SKY_H - 5); g.lineTo(x0 + 18, SKY_H - 5);
      g.moveTo(x0 + W - 18, SKY_H - 5); g.lineTo(x0 + W - 10, SKY_H - 5); g.lineTo(x0 + W - 10, SKY_H - 11);
      g.stroke();
    }

    // Dual-layer diagonal animated Gotham rain streaks across open bar
    const rainSpd = 0.062 + (energy * 0.055);
    const colsCount = Math.max(14, Math.floor(W / 14));
    g.strokeStyle = 'rgba(203, 213, 225, 0.19)';
    g.lineWidth = 0.95;
    g.beginPath();
    for (let i = 0; i < colsCount; i++) {
      const seed = (i * 0.6180339) % 1;
      const py = (((t * rainSpd * (0.85 + seed * 0.45) + i * 19) % (SKY_H + 14)) - 10);
      const px = x0 + 8 + seed * (W - 16);
      g.moveTo(px, py);
      g.lineTo(px - 3.4, py + 8.5);
    }
    g.stroke();

    // Moving tactical radar sweep highlight
    const sweepX = x0 + ((Math.sin(t * 0.00075) * 0.5 + 0.5) * W);
    const sheen = g.createRadialGradient(sweepX, 8, 2, sweepX, 16, Math.max(58, W * 0.30));
    const glowAmt = 0.12 + bass * 0.22 + energy * 0.14;
    sheen.addColorStop(0, `rgba(224, 242, 254, ${clamp(glowAmt, 0.12, 0.40).toFixed(3)})`);
    sheen.addColorStop(0.5, `rgba(56, 189, 248, ${(glowAmt * 0.42).toFixed(3)})`);
    sheen.addColorStop(1, 'rgba(6, 9, 14, 0)');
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
  drift(g, t, x0, W, A, '190,235,255', 0.2 + energy * 0.4, 5);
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
    const off = 2.2 + 2.4 * Math.sin(d * 0.085 + t * 0.0021) + 1.9 * Math.sin(d * 0.041 - t * 0.0013 + 1.3) + 1.2 * Math.sin(d * 0.19 + t * 0.004) + bass * 4;
    if (d === 0) g.moveTo(x + nx * off, y + ny * off); else g.lineTo(x + nx * off, y + ny * off);
  }
  g.closePath(); g.fill();
  const nLumps = clamp(Math.round(L / 24), 8, lumps.length), nTen = clamp(Math.round(3 + W / 110), 3, tendrils.length);
  for (let li = 0; li < nLumps; li++) {
    const l = lumps[li];
    l.s += l.v * dt * (1 + energy * 4);
    const [x, y, nx, ny] = onEdge(l.s, W, cx), out = -3 + 8 * (0.5 + 0.5 * Math.sin(t * 0.0016 * l.sp + l.ph)) + bass * 7;
    g.beginPath(); g.arc(x + nx * out, y + ny * out, l.r + Math.sin(t * 0.002 * l.sp + l.ph * 2) * 1.5, 0, 6.283); g.fill();
  }
  for (let ti = 0; ti < nTen; ti++) {
    const td = tendrils[ti];
    if (t > td.at) {       // choose what it does next: mostly rest, sometimes reach out
      const reach = Math.random() < (live ? 0.5 + bass : 0.3);
      td.to = reach ? 11 + Math.random() * (live ? 14 + bass * 16 : 12) : 0;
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
    g.beginPath(); g.arc(x + nx * out, y + ny * out, 6.5 + a * 5 + (ny < -0.5 ? 2 : 0) + Math.sin(t * 0.0011 + ph) * 1.2 + bass * 2.5 * storm, 0, 6.283); g.fill();
  }
  const f = fxG; f.clearRect(0, 0, fx.width, fx.height);
  if (storm < 0.25) return;
  f.strokeStyle = `rgba(170,195,235,${(0.5 * storm).toFixed(2)})`; f.lineWidth = 1; f.beginPath();
  for (const d of drops) {
    d.y += d.v * dt * (1.5 + energy * 2); if (d.y > 1) { d.y = 0; d.x = Math.random(); }
    const x = cx - W / 2 + 8 + d.x * (W - 16), y = 50 + d.y * 50;
    f.moveTo(x, y); f.lineTo(x - 1.5, y + 6);
  }
  f.stroke();
  if (live && bass - bassSlow > 0.11 && t - lastBolt > 420) {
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
    const off = 1.5 + P.wob * (Math.sin(d * 0.07 + t * 0.0019) + 0.8 * Math.sin(d * 0.033 - t * 0.0012 + 1.3)) + bass * 2.5;
    if (d === 0) g.moveTo(x + nx * off, y + ny * off); else g.lineTo(x + nx * off, y + ny * off);
  }
  g.closePath(); g.fill();
  const n = clamp(Math.round(W / 50), 2, drips.length), speed = live ? 1 + energy * 3 + bass : 1;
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
    if (live && bass - bassSlow > 0.11 && embers.length < 40) for (let k = 0; k < 4; k++) embers.push({ x: cx - W / 2 + 10 + Math.random() * (W - 20), y: 44, vx: (Math.random() - 0.5) * 50, vy: -10 + Math.random() * 50, life: 1 });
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
    const want = ic.base * (live ? 0.55 + levels[ic.band] * 2 + bass * 0.5 : 0.8 + 0.12 * Math.sin(t * 0.0011 + ic.ph));
    ic.len += (want - ic.len) * Math.min(1, dt * 9);
    f.beginPath(); f.moveTo(x - ic.w / 2, 43); f.lineTo(x + ic.w / 2, 43); f.lineTo(x + ic.w * 0.08, 43 + ic.len); f.closePath(); f.fill();
    f.globalAlpha = 0.7; f.strokeStyle = '#fff'; f.lineWidth = 0.8; f.beginPath(); f.moveTo(x - ic.w * 0.22, 44); f.lineTo(x, 43 + ic.len * 0.8); f.stroke(); f.globalAlpha = 1;
    x += ic.w + ic.gap;
  }
  f.fillStyle = '#fff';
  for (const s of flakes) {
    s.y += s.v * dt * (1 + energy * 2); if (s.y > 1) { s.y = 0; s.x = Math.random(); }
    f.globalAlpha = 0.75 * (1 - s.y); f.beginPath(); f.arc(x0 + s.x * W + Math.sin(t * 0.0015 + s.ph) * 5, 48 + s.y * 56, 1.1, 0, 6.283); f.fill();
  }
  if (live && bass > 0.3) for (let k = 0; k < 3; k++) { f.globalAlpha = bass; sparkle(f, x0 + 12 + ((k * 0.37 + t * 0.0002) % 1) * (W - 24), 13 + k * 9, 3 + bass * 4); }
  f.globalAlpha = 1;
}
// whichever of these the current skin needs; the rest are switched off first so two never share the canvas
let aura = null, batmanOn = false;
function drawBatman(t, dt, on, live) {
  if (!on || cur === 'idle') {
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
    f.strokeStyle = live ? `rgba(219, 234, 254, ${(0.45 + bass * 0.42).toFixed(3)})` : 'rgba(203, 213, 225, 0.56)';
    f.lineWidth = 1.15;
    f.lineJoin = 'round';
    f.stroke();
  });
  f.restore();
}
function drawAura(t, dt, live) {
  const want = !st.tucked && skyA > 0.5 && ['venom', 'cloud', 'water', 'lava', 'ice'].includes(lookNow) ? lookNow : null;
  if (want !== aura) { drawGoo(t, 0, false); drawCloud(t, 0, false); drawBody(t, 0, null); drawIce(t, 0, false); aura = want; document.body.classList.toggle('scene', !!want); document.body.classList.toggle('venom', want === 'venom'); }
  if (want === 'venom') { drawBatman(t, dt, false, false); drawGoo(t, dt, true, live); }
  else if (want === 'cloud') { drawBatman(t, dt, false, false); drawCloud(t, dt, true, live); }
  else if (want === 'ice') { drawBatman(t, dt, false, false); drawIce(t, dt, true, live); }
  else if (want) { drawBatman(t, dt, false, false); drawBody(t, dt, want, live); }
  else drawBatman(t, dt, !st.tucked && skyA > 0.5 && lookNow === 'batman', live);
}
let dimA = 1;
function drawLook(t, dt, live) {
  const g = skyG;
  g.clearRect(0, 0, SKY_W, SKY_H);
  if (skyA < 0.01) return;
  // behind a row of buttons or a line of text the skin steps back, so everything stays easy to read
  const want = cur === 'idle' || ['cloud', 'water', 'lava', 'ice'].includes(lookDrawn) ? 1 : cur === 'media' || cur === 'held' ? 0.72 : lookDrawn === 'sky' ? 0.8 : 0.55;
  dimA += (want - dimA) * 0.18;
  const W = pillBox.width || 84, x0 = (SKY_W - W) / 2;
  (PAINT[lookDrawn] || paintSky)(g, t, dt, x0, x0 + W, W, skyA * dimA * (live || ['cloud', 'water', 'lava', 'ice'].includes(lookDrawn) ? 1 : 0.9));
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
}
const barsC = $('#bars'), barsG = barsC.getContext('2d');
const fxTop = $('#fx-top'), fxTopG = fxTop.getContext('2d'), FX_W = 700, FX_H = 170;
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
let dragGlowActive = false, dragGlowT = 0, suppressClickUntil = 0, mergePullActive = false, lastTopCleared = false;
let liveDragMag = 0, liveDragHot = false, liveDragCharge = 0, liveAbsorbing = false, liveAbsorbP = 0, liveDirX = 0, liveDirY = 0, prevMergeHot = false;
let liveApproachX = -1;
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
  const isMutedDefault = !lookNow || lookNow === 'sky' || c1.toLowerCase() === '#1f0e6b';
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
  if (st.tucked && !mergePullActive && !impactBlooms.length && !edgeSweeps.length && !portalSlits.length) return;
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
  const rimAmp = liveAbsorbing ? 1.0 : mergePullActive ? clamp(0.55 + liveDragCharge * 0.45, 0.52, 1.0) : st.pillDrag ? clamp(0.5 + liveDragMag * 0.5, 0.48, 0.98) : 0;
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
    f.shadowBlur = liveDragHot || liveAbsorbing ? 16 : 11;
    f.lineWidth = liveDragHot || liveAbsorbing ? 2.4 : 1.9;
    f.beginPath(); f.roundRect(rx, ry, rw, rh, Math.min(rh / 2, 19)); f.stroke();
    f.restore();
  }

  // 7) Curved magnetic energy filaments pulling secondary -> main
  if (mergePullActive && liveDragCharge > 0.06) {
    const dir = liveApproachX !== 0 ? (liveApproachX > 0 ? 1 : -1) : -1;
    const edgeX = cx + dir * (pw * 0.48);
    const farX = edgeX + dir * (74 + liveDragCharge * 84);
    for (let k = 0; k < 5; k++) {
      const sy = 12 + k * 7;
      const ey = 26 + (k - 2) * 3.2;
      const sway = Math.sin(t * 0.011 + k * 1.7) * (7 + liveDragCharge * 7);
      const fg = f.createLinearGradient(farX, sy + sway, edgeX, ey);
      fg.addColorStop(0, 'rgba(255,255,255,0)');
      fg.addColorStop(0.45, hexRgba(k % 2 ? cols.c3 : cols.c1, 0.92));
      fg.addColorStop(1, '#ffffff');
      f.save();
      f.globalAlpha = clamp(0.45 + liveDragCharge * 0.55, 0.4, 1);
      f.strokeStyle = fg;
      f.shadowColor = cols.c1;
      f.shadowBlur = 11;
      f.lineWidth = 1.8 + liveDragCharge * 0.9;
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

  // 9) Kinetic Lyric Prismatic Floating Motes on line transitions
  for (let i = lyricMotes.length - 1; i >= 0; i--) {
    const m = lyricMotes[i];
    m.life -= dt * m.fade;
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    m.vy *= Math.exp(-1.8 * dt);
    if (m.life <= 0) { lyricMotes.splice(i, 1); continue; }
    const a = Math.sin(clamp(m.life, 0, 1) * Math.PI);
    f.save();
    f.globalAlpha = a * 0.92;
    f.fillStyle = m.col;
    f.shadowColor = m.col;
    f.shadowBlur = 9;
    f.beginPath();
    f.arc(m.x, m.y, m.r * (0.65 + 0.45 * a), 0, Math.PI * 2);
    f.fill();
    f.restore();
  }

  // 10) Expanding Bat-Wing & Batarang Silhouette Morph Burst (wide transitions only)
  for (let i = batSwarms.length - 1; i >= 0; i--) {
    const b = batSwarms[i];
    b.life -= dt * b.fade;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vx *= Math.exp(-3.1 * dt);
    b.rot += b.vr * dt;
    if (b.life <= 0) { batSwarms.splice(i, 1); continue; }
    const a = Math.pow(clamp(b.life, 0, 1), 1.15);
    f.save();
    f.translate(b.x, b.y + Math.sin(t * 0.018 + (b.phase || 0)) * 3.5);
    f.rotate(b.rot);
    f.scale(b.sz, b.sz * (0.76 + 0.34 * Math.sin(t * 0.026 + (b.phase || 0))));
    f.globalAlpha = a * 0.94;
    f.fillStyle = '#090c12';
    f.strokeStyle = 'rgba(219, 234, 254, 0.72)';
    f.lineWidth = 0.9;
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
    f.fill();
    f.stroke();
    f.restore();
  }
}
// ------------------------------------------------------------ WebGL2 Optical Liquid Glass Engine (Snell SDF refraction + RGB chromatic dispersion)
const glassC = $('#glass-gl');
let glCtx = null, glProg = null, glTex = null, glUni = null;
let glActiveUntil = 0, glCleared = false;
let glMouseX = 0.5, glMouseY = 0.2, glSmx = 0.5, glSmy = 0.2, glMode = 0.0;
let glChR = 18 / 255, glChG = 24 / 255, glChB = 42 / 255, glLuma = 0.2;
let glPal = [[0.22, 0.74, 0.97], [0.51, 0.55, 0.97], [0.91, 0.47, 0.98]];
function hexToRgb01(h) {
  const n = parseInt(String(h || '#38bdf8').replace('#', ''), 16) || 0x38bdf8;
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
function glPoke(ms) { glActiveUntil = Math.max(glActiveUntil, performance.now() + (ms || 420)); }
function glSetMouse(mx, my) { glMouseX = mx; glMouseY = my; }
function glSetChroma(rgb, luma) {
  glChR = clamp((rgb[0] || 0) / 255, 0, 1);
  glChG = clamp((rgb[1] || 0) / 255, 0, 1);
  glChB = clamp((rgb[2] || 0) / 255, 0, 1);
  glLuma = clamp(Number(luma) || 0.2, 0, 1);
  glPoke(420);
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
if (glassC) {
  glassC.addEventListener('webglcontextlost', (e) => { e.preventDefault(); glCtx = null; glProg = null; document.body.classList.remove('gl-glass-on'); });
  glassC.addEventListener('webglcontextrestored', () => initGlassGL());
}
initGlassGL();
function glUploadBackdrop(m) {
  if (!glCtx || !glTex || !m || !m.rgb || !m.w || !m.h) return;
  try {
    const bin = atob(m.rgb);
    const len = m.w * m.h * 3;
    if (bin.length < len) return;
    const arr = new Uint8Array(len);
    for (let i = 0; i < len; i++) arr[i] = bin.charCodeAt(i);
    glCtx.bindTexture(glCtx.TEXTURE_2D, glTex);
    glCtx.pixelStorei(glCtx.UNPACK_ALIGNMENT, 1);
    glCtx.texImage2D(glCtx.TEXTURE_2D, 0, glCtx.RGB, m.w, m.h, 0, glCtx.RGB, glCtx.UNSIGNED_BYTE, arr);
    glPoke(460);
  } catch { /* ignore malformed backdrop chunk */ }
}
function glassActive() {
  return !!(glCtx && glProg && !st.tucked && !aura && st.skin !== 'neon' && st.skin !== 'batman' && (st.liquidGlass || lookNow === 'liquid' || lookNow === 'liquid-frost'));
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
  const targetMode = (lookNow === 'liquid' || lookNow === 'liquid-frost') ? 1.0 : 0.0;
  glMode += (targetMode - glMode) * Math.min(1, dt * 8 + 0.12);
  const pSrc = (THEMES[lookNow] && THEMES[lookNow].pal) ? THEMES[lookNow].pal : ['#38bdf8', '#818cf8', '#e879f9'];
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
  g.uniform1f(glUni.bass, bass);
  g.uniform1f(glUni.drag, clamp(liveDragMag, 0, 1));
  g.uniform1f(glUni.mode, glMode);
  g.drawArrays(g.TRIANGLES, 0, 3);
}

let idleFrames = 0, lastT = 0, lastPaint = 0, lastLyrSyncT = 0;
function frame(t) {
  const wait = frameBody(t);
  if (wait > 0) setTimeout(() => requestAnimationFrame(frame), wait);
  else requestAnimationFrame(frame);
}
function frameBody(t) {
  const playing = st.media.playing && musicOn();
  const v11Active = !!(window.__v11 && window.__v11.hasActiveFx && window.__v11.hasActiveFx());
  const hasTopFx = !!(dragEchoes.length || edgeSweeps.length || slipstreams.length || impactBlooms.length || portalSlits.length || lyricMotes.length || batSwarms.length || st.pillDrag || mergePullActive || v11Active);
  const plain = st.skin === 'black' || st.skin === 'neon';
  const look = !plain ? st.skin : playing && st.visuals && st.react ? 'sky' : null;
  if (look !== lookNow) {
    if (look && lookNow) skyA = Math.min(skyA, 0.2);
    lookNow = look; applyPal();
    wakeVisuals();
  }
  if (look) lookDrawn = look;
  const targetSkyA = look ? 1 : 0;
  skyA += (targetSkyA - skyA) * (st.tucked ? 0.35 : 0.07);
  if (Math.abs(targetSkyA - skyA) < 0.008) skyA = targetSkyA;
  const skySettled = Math.abs(targetSkyA - skyA) < 0.01;
  island.classList.toggle('sky', skyA > 0.4);
  paintSeek();
  if (cur === 'media' && playing && t - lastLyrSyncT > 34) { lastLyrSyncT = t; syncLyricLine(false); }
  if (st.tucked) {
    if (!tuckSettled) {
      tuckSettled = true;
      drawAura(t, 0, false);
      drawGlassGL(t, 0);
      if (!lastTopCleared) { fxTopG.clearRect(0, 0, FX_W, FX_H); lastTopCleared = true; }
      skyG.clearRect(0, 0, SKY_W, SKY_H);
      barsG.clearRect(0, 0, barsC.width, barsC.height);
      glow.style.opacity = 0;
    }
    lastT = t;
    return 250;
  }
  tuckSettled = false;

  const hasGlass = glassActive();
  const glAwake = hasGlass && (playing || t < glActiveUntil || hasTopFx || st.pillDrag || mergePullActive);
  const batAwake = lookNow === 'batman' && (playing || t < glActiveUntil || hasTopFx || st.pillDrag);
  const animatedScene = !!(aura || (skyA > 0.05 && ['aurora', 'nebula', 'reactor', 'ember', 'crystal'].includes(lookNow))) && !prefersReducedMotion && st.hover;
  if (!playing && energy < 0.004 && !hasTopFx && !glAwake && !batAwake && skySettled && !animatedScene) {
    if (!idleSettled) {
      idleSettled = true;
      drawLook(t, 0, false);
      drawAura(t, 0, false);
      drawGlassGL(t, 0.016);
      if (!lastTopCleared) { fxTopG.clearRect(0, 0, FX_W, FX_H); lastTopCleared = true; }
      glow.style.opacity = 0;
      if (skyA < 0.01) skyG.clearRect(0, 0, SKY_W, SKY_H);
      barsG.clearRect(0, 0, barsC.width, barsC.height);
    }
    lastT = t;
    return 240;
  }
  if (!playing && energy < 0.004 && !hasTopFx && !glAwake && !batAwake) {
    const gap = (aura ? 28 : 48) - (t - lastPaint);
    if (gap > 0) return Math.max(4, gap);
  }
  idleSettled = false;
  idleFrames = 0; lastTopCleared = false;
  const dt = Math.min(0.05, (t - lastT) / 1000); lastT = t; lastPaint = t;
  sampleLevels(t, playing);
  drawGlassGL(t, dt);

  if (!st.pillDrag && !dragGlowActive && !mergePullActive) {
    glow.style.opacity = playing && st.react && (!aura || aura === 'lava') ? (skyA * clamp(0.1 + bass * 0.34, 0, 0.42)).toFixed(3) : 0;
    glow.style.transform = `scale(${(1 + bass * 0.1).toFixed(3)}, ${(1 + bass * 0.45).toFixed(3)})`;
  }
  if (playing && st.react && cur === 'idle' && (st.face === 'eyes' || st.skin === 'batman')) {
    face.style.setProperty('--es', (1 + bass * 0.11).toFixed(3));
  } else {
    face.style.setProperty('--es', '1');
  }
  if (st.react) { drawLook(t, dt, playing); drawAura(t, dt, playing); }
  else {
    const keep = levels.slice(), b = bass, bs = bassSlow, e = energy;
    levels.fill(0); bass = 0; bassSlow = 0; energy = 0;
    drawLook(t, dt, false); drawAura(t, dt, false);
    levels.set(keep); bass = b; bassSlow = bs; energy = e;
  }
  if (hasTopFx) drawTopFx(t, dt);
  else if (!lastTopCleared) { fxTopG.clearRect(0, 0, FX_W, FX_H); lastTopCleared = true; }

  if (cur === 'media') {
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
    }
    for (let i = 0; i < n; i++) {
      const v = clamp(levels[1 + i * 4] * 1.5, 0.14, 1), bh = v * (h - 4);
      barsG.beginPath(); barsG.roundRect(x0 + i * (bw + gap), (h - bh) / 2, bw, bh, 3); barsG.fill();
    }
  }
  if (window.__v11 && window.__v11.onFrame) window.__v11.onFrame(t, dt, { playing, bass, energy, levels, pillBox });
  return 0;
}
requestAnimationFrame(frame);

// ------------------------------------------------------------ track position + scrubbing
// A hairline along the bottom of the pill shows where the track is. Bring the cursor to that edge and it
// thickens into a scrubber: click or drag to jump (only for players that allow it).
const seekEl = $('#seek'), fmtT = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ':' + pad(s % 60); };
let scrubRatio = 0, artistText = '';
const mediaPos = () => { const m = st.media; return clamp(m.pos + (m.playing ? (performance.now() - m.at) * (m.rate || 1) : 0), 0, m.dur || 0); };
function paintSeek() {
  const m = st.media, on = cur === 'media' && m.dur > 0 && !st.tucked;
  if (seekEl.classList.contains('on') !== on) seekEl.classList.toggle('on', on);
  if (seekEl.classList.contains('can') !== !!m.canSeek) seekEl.classList.toggle('can', !!m.canSeek);
  if (!on) return;
  const r = st.scrubbing ? scrubRatio : mediaPos() / m.dur;
  $('#seek-fill').style.width = (r * 100).toFixed(2) + '%';
  $('#seek-knob').style.left = (r * 100).toFixed(2) + '%';
}
const ratioAt = (e) => { const r = seekEl.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1); };
seekEl.addEventListener('pointerdown', (e) => {
  if (!st.media.canSeek) return;
  e.preventDefault();
  try { seekEl.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
  st.scrubbing = true; seekEl.classList.add('scrub'); $('.meta').classList.add('scrubbing');
  artistText = $('#m-artist').textContent;
  scrubRatio = ratioAt(e);
  $('#m-artist').textContent = fmtT(scrubRatio * st.media.dur) + ' / ' + fmtT(st.media.dur);
});
seekEl.addEventListener('pointermove', (e) => {
  if (!st.scrubbing) return;
  scrubRatio = ratioAt(e);
  $('#m-artist').textContent = fmtT(scrubRatio * st.media.dur) + ' / ' + fmtT(st.media.dur);
});
function endScrub(apply) {
  if (!st.scrubbing) return;
  st.scrubbing = false; seekEl.classList.remove('scrub'); $('.meta').classList.remove('scrubbing');
  $('#m-artist').textContent = st.media.artist || artistText || '';
  if (apply && st.media.dur > 0) {
    const ms = Math.round(scrubRatio * st.media.dur);
    st.media.pos = ms; st.media.at = performance.now(); st.seekAt = Date.now();   // show it at once; the player confirms shortly
    window.qazi.seek(ms);
    syncLyricLine(true);
  }
  st.leftAt = Date.now();
}
seekEl.addEventListener('pointerup', () => endScrub(true));
seekEl.addEventListener('pointercancel', () => endScrub(false));

// ------------------------------------------------------------ clock / date / battery
const pad = (n) => String(n).padStart(2, '0');
const fWeek = new Intl.DateTimeFormat('en-GB', { weekday: 'short' });
const fGreg = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const fShamsi = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn', { day: 'numeric', month: 'long' });
const fShamsiFa = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { weekday: 'long', day: 'numeric', month: 'long' });
const parts = (f, d) => Object.fromEntries(f.formatToParts(d).map((p) => [p.type, p.value]));
const CALENDARS = ['gregorian', 'shamsi', 'shamsi-fa', 'both'];
function dateText(d) {
  const wk = fWeek.format(d), g = fGreg.format(d);
  const sp = parts(fShamsi, d), sh = sp.day + ' ' + sp.month;
  if (st.calendar === 'shamsi') return wk + ', ' + sh;
  if (st.calendar === 'shamsi-fa') { const p = parts(fShamsiFa, d); return p.weekday + ' ' + p.day + ' ' + p.month; }
  if (st.calendar === 'both') return g + ' · ' + sh;
  return wk + ', ' + g;
}
$('#t-date').addEventListener('click', () => {
  st.calendar = CALENDARS[(CALENDARS.indexOf(st.calendar) + 1) % CALENDARS.length];
  window.qazi.setCalendar(st.calendar); tick(); render();
});
const mmss = (ms) => { const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600); return (h ? h + ':' : '') + pad(Math.floor(s % 3600 / 60)) + ':' + pad(s % 60); };
let lastTickMin = '', lastTickDay = '', lastTimerTxt = '';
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
function tick(forceDate) {
  const d = new Date(), hm = pad(d.getHours()) + ':' + pad(d.getMinutes());
  const left = timer.running ? Math.max(0, timer.endAt - Date.now()) : timer.left;
  if (timer.running && left <= 0) {
    timer.running = false; timer.left = 0; timer.done = true;
    beep(); showNotif({ app: 'Timer', title: 'Time is up', body: '' });
  }
  const it = $('#i-time');
  const timerTxt = timer.running ? mmss(left) : hm;
  if (timerTxt !== lastTimerTxt || forceDate) {
    lastTimerTxt = timerTxt;
    it.textContent = timerTxt;
    it.classList.toggle('count', timer.running);
    $('#tm-time').textContent = mmss(left);
    $('#tm-time').classList.toggle('done', timer.done);
    $('#m-timer').textContent = timer.running ? mmss(left) : '';
    views.media.classList.toggle('timing', timer.running);
    setIcon($('#tm-start'), timer.running ? 'pause' : 'play');
    syncTimerChips();
  }
  const tp = $('#tm-prog');
  if (tp) {
    const showProg = timer.running && !st.tucked && !(cur === 'media' && st.media.dur > 0);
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
      if (b.charging) { showHud('bolt', 'Charging', pct, 2600, 'green pop'); emote('happy', 750); }
      else showHud('plug', 'On battery', pct, 2400, 'faded');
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
      if (!b.charging && b.level <= 0.15 && !warned) { warned = true; showNotif({ app: 'Battery', title: 'Low battery', body: pct + '% left — plug in your charger' }); }
      if (b.charging) warned = false;
    };
    paint(); b.addEventListener('levelchange', paint); b.addEventListener('chargingchange', paint);
  }).catch(() => {});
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
  if (a === 'notes') { if (st.stackOpen && st.stackKind === 'notes') setStack(false); else quickNote(); return; }
  if (a === 'vault') { setStack(!(st.stackOpen && st.stackKind === 'vault'), 'vault'); return; }
  if (a === 'clips') { setStack(!(st.stackOpen && st.stackKind === 'clips'), 'clips'); return; }
  if (a === 'speedo') { setStack(!(st.stackOpen && st.stackKind === 'speedo'), 'speedo'); return; }
  if (a === 'watchdog') { setStack(!(st.stackOpen && st.stackKind === 'watchdog'), 'watchdog'); return; }
  window.qazi.action(a);
}));

// Offline Procedural Deep-Work Ambient Soundscape (Zero external assets; soft lowpassed Brown / Warm Rain)
let ambNode = null, ambGain = null;
function setAmbientSound(mode) {
  st.ambientMode = mode;
  syncTimerChips();
  if (ambNode) { try { ambNode.stop(); ambNode.disconnect(); } catch {} ambNode = null; }
  if (ambGain) { try { ambGain.disconnect(); } catch {} ambGain = null; }
  if (mode === 'off') {
    armAudioIdleSuspend();
    if (st.stackOpen && st.stackKind === 'watchdog') renderWatchdog();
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
  if (st.stackOpen && st.stackKind === 'watchdog') renderWatchdog();
}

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
      bt.addEventListener('click', () => { sfx.tick(); setAmbientSound(val); });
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
      flash(r.ok ? `${r.freedMb} MB پاک شد` : 'پاک‌سازی انجام شد');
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
          if (await window.qazi.watchdogKill(j.pid)) { flash(j.name + ' بسته شد'); }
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

// ------------------------------------------------------------ timer & focus presets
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
  sfx.tick();
  st.holdUntil = Date.now() + 4000;
  timer.running = false; timer.done = false;
  timer.left = min * 60000; timer.total = timer.left;
  tick(true); render();
}));
const tmAmb = $('#tm-amb');
if (tmAmb) tmAmb.addEventListener('click', () => {
  sfx.tick();
  st.holdUntil = Date.now() + 4000;
  const order = ['off', 'brown', 'rain'];
  const next = order[(order.indexOf(st.ambientMode) + 1) % order.length];
  setAmbientSound(next);
  syncTimerChips();
});
$('#tm-minus').addEventListener('click', () => { sfx.tick(); st.holdUntil = Date.now() + 4000; nudge(-1); tick(true); });
$('#tm-plus').addEventListener('click', () => { sfx.tick(); st.holdUntil = Date.now() + 4000; nudge(1); tick(true); });
$('#tm-start').addEventListener('click', () => {
  sfx.tick();
  st.holdUntil = Date.now() + 3000;
  if (timer.running) { timer.left = Math.max(0, timer.endAt - Date.now()); timer.running = false; }
  else {
    if (timer.left <= 0) timer.left = 25 * 60000;
    timer.total = Math.max(timer.left, 1000);
    timer.done = false; timer.endAt = Date.now() + timer.left; timer.running = true;
  }
  tick(true); render();
});
$('#tm-reset').addEventListener('click', () => { sfx.tick(); st.holdUntil = Date.now() + 3000; timer.running = false; timer.done = false; timer.left = 25 * 60000; timer.total = 25 * 60000; tick(true); render(); });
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
    if (st.stackOpen && st.stackKind === 'vault') markSel();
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

// ------------------------------------------------------------ quick notes
// Jot a line and it is kept. A time in the line ("call Ali in 20m", "at 18:30 gym", "۱۰ دقیقه دیگه چای")
// turns it into a reminder that comes back as a notification.
const faDigits = (s) => s.replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
function parseReminder(raw) {
  const text = faDigits(raw);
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
  const day = d.toDateString() === new Date().toDateString() ? '' : fWeek.format(d) + ' ';
  return day + pad(d.getHours()) + ':' + pad(d.getMinutes());
};
function setNotes(list) {
  st.notes = Array.isArray(list) ? list : [];
  if (st.stackOpen && st.stackKind === 'notes') { const y = stackList.scrollTop; renderStack(); stackList.scrollTop = y; }
}
window.qazi.onNotes(setNotes);
window.qazi.notesGet().then(setNotes);
async function quickNote(edit) {
  setStack(true, 'notes');
  const v = await ask({ icon: 'jot', placeholder: 'Jot it down…  “call Ali in 20m” reminds you', value: edit ? edit.text : '', hint: '↵' });
  if (v === null || !v.trim()) return;
  const r = parseReminder(v);
  setNotes(await window.qazi.noteSave(edit ? edit.id : null, r.text, r.at));
  setStack(false);
  showHud(r.at ? 'bell' : 'jot', r.at ? 'Reminder ' + fmtWhen(r.at) : 'Noted', r.text, 2000, 'pop');
  emote('happy', 1200);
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
    row.addEventListener('mouseenter', () => startMarquee(box));
    row.addEventListener('mouseleave', () => stopMarquee(box));
    let clickT = 0;
    row.addEventListener('click', () => { clearTimeout(clickT); clickT = setTimeout(() => { window.qazi.copy(n.text); flash('Copied — paste with Ctrl+V'); }, 230); });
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
    beep(); showNotif({ app: 'Reminder', title: n.text.replace(/\s+/g, ' '), body: '', long: true, action: 'note' });
  }
}, 3000);

// ------------------------------------------------------------ passwords
// The vault lives encrypted on the Rust side; the page only ever sees names, never the stored passwords.
function setVault(v) {
  st.vault = v && Array.isArray(v.items) ? v : { items: [] };
  if (st.stackOpen && st.stackKind === 'vault') { const y = stackList.scrollTop; renderStack(); stackList.scrollTop = y; }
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
  render();
}
// the fresh password stays on the pill until it is used (✓) or put away (✕), whatever else is clicked meanwhile
async function openGen() { setStack(false); await newGen(); st.manual = 'gen'; render(); }
$('#g-cancel').addEventListener('click', () => { st.manual = null; st.gen.pass = ''; $('#g-pass').textContent = ''; st.leftAt = Date.now(); render(); });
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
    pass = await ask({ icon: 'key', placeholder: 'Type or paste the password', secret: true, hint: '1/3', keep: true, stay: true });
    if (!pass) { if (pass !== null) closeTyping(true); return; }
  }
  const guess = guessSite(st.ctx) || 'Untitled';
  const id = await window.qazi.vaultSave(guess, '', pass);
  if (!id) {
    closeTyping(true);
    showHud('key', 'Could not save', generated ? 'the password is still on your clipboard' : '', 3200, 'faded');
    return;
  }
  const n = generated ? 2 : 3;
  const site = await ask({ icon: 'key', placeholder: 'Saved. What is it for?  (site or app)', value: guess === 'Untitled' ? '' : guess, hint: (n - 1) + '/' + n, keep: true, stay: true });
  if (site === null) { showHud('key', 'Saved as ' + guess, 'rename it any time under Passwords', 2800, 'green'); return; }
  const name = site.trim() || guess;
  const user = await ask({ icon: 'user', placeholder: 'Email or username', value: st.lastUser, hint: n + '/' + n, stay: true });
  const ok = await window.qazi.vaultEdit(id, name, user === null ? '' : user);
  showHud('key', 'Saved', name + (ok ? '' : ' · the name could not be changed') + (generated ? ' · password is on your clipboard' : ''), 2600, ok ? 'green pop' : 'faded');
  emote('happy', 1200);
}
// rename an entry / fix its username (the password stays)
async function editLogin(v) {
  const site = await ask({ icon: 'key', placeholder: 'Site or app', value: v.site, hint: '1/2', keep: true, stay: true });
  if (site === null) return;
  const user = await ask({ icon: 'user', placeholder: 'Email or username', value: v.user, hint: '2/2', stay: true });
  if (user === null) return;
  const ok = await window.qazi.vaultEdit(v.id, site, user);
  showHud('key', ok ? 'Updated' : 'Could not update', site.trim() || 'Untitled', 2000, ok ? 'green' : 'faded');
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
  flash(!ok ? 'Could not copy' : what === 'user' ? 'Username copied' : 'Password copied — clears in 30s');
  if (!ok) return;
  const btn = stackList.querySelector(`.row.vault[data-id="${v.id}"] .act.${what}`);
  if (btn) {
    btn.classList.add('ok'); btn.innerHTML = svg('check');
    setTimeout(() => { btn.classList.remove('ok'); btn.innerHTML = svg(what === 'user' ? 'user' : 'key'); }, 1500);
  }
  releaseKeys(true);       // straight back to the page being filled in, so Ctrl+V pastes there
}
function vaultHead() {
  if (stackHead.dataset.kind === 'vault') return;
  stackHead.dataset.kind = 'vault'; stackHead.textContent = ''; stackHead.classList.add('on');
  const box = document.createElement('label'); box.className = 'search'; box.innerHTML = svg('search');
  const q = document.createElement('input'); q.id = 'v-search'; q.type = 'text'; q.spellcheck = false; q.autocomplete = 'off'; q.dir = 'auto';
  q.placeholder = 'Search'; q.value = st.vaultQ;
  box.title = 'Enter copies the password · Shift+Enter the username · Esc clears';
  box.appendChild(q);
  box.addEventListener('pointerdown', () => { holdKeys(() => q.focus()); markSel(); });
  q.addEventListener('focus', () => { holdKeys(); markSel(); });
  q.addEventListener('input', () => { st.vaultQ = q.value; st.vaultSel = 0; renderStack(); stackList.scrollTop = 0; });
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
      if (q.value) { q.value = ''; st.vaultQ = ''; st.vaultSel = 0; renderStack(); } else setStack(false);
    }
  });
  const btn = (icon, label, title, fn) => {
    const b = document.createElement('button'); b.className = 'pillbtn'; b.title = title;
    b.innerHTML = svg(icon) + (label ? `<span>${label}</span>` : ''); b.addEventListener('click', fn); return b;
  };
  const g = btn('bolt', 'New', 'Make a new password', openGen);
  const a = btn('plus', 'Add', 'Save a password you already have', () => { setStack(false); saveLogin('', false); });
  const x = btn('close', '', 'Close the passwords', () => setStack(false)); x.classList.add('round');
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
    row.addEventListener('mouseenter', () => startMarquee(box));
    row.addEventListener('mouseleave', () => stopMarquee(box));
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
    if (mine === beamTry && !beam.info && st.stackOpen && st.stackKind === 'beam') { beam.info = { ok: false, why: 'This is taking too long', retry: true }; renderStack(); }
  }, 5000);
  window.qazi.beamStart().then((r) => {
    if (mine !== beamTry) return;
    beam.info = r;
    if (!r.kept) { beam.jobs = []; beamLink(false); } else beamLink(!!r.peer);
    if (st.stackOpen && st.stackKind === 'beam') renderStack();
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
    const again = document.createElement('button'); again.className = 'go'; again.textContent = 'Try again'; again.addEventListener('click', () => { beamOpen(); renderStack(); }); card.appendChild(again);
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
        if (j.dir === 'in' && j.ok) { li.classList.add('can'); li.addEventListener('click', () => setStack(true, 'files')); }
        log.appendChild(li);
      });
      side.appendChild(log);
    }
    const link = document.createElement('button'); link.className = 'go icon'; link.title = 'Copy the link (to open it on the phone by hand)'; link.innerHTML = svg('link');
    link.addEventListener('click', () => { window.qazi.copy(r.url); link.innerHTML = svg('check'); setTimeout(() => { link.innerHTML = svg('link'); }, 1400); });
    const x = document.createElement('button'); x.className = 'go'; x.textContent = beam.peer ? 'Hide' : 'Close'; x.title = beam.peer ? 'The phone stays connected' : ''; x.addEventListener('click', () => setStack(false));
    const acts = document.createElement('div'); acts.className = 'beam-acts'; acts.append(link, x);
    if (beam.peer) {
      const off = document.createElement('button'); off.className = 'go off'; off.textContent = 'Disconnect';
      off.addEventListener('click', () => { window.qazi.beamStop(true); beamLink(false); setStack(false); });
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
  if (m.t === 'peer') { if (!beam.peer) { beamLink(true); emote('happy', 1200); if (open) renderStack(); else showHud('phone', 'Phone connected', '', 1800, 'green'); } return; }
  if (m.t === 'left') { if (beam.peer) { beamLink(false); if (open) renderStack(); } return; }
  if (m.t === 'closed' && (!beam.info || (beam.info.id && m.id && beam.info.id !== m.id))) return;
  if (m.t === 'closed') { const was = beam.peer; beamLink(false); beam.info = null; if (open) setStack(false); else if (was) showHud('phone', 'Phone disconnected', '', 1800, 'faded'); return; }
  if (m.t === 'text') { st.muteClipUntil = Date.now() + 1500; showHud('phone', 'From your phone', String(m.text).replace(/\s+/g, ' ') + ' · copied', 3200, 'green pop'); return; }
  let j = beam.jobs.find((x) => !x.done && x.dir === m.dir && x.name === m.name);
  if (!j) { j = { name: m.name, dir: m.dir, p: 0, done: false, ok: false, at: Date.now() }; beam.jobs.push(j); if (beam.jobs.length > 30) beam.jobs.shift(); }
  j.at = Date.now();
  if (m.t === 'progress') j.p = clamp(m.p, 0, 1);
  if (m.t === 'done') {
    j.done = true; j.ok = !!m.ok; beam.doneUntil = Date.now() + 1300; beam.doneOk = j.ok;
    if (m.ok && !open) { showHud(m.dir === 'in' ? 'download' : 'phone', m.dir === 'in' ? 'From your phone' : 'Sent to your phone', m.name, 2600, 'green pop'); }
    if (m.ok) emote('happy', 1000);
    if (open) { renderStack(); setTimeout(() => { if (st.stackOpen && st.stackKind === 'beam') beamPaint(); }, 1350); }
    return;
  }
  if (open) beamPaint();
  else if (!st.typing) showHud(m.dir === 'in' ? 'download' : 'phone', Math.round(j.p * 100) + '%', m.name, 900, 'faded');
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
  const c1 = cachedThemeCols.c1 || '#33199a', c3 = cachedThemeCols.c3 || '#7a55f0';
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
  if (mon.gpu !== has) { mon.gpu = has; if (st.stackOpen && st.stackKind === 'mon') { renderStack(); return; } }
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

let flowT = 0;
window.qazi.onDownloading((d) => {
  island.classList.add('flow'); clearTimeout(flowT); flowT = setTimeout(() => island.classList.remove('flow'), 2500);
  if (st.typing || st.notif) return;
  st.revealUntil = Math.max(st.revealUntil, Date.now() + 2000);
  showHud('download', d.have + ' · ' + d.speed, d.name, 1900, 'blue pop');
});

// ------------------------------------------------------------ Speedo VPN, driven from the pill
// Shows up only when Speedo is running and offers its control pipe: one switch to connect, one for its
// firewall, and the list of locations (click one to move there).
let speedo = { present: false }, spLocs = [], spLocsAt = 0;
async function loadLocations() {
  if (Date.now() - spLocsAt < 60000 && spLocs.length) return;
  const r = await window.qazi.speedo('locations');
  if (r && r.ok && Array.isArray(r.locations)) { spLocs = r.locations; spLocsAt = Date.now(); if (st.stackOpen && st.stackKind === 'speedo') renderStack(); }
}
window.qazi.onSpeedo((s) => {
  const was = speedo; speedo = s || { present: false };
  const bt = $('#t-speedo');
  bt.classList.toggle('hidden', !speedo.present);
  bt.classList.toggle('live', speedo.state === 'connected');
  bt.title = 'Speedo VPN' + (speedo.state === 'connected' && speedo.location ? ' · ' + speedo.location.name : '');
  if (!speedo.present && st.stackOpen && st.stackKind === 'speedo') setStack(false);
  else if (st.stackOpen && st.stackKind === 'speedo') { const y = stackList.scrollTop; renderStack(); stackList.scrollTop = y; }
  if (was.present && speedo.present && was.state !== speedo.state && (speedo.state === 'connected' || was.state === 'connected'))
    showHud('shield', 'Speedo', speedo.state === 'connected' ? 'Connected' + (speedo.location ? ' · ' + speedo.location.name : '') : 'Disconnected', 2400, speedo.state === 'connected' ? 'green pop' : 'faded');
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
    window.qazi.speedo(on || busy ? 'disconnect' : 'connect').then((r) => { if (r && r.ok === false) showHud('shield', 'Speedo', r.error || 'Could not do that', 2600, 'red'); });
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
    row.addEventListener('click', () => { row.classList.add('cur'); window.qazi.speedo('connect', { id: loc.id }).then((r) => { if (r && r.ok === false) showHud('shield', 'Speedo', r.error || 'Could not connect', 2600, 'red'); }); });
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
      bt.title = val === 'black' ? 'Plain black' : THEMES[val] ? THEMES[val].name : val;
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
    if (key === 'tour') setStack(true, 'tour');
    else if (key === 'beamDir') window.qazi.beamPickDir();
    else if (key === 'audioOut') {
      sfx.tick();
      window.qazi.audioCycleOutput().then((res) => { if (res && res.devices) { st.outputs = res.devices; paintVolDev(); renderStack(); } });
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
    t.addEventListener('click', () => { setTab = id; renderStack(); });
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
    const sub = type === 'swatch' ? ((s[key] || 'black') === 'black' ? 'Black' : THEMES[s[key]] ? THEMES[s[key]].name : '') : visualsDim ? 'Only on the black theme (overridden by active theme)' : hint;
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
      if (r.startsWith('ready')) { st.update = r.slice(6); gearBadge.classList.add('on'); renderStack(); return; }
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
      row.addEventListener('click', () => { st.holdUntil = Date.now() + 6000; const bt = $('[data-act="' + act + '"]'); if (act === 'ocr') setStack(false); if (bt) bt.click(); });
    }
    stackList.appendChild(row);
  });
}
// opened from the tray icon, or by starting the app a second time
window.qazi.onOpen((what) => {
  st.holdUntil = Date.now() + 9000; st.revealUntil = Date.now() + 9000;
  setStack(true, what === 'settings' ? 'settings' : st.stackKind);
});
window.qazi.onHotkey((what) => {
  if (what === 'note' && !st.typing) { st.holdUntil = Date.now() + 1500; quickNote(); }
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
  if (st.pillDrag || mergePullActive || st.tucked) return;
  island.classList.remove('hop'); void island.offsetWidth; island.classList.add('hop');
  clearTimeout(hopT);
  hopT = setTimeout(() => island.classList.remove('hop'), 520);
}
const blink = () => emote('blink', 120);
(function faceLoop() {
  if (cur === 'idle' && !st.tucked && !st.game && !prefersReducedMotion && st.face === 'eyes' && !face.className && !st.pillDrag && !mergePullActive) {
    const r = Math.random(), night = new Date().getHours() < 6;
    const cpuHot = !st.game && ((st.telem.gpuTemp || 0) >= 82 || (st.telem.cpu || 0) >= 88);
    if (!st.net.online) { emote('confused', 2200); }
    else if (cpuHot) { emote('hot', 2100); }
    else if (st.agent && st.agent.state === 'working' && r < 0.72) { emote('agent', 1900); }
    else if (night && r < 0.42) emote('sleepy', 2900);
    else if (r < 0.34) blink();
    else if (r < 0.48) { blink(); setTimeout(() => { blink(); pillHop(); }, 230); }
    else if (st.skin === 'batman') {
      if (r < 0.72) { emote('radar', 1350); face.style.setProperty('--lx', '-2.2px'); setTimeout(() => { if (face.className === 'radar') face.style.setProperty('--lx', '2.2px'); }, 450); pillGleam(false); }
      else if (r < 0.88) emote('squint', 1200);
      else { emote('look-l', 450); setTimeout(() => emote('look-r', 450), 490); }
    }
    else if (r < 0.62) { emote('curious', 1500); }
    else if (r < 0.74) { emote('radar', 1350); face.style.setProperty('--lx', '-2.8px'); setTimeout(() => { if (face.className === 'radar') face.style.setProperty('--lx', '2.8px'); }, 450); pillGleam(false); }
    else if (r < 0.85) { emote('happy', 1100); pillHop(); }
    else if (r < 0.92) { emote('side-eye', 1200); setTimeout(() => emote('wink', 280), 900); }
    else if (r < 0.97) { emote('look-l', 500); setTimeout(() => emote('look-r', 500), 540); }
    else { emote('shock', 450); setTimeout(blink, 480); }
  }
  setTimeout(faceLoop, 1500 + Math.random() * 2800);
})();
// Periodic subtle glass gleam across the smoked surface while idle
(function idleVibeLoop() {
  if (!st.tucked && !st.game && !prefersReducedMotion && !st.pillDrag && !mergePullActive && Math.random() < 0.72) pillGleam(false);
  setTimeout(idleVibeLoop, 11000 + Math.random() * 9000);
})();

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
  document.body.classList.toggle('bat-idle', st.skin === 'batman' && cur === 'idle' && !st.tucked);
  document.body.classList.toggle('face-clock', s.face === 'clock');
  for (const sz of ['compact', 'standard', 'wide']) document.body.classList.toggle('size-' + sz, (s.pillSize || 'standard') === sz);
  for (const cl of ['oled', 'frosted', 'clear']) document.body.classList.toggle('clarity-' + cl, (s.glassClarity || 'frosted') === cl);
  for (const fx of ['minimal', 'balanced', 'cinema']) document.body.classList.toggle('fx-' + fx, (s.fxLevel || 'cinema') === fx);
  applyPal();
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
    resetLyrics(st.media.key, st.media.title, st.media.artist);
    window.qazi.lyricsGet(st.media.key, st.media.title || '', st.media.artist || '', Number(st.media.dur) || 0, false);
  }
  if (!st.chameleonGlass) { document.body.classList.remove('bright-under'); document.documentElement.style.setProperty('--ch-r', '18'); document.documentElement.style.setProperty('--ch-g', '24'); document.documentElement.style.setProperty('--ch-b', '42'); }
  if (typeof updateLyricUi === 'function') updateLyricUi();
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
  tick(); render();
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
  const t = faDigits(raw.trim());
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
    return { icon: 'wand', title: 'اصلاح نگارش فارسی', text: 'کلیک برای کپی با نیم‌فاصله و ی/ک صحیح', tone: 'blue pop', act: async () => { const res = await window.qazi.persianFix('zwnj', raw); window.qazi.copy(res.text || raw); flash('اصلاح و کپی شد'); } };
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
  showHud('scan', 'Reading…', '', 9000, 'faded');
  let text = '', conf = 0;
  try { [text, conf] = await readPersian(m.png); } catch (e) { window.__ocrErr = String(e && e.message || e); ocrWorker = null; }
  window.qazi.ocrDone(text, conf);
});
window.qazi.onOcr((r) => {
  st.muteClipUntil = Date.now() + 1500;
  if (r.ok) showHud('scan', 'Text copied', String(r.text).replace(/\s+/g, ' '), 2800, 'green pop');
  else showHud('scan', 'Text grab', r.why || 'Nothing found', 2400, 'faded');
});
window.qazi.onClip((c) => {
  if (Date.now() < st.muteClipUntil) return;
  let s = c.kind === 'text' && st.smartCopy && c.text ? smart(c.text) : null;
  if (!s && c.kind === 'text' && st.smartCopy && c.text && window.__v11 && window.__v11.smartExtra) s = window.__v11.smartExtra(c.text);
  if (s) {
    showHud(s.icon, s.title, s.text, 4200, s.tone);
    if (s.color) $('#h-icon').style.color = s.color;
    st.hudAct = s.act; views.hud.classList.add('act');
    return;
  }
  if (c.kind === 'text') showHud('copy', 'Copied', c.preview, 1500);
  else if (c.kind === 'image') showHud('image', 'Copied', 'image', 1400);
  else if (c.kind === 'files') showHud('file', 'Copied', 'files', 1400);
  else showHud('copy', 'Copied', '', 1200);
});
// a browser download finished: flash flow-line & one-line notif, click to open it
window.qazi.onDownload((d) => {
  island.classList.add('flow'); clearTimeout(flowT); flowT = setTimeout(() => island.classList.remove('flow'), 2000);
  showNotif({ app: 'Download finished', title: d.name, body: d.size + (d.risky ? ' · click to show in folder' : ' · click to open'), icon: d.icon, action: 'download', path: d.path });
});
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
  monBtn.addEventListener('click', (e) => { e.stopPropagation(); sfx.tick(); window.qazi.switchMonitor(); });
  monBtn.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); sfx.tick(); window.qazi.toggleDual(); });
}
window.qazi.onMonitorState(applyMonitorState);
window.qazi.onDragFx((d) => {
  if (!d) return;
  if (d.active) {
    st.pillDrag = true;
    const vx = d.vx || 0, vy = d.vy || 0, spd = Math.hypot(vx, vy);
    const mag = Math.max(d.magnet || 0, d.merge || 0);
    liveDragMag = mag; liveDragHot = !!d.mergeHot; liveAbsorbing = !!d.absorbing; liveAbsorbP = d.absorbProgress || 0;
    liveDirX = spd > 1 ? clamp(vx / 24, -1, 1) : 0;
    liveDirY = spd > 1 ? clamp(vy / 24, -1, 1) : -0.5;
    if (d.mergeHot && !prevMergeHot) sfx.charge();
    prevMergeHot = !!d.mergeHot;
    if (d.absorbing) {
      const p = clamp(liveAbsorbP, 0, 1);
      island.classList.add('absorbing'); island.classList.remove('grabbing', 'snapping');
      const sc = clamp(1 - p * 0.72, 0.22, 1);
      island.style.transform = `translateX(-50%) scale(${sc.toFixed(3)})`;
      island.style.opacity = clamp(1 - p * 0.86, 0.06, 1).toFixed(3);
      glow.classList.add('drag-glow');
      glow.style.opacity = clamp(0.4 + p * 0.42, 0, 0.82).toFixed(3);
      glow.style.transform = `scale(${(1.14 + p * 0.34).toFixed(3)})`;
      pushMotionEcho(vx, vy, true);
      pushSlipstream(vx, vy, true);
      return;
    }
    island.classList.toggle('grabbing', !d.flying); island.classList.toggle('snapping', !!d.flying); island.classList.remove('absorbing');
    island.style.opacity = '';
    const sx = 1 + Math.min(0.16, Math.abs(vx) * 0.0048);
    const sy = 1 / Math.sqrt(sx) + clamp((d.pullY || 0) * 0.0005, 0, 0.08);
    const rot = clamp(vx * 0.14, -4.4, 4.4);
    island.style.transform = `translateX(-50%) scale(${sx.toFixed(3)}, ${sy.toFixed(3)}) rotate(${rot.toFixed(2)}deg)`;
    dragGlowActive = true;
    glow.classList.add('drag-glow');
    glow.style.opacity = clamp(0.2 + mag * 0.42 + Math.min(0.22, spd * 0.006), 0, 0.68).toFixed(3);
    glow.style.transform = `scale(${(1.04 + mag * 0.22).toFixed(3)}, ${(1.08 + mag * 0.38).toFixed(3)})`;
    if (cur === 'idle' && st.face === 'eyes') {
      face.style.setProperty('--lx', clamp(vx * 0.14, -3.6, 3.6).toFixed(2) + 'px');
      face.style.setProperty('--ly', clamp(vy * 0.12, -2.4, 2.4).toFixed(2) + 'px');
      face.classList.toggle('wind', spd > 13);
      face.classList.toggle('merge-watch', !!d.mergeHot && spd <= 13);
    }
    pushMotionEcho(vx, vy, !!d.mergeHot);
    pushSlipstream(vx, vy, !!d.mergeHot);
    if (spd > 18) pushSlipstream(vx, vy, !!d.mergeHot);
  } else {
    st.pillDrag = false; liveDragMag = 0; liveDragHot = false; liveAbsorbing = false; prevMergeHot = false; liveDirX = 0; liveDirY = 0; liveApproachX = 0;
    suppressClickUntil = Date.now() + 360;
    island.style.opacity = '';
    island.classList.remove('grabbing', 'absorbing'); island.classList.add('snapping');
    island.style.transform = '';
    face.classList.remove('wind', 'merge-watch');
    setTimeout(() => island.classList.remove('snapping'), 420);
  }
});
window.qazi.onPillLanded((p) => {
  st.pillDrag = false; liveDragMag = 0; liveDragHot = false; liveAbsorbing = false; prevMergeHot = false; liveDirX = 0; liveDirY = 0; liveApproachX = 0;
  suppressClickUntil = Date.now() + 360;
  island.style.opacity = '';
  island.classList.remove('grabbing', 'absorbing', 'snapping');
  island.style.transform = '';
  face.classList.remove('wind', 'merge-watch');
  bump(); pillGleam(false);
  const imp = clamp(Number(p && p.impact) || 0.6, 0.3, 1.15);
  sfx.snap(imp, !!(p && p.switched));
  if ((p && p.switched) || imp > 0.25) {
    spawnEdgeSweep(imp, false);
    spawnImpactBloom(imp, false);
    if (p && p.switched) spawnPortalSlit(1, false);
  }
  if ((p && p.switched) || imp > 0.52) emote('happy', 750);
  clearTimeout(dragGlowT);
  dragGlowActive = true;
  glow.classList.add('drag-glow');
  glow.style.opacity = clamp((p && p.switched ? 0.56 : 0.36) + imp * 0.22, 0.32, 0.78).toFixed(3);
  glow.style.transform = `scale(${(1.16 + imp * 0.16).toFixed(3)}, ${(1.28 + imp * 0.18).toFixed(3)})`;
  dragGlowT = setTimeout(() => { dragGlowActive = false; glow.classList.remove('drag-glow'); }, 460);
});
window.qazi.onMergePull((p) => {
  if (p && p.active) {
    mergePullActive = true;
    liveDragCharge = clamp(p.charge || 0, 0, 1);
    liveDragMag = liveDragCharge;
    liveDirX = clamp(p.dir || 0, -1, 1);
    liveApproachX = liveDirX;
    liveDirY = 0;
    st.revealUntil = Math.max(st.revealUntil, Date.now() + 2600);
    updateTuck(); render();
    if (p.hot && !prevMergeHot) sfx.charge();
    prevMergeHot = !!p.hot;
    const ch = liveDragCharge, dir = liveDirX;
    island.classList.add('merge-pull');
    const lx = (dir * (4 + ch * 12)).toFixed(1), sc = (1 + ch * 0.065).toFixed(3);
    island.style.transform = `translateX(calc(-50% + ${lx}px)) scale(${sc})`;
    dragGlowActive = true;
    glow.classList.add('drag-glow');
    glow.style.opacity = clamp(0.28 + ch * 0.46, 0, 0.72).toFixed(3);
    glow.style.transform = `translateX(${(dir * 7).toFixed(1)}px) scale(${(1.14 + ch * 0.2).toFixed(3)}, ${(1.28 + ch * 0.26).toFixed(3)})`;
    if (ch > 0.25 && Math.random() < 0.4) pushSlipstream(-dir * (10 + ch * 18), (Math.random() - 0.5) * 4, true);
    if (cur === 'idle' && st.face === 'eyes') {
      face.classList.add('merge-watch');
      face.style.setProperty('--lx', (dir * 3.4).toFixed(2) + 'px');
      face.style.setProperty('--ly', '-0.6px');
    }
  } else {
    mergePullActive = false; liveDragCharge = 0; liveDragMag = 0; prevMergeHot = false; liveDirX = 0; liveDirY = 0; liveApproachX = 0;
    island.classList.remove('merge-pull');
    island.style.transform = '';
    face.classList.remove('merge-watch');
    if (!st.pillDrag) {
      dragGlowActive = false;
      glow.classList.remove('drag-glow');
      glow.style.opacity = 0;
    }
  }
});
window.qazi.onMergeComplete((p) => {
  mergePullActive = false; st.pillDrag = false; liveDragMag = 0; liveDragHot = false; liveAbsorbing = false; liveDragCharge = 0; prevMergeHot = false; liveDirX = 0; liveDirY = 0; liveApproachX = 0;
  st.revealUntil = Math.max(st.revealUntil, Date.now() + 2800);
  updateTuck(); render();
  island.classList.remove('merge-pull', 'grabbing', 'absorbing');
  island.style.opacity = '';
  island.style.transform = '';
  face.classList.remove('merge-watch', 'wind');
  island.classList.remove('merge-burst'); void island.offsetWidth; island.classList.add('merge-burst');
  setTimeout(() => island.classList.remove('merge-burst'), 560);
  bump(); pillGleam(true);
  const imp = clamp(Number(p && p.impact) || 0.95, 0.6, 1.25);
  sfx.merge();
  spawnEdgeSweep(imp, true);
  spawnImpactBloom(imp, true);
  spawnPortalSlit(-1, true); spawnPortalSlit(1, true);
  emote('happy', 1000);
  clearTimeout(dragGlowT);
  dragGlowActive = true;
  glow.classList.add('drag-glow');
  glow.style.opacity = '0.78';
  glow.style.transform = 'scale(1.42, 1.56)';
  dragGlowT = setTimeout(() => { dragGlowActive = false; glow.classList.remove('drag-glow'); }, 580);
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
      suppressClickUntil = Date.now() + 60000;
      st.pillDrag = true;
      sfx.grab();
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
  if ((st.pillDrag || Date.now() < suppressClickUntil) && island.contains(e.target)) {
    e.stopImmediatePropagation(); e.preventDefault();
  }
}, true);

window.qazi.onSettings(applySettings);
window.qazi.getSettings().then(applySettings);
window.qazi.getMonitorState().then(applyMonitorState);
paintVol(); tick(); updateBadge(); paintStatus(); render();
window.__qazi = {
  st, timer, views, island, side, stackEl, stackHead, stackList, face,
  THEMES, PAINT, SETTINGS, SETTINGS_TABS, cachedThemeCols,
  showNotif, onNotif, onMedia, render, renderStack, setStack, showHud, setShelf, quickNote, parseReminder,
  guessSite, emote, ask, tick, smart, calc, jalaliToGregorian, levels, svg, setIcon, sfx, bump, pillGleam, flash,
  wakeVisuals, applyPal, applySettings, fmtT, mediaPos, syncLyricLine, frameBody, drawGlassGL,
  getBass: () => bass, getEnergy: () => energy, getLevels: () => levels, getPillBox: () => pillBox,
  getCur: () => cur, getGoo: () => goo, getGooCtx: () => gooG, getFxTopCtx: () => fxTopG,
  getIdleSettled: () => idleSettled, getSideN: () => sideN, getGlMode: () => glMode,
  fake: (v) => { st.fakeLevels = v; },
};   // debug & v11 module hooks
})();
