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
  reply: `<path ${S} d="M10 6.500L4.500 11.500 10 16.500M4.500 11.500H14a5.500 5.500 0 0 1 5.500 5.500v1.500"/>`,
  micoff: `<path ${S} d="M9.200 9V6.300a2.800 2.800 0 0 1 5.600 0V11M9.200 11.500a2.800 2.800 0 0 0 4 2.300M6 11.500a6 6 0 0 0 9.500 4.900M18 11.500a6 6 0 0 1-.4 2.100M12 17.500v3M4.500 4.500l15 15"/>`,
  keyb: `<rect ${S} x="3" y="6.500" width="18" height="11.500" rx="2.500"/><path ${S} d="M7 10h.01M10.300 10h.01M13.700 10h.01M17 10h.01M8 14.500h8"/>`,
  wand: `<path ${S} d="M5 19L14.500 9.500M13 8l3 3M17.500 3.500v3M16 5h3M19.500 12.500v2M18.500 13.500h2M9 4.500v2M8 5.500h2"/>`,
  spark: `<path ${S} d="M12 4l1.700 5.300L19 11l-5.300 1.700L12 18l-1.700-5.300L5 11l5.300-1.700z"/>`,
  rec: `<circle ${S} cx="12" cy="12" r="8"/><circle fill="currentColor" cx="12" cy="12" r="3.800"/>`,
  folder: `<path ${S} d="M3.500 8a2.200 2.200 0 0 1 2.200-2.200h3.600l2.200 2.400h6.800a2.200 2.200 0 0 1 2.200 2.200v6a2.200 2.200 0 0 1-2.200 2.200H5.700a2.200 2.200 0 0 1-2.200-2.200z"/>`,
  belloff: `<path ${S} d="M9.500 19.500a2.600 2.600 0 0 0 5 0M8 9.200c-.3 3.800-.6 5.500-2 7.300h11M10 6.200a4.400 4.400 0 0 1 6.400 3.800v1.500c0 .8.1 1.500.2 2.100M4.500 4.500l15 15"/>`,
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
  pulse: `<path ${S} d="M3 12.5h4l2.500-7 4 13 2.500-6H21"/>`,
  phone: `<rect ${S} x="7" y="3" width="10" height="18" rx="2.5"/><path ${S} d="M11 17.5h2"/>`,
  edit: `<path ${S} d="M4.5 19.5h4l10-10-4-4-10 10zM13 7l4 4"/>`,
  gear: `<circle ${S} cx="12" cy="12" r="2.8"/><path ${S} d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4L18 18M18 6l-1.6 1.6M7.6 16.4L6 18"/>`,
  cmd: `<path ${S} d="M5 7.5l4.5 4.5L5 16.5M12 16.5h7"/>`,
  pinshot: `<rect ${S} x="3.5" y="5.5" width="13.5" height="11" rx="2"/><path ${S} d="M15 3.5l5.5 5.5M17.5 6l-4 4M15.5 12.5l3 3"/>`,
  qr: `<rect ${S} x="4" y="4" width="6" height="6" rx="1"/><rect ${S} x="14" y="4" width="6" height="6" rx="1"/><rect ${S} x="4" y="14" width="6" height="6" rx="1"/><path ${S} d="M14 14h2.5v2.5H14zM18.5 14H20v2M14 19.5h2M18.5 18.5H20V20"/>`,
  power: `<path ${S} d="M12 3.5v7.5M6.8 6.5a7.5 7.5 0 1 0 10.4 0"/>`,
  branch: `<path ${S} d="M4 7.5a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/>`,
  lock: `<rect ${S} x="5" y="11" width="14" height="9" rx="2.5"/><path ${S} d="M8 11V8a4 4 0 0 1 8 0v3"/>`,
  moon: `<path ${S} d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10z"/>`,
  trash: `<path ${S} d="M4.5 7h15M9.5 7V5a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 14.5 5v2M7 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h5a1.5 1.5 0 0 0 1.5-1.5L17 7"/>`,
  eyeoff: `<path ${S} d="M3 3l18 18M10.6 10.6a2.6 2.6 0 0 0 3.5 3.5M9.9 5.3A9.7 9.7 0 0 1 12 5c6 0 9.5 7 9.5 7a16 16 0 0 1-3.1 4M6.6 6.6A15.8 15.8 0 0 0 2.5 12s3.5 7 9.5 7a9.7 9.7 0 0 0 4.3-1"/>`,
  chevL: `<path ${S} d="M15 6l-6 6 6 6"/>`,
  chevR: `<path ${S} d="M9 6l6 6-6 6"/>`,
  out: `<path ${S} d="M12 19V5M6.5 10.5L12 5l5.5 5.5"/>`,
};
const C = window.peekyCore;
const svg = (name) => `<svg viewBox="0 0 24 24">${ICONS[name] || ''}</svg>`;
const setIcon = (el, name) => { if (el.dataset.cur !== name) { el.innerHTML = svg(name); el.dataset.cur = name; } };
$$('[data-icon]').forEach((el) => setIcon(el, el.dataset.icon));
const shelfBadge = document.createElement('i'); shelfBadge.className = 'badge quiet'; $('#t-shelf').appendChild(shelfBadge);

// ------------------------------------------------------------ state
const st = {
  hover: false, enteredAt: 0, leftAt: 0, picking: false,
  manual: null,                 // 'tools' | 'timer' chosen by the user while hovering
  notif: null, queue: [], notifEndsAt: 0,
  history: [], unseen: 0, stackOpen: false, openGroups: new Set(),       // mirrors the Windows notification center
  stackKind: 'notifs',                             // 'notifs' | 'files' | 'clips' | 'notes' | 'vault' | 'settings' | 'beam' | 'mon' | 'speedo' | 'tour' | 'power' | 'cmd' | 'branch:<id>'
  clips: [],                                       // clipboard history (previews; the full texts stay in the main process)
  dragOut: false,                                  // a shelf file is being dragged out right now
  hudUntil: 0,                                     // short status line (copied / charger / Bluetooth / files held)
  shelf: [], dragAt: 0,                            // files parked on the pill; dragAt = a file is being dragged over it
  scrubbing: false,
  volUntil: 0, volSeen: false, vol: 50, mute: false, volLocalAt: 0,
  media: { active: false, playing: false, title: '', artist: '', pos: 0, dur: 0, at: 0, key: '', video: false },
  pausedAt: 0, force: null,
  // menu mode: while music plays the pill behaves like the normal clock/menu instead of the player,
  // and stays that way until the user switches back to the track
  menuMode: false,
  // settings
  autoHide: true, hideVideo: true, calendar: 'gregorian', deviceAlerts: true, shelfOn: true, visuals: true,
  otpDetect: true, iconSize: 'large', toolbar: C.normalizeToolbar(null),
  // auto-hide: tuck above the screen edge while an app window sits underneath (always for fullscreen apps)
  covered: false, full: false, tucked: false, peekSince: 0, revealUntil: 0,
  heldHidden: false,                               // the files on the pill were put away with the three dots
  typing: false, holdUntil: 0,                     // a text field is open on the pill / something opened from outside stays put
  parked: false,                                   // a password step waits on the pill while the user works in another window
  keys: false,                                     // a search/picker input under the pill holds the keyboard
  face: 'eyes', settings: {}, notes: [], vault: { items: [] }, ctx: {}, lastUser: '',
  vaultQ: '', vaultSel: 0, vaultEdit: null,        // password search, highlighted row, and active 3-field editor
  gen: { pass: '', len: 18, symbols: true },
  skin: 'black', musicTheme: 'sky',                // what the pill wears at rest / while music plays
  eyes: 'classic',                                 // the shape of the two eyes on the resting pill
  net: { online: true, vpn: '', proxy: false }, sensors: { mic: [], cam: [] },
  smartCopy: true, hudAct: null, muteClipUntil: 0, react: true,
  power: { active: false, action: 'shutdown', leftMs: 0, endMs: 0, totalMs: 0, mins: 30, chosen: 'shutdown' },
  pinsCount: 0,
  cmdMode: false, cmdQ: '', cmdSel: 0, cmdList: [],
  remOpen: false, remEdit: null, remCal: 'shamsi',
  tbDragging: false,
  ctxOpen: false, ctxView: null,
  // staying out of the way
  shy: null, movedAt: 0, lx: 0, ly: 0, hoverAt: 0, peekAt: [0, 0], peeked: 0,   // the pill turned up under the pointer / the pointer is only passing
  stickUntil: 0, hudQuiet: false, missed: [], later: [], quietUntil: 0,
  look: 'line', sound: 'off', soundLevel: 'mid', appRules: {}, overDrip: false,      // how a notification looks and sounds, and what is different for single apps
  mic: { has: false, mute: false },
  rec: { mode: '', ms: 0, at: 0, sound: true, mic: false, n: 0, soundDev: null, micDev: null, note: '', heard: false, since: 0, earUntil: 0 }, canRecord: false, recHide: false,      // mode: '' | setup | count | on | paused | saving
  smallPlayer: false, announceUntil: 0, cmdArm: '', cmdArmAt: 0,
};
// the window takes the mouse only while the cursor is on the island (or a text field is open)
let mouseSent = null;
function syncMouse(force) {
  const want = st.hover || (st.typing && !st.parked) || st.dragOut || st.tbDragging;
  if (force || want !== mouseSent) { mouseSent = want; window.qazi.setInteractive(want); }
}
let mouseBeat = 0;
setInterval(() => { if (mouseSent || ++mouseBeat % 4 === 0) syncMouse(true); }, 500);      // repeated, so one lost message can never leave the pill unclickable
const timer = { left: 25 * 60000, endAt: 0, running: false, done: false };
const views = Object.fromEntries($$('.view').map((v) => [v.dataset.view, v]));
let cur = 'idle';

// music counts only when it is not a video and nothing is running fullscreen (a film, a game)
const musicOn = () => st.media.active && !(st.hideVideo && (st.media.video || st.full));

function pickView() {
  const now = Date.now();
  if (st.force) return st.force;
  if (st.typing) return 'input';
  if (st.tbDragging) return 'tools';
  if (st.ctxOpen && st.ctxView) return st.ctxView;
  if (dragging()) return 'drop';
  if (st.notif && !dripOn()) return 'notif';        // a drop hangs under the pill: whatever is on the pill stays there
  if (now < st.volUntil) return 'vol';
  if (now < st.hudUntil && !(st.hudQuiet && (st.hover || st.manual || st.stackOpen || st.ctxOpen))) return 'hud';     // progress steps aside for the menu
  if (st.stackOpen && st.stackKind === 'settings' && setTab === 'look' && lookTab !== 'more') return 'idle';      // the pill itself shows the theme and eyes being picked
  if (st.manual) return st.manual;
  if (st.rec.mode) return 'rec';
  if (st.shelfOn && st.shelf.length && !st.heldHidden) return 'held';      // held files stay on the pill until they are taken out
  const m = st.media;
  if (musicOn() && !st.menuMode && (m.playing || now - st.pausedAt < 12000)) return st.smallPlayer && !st.hover && now - st.leftAt > 500 && now > st.announceUntil ? 'mini' : 'media';
  if (st.hover && !st.overDrip && now - st.enteredAt > 130) return 'tools';
  if ((st.hover || now - st.leftAt < 380) && cur === 'tools') return 'tools';
  return 'idle';
}
const dragging = () => st.shelfOn && Date.now() - st.dragAt < 350;
let stopAuraNow = null;
function updateTuck() {
  const now = Date.now();
  const recAway = st.recHide && st.rec.mode === 'on';      // asked to be out of sight while the screen is recorded
  const want = !st.force && (st.full || (st.autoHide && st.covered) || recAway);
  // dwelling on the very top edge of the screen peeks the island back out
  if (want && st.tucked && st.peekSince && now - st.peekSince > 350) { st.revealUntil = now + 1400; st.peekSince = 0; st.peeked = now; }
  // a shutdown hours away must not hold the pill over your windows: it shows in the last five minutes
  const pwrShow = st.power.active && (st.power.endMs ? st.power.endMs - now : st.power.leftMs) <= (st.full ? 60000 : 300000);
  const reveal = st.notif || now < st.volUntil || (now < st.hudUntil && !st.hudQuiet) || dragging() || st.dragOut || st.tbDragging || st.ctxOpen || st.scrubbing || st.hover || st.typing || (!recAway && (timer.running || st.rec.mode || (st.shelfOn && st.shelf.length && !st.full))) || pwrShow || st.stackOpen || st.manual === 'gen' || now < st.stickUntil || now < st.revealUntil || now < st.holdUntil || (!st.tucked && now - st.leftAt < 900);   // a running timer stays on screen, fullscreen or not
  const tucked = !!(want && !reveal);
  island.classList.toggle('full', st.full || recAway);
  if (tucked !== st.tucked) {
    st.tucked = tucked;
    island.classList.toggle('tucked', tucked);
    document.body.classList.toggle('tucked', tucked);
    glow.classList.toggle('off', tucked);
    if (tucked) {
      if (stopAuraNow) stopAuraNow();
      if (st.hover) { st.hover = false; island.classList.remove('hover'); syncMouse(); }
    }
  }
}
// ------------------------------------------------------------ staying out of the way
// The pill must not take the mouse just because it turned up under the pointer (a notification dropping onto the
// tab you were about to click): it takes it once the pointer moves about on it, or leaves and comes back.
let foot = null;            // the pill's outline after the last layout
const footOf = () => ({ w: Number(island.dataset.w) || 84, h: island.offsetHeight || 36, card: dripOn() ? dripRect() : null });
const onFoot = (f, x, y) => !!f && ((Math.abs(x - window.innerWidth / 2) <= f.w / 2 + 6 && y >= -2 && y <= f.h + 16) || (!!f.card && inBox(f.card, x, y)));
const inBox = (b, x, y) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3];
function arrive() {
  const f = footOf(), busy = st.hover || st.stackOpen || st.typing || st.ctxOpen || st.tbDragging || st.dragOut || dragging();
  const peek = Date.now() - st.peeked < 700;            // brought out by resting at the top edge: one move is enough
  if (!busy && onFoot(f, st.cx, st.cy) && !onFoot(foot, st.cx, st.cy)) st.shy = { since: Date.now(), wait: peek ? 100 : 600 };
  foot = f;
}
// is the pointer just outside an open panel? Slipping past an edge is not leaving it.
function nearPanel() {
  if (st.cx === undefined) return false;
  const s = stackEl.getBoundingClientRect();
  return st.cx >= s.left - 28 && st.cx <= s.right + 28 && st.cy >= 0 && st.cy <= s.bottom + 40;
}
function render() {
  // nothing closes while a file is on its way out, while typing, or right after it was opened from the tray / a shortcut
  const now = Date.now(), away = !st.hover && !st.dragOut && !st.tbDragging && !st.ctxOpen && !st.typing && !st.keys && now > st.holdUntil;
  if (st.ctxOpen && !st.hover && !st.tbDragging && now - st.leftAt > 1100) closeCtx();
  if (st.stackOpen && !st.hover && now - st.movedAt < 1000 && nearPanel()) st.leftAt = now;
  if (st.hover && st.stickUntil - now < 4500) st.stickUntil = 0;      // the pointer got there (the pill takes half a second to shrink)
  const sticky = st.stackKind === 'vault' || st.stackKind === 'beam' || st.stackKind === 'cmd' || st.stackKind === 'news' || (st.stackKind === 'notes' && st.remOpen);
  if (st.stackOpen && !sticky && away && now - st.leftAt > 900) setStack(false);
  if (away && !st.stackOpen && now - st.leftAt > 380 && now > st.stickUntil && st.manual !== 'gen') st.manual = null;
  const viz = st.media.playing && musicOn() && st.visuals;
  if (viz !== st.vizOn) { st.vizOn = viz; window.qazi.setViz(viz); }
  updateTuck();
  island.classList.toggle('dropping', dragging());
  if (st.tucked) {
    if (island.dataset.w !== 'tuck') { island.dataset.w = 'tuck'; island.style.width = '56px'; }
    foot = null; st.shy = null;
    return;
  }
  const glance = !!st.notif && st.notif.look === 'peek' && !st.hover;      // only who it is from; the pointer opens it
  if (views.notif.classList.contains('peek') !== glance) { views.notif.classList.toggle('peek', glance); if (!glance && st.notif && !st.notif.otp) setTimeout(() => startMarquee($('#n-body'), true), 60); }
  views.rec.classList.toggle('wide', st.rec.mode === 'setup' || (st.hover && !st.overDrip));
  const v = pickView();
  if (v !== cur) {
    views[cur].classList.remove('on');
    views[v].classList.add('on');
    cur = v;
  }
  const w = clamp(Math.ceil(views[cur].offsetWidth), 70, 720);
  if (island.dataset.w !== String(w)) {
    island.dataset.w = w;
    island.style.width = w + 'px';
    glow.style.width = w + 50 + 'px'; glow.style.marginLeft = -(w + 50) / 2 + 'px';
    if (sideN) placeSide();
  }
  if (st.cx !== undefined) { arrive(); hoverNow(); }      // the pill may have grown or shrunk under a resting cursor
  else foot = footOf();
}
// At rest nothing on the pill changes by itself, so the full pass (which measures the layout) runs twice a second;
// it goes back to 14 times a second the moment anything is live. Events call render() themselves.
let renderedAt = 0;
setInterval(() => {
  const now = Date.now();
  const live = st.hover || st.stackOpen || st.typing || st.notif || st.manual || st.dragOut || st.tbDragging || st.ctxOpen || st.scrubbing || st.peekSince || st.force || st.power.active
    || now < st.hudUntil + 400 || now < st.volUntil + 400 || now < st.revealUntil + 400 || now < st.holdUntil + 400 || now < st.stickUntil + 400
    || now - st.leftAt < 1500 || now - st.dragAt < 700 || now - st.enteredAt < 400;
  if (live || now - renderedAt >= 480) { renderedAt = now; render(); }
}, 70);

// ------------------------------------------------------------ cursor: hover + click-through
let nativeCursorSeen = false;
window.qazi.onCursor(({ x, y }) => { nativeCursorSeen = true; st.cx = x; st.cy = y; st.movedAt = Date.now(); evalHover(x, y); });
document.addEventListener('pointermove', (e) => { if (!nativeCursorSeen) { st.cx = e.clientX; st.cy = e.clientY; st.movedAt = Date.now(); evalHover(e.clientX, e.clientY); } }, { passive: true });
document.addEventListener('mouseleave', () => { if (!nativeCursorSeen) { st.cx = -999; st.cy = -999; evalHover(-999, -999); } });
function evalHover(x, y) {
  if (x === undefined) return;
  const jumped = Math.hypot(x - st.lx, y - st.ly); st.lx = x; st.ly = y;
  if (st.tucked) {     // stay click-through; only a still rest on the top edge brings it back (not a dash to a browser tab)
    const inZone = Math.abs(x - window.innerWidth / 2) < 60 && y <= 2;
    if (!inZone) st.peekSince = 0;
    else if (!st.peekSince || Math.hypot(x - st.peekAt[0], y - st.peekAt[1]) > 4) { st.peekSince = Date.now(); st.peekAt = [x, y]; }
    return;
  }
  if (hoverNow()) render();
  // only passing through: the menu waits until the pointer slows down on the pill
  if (st.hover && cur !== 'tools' && jumped > 16 && Date.now() - st.hoverAt < 600) st.enteredAt = Date.now();
}
function hoverNow() {
  const x = st.cx, y = st.cy, r = island.getBoundingClientRect();
  let inside = x >= r.left - 6 && x <= r.right + 6 && y >= r.top - 10 && y <= r.bottom + 8;
  if (!inside && st.stackOpen) {      // the stack and the gap leading to it count as "on the island"
    const s = stackEl.getBoundingClientRect();
    inside = x >= s.left - 4 && x <= s.right + 4 && y >= r.bottom && y <= s.bottom + 10;
  }
  if (!inside && st.tbDragging) {
    const d = $('#pill-dock');
    if (d && d.classList.contains('on')) {
      const dr = d.getBoundingClientRect();
      inside = x >= dr.left - 8 && x <= dr.right + 8 && y >= r.bottom && y <= dr.bottom + 12;
    }
  }
  if (!inside && st.ctxOpen) {
    const m = $('#ctx-menu'), sb = $('#ctx-sub');
    if (m && m.classList.contains('on')) {
      const mr = m.getBoundingClientRect();
      inside = x >= mr.left - 8 && x <= mr.right + 8 && y >= Math.min(r.bottom, mr.top - 8) && y <= mr.bottom + 8;
    }
    if (!inside && sb && sb.classList.contains('on')) {
      const sr = sb.getBoundingClientRect();
      inside = x >= sr.left - 10 && x <= sr.right + 10 && y >= sr.top - 8 && y <= sr.bottom + 8;
    }
  }
  if (!inside && sideN) { const s = side.getBoundingClientRect(); inside = x >= s.left - 8 && x <= s.right + 4 && y >= s.top - 6 && y <= s.bottom + 6; }
  const onCard = !inside && dripOn() && inBox(dripRect(), x, y);
  if (onCard) inside = true;
  if (st.overDrip && inside && !onCard) st.enteredAt = Date.now();      // from the card up onto the pill: the menu opens as for a new visit
  st.overDrip = onCard;
  if (st.shy) {
    if (!onFoot(footOf(), x, y)) st.shy = null;                                 // moved off it: the next visit is on purpose
    else if (st.movedAt - st.shy.since > st.shy.wait) st.shy = null;            // still moving about on it: reaching for it
    else inside = false;
  }
  if (inside === st.hover || st.dragOut) return false;       // mid-drag the window must not switch to click-through
  st.hover = inside;
  island.classList.toggle('hover', inside && !st.overDrip && !st.stackOpen && !st.typing && !st.ctxOpen);
  syncMouse();
  if (inside) st.enteredAt = st.hoverAt = Date.now(); else st.leftAt = Date.now();
  return true;
}

// Every press that Windows delivers to the island is announced here too. If the page's own event for it never
// arrives (it has happened: the pill looked alive but ignored clicks), the click is carried out anyway.
let lastDown = 0, lostClicks = 0;
document.addEventListener('pointerdown', () => { lastDown = performance.now(); }, true);
window.qazi.onPress(({ x, y }) => {
  const at = performance.now();
  setTimeout(() => {
    if (Math.abs(lastDown - at) < 700 || st.dragOut || st.tbDragging) return;
    const el = document.elementFromPoint(x, y);
    window.qazi.lostClick(`#${++lostClicks} at ${Math.round(x)},${Math.round(y)} on ${el ? el.tagName + '#' + el.id : 'nothing'} view=${cur}`);
    const target = el && el.closest('button, .ctx-item, .row, [data-view="notif"], [data-view="vol"], [data-view="hud"], .hf, #side, #drip, #t-date, #i-power, input, select');
    if (target) { if (target.tagName === 'INPUT' || target.tagName === 'SELECT') target.focus(); else target.click(); }
  }, 260);
});
window.qazi.onRelease(() => { setTimeout(() => { if (st.scrubbing) endScrub(true); }, 120); });   // a scrub whose mouse-up went elsewhere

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
  const inner = box.firstElementChild;
  if (!inner || box.scrollWidth - box.clientWidth < 6) return 0;
  box.classList.add('mq-on');
  const over = inner.offsetWidth - box.clientWidth;
  if (over < 1) { stopMarquee(box); return 0; }
  const rtl = getComputedStyle(box).direction === 'rtl';      // Persian / Arabic text starts at the right
  const pass = over / (brisk ? 85 : 42) * 1000, pause = brisk ? 1300 : 1100, D = pass + pause * 2;
  const to = `translateX(${rtl ? over : -over}px)`;
  box._anim = inner.animate([
    { transform: 'translateX(0)', offset: 0 }, { transform: 'translateX(0)', offset: pause / D },
    { transform: to, offset: 1 - pause / D }, { transform: to, offset: 1 },
  ], { duration: D, iterations: Infinity, direction: 'alternate', easing: 'linear' });
  return pass + pause;
}

// ------------------------------------------------------------ status line (copied / charger / Bluetooth / files held)
// opt.quiet: progress (a download): never over the menu, never over another message.
// opt.ambient: news from the machine (a headset, the VPN, something copied elsewhere): beside a pill in use.
// opt.act / opt.color: what a click on the line does, and the colour of its dot.
function showHud(icon, title, text, ms, tone, opt) {
  if (st.hideVideo && st.full) return;            // never interrupt a fullscreen film or game for this
  const o = opt || {};
  if (o.news && quiet()) return;                  // alerts are muted for now
  if (o.ambient && inUse()) { if (!sideN || sideN.glyph) sideShow({ glyph: icon, title: text ? title + ' · ' + text : title, run: o.act }); return; }
  if (o.quiet && !st.hudQuiet && Date.now() < st.hudUntil) return;
  st.hudQuiet = !!o.quiet;
  views.hud.dir = isRtl(title) ? 'rtl' : 'ltr';
  const ic = $('#h-icon');
  ic.innerHTML = svg(icon); ic.dataset.cur = icon; ic.className = 'glyph' + (tone ? ' ' + tone : ''); ic.style.color = '';
  st.hudAct = null; views.hud.classList.remove('act');
  $('#h-title').textContent = title || '';
  const box = $('#h-text');
  stopMarquee(box);
  box.firstElementChild.textContent = text || '';
  box.classList.toggle('empty', !text);
  st.hudUntil = Date.now() + (ms || 1700);
  if (o.act) { st.hudAct = o.act; views.hud.classList.add('act'); }
  if (o.color) ic.style.color = o.color;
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
// Arabic-script (Persian) or Hebrew text first: the line reads from the right, so the pill is mirrored for it
const isRtl = (s) => /^[^A-Za-z\u00C0-\u024F]*[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC]/.test(String(s || ''));
// several from one chat in a row are one line with a count, not a queue that keeps the pill busy
const sameChat = (m, n) => !!m && !!n.aumid && m.aumid === n.aumid && m.title === n.title;
function mergeNotif(into, n) {
  Object.assign(into, { id: n.id, body: n.body, ts: n.ts, otp: n.otp || into.otp, long: into.long || n.long, urgent: into.urgent || n.urgent, more: (into.more || 0) + 1 });
}
// ---- muted alerts: for a chosen time nothing pops up, everything still lands in the list. What the person is
// waiting for comes through anyway (urgent): login codes, their own timers and reminders, a low battery.
const quiet = () => st.quietUntil > Date.now();
const leaveAlone = () => quiet() || (st.hideVideo && st.full);
const nextMorning = () => { const d = new Date(); d.setHours(8, 0, 0, 0); if (d.getTime() < Date.now() + 1800000) d.setDate(d.getDate() + 1); return d.getTime(); };
const MUTES = [['30 min', () => Date.now() + 1800000], ['1 hour', () => Date.now() + 3600000], ['3 hours', () => Date.now() + 10800000], ['Till 08:00', nextMorning]];
function untilText(ms) {
  const d = new Date(ms), hm = pad(d.getHours()) + ':' + pad(d.getMinutes());
  return 'until ' + hm + (d.toDateString() === new Date().toDateString() ? '' : ' tomorrow');
}
// what was held back, in one line, once nothing holds it back any more
function catchUp() {
  if (leaveAlone()) return false;
  const n = st.missed.filter((id) => st.history.some((h) => h.id === id)).length, own = st.later.splice(0);
  st.missed = [];
  if (n) showNotif({ app: 'While you were busy', title: n + (n === 1 ? ' notification' : ' notifications'), body: 'click to see them', action: 'inbox' });
  own.forEach(showNotif);
  return !!(n || own.length);
}
function muteAlerts(until) {
  st.quietUntil = until || 0;
  window.qazi.setSetting('quietUntil', st.quietUntil);
  if (until) {
    st.queue = st.queue.filter((q) => q.urgent);
    if (sideN && !sideN.urgent) sideHide();
    if (st.notif && !st.notif.urgent) endNotif();
    showHud('belloff', 'Alerts muted', untilText(until), 2200, 'pop');
  }
  paintQuiet();
  if (!until && !catchUp()) showHud('bell', 'Alerts are on', '', 1700, 'pop');
}
// the row that mutes them, on top of the list and in Settings; while muted it says until when
function fillMuteBar(bar) {
  const on = quiet(); bar.textContent = ''; bar.classList.toggle('on', on);
  const l = document.createElement('span'); l.className = 'lbl'; l.innerHTML = svg('belloff'); l.appendChild(document.createTextNode(on ? 'Muted ' + untilText(st.quietUntil) : 'Mute for'));
  bar.appendChild(l);
  const add = (text, title, fn) => { const b = document.createElement('button'); b.textContent = text; b.title = title; b.addEventListener('click', fn); bar.appendChild(b); };
  if (on) add('Turn on', 'Show alerts again', () => muteAlerts(0));
  else for (const [text, at] of MUTES) add(text, 'Nothing pops up ' + untilText(at()) + '; codes, timers and reminders still do', () => muteAlerts(at()));
}
function muteBar() { const b = document.createElement('div'); b.className = 'mutebar'; fillMuteBar(b); return b; }
function muteItems() {      // for the right-click menus
  if (quiet()) return [{ icon: 'bell', label: 'Turn alerts on', tone: 'accent', run: () => muteAlerts(0) }];
  return [{ icon: 'belloff', label: 'Mute alerts', sub: MUTES.map(([text, at]) => ({ icon: 'belloff', label: text, run: () => muteAlerts(at()) })) }];
}
function paintQuiet() {
  const on = quiet();
  $$('.mutebar').forEach(fillMuteBar);
  const chip = $('#i-quiet'); chip.innerHTML = on ? svg('belloff') : ''; chip.title = on ? 'Alerts muted ' + untilText(st.quietUntil) : '';
  $('#i-face').classList.toggle('dozing', on);
  syncToolStates(); render();
}
function checkQuiet() {      // looked at once a second, with the clock
  if (!st.quietUntil || quiet()) return;
  st.quietUntil = 0; window.qazi.setSetting('quietUntil', 0);
  paintQuiet(); catchUp();
}
function showNotif(n) {
  if (!n.title && !n.body) return;
  // muted for a while, or a film or a game fills the screen: it waits, and is summed up afterwards
  if (leaveAlone() && !n.urgent) {      // Windows ones are only counted (they are in the list); our own (a finished download) come back as they are
    if (n.aumid) st.missed.push(n.id); else st.later = [...st.later.slice(-2), n];
    return;
  }
  if (n.aumid || n.action === 'download' || n.sample) chime(n);
  if (sameChat(st.notif, n)) {
    mergeNotif(st.notif, n); paintNotif(st.notif); if (dripOn()) paintDrip(st.notif); bump();
    st.notifEndsAt = Math.min(Math.max(st.notifEndsAt, Date.now() + 2500), st.notif.shownAt + 10000);
    render(); if (!st.notif.otp) startMarquee($('#n-body'), true); return;
  }
  const waiting = st.queue.find((q) => sameChat(q, n));
  if (waiting) { mergeNotif(waiting, n); return; }
  if (sameChat(sideN, n)) { mergeNotif(sideN, n); sideShow(sideN); return; }
  st.queue.push(n);
  if (st.queue.length > 6) st.queue.shift();
  if (sideN && sideN.glyph) { clearTimeout(sideT); side.classList.remove('on'); sideN = null; }
  if (!st.notif && !sideN) nextNotif();
}
function paintIcon(el, n) {
  if (n.glyph) { el.style.backgroundImage = ''; el.innerHTML = svg(n.glyph); }
  else if (n.icon) { el.style.backgroundImage = `url(data:image/png;base64,${n.icon})`; el.textContent = ''; }
  else { el.style.backgroundImage = ''; el.textContent = (n.app || n.title || '•').trim().charAt(0).toUpperCase(); }
}
function runNotifAction(n) {
  if (!n) return;
  if (n.sample) return;
  if (n.action === 'dnd') window.qazi.action('dnd');
  else if (n.action === 'download') window.qazi.openDownload(n.path);
  else if (n.action === 'update') window.qazi.updateInstall();
  else if (n.action === 'whatsnew') { if (st.settings.store) { st.holdUntil = st.revealUntil = Date.now() + 9000; setStack(true, 'news'); } else window.qazi.openUrl('https://github.com/raminturne/peeky/releases/tag/v' + n.version); }
  else if (n.action === 'note') { st.holdUntil = Date.now() + 5000; setStack(true, 'notes'); }
  else if (n.action === 'tour') { st.holdUntil = Date.now() + 9000; st.revealUntil = Date.now() + 9000; setStack(true, 'tour'); }
  else if (n.action === 'recset') openRecSettings();
  else if (n.action === 'power-cancel') { window.qazi.powerCancel(); flash('Shutdown cancelled'); }
  else if (n.action === 'inbox') { st.holdUntil = st.revealUntil = Date.now() + 6000; setStack(true, 'notifs'); }
  else if (n.aumid) { window.qazi.activate(n.id, n.aumid); dropHistory(n.id); }
}
function copyOtpCode(code) {
  if (!code) return;
  st.muteClipUntil = Date.now() + 1500;
  window.qazi.copy(code);
  flash('Code ' + code + ' copied', '#34d399');
  emote('happy', 1000);
}
// While the pill is being used (its menu, a list under it, a text field), a notification must not take the pill
// away from under the cursor: it shows as a small chip beside the pill instead. Click the chip to open it.
const side = $('#side');
let sideN = null, sideT = 0;
const inUse = () => !st.tucked && (st.stackOpen || st.typing || !!st.manual || st.rec.mode === 'setup' || st.rec.mode === 'count' || (st.hover && (cur === 'tools' || cur === 'rec')));      // the stop button must not vanish under the pointer
function placeSide() {
  const w = island.clientWidth;
  side.style.left = `calc(50% + ${w / 2 + 8}px)`;
  side.style.maxWidth = Math.max(30, 390 - w / 2 - 14) + 'px';
}
function sideShow(n) {
  sideN = n;
  paintIcon(side.firstElementChild, n);
  side.lastElementChild.textContent = (n.otp ? (n.otp + ' · ' + (n.title || n.app || 'Copy code')) : (n.title || n.body || n.app || '')) + (n.more ? '  \u2066+' + n.more + '\u2069' : '');     // isolated, or Persian text turns "+2" into "2+"
  side.title = n.otp ? 'Click to copy code ' + n.otp : [n.app, n.title, n.body].filter(Boolean).join(' — ');
  placeSide(); side.classList.add('on');
  clearTimeout(sideT); sideT = setTimeout(sideHide, n.long ? 8000 : st.notifMs || 4000);
}
function sideHide() {
  clearTimeout(sideT); side.classList.remove('on'); sideN = null;
  if (st.queue.length) setTimeout(nextNotif, 350);
}
side.addEventListener('click', () => {
  const n = sideN;
  if (n && n.glyph) { if (n.run) n.run(); }
  else if (n && n.otp) copyOtpCode(n.otp);
  else runNotifAction(n);
  sideHide();
});
// ---- answering from the pill: apps whose own notifications carry a text box (Telegram does)
async function replyTo(n) {
  const who = n.title || n.app;
  if (st.notif === n) endNotif();
  setStack(false);
  const v = await ask({ icon: 'reply', placeholder: 'Reply to ' + who, hint: '↵', stay: true });
  if (v === null || !v.trim()) return;
  if (await window.qazi.reply(n.id, n.aumid, v)) { dropHistory(n.id); showHud('check', 'Sent to ' + who, v, 2000, 'green pop'); emote('happy', 1000); return; }
  window.qazi.copy(v);      // nothing typed is lost
  showHud('reply', 'Not sent', 'it is copied: click to open ' + (n.app || 'the app'), 5000, 'red', { act: () => window.qazi.activate(n.id, n.aumid) });
}
const nReply = $('#n-reply');
nReply.addEventListener('click', (e) => { e.stopPropagation(); if (st.notif) replyTo(st.notif); });

// ---- one app its own way: silent, not at all, its own sound, or muted until a moment
const keyOf = (n) => n.key || n.aumid || '';
const ruleOf = (n) => st.appRules[keyOf(n)] || {};
const appMuted = (n) => (ruleOf(n).until || 0) > Date.now();
function saveRules() { window.qazi.setSetting('appRules', st.appRules); }
function setRule(n, patch) {
  const k = keyOf(n); if (!k) return;
  st.appRules[k] = { mode: '', until: 0, seen: Date.now(), name: n.app || k, ...st.appRules[k], ...patch };
  if (st.appRules[k].mode === 'off') {
    st.history = st.history.filter((h) => keyOf(h) !== k); st.queue = st.queue.filter((q) => keyOf(q) !== k);
    if (st.notif && keyOf(st.notif) === k) endNotif();
    if (st.stackOpen && st.stackKind === 'notifs') renderStack();
  }
  saveRules();
}
function noteApp(n) {      // the list in Settings is simply who has sent something
  const k = keyOf(n), r = st.appRules[k]; if (!k || !n.app) return;
  if (r && r.name === n.app && Date.now() - r.seen < 86400000) return;
  st.appRules[k] = { mode: '', until: 0, ...r, name: n.app, seen: Date.now() };
  const all = Object.entries(st.appRules);
  if (all.length > 100) { const old = all.filter(([, x]) => !x.mode).sort((a, b) => a[1].seen - b[1].seen)[0]; if (old) delete st.appRules[old[0]]; }
  saveRules();
}
function muteApp(n) { setRule(n, { until: Date.now() + 3600000 }); if (st.notif && keyOf(st.notif) === keyOf(n)) endNotif(); showHud('belloff', n.app, 'muted for an hour', 2200, 'pop'); }
function appItems(n) {
  if (!keyOf(n)) return [];
  const r = ruleOf(n), pick = (mode, label) => ({ icon: (r.mode || '') === mode ? 'check' : 'bell', label, run: () => { setRule(n, { mode, until: 0 }); showHud(mode === 'off' ? 'belloff' : 'bell', n.app, label.toLowerCase(), 1900, 'pop'); } });
  return [{ icon: 'bell', label: (n.app || 'This app') + '…', sub: [
    appMuted(n) ? { icon: 'bell', label: 'Unmute now', run: () => setRule(n, { until: 0 }) } : { icon: 'belloff', label: 'Mute for 1 hour', run: () => muteApp(n) },
    pick('', 'Show as usual'), pick('silent', 'Without a sound'), pick('off', 'Not at all'),
    { icon: 'gear', label: 'More…', run: () => openAlerts('apps') }] }];
}
function openAlerts(part) { setTab = 'alerts'; alertTab = part; st.holdUntil = Date.now() + 6000; if (st.stackOpen && st.stackKind === 'settings') renderStack(); else setStack(true, 'settings'); }

// ---- sounds: made on the spot, no files. Off until one is picked.
function tone(c, o, t, f, d, g, k) {
  k = k || {};
  const s = c.createOscillator(), v = c.createGain();
  s.type = k.type || 'sine'; s.frequency.setValueAtTime(f, t); if (k.to) s.frequency.exponentialRampToValueAtTime(k.to, t + (k.glide || d));
  v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(g, t + (k.attack || 0.004)); v.gain.exponentialRampToValueAtTime(0.0001, t + d);
  s.connect(v).connect(o); s.start(t); s.stop(t + d + 0.02);
}
const SOUNDS = {      // name, loudness (they are matched by measurement), the notes
  drop: ['Drop', 0.81, (c, o, t) => { tone(c, o, t, 480, 0.17, 0.5, { to: 1300, glide: 0.09 }); tone(c, o, t + 0.12, 700, 0.2, 0.32, { to: 1750, glide: 0.1 }); }],
  santur: ['Santur', 0.35, (c, o, t) => { for (const [w, f, g] of [[0, 440, 0.6], [0.075, 440, 0.35], [0.17, 586.7, 0.75]]) for (let h = 1; h <= 6; h++) for (const off of [0.9985, 1.0015]) tone(c, o, t + w, f * h * off, 0.95 / h + 0.08, g * 0.3 / h, { attack: 0.002 }); }],
  wood: ['Wood', 0.57, (c, o, t) => { for (const [w, f] of [[0, 659], [0.12, 988]]) { tone(c, o, t + w, f, 0.34, 0.5); tone(c, o, t + w, f * 4, 0.06, 0.14); } }],
  glass: ['Glass', 0.57, (c, o, t) => { for (const [m, d, g] of [[1, 1.1, 0.3], [2.76, 0.5, 0.1], [5.4, 0.22, 0.05]]) tone(c, o, t, 1319 * m, d, g); }],
  knock: ['Knock', 0.81, (c, o, t) => { for (const w of [0, 0.13]) { tone(c, o, t + w, 340, 0.09, 0.7, { to: 150, glide: 0.05 }); tone(c, o, t + w, 1150, 0.025, 0.16, { type: 'triangle' }); } }],
  hush: ['Hush', 0.72, (c, o, t) => { tone(c, o, t, 392, 0.6, 0.3, { attack: 0.05 }); tone(c, o, t + 0.14, 587, 0.7, 0.22, { attack: 0.06 }); }],
};
const LOUD = { low: 0.45, mid: 1, high: 1.6 };
let chimeCtx = null, chimeT = 0, chimedAt = 0;
function playSound(id) {
  if (!SOUNDS[id]) return;
  try {
    chimeCtx = chimeCtx || new AudioContext();
    const c = chimeCtx, go = () => { const g = c.createGain(); g.gain.value = SOUNDS[id][1] * (LOUD[st.soundLevel] || 1); g.connect(c.destination); SOUNDS[id][2](c, g, c.currentTime + 0.03); };
    clearTimeout(chimeT); chimeT = setTimeout(() => { c.close().catch(() => {}); chimeCtx = null; }, 4000);      // no open audio stream while nothing plays
    if (c.state === 'suspended') c.resume().then(go).catch(() => {}); else go();
    st.lastSound = id;
  } catch { chimeCtx = null; /* no audio device */ }
}
const recHears = () => st.rec.mode === 'on' && st.rec.sound;      // the computer's sound is being recorded: Peeky keeps its own out of it
function chime(n) {
  if (recHears()) return;
  const own = ruleOf(n).mode, id = own === 'silent' ? '' : SOUNDS[own] ? own : st.sound;
  if (!SOUNDS[id] || Date.now() - chimedAt < 2500) return;      // ten messages at once are one sound
  chimedAt = Date.now(); playSound(id);
}

// ---- the drop: it falls out of the pill, liquid, and opens into a card with the whole message and its buttons
const drip = $('#drip'), dripGoo = $('#drip-goo');
let dripT = 0, dripBox = [0, 0, 0, 0];
const dripOn = () => !!st.notif && st.notif.look === 'drip';
const dripRect = () => dripBox;
function paintDrip(n) {
  const ic = drip.querySelector('.ic'), small = drip.querySelector('.ic i');
  if (n.pic) { ic.style.backgroundImage = `url(data:image/png;base64,${n.pic})`; ic.firstChild.textContent = ''; } else { ic.style.backgroundImage = n.icon ? `url(data:image/png;base64,${n.icon})` : ''; ic.firstChild.textContent = n.icon ? '' : (n.app || n.title || '•').trim().charAt(0).toUpperCase(); }
  ic.classList.toggle('face-pic', !!n.pic); ic.classList.toggle('bare', !n.pic && !!n.icon);
  small.style.backgroundImage = n.pic && n.icon ? `url(data:image/png;base64,${n.icon})` : '';
  const rtl = isRtl(n.title || n.body) && n.action !== 'download'; drip.dir = rtl ? 'rtl' : 'ltr';
  drip.querySelector('b').textContent = n.title || n.app || '';
  drip.querySelector('.who').textContent = (n.app && n.app !== n.title ? n.app : '') + (n.more ? '  \u2066+' + n.more + '\u2069' : '');
  const p = drip.querySelector('p'); p.textContent = (n.body || '').replace(/\s+/g, ' ').trim(); p.dir = 'auto';
  const acts = drip.querySelector('.acts'); acts.textContent = '';
  const add = (text, cls, fn) => { const b = document.createElement('button'); b.textContent = text; if (cls) b.className = cls; b.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); acts.appendChild(b); };
  if (n.otp) add('Copy ' + n.otp, 'main', () => { copyOtpCode(n.otp); endNotif(); });
  if (n.reply !== undefined && n.reply !== null) add('Reply', n.otp ? '' : 'main', () => replyTo(n));
  if (n.aumid || n.action) add(n.action === 'download' ? 'Open file' : n.action === 'update' ? 'Install' : 'Open', '', () => { runNotifAction(n); endNotif(); });
  if (keyOf(n)) add('Mute 1h', 'dimmed', () => muteApp(n));
  acts.classList.toggle('hidden', !acts.children.length);
}
function showDrip(n) {
  paintDrip(n); clearTimeout(dripT);
  const top = island.offsetTop + island.offsetHeight + 9;
  drip.style.top = top + 'px';
  const w = drip.offsetWidth, h = drip.offsetHeight, x = (window.innerWidth - w) / 2;
  dripBox = [x - 4, top - 10, x + w + 4, top + h + 4];
  for (const [k, v] of [['--pw', island.offsetWidth], ['--ph', island.offsetHeight], ['--pt', island.offsetTop], ['--cw', w], ['--ch', h], ['--ct', top]]) dripGoo.style.setProperty(k, v + 'px');
  dripGoo.classList.remove('run'); drip.classList.remove('on', 'off'); void drip.offsetWidth;
  dripGoo.classList.add('run'); drip.classList.add('on');
  dripT = setTimeout(() => dripGoo.classList.remove('run'), 760);
}
function hideDrip() {
  if (!drip.classList.contains('on')) return;
  clearTimeout(dripT); dripGoo.classList.remove('run'); drip.classList.remove('on'); drip.classList.add('off'); st.overDrip = false;
  dripT = setTimeout(() => drip.classList.remove('off'), 240);
}
drip.addEventListener('click', () => { const n = st.notif; if (n) { runNotifAction(n); endNotif(); } });
// a notification of our own, to see (and hear) the choice at once
function trySample() {
  setStack(false); st.manual = null; if (st.notif) endNotif(); st.queue.length = 0; chimedAt = 0;
  setTimeout(() => showNotif({ app: 'Messages', title: 'Sara', body: 'Lunch on Friday? We need to book a table today', sample: true, urgent: true }), 350);
}
const nOtp = $('#n-otp');
nOtp.addEventListener('click', (e) => {
  e.stopPropagation();
  const n = st.notif;
  if (n && n.otp) {
    copyOtpCode(n.otp);
    endNotif();
  }
});
function paintNotif(n) {
  views.notif.dir = isRtl(n.title || n.body) && n.action !== 'download' ? 'rtl' : 'ltr';
  $('#n-title').dir = n.action === 'download' ? 'ltr' : 'auto';           // a file name keeps its ending at the end
  nReply.classList.toggle('hidden', n.reply === undefined || n.reply === null || !!n.otp);
  const c = $('#n-more'); c.textContent = n.more ? '+' + n.more : ''; c.classList.toggle('hidden', !n.more);
  paintIcon($('#n-icon'), n);
  $('#n-app').textContent = n.app && n.app !== n.title ? n.app : '';
  $('#n-title').textContent = n.title || '';
  const box = $('#n-body'), body = (n.body || '').replace(/\s+/g, ' ').trim();
  stopMarquee(box);
  box.firstElementChild.textContent = body;
  box.classList.toggle('empty', !body);
  if (n.otp) {
    nOtp.innerHTML = svg('copy') + '<span>' + n.otp + '</span>';
    nOtp.title = 'Click to copy code ' + n.otp;
    nOtp.classList.remove('hidden');
  } else {
    nOtp.classList.add('hidden');
  }
}
function nextNotif() {
  const n = st.queue.shift();
  if (!n) return;
  if (inUse() && !n.sample) { sideShow(n); return; }
  n.look = st.look;
  paintNotif(n);
  st.notif = n; n.shownAt = Date.now();
  if (dripOn()) showDrip(n);
  bump(); render();
  if (!n.otp) startMarquee($('#n-body'), true);     // long text travels while it is up, but never keeps the notification up (a code stays put)
  const base = st.notifMs || 4000;
  st.notifEndsAt = Date.now() + (n.long ? Math.max(base, 8000) : st.queue.length ? Math.min(base, 2800) : base);
  st.notifHovered = false;
}
function endNotif() {
  st.notif = null; hideDrip();
  render();
  setTimeout(() => { if (!st.notif) stopMarquee($('#n-body')); }, 400);
  if (st.queue.length) setTimeout(nextNotif, 380);
}
setInterval(() => {
  if (!st.notif) return;
  if (dripOn() ? st.overDrip && st.hover : st.hover) { st.notifHovered = true; return; }             // resting the cursor on it holds it
  if (st.notifHovered) { st.notifHovered = false; st.notifEndsAt = Math.min(st.notifEndsAt, Date.now() + 450); }   // let go: it leaves right away
  if (Date.now() > st.notifEndsAt) endNotif();
}, 120);
// click = what a click on the real Windows notification does (open that chat / page), then dismiss
views.notif.addEventListener('click', () => {
  runNotifAction(st.notif);
  endNotif();
});

// ------------------------------------------------------------ dynamic customizable toolbar (branches + badges)
const tBar = $('#t-bar');
function stackKindToTool(k) {
  if (k === 'notifs') return 'inbox';
  if (k === 'files') return 'shelf';
  return k;
}
function toolHasDot(id) {
  if (id === 'inbox' && st.unseen > 0) return { kind: 'num', text: st.unseen > 9 ? '9+' : String(st.unseen) };
  if (id === 'beam' && typeof beam !== 'undefined' && beam.peer) return { kind: 'dot', cls: 'dot' };
  if (id === 'settings' && st.update) return { kind: 'dot', cls: 'dot' };
  if (id === 'power' && st.power.active) return { kind: 'dot', cls: 'dot red' };
  return null;
}
function syncToolStates() {
  const activeTool = st.stackOpen ? stackKindToTool(st.stackKind) : '';
  const activeBranch = st.stackOpen && st.stackKind.startsWith('branch:') ? st.stackKind.slice(7) : '';
  $('#t-shelf').classList.toggle('active', st.stackOpen && st.stackKind === 'files');
  $('#t-speedo').classList.toggle('active', st.stackOpen && st.stackKind === 'speedo');
  for (const b of $$('#t-bar .ib')) {
    const act = b.dataset.act, br = b.dataset.branch;
    if (act) {
      b.classList.toggle('active', activeTool === act);
      b.classList.toggle('pwr-live', act === 'power' && st.power.active);
      b.classList.toggle('rec-live', act === 'rec' && recRuns());
      if (act === 'inbox') { const ic = quiet() ? 'belloff' : 'bell'; if ((b.dataset.ic || 'bell') !== ic) { b.dataset.ic = ic; b.firstElementChild.outerHTML = svg(ic); } }
      const old = b.querySelector('.badge'); if (old) old.remove();
      const d = toolHasDot(act);
      if (d) {
        const i = document.createElement('i');
        i.className = 'badge on' + (d.cls ? ' ' + d.cls : '');
        if (d.text) i.textContent = d.text;
        b.appendChild(i);
      }
    } else if (br) {
      const g = st.toolbar.bar.find((x) => typeof x === 'object' && x.id === br);
      const childActive = g && g.items.includes(activeTool);
      b.classList.toggle('active', activeBranch === br || !!childActive);
      const old = b.querySelector('.badge'); if (old) old.remove();
      if (g) {
        let dot = null;
        for (const id of g.items) { const d = toolHasDot(id); if (d) { dot = d; break; } }
        if (dot) {
          const i = document.createElement('i');
          i.className = 'badge on' + (dot.cls ? ' ' + dot.cls : '');
          if (dot.text) i.textContent = dot.text;
          b.appendChild(i);
        }
      }
    }
  }
}
function updateBadge() {
  syncToolStates();
}
let pillSuppressClickUntil = 0;
const pillDock = $('#pill-dock');

function showPillDock(kind, id, fromBranchId) {
  pillDock.textContent = '';
  const mkSlot = (action, icon, label, cls) => {
    const s = document.createElement('div');
    s.className = 'dock-slot' + (cls ? ' ' + cls : '');
    s.dataset.dock = action;
    s.innerHTML = svg(icon) + '<span>' + label + '</span>';
    pillDock.appendChild(s);
  };
  if (kind === 'tool') {
    if (fromBranchId) mkSlot('to-bar', 'out', 'Main bar', 'bar-slot');
    mkSlot('new-branch', 'plus', 'New branch');
    for (const entry of st.toolbar.bar) {
      if (typeof entry === 'object' && entry.id !== fromBranchId) {
        mkSlot('group:' + entry.id, 'branch', entry.name);
      }
    }
    mkSlot('hide', 'eyeoff', 'Hide', 'hide-slot');
  } else if (kind === 'branch') {
    mkSlot('ungroup:' + id, 'out', 'Ungroup to bar', 'bar-slot');
  }
  if (fromBranchId) {
    const bc = $('.branch-card');
    pillDock.style.top = bc ? Math.min(window.innerHeight - 48, Math.round(bc.getBoundingClientRect().bottom + 8)) + 'px' : '';
  } else {
    pillDock.style.top = '';
  }
  pillDock.classList.add('on');
}
function hidePillDock() {
  pillDock.classList.remove('on');
  pillDock.style.top = '';
  pillDock.textContent = '';
}

function startPillDrag(e, kind, id, icon, label, el, fromBranchId) {
  if (e.button !== 0) return;
  closeCtx();
  const sx = e.clientX, sy = e.clientY, pid = e.pointerId;
  let active = false, ghost = null, ghostTag = null, target = null;
  let barBtns = [];

  const clearMarks = () => {
    $$('#t-bar .ib.drop-before, #t-bar .ib.drop-after, #t-bar .ib.drop-merge, #t-bar .ib.drop-into').forEach((b) =>
      b.classList.remove('drop-before', 'drop-after', 'drop-merge', 'drop-into')
    );
    $$('.branch-tile.drop-before, .branch-tile.drop-after').forEach((t) => t.classList.remove('drop-before', 'drop-after'));
    $$('#pill-dock .dock-slot.over').forEach((s) => s.classList.remove('over'));
  };

  const computeTarget = (cx, cy) => {
    const els = document.elementsFromPoint(cx, cy);
    // 1. Floating dock slot (New branch / existing branch / Hide / Main bar / Ungroup)
    const slot = els.find((x) => x.classList && x.classList.contains('dock-slot'));
    if (slot) {
      const a = slot.dataset.dock;
      return { type: 'dock', action: a, el: slot, hint: slot.textContent };
    }
    // 2. Open branch popover (when dragging a tool inside/into an open branch)
    if (kind === 'tool' && st.stackOpen && st.stackKind.startsWith('branch:')) {
      const bCard = els.find((x) => x.classList && x.classList.contains('branch-card'));
      if (bCard) {
        const gid = st.stackKind.slice(7);
        const tiles = [...bCard.querySelectorAll('.branch-tile')];
        let index = tiles.length, markEl = null, markCls = '';
        for (let i = 0; i < tiles.length; i++) {
          const r = tiles[i].getBoundingClientRect();
          if (cy < r.top - 2) { index = i; markEl = tiles[i]; markCls = 'drop-before'; break; }
          if (cy >= r.top - 2 && cy <= r.bottom + 2) {
            if (cx < r.left + r.width / 2) { index = i; markEl = tiles[i]; markCls = 'drop-before'; break; }
            else { index = i + 1; markEl = tiles[i]; markCls = 'drop-after'; }
          }
        }
        return { type: 'branch-list', gid, index, markEl, markCls, hint: fromBranchId === gid ? '' : 'Add to branch' };
      }
    }
    // 3. Direct top pill bar (#t-bar): reorder, merge onto another tool into a new branch, or drop into a branch
    const ir = island.getBoundingClientRect();
    if (cy >= ir.top - 16 && cy <= ir.bottom + 14 && barBtns.length) {
      for (let i = 0; i < barBtns.length; i++) {
        const b = barBtns[i], r = b.getBoundingClientRect();
        if (cx >= r.left - 4 && cx <= r.right + 4) {
          const isSelf = (kind === 'tool' && b.dataset.act === id) || (kind === 'branch' && b.dataset.branch === id);
          const relX = (cx - r.left) / Math.max(1, r.width);
          if (!isSelf && kind === 'tool' && b.dataset.branch && relX >= 0.16 && relX <= 0.84) {
            const g = st.toolbar.bar.find((x) => typeof x === 'object' && x.id === b.dataset.branch);
            return { type: 'into-branch', gid: b.dataset.branch, el: b, hint: '→ ' + (g ? g.name : 'Branch') };
          }
          if (!isSelf && kind === 'tool' && b.dataset.act && relX >= 0.25 && relX <= 0.75) {
            return { type: 'merge', targetId: b.dataset.act, el: b, hint: '+ New branch' };
          }
          const before = relX < 0.5;
          return { type: 'bar-pos', index: before ? i : i + 1, el: b, cls: before ? 'drop-before' : 'drop-after', hint: '' };
        }
      }
      const firstR = barBtns[0].getBoundingClientRect();
      const lastR = barBtns[barBtns.length - 1].getBoundingClientRect();
      if (cx < firstR.left) return { type: 'bar-pos', index: 0, el: barBtns[0], cls: 'drop-before', hint: '' };
      if (cx > lastR.right) return { type: 'bar-pos', index: barBtns.length, el: barBtns[barBtns.length - 1], cls: 'drop-after', hint: '' };
    }
    return null;
  };

  const onMove = (ev) => {
    if (!active) {
      if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 10) return;
      active = true; st.tbDragging = true; syncMouse();
      try { el.setPointerCapture(pid); } catch { /* ignore */ }
      el.classList.add('bar-dragging');
      barBtns = [...$$('#t-bar .ib')];
      if (!fromBranchId && st.stackOpen) setStack(false);
      showPillDock(kind, id, fromBranchId);
      ghost = document.createElement('div'); ghost.className = 'pill-ghost';
      ghost.innerHTML = svg(icon);
      ghostTag = document.createElement('div'); ghostTag.className = 'pill-ghost-tag'; ghostTag.style.display = 'none';
      document.body.append(ghost, ghostTag);
    }
    ghost.style.left = ev.clientX + 'px';
    ghost.style.top = ev.clientY + 'px';
    ghostTag.style.left = ev.clientX + 'px';
    ghostTag.style.top = ev.clientY + 'px';
    clearMarks();
    target = computeTarget(ev.clientX, ev.clientY);
    if (target) {
      if (target.type === 'dock') target.el.classList.add('over');
      else if (target.type === 'into-branch') target.el.classList.add('drop-into');
      else if (target.type === 'merge') target.el.classList.add('drop-merge');
      else if (target.type === 'bar-pos') target.el.classList.add(target.cls);
      else if (target.type === 'branch-list' && target.markEl) target.markEl.classList.add(target.markCls);
      if (target.hint) { ghostTag.textContent = target.hint; ghostTag.style.display = ''; }
      else ghostTag.style.display = 'none';
    } else {
      ghostTag.style.display = 'none';
    }
  };

  const onUp = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    try { el.releasePointerCapture(pid); } catch { /* ignore */ }
    clearMarks();
    if (ghost) ghost.remove();
    if (ghostTag) ghostTag.remove();
    el.classList.remove('bar-dragging');
    hidePillDock();
    if (!active) return;
    pillSuppressClickUntil = Date.now() + 260;
    st.tbDragging = false;
    st.holdUntil = Date.now() + 900;
    if (target) {
      if (target.type === 'bar-pos') {
        saveToolbar(C.moveToolbarItem(st.toolbar, { kind, id }, { zone: 'bar', index: target.index }));
      } else if (target.type === 'into-branch') {
        saveToolbar(C.moveToolbarItem(st.toolbar, { kind: 'tool', id }, { zone: 'group:' + target.gid, index: 999 }));
        flash('Moved to branch');
      } else if (target.type === 'merge') {
        saveToolbar(C.mergeToolsIntoBranch(st.toolbar, id, target.targetId));
        flash('New branch created', '#a98bff');
      } else if (target.type === 'branch-list') {
        saveToolbar(C.moveToolbarItem(st.toolbar, { kind: 'tool', id }, { zone: 'group:' + target.gid, index: target.index }));
        if (st.stackOpen && st.stackKind === 'branch:' + target.gid) renderStack();
      } else if (target.type === 'dock') {
        const a = target.action;
        if (a === 'hide') {
          saveToolbar(C.moveToolbarItem(st.toolbar, { kind: 'tool', id }, { zone: 'hidden', index: st.toolbar.hidden.length }));
          flash(label + ' hidden · right-click to restore');
        } else if (a === 'to-bar') {
          saveToolbar(C.moveToolbarItem(st.toolbar, { kind: 'tool', id }, { zone: 'bar', index: st.toolbar.bar.length }));
          if (st.stackOpen && st.stackKind.startsWith('branch:')) renderStack();
          flash(label + ' moved to bar');
        } else if (a === 'new-branch') {
          saveToolbar(C.createBranchWithTool(st.toolbar, id));
          flash('New branch created', '#a98bff');
        } else if (a.startsWith('group:')) {
          saveToolbar(C.moveToolbarItem(st.toolbar, { kind: 'tool', id }, { zone: a, index: 999 }));
          if (st.stackOpen && st.stackKind.startsWith('branch:')) renderStack();
          flash('Moved to branch');
        } else if (a.startsWith('ungroup:')) {
          saveToolbar(C.deleteBranch(st.toolbar, a.slice(8)));
          flash('Branch ungrouped');
        }
      }
    }
    syncMouse(); render();
  };

  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
}

async function renameBranchPrompt(gid) {
  const g = st.toolbar.bar.find((x) => typeof x === 'object' && x.id === gid);
  if (!g) return;
  const name = await ask({ icon: 'branch', placeholder: 'Branch name…', value: g.name, hint: '↵' });
  if (name === null || !name.trim()) return;
  saveToolbar(C.renameBranch(st.toolbar, gid, name));
  if (st.stackOpen && st.stackKind === 'branch:' + gid) renderStack();
  flash('Renamed to ' + name.trim());
}

function renderToolbar() {
  if (!tBar) return;
  tBar.textContent = '';
  for (const entry of st.toolbar.bar) {
    if (typeof entry === 'string') {
      const t = C.TOOL_MAP[entry]; if (!t) continue;
      const b = document.createElement('button');
      b.className = 'ib'; b.dataset.act = t.id; b.title = t.title;
      b.innerHTML = svg(t.icon);
      b.addEventListener('pointerdown', (e) => startPillDrag(e, 'tool', t.id, t.icon, t.label, b, null));
      b.addEventListener('click', () => { if (Date.now() < pillSuppressClickUntil) return; runTool(t.id); });
      tBar.appendChild(b);
    } else if (entry && typeof entry === 'object') {
      const b = document.createElement('button');
      b.className = 'ib branch'; b.dataset.branch = entry.id;
      const names = entry.items.map((id) => C.TOOL_MAP[id] && C.TOOL_MAP[id].label).filter(Boolean).join(', ');
      b.title = entry.name + (names ? ' — ' + names : ' (empty)');
      if (entry.items.length) {
        const g = document.createElement('span'); g.className = 'b-grid';
        for (const id of entry.items.slice(0, 4)) {
          const t = C.TOOL_MAP[id]; if (t) g.innerHTML += svg(t.icon);
        }
        b.appendChild(g);
      } else {
        b.innerHTML = svg('branch');
      }
      b.addEventListener('pointerdown', (e) => startPillDrag(e, 'branch', entry.id, 'branch', entry.name, b, null));
      b.addEventListener('click', () => {
        if (Date.now() < pillSuppressClickUntil) return;
        const k = 'branch:' + entry.id;
        setStack(!(st.stackOpen && st.stackKind === k), k);
      });
      tBar.appendChild(b);
    }
  }
  syncToolStates();
  render();
}
function renderBranch(gid) {
  $('#stack-clear').classList.add('hidden');
  const g = st.toolbar.bar.find((x) => typeof x === 'object' && x.id === gid);
  if (!g) { setStack(false); return; }
  const card = document.createElement('div'); card.className = 'branch-card'; card.dataset.branch = gid;
  const head = document.createElement('div'); head.className = 'branch-head';
  const b = document.createElement('b'); b.textContent = g.name;
  const acts = document.createElement('div'); acts.className = 'tb-acts';
  const ren = document.createElement('button'); ren.className = 'go'; ren.textContent = 'Rename';
  ren.addEventListener('click', () => renameBranchPrompt(gid));
  const edit = document.createElement('button'); edit.className = 'go'; edit.textContent = 'Customize';
  edit.addEventListener('click', () => { setTab = 'toolbar'; setStack(true, 'settings'); });
  acts.append(ren, edit);
  head.append(b, acts);
  const grid = document.createElement('div'); grid.className = 'branch-items';
  if (!g.items.length) {
    const empty = document.createElement('span'); empty.className = 'dim'; empty.textContent = 'Drag icons from the top bar onto this branch';
    grid.appendChild(empty);
  }
  for (const id of g.items) {
    const t = C.TOOL_MAP[id]; if (!t) continue;
    const tile = document.createElement('button'); tile.className = 'branch-tile'; tile.dataset.tool = id; tile.dataset.branch = gid;
    tile.title = t.title;
    tile.innerHTML = svg(t.icon) + '<span>' + t.label + '</span>';
    const d = toolHasDot(id);
    if (d) {
      const i = document.createElement('i'); i.className = 'badge on' + (d.cls ? ' ' + d.cls : '');
      if (d.text) i.textContent = d.text;
      tile.appendChild(i);
    }
    tile.addEventListener('pointerdown', (e) => startPillDrag(e, 'tool', id, t.icon, t.label, tile, gid));
    tile.addEventListener('click', () => { if (Date.now() < pillSuppressClickUntil) return; runTool(id); });
    grid.appendChild(tile);
  }
  card.append(head, grid);
  stackList.appendChild(card);
}

// ------------------------------------------------------------ universal right-click context menu
const ctxMenu = $('#ctx-menu'), ctxSub = $('#ctx-sub');
function closeCtxSub() {
  ctxSub.classList.remove('on');
  ctxSub.textContent = '';
  $$('#ctx-menu .ctx-item.open').forEach((el) => el.classList.remove('open'));
}
function closeCtx() {
  if (!st.ctxOpen) return;
  st.ctxOpen = false; st.ctxView = null;
  ctxMenu.classList.remove('on'); ctxMenu.textContent = '';
  closeCtxSub();
  render();
}
function fillCtxList(container, items, isSub) {
  container.textContent = '';
  for (const it of items) {
    if (it === 'sep') {
      const sep = document.createElement('div'); sep.className = 'ctx-sep';
      container.appendChild(sep); continue;
    }
    if (it.header) {
      const h = document.createElement('div'); h.className = 'ctx-hdr'; h.textContent = it.header;
      container.appendChild(h); continue;
    }
    const b = document.createElement('button');
    b.className = 'ctx-item' + (it.tone ? ' ' + it.tone : '') + (it.disabled ? ' dis' : '');
    b.innerHTML = (it.icon ? svg(it.icon) : '') + '<span class="ctx-lbl"></span>' + (it.sub ? '<span class="ctx-k">▸</span>' : it.key ? '<span class="ctx-k"></span>' : '');
    b.querySelector('.ctx-lbl').textContent = it.label;
    if (it.key && !it.sub) b.querySelector('.ctx-k').textContent = it.key;
    if (it.sub && !isSub) {
      const openSub = () => {
        $$('#ctx-menu .ctx-item.open').forEach((el) => el.classList.remove('open'));
        b.classList.add('open');
        fillCtxList(ctxSub, it.sub, true);
        ctxSub.classList.add('on');
        const br = b.getBoundingClientRect(), mr = ctxMenu.getBoundingClientRect();
        const sw = ctxSub.offsetWidth || 190, sh = ctxSub.offsetHeight || 160;
        let sx = mr.right + 4;
        if (sx + sw > window.innerWidth - 8) sx = Math.max(8, mr.left - sw - 4);
        const sy = clamp(br.top - 5, 8, Math.max(8, window.innerHeight - sh - 8));
        ctxSub.style.left = sx + 'px'; ctxSub.style.top = sy + 'px';
      };
      b.addEventListener('mouseenter', openSub);
      b.addEventListener('click', (e) => { e.stopPropagation(); openSub(); });
    } else {
      if (!isSub) b.addEventListener('mouseenter', closeCtxSub);
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        if (it.confirm && !b.classList.contains('sure')) { b.classList.add('sure'); b._armedAt = performance.now(); b.querySelector('.ctx-lbl').textContent = it.confirm; return; }
        if (it.confirm && performance.now() - b._armedAt < 400) return;
        closeCtx();
        if (it.run) try { it.run(); } catch { /* ignore */ }
      });
    }
    container.appendChild(b);
  }
}
function openCtx(x, y, items, keepView, wide) {
  if (!items || !items.length) return;
  closeCtxSub();
  fillCtxList(ctxMenu, items, false);
  ctxMenu.classList.toggle('wide', !!wide);
  ctxMenu.classList.add('on');
  const mw = ctxMenu.offsetWidth || 200, mh = ctxMenu.offsetHeight || 200;
  const cx = clamp(x, 8, Math.max(8, window.innerWidth - mw - 8));
  const cy = clamp(y, 8, Math.max(8, window.innerHeight - mh - 8));
  ctxMenu.style.left = cx + 'px';
  ctxMenu.style.top = cy + 'px';
  st.ctxOpen = true;
  st.ctxView = keepView || null;
  st.holdUntil = Date.now() + 900;
  st.hover = true;
  syncMouse(); render();
}
function hiddenSubItems() {
  if (!st.toolbar.hidden.length) return null;
  return [
    ...st.toolbar.hidden.map((id) => {
      const t = C.TOOL_MAP[id];
      return t ? { icon: t.icon, label: 'Restore ' + t.label, run: () => { saveToolbar(C.moveToolbarItem(st.toolbar, { kind: 'tool', id }, { zone: 'bar', index: st.toolbar.bar.length })); flash(t.label + ' restored'); } } : null;
    }).filter(Boolean),
    'sep',
    { icon: 'reset', label: 'Restore all hidden', run: () => {
      let next = C.cloneToolbar(st.toolbar);
      for (const id of st.toolbar.hidden.slice()) next = C.moveToolbarItem(next, { kind: 'tool', id }, { zone: 'bar', index: next.bar.length });
      saveToolbar(next); flash('All icons restored');
    } },
  ];
}
function toolbarPrefsItems() {
  const hid = hiddenSubItems();
  const out = [];
  if (hid) out.push({ icon: 'eye', label: `Hidden icons (${st.toolbar.hidden.length})`, sub: hid });
  out.push(
    { icon: 'drop', label: st.iconSize === 'large' ? 'Icon size: Large → Normal' : 'Icon size: Normal → Large', run: () => window.qazi.setSetting('iconSize', st.iconSize === 'large' ? 'normal' : 'large') },
    { icon: 'branch', label: 'Customize Toolbar…', run: () => { setTab = 'toolbar'; st.holdUntil = Date.now() + 5000; setStack(true, 'settings'); } },
    { icon: 'reset', label: 'Reset Toolbar', confirm: 'Click again: your layout is lost', run: () => { saveToolbar(C.cloneToolbar(C.DEFAULT_TOOLBAR)); flash('Toolbar reset'); } }
  );
  return out;
}
function calendarSubItems() {
  const defs = [['gregorian', 'Gregorian'], ['shamsi', 'Shamsi (EN)'], ['shamsi-fa', 'شمسی (فارسی)'], ['qamari', 'قمری (هجری)'], ['both', 'Both (Greg · Shamsi)']];
  return defs.map(([id, label]) => ({
    icon: st.calendar === id ? 'check' : 'cal',
    label,
    tone: st.calendar === id ? 'accent' : '',
    run: () => { st.calendar = id; window.qazi.setCalendar(id); tick(); render(); },
  }));
}
function themeSubItems() {
  const rows = ALL_SKINS.map((id) => ({
    icon: st.skin === id ? 'check' : 'drop',
    label: id === 'snow' ? 'Snow (برف)' : themeName(id),
    tone: st.skin === id ? 'accent' : '',
    run: () => window.qazi.setSetting('skin', id),
  }));
  return [{ icon: 'eye', label: 'Themes & eyes…', run: () => { setTab = 'look'; lookTab = 'theme'; st.holdUntil = Date.now() + 5000; setStack(true, 'settings'); } }, ...rows];
}
function buildContextMenu(target) {
  // 1. Text inputs: Cut / Copy / Paste / Select all
  const inp = target.closest('input, textarea');
  if (inp) {
    const hasSel = inp.selectionStart !== inp.selectionEnd;
    return {
      keepView: cur === 'input' ? 'input' : null,
      items: [
        { icon: 'copy', label: 'Copy', disabled: !hasSel, run: () => { const s = inp.value.slice(inp.selectionStart, inp.selectionEnd); if (s) window.qazi.copy(s); } },
        { icon: 'edit', label: 'Cut', disabled: !hasSel, run: () => { const a = inp.selectionStart, b = inp.selectionEnd; const s = inp.value.slice(a, b); if (s) { window.qazi.copy(s); inp.setRangeText('', a, b, 'end'); inp.dispatchEvent(new Event('input', { bubbles: true })); } } },
        { icon: 'clipboard', label: 'Paste', run: async () => { try { const t = await navigator.clipboard.readText(); if (t) { inp.setRangeText(t, inp.selectionStart, inp.selectionEnd, 'end'); inp.dispatchEvent(new Event('input', { bubbles: true })); } } catch { document.execCommand('paste'); } } },
        { icon: 'check', label: 'Select All', run: () => { inp.focus(); inp.select(); } },
      ],
    };
  }
  // 2. Top pill toolbar icon
  const tbBtn = target.closest('#t-bar .ib[data-act]');
  if (tbBtn) {
    const id = tbBtn.dataset.act, t = C.TOOL_MAP[id];
    if (!t) return null;
    const idx = st.toolbar.bar.indexOf(id);
    const branches = st.toolbar.bar.filter((x) => typeof x === 'object');
    const branchSub = [
      ...branches.map((g) => ({ icon: 'branch', label: g.name, run: () => { saveToolbar(C.moveToolbarItem(st.toolbar, { kind: 'tool', id }, { zone: 'group:' + g.id, index: 999 })); flash('Moved to ' + g.name); } })),
      ...(branches.length ? ['sep'] : []),
      { icon: 'plus', label: '+ New Branch with ' + t.label, tone: 'accent', run: () => { saveToolbar(C.createBranchWithTool(st.toolbar, id)); flash('New branch created', '#a98bff'); } },
    ];
    return {
      keepView: 'tools',
      items: [
        { header: t.label },
        { icon: t.icon, label: 'Open ' + t.label, run: () => runTool(id) },
        ...(id === 'inbox' ? muteItems() : []),
        'sep',
        { icon: 'branch', label: 'Move to Branch', sub: branchSub },
        { icon: 'chevL', label: 'Move Left', disabled: idx <= 0, run: () => saveToolbar(C.shiftToolbarEntry(st.toolbar, 'tool', id, -1)) },
        { icon: 'chevR', label: 'Move Right', disabled: idx < 0 || idx >= st.toolbar.bar.length - 1, run: () => saveToolbar(C.shiftToolbarEntry(st.toolbar, 'tool', id, 1)) },
        { icon: 'eyeoff', label: 'Hide from bar', tone: 'danger', run: () => { saveToolbar(C.moveToolbarItem(st.toolbar, { kind: 'tool', id }, { zone: 'hidden', index: st.toolbar.hidden.length })); flash(t.label + ' hidden'); } },
        'sep',
        ...toolbarPrefsItems(),
      ],
    };
  }
  // 3. Top pill branch button
  const brBtn = target.closest('#t-bar .ib[data-branch]');
  if (brBtn) {
    const gid = brBtn.dataset.branch;
    const idx = st.toolbar.bar.findIndex((x) => typeof x === 'object' && x.id === gid);
    const g = idx >= 0 ? st.toolbar.bar[idx] : null;
    if (!g) return null;
    return {
      keepView: 'tools',
      items: [
        { header: 'Branch · ' + g.name },
        { icon: 'branch', label: 'Open Branch', run: () => setStack(true, 'branch:' + gid) },
        { icon: 'edit', label: 'Rename Branch…', run: () => renameBranchPrompt(gid) },
        { icon: 'chevL', label: 'Move Left', disabled: idx <= 0, run: () => saveToolbar(C.shiftToolbarEntry(st.toolbar, 'branch', gid, -1)) },
        { icon: 'chevR', label: 'Move Right', disabled: idx >= st.toolbar.bar.length - 1, run: () => saveToolbar(C.shiftToolbarEntry(st.toolbar, 'branch', gid, 1)) },
        { icon: 'out', label: 'Ungroup (return icons)', tone: 'danger', run: () => { saveToolbar(C.deleteBranch(st.toolbar, gid)); if (st.stackKind === 'branch:' + gid) setStack(false); flash('Branch ungrouped'); } },
        'sep',
        ...toolbarPrefsItems(),
      ],
    };
  }
  // 4. Tool tile inside open Branch Popover
  const tile = target.closest('.branch-tile[data-tool]');
  if (tile) {
    const id = tile.dataset.tool, gid = tile.dataset.branch, t = C.TOOL_MAP[id];
    if (!t) return null;
    const otherBranches = st.toolbar.bar.filter((x) => typeof x === 'object' && x.id !== gid);
    const items = [
      { header: t.label },
      { icon: t.icon, label: 'Open ' + t.label, run: () => runTool(id) },
      'sep',
      { icon: 'out', label: 'Move out to Main Bar', tone: 'accent', run: () => { saveToolbar(C.moveToolbarItem(st.toolbar, { kind: 'tool', id }, { zone: 'bar', index: st.toolbar.bar.length })); renderStack(); flash(t.label + ' moved to bar'); } },
    ];
    if (otherBranches.length) {
      items.push({
        icon: 'branch', label: 'Move to another Branch',
        sub: otherBranches.map((g) => ({ icon: 'branch', label: g.name, run: () => { saveToolbar(C.moveToolbarItem(st.toolbar, { kind: 'tool', id }, { zone: 'group:' + g.id, index: 999 })); renderStack(); } })),
      });
    }
    items.push(
      { icon: 'eyeoff', label: 'Hide from bar', tone: 'danger', run: () => { saveToolbar(C.moveToolbarItem(st.toolbar, { kind: 'tool', id }, { zone: 'hidden', index: st.toolbar.hidden.length })); renderStack(); flash(t.label + ' hidden'); } },
      'sep',
      { icon: 'edit', label: 'Rename Branch…', run: () => renameBranchPrompt(gid) }
    );
    return { keepView: 'tools', items };
  }
  // 5. Password Vault row
  const vRow = target.closest('.row.vault[data-id]');
  if (vRow) {
    const v = (st.vault.items || []).find((x) => String(x.id) === vRow.dataset.id);
    if (v) {
      const items = [
        { header: v.site || 'Password' },
        { icon: 'key', label: 'Copy Password (30s)', run: () => copyLogin(v, 'pass') },
      ];
      if (v.user) items.push({ icon: 'user', label: 'Copy Username', run: () => copyLogin(v, 'user') });
      items.push(
        { icon: 'eye', label: 'Reveal Password (4s)', run: async () => { const p = await window.qazi.vaultReveal(v.id); if (p) showHud('key', v.site || 'Password', p, 4200); } },
        'sep',
        { icon: 'edit', label: 'Edit Site / User / Password', tone: 'accent', run: () => editLogin(v) },
        { icon: 'trash', label: 'Delete Password', tone: 'danger', confirm: 'Click again: deleted for good', run: () => window.qazi.vaultRemove(v.id) }
      );
      return { keepView: 'tools', items };
    }
  }
  // 6. Quick Note / Reminder row
  const nRow = target.closest('.row.note[data-id]');
  if (nRow) {
    const n = st.notes.find((x) => String(x.id) === nRow.dataset.id);
    if (n) {
      return {
        keepView: 'tools',
        items: [
          { icon: 'copy', label: 'Copy Note', run: () => { window.qazi.copy(n.text); flash('Copied'); } },
          { icon: 'edit', label: 'Edit Note', run: () => quickNote(n) },
          { icon: 'cal', label: n.remind ? 'Reschedule (شمسی / قمری)' : 'Set Reminder (شمسی / قمری)', tone: 'accent', run: () => { st.remEdit = n; st.remOpen = true; renderStack(); } },
          { icon: n.pinned ? 'pin' : 'pinned', label: n.pinned ? 'Unpin' : 'Pin on top', run: () => window.qazi.notePin(n.id).then(setNotes) },
          'sep',
          { icon: 'trash', label: 'Delete Note', tone: 'danger', confirm: 'Click again to delete', run: () => window.qazi.noteRemove(n.id).then(setNotes) },
        ],
      };
    }
  }
  // 7. Clipboard History row
  const cRow = target.closest('.row.clip[data-id]');
  if (cRow) {
    const c = st.clips.find((x) => String(x.id) === cRow.dataset.id);
    if (c) {
      const items = [
        { icon: 'copy', label: 'Copy again', run: () => { window.qazi.clipCopy(c.id); flash('Copied — paste with Ctrl+V'); } },
        { icon: c.pinned ? 'pin' : 'pinned', label: c.pinned ? 'Unpin' : 'Pin on top', run: () => window.qazi.clipPin(c.id) },
        ...(c.kind === 'text' && c.len <= 400 ? [{ icon: 'keyb', label: 'Fix keyboard language', run: async () => { const t = await window.qazi.layoutConvert(c.preview); if (t) { window.qazi.copy(t); showHud('keyb', t, 'copied', 2600, 'green pop'); } else flash('Looks right already'); } }] : []),
      ];
      if (c.kind === 'image') {
        items.push(
          'sep',
          { icon: 'pinshot', label: 'Pin Image on Screen', tone: 'accent', run: () => { window.qazi.pinClipId(c.id); setStack(false); } },
          { icon: 'scan', label: 'Extract Text (OCR)', run: () => { window.qazi.ocrClipId(c.id); setStack(false); } },
          { icon: 'qr', label: 'Scan QR Code', run: () => { window.qazi.qrClipId(c.id); setStack(false); } }
        );
      } else {
        items.push({ icon: 'jot', label: 'Save as Quick Note', run: async () => { setNotes(await window.qazi.noteSave(null, c.preview, 0)); flash('Saved to Notes'); } });
      }
      items.push('sep', { icon: 'trash', label: 'Remove', tone: 'danger', run: () => window.qazi.clipRemove(c.id) });
      return { keepView: 'tools', items };
    }
  }
  // 8. Notification row or active notification pill
  const notifRow = target.closest('.row[data-notif-id]');
  const activeNotif = target.closest('[data-view="notif"], #drip') && st.notif;
  if (notifRow || activeNotif) {
    const n = activeNotif || st.history.find((h) => String(h.id) === notifRow.dataset.notifId);
    if (n) {
      const fullText = [n.title, n.body].filter(Boolean).join(' — ');
      const items = [];
      if (n.otp) items.push({ icon: 'copy', label: 'Copy OTP: ' + n.otp, tone: 'accent', run: () => copyOtpCode(n.otp) });
      if (fullText) items.push({ icon: 'copy', label: 'Copy Text', run: () => { window.qazi.copy(fullText); flash('Copied'); } });
      if (n.aumid) items.push({ icon: 'link', label: 'Open App', run: () => { window.qazi.activate(n.id, n.aumid); dropHistory(n.id); if (activeNotif) endNotif(); } });
      if (n.reply !== undefined && n.reply !== null) items.push({ icon: 'reply', label: 'Reply…', tone: 'accent', run: () => replyTo(n) });
      items.push(...appItems(n), ...muteItems(), 'sep', { icon: 'close', label: 'Dismiss', tone: 'danger', run: () => { dropHistory(n.id); window.qazi.dismiss(n.id); if (activeNotif) endNotif(); } });
      return { keepView: activeNotif ? 'notif' : 'tools', items };
    }
  }
  // 9. Held shelf files (on pill or in files stack)
  const fileEl = target.closest('.hf[data-path], .row.file[data-path]');
  if (fileEl) {
    const path = fileEl.dataset.path;
    return {
      keepView: cur === 'held' ? 'held' : 'tools',
      items: [
        { icon: 'file', label: 'Show in Folder', run: () => window.qazi.shelfReveal(path) },
        { icon: 'copy', label: 'Copy Path', run: () => { window.qazi.copy(path); flash('Path copied'); } },
        ...(isPic(path) ? [{ icon: 'wand', label: 'Make smaller', sub: [100, 200, 500, 1024].map((kb) => ({ icon: 'image', label: 'Under ' + kbText(kb), run: () => doFiles('small', [path], kb) })) },
          { icon: 'image', label: 'Turn into', sub: [['jpg', 'JPG'], ['png', 'PNG'], ['pdf', 'PDF']].map(([a, l]) => ({ icon: 'file', label: l, run: () => doFiles(a, [path]) })) }] : []),
        { icon: 'tray', label: 'Zip', run: () => doFiles('zip', [path]) },
        'sep',
        { icon: 'close', label: 'Remove from Shelf', tone: 'danger', run: () => window.qazi.shelfRemove(path) },
      ],
    };
  }
  // 10. Media player view
  if (target.closest('[data-view="media"], [data-view="mini"]')) {
    return {
      keepView: 'media',
      items: [
        { header: st.media.title || 'Now Playing' },
        { icon: st.media.playing ? 'pause' : 'play', label: st.media.playing ? 'Pause' : 'Play', run: optimisticToggle },
        { icon: 'prev', label: 'Previous Track', run: () => window.qazi.media('prev') },
        { icon: 'next', label: 'Next Track', run: () => window.qazi.media('next') },
        'sep',
        { icon: st.mute ? 'volume' : 'muted', label: st.mute ? 'Unmute Audio' : 'Mute Audio', run: () => window.qazi.toggleMute() },
        { icon: 'more', label: 'Switch to Main Menu', run: () => setMenuMode(true) },
      ],
    };
  }
  // 11. Anywhere else on the pill (idle clock/eyes, date, empty tools bar)
  if (target.closest('#island')) {
    const items = [
      { icon: 'cmd', label: 'Command Bar', key: 'Ctrl+Alt+Space', tone: 'accent', run: () => openCmd() },
      { icon: 'pinshot', label: 'Pin Screenshot', key: 'Ctrl+Alt+P', run: () => window.qazi.action('pin') },
      { icon: 'qr', label: 'Scan QR Code', key: 'Ctrl+Alt+Q', run: () => window.qazi.action('qr') },
      { icon: 'scan', label: 'Grab Text (OCR)', key: 'Ctrl+Alt+T', run: () => window.qazi.action('ocr') },
      ...(st.canRecord ? [recRuns() ? { icon: 'rec', label: 'Stop recording', tone: 'danger', run: recStop } : { icon: 'rec', label: 'Record screen', run: recOpen }] : []),
      { icon: 'power', label: st.power.active ? 'Manage Shutdown Timer…' : 'Shutdown / Sleep Timer…', run: () => { st.holdUntil = Date.now() + 5000; setStack(true, 'power'); } },
      ...muteItems(),
      ...(st.mic.has ? [{ icon: st.mic.mute ? 'mic' : 'micoff', label: st.mic.mute ? 'Turn microphone on' : 'Mute microphone', key: 'Ctrl+Alt+M', run: toggleMic }] : []),
      'sep',
      { icon: 'cal', label: 'Calendar', sub: calendarSubItems() },
      { icon: 'drop', label: 'Theme', sub: themeSubItems() },
      { icon: 'eye', label: st.face === 'eyes' ? 'Resting pill: Eyes → Clock' : 'Resting pill: Clock → Eyes', run: () => window.qazi.setSetting('face', st.face === 'eyes' ? 'clock' : 'eyes') },
      ...toolbarPrefsItems(),
      'sep',
      { icon: 'gear', label: 'Settings', run: () => { st.holdUntil = Date.now() + 5000; setStack(true, 'settings'); } },
    ];
    if (st.pinsCount > 0) {
      items.splice(2, 0, { icon: 'close', label: `Close All Pins (${st.pinsCount})`, tone: 'danger', run: async () => { const n = await window.qazi.pinsCloseAll(); showHud('pinshot', 'Closed ' + n + ' pin' + (n === 1 ? '' : 's'), '', 1800, 'faded'); } });
    }
    return { keepView: cur === 'tools' ? 'tools' : null, items };
  }
  return null;
}

ctxMenu.addEventListener('mousedown', (e) => e.preventDefault());
ctxSub.addEventListener('mousedown', (e) => e.preventDefault());
document.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (st.tbDragging) return;
  const rb = e.target.closest('#rc-mic, #rc-snd, #rc-dir');
  if (rb) { recMenu({ 'rc-mic': 'mic', 'rc-snd': 'sound', 'rc-dir': 'dir' }[rb.id], e.clientX, e.clientY, 'rec'); return; }
  const built = buildContextMenu(e.target);
  if (built && built.items.length) openCtx(e.clientX, e.clientY, built.items, built.keepView);
  else closeCtx();
});
document.addEventListener('pointerdown', (e) => {
  if (st.ctxOpen && !e.target.closest('#ctx-menu, #ctx-sub')) closeCtx();
}, true);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && st.ctxOpen) { e.preventDefault(); closeCtx(); }
});

// Anything that cannot be undone takes two clicks: the first one only arms the button and says so.
function armed(btn, again, fn) {
  if (btn.classList.contains('sure')) {
    if (performance.now() - btn._armedAt < 400) return;
    btn.classList.remove('sure'); clearTimeout(btn._arm); fn(); return;
  }
  btn._armedAt = performance.now();
  const was = btn.innerHTML, title = btn.title;
  btn.classList.add('sure'); if (again) btn.textContent = again; btn.title = 'Click again to confirm';
  btn._arm = setTimeout(() => { btn.classList.remove('sure'); btn.innerHTML = was; btn.title = title; }, 3000);
}
function disarm(btn) { clearTimeout(btn._arm); btn.classList.remove('sure'); btn.title = ''; }

// ------------------------------------------------------------ notification stack
const rel = (ts) => {
  const m = Math.floor((Date.now() - ts) / 60000);
  return m < 1 ? 'now' : m < 60 ? m + 'm' : m < 1440 ? Math.floor(m / 60) + 'h' : Math.floor(m / 1440) + 'd';
};
// ---- things to do with held files: the results are new files next to the originals, and take their place here
const isPic = (p) => /\.(jpe?g|jfif|png|bmp|webp|gif|tiff?|hei[cf]|avif)$/i.test(p);
const kbText = (kb) => (kb >= 1024 ? kb / 1024 + ' MB' : kb + ' KB');
const sizeText = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');
let filesBusy = false;
async function doFiles(action, paths, kb) {
  if (filesBusy || !paths.length) return;
  filesBusy = true;
  showHud('wand', 'Working…', paths.length > 1 ? paths.length + ' files' : '', 120000, 'pop');
  const r = await window.qazi.filesDo(action, paths, kb);
  filesBusy = false;
  if (r.ok) {
    setShelf(r.shelf); st.heldHidden = false;
    showHud('check', r.count > 1 ? r.count + ' files ready' : r.name, sizeText(r.size) + (r.skipped ? ' · ' + r.skipped + ' skipped' : ''), 3000, 'green pop'); emote('happy', 1000);
  } else showHud('wand', 'Nothing made', r.why || '', 3000, 'faded');
}
function fileBar() {
  const all = st.shelf.map((f) => f.path), pics = all.filter(isPic);
  const bar = document.createElement('div'); bar.className = 'mutebar filebar';
  const l = document.createElement('span'); l.className = 'lbl'; l.innerHTML = svg('wand'); l.appendChild(document.createTextNode(pics.length ? (pics.length === 1 ? '1 picture' : pics.length + ' pictures') : all.length === 1 ? '1 file' : all.length + ' files')); bar.appendChild(l);
  const add = (text, title, fn) => { const b = document.createElement('button'); b.textContent = text; b.title = title; b.addEventListener('click', fn); bar.appendChild(b); };
  if (pics.length) {
    for (const kb of [200, 500, 1024]) add('<' + kbText(kb), 'Make every picture smaller than ' + kbText(kb), () => doFiles('small', pics, kb));
    add('JPG', 'Turn the pictures into JPG', () => doFiles('jpg', pics)); add('PNG', 'Turn the pictures into PNG', () => doFiles('png', pics));
    add('PDF', 'All pictures in one PDF, a page each', () => doFiles('pdf', pics));
  }
  add('Zip', 'Everything here in one zip', () => doFiles('zip', all));
  return bar;
}
$('#hd-do').addEventListener('click', () => { st.holdUntil = Date.now() + 3000; setStack(true, 'files'); });
function renderFiles() {
  disarm($('#stack-clear')); $('#stack-clear').textContent = 'Clear shelf';
  $('#stack-clear').classList.toggle('hidden', !st.shelf.length);
  if (!st.shelf.length) {
    const e = document.createElement('div'); e.className = 'row empty wide'; e.textContent = 'Drop files on the pill to hold them';
    stackList.appendChild(e); return;
  }
  stackList.appendChild(fileBar());
  st.shelf.forEach((f, i) => {
    const row = document.createElement('div'); row.className = 'row file'; row.dataset.path = f.path; row.style.setProperty('--i', Math.min(i, 6));
    row.draggable = true;
    const ic = document.createElement('div'); ic.className = 'ic plain';
    if (f.icon) ic.style.backgroundImage = `url(data:image/png;base64,${f.icon})`; else ic.innerHTML = svg('file');
    const box = document.createElement('span'); box.className = 'mqbox'; box.dir = 'ltr';       // as Explorer shows names: the ending stays at the end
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
  if (!$('#stack-clear').classList.contains('sure')) $('#stack-clear').textContent = 'Clear history';
  $('#stack-clear').classList.toggle('hidden', !loose);
  if (!st.clips.length) {
    const e = document.createElement('div'); e.className = 'row empty wide'; e.textContent = 'Whatever you copy shows up here';
    stackList.appendChild(e); return;
  }
  st.clips.forEach((c, i) => {
    const row = document.createElement('div'); row.className = 'row clip' + (c.pinned ? ' pinned' : ''); row.dataset.id = c.id; row.style.setProperty('--i', Math.min(i, 6));
    const pin = document.createElement('button'); pin.className = 'pin'; pin.title = c.pinned ? 'Unpin' : 'Pin (kept on top, and after a restart)'; pin.innerHTML = svg(c.pinned ? 'pinned' : 'pin');
    const box = document.createElement('span'); box.className = 'mqbox'; box.dir = 'auto';
    const mq = document.createElement('span'); mq.className = 'mq'; mq.textContent = c.preview + (c.len > c.preview.length + 20 ? '…' : '');
    box.appendChild(mq);
    const tm = document.createElement('span'); tm.className = 'tm dim';
    const x = document.createElement('button'); x.className = 'x'; x.title = 'Remove'; x.innerHTML = svg('close');
    if (c.kind === 'image') {       // a copied picture: thumbnail + pin-on-screen + OCR actions
      const im = document.createElement('img'); im.className = 'thumb'; im.src = 'data:image/png;base64,' + c.thumb; im.draggable = false;
      box.classList.add('dim'); tm.innerHTML = '';
      const ps = document.createElement('button'); ps.className = 'act'; ps.title = 'Pin image on screen'; ps.innerHTML = svg('pinshot');
      ps.addEventListener('click', (e) => { e.stopPropagation(); window.qazi.pinClipId(c.id); setStack(false); });
      const oc = document.createElement('button'); oc.className = 'act'; oc.title = 'Extract text (OCR)'; oc.innerHTML = svg('scan');
      oc.addEventListener('click', (e) => { e.stopPropagation(); window.qazi.ocrClipId(c.id); setStack(false); });
      row.append(pin, im, box, ps, oc, tm, x);
    } else {
      tm.textContent = c.len > 999 ? Math.round(c.len / 1000) + 'k' : c.len; tm.title = c.len + ' characters';
      row.append(pin, box, tm, x);
    }
    row.addEventListener('mouseenter', () => startMarquee(box));
    row.addEventListener('mouseleave', () => stopMarquee(box));
    row.addEventListener('click', () => { window.qazi.clipCopy(c.id); flash('Copied — paste with Ctrl+V'); });
    pin.addEventListener('click', (e) => { e.stopPropagation(); window.qazi.clipPin(c.id); });
    x.addEventListener('click', (e) => { e.stopPropagation(); const rm = () => window.qazi.clipRemove(c.id); if (c.pinned) armed(x, null, rm); else rm(); });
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
  const isPanel = ['settings', 'beam', 'mon', 'power', 'news'].includes(st.stackKind) || st.stackKind.startsWith('branch:') || (st.stackKind === 'notes' && st.remOpen) || (st.stackKind === 'vault' && !!st.vaultEdit);
  stackList.classList.toggle('panel', isPanel);
  if (st.stackKind !== 'vault' && st.stackKind !== 'notes' && st.stackKind !== 'notifs' && stackHead.dataset.kind) { stackHead.textContent = ''; stackHead.dataset.kind = ''; stackHead.classList.remove('on'); }
  if (st.stackKind === 'files') { renderFiles(); return; }
  if (st.stackKind === 'clips') { renderClips(); return; }
  if (st.stackKind === 'notes') { renderNotes(); return; }
  if (st.stackKind === 'vault') { renderVault(); return; }
  if (st.stackKind === 'settings') { renderSettings(); return; }
  if (st.stackKind === 'speedo') { renderSpeedo(); return; }
  if (st.stackKind === 'tour') { renderTour(); return; }
  if (st.stackKind === 'news') { renderNews(); return; }
  if (st.stackKind === 'beam') { renderBeam(); return; }
  if (st.stackKind === 'mon') { renderMon(); return; }
  if (st.stackKind === 'power') { renderPower(); return; }
  if (st.stackKind === 'cmd') { renderCmd(); return; }
  if (st.stackKind.startsWith('branch:')) { renderBranch(st.stackKind.slice(7)); return; }
  if (stackHead.dataset.kind !== 'notifs') { stackHead.dataset.kind = 'notifs'; stackHead.textContent = ''; stackHead.classList.add('on'); stackHead.appendChild(muteBar()); }
  if (!$('#stack-clear').classList.contains('sure')) $('#stack-clear').textContent = 'Clear all';
  $('#stack-clear').classList.toggle('hidden', !st.history.length);
  if (!st.history.length) {
    const e = document.createElement('div'); e.className = 'row empty'; e.textContent = 'No notifications';
    stackList.appendChild(e); return;
  }
  // Like a phone: one stack per app. A stack shows its newest line and how many are under it; a click opens
  // it, "Show less" folds it again. A single notification is just a row.
  const groups = new Map();
  for (const n of st.history) { const k = n.key || n.aumid || n.app || '?'; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(n); }
  let i = 0;
  const line = (n, extra) => {
    const row = document.createElement('div'); row.className = 'row' + (extra ? ' ' + extra : ''); row.dataset.notifId = n.id; row.style.setProperty('--i', Math.min(i++, 6));
    const ic = document.createElement('div'); ic.className = 'ic'; paintIcon(ic, n);
    const app = document.createElement('span'); app.className = 'app dim'; app.textContent = n.app || '';
    const box = document.createElement('span'); box.className = 'mqbox'; box.dir = 'auto';
    const mq = document.createElement('span'); mq.className = 'mq';
    if (n.title) { const b = document.createElement('b'); b.textContent = n.title; mq.appendChild(b); }
    mq.appendChild(document.createTextNode((n.title ? ' ' : '') + (n.body || '').replace(/\s+/g, ' ')));      // a real space: Persian letters join across elements without one
    box.appendChild(mq);
    const tm = document.createElement('span'); tm.className = 'tm dim'; tm.textContent = rel(n.ts);
    const x = document.createElement('button'); x.className = 'x'; x.innerHTML = svg('close');
    row.append(ic, app, box);
    if (n.otp) {
      const ob = document.createElement('button'); ob.className = 'otp-chip'; ob.title = 'Copy code ' + n.otp;
      ob.innerHTML = svg('copy') + '<span>' + n.otp + '</span>';
      ob.addEventListener('click', (e) => { e.stopPropagation(); copyOtpCode(n.otp); });
      row.appendChild(ob);
    }
    if (n.reply !== undefined && n.reply !== null && extra !== 'pile') {
      const rb = document.createElement('button'); rb.className = 'act'; rb.title = 'Reply'; rb.innerHTML = svg('reply');
      rb.addEventListener('click', (e) => { e.stopPropagation(); replyTo(n); });
      row.appendChild(rb);
    }
    row.append(tm, x);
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
      const { row, x, tm } = line(list[0], 'pile'); x.title = 'Dismiss all ' + list.length;
      const c = document.createElement('span'); c.className = 'count'; c.textContent = list.length; row.insertBefore(c, tm);
      row.addEventListener('click', () => { st.openGroups.add(k); const y = stackList.scrollTop; renderStack(); stackList.scrollTop = y; });
      x.addEventListener('click', (e) => { e.stopPropagation(); armed(x, null, dropAll); });
      stackList.appendChild(row);
    } else {
      const head = document.createElement('div'); head.className = 'row grouphead'; head.style.setProperty('--i', Math.min(i++, 6));
      const ic = document.createElement('div'); ic.className = 'ic'; paintIcon(ic, list[0]);
      const nm = document.createElement('b'); nm.textContent = list[0].app || 'Notifications';
      const less = document.createElement('button'); less.className = 'go'; less.textContent = 'Show less';
      const all = document.createElement('button'); all.className = 'go'; all.textContent = 'Clear';
      head.append(ic, nm, less, all);
      less.addEventListener('click', () => { st.openGroups.delete(k); const y = stackList.scrollTop; renderStack(); stackList.scrollTop = y; });
      all.addEventListener('click', () => armed(all, 'Sure?', () => { st.openGroups.delete(k); dropAll(); }));
      stackList.appendChild(head);
      list.forEach((n) => one(n, 'member'));
    }
  }
}
let freshT = 0;
function setStack(open, kind) {
  kind = kind || st.stackKind;
  if (st.stackOpen === open && (!open || kind === st.stackKind)) return;
  closeCtx();
  disarm($('#stack-clear'));
  if (st.stackOpen && (st.stackKind === 'vault' || st.stackKind === 'notes' || st.stackKind === 'settings')) releaseKeys(true);
  if (st.stackOpen && st.stackKind === 'cmd' && (!open || kind !== 'cmd')) { st.cmdMode = false; if (st.typing) closeTyping(false); }
  if (st.stackOpen && st.stackKind === 'notes' && (!open || kind !== 'notes')) { st.remOpen = false; st.remEdit = null; }
  if (st.stackOpen && st.stackKind === 'vault' && (!open || kind !== 'vault')) { st.vaultEdit = null; }
  if (open && kind === 'vault') { st.vaultQ = ''; st.vaultSel = 0; stackHead.dataset.kind = ''; }
  if (open && kind === 'notes') { stackHead.dataset.kind = ''; }
  if (st.stackOpen && st.stackKind === 'news') window.qazi.setSetting('newsSeen', NEWS);
  if (open && dripOn()) endNotif();
  if (st.stackOpen && st.stackKind === 'beam' && !(open && kind === 'beam')) beamClose();
  if (open && kind === 'beam') beamOpen();
  st.stackOpen = open;
  if (open) st.stackKind = kind;
  stackEl.classList.toggle('open', open);
  window.qazi.setMon(open && kind === 'mon');
  if (open && kind === 'speedo') loadLocations();
  if (open && kind === 'vault') window.qazi.vaultList().then(setVault);
  if (open && kind === 'power') window.qazi.powerStatus().then(applyPower);
  island.classList.remove('hover');
  if (open) {
    if (kind !== 'cmd') st.manual = 'tools';
    if (kind === 'notifs') { st.unseen = 0; st.missed = []; }
    renderStack();
    stackList.scrollTop = 0;
    stackEl.classList.add('fresh'); clearTimeout(freshT); freshT = setTimeout(() => stackEl.classList.remove('fresh'), 800);
  }
  syncToolStates();
  render();
}
function addHistory(n) {
  st.history = st.history.filter((h) => h.id !== n.id);
  st.history.push(n);
  st.history.sort((a, b) => b.ts - a.ts);
  if (st.history.length > 60) st.history.length = 60;
  if (st.stackOpen && st.stackKind === 'notifs') {
    const y = stackList.scrollTop, h = stackList.scrollHeight;
    renderStack();
    stackList.scrollTop = y > 4 ? y + (stackList.scrollHeight - h) : y;
  }
}
function dropHistory(id) {
  const before = st.history.length;
  st.history = st.history.filter((h) => h.id !== id);
  if (st.history.length !== before && st.stackOpen && st.stackKind === 'notifs') renderStack();
}
function onNotif(m) {
  const otpHit = st.otpDetect ? C.extractOtp(m.title, m.body, m.app) : null;
  const n = { id: String(m.id), aumid: m.aumid, app: m.app, title: m.title, body: m.body, icon: m.icon, ts: m.ts || Date.now(), key: m.key || m.aumid, pic: m.pic, reply: m.reply, otp: otpHit ? otpHit.code : '', long: !!otpHit, urgent: !!otpHit };     // a login code cannot wait
  if (!n.title && !n.body) return;
  noteApp(n);
  if (ruleOf(n).mode === 'off') return;    // the person does not want this app here at all
  addHistory(n);
  if (m.old) return;                       // it was already waiting in the notification center
  if (st.stackOpen && st.stackKind === 'notifs') { bump(); return; }    // the list is open: it simply appears on top
  st.unseen++; updateBadge();
  if (appMuted(n) && !n.urgent) return;
  showNotif(n);
}
$('#stack-clear').addEventListener('click', () => {
  const b = $('#stack-clear');
  if (st.stackKind === 'files') { window.qazi.shelfClear(); return; }       // only takes them off the shelf
  if (st.stackKind === 'clips') { armed(b, 'Clear history? Click again', () => window.qazi.clipsClear()); return; }       // pinned entries stay
  if (st.stackKind !== 'notifs') return;
  armed(b, 'Clear all ' + st.history.length + '? Click again', () => {
    st.history = []; st.unseen = 0; updateBadge(); renderStack();
    window.qazi.clearNotifs();
  });
});

// ------------------------------------------------------------ file shelf
// Drop files on the pill and they wait there (only their paths are remembered); drag them out again anywhere.
function setShelf(list) {
  const had = st.shelf.length;
  st.shelf = Array.isArray(list) ? list : [];
  const n = st.shelf.length;
  if (n > had || !n) st.heldHidden = false;      // a new file shows itself; an empty shelf has nothing to hide
  $('#t-shelf').classList.toggle('hidden', !n);
  shelfBadge.textContent = n > 9 ? '9+' : n; shelfBadge.classList.toggle('on', n > 0);
  const chip = $('#i-shelf');
  chip.innerHTML = n ? svg('tray') + '<b>' + n + '</b>' : '';
  // on the pill itself: up to five of them side by side (one alone also shows its name)
  const box = $('#hd-files'); box.textContent = '';
  st.shelf.slice(-5).forEach((f) => {
    const el = document.createElement('div'); el.className = 'hf'; el.dataset.path = f.path; el.draggable = true;
    el.title = f.name;
    const ic = document.createElement('span'); ic.className = 'ic';
    if (f.icon) ic.style.backgroundImage = `url(data:image/png;base64,${f.icon})`; else ic.innerHTML = svg('file');
    el.appendChild(ic);
    if (n === 1) { const nm = document.createElement('span'); nm.className = 'nm'; nm.dir = 'ltr'; nm.textContent = f.name; el.appendChild(nm); }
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
// the three dots put the held files away (like leaving the player for the menu); the shelf button brings them back
$('#hd-menu').addEventListener('click', () => { st.heldHidden = true; setStack(false); st.manual = 'tools'; render(); });
// the shelf button itself is a handle for everything on the shelf
$('#t-shelf').addEventListener('dragstart', (e) => { e.preventDefault(); window.qazi.shelfDrag(st.shelf.map((f) => f.path)); });

// ------------------------------------------------------------ media
const DEFAULT_PAL = ['#1f0e6b', '#33199a', '#4c2cbf'];     // dark violet night sky (deep enough that white text stays easy to read)
// Skins: animated surfaces the pill can wear. At rest they move slowly; with music they react to the sound.
const THEMES = {
  nebula: { name: 'Nebula', pal: ['#7a1fd1', '#c0269a', '#ff4f9a'] },
  crystal: { name: 'Sapphire', pal: ['#2b36d9', '#5a48f0', '#9a6bff'] },
  ember: { name: 'Ember', pal: ['#a8081d', '#dc1230', '#ff4a3d'] },
  reactor: { name: 'Reactor', pal: ['#2f8f12', '#6fd61f', '#b6ff3a'] },
  venom: { name: 'Venom', pal: ['#3a3d47', '#8a8f9c', '#e6eaf2'] },
  aurora: { name: 'Aurora', pal: ['#0f8f6a', '#22c7c0', '#7a5cff'] },
  neon: { name: 'Neon edge', pal: ['#7a55f0', '#22d3ee', '#ff4fd8'] },      // drawn by the stylesheet alone: a thin ring of colour turning around a black pill
  snow: { name: 'Snow', pal: ['#7eb8f0', '#b8dcff', '#eef7ff'] },          // obsidian pill crowned with a frosted snow ridge & gentle top-down snowfall
  cloud: { name: 'Storm cloud', pal: ['#7f93b3', '#b9c8e0', '#ffffff'] },
  water: { name: 'Water', pal: ['#0b5fd6', '#1aa6e8', '#5fe0e6'] },
  lava: { name: 'Lava', pal: ['#e02a0c', '#ff7a18', '#ffd24a'] },
  ice: { name: 'Ice', pal: ['#5aa9e6', '#9fd3f7', '#e9f6ff'] },
};
// Minimal themes are plain surfaces drawn by the stylesheet; the animated ones are the painted skins above.
const MINIMAL = { black: 'Black', graphite: 'Graphite', paper: 'Paper', sand: 'Sand', smoke: 'Smoke', hairline: 'Hairline', midnight: 'Midnight' };
const ANIMATED = ['nebula', 'crystal', 'ember', 'reactor', 'venom', 'aurora', 'neon', 'snow'];
const LIGHT = { paper: '#18181b', sand: '#3a2c1c' };      // light surfaces: the text and the bars on the pill turn to ink
const ALL_SKINS = [...Object.keys(MINIMAL), ...ANIMATED];
const themeName = (id) => MINIMAL[id] || (THEMES[id] ? THEMES[id].name : id);
const EYES = [['classic', 'Classic'], ['dots', 'Dots'], ['lines', 'Lines'], ['robot', 'Robot'], ['pixel', 'Pixel'], ['googly', 'Googly'], ['cat', 'Cat'], ['visor', 'Visor']];
const palette = DEFAULT_PAL;
let lookNow = null, lookDrawn = 'sky';
function applyPal() {       // the accent colours (glow, switches) follow whatever the pill is wearing
  const p = THEMES[lookNow] ? THEMES[lookNow].pal : st.skin === 'neon' ? THEMES.neon.pal : palette;
  const r = document.documentElement.style;
  r.setProperty('--c1', p[0]); r.setProperty('--c2', p[1]); r.setProperty('--c3', p[2]);
}
// The sky is always this violet, whatever the cover looks like (a cover's colours once turned it brown or gold).
function setArt(b64) {
  const arts = [$('#art'), $('#mini-art')];
  if (!b64) { for (const art of arts) { art.style.backgroundImage = ''; art.innerHTML = svg('note'); } return; }
  const url = `data:image/png;base64,${b64}`;
  const img = new Image();
  img.onload = () => { for (const art of arts) { art.style.backgroundImage = `url(${url})`; art.innerHTML = ''; } };
  img.onerror = () => setArt(null);
  img.src = url;
}
// Films and series are not "now playing" material: the player says so (kind), or it is a known video app.
const VIDEO_APPS = /vlc|mpv|mpc-hc|mpc-be|potplayer|kmplayer|smplayer|gomplayer|zunevideo|netflix|primevideo|disney|plex|kodi|stremio|filimo|namava|aparat/i;
function onMedia(m) {
  const was = st.media;
  if (!m.active) {
    st.media = { active: false, playing: false, title: '', artist: '', pos: 0, dur: 0, at: 0, key: '', video: false };
    setArt(null);
  } else {
    const justSeeked = Date.now() - (st.seekAt || 0) < 1500 && m.key === was.key;     // the player has not caught up yet
    st.media = { ...m, at: performance.now(), video: m.kind === 'Video' || VIDEO_APPS.test(m.app || '') };
    if (justSeeked) { st.media.pos = was.pos; st.media.at = was.at; }
    $('#m-title').textContent = m.title || 'Unknown title';
    if (!st.scrubbing) $('#m-artist').textContent = m.artist || '';
    if (musicOn()) {
      if (m.key !== was.key && m.playing && !st.menuMode) { st.revealUntil = st.announceUntil = Date.now() + 3000; if (was.key) bump(); }   // announce the new track
    }
    if (!m.playing && was.playing) st.pausedAt = Date.now();
  }
  const icon = st.media.playing ? 'pause' : 'play';
  setIcon($('#b-play'), icon); setIcon($('#t-play'), icon);
  $('#t-play').classList.toggle('hidden', !st.media.active);
  $('#t-track').classList.toggle('hidden', !(st.menuMode && musicOn()));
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
$('#b-more').addEventListener('click', () => setMenuMode(true));
$('#t-track').addEventListener('click', () => { setStack(false); setMenuMode(false); });
setArt(null);

// ------------------------------------------------------------ volume HUD (scroll on the pill, or any system volume change)
function paintVol() {
  $('#v-fill').style.width = (st.mute ? 0 : st.vol) + '%';
  $('#v-num').textContent = st.mute ? '0' : st.vol;
  const ic = st.mute || st.vol === 0 ? 'muted' : 'volume';
  setIcon($('#v-icon'), ic);
}
views.vol.addEventListener('click', () => { st.volUntil = Date.now() + 1500; window.qazi.toggleMute(); });
// The pill is the source of truth while scrolling: steps are applied locally at once, sent to Windows at most
// ~16 times a second, and Windows' own (late) reports are ignored until the wheel has rested.
let wheelAcc = 0, volSendT = 0;
island.addEventListener('wheel', (e) => {
  e.preventDefault();
  wheelAcc += e.deltaY;
  const steps = Math.trunc(wheelAcc / 50);          // one mouse notch = 2%, touchpads glide in 1% steps
  if (!steps) return;
  wheelAcc -= steps * 50;
  st.vol = clamp(st.vol - steps, 0, 100); st.mute = false;
  st.volLocalAt = Date.now(); st.volUntil = Date.now() + 1300;
  paintVol(); render();
  if (!volSendT) volSendT = setTimeout(() => { volSendT = 0; window.qazi.setVolume(st.vol / 100); }, 60);
}, { passive: false });

window.qazi.onHelper((m) => {
  if (m.t === 'media') { if (!st.freezeMedia) onMedia(m); }
  else if (m.t === 'thumb') { if (m.key === st.media.key || !st.media.key) setArt(m.data); }
  else if (m.t === 'notif') onNotif(m);
  else if (m.t === 'notifGone') dropHistory(String(m.id));
  else if (m.t === 'cover') {
    const was = st.full; st.covered = !!m.covered; st.full = !!m.full; render();
    if (was && !st.full) catchUp();
  }
  else if (m.t === 'bt') {
    if (!st.deviceAlerts) return;
    const audio = /bud|pod|head|ear|speaker|sound|audio|jbl|sony|bose|beats|wh-|wf-|anker|jabra/i.test(m.name);
    showHud(audio ? 'headphones' : 'bluetooth', m.name, m.on ? 'Connected' : 'Disconnected', 2600, m.on ? 'blue pop' : 'faded', { ambient: true, news: true });
  }
  else if (m.t === 'update') {
    st.update = m.version; syncToolStates();
    showNotif({ app: 'Update', title: 'Version ' + m.version + ' is ready', body: 'click to install now (it also installs by itself when you step away)', action: 'update', long: true });
    if (st.stackOpen && st.stackKind === 'settings') renderStack();
  }
  else if (m.t === 'access') { const no = m.notif === false; if (no !== !!st.noNotifs) { st.noNotifs = no; if (st.stackOpen && st.stackKind === 'settings' && setTab === 'alerts') renderStack(); } }
  else if (m.t === 'updated') setTimeout(() => { if (!newsDue) showNotif({ app: 'Update', title: 'Peeky was updated to ' + m.version, body: "click to see what's new", action: 'whatsnew', version: m.version, long: true }); }, 3000);
  else if (m.t === 'net') {
    const was = st.net; st.net = { online: !!m.online, vpn: m.vpn || '', proxy: !!m.proxy }; paintStatus();
    if (m.first) return;
    const quietly = { ambient: true, news: true };
    if (was.online !== st.net.online) showHud(st.net.online ? 'wifi' : 'wifioff', 'Internet', st.net.online ? 'Back online' : 'No connection', 2800, st.net.online ? 'green pop' : 'red pop', quietly);
    else if (was.vpn !== st.net.vpn) showHud('shield', 'VPN', st.net.vpn ? 'On · ' + st.net.vpn : 'Off', 2600, st.net.vpn ? 'green pop' : 'faded', quietly);
    else if (was.proxy !== st.net.proxy) showHud('shield', 'Proxy', st.net.proxy ? 'On' : 'Off', 2200, st.net.proxy ? 'green pop' : 'faded', quietly);
  }
  else if (m.t === 'sensors') {
    const was = st.sensors; st.sensors = { mic: (m.mic || []).filter((x) => !/^peeky/i.test(x)), cam: m.cam || [] }; paintStatus();      // its own recording is no news
    if (st.sensors.cam.length && !was.cam.length) showHud('cam', 'Camera', 'in use · ' + st.sensors.cam[0], 2600, 'green pop', { ambient: true, news: true });
    else if (st.sensors.mic.length && !was.mic.length) showHud('mic', 'Microphone', 'in use · ' + st.sensors.mic[0] + (st.mic.has && !st.mic.mute ? ' · click to mute' : ''), 3200, 'amber pop', { ambient: true, news: true, act: st.mic.has && !st.mic.mute ? toggleMic : null });
    paintMic();
  }
  else if (m.t === 'mic') { st.mic = { has: !!m.has, mute: !!m.mute }; paintMic(); }
  else if (m.t === 'vol') {
    if (Date.now() - st.volLocalAt < 1000) return;       // echo of our own scrolling
    const v = Math.round(m.level * 100);
    const changed = v !== st.vol || m.mute !== st.mute;
    st.vol = v; st.mute = !!m.mute; paintVol();
    if (st.volSeen && changed && !(st.hideVideo && st.full)) { st.volUntil = Date.now() + 1300; render(); }
    st.volSeen = true;
  }
});

// ---- the microphone, off for every program at once (a call on any app), and it is always visible that it is off
// ---- the screen recorder. The pill is left out of the video, so its buttons and notifications can stay in sight.
const recView = views.rec, recRuns = () => ['on', 'paused', 'saving'].includes(st.rec.mode);
let recT = 0;
const recTime = () => { const r = st.rec, s = Math.floor((r.ms + (r.mode === 'on' && r.live ? performance.now() - r.at : 0)) / 1000), h = Math.floor(s / 3600); return (h ? h + ':' + pad(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ':' + pad(s % 60); };
const REC_SRC = { mic: ['#rc-mic', 'Microphone', 'recMic', 'recMicDev', 'mic', 'micoff'], sound: ['#rc-snd', "Computer's sound", 'recSound', 'recSoundDev', 'volume', 'muted'] };
// why the microphone brings nothing: what is said, what a click does about it
const REC_NOTES = {
  off: ['Microphone is off', 'click to turn it on', () => toggleMic()],
  denied: ['Windows blocks the microphone', 'click to open the setting', () => window.qazi.action('micprivacy')],
  asking: ['Windows asks about the microphone', 'answer its question', () => window.qazi.action('micprivacy')],
  none: ['No microphone found', 'click to choose one', () => recMenu('mic')],
  silent: ['No sound from the microphone', 'click to choose another', () => recMenu('mic')],
};
function paintRec() {
  const r = st.rec, note = r.mode === 'setup' && REC_NOTES[r.note], l = $('#rc-label'); recView.dataset.mode = r.mode;
  l.textContent = note ? note[0] : r.mode === 'setup' ? 'Record screen' : r.mode === 'count' ? r.n : r.mode === 'saving' ? 'Saving…' : recTime();
  l.classList.toggle('warn', !!note); l.title = note ? note[1] : '';
  for (const k of ['mic', 'sound']) {
    const [sel, what, , , icon, off] = REC_SRC[k], el = $(sel), d = r[k + 'Dev'];
    el.classList.toggle('off', !r[k]); setIcon(el, r[k] ? icon : off);
    el.title = what + (d ? ' (' + d.name + ')' : '') + (r[k] ? ': recorded, click to leave it out' : ': not recorded, click to add it') + '. Right-click to choose the device';
  }
  $('#rc-dir').title = 'Open the folder of the recordings. Right-click to choose another';
  setIcon($('#rc-pause'), r.mode === 'paused' ? 'play' : 'pause'); $('#rc-pause').title = r.mode === 'paused' ? 'Go on' : 'Pause';
  $('#rc-go').title = r.mode === 'setup' ? 'Start in 3 seconds' : 'Stop and save';
  setIcon($('#rc-x'), r.mode === 'setup' ? 'close' : 'more'); $('#rc-x').title = r.mode === 'setup' ? 'Close' : 'Menu (the recording goes on)';
}
function recMode(mode) { if (st.rec.mode !== mode) { st.rec.mode = mode; syncToolStates(); } paintRec(); recListen(); render(); }
// What the two switches hear, live: they fill up with it, also before anything is recorded. A microphone that gives
// nothing at all (a capture card, one that is switched off on its own body) is said then, not found out afterwards.
let recEar = '';
const recFresh = () => { const r = st.rec; r.since = performance.now(); r.heard = false; r.note = ''; };
function recListen() {
  const r = st.rec;
  if (r.mode === 'setup' && (st.hover || st.ctxOpen)) r.earUntil = Date.now() + 15000;      // a card that was left open does not keep the microphone open
  const want = (r.mode === 'count' || (r.mode === 'setup' && Date.now() < r.earUntil)) && (r.mic || r.sound) ? r.mic + ' ' + r.sound : '';
  if (want === recEar) return;
  if (!recEar) recFresh();
  recEar = want; window.qazi.rec(want ? 'listen' : 'hush', r.sound, r.mic);
  if (!want && !recRuns()) for (const k in REC_SRC) $(REC_SRC[k][0]).style.setProperty('--lv', 0);
}
window.qazi.onRecLevel((m) => {
  const r = st.rec; if (!r.mode || r.mode === 'saving') return;
  for (const k in REC_SRC) $(REC_SRC[k][0]).style.setProperty('--lv', typeof m[k] === 'number' ? clamp((m[k] + 56) / 46, 0, 1).toFixed(2) : 0);
  if (m.mic > -100 && performance.now() - r.since > 500) r.heard = true;      // not the last breath of the device before it
  const note = !r.mic || r.heard ? '' : REC_NOTES[m.mic] ? m.mic : performance.now() - r.since < (r.mode === 'on' ? 9000 : 5000) ? r.note : st.mic.mute ? 'off' : 'silent';
  if (note === r.note) return;
  r.note = note; paintRec(); render();
  if (note && r.mode === 'on') showHud('micoff', REC_NOTES[note][0], REC_NOTES[note][1], 5000, 'amber pop', { act: REC_NOTES[note][2] });
});
// right-click on a switch: which device it records; on the folder: which one it is
async function recMenu(k, x, y, view) {
  const r = st.rec, more = ['sep', { icon: 'gear', label: 'Recorder settings…', run: openRecSettings }];
  let items = [{ icon: 'folder', label: 'Open the folder', run: () => window.qazi.recPlace('open') }, { icon: 'edit', label: 'Choose another folder…', run: () => window.qazi.recPlace('pick') }, ...more];
  if (k !== 'dir') {
    const [, what, key, devKey, icon] = REC_SRC[k], list = ((await window.qazi.recDevices()) || {})[k] || [], now = r[k + 'Dev'];
    const item = (on, label, hint, d) => ({ icon: on ? 'check' : icon, label, key: hint, tone: on ? 'accent' : '', run: () => {
      r[k + 'Dev'] = d; window.qazi.setSetting(devKey, d);
      if (k === 'mic') recFresh();
      if (r[k]) { paintRec(); render(); } else if (view === 'rec') recSwitch(k, key);
    } });
    items = [{ header: what }, item(!now, 'Same as Windows', '', null), 'sep', ...list.map((d) => item(!!now && now.id === d.id, d.name, d.usual ? 'default' : '', { id: d.id, name: d.name }))];
    if (now && !list.some((d) => d.id === now.id)) items.push(item(true, now.name, 'not there', now));
    if (view === 'rec') items.push(...more);
  }
  if (x === undefined || view === 'rec') { const b = island.getBoundingClientRect(); x = x === undefined ? b.left + b.width / 2 - 120 : x - 30; y = b.bottom + 8; view = 'rec'; }      // under the pill: the switches stay in sight and show what they hear
  openCtx(x, y, items, view, true);
}
function openRecSettings() { setTab = 'rec'; st.holdUntil = st.revealUntil = Date.now() + 8000; setStack(true, 'settings'); renderStack(); }
function recOpen() {
  if (!st.canRecord) return;
  setStack(false); st.manual = null;
  if (!st.rec.mode) { st.rec.ms = 0; st.rec.earUntil = Date.now() + 15000; recMode('setup'); window.qazi.rec('ready'); } else render();
  st.stickUntil = Date.now() + 5000;
}
function recCount(n) {
  clearTimeout(recT);
  if (n === 0) { recStart(); return; }
  st.rec.n = n; recMode('count');
  const l = $('#rc-label'); l.style.animation = 'none'; void l.offsetWidth; l.style.animation = '';
  recT = setTimeout(() => recCount(n - 1), 1000);
}
// the recorder gets ready while the numbers run, so it begins the moment they end; the time runs only once it says so
async function recBegin() {
  recCount(3);
  if (!(await window.qazi.rec('start', st.rec.sound, st.rec.mic))) { clearTimeout(recT); recMode(''); showHud('rec', 'Could not start', '', 2600, 'red'); }
}
function recStart() {
  const r = st.rec; r.ms = 0; r.live = false; recMode('on'); window.qazi.rec('sound', r.sound, r.mic); window.qazi.rec('go');
  if (!r.heard) recFresh();      // still nothing from the microphone some seconds into it: that is said, also if it was said before
  if (st.recHide) st.stickUntil = st.holdUntil = 0;
}
function recSwitch(k, key) {
  st.rec[k] = !st.rec[k]; window.qazi.setSetting(key, st.rec[k]);
  if (k === 'mic') recFresh();
  if (recRuns()) window.qazi.rec('sound', st.rec.sound, st.rec.mic);
  paintRec(); recListen(); render();
}
$('#rc-snd').addEventListener('click', () => recSwitch('sound', 'recSound'));
$('#rc-mic').addEventListener('click', () => recSwitch('mic', 'recMic'));
$('#rc-dir').addEventListener('click', () => window.qazi.recPlace('open'));
$('#rc-label').addEventListener('click', () => { const n = st.rec.mode === 'setup' && REC_NOTES[st.rec.note]; if (n) n[2](); });
$('#rc-pause').addEventListener('click', () => window.qazi.rec(st.rec.mode === 'paused' ? 'resume' : 'pause'));
$('#rc-go').addEventListener('click', (e) => { e.stopPropagation(); if (st.rec.mode === 'setup') recBegin(); else recStop(); });
$('#rc-x').addEventListener('click', () => { if (st.rec.mode === 'setup') { recMode(''); return; } st.manual = 'tools'; st.enteredAt = 0; render(); });
recView.addEventListener('click', () => { if (st.rec.mode === 'count') { clearTimeout(recT); window.qazi.rec('stop'); recMode('setup'); } });      // a click calls the countdown off
function recStop() { if (st.rec.mode === 'on' || st.rec.mode === 'paused') { st.rec.ms += st.rec.mode === 'on' && st.rec.live ? performance.now() - st.rec.at : 0; recMode('saving'); window.qazi.rec('stop'); } }
setInterval(() => { if (st.rec.mode === 'on') $('#rc-label').textContent = recTime(); else if (st.rec.mode) recListen(); }, 250);
window.qazi.onRec((m) => {
  if (m.state === 'off') return;      // called off during the countdown
  if (m.state === 'done') {
    recMode(''); setShelf(m.shelf); if (m.kept) st.heldHidden = false;
    st.rec.ms = m.ms;
    showHud('check', m.why ? 'Stopped: ' + m.why : 'Video saved', recTime() + ' · ' + sizeText(m.size) + (m.kept ? '' : ' · click to show it'), 4000, m.why ? 'amber pop' : 'green pop', { act: () => window.qazi.recPlace('last') }); emote('happy', 1200);
    if (m.kept && !st.settings.recHint) setTimeout(() => {      // the first one that waits on the pill: say once that it need not
      if (!st.shelf.some((f) => f.path === m.path)) return;
      showNotif({ app: 'Tip', glyph: 'folder', title: 'Your video waits here', body: 'Settings can save it to the folder only', action: 'recset', long: true });
      window.qazi.setSetting('recHint', true);
    }, 4300);
  } else if (m.state === 'failed') { clearTimeout(recT); recMode(''); showHud('rec', 'Could not record', m.why || '', 5000, 'red'); }
  else if (!(st.rec.mode === 'saving' && m.state !== 'saving')) { st.rec.ms = m.ms; st.rec.at = performance.now(); st.rec.live = true; recMode(m.state); }
});

function paintMic() {
  const on = st.mic.has && st.mic.mute;
  const chip = $('#i-mic'); if (chip.dataset.on !== String(on)) { chip.dataset.on = String(on); chip.innerHTML = on ? svg('micoff') : ''; }
  const b = $('#t-mic'); setIcon(b, on ? 'micoff' : 'mic'); b.classList.toggle('cut', on); b.title = on ? 'Microphone is off: click to turn it on (Ctrl+Alt+M)' : 'Mute the microphone for every program (Ctrl+Alt+M)';
  b.classList.toggle('hidden', !on && !st.sensors.mic.length);
  paintStatus(); render();
}
async function toggleMic() {
  if (!st.mic.has) { showHud('micoff', 'No microphone', '', 1800, 'faded'); return; }
  const now = await window.qazi.setMic(!st.mic.mute);
  if (now === null) { showHud('mic', 'Could not reach the microphone', '', 2200, 'red'); return; }
  st.mic.mute = now; paintMic();
  showHud(now ? 'micoff' : 'mic', now ? 'Microphone is off' : 'Microphone is on', now ? 'for every program' : '', 2000, now ? 'red pop' : 'green pop');
}
$('#i-mic').addEventListener('click', (e) => { e.stopPropagation(); toggleMic(); });
window.qazi.onLayout((r) => { showHud('keyb', r.title, r.text, r.ok ? 1900 : 2600, r.ok ? 'green pop' : 'faded'); });

// Small standing signs: a dot in the corner of the pill while the microphone (amber) or the camera (green) is in
// use or the internet is gone (red), and a word in the menu while a VPN or proxy is on.
function paintStatus() {
  const d = $('#dots'), s = st.sensors, n = st.net;
  d.innerHTML = (s.cam.length ? '<i class="cam"></i>' : '') + (st.mic.has && st.mic.mute ? '<i class="mic cut"></i>' : s.mic.length ? '<i class="mic"></i>' : '') + (n.online ? '' : '<i class="off"></i>');
  d.title = [s.cam.length ? 'Camera: ' + s.cam.join(', ') : '', s.mic.length ? 'Microphone: ' + s.mic.join(', ') : '', n.online ? '' : 'No internet'].filter(Boolean).join(' · ');
  const tn = $('#t-net');
  tn.textContent = !n.online ? 'Offline' : n.vpn ? 'VPN' : n.proxy ? 'Proxy' : '';
  tn.title = n.vpn ? 'VPN: ' + n.vpn : n.proxy ? 'A system proxy is on' : '';
  tn.className = 'tag' + (!n.online ? ' bad' : '');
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
const SKY_W = 720, SKY_H = 42;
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
// the night sky: the cover's colours, soft lights, stars, a shooting star on a strong beat
function paintSky(g, t, dt, x0, x1, W, A) {
  const grad = g.createLinearGradient(x0, 0, x1, SKY_H);
  grad.addColorStop(0, palette[0]); grad.addColorStop(0.55, palette[1]); grad.addColorStop(1, palette[2]);
  g.globalAlpha = A * clamp(0.8 + bass * 0.2, 0, 1); g.fillStyle = grad; g.fillRect(x0, 0, W, SKY_H);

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

// ---- skins. Liquid camo: a dark surface with thin bright veins that drifts steadily to one side; the louder the
// music, the more of it floods with colour. It is a small field of numbers (one per 2x2 pixels) blown up smoothly.
const FW = SKY_W / 2, FH = SKY_H / 2;
const fcan = document.createElement('canvas'); fcan.width = FW; fcan.height = FH;
const fctx = fcan.getContext('2d'), fimg = fctx.createImageData(FW, FH);
const LIQ = {
  reactor: { bg: [3, 5, 4], lo: [36, 140, 10], hi: [165, 255, 55], spec: [235, 255, 200], thr: 0.8, speed: 1 },
  ember: { bg: [12, 2, 4], lo: [150, 8, 22], hi: [255, 52, 40], spec: [255, 200, 170], thr: 0.78, speed: 1 },
  crystal: { bg: [9, 8, 46], lo: [44, 48, 205], hi: [140, 105, 255], spec: [236, 232, 255], thr: 0.45, speed: 0.8 },
  venom: { bg: [0, 0, 1], lo: [14, 15, 19], hi: [38, 41, 50], spec: [150, 156, 170], thr: 0.62, speed: 0.55 },
};
function paintLiquid(g, t, x0, x1, W, A, P) {
  const d = fimg.data, tt = t * 0.0006 * P.speed, scroll = t * 0.021 * P.speed;
  const c0 = Math.max(0, Math.floor(x0 / 2) - 1), c1 = Math.min(FW, Math.ceil(x1 / 2) + 1);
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
      d[i + 3] = 255;
    }
  }
  fctx.putImageData(fimg, 0, 0);
  g.globalAlpha = A; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(fcan, 0, 0, FW, FH, 0, 0, SKY_W, SKY_H);
}
const PAINT = {
  sky: paintSky,
  // a dark galaxy: clouds of magenta and violet drifting over black, a few stars
  nebula(g, t, dt, x0, x1, W, A) {
    g.globalAlpha = A; g.fillStyle = '#08030f'; g.fillRect(x0, 0, W, SKY_H);
    g.globalCompositeOperation = 'lighter';
    const C = ['255,45,150', '130,60,255', '60,80,230', '255,90,200', '170,40,220'];
    for (let i = 0; i < 5; i++) {
      const v = (levels[2 + i * 4] + levels[3 + i * 4]) / 2;
      const span = W + 120, cx = x0 - 60 + ((((i * 0.2 * span - t * 0.012 * (1 + i * 0.13)) % span) + span) % span);     // all drifting the same way
      const cy = SKY_H / 2 + Math.cos(t * 0.0006 + i * 2.3) * 10, rad = 26 + v * 40 + (i % 2) * 10;
      const rg = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
      rg.addColorStop(0, `rgba(${C[i]},${clamp(0.34 + v * 0.36, 0, 0.6).toFixed(3)})`); rg.addColorStop(1, `rgba(${C[i]},0)`);
      g.globalAlpha = A; g.fillStyle = rg; g.fillRect(cx - rad, 0, rad * 2, SKY_H);
    }
    drawStars(g, t, dt, x0, x1, W, A * 0.8, 2);
  },
  // northern lights: curtains of green, teal and violet hanging over a night sky; each column rises with its slice of the sound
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
  // winter snow: sleek dark obsidian pill with a cool frost sheen along the top rim
  snow(g, t, dt, x0, x1, W, A) {
    const bg = g.createLinearGradient(0, 0, 0, SKY_H);
    bg.addColorStop(0, '#090d16'); bg.addColorStop(0.45, '#06080f'); bg.addColorStop(1, '#040509');
    g.globalAlpha = A; g.fillStyle = bg; g.fillRect(x0, 0, W, SKY_H);
    const frost = g.createLinearGradient(0, 0, 0, 10);
    frost.addColorStop(0, `rgba(210,235,255,${(0.16 + energy * 0.1).toFixed(3)})`);
    frost.addColorStop(1, 'rgba(210,235,255,0)');
    g.fillStyle = frost; g.fillRect(x0, 0, W, 10);
    if (energy > 0.02) {
      g.globalCompositeOperation = 'lighter';
      const rg = g.createRadialGradient(x0 + W * (0.5 + 0.25 * Math.sin(t * 0.0007)), 0, 0, x0 + W * 0.5, 0, W * 0.45);
      rg.addColorStop(0, `rgba(175,220,255,${clamp(energy * 0.22, 0, 0.2).toFixed(3)})`);
      rg.addColorStop(1, 'rgba(175,220,255,0)');
      g.fillStyle = rg; g.fillRect(x0, 0, W, SKY_H);
    }
  },
};
for (const k of Object.keys(LIQ)) PAINT[k] = (g, t, dt, x0, x1, W, A) => paintLiquid(g, t, x0, x1, W, A, LIQ[k]);

// ---- scenes: skins that are a small picture of something rather than a pattern
const bandAt = (x, x0, W) => levels[clamp(Math.floor((x - x0) / W * NB), 0, NB - 1)];
let storm = 0, strike = 0;                  // the cloud: 0 = white fair-weather cloud, 1 = thundercloud; flash = lightning just struck
const cloudRGB = () => [244, 247, 251].map((v, i) => Math.round(clamp(v + ([50, 56, 68][i] - v) * storm + strike * 95 * storm, 0, 255)));
// a white cloud; when music plays it darkens into a thundercloud (the puffs, rain and lightning are drawn by drawCloud)
PAINT.cloud = (g, t, dt, x0, x1, W, A) => {
  g.globalAlpha = A; g.fillStyle = `rgb(${cloudRGB()})`; g.fillRect(x0, 0, W, SKY_H);
  for (let i = 0; i < 5; i++) {        // soft light and shade drifting through it
    const span = W + 100, cx = x0 - 50 + ((((i * 0.2 * span - t * 0.009 * (1 + i * 0.17)) % span) + span) % span), cy = 8 + (i % 3) * 10, rad = 22 + (i % 2) * 12;
    const dark = i % 2 === 1, rg = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
    const col = dark ? '20,26,40' : '255,255,255', a = dark ? 0.06 + storm * 0.3 : 0.5 - storm * 0.42;
    rg.addColorStop(0, `rgba(${col},${a.toFixed(3)})`); rg.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = rg; g.fillRect(cx - rad, 0, rad * 2, SKY_H);
  }
  if (strike > 0.02) { g.globalAlpha = A * strike * 0.6; g.fillStyle = '#e4eeff'; g.fillRect(x0, 0, W, SKY_H); }
};
// Water, lava and ice change the body itself (see drawBody / drawIce); inside, the pill is painted to match.
const SCENE = {
  water: { stops: [[0.05, '#3bb6f6'], [0.46, '#0f5cc9'], [1, '#0b49b8']], wob: 1.7, r: 4.6, len: 15, every: 1500, g: 520 },
  lava: { stops: [[0.08, '#190503'], [0.3, '#4c1005'], [0.44, '#e24a0e'], [0.6, '#ff9a1e'], [1, '#ffd24a']], wob: 1.2, r: 5.2, len: 11, every: 2400, g: 210 },
};
const ICE = [[0.08, '#f4fbff'], [0.44, '#b9def8'], [0.62, '#8fc8f0'], [1, '#e6f5ff']];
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
  const H = island.clientHeight || SKY_H, R = H / 2, top = 8, flat = Math.max(0, W - 2 * R), L = 2 * flat + 2 * Math.PI * R;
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
  const g = gooG, W = island.clientWidth, H = island.clientHeight || SKY_H, cx = goo.width / 2;
  g.clearRect(0, 0, goo.width, goo.height);
  g.fillStyle = '#000';
  // the outline itself is a slow wave all the way round, so no straight edge is left however wide the pill is
  const L = 2 * Math.max(0, W - H) + Math.PI * H;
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
const FX_W = 780, FX_H = 120;
const fx = $('#fx'), fxG = fx.getContext('2d');
function sizeFx() {
  const dpr = window.devicePixelRatio || 1;
  fx.width = Math.round(FX_W * dpr); fx.height = Math.round(FX_H * dpr);
  fxG.setTransform(dpr, 0, 0, dpr, 0, 0);
}
sizeFx(); window.addEventListener('resize', sizeFx);
const puffs = Array.from({ length: 52 }, () => [Math.random(), Math.random(), Math.random() * 6.283]);
const drops = Array.from({ length: 26 }, () => ({ x: Math.random(), y: Math.random(), v: 0.9 + Math.random() * 0.8 }));
const bolts = [];
let cloudOn = false, lastBolt = 0;
function drawCloud(t, dt, on, live) {
  if (!on) {
    if (cloudOn) { cloudOn = false; storm = 0; strike = 0; gooG.clearRect(0, 0, goo.width, goo.height); fxG.clearRect(0, 0, FX_W, FX_H); goo.style.opacity = 0; document.body.classList.remove('daylight', 'cloud'); }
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
  const f = fxG; f.clearRect(0, 0, FX_W, FX_H);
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
  if (!key) { if (bodyOn) { bodyOn = null; gooG.clearRect(0, 0, goo.width, goo.height); fxG.clearRect(0, 0, FX_W, FX_H); goo.style.opacity = 0; embers.length = 0; } return; }
  if (bodyOn !== key) { bodyOn = key; goo.style.opacity = 1; for (const d of drips) { d.phase = 0; d.at = t + Math.random() * 1500; } }
  const P = SCENE[key], g = gooG, f = fxG, W = island.clientWidth, cx = goo.width / 2;
  g.clearRect(0, 0, goo.width, goo.height); f.clearRect(0, 0, FX_W, FX_H);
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
  if (!on) { if (iceOn) { iceOn = false; fxG.clearRect(0, 0, FX_W, FX_H); document.body.classList.remove('daylight'); } return; }
  if (!iceOn) { iceOn = true; document.body.classList.add('daylight'); }
  const f = fxG, W = island.clientWidth, cx = FX_W / 2, x0 = cx - W / 2;
  f.clearRect(0, 0, FX_W, FX_H);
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
// Snow: dark obsidian pill crowned with a frosted undulating snow ridge along its top edge,
// plus delicate snowflakes drifting gently from top to bottom (vanishes completely when tucked).
const snowFlakes = Array.from({ length: 52 }, (_, i) => ({
  u: Math.random() - 0.5,
  y: Math.random() * FX_H,
  vy: 15 + Math.random() * 22,
  r: 0.65 + Math.random() * 1.15,
  ph: Math.random() * 6.283,
  swaySp: 0.7 + Math.random() * 1.3,
  swayAmp: 3 + Math.random() * 8,
  a: 0.42 + Math.random() * 0.52,
  star: i % 6 === 0,
  cool: i % 3 === 0,
}));
let snowOn = false;
function drawSnow(t, dt, on, live) {
  if (!on) {
    if (snowOn) { snowOn = false; fxG.clearRect(0, 0, FX_W, FX_H); document.body.classList.remove('snow'); }
    return;
  }
  if (!snowOn) { snowOn = true; document.body.classList.add('snow'); }
  const f = fxG;
  f.clearRect(0, 0, FX_W, FX_H);
  const fr = fx.getBoundingClientRect(), ir = island.getBoundingClientRect();
  const W = ir.width || island.clientWidth, H = ir.height || island.clientHeight || SKY_H;
  const x0 = ir.left - fr.left, top = ir.top - fr.top, cx = x0 + W / 2, R = H / 2;
  const vis = clamp(skyA * 1.15, 0, 1) * clamp((top + 10) / 16, 0, 1);
  if (vis <= 0.01) return;

  // 1. Frosted snowcap ridge resting right along the upper border & rounded shoulders of the pill
  const xL = x0 + R * 0.36, xR = x0 + W - R * 0.36, ridgeW = Math.max(8, xR - xL);
  const steps = clamp(Math.ceil(ridgeW / 3), 16, 220);
  const edgeY = (x) => {
    if (x < x0 + R) { const dx = (x0 + R) - x; return top + R - Math.sqrt(Math.max(0, R * R - dx * dx)); }
    if (x > x0 + W - R) { const dx = x - (x0 + W - R); return top + R - Math.sqrt(Math.max(0, R * R - dx * dx)); }
    return top;
  };
  const topPts = [];
  f.save();
  f.globalAlpha = vis * 0.96;
  f.beginPath();
  for (let i = 0; i <= steps; i++) {
    const u = i / steps, x = xL + u * ridgeW, ey = edgeY(x);
    const taper = Math.pow(Math.sin(u * Math.PI), 0.45);
    const wave = 2.45 + 0.62 * Math.sin(x * 0.048 + 0.7) + 0.42 * Math.sin(x * 0.115 + 2.1) + 0.22 * Math.cos(x * 0.22 - 0.5);
    const y = ey - wave * taper;
    topPts.push([x, y]);
    if (i === 0) f.moveTo(x, y); else f.lineTo(x, y);
  }
  for (let i = steps; i >= 0; i--) {
    const u = i / steps, x = xL + u * ridgeW, ey = edgeY(x);
    const taper = Math.pow(Math.sin(u * Math.PI), 0.45);
    const over = (0.65 + 0.32 * Math.sin(x * 0.08 + 1.2)) * taper;
    f.lineTo(x, ey + over);
  }
  f.closePath();
  const rg = f.createLinearGradient(0, top - 4.2, 0, top + 2.4);
  rg.addColorStop(0, '#ffffff');
  rg.addColorStop(0.55, '#e4f2ff');
  rg.addColorStop(1, '#a9d0f6');
  f.fillStyle = rg;
  f.shadowColor = 'rgba(185,224,255,0.55)';
  f.shadowBlur = 4.5;
  f.fill();
  f.shadowBlur = 0;
  f.beginPath();
  for (let i = 0; i < topPts.length; i++) {
    if (i === 0) f.moveTo(topPts[i][0], topPts[i][1]); else f.lineTo(topPts[i][0], topPts[i][1]);
  }
  f.strokeStyle = 'rgba(255,255,255,0.9)';
  f.lineWidth = 0.75;
  f.stroke();
  f.restore();

  // 2. Gentle snowfall drifting strictly top-to-bottom across and below the pill
  const span = W + 68;
  const n = clamp(Math.round(span / 14), 16, snowFlakes.length);
  const boost = live ? 1 + energy * 1.4 : 1;
  for (let i = 0; i < n; i++) {
    const s = snowFlakes[i];
    s.y += s.vy * dt * boost;
    if (s.y > FX_H + 3) {
      s.y = -2 - Math.random() * 8;
      s.u = Math.random() - 0.5;
    }
    const sway = Math.sin(t * 0.0012 * s.swaySp + s.ph) * s.swayAmp;
    const x = cx + s.u * span + sway;
    const vFade = clamp(s.y / 9, 0, 1) * clamp((FX_H - s.y) / 38, 0, 1);
    const hFade = clamp((0.52 - Math.abs(s.u)) / 0.12, 0, 1);
    const overPill = x > x0 + 4 && x < x0 + W - 4 && s.y > top + 3 && s.y < top + H - 2;
    const tw = 0.72 + 0.28 * Math.sin(t * 0.0024 * s.swaySp + s.ph * 2);
    const a = vis * s.a * vFade * hFade * tw * (overPill ? 0.52 : 1);
    if (a < 0.02) continue;
    f.globalAlpha = a;
    f.fillStyle = s.cool ? '#d4ebff' : '#ffffff';
    if (s.star) sparkle(f, x, s.y, s.r * (live ? 1.9 + bass * 0.9 : 1.9));
    else { f.beginPath(); f.arc(x, s.y, s.r, 0, 6.283); f.fill(); }
  }
  f.globalAlpha = 1;
}
// whichever of these the current skin needs; the rest are switched off first so two never share the canvas
let aura = null;
function drawAura(t, dt, live) {
  const want = !st.tucked && ((lookNow === 'snow' && skyA > 0.12) || (skyA > 0.5 && ['venom', 'cloud', 'water', 'lava', 'ice'].includes(lookNow))) ? lookNow : null;
  if (want !== aura) {
    drawGoo(t, 0, false); drawCloud(t, 0, false); drawBody(t, 0, null); drawIce(t, 0, false); drawSnow(t, 0, false);
    aura = want;
    document.body.classList.toggle('scene', !!(want && want !== 'snow'));
    document.body.classList.toggle('venom', want === 'venom');
  }
  if (want === 'venom') drawGoo(t, dt, true, live);
  else if (want === 'snow') drawSnow(t, dt, true, live);
  else if (want === 'cloud') drawCloud(t, dt, true, live);
  else if (want === 'ice') drawIce(t, dt, true, live);
  else if (want) drawBody(t, dt, want, live);
}
stopAuraNow = () => drawAura(performance.now(), 0, false);
let dimA = 1;
function drawLook(t, dt, live) {
  const g = skyG;
  g.clearRect(0, 0, SKY_W, SKY_H);
  if (skyA < 0.01) return;
  // behind a row of buttons or a line of text the skin steps back, so everything stays easy to read
  const want = cur === 'idle' || ['snow', 'cloud', 'water', 'lava', 'ice'].includes(lookDrawn) ? 1 : cur === 'media' || cur === 'mini' || cur === 'held' ? 0.72 : lookDrawn === 'sky' ? 0.8 : 0.55;
  dimA += (want - dimA) * 0.18;
  const W = island.clientWidth, x0 = (SKY_W - W) / 2;
  (PAINT[lookDrawn] || paintSky)(g, t, dt, x0, x0 + W, W, skyA * dimA * (live || ['snow', 'cloud', 'water', 'lava', 'ice'].includes(lookDrawn) ? 1 : 0.9));
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
}
const barsC = $('#bars'), barsG = barsC.getContext('2d'), miniBarsC = $('#mini-bars');
let idleFrames = 0, lastT = 0, lastPaint = 0;
// The animation loop asks for the next frame only as soon as it is needed: every screen refresh while something
// moves, a few times a second while the pill rests or is tucked away, so an idle pill does not wake the web view.
function frame(t) {
  const wait = frameBody(t);
  if (wait > 0) setTimeout(() => requestAnimationFrame(frame), wait); else requestAnimationFrame(frame);
}
function frameBody(t) {
  const playing = st.media.playing && musicOn();
  const plain = st.skin in MINIMAL || st.skin === 'neon';      // nothing to paint at rest (the neon ring is pure CSS)
  const nightly = st.skin === 'black' || st.skin === 'neon';
  const look = !plain ? st.skin : nightly && playing && st.visuals && st.react ? 'sky' : null;      // one theme for everything; plain black gets the night sky while music plays
  if (look !== lookNow) {
    if (look && lookNow) skyA = Math.min(skyA, 0.2);       // one skin gives way to another: fade the new one in
    lookNow = look; applyPal();
  }
  if (look) lookDrawn = look;
  skyA += ((look ? 1 : 0) - skyA) * 0.07;
  island.classList.toggle('sky', skyA > 0.4);
  paintSeek();
  if (st.tucked) { drawAura(t, 0, false); lastT = t; return 160; }
  if (!playing && energy < 0.004) {
    if (skyA < 0.01) {
      if (idleFrames++ === 2) { drawAura(t, 0, false); glow.style.opacity = 0; skyG.clearRect(0, 0, SKY_W, SKY_H); barsG.clearRect(0, 0, barsC.width, barsC.height); }
      lastT = t;
      return 200;
    }
    const gap = (aura ? 24 : 50) - (t - lastPaint);
    if (gap > 0) return Math.max(4, gap);       // a resting skin moves slowly: about 20 frames a second is plenty
  }
  idleFrames = 0;
  const dt = Math.min(0.05, (t - lastT) / 1000); lastT = t; lastPaint = t;
  sampleLevels(t, playing);

  glow.style.opacity = playing && st.react && (!aura || aura === 'lava') ? (skyA * clamp(0.1 + bass * 0.34, 0, 0.42)).toFixed(3) : 0;
  glow.style.transform = `scale(${(1 + bass * 0.1).toFixed(3)}, ${(1 + bass * 0.45).toFixed(3)})`;
  if (st.react) { drawLook(t, dt, playing); drawAura(t, dt, playing); }
  else {            // the theme stays calm: for a moment the painters see silence
    const keep = levels.slice(), b = bass, bs = bassSlow, e = energy;
    levels.fill(0); bass = 0; bassSlow = 0; energy = 0;
    drawLook(t, dt, false); drawAura(t, dt, false);
    levels.set(keep); bass = b; bassSlow = bs; energy = e;
  }

  if (cur === 'media' || cur === 'mini') {
    const c = cur === 'media' ? barsC : miniBarsC, barsG = c.getContext('2d');
    const w = c.width, h = c.height, n = 5, bw = 6, gap = 5, x0 = (w - (n * bw + (n - 1) * gap)) / 2;
    barsG.clearRect(0, 0, w, h);
    barsG.fillStyle = LIGHT[st.skin] || (document.body.classList.contains('daylight') ? '#18222f' : '#fff');
    for (let i = 0; i < n; i++) {
      const v = clamp(levels[1 + i * 4] * 1.5, 0.14, 1), bh = v * (h - 4);
      barsG.beginPath(); barsG.roundRect(x0 + i * (bw + gap), (h - bh) / 2, bw, bh, 3); barsG.fill();
    }
  }
}
requestAnimationFrame(frame);

// ------------------------------------------------------------ track position + scrubbing
// A hairline along the bottom of the pill shows where the track is. Bring the cursor to that edge and it
// thickens into a scrubber: click or drag to jump (only for players that allow it).
const seekEl = $('#seek'), fmtT = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ':' + pad(s % 60); };
let scrubRatio = 0, artistText = '';
const mediaPos = () => { const m = st.media; return clamp(m.pos + (m.playing ? performance.now() - m.at : 0), 0, m.dur || 0); };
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
  st.scrubbing = true; seekEl.classList.add('scrub');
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
  st.scrubbing = false; seekEl.classList.remove('scrub');
  $('#m-artist').textContent = st.media.artist || artistText || '';
  if (apply && st.media.dur > 0) {
    const ms = Math.round(scrubRatio * st.media.dur);
    st.media.pos = ms; st.media.at = performance.now(); st.seekAt = Date.now();   // show it at once; the player confirms shortly
    window.qazi.seek(ms);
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
const fQamariFa = new Intl.DateTimeFormat('fa-IR-u-ca-islamic-umalqura', { day: 'numeric', month: 'long' });
const parts = (f, d) => Object.fromEntries(f.formatToParts(d).map((p) => [p.type, p.value]));
const CALENDARS = ['gregorian', 'shamsi', 'shamsi-fa', 'qamari', 'both'];
function dateText(d) {
  const wk = fWeek.format(d), g = fGreg.format(d);
  const sp = parts(fShamsi, d), sh = sp.day + ' ' + sp.month;
  if (st.calendar === 'shamsi') return wk + ', ' + sh;
  if (st.calendar === 'shamsi-fa') { const p = parts(fShamsiFa, d); return p.weekday + ' ' + p.day + ' ' + p.month; }
  if (st.calendar === 'qamari') { const p = parts(fQamariFa, d); return p.day + ' ' + p.month; }
  if (st.calendar === 'both') return g + ' · ' + sh;
  return wk + ', ' + g;
}
$('#t-date').addEventListener('click', () => {
  st.calendar = CALENDARS[(CALENDARS.indexOf(st.calendar) + 1) % CALENDARS.length];
  window.qazi.setCalendar(st.calendar); tick(); render();
});
const mmss = (ms) => { const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600); return (h ? h + ':' : '') + pad(Math.floor(s % 3600 / 60)) + ':' + pad(s % 60); };
function paintIdlePower() {
  const el = $('#i-power');
  if (!st.power.active) { el.innerHTML = ''; el.classList.remove('urgent'); return; }
  const left = Math.max(0, st.power.endMs ? st.power.endMs - Date.now() : st.power.leftMs);
  el.innerHTML = svg('power') + '<span>' + mmss(left) + '</span>';
  el.classList.toggle('urgent', left <= 60000);
}
$('#i-power').addEventListener('click', (e) => {
  e.stopPropagation();
  st.holdUntil = Date.now() + 5000;
  setStack(true, 'power');
});
// while themes are picked the pill shows its face, not the menu: a click on it closes Settings
views.idle.addEventListener('click', () => { if (st.stackOpen && st.stackKind === 'settings') setStack(false); });
function tick() {
  const d = new Date(), hm = pad(d.getHours()) + ':' + pad(d.getMinutes());
  const left = timer.running ? Math.max(0, timer.endAt - Date.now()) : timer.left;
  if (timer.running && left <= 0) {
    timer.running = false; timer.left = 0; timer.done = true;
    beep(); showNotif({ app: 'Timer', title: 'Time is up', body: '', urgent: true });
  }
  const it = $('#i-time');
  it.textContent = timer.running ? mmss(left) : hm;
  it.classList.toggle('count', timer.running);
  views.idle.classList.toggle('faceon', st.face === 'eyes' && !timer.running);
  checkQuiet();
  paintIdlePower();
  $('#t-time').textContent = hm;
  const dt = dateText(d), td = $('#t-date');
  if (td.textContent !== dt) td.textContent = dt;
  $('#tm-time').textContent = mmss(left);
  $('#tm-time').classList.toggle('done', timer.done);
  $('#m-timer').textContent = $('#mini-timer').textContent = timer.running ? mmss(left) : '';
  views.media.classList.toggle('timing', timer.running);
  views.mini.classList.toggle('timing', timer.running);
  setIcon($('#tm-start'), timer.running ? 'pause' : 'play');
}
let tickN = 0;
setInterval(() => { if (timer.running || timer.done || st.power.active || ++tickN % 5 === 0) tick(); }, 200);      // the clock needs a look once a second; a running timer five times

if (navigator.getBattery) {
  navigator.getBattery().then((b) => {
    let warned = false;
    b.addEventListener('chargingchange', () => {       // charger plugged in / pulled out
      if (!st.deviceAlerts) return;
      const pct = Math.round(b.level * 100) + '%';
      if (b.charging) showHud('bolt', 'Charging', pct, 2600, 'green pop', { ambient: true, news: true }); else showHud('plug', 'On battery', pct, 2400, 'faded', { ambient: true, news: true });
    });
    const paint = () => {
      const pct = Math.round(b.level * 100);
      // desktops report a permanently full, charging battery — don't show that
      $('#t-bat').textContent = b.charging && pct === 100 ? '' : pct + '%' + (b.charging ? ' ⚡' : '');
      if (!b.charging && b.level <= 0.15 && !warned) { warned = true; showNotif({ app: 'Battery', title: 'Low battery', body: pct + '% left — plug in your charger', urgent: true }); }
      if (b.charging) warned = false;
    };
    paint(); b.addEventListener('levelchange', paint); b.addEventListener('chargingchange', paint);
  }).catch(() => {});
}

// ------------------------------------------------------------ tools
function runTool(a) {
  if (a === 'inbox') { setStack(!(st.stackOpen && st.stackKind === 'notifs'), 'notifs'); return; }
  if (a === 'shelf') {
    if (st.heldHidden) { st.heldHidden = false; setStack(false); st.manual = null; render(); return; }      // back to the files on the pill
    setStack(!(st.stackOpen && st.stackKind === 'files'), 'files'); return;
  }
  if (a === 'mic') { toggleMic(); return; }
  if (a === 'rec') { recOpen(); return; }
  if (a === 'mon') { setStack(!(st.stackOpen && st.stackKind === 'mon'), 'mon'); return; }
  if (a === 'timer') { setStack(false); st.manual = 'timer'; st.stickUntil = Date.now() + 5000; render(); return; }      // the pill shrinks away from the pointer: wait for it
  if (a === 'settings') { setStack(!(st.stackOpen && st.stackKind === 'settings'), 'settings'); return; }
  if (a === 'notes') { setStack(!(st.stackOpen && st.stackKind === 'notes'), 'notes'); return; }
  if (a === 'beam') { setStack(!(st.stackOpen && st.stackKind === 'beam'), 'beam'); return; }
  if (a === 'vault') { setStack(!(st.stackOpen && st.stackKind === 'vault'), 'vault'); return; }
  if (a === 'clips') { setStack(!(st.stackOpen && st.stackKind === 'clips'), 'clips'); return; }
  if (a === 'speedo') { setStack(!(st.stackOpen && st.stackKind === 'speedo'), 'speedo'); return; }
  if (a === 'power') { setStack(!(st.stackOpen && st.stackKind === 'power'), 'power'); return; }
  if (a === 'cmd') { if (st.cmdMode) closeCmd(true); else openCmd(); return; }
  if (a === 'ocr' || a === 'pin' || a === 'qr' || a === 'screenshot') { setStack(false); window.qazi.action(a); return; }
  window.qazi.action(a);
}
$$('[data-act]').forEach((b) => b.addEventListener('click', () => runTool(b.dataset.act)));

// ------------------------------------------------------------ timer
function beep() {
  if (recHears()) return;
  try {
    const ctx = new AudioContext();
    [0, 0.22, 0.44, 0.9, 1.12, 1.34].forEach((t, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = i % 3 === 2 ? 1175 : 880;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.18);
      o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.2);
    });
    setTimeout(() => ctx.close(), 2500);
  } catch { /* no audio device */ }
}
function nudge(dir) {
  if (timer.running) { timer.endAt = Math.max(Date.now() + 1000, timer.endAt + dir * 60000); return; }
  const min = Math.round(timer.left / 60000);
  const step = (dir > 0 ? min >= 10 : min > 10) ? 5 : 1;
  timer.left = clamp(min + dir * step, 1, 180) * 60000; timer.done = false;
}
$('#tm-minus').addEventListener('click', () => { nudge(-1); tick(); });
$('#tm-plus').addEventListener('click', () => { nudge(1); tick(); });
$('#tm-start').addEventListener('click', () => {
  if (timer.running) { timer.left = Math.max(0, timer.endAt - Date.now()); timer.running = false; }
  else { if (timer.left <= 0) timer.left = 25 * 60000; timer.done = false; timer.endAt = Date.now() + timer.left; timer.running = true; }
  tick(); render();
});
$('#tm-reset').addEventListener('click', () => { timer.running = false; timer.done = false; timer.left = 25 * 60000; tick(); render(); });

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
  if (st.cmdMode) {
    if (v === null) { closeCmd(true); return; }
    const item = st.cmdList[st.cmdSel];
    if (item) runCmdItem(item);
    else closeCmd(true);
    return;
  }
  if (!askDone) return;
  const d = askDone; askDone = null;
  if (v === null || !askKeep) closeTyping(true);
  d(v);
}
inText.addEventListener('input', () => {
  if (!st.cmdMode) return;
  st.cmdQ = inText.value;
  st.cmdSel = 0;
  updateCmd();
});
inText.addEventListener('keydown', (e) => {
  if (st.cmdMode && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
    e.preventDefault();
    if (!st.cmdList.length) return;
    st.cmdSel = clamp(st.cmdSel + (e.key === 'ArrowDown' ? 1 : -1), 0, st.cmdList.length - 1);
    markCmdSel();
    return;
  }
  if (e.key === 'Enter') { e.preventDefault(); if (!(e.repeat && st.cmdMode)) answer(inText.value); }
  else if (e.key === 'Escape') { e.preventDefault(); answer(null); }
});
$('#in-ok').addEventListener('click', () => answer(inText.value));
$('#in-cancel').addEventListener('click', () => answer(null));
// clicking somewhere else puts the field away (without pulling the focus back) — or, for the password steps,
// leaves it waiting on the pill
window.addEventListener('blur', () => {
  closeCtx();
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
  if (st.cmdMode) { closeCmd(false); return; }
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
  if (st.keys && q && st.stackOpen && st.stackKind === 'vault' && !st.vaultEdit && document.activeElement !== q) q.focus();
});
// buttons and command rows under the pill never take the focus away from an active text field
stackEl.addEventListener('mousedown', (e) => { if (e.target.closest('button, .row.cmd')) e.preventDefault(); });
function releaseKeys(restore) {
  if (!st.keys) return;
  st.keys = false;
  if (!st.typing) window.qazi.setTyping(false, !!restore);
}

// ------------------------------------------------------------ Mini Command Bar (Ctrl+Alt+Space)
// Live calculator, Shamsi/Qamari/Gregorian date converter, shutdown & timer commands, system actions,
// and unified search across Notes, Clipboard History, and Passwords.
function openCmd() {
  if (askDone) { const d = askDone; askDone = null; d(null); }
  st.cmdMode = true; st.cmdQ = ''; st.cmdSel = 0; askKeep = false; askStay = false; askAt = Date.now();
  setIcon($('#in-icon'), 'cmd');
  inText.type = 'text';
  inText.placeholder = 'Search, calculate or type a command…';
  inText.value = '';
  $('#in-hint').textContent = '↵';
  st.keys = false; st.typing = true;
  if (st.parked) setParked(false);
  setStack(true, 'cmd');
  updateCmd();
  syncMouse(); render();
  window.qazi.setTyping(true).then(() => setTimeout(() => { if (st.cmdMode) inText.focus(); }, 90));
}
function closeCmd(restore) {
  if (!st.cmdMode) return;
  st.cmdMode = false; st.cmdQ = ''; st.cmdList = [];
  closeTyping(restore);
  if (st.stackOpen && st.stackKind === 'cmd') setStack(false);
}
function startCountdown(secs) {
  timer.left = clamp(secs * 1000, 1000, 12 * 3600000);
  timer.endAt = Date.now() + timer.left;
  timer.running = true; timer.done = false;
  tick(); render();
  showHud('timer', 'Timer started', mmss(timer.left), 2000, 'pop');
}
function fmtClockAt(secs) {
  const d = new Date(Date.now() + secs * 1000);
  return pad(d.getHours()) + ':' + pad(d.getMinutes());
}
function buildCmdList(raw) {
  const q = (raw || '').trim(), qn = C.faDigits(q), ql = qn.toLowerCase();
  const out = [];
  const push = (it) => out.push(it);

  // 1. Live math calculation
  if (qn && qn.length <= 80 && /^[\d\s+\-*/().,%^×÷=]+$/.test(qn) && /[+\-*/^×÷%]/.test(qn)) {
    const v = calc(qn.replace(/^=/, ''));
    if (v !== null) {
      const ans = String(Math.round(v * 1e8) / 1e8);
      const pretty = Number(ans).toLocaleString('en', { maximumFractionDigits: 8 });
      push({ icon: 'calc', title: '= ' + pretty, sub: 'Copy result', tag: 'Calc', tagCls: 'calc', hint: '= ' + pretty, run: () => { window.qazi.copy(ans); showHud('calc', '= ' + pretty, 'copied', 2000, 'green pop'); } });
    }
  }

  // 2. Shutdown / Sleep / Restart timer commands (EN + FA)
  const pwrRe = /^(?:(shutdown|poweroff|off|خاموش(?:\s*شدن)?|خاموشی)|(sleep|خواب)|(restart|reboot|ریستارت|ری‌استارت))\s+(.+)$/i;
  const pm = pwrRe.exec(qn);
  if (pm) {
    const act = pm[2] ? 'sleep' : pm[3] ? 'restart' : 'shutdown';
    const label = act === 'sleep' ? 'Sleep' : act === 'restart' ? 'Restart' : 'Shutdown';
    const arg = pm[4].trim();
    if (/^(cancel|stop|off|لغو|توقف|کنسل)$/i.test(arg)) {
      push({ icon: 'power', title: 'Cancel scheduled power timer', sub: 'Stops the countdown', tag: 'Power', tagCls: 'pwr', run: () => { window.qazi.powerCancel(); showHud('power', 'Cancelled', 'power timer stopped', 2000, 'faded'); } });
    } else {
      const secs = C.parseDurationSeconds(arg);
      if (secs >= 10) {
        push({ icon: 'power', title: `${label} in ${mmss(secs * 1000)}`, sub: `at ${fmtClockAt(secs)}`, tag: 'Power', tagCls: 'pwr', hint: fmtClockAt(secs), run: () => { window.qazi.powerSchedule(act, secs); showHud('power', label + ' scheduled', 'at ' + fmtClockAt(secs), 2400, 'red pop'); } });
      }
    }
  }
  if (/^(?:لغو\s*خاموش|cancel\s*shutdown|stop\s*shutdown)/i.test(qn) && st.power.active) {
    push({ icon: 'power', title: 'Cancel scheduled ' + st.power.action, sub: 'Stops the countdown now', tag: 'Power', tagCls: 'pwr', run: () => { window.qazi.powerCancel(); showHud('power', 'Cancelled', '', 1800, 'faded'); } });
  }

  // 3. Quick Timer: "t 15m", "timer 25", "تایمر 10 دقیقه"
  const tm = /^(?:t|timer|تایمر)\s+(.+)$/i.exec(qn);
  if (tm) {
    const secs = C.parseDurationSeconds(tm[1]);
    if (secs >= 5) {
      push({ icon: 'timer', title: 'Start timer ' + mmss(secs * 1000), sub: 'Countdown on pill', tag: 'Timer', hint: mmss(secs * 1000), run: () => startCountdown(secs) });
    }
  }

  // 3b. Mute alerts: "mute 45m", "quiet 1h", "سکوت ۴۵ دقیقه", "mute off"
  const qm = /^(?:mute|quiet|dnd|silence|سکوت|بی\s*صدا|بی\u200cصدا|ناتیف|اعلان)\s+(.+)$/i.exec(qn);
  if (qm) {
    const secs = C.parseDurationSeconds(qm[1]);
    if (quiet() && /^(off|stop|cancel|on|لغو|روشن|تمام)$/i.test(qm[1].trim())) push({ icon: 'bell', title: 'Turn alerts on', sub: 'Muted ' + untilText(st.quietUntil), tag: 'Alerts', run: () => muteAlerts(0) });
    else if (secs >= 60 && secs <= 86400) push({ icon: 'belloff', title: 'Mute alerts ' + untilText(Date.now() + secs * 1000), sub: 'Codes, timers and reminders still show', tag: 'Alerts', run: () => muteAlerts(Date.now() + secs * 1000) });
  }

  // 4. Quick Note / Reminder: "n ...", "note ...", "یادداشت ...", "یادآور ..."
  const nm = /^(?:n|note|rem|remind|یادداشت|یادآور)\s+(.+)$/i.exec(qn);
  if (nm) {
    const r = C.parseReminder(nm[1]);
    push({
      icon: r.at ? 'bell' : 'jot',
      title: r.at ? 'Remind ' + fmtWhen(r.at) : 'Save note',
      sub: r.text,
      tag: r.at ? 'Remind' : 'Note',
      tagCls: r.at ? 'cal' : '',
      run: async () => { setNotes(await window.qazi.noteSave(null, r.text, r.at)); showHud(r.at ? 'bell' : 'jot', r.at ? 'Reminder ' + fmtWhen(r.at) : 'Noted', r.text, 2200, 'pop'); emote('happy', 1100); },
    });
  }

  // 5. Volume command: "vol 60" / "ولوم 40"
  const vm = /^(?:vol|volume|ولوم|صدا)\s+(\d{1,3})%?$/i.exec(qn);
  if (vm) {
    const pct = clamp(Number(vm[1]), 0, 100);
    push({ icon: 'volume', title: 'Set volume to ' + pct + '%', sub: 'System audio', tag: 'Audio', run: () => { st.vol = pct; st.mute = false; window.qazi.setVolume(pct / 100); showHud('volume', 'Volume ' + pct + '%', '', 1500); } });
  }

  // 6. Direct URL open
  if (/^https?:\/\/[^\s"<>]+$/i.test(qn)) {
    push({ icon: 'link', title: 'Open URL', sub: qn, tag: 'Web', run: () => window.qazi.openUrl(qn) });
  }

  // 7. Live Date conversion (Shamsi / Qamari / Gregorian, including past dates) & direct natural reminder
  if (qn && !nm && !pm && !tm) {
    const r = C.parseReminder(qn, new Date(), { allowPast: true });
    if (r.cal && r.at && !r.hasText) {
      const dt = new Date(r.at);
      const [sy, sm, sd] = C.dateToCal(dt, 'shamsi');
      const [qy, qm, qd] = C.dateToCal(dt, 'qamari');
      const gStr = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
      const sStr = `${sd} ${C.SHAMSI_FA[sm - 1]} ${sy}`;
      const qStr = `${qd} ${C.QAMARI_FA[qm - 1]} ${qy}`;
      const ans = r.cal === 'gregorian' ? `${sStr} · ${qStr}` : r.cal === 'shamsi' ? `${gStr} · ${qStr}` : `${sStr} · ${gStr}`;
      push({ icon: 'cal', title: ans, sub: 'Click / Enter to copy', tag: 'Date', tagCls: 'cal', hint: ans, run: () => { window.qazi.copy(ans); showHud('cal', 'Date copied', ans, 2400, 'green pop'); } });
    } else if (r.hasText && r.at > Date.now()) {
      push({
        icon: 'bell',
        title: 'Remind ' + fmtWhen(r.at),
        sub: r.text,
        tag: 'Remind',
        tagCls: 'cal',
        hint: fmtWhen(r.at),
        run: async () => { setNotes(await window.qazi.noteSave(null, r.text, r.at)); showHud('bell', 'Reminder ' + fmtWhen(r.at), r.text, 2400, 'green pop'); emote('happy', 1100); },
      });
    }
  }

  // 8. Built-in quick actions
  const ACTIONS = [
    { id: 'pin', icon: 'pinshot', title: 'Pin Screenshot', sub: 'Float a screen region on top (Ctrl+Alt+P)', keys: 'pin screenshot پین اسکرین شات snipaste', tag: 'Tool', noRestore: true, run: () => window.qazi.action('pin') },
    { id: 'pinclip', icon: 'pinshot', title: 'Pin Clipboard Image', sub: 'Float the copied image on screen', keys: 'pin clip clipboard image پین عکس کلیپ', tag: 'Tool', noRestore: true, run: async () => { if (!(await window.qazi.pinClip())) showHud('pinshot', 'No image on clipboard', '', 2000, 'faded'); } },
    { id: 'qr', icon: 'qr', title: 'Scan QR Code', sub: 'Drag a box around a QR code (Ctrl+Alt+Q)', keys: 'qr scan barcode کیوآر اسکن کد', tag: 'Tool', noRestore: true, run: () => window.qazi.action('qr') },
    { id: 'ocr', icon: 'scan', title: 'Grab Text (OCR)', sub: 'English & Persian screen text (Ctrl+Alt+T)', keys: 'ocr text grab متن خواندن', tag: 'Tool', noRestore: true, run: () => window.qazi.action('ocr') },
    { id: 'power', icon: 'power', title: st.power.active ? 'Manage Shutdown Timer' : 'Shutdown / Sleep Timer', sub: st.power.active ? 'Active countdown — click to cancel' : 'Schedule PC shutdown, sleep or restart', keys: 'shutdown power timer sleep restart خاموش خاموشی خواب', tag: 'Power', tagCls: 'pwr', noRestore: true, run: () => { st.holdUntil = Date.now() + 5000; setStack(true, 'power'); } },
    { id: 'rem', icon: 'cal', title: 'Set Shamsi / Qamari Reminder', sub: 'Pick exact date and time', keys: 'reminder shamsi qamari hijri date یادآور شمسی قمری تاریخ', tag: 'Date', tagCls: 'cal', noRestore: true, run: () => { st.remOpen = true; st.remEdit = null; st.holdUntil = Date.now() + 8000; setStack(true, 'notes'); } },
    { id: 'shot', icon: 'shot', title: 'Screenshot', sub: 'Windows Snipping Tool', keys: 'screenshot snip اسکرین شات', tag: 'Tool', noRestore: true, run: () => window.qazi.action('screenshot') },
    { id: 'beam', icon: 'phone', title: 'Phone Transfer (Beam)', sub: 'Send files & text with your phone', keys: 'beam phone qr wifi گوشی انتقال فایل', tag: 'Tool', noRestore: true, run: () => { st.holdUntil = Date.now() + 5000; setStack(true, 'beam'); } },
    { id: 'mon', icon: 'pulse', title: 'System Monitor', sub: 'CPU, RAM, disk, GPU & network', keys: 'monitor cpu ram gpu network سیستم پردازنده رم', tag: 'Tool', noRestore: true, run: () => { st.holdUntil = Date.now() + 5000; setStack(true, 'mon'); } },
    { id: 'vault', icon: 'key', title: 'Passwords (Vault)', sub: 'Search or generate passwords', keys: 'vault password key رمز پسورد', tag: 'Tool', noRestore: true, run: () => { st.holdUntil = Date.now() + 5000; setStack(true, 'vault'); } },
    { id: 'clips', icon: 'clipboard', title: 'Clipboard History', sub: 'Recent text & images', keys: 'clipboard history clips کلیپ بورد کپی', tag: 'Tool', noRestore: true, run: () => { st.holdUntil = Date.now() + 5000; setStack(true, 'clips'); } },
    { id: 'notes', icon: 'jot', title: 'Quick Notes', sub: 'Notes & reminders', keys: 'notes یادداشت', tag: 'Tool', noRestore: true, run: () => { st.holdUntil = Date.now() + 5000; setStack(true, 'notes'); } },
    { id: 'toolbar', icon: 'branch', title: 'Customize Toolbar', sub: 'Drag & drop icons, branches and hidden items', keys: 'toolbar customize branch folder icons نوار ابزار شاخه کاستوم آیکون', tag: 'Prefs', noRestore: true, run: () => { setTab = 'toolbar'; st.holdUntil = Date.now() + 8000; setStack(true, 'settings'); } },
    { id: 'settings', icon: 'gear', title: 'Settings', sub: 'Themes, alerts, shortcuts & toolbar', keys: 'settings preferences تنظیمات', tag: 'Prefs', noRestore: true, run: () => { st.holdUntil = Date.now() + 5000; setStack(true, 'settings'); } },
    { id: 'lock', icon: 'lock', title: 'Lock PC', sub: 'Lock Windows screen now', keys: 'lock screen قفل سیستم', tag: 'Power', tagCls: 'pwr', noRestore: true, run: () => window.qazi.powerNow('lock') },
    { id: 'sleepnow', icon: 'moon', title: 'Sleep PC Now', sub: 'Put computer to sleep immediately', keys: 'sleep suspend خواب الان', tag: 'Power', tagCls: 'pwr', noRestore: true, run: () => window.qazi.powerNow('sleep') },
    quiet()
      ? { id: 'alerts', icon: 'bell', title: 'Turn Alerts On', sub: 'Muted ' + untilText(st.quietUntil), keys: 'mute unmute quiet alerts notifications dnd سکوت ناتیف اعلان', tag: 'Alerts', run: () => muteAlerts(0) }
      : { id: 'alerts', icon: 'belloff', title: 'Mute Alerts for 1 Hour', sub: 'Or type a time: mute 45m', keys: 'mute quiet alerts notifications dnd silence سکوت ناتیف اعلان', tag: 'Alerts', run: () => muteAlerts(Date.now() + 3600000) },
    ...(st.canRecord ? [recRuns() ? { id: 'rec', icon: 'rec', title: 'Stop Recording', sub: 'Saves the video', keys: 'record stop screen video ضبط توقف', tag: 'Tool', run: recStop } : { id: 'rec', icon: 'rec', title: 'Record Screen', sub: 'With or without sound', keys: 'record recorder screen video ضبط صفحه فیلم ویدیو', tag: 'Tool', run: recOpen }] : []),
    { id: 'mic', icon: st.mic.mute ? 'mic' : 'micoff', title: st.mic.mute ? 'Turn Microphone On' : 'Mute Microphone', sub: 'For every program (Ctrl+Alt+M)', keys: 'mic microphone mute call میکروفون میکروفن قطع', tag: 'Audio', run: toggleMic },
    { id: 'layout', icon: 'keyb', title: 'Fix Keyboard Language', sub: 'sghl → سلام · the selected text, or the line (Ctrl+Alt+K)', keys: 'keyboard language layout fix persian farsi کیبورد زبان فارسی تصحیح', tag: 'Tool', run: () => setTimeout(() => window.qazi.action('layout'), 350) },
    { id: 'mute', icon: 'muted', title: st.mute ? 'Unmute Audio' : 'Mute Audio', sub: 'Toggle system mute', keys: 'mute unmute sound audio سایلنت بیصدا صدا', tag: 'Audio', run: () => window.qazi.toggleMute() },
    { id: 'bin', icon: 'trash', title: 'Empty Recycle Bin', sub: 'Permanently empty Windows Recycle Bin', confirm: 'Press Enter again — this cannot be undone', keys: 'empty recycle bin trash سطل زباله', tag: 'System', run: async () => { const ok = await window.qazi.powerNow('empty_bin'); showHud('trash', 'Recycle Bin', ok ? 'emptied' : 'already empty', 1900, ok ? 'green' : 'faded'); } },
  ];
  if (st.pinsCount > 0) {
    ACTIONS.unshift({ id: 'closepins', icon: 'close', title: `Close All Pinned Screenshots (${st.pinsCount})`, sub: 'Dismiss every floating pin', keys: 'close pins clear بستن پین ها', tag: 'Pin', run: async () => { const n = await window.qazi.pinsCloseAll(); showHud('pinshot', 'Closed ' + n + ' pin' + (n === 1 ? '' : 's'), '', 1800, 'faded'); } });
  }
  const words = ql ? ql.split(/\s+/).filter(Boolean) : [];
  for (const a of ACTIONS) {
    if (!words.length) {
      if (['pin', 'qr', 'power', 'rem', 'ocr', 'toolbar', 'lock'].includes(a.id)) push(a);
    } else {
      const hay = (a.title + ' ' + a.sub + ' ' + a.keys).toLowerCase();
      if (words.every((w) => hay.includes(w))) push(a);
    }
  }

  // 9. Unified search across Notes, Clips, Vault when query >= 2 chars
  if (ql.length >= 2) {
    for (const n of st.notes) {
      if (out.length >= 14) break;
      if (C.faDigits(n.text).toLowerCase().includes(ql)) {
        push({ icon: n.remind ? 'bell' : 'jot', title: n.text.replace(/\s+/g, ' '), sub: n.remind ? fmtWhen(n.remind) : 'Copy note', tag: 'Note', run: () => { window.qazi.copy(n.text); flash('Note copied'); } });
      }
    }
    for (const c of st.clips) {
      if (out.length >= 16) break;
      if (c.kind === 'text' && C.faDigits(c.preview).toLowerCase().includes(ql)) {
        push({ icon: 'clipboard', title: c.preview, sub: 'Copy from history', tag: 'Clip', run: () => { window.qazi.clipCopy(c.id); flash('Copied — paste with Ctrl+V'); } });
      }
    }
    for (const v of (st.vault.items || [])) {
      if (out.length >= 18) break;
      if (((v.site || '') + ' ' + (v.user || '')).toLowerCase().includes(ql)) {
        push({ icon: 'key', title: v.site || 'Untitled', sub: (v.user ? v.user + ' · ' : '') + 'Copy password (30s)', tag: 'Vault', run: () => { window.qazi.vaultCopy(v.id, 'pass'); flash('Password copied — clears in 30s'); } });
      }
    }
  }
  return out.slice(0, 12);
}
function updateCmd() {
  st.cmdArm = '';
  st.cmdList = buildCmdList(st.cmdQ);
  st.cmdSel = clamp(st.cmdSel, 0, Math.max(0, st.cmdList.length - 1));
  const top = st.cmdList[0];
  $('#in-hint').textContent = top && top.hint ? top.hint : '↵';
  if (st.stackOpen && st.stackKind === 'cmd') renderStack();
}
function markCmdSel() {
  $$('#stack-list .row.cmd').forEach((r, i) => {
    r.classList.toggle('sel', i === st.cmdSel);
    if (i === st.cmdSel) r.scrollIntoView({ block: 'nearest' });
  });
}
function runCmdItem(item) {
  if (item.confirm && st.cmdArm !== item.id) { st.cmdArm = item.id; st.cmdArmAt = performance.now(); renderStack(); return; }
  if (item.confirm && performance.now() - st.cmdArmAt < 400) return;
  st.cmdArm = '';
  closeCmd(!item.noRestore);
  try { item.run(); } catch { /* ignore */ }
}
function renderCmd() {
  $('#stack-clear').classList.add('hidden');
  if (!st.cmdList.length) {
    const e = document.createElement('div'); e.className = 'row empty wide';
    e.textContent = 'Try “shutdown 30m”, “150*1.09”, “15 رمضان”, or “pin”';
    stackList.appendChild(e); return;
  }
  st.cmdList.forEach((it, i) => {
    const row = document.createElement('div'), sure = !!it.confirm && st.cmdArm === it.id;
    row.className = 'row cmd' + (i === st.cmdSel ? ' sel' : '') + (sure ? ' sure' : '');
    row.style.setProperty('--i', Math.min(i, 6));
    const ic = document.createElement('div'); ic.className = 'ic plain'; ic.innerHTML = svg(it.icon || 'cmd');
    const box = document.createElement('span'); box.className = 'mqbox'; box.dir = 'auto';
    const mq = document.createElement('span'); mq.className = 'mq';
    const b = document.createElement('b'); b.textContent = it.title; mq.appendChild(b);
    if (it.sub) mq.appendChild(document.createTextNode(' ' + (sure ? it.confirm : it.sub)));
    box.appendChild(mq);
    row.append(ic, box);
    if (it.tag) {
      const tg = document.createElement('span'); tg.className = 'cmd-tag' + (it.tagCls ? ' ' + it.tagCls : '');
      tg.textContent = it.tag; row.appendChild(tg);
    }
    row.addEventListener('mouseenter', () => { st.cmdSel = i; markCmdSel(); startMarquee(box); });
    row.addEventListener('mouseleave', () => stopMarquee(box));
    row.addEventListener('click', () => runCmdItem(it));
    stackList.appendChild(row);
  });
}

// ------------------------------------------------------------ quick notes & Shamsi / Qamari / Gregorian reminders
// Jot a line and it is kept. Supports relative times ("in 20m", "۱۰ دقیقه دیگه") AND specific Shamsi, Qamari,
// or Gregorian dates ("۲۰ دی ساعت ۱۸:۳۰", "۱۵ رمضان ۱۷:۱۵", "1448/08/15 قمری ساعت 9", "2026-12-25 14:00").
const faDigits = C.faDigits;
const parseReminder = (raw) => C.parseReminder(raw);
const fmtWhen = (ts) => {
  const d = new Date(ts), now = new Date(), left = ts - now.getTime();
  if (left > 0 && left < 3600000) return 'in ' + Math.max(1, Math.round(left / 60000)) + 'm';
  const hm = pad(d.getHours()) + ':' + pad(d.getMinutes());
  if (d.toDateString() === now.toDateString()) return hm;
  if (left > 0 && left < 5 * 86400000) return fWeek.format(d) + ' ' + hm;
  if (st.calendar === 'qamari') {
    const [, qm, qd] = C.dateToCal(d, 'qamari');
    return `${qd} ${C.QAMARI_FA[qm - 1]} ${hm}`;
  }
  if (st.calendar === 'shamsi' || st.calendar === 'shamsi-fa' || st.calendar === 'both') {
    const [, sm, sd] = C.dateToCal(d, 'shamsi');
    return `${sd} ${C.SHAMSI_FA[sm - 1]} ${hm}`;
  }
  return fGreg.format(d) + ' ' + hm;
};
function setNotes(list) {
  st.notes = Array.isArray(list) ? list : [];
  if (st.stackOpen && st.stackKind === 'notes' && !st.remOpen) { const y = stackList.scrollTop; renderStack(); stackList.scrollTop = y; }
}
window.qazi.onNotes(setNotes);
window.qazi.notesGet().then(setNotes);
async function quickNote(edit) {
  st.remOpen = false;
  setStack(true, 'notes');
  const v = await ask({ icon: 'jot', placeholder: 'Jot…  “۲۰ دی ساعت ۱۸” · “۱۵ رمضان ۱۷:۳۰” · “in 20m”', value: edit ? edit.text : '', hint: '↵' });
  if (v === null || !v.trim()) return;
  const r = parseReminder(v);
  setNotes(await window.qazi.noteSave(edit ? edit.id : null, r.text, r.at));
  setStack(false);
  showHud(r.at ? 'bell' : 'jot', r.at ? 'Reminder ' + fmtWhen(r.at) : 'Noted', r.text, 2200, 'pop');
  emote('happy', 1200);
}
function notesHead() {
  if (stackHead.dataset.kind === 'notes') return;
  stackHead.dataset.kind = 'notes'; stackHead.textContent = ''; stackHead.classList.add('on');
  const btn = (icon, label, title, fn) => {
    const b = document.createElement('button'); b.className = 'pillbtn'; b.title = title;
    b.innerHTML = svg(icon) + (label ? `<span>${label}</span>` : ''); b.addEventListener('click', fn); return b;
  };
  const qn = btn('plus', 'Quick note', 'Type a quick note or natural reminder (Ctrl+Alt+N)', () => quickNote());
  const dp = btn('cal', 'شمسی / قمری', 'Set reminder with exact Shamsi, Qamari or Gregorian date & time', () => {
    st.remEdit = null; st.remOpen = !st.remOpen; renderStack();
  });
  dp.id = 'n-rem-btn';
  const sp = document.createElement('span'); sp.style.flex = '1';
  const x = btn('close', '', 'Close notes', () => setStack(false)); x.classList.add('round');
  stackHead.append(qn, dp, sp, x);
}
function renderRemPicker() {
  const edit = st.remEdit;
  const baseDate = edit && edit.remind ? new Date(edit.remind) : new Date(Date.now() + 3600000);
  let cal = st.remCal || 'shamsi';
  let [cy, cm, cd] = C.dateToCal(baseDate, cal);
  let hh = baseDate.getHours(), mm = baseDate.getMinutes();

  const card = document.createElement('div'); card.className = 'rem-card';
  const top = document.createElement('div'); top.className = 'rem-top';
  const ttl = document.createElement('b'); ttl.innerHTML = svg('cal') + (edit ? 'Edit Reminder' : 'Date & Time Reminder');
  const seg = document.createElement('div'); seg.className = 'seg';
  const calDefs = [['shamsi', 'شمسی'], ['qamari', 'قمری'], ['gregorian', 'میلادی']];

  const inp = document.createElement('input'); inp.className = 'rem-in'; inp.type = 'text'; inp.dir = 'auto';
  inp.placeholder = 'متن یادآور… (مثلاً قرار دکتر / جلسه)'; inp.value = edit ? edit.text : '';

  const dateRow = document.createElement('div'); dateRow.className = 'rem-row';
  const inY = document.createElement('input'); inY.className = 'rem-y'; inY.type = 'number'; inY.title = 'Year';
  const inM = document.createElement('select'); inM.className = 'rem-m'; inM.title = 'Month';
  const inD = document.createElement('input'); inD.className = 'rem-d'; inD.type = 'number'; inD.min = 1; inD.title = 'Day';
  dateRow.append(inY, inM, inD);

  const timeRow = document.createElement('div'); timeRow.className = 'rem-row';
  const inH = document.createElement('input'); inH.className = 'rem-t'; inH.type = 'number'; inH.min = 0; inH.max = 23; inH.title = 'Hour';
  const col = document.createElement('span'); col.className = 'dim'; col.textContent = ':';
  const inMin = document.createElement('input'); inMin.className = 'rem-t'; inMin.type = 'number'; inMin.min = 0; inMin.max = 59; inMin.title = 'Minute';
  for (const el of [inp, inY, inD, inH, inMin]) {
    el.addEventListener('pointerdown', () => holdKeys(() => el.focus()));
    el.addEventListener('focus', () => holdKeys());
  }
  inM.addEventListener('pointerdown', () => holdKeys());
  inM.addEventListener('focus', () => holdKeys());
  const qtimes = document.createElement('div'); qtimes.className = 'rem-qtimes';
  for (const [h, m] of [[9, 0], [12, 0], [18, 0], [21, 0]]) {
    const qb = document.createElement('button'); qb.textContent = pad(h) + ':' + pad(m);
    qb.addEventListener('click', () => { hh = h; mm = m; inH.value = pad(h); inMin.value = pad(m); syncPrev(); });
    qtimes.appendChild(qb);
  }
  timeRow.append(inH, col, inMin, qtimes);

  const prev = document.createElement('div'); prev.className = 'rem-preview';
  const acts = document.createElement('div'); acts.className = 'rem-acts';
  const cancelBtn = document.createElement('button'); cancelBtn.textContent = 'Cancel';
  cancelBtn.addEventListener('click', () => { st.remOpen = false; st.remEdit = null; releaseKeys(true); renderStack(); });
  const saveBtn = document.createElement('button'); saveBtn.className = 'main'; saveBtn.textContent = 'Save Reminder';

  function fillMonths() {
    inM.textContent = '';
    const list = cal === 'shamsi' ? C.SHAMSI_FA : cal === 'qamari' ? C.QAMARI_FA : C.GREG_EN;
    list.forEach((name, idx) => {
      const o = document.createElement('option'); o.value = String(idx + 1); o.textContent = `${idx + 1} · ${name}`;
      inM.appendChild(o);
    });
  }
  function syncInputs() {
    fillMonths();
    inY.value = String(cy); inM.value = String(cm);
    const maxD = C.monthLen(cal, cy, cm);
    cd = clamp(cd, 1, maxD);
    inD.max = String(maxD); inD.value = String(cd);
    inH.value = pad(hh); inMin.value = pad(mm);
    syncPrev();
  }
  function currentDate() {
    const y = parseInt(inY.value, 10) || cy;
    const m = clamp(parseInt(inM.value, 10) || cm, 1, 12);
    const maxD = C.monthLen(cal, y, m);
    const d = clamp(parseInt(inD.value, 10) || cd, 1, maxD);
    const h = clamp(parseInt(inH.value, 10) || 0, 0, 23);
    const mi = clamp(parseInt(inMin.value, 10) || 0, 0, 59);
    cy = y; cm = m; cd = d; hh = h; mm = mi;
    inD.max = String(maxD);
    return C.calToDate(cal, y, m, d, h, mi);
  }
  function syncPrev() {
    const dt = currentDate();
    const [sy, sm, sd] = C.dateToCal(dt, 'shamsi');
    const [qy, qm, qd] = C.dateToCal(dt, 'qamari');
    const past = dt.getTime() <= Date.now();
    prev.classList.toggle('bad', past);
    const gStr = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
    const sStr = `${sd} ${C.SHAMSI_FA[sm - 1]} ${sy}`;
    const qStr = `${qd} ${C.QAMARI_FA[qm - 1]} ${qy}`;
    prev.textContent = ''; prev.dir = 'rtl';
    for (const t of past ? ['زمان انتخاب‌شده گذشته است', `${sStr} · ${pad(hh)}:${pad(mm)}`] : [`شمسی: ${sStr}`, `قمری: ${qStr}`, `${gStr} ${pad(hh)}:${pad(mm)}`]) {
      const part = document.createElement('bdi'); part.textContent = t; prev.appendChild(part);
    }
  }

  for (const [id, label] of calDefs) {
    const b = document.createElement('button'); b.textContent = label; if (cal === id) b.className = 'on';
    b.addEventListener('click', () => {
      if (cal === id) return;
      const dt = currentDate();
      cal = id; st.remCal = id;
      [cy, cm, cd] = C.dateToCal(dt, cal);
      seg.querySelectorAll('button').forEach((x, idx) => x.classList.toggle('on', calDefs[idx][0] === cal));
      syncInputs();
    });
    seg.appendChild(b);
  }
  for (const el of [inY, inM, inD, inH, inMin]) el.addEventListener('input', syncPrev);
  inM.addEventListener('change', syncPrev);

  const commit = async () => {
    const text = inp.value.trim();
    if (!text) { inp.focus(); return; }
    const dt = currentDate();
    if (dt.getTime() <= Date.now()) { syncPrev(); return; }
    setNotes(await window.qazi.noteSave(edit ? edit.id : null, text, dt.getTime()));
    st.remOpen = false; st.remEdit = null; releaseKeys(true);
    setStack(false);
    showHud('bell', 'Reminder ' + fmtWhen(dt.getTime()), text, 2400, 'green pop');
    emote('happy', 1200);
  };
  saveBtn.addEventListener('click', commit);
  for (const el of [inp, inY, inD, inH, inMin]) {
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); commit(); }
      else if (e.key === 'Escape') { st.remOpen = false; st.remEdit = null; releaseKeys(true); renderStack(); }
    });
  }

  top.append(ttl, seg);
  acts.append(cancelBtn, saveBtn);
  card.append(top, inp, dateRow, timeRow, prev, acts);
  syncInputs();
  stackList.appendChild(card);
  setTimeout(() => { if (inp.isConnected) holdKeys(() => inp.focus()); }, 40);
}
function renderNotes() {
  $('#stack-clear').classList.add('hidden');
  notesHead();
  if (st.remOpen) {
    renderRemPicker();
    return;
  }
  if (!st.notes.length) {
    const e = document.createElement('div'); e.className = 'row empty wide'; e.textContent = 'Nothing noted yet — click Quick note or شمسی / قمری';
    stackList.appendChild(e); return;
  }
  st.notes.forEach((n, i) => {
    const row = document.createElement('div'); row.className = 'row clip note' + (n.pinned ? ' pinned' : '') + (n.remind && n.fired ? ' done' : ''); row.dataset.id = n.id; row.style.setProperty('--i', Math.min(i, 6));
    const pin = document.createElement('button'); pin.className = 'pin'; pin.title = n.pinned ? 'Unpin' : 'Pin on top'; pin.innerHTML = svg(n.pinned ? 'pinned' : 'pin');
    const box = document.createElement('span'); box.className = 'mqbox'; box.dir = 'auto';
    const mq = document.createElement('span'); mq.className = 'mq'; mq.textContent = n.text.replace(/\s+/g, ' ');
    box.appendChild(mq);
    row.append(pin, box);
    if (n.remind) {
      const chip = document.createElement('button'); chip.className = 'chip' + (n.fired ? ' off' : ''); chip.innerHTML = svg('bell') + fmtWhen(n.remind);
      const dt = new Date(n.remind);
      const [sy, sm, sd] = C.dateToCal(dt, 'shamsi');
      const [qy, qm, qd] = C.dateToCal(dt, 'qamari');
      chip.title = (n.fired ? 'Reminded · ' : 'Click to reschedule · ') + `${sd} ${C.SHAMSI_FA[sm - 1]} ${sy} · ${qd} ${C.QAMARI_FA[qm - 1]} ${qy} · ${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
      chip.addEventListener('click', (e) => { e.stopPropagation(); st.remEdit = n; st.remOpen = true; renderStack(); });
      row.appendChild(chip);
    } else {
      const cb = document.createElement('button'); cb.className = 'act'; cb.title = 'Set Shamsi / Qamari reminder'; cb.innerHTML = svg('cal');
      cb.addEventListener('click', (e) => { e.stopPropagation(); st.remEdit = n; st.remOpen = true; renderStack(); });
      row.appendChild(cb);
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
    x.addEventListener('click', (e) => { e.stopPropagation(); armed(x, null, () => window.qazi.noteRemove(n.id).then(setNotes)); });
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
    beep(); showNotif({ app: 'Reminder', title: n.text.replace(/\s+/g, ' '), body: '', long: true, action: 'note', urgent: true });
  }
}, 3000);

// ------------------------------------------------------------ passwords
// The vault lives encrypted on the Rust side; the page only ever sees names, never the stored passwords.
function setVault(v) {
  st.vault = v && Array.isArray(v.items) ? v : { items: [] };
  if (st.stackOpen && st.stackKind === 'vault' && !st.vaultEdit) { const y = stackList.scrollTop; renderStack(); stackList.scrollTop = y; }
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
// Edit all 3 fields of a saved login (Website / App, Username / Email, and Password) in one inline card
async function editLogin(v) {
  const curPass = (await window.qazi.vaultReveal(v.id)) || '';
  st.vaultEdit = { id: v.id, site: v.site || '', user: v.user || '', pass: curPass };
  if (!(st.stackOpen && st.stackKind === 'vault')) setStack(true, 'vault');
  else renderStack();
}
function renderVaultEdit() {
  const ed = st.vaultEdit;
  if (!ed) return;
  const card = document.createElement('div'); card.className = 'vault-edit-card';
  const head = document.createElement('div'); head.className = 've-head';
  const ttl = document.createElement('b'); ttl.innerHTML = svg('edit') + 'Edit Login (Site · User · Password)';
  const x = document.createElement('button'); x.className = 'ib small'; x.title = 'Cancel (Esc)'; x.innerHTML = svg('close');
  const closeEd = () => { st.vaultEdit = null; releaseKeys(true); renderStack(); };
  x.addEventListener('click', closeEd);
  head.append(ttl, x);

  const mkField = (label, val, ph, opts) => {
    const f = document.createElement('div'); f.className = 've-field';
    const l = document.createElement('label'); l.textContent = label;
    const row = document.createElement('div'); row.className = 've-inrow';
    const inp = document.createElement('input');
    inp.type = (opts && opts.type) || 'text';
    inp.className = (opts && opts.cls) || '';
    inp.spellcheck = false; inp.autocomplete = 'off'; inp.dir = (opts && opts.dir) || 'auto';
    inp.placeholder = ph || ''; inp.value = val || '';
    inp.addEventListener('pointerdown', () => holdKeys(() => inp.focus()));
    inp.addEventListener('focus', () => holdKeys());
    row.appendChild(inp);
    f.append(l, row);
    return { f, row, inp };
  };

  const fSite = mkField('Website / App', ed.site, 'e.g. GitHub, Gmail…');
  const fUser = mkField('Username / Email', ed.user, 'name@example.com', { dir: 'ltr' });
  const fPass = mkField('Password', ed.pass, 'Enter password', { type: 'password', cls: 'mono', dir: 'ltr' });

  let shown = false;
  const eyeBtn = document.createElement('button'); eyeBtn.className = 've-btn'; eyeBtn.title = 'Show / hide password'; eyeBtn.innerHTML = svg('eye');
  eyeBtn.addEventListener('click', () => {
    shown = !shown;
    fPass.inp.type = shown ? 'text' : 'password';
    eyeBtn.classList.toggle('on', shown);
    eyeBtn.innerHTML = svg(shown ? 'eyeoff' : 'eye');
  });
  const genBtn = document.createElement('button'); genBtn.className = 've-btn'; genBtn.title = 'Generate strong password'; genBtn.innerHTML = svg('bolt');
  genBtn.addEventListener('click', async () => {
    const p = await window.qazi.vaultGenerate(st.gen.len, st.gen.symbols);
    if (p) {
      fPass.inp.value = p;
      shown = true; fPass.inp.type = 'text'; eyeBtn.classList.add('on'); eyeBtn.innerHTML = svg('eyeoff');
      flash('New password generated');
    }
  });
  fPass.row.append(eyeBtn, genBtn);

  const acts = document.createElement('div'); acts.className = 've-acts';
  const cancelBtn = document.createElement('button'); cancelBtn.textContent = 'Cancel';
  cancelBtn.addEventListener('click', closeEd);
  const saveBtn = document.createElement('button'); saveBtn.className = 'main'; saveBtn.textContent = 'Save Changes';

  const commit = async () => {
    const site = fSite.inp.value.trim() || 'Untitled';
    const user = fUser.inp.value.trim();
    const pass = fPass.inp.value;
    if (!pass) { fPass.inp.focus(); flash('Password cannot be empty'); return; }
    const ok = await window.qazi.vaultEdit(ed.id, site, user, pass);
    st.vaultEdit = null;
    releaseKeys(true);
    renderStack();
    showHud('key', ok ? 'Updated' : 'Could not update', site, 2200, ok ? 'green pop' : 'faded');
  };
  saveBtn.addEventListener('click', commit);
  for (const inp of [fSite.inp, fUser.inp, fPass.inp]) {
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); commit(); }
      else if (e.key === 'Escape') { e.preventDefault(); closeEd(); }
    });
  }

  acts.append(cancelBtn, saveBtn);
  card.append(head, fSite.f, fUser.f, fPass.f, acts);
  stackList.appendChild(card);
  setTimeout(() => { if (fSite.inp.isConnected) holdKeys(() => { fSite.inp.focus(); fSite.inp.select(); }); }, 40);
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
  q.addEventListener('input', () => { st.vaultQ = q.value; st.vaultSel = 0; if (st.vaultEdit) st.vaultEdit = null; renderStack(); stackList.scrollTop = 0; });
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
  if (st.vaultEdit) {
    renderVaultEdit();
    return;
  }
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
    const ic = document.createElement('div'); ic.className = 'ic'; ic.textContent = (v.site || '•').trim().charAt(0).toUpperCase();
    const box = document.createElement('span'); box.className = 'mqbox'; box.dir = 'auto';
    const mq = document.createElement('span'); mq.className = 'mq'; const b = document.createElement('b'); b.textContent = v.site || 'Untitled'; mq.appendChild(b);
    box.appendChild(mq);
    const who = document.createElement('span'); who.className = 'who dim'; who.textContent = v.user; who.dir = 'ltr';
    const cu = document.createElement('button'); cu.className = 'act user'; cu.title = 'Copy the email / username'; cu.innerHTML = svg('user');
    const cp = document.createElement('button'); cp.className = 'act pass'; cp.title = 'Copy the password'; cp.innerHTML = svg('key');
    const ey = document.createElement('button'); ey.className = 'act'; ey.title = 'Show the password for a moment'; ey.innerHTML = svg('eye');
    const ed = document.createElement('button'); ed.className = 'act'; ed.title = 'Edit site, username & password'; ed.innerHTML = svg('edit');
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
// The pill drops a card with a QR code. The phone scans it and gets a page (served by this computer, nothing to
// install) where it can take the files on the shelf, send files back, and pass text either way. Each file that
// travels is a row that fills up like a glass.
const beam = { info: null, peer: false, jobs: [], fresh: false, doneUntil: 0, doneOk: true };
// Closing the card does not hang up: while the phone's page is open the link stays (a green dot on the phone
// button says so), files keep arriving, and opening the card again shows the same code. It ends when the phone
// leaves, or with "Disconnect".
function beamLink(on) { beam.peer = on; syncToolStates(); }
let beamTry = 0;
function beamOpen() {
  beam.info = null; beam.fresh = true; beam.doneUntil = 0;
  const mine = ++beamTry;
  setTimeout(() => {       // an answer that never comes must not leave "Opening…" up for ever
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
      const d = clamp(k * 2.4 - Math.hypot(r - n / 2, c - n / 2) / n * 1.6, 0, 1);       // the code spreads from the middle, like ink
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
    if (!j.done && Date.now() - j.at > 45000) { j.done = true; j.ok = false; }      // went silent: it must not cover the code for ever
    if (!j.done) return j;
  }
  return null;
};
// While a file travels the QR square turns into a glass: the file drops into it (or rises out of it, towards
// the phone) and the liquid climbs with the transfer. Only these few values change per tick, nothing is rebuilt.
function beamPaint() {
  const card = $('.beam-card'); if (!card || !card.querySelector('.tank')) return;
  const j = beamNow(), done = !j && Date.now() < beam.doneUntil;
  card.classList.toggle('busy', !!j); card.classList.toggle('done', done); card.classList.toggle('failed', done && !beam.doneOk);
  card.dataset.dir = j ? j.dir : '';
  const more = beam.jobs.filter((x) => !x.done).length - 1;
  if (j) {
    card.querySelector('.liq').style.height = (10 + j.p * 90).toFixed(1) + '%';
    card.querySelector('.pct').textContent = Math.round(j.p * 100) + '%';
    card.querySelector('.tank .nm').textContent = j.name + (more > 0 ? '  \u2066+' + more + '\u2069' : '');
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
        li.innerHTML = svg(j.dir === 'in' ? 'download' : 'phone'); const n = document.createElement('span'); n.textContent = j.name; n.dir = 'ltr'; li.appendChild(n);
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
  if (m.t === 'peer') { if (!beam.peer) { beamLink(true); emote('happy', 1200); if (open) renderStack(); else showHud('phone', 'Phone connected', '', 1800, 'green', { ambient: true }); } return; }
  if (m.t === 'left') { if (beam.peer) { beamLink(false); if (open) renderStack(); } return; }
  if (m.t === 'closed' && (!beam.info || (beam.info.id && m.id && beam.info.id !== m.id))) return;      // an older opening ending: not this one
  if (m.t === 'closed') { const was = beam.peer; beamLink(false); beam.info = null; if (open) setStack(false); else if (was) showHud('phone', 'Phone disconnected', '', 1800, 'faded', { ambient: true }); return; }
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
  else if (!st.typing) showHud(m.dir === 'in' ? 'download' : 'phone', Math.round(j.p * 100) + '%', m.name, 900, 'faded', { quiet: true });
});

// ------------------------------------------------------------ system monitor: three glasses under the pill
// Processor and memory fill by how busy they are; the network glass by the download speed against the fastest
// seen lately. Measured only while this is open.
const mon = { last: null, down: [], up: [], top: 256 * 1024, gpu: undefined };
const speedText = (b) => b >= 1048576 ? (b / 1048576).toFixed(b >= 10485760 ? 0 : 1) + ' MB/s' : b >= 1024 ? Math.round(b / 1024) + ' KB/s' : Math.round(b) + ' B/s';
function renderMon() {
  $('#stack-clear').classList.add('hidden');
  const card = document.createElement('div'); card.className = 'mon-card';
  const tiles = [['cpu', 'Processor'], ['mem', 'Memory'], ['disk', 'Drive ' + ((mon.last && mon.last.diskName) || 'C:')], ['net', 'Network']];
  if (mon.gpu !== false) tiles.push(['gpu', 'Graphics'], ['temp', 'Graphics heat']);      // only with a card whose driver can be read
  card.classList.toggle('four', tiles.length === 4);
  for (const [id, label] of tiles) {
    const g = document.createElement('div'); g.className = 'gauge'; g.dataset.id = id;
    g.innerHTML = '<i class="liq"></i>' + (id === 'net' ? '<canvas class="spark" width="236" height="104"></canvas>' : '') + '<div class="gv"><b>–</b><span></span></div><em>' + label + '</em>';
    card.appendChild(g);
  }
  stackList.appendChild(card);
  if (mon.last) paintMon(mon.last);
}
// the graph's ceiling moves in whole steps (1, 2, 5 × a power of ten) and only when it has to, so the picture stays put
function niceTop(v) { const p = Math.pow(10, Math.floor(Math.log10(Math.max(v, 1)))); const f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; }
function drawSpark(cv) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, n = 60;
  const peak = Math.max(64 * 1024, ...mon.down, ...mon.up), want = niceTop(peak * 1.15);
  if (want > mon.top || want < mon.top / 4) mon.top = want;       // grows at once, shrinks only when far too big
  g.clearRect(0, 0, W, H);
  const cs = getComputedStyle(document.documentElement), c1 = cs.getPropertyValue('--c1').trim() || '#33199a', c3 = cs.getPropertyValue('--c3').trim() || '#7a55f0';
  const path = (arr) => { g.beginPath(); arr.forEach((v, i) => { const x = W - (arr.length - 1 - i) * (W / (n - 1)), y = H - 4 - clamp(v / mon.top, 0, 1) * (H - 14); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); };
  const full = (a) => (a.length && a.length < n ? [...Array(n - a.length).fill(a[0]), ...a] : a);      // a line right away, not a sliver at the edge
  const down = full(mon.down), up = full(mon.up);
  if (down.length > 1) {
    path(down); g.lineTo(W, H); g.lineTo(W - (down.length - 1) * (W / (n - 1)), H); g.closePath();
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, c3); gr.addColorStop(1, c1);
    g.globalAlpha = 0.85; g.fillStyle = gr; g.fill(); g.globalAlpha = 1;
    path(down); g.strokeStyle = '#fff'; g.lineWidth = 2; g.lineJoin = 'round'; g.globalAlpha = 0.9; g.stroke();
    path(up); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.setLineDash([4, 5]); g.globalAlpha = 0.55; g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
  }
}
function paintMon(m) {
  if (m !== mon.last) { mon.down.push(m.down); mon.up.push(m.up); if (mon.down.length > 60) { mon.down.shift(); mon.up.shift(); } }
  mon.last = m;
  const has = m.gpu !== null && m.gpu !== undefined;
  if (mon.gpu !== has) { mon.gpu = has; if (st.stackOpen && st.stackKind === 'mon') { renderStack(); const c = $('.mon-card'); if (c) c.classList.add('still'); return; } }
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
    const t = m.gpuTemp; if (t !== null && t !== undefined) set('temp', (t - 30) / 60, t + '°', t >= 85 ? 'hot' : t >= 70 ? 'warm' : 'cool', t >= 85);       // the glass spans 30 to 90 degrees
  }
  drawSpark(card.querySelector('.spark'));
}
window.qazi.onMon(paintMon);

// a download coming in: how much has arrived and how fast, with liquid running along the bottom of the pill
let flowT = 0;
window.qazi.onDownloading((d) => {
  if (st.typing || st.notif) return;
  showHud('download', d.have + ' · ' + d.speed, d.name, 1600, 'faded', { quiet: true });
  island.classList.add('flow'); clearTimeout(flowT); flowT = setTimeout(() => island.classList.remove('flow'), 1700);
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
window.qazi.speedo('status').then((r) => { if (r && r.ok && r.state && !speedo.present) window.__speedoBoot = r; });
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

// ------------------------------------------------------------ Shutdown / Sleep / Restart Timer
function applyPower(p) {
  if (!p) return;
  const was = st.power.active;
  st.power.active = !!p.active;
  if (p.active) {
    st.power.action = p.action || 'shutdown';
    st.power.leftMs = Number(p.leftMs) || 0;
    st.power.endMs = Number(p.endMs) || (Date.now() + st.power.leftMs);
    st.power.totalMs = Number(p.totalMs) || st.power.leftMs;
  } else {
    st.power.leftMs = 0; st.power.endMs = 0;
  }
  paintIdlePower();
  if (was !== st.power.active) syncToolStates();
  if (st.stackOpen && st.stackKind === 'power') {
    const big = $('.pwr-live-box .big');
    if (st.power.active && big) {
      big.textContent = mmss(Math.max(0, st.power.endMs - Date.now()));
    } else {
      renderStack();
    }
  }
  render();
}
window.qazi.onPower(applyPower);
window.qazi.onPowerWarn((w) => {
  const lbl = w.action === 'sleep' ? 'Sleeping' : w.action === 'restart' ? 'Restarting' : 'Shutting down';
  beep();
  showNotif({ app: 'Power Timer', title: lbl + ' in 1 minute', body: 'Click here to cancel immediately', action: 'power-cancel', long: true, urgent: true });
});
function renderPower() {
  $('#stack-clear').classList.add('hidden');
  const card = document.createElement('div'); card.className = 'pwr-card';
  const top = document.createElement('div'); top.className = 'pwr-top';
  const h = document.createElement('b'); h.innerHTML = svg('power') + 'Power Timer';
  const actDefs = [['shutdown', 'Shutdown'], ['sleep', 'Sleep'], ['restart', 'Restart']];

  if (st.power.active) {
    const x = document.createElement('button'); x.className = 'ib small'; x.innerHTML = svg('close'); x.title = 'Close';
    x.addEventListener('click', () => setStack(false));
    top.append(h, x);
    const live = document.createElement('div'); live.className = 'pwr-live-box';
    const left = Math.max(0, st.power.endMs - Date.now());
    const big = document.createElement('span'); big.className = 'big'; big.textContent = mmss(left);
    const meta = document.createElement('div'); meta.className = 'meta';
    const lbl = st.power.action === 'sleep' ? 'PC will sleep' : st.power.action === 'restart' ? 'PC will restart' : 'PC will shut down';
    const endDt = new Date(st.power.endMs);
    meta.innerHTML = `<b>${lbl}</b><span>at ${pad(endDt.getHours())}:${pad(endDt.getMinutes())} · auto-warns at 1m</span>`;
    live.append(big, meta);
    const btns = document.createElement('div'); btns.className = 'pwr-btns';
    const add = (mins) => {
      const b = document.createElement('button'); b.textContent = '+' + mins + 'm';
      b.addEventListener('click', () => {
        const nextSecs = Math.max(10, Math.round((st.power.endMs - Date.now()) / 1000) + mins * 60);
        window.qazi.powerSchedule(st.power.action, nextSecs).then(applyPower);
      });
      return b;
    };
    const stop = document.createElement('button'); stop.className = 'stop'; stop.textContent = 'Cancel';
    stop.addEventListener('click', () => window.qazi.powerCancel().then((r) => { applyPower(r); flash('Power timer cancelled'); }));
    btns.append(add(10), add(30), stop);
    card.append(top, live, btns);
    stackList.appendChild(card);
    return;
  }

  const seg = document.createElement('div'); seg.className = 'seg';
  for (const [id, label] of actDefs) {
    const bt = document.createElement('button'); bt.textContent = label; if (st.power.chosen === id) bt.className = 'on';
    bt.addEventListener('click', () => { st.power.chosen = id; renderStack(); });
    seg.appendChild(bt);
  }
  top.append(h, seg);

  const presets = document.createElement('div'); presets.className = 'pwr-presets';
  for (const m of [15, 30, 45, 60, 120]) {
    const bt = document.createElement('button'); bt.textContent = m >= 60 ? (m / 60) + 'h' : m + 'm';
    if (st.power.mins === m) bt.className = 'on';
    bt.addEventListener('click', () => { st.power.mins = m; renderStack(); });
    presets.appendChild(bt);
  }

  const custom = document.createElement('div'); custom.className = 'pwr-custom';
  const mk = (icon, d) => {
    const bt = document.createElement('button'); bt.className = 'ib small'; bt.innerHTML = svg(icon);
    bt.addEventListener('click', () => {
      const step = (d > 0 ? st.power.mins >= 30 : st.power.mins > 30) ? 10 : 5;
      st.power.mins = clamp(st.power.mins + d * step, 1, 720);
      renderStack();
    });
    return bt;
  };
  const num = document.createElement('span'); num.className = 'num';
  const hrs = Math.floor(st.power.mins / 60), remM = st.power.mins % 60;
  num.textContent = hrs ? (hrs + 'h' + (remM ? ' ' + remM + 'm' : '')) : (st.power.mins + ' min');
  const at = document.createElement('span'); at.className = 'at';
  at.textContent = 'at ' + fmtClockAt(st.power.mins * 60);
  custom.append(mk('minus', -1), num, mk('plus', 1), at);

  const go = document.createElement('button'); go.className = 'pwr-go';
  const actLabel = st.power.chosen === 'sleep' ? 'Sleep' : st.power.chosen === 'restart' ? 'Restart' : 'Shutdown';
  go.innerHTML = svg('power') + `<span>Start ${actLabel} (${num.textContent})</span>`;
  go.addEventListener('click', () => {
    window.qazi.powerSchedule(st.power.chosen, st.power.mins * 60).then((r) => {
      applyPower(r);
      showHud('power', actLabel + ' scheduled', 'at ' + fmtClockAt(st.power.mins * 60), 2200, 'red pop');
    });
  });
  card.append(top, presets, custom, go);
  stackList.appendChild(card);
}

// ------------------------------------------------------------ settings & drag-and-drop toolbar customizer
// Settings open as one panel under the pill: sections on the left, the chosen section's options on the right.
const SETTINGS = {
  autoStart: ['toggle', 'Start with Windows'],
  autoUpdate: ['toggle', 'Update automatically', 'Installs when you step away'],
  noteHotkey: ['toggle', 'Keyboard shortcuts', 'Ctrl+Alt + Space / N / T / P / Q / K / M'],
  news: ['button', "What's new", '', 'Show me'],
  tour: ['button', 'What Peeky can do', '', 'Show me'],
  iconSize: ['seg', 'Icon size', '', [['normal', 'Normal'], ['large', 'Large']]],
  musicReact: ['toggle', 'Theme moves with music', 'The animated themes'],
  visuals: ['toggle', 'Night sky with music', 'On the black theme'],
  calendar: ['seg', 'Date', '', [['gregorian', 'Greg.'], ['shamsi', 'Shamsi'], ['shamsi-fa', 'شمسی'], ['qamari', 'قمری'], ['both', 'Both']]],
  autoHide: ['toggle', 'Hide over windows', 'Tucks away while a window is underneath'],
  hideVideo: ['toggle', 'Stay out of videos', 'No player or alerts over a film or game'],
  smallPlayer: ['toggle', 'Small player while music plays', 'Cover and waves; hover for the controls'],
  notifSeconds: ['step', 'A notification stays for', '', 2, 10, 's'],
  dnd: ['button', "Windows' own banners", 'Turn them off so they do not show twice', 'Open'],
  otpDetect: ['toggle', 'One-click OTP copy', 'Detects 2FA / verification codes in alerts'],
  deviceAlerts: ['toggle', 'Charger and Bluetooth'],
  downloadAlerts: ['toggle', 'Downloads', 'Progress and finished files'],
  netAlerts: ['toggle', 'Internet and VPN changes'],
  sensorDot: ['toggle', 'Microphone or camera in use'],
  copyPreview: ['toggle', 'Show what was copied'],
  shelf: ['toggle', 'File shelf', 'Drop files on the pill to hold them'],
  clipHistory: ['toggle', 'Clipboard history'],
  smartCopy: ['toggle', 'Smart copy', 'Links, sums and dates become one click'],
  beamDir: ['button', 'Files from your phone go to', '', ''],
  recDir: ['button', 'Recordings go to', 'Click to choose another folder', ''],
  recKeep: ['toggle', 'Keep the video on the pill', 'To drag it out. Off: only saved in the folder'],
  recHide: ['toggle', 'Hide the pill while recording', 'Rest the pointer at the top edge to bring it back'],
  recMicDev: ['button', 'Microphone', '', ''],
  recSoundDev: ['button', "Computer's sound", '', ''],
};
const SETTINGS_TABS = [
  ['general', 'gear', 'General', ['autoStart', 'autoUpdate', 'noteHotkey', 'tour', 'news']],
  ['toolbar', 'branch', 'Toolbar', []],
  ['look', 'drop', 'Look', ['iconSize', 'musicReact', 'visuals', 'calendar']],      // under "More"; themes and eyes are cards
  ['pill', 'eye', 'Behaviour', ['autoHide', 'hideVideo', 'smallPlayer', 'notifSeconds', 'dnd']],
  ['alerts', 'bell', 'Alerts', ['otpDetect', 'deviceAlerts', 'downloadAlerts', 'netAlerts', 'sensorDot', 'copyPreview']],
  ['rec', 'rec', 'Recorder', ['recDir', 'recKeep', 'recHide', 'recMicDev', 'recSoundDev']],
  ['tools', 'tray', 'Tools', ['shelf', 'clipHistory', 'smartCopy', 'beamDir']],
];
let setTab = 'general', lookTab = 'theme', alertTab = 'main';      // the section, and the part of "Look" that is open

// ---- the Look section: every theme and pair of eyes shown as a small pill, so the choice is what you will see
function faceEl(eyes) {
  const f = document.createElement('span');
  if (eyes === 'clock') { const d = new Date(); f.className = 'mp-time'; f.textContent = pad(d.getHours()) + ':' + pad(d.getMinutes()); return f; }
  f.className = 'face'; f.dataset.style = eyes; f.append(document.createElement('i'), document.createElement('i'));
  return f;
}
// a still picture of an animated theme, painted by the same code that paints the pill (the stylesheet draws the others)
function skinSnap(skin) {
  if (!ANIMATED.includes(skin) || !PAINT[skin]) return null;
  const off = document.createElement('canvas'); off.width = SKY_W; off.height = SKY_H;
  const W = 100, x0 = (SKY_W - W) / 2;
  PAINT[skin](off.getContext('2d'), 4000, 0, x0, x0 + W, W, 1);
  const c = document.createElement('canvas'); c.width = 128; c.height = 54;
  c.getContext('2d').drawImage(off, x0, 0, W, SKY_H, 0, 0, c.width, c.height);
  return c;
}
function lookCard(kind, id, name) {
  const b = document.createElement('button'); b.className = 'lk-card'; b.dataset.kind = kind; b.dataset.id = id;
  const mp = document.createElement('span'); mp.className = 'mp';
  const n = document.createElement('span'); n.textContent = name;
  b.append(mp, n);
  b.addEventListener('click', () => {
    if (kind === 'skin') window.qazi.setSetting('skin', id);
    else if (id === 'clock') window.qazi.setSetting('face', 'clock');
    else { window.qazi.setSetting('eyes', id); if (st.face !== 'eyes') window.qazi.setSetting('face', 'eyes'); }
    emote('happy', 900);
  });
  b.addEventListener('pointerenter', () => {       // the little face smiles when pointed at
    const f = mp.querySelector('.face'); if (!f) return;
    f.classList.add('happy'); setTimeout(() => f.classList.remove('happy'), 800);
  });
  return b;
}
// every card shows a theme and eyes together: redraw the ones that changed, and mark the chosen one
function paintLook() {
  const eyesNow = st.face === 'clock' ? 'clock' : st.eyes;
  for (const b of $$('.lk-card')) {
    const { kind, id } = b.dataset, mp = b.firstChild;
    const skin = kind === 'skin' ? id : st.skin, eyes = kind === 'eyes' ? id : eyesNow;
    const key = skin + ' ' + eyes;
    if (mp.dataset.key !== key) {
      mp.dataset.key = key; mp.dataset.skin = skin; mp.textContent = '';
      const snap = skinSnap(skin); if (snap) mp.appendChild(snap);
      mp.appendChild(faceEl(eyes));
    }
    const on = kind === 'skin' ? st.skin === id : eyesNow === id;
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
  }
}
function partSeg(parts, now, pick) {
  const seg = document.createElement('div'); seg.className = 'seg lk-seg';
  for (const [id, text] of parts) {
    const bt = document.createElement('button'); bt.textContent = text; if (id === now) bt.className = 'on';
    bt.addEventListener('click', () => { pick(id); renderStack(); render(); });
    seg.appendChild(bt);
  }
  return seg;
}
// ---- the Alerts section: what is shown, how it looks, how it sounds, and which app does what
const NOTIF_LOOKS = [['line', 'Line', 'One line on the pill'], ['drip', 'Drop', 'Falls out of the pill, opens into a card with buttons'], ['peek', 'Glance', 'Only who it is from; point at it to read']];
function renderAlerts(pane, s) {
  pane.appendChild(partSeg([['main', 'Alerts'], ['look', 'Look'], ['sound', 'Sound'], ['apps', 'Apps']], alertTab, (id) => { alertTab = id; }));
  const btn = (text, fn) => { const b = document.createElement('button'); b.className = 'go'; b.textContent = text; b.addEventListener('click', fn); return b; };
  if (alertTab === 'main') {
    if (st.noNotifs) {
      const row = document.createElement('div'); row.className = 'srow'; row.innerHTML = '<div class="lbl"><b>Windows hides notifications from Peeky</b><span>Switch Peeky on in the list that opens</span></div>';
      row.appendChild(btn('Allow', () => window.qazi.action('notifprivacy'))); pane.appendChild(row);
    }
    pane.appendChild(muteBar());
    for (const key of SETTINGS_TABS.find((t) => t[0] === 'alerts')[3]) pane.appendChild(settingRow(key, s));
  } else if (alertTab === 'look') {
    for (const [id, name, text] of NOTIF_LOOKS) {
      const b = document.createElement('button'); b.className = 'nl-card'; b.dataset.look = id;
      b.innerHTML = `<span class="nl-pic nl-${id}"><i></i><i></i></span><span class="lbl"><b>${name}</b><span>${text}</span></span>`;
      b.addEventListener('click', () => window.qazi.setSetting('notifStyle', id));
      pane.appendChild(b);
    }
    const foot = document.createElement('div'); foot.className = 'al-foot'; foot.appendChild(btn('Try it', trySample)); pane.appendChild(foot);
  } else if (alertTab === 'sound') {
    const g = document.createElement('div'); g.className = 'lk-grid snd';
    for (const [id, name] of [['off', 'Off'], ...Object.entries(SOUNDS).map(([k, v]) => [k, v[0]])]) {
      const b = document.createElement('button'); b.className = 'lk-card'; b.dataset.sound = id; b.innerHTML = svg(id === 'off' ? 'muted' : 'volume') + '<span></span>'; b.lastChild.textContent = name;
      b.addEventListener('click', () => { window.qazi.setSetting('notifSound', id); playSound(id); });
      g.appendChild(b);
    }
    pane.appendChild(g);
    const row = document.createElement('div'); row.className = 'srow'; row.innerHTML = '<div class="lbl"><b>Loudness</b><span>On top of the volume of Windows</span></div>';
    const seg = document.createElement('div'); seg.className = 'seg'; seg.dataset.level = '1';
    for (const [v, t] of [['low', 'Soft'], ['mid', 'Normal'], ['high', 'Loud']]) { const b = document.createElement('button'); b.textContent = t; b.dataset.v = v; b.addEventListener('click', () => { window.qazi.setSetting('soundLevel', v); st.soundLevel = v; playSound(SOUNDS[st.sound] ? st.sound : 'drop'); }); seg.appendChild(b); }
    row.appendChild(seg); pane.appendChild(row);
    const hint = document.createElement('div'); hint.className = 'al-hint'; hint.textContent = "If you hear two sounds, turn off Windows' own banners in Behaviour."; pane.appendChild(hint);
  } else renderApps(pane);
}
const MODES = [['', 'As usual'], ['silent', 'No sound'], ['off', 'Not at all']];
const modeText = (r) => ((r.until || 0) > Date.now() ? 'Muted ' + untilText(r.until) : r.mode ? (SOUNDS[r.mode] ? SOUNDS[r.mode][0] : MODES.find((m) => m[0] === r.mode)[1]) : 'As usual');
let appOpen = '';
function renderApps(pane) {
  const list = Object.entries(st.appRules).sort((a, b) => (b[1].mode ? 1 : 0) - (a[1].mode ? 1 : 0) || b[1].seen - a[1].seen);
  if (!list.length) { const e = document.createElement('div'); e.className = 'al-hint'; e.textContent = 'Every app that sends a notification shows up here, and can then be silenced, switched off or given its own sound.'; pane.appendChild(e); return; }
  for (const [k, r] of list) {
    const n = { key: k, app: r.name }, known = st.history.find((h) => keyOf(h) === k && h.icon);
    const row = document.createElement('div'); row.className = 'ap-row' + (appOpen === k ? ' open' : ''); row.dataset.app = k;
    const head = document.createElement('button'); head.className = 'ap-head';
    const ic = document.createElement('span'); ic.className = 'ic'; paintIcon(ic, { app: r.name, icon: known && known.icon });
    const nm = document.createElement('b'); nm.textContent = r.name; const m = document.createElement('span'); m.className = 'dim'; m.textContent = modeText(r);
    if (r.mode || r.until > Date.now()) m.classList.add('set');
    head.append(ic, nm, m); head.addEventListener('click', () => { appOpen = appOpen === k ? '' : k; renderStack(); });
    row.appendChild(head);
    if (appOpen === k) {
      const box = document.createElement('div'); box.className = 'ap-opts';
      const add = (text, on, fn) => { const b = document.createElement('button'); b.textContent = text; b.classList.toggle('on', on); b.addEventListener('click', () => { fn(); renderStack(); }); box.appendChild(b); };
      const muted = r.until > Date.now();
      for (const [id, t] of MODES) add(t, !muted && (r.mode || '') === id, () => setRule(n, { mode: id, until: 0 }));
      add(muted ? 'Unmute' : 'Mute 1 hour', muted, () => setRule(n, { until: muted ? 0 : Date.now() + 3600000 }));
      for (const id of Object.keys(SOUNDS)) add(SOUNDS[id][0], !muted && r.mode === id, () => { setRule(n, { mode: id, until: 0 }); playSound(id); });
      row.appendChild(box);
    }
    pane.appendChild(row);
  }
}
function paintAlerts() {
  $$('.nl-card').forEach((b) => b.classList.toggle('on', b.dataset.look === st.look));
  $$('.lk-card[data-sound]').forEach((b) => b.classList.toggle('on', b.dataset.sound === st.sound));
  $$('.seg[data-level] button').forEach((b) => b.classList.toggle('on', b.dataset.v === st.soundLevel));
}

// ---- what an update brought: shown once by itself to people who already had the app, and from Settings at any time
const NEWS = '2.5';
let newsDue = false;
const NEWS_ROWS = [
  ['volume', 'Notification sounds', 'Six of them. Off until you pick one', 'Choose', () => openAlerts('sound')],
  ['spark', 'Three looks', 'A line, a drop that opens into a card, or a glance', 'Choose', () => openAlerts('look')],
  ['belloff', 'Mute for a while', 'All alerts, or one app, for as long as you like', 'Show', () => { st.holdUntil = Date.now() + 6000; setStack(true, 'notifs'); }],
  ['rec', 'Screen recorder', 'With or without sound. The pill is never in the video', 'Try', recOpen],
  ['reply', 'Answer from the pill', 'For apps that allow it, such as Telegram', '', null],
  ['keyb', 'Wrong keyboard language', 'sghl becomes سلام: press Ctrl+Alt+K after typing', '', null],
  ['mic', 'Microphone switch', 'Off for every program at once: Ctrl+Alt+M', '', null],
  ['wand', 'Work on files', 'Drop pictures on the pill: smaller, JPG, PDF, zip', '', null],
];
function renderNews() {
  $('#stack-clear').classList.add('hidden');
  const card = document.createElement('div'); card.className = 'news-card';
  const top = document.createElement('div'); top.className = 'news-top'; top.innerHTML = '<span class="face" data-style="' + st.eyes + '"><i></i><i></i></span><b>New in Peeky</b>';
  card.appendChild(top);
  for (const [icon, title, text, act, fn] of NEWS_ROWS) {
    const row = document.createElement('div'); row.className = 'news-row';
    row.innerHTML = '<span class="ni">' + svg(icon) + '</span><span class="lbl"><b></b><span></span></span>';
    row.querySelector('b').textContent = title; row.querySelector('.lbl span').textContent = text;
    if (fn) { const b = document.createElement('button'); b.className = 'go'; b.textContent = act; b.addEventListener('click', fn); row.appendChild(b); }
    card.appendChild(row);
  }
  const ok = document.createElement('button'); ok.className = 'news-ok'; ok.textContent = 'Got it'; ok.addEventListener('click', () => setStack(false)); card.appendChild(ok);
  stackList.appendChild(card);
}
// not over a film, not while something else is going on
function offerNews() {
  if (!newsDue) return;
  if (st.full || st.typing || st.stackOpen || st.notif) { setTimeout(offerNews, 1500); return; }
  newsDue = false; setStack(true, 'news'); emote('happy', 1500);
}

function renderLook(pane, s) {
  pane.appendChild(partSeg([['theme', 'Theme'], ['eyes', 'Eyes'], ['more', 'More']], lookTab, (id) => { lookTab = id; }));
  if (lookTab === 'more') { for (const key of SETTINGS_TABS.find((t) => t[0] === 'look')[3]) pane.appendChild(settingRow(key, s)); return; }
  const grid = (title, cls) => {
    const h = document.createElement('div'); h.className = 'lk-h'; h.textContent = title;
    const g = document.createElement('div'); g.className = 'lk-grid' + cls;
    pane.append(h, g); return g;
  };
  if (lookTab === 'theme') {
    for (const [title, ids] of [['Minimal', Object.keys(MINIMAL)], ['Animated', ANIMATED]]) {
      const g = grid(title, '');
      for (const id of ids) g.appendChild(lookCard('skin', id, themeName(id)));
    }
  } else {
    const g = grid('The resting pill shows', ' three');
    for (const [id, name] of EYES) g.appendChild(lookCard('eyes', id, name));
    g.appendChild(lookCard('eyes', 'clock', 'Clock'));
  }
}

function saveToolbar(next) {
  st.toolbar = C.normalizeToolbar(next);
  window.qazi.setSetting('toolbar', st.toolbar);
  renderToolbar();
  if (st.stackOpen && st.stackKind === 'settings' && setTab === 'toolbar') {
    const pane = $('.set-pane'), y = pane ? pane.scrollTop : 0;
    renderStack();
    const p2 = $('.set-pane'); if (p2) p2.scrollTop = y;
  }
}

// Pointer-based drag-and-drop so it never clashes with File Shelf HTML5 drops
let tbDrag = null;
function startTbDrag(e, kind, id, icon, label, chipEl) {
  if (e.button !== 0) return;
  const sx = e.clientX, sy = e.clientY, pid = e.pointerId;
  let active = false, ghost = null, lastTarget = null;

  const clearMarks = () => {
    $$('.tb-zone.over').forEach((z) => z.classList.remove('over'));
    $$('.tb-chip.drop-before, .tb-chip.drop-after').forEach((c) => c.classList.remove('drop-before', 'drop-after'));
  };
  const hitTarget = (cx, cy) => {
    const els = document.elementsFromPoint(cx, cy);
    const zoneEl = els.find((el) => el.classList && el.classList.contains('tb-zone'));
    if (!zoneEl) return null;
    const zone = zoneEl.dataset.zone;
    if (kind === 'branch' && zone !== 'bar') return null;
    const chips = [...zoneEl.querySelectorAll(':scope > .tb-chip')];
    let index = chips.length, markEl = null, markCls = '';
    for (let i = 0; i < chips.length; i++) {
      const r = chips[i].getBoundingClientRect();
      if (cy < r.top - 2) { index = i; markEl = chips[i]; markCls = 'drop-before'; break; }
      if (cy >= r.top - 2 && cy <= r.bottom + 2) {
        if (cx < r.left + r.width / 2) { index = i; markEl = chips[i]; markCls = 'drop-before'; break; }
        else { index = i + 1; markEl = chips[i]; markCls = 'drop-after'; }
      }
    }
    return { zone, index, zoneEl, markEl, markCls };
  };
  const onMove = (ev) => {
    if (!active) {
      if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return;
      active = true; st.tbDragging = true; syncMouse();
      try { chipEl.setPointerCapture(pid); } catch { /* ignore */ }
      chipEl.classList.add('dragging');
      ghost = document.createElement('div'); ghost.className = 'tb-ghost';
      ghost.innerHTML = svg(icon) + '<span>' + label + '</span>';
      document.body.appendChild(ghost);
    }
    ghost.style.left = ev.clientX + 'px';
    ghost.style.top = ev.clientY + 'px';
    clearMarks();
    lastTarget = hitTarget(ev.clientX, ev.clientY);
    if (lastTarget) {
      lastTarget.zoneEl.classList.add('over');
      if (lastTarget.markEl) lastTarget.markEl.classList.add(lastTarget.markCls);
    }
  };
  const onUp = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    try { chipEl.releasePointerCapture(pid); } catch { /* ignore */ }
    clearMarks();
    if (ghost) ghost.remove();
    chipEl.classList.remove('dragging');
    tbDrag = null;
    if (active) {
      st.tbDragging = false;
      st.holdUntil = Date.now() + 900;
      if (lastTarget) {
        const next = C.moveToolbarItem(st.toolbar, { kind, id }, { zone: lastTarget.zone, index: lastTarget.index });
        saveToolbar(next);
      }
      syncMouse();
    }
  };
  tbDrag = { kind, id };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
}

function renderToolbarEditor(pane, s) {
  const ed = document.createElement('div'); ed.className = 'tb-ed';

  // Top controls: Icon size + New branch + Reset
  const topRow = document.createElement('div'); topRow.className = 'srow';
  const lbl = document.createElement('div'); lbl.className = 'lbl';
  lbl.innerHTML = '<b>Icon size</b><span>Drag chips below to reorder, branch, or hide</span>';
  topRow.append(lbl, settingControl('iconSize', s));
  ed.appendChild(topRow);

  const mkChip = (kind, id, icon, label) => {
    const ch = document.createElement('div');
    ch.className = 'tb-chip' + (kind === 'branch' ? ' is-branch' : '');
    ch.innerHTML = svg(icon) + '<span>' + label + '</span>';
    ch.title = kind === 'branch' ? 'Drag to reorder this branch on the pill' : 'Drag to reorder, drop into a branch, or drag to Hidden';
    ch.addEventListener('pointerdown', (e) => { e.preventDefault(); startTbDrag(e, kind, id, icon, label, ch); });
    return ch;
  };

  // Zone 1: Main pill bar
  const barSec = document.createElement('div');
  barSec.innerHTML = '<div class="tb-sec-head"><b>Main pill bar</b><span>drag to reorder</span></div>';
  const barZone = document.createElement('div'); barZone.className = 'tb-zone'; barZone.dataset.zone = 'bar'; barZone.dataset.empty = 'Drop icons here';
  for (const entry of st.toolbar.bar) {
    if (typeof entry === 'string') {
      const t = C.TOOL_MAP[entry]; if (t) barZone.appendChild(mkChip('tool', t.id, t.icon, t.label));
    } else if (entry && typeof entry === 'object') {
      barZone.appendChild(mkChip('branch', entry.id, 'branch', `${entry.name} (${entry.items.length})`));
    }
  }
  barZone.classList.toggle('empty', !barZone.children.length);
  barSec.appendChild(barZone);
  ed.appendChild(barSec);

  // Zone 2: Branches (شاخه‌ها)
  const brSec = document.createElement('div');
  const brHead = document.createElement('div'); brHead.className = 'tb-sec-head';
  const brTitle = document.createElement('b'); brTitle.textContent = 'Branches (شاخه‌ها)';
  const acts = document.createElement('div'); acts.className = 'tb-acts';
  const addBr = document.createElement('button'); addBr.className = 'go'; addBr.textContent = '+ Branch';
  addBr.addEventListener('click', () => {
    const next = C.cloneToolbar(st.toolbar);
    const gid = 'g' + (Date.now() % 100000);
    const idx = next.bar.filter((x) => typeof x === 'object').length + 1;
    next.bar.splice(Math.min(2, next.bar.length), 0, { id: gid, name: 'Branch ' + idx, items: [] });
    saveToolbar(next);
  });
  const rst = document.createElement('button'); rst.className = 'go'; rst.textContent = 'Reset';
  rst.addEventListener('click', () => armed(rst, 'Reset? Again', () => saveToolbar(C.cloneToolbar(C.DEFAULT_TOOLBAR))));
  acts.append(addBr, rst);
  brHead.append(brTitle, acts);
  brSec.appendChild(brHead);

  const branches = st.toolbar.bar.filter((x) => typeof x === 'object');
  if (!branches.length) {
    const empty = document.createElement('div'); empty.className = 'dim'; empty.style.fontSize = '10.5px'; empty.textContent = 'Click + Branch to group icons into a subfolder on the pill.';
    brSec.appendChild(empty);
  }
  for (const g of branches) {
    const box = document.createElement('div'); box.className = 'tb-branch-box';
    const hd = document.createElement('div'); hd.className = 'tb-branch-head';
    const nm = document.createElement('input'); nm.type = 'text'; nm.dir = 'auto'; nm.maxLength = 24; nm.value = g.name; nm.title = 'Branch name';
    nm.addEventListener('pointerdown', () => holdKeys(() => nm.focus()));
    nm.addEventListener('focus', () => holdKeys());
    nm.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); nm.blur(); }
      else if (e.key === 'Escape') { e.preventDefault(); nm.value = g.name; nm.blur(); }
    });
    nm.addEventListener('change', () => {
      const next = C.cloneToolbar(st.toolbar);
      const tgt = next.bar.find((x) => typeof x === 'object' && x.id === g.id);
      if (tgt) { tgt.name = nm.value.trim() || 'Branch'; saveToolbar(next); }
    });
    const del = document.createElement('button'); del.title = 'Remove branch (returns its icons to Main bar)'; del.innerHTML = svg('close');
    del.addEventListener('click', () => {
      const next = C.cloneToolbar(st.toolbar);
      const pos = next.bar.findIndex((x) => typeof x === 'object' && x.id === g.id);
      if (pos >= 0) {
        const [removed] = next.bar.splice(pos, 1);
        next.bar.splice(pos, 0, ...(removed.items || []));
        saveToolbar(next);
      }
    });
    hd.append(nm, del);
    const gz = document.createElement('div'); gz.className = 'tb-zone'; gz.dataset.zone = 'group:' + g.id; gz.dataset.empty = 'Drag icons here';
    for (const id of g.items) {
      const t = C.TOOL_MAP[id]; if (t) gz.appendChild(mkChip('tool', t.id, t.icon, t.label));
    }
    gz.classList.toggle('empty', !gz.children.length);
    box.append(hd, gz);
    brSec.appendChild(box);
  }
  ed.appendChild(brSec);

  // Zone 3: Hidden icons
  const hidSec = document.createElement('div');
  hidSec.innerHTML = '<div class="tb-sec-head"><b>Hidden</b><span>still available via Command Bar</span></div>';
  const hidZone = document.createElement('div'); hidZone.className = 'tb-zone'; hidZone.dataset.zone = 'hidden'; hidZone.dataset.empty = 'Drag icons here to hide them';
  for (const id of st.toolbar.hidden) {
    const t = C.TOOL_MAP[id]; if (t) hidZone.appendChild(mkChip('tool', t.id, t.icon, t.label));
  }
  hidZone.classList.toggle('empty', !hidZone.children.length);
  hidSec.appendChild(hidZone);
  ed.appendChild(hidSec);

  pane.appendChild(ed);
}

const toggleOn = (key, s) => (key === 'autoStart' ? !!s.autoStartOn : key === 'smallPlayer' ? s[key] === true : s[key] !== false);
const folderName = (dir, n) => dir.replace(/[\\/]+$/, '').split(/[\\/]/).slice(-(n || 1)).join('\\');
// the buttons that name a folder or a device: what they say, and the whole of it
const NAMED = {
  beamDir: (s) => (s.beamDir ? [folderName(s.beamDir), s.beamDir] : ['Ask the first time', 'The first file from the phone asks where to save']),
  recDir: (s) => [folderName(String(s.recFolder || ''), 2), s.recFolder],
  recMicDev: (s) => (s.recMicDev ? [s.recMicDev.name, s.recMicDev.name] : ['Same as Windows', 'The microphone Windows uses']),
  recSoundDev: (s) => (s.recSoundDev ? [s.recSoundDev.name, s.recSoundDev.name] : ['Same as Windows', 'The speakers Windows uses']),
};
// new values are written into the rows that are there: nothing is rebuilt, so nothing flickers and switches slide
function patchSettings(s) {
  if (setTab === 'look' && lookTab !== 'more') { if (!$('.lk-card')) return false; paintLook(); return true; }
  if (setTab === 'alerts' && alertTab !== 'main') { if (alertTab === 'apps') return $$('.ap-row').length === Object.keys(st.appRules).length; paintAlerts(); return true; }
  const rows = $$('.set-pane .srow[data-key]');
  if (!rows.length) return false;
  for (const row of rows) {
    const key = row.dataset.key, [type, , , a, b, unit] = SETTINGS[key], ctl = row.lastElementChild;
    if (type === 'toggle') ctl.classList.toggle('on', toggleOn(key, s));
    else if (type === 'seg') {
      const now = s[key] || (key === 'iconSize' ? 'large' : a[0][0]);
      for (const bt of ctl.children) bt.classList.toggle('on', bt.dataset.v === now);
    } else if (type === 'step') ctl.querySelector('.num').textContent = clamp(Number(s[key]) || a, a, b) + unit;
    else if (NAMED[key]) [ctl.textContent, ctl.title] = NAMED[key](s);
  }
  return true;
}
function settingControl(key, s) {
  const [type, , , a, b, unit] = SETTINGS[key];
  if (type === 'toggle') {
    const sw = document.createElement('button'); sw.className = 'sw' + (toggleOn(key, s) ? ' on' : '');
    sw.addEventListener('click', () => { const on = !sw.classList.contains('on'); sw.classList.toggle('on', on); window.qazi.setSetting(key, on); });
    return sw;
  }
  if (type === 'seg') {
    const seg = document.createElement('div'); seg.className = 'seg';
    const curVal = s[key] || (key === 'iconSize' ? 'large' : a[0][0]);
    for (const [val, text] of a) {
      const bt = document.createElement('button'); bt.textContent = text; bt.dataset.v = val; if (curVal === val) bt.className = 'on';
      bt.addEventListener('click', () => window.qazi.setSetting(key, val));
      seg.appendChild(bt);
    }
    return seg;
  }
  if (type === 'step') {
    const cur = clamp(Number(s[key]) || a, a, b), box = document.createElement('div'); box.className = 'stepper';
    const mk = (icon, d) => { const bt = document.createElement('button'); bt.className = 'ib small'; bt.innerHTML = svg(icon); bt.addEventListener('click', () => window.qazi.setSetting(key, clamp((Number(st.settings[key]) || a) + d, a, b))); return bt; };
    const num = document.createElement('span'); num.className = 'num'; num.textContent = cur + unit;
    box.append(mk('minus', -1), num, mk('plus', 1));
    return box;
  }
  const bt = document.createElement('button'); bt.className = 'go'; bt.textContent = a;
  if (NAMED[key]) { [bt.textContent, bt.title] = NAMED[key](s); bt.classList.add('path'); }
  bt.addEventListener('click', () => {
    if (key === 'tour' || key === 'news') setStack(true, key);
    else if (key === 'beamDir') window.qazi.beamPickDir();
    else if (key === 'recDir') window.qazi.recPlace('pick');
    else if (key === 'recMicDev' || key === 'recSoundDev') { const b = bt.getBoundingClientRect(); recMenu(key === 'recMicDev' ? 'mic' : 'sound', b.left - 60, b.bottom + 4, null); }
    else window.qazi.action(key);
  });
  return bt;
}
function renderSettings() {
  $('#stack-clear').classList.add('hidden');
  const s = st.settings || {};
  const card = document.createElement('div'); card.className = 'set-card';
  const tabs = document.createElement('div'); tabs.className = 'set-tabs';
  for (const [id, icon, name] of SETTINGS_TABS) {
    if (id === 'rec' && !st.canRecord) continue;
    const t = document.createElement('button'); t.className = id === setTab ? 'on' : ''; t.innerHTML = svg(icon); t.appendChild(document.createTextNode(name));
    t.addEventListener('click', () => { setTab = id; renderStack(); });
    tabs.appendChild(t);
  }
  const ver = document.createElement('span'); ver.className = 'set-ver'; ver.textContent = (s.appName || 'Peeky') + ' ' + (s.version || '');
  tabs.appendChild(ver);
  const pane = document.createElement('div'); pane.className = 'set-pane';
  if (st.update) {       // a downloaded update is the first thing in every section, where it can be seen
    const up = document.createElement('div'); up.className = 'set-upd';
    const l = document.createElement('div'); l.className = 'lbl';
    const b = document.createElement('b'); b.textContent = 'Version ' + st.update + ' is ready';
    const d = document.createElement('span'); d.textContent = s.autoUpdate !== false ? 'Installs by itself when you step away' : 'Takes a few seconds, then Peeky is back';
    l.append(b, d);
    const go = document.createElement('button'); go.className = 'go solid'; go.textContent = 'Install now';
    go.addEventListener('click', () => { go.textContent = 'Installing…'; window.qazi.updateInstall(); });
    up.append(l, go); pane.appendChild(up);
  }
  if (setTab === 'toolbar') {
    renderToolbarEditor(pane, s);
  } else if (setTab === 'look') {
    renderLook(pane, s);
  } else if (setTab === 'alerts') {
    renderAlerts(pane, s);
  } else {
    const tab = SETTINGS_TABS.find((t) => t[0] === setTab) || SETTINGS_TABS[0];
    for (const key of tab[3]) if (key !== 'autoUpdate' || !s.store) pane.appendChild(settingRow(key, s));
  }
  if (setTab === 'general' && !st.update) {
    const row = document.createElement('div'); row.className = 'srow';
    const l = document.createElement('div'); l.className = 'lbl'; const b = document.createElement('b'); b.textContent = 'Updates'; l.appendChild(b);
    const h = document.createElement('span'); h.textContent = 'You have ' + (s.version || '') + (s.store ? '. The Microsoft Store brings new ones' : ''); l.appendChild(h);
    const up = document.createElement('button'); up.className = 'go'; up.textContent = s.store ? 'Open the Store' : 'Check now';
    up.addEventListener('click', async () => {
      if (s.store) { window.qazi.action('storeupdates'); return; }
      up.textContent = 'Checking…';
      const r = await window.qazi.updateCheck();
      if (r.startsWith('ready')) { st.update = r.slice(6); syncToolStates(); renderStack(); return; }
      up.textContent = r === 'none' ? 'Up to date' : 'Could not check';
    });
    row.append(l, up); pane.appendChild(row);
  }
  card.append(tabs, pane);
  stackList.appendChild(card);
  if (setTab === 'look') paintLook();      // the cards are in the page now
  if (setTab === 'alerts') paintAlerts();
}
function settingRow(key, s) {
  const [, label, hint] = SETTINGS[key];
  const row = document.createElement('div'); row.className = 'srow'; row.dataset.key = key;
  const l = document.createElement('div'); l.className = 'lbl';
  const b = document.createElement('b'); b.textContent = label; l.appendChild(b);
  if (hint) { const h = document.createElement('span'); h.textContent = hint; l.appendChild(h); }
  row.append(l, settingControl(key, s));
  return row;
}
// What Peeky can do: one row per feature, under the pill. A click on a row tries the thing itself.
const TOUR = [
  ['cmd', 'Command bar', 'Calc, dates, shutdown, actions & search in one line', 'cmd', 'Ctrl Alt Space'],
  ['pinshot', 'Pin screenshot', 'Float any screen area on top (scroll zoom, Ctrl+scroll opacity)', 'pin', 'Ctrl Alt P'],
  ['qr', 'QR scan', 'Drag a box around any QR code on screen', 'qr', 'Ctrl Alt Q'],
  ['power', 'Shutdown timer', 'Schedule PC shutdown, sleep or restart with live countdown', 'power'],
  ['bell', 'Notifications & OTP', 'One-click copy for 2FA verification codes right on the pill', 'inbox'],
  ['scan', 'Text grab', 'Drag a box on the screen, English & Persian OCR', 'ocr', 'Ctrl Alt T'],
  ['jot', 'Notes & reminders', 'Shamsi, Qamari & Gregorian date/time reminders', 'notes', 'Ctrl Alt N'],
  ['branch', 'Custom toolbar', 'Drag & drop icons into branches or hide them in Settings', 'toolbar'],
  ['clipboard', 'Clipboard history', 'Text & images with pins, screen-pin and OCR', 'clips'],
  ['key', 'Passwords', 'Encrypted with Windows DPAPI, auto-clears in 30s', 'vault'],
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
      row.addEventListener('click', () => {
        st.holdUntil = Date.now() + 6000;
        if (act === 'toolbar') { setTab = 'toolbar'; setStack(true, 'settings'); return; }
        runTool(act);
      });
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
  if (what === 'cmd') {
    if (st.cmdMode) closeCmd(true);
    else { st.holdUntil = Date.now() + 1500; openCmd(); }
  } else if (what === 'note' && !st.typing) {
    st.holdUntil = Date.now() + 1500; quickNote();
  } else if (what === 'mic') toggleMic();
});

// ------------------------------------------------------------ the face
const face = $('#i-face');
let emoteT = 0;
const MOODS = ['blink', 'wink', 'squint', 'wide', 'look-l', 'look-r', 'sleepy', 'happy'];
function emote(name, ms) {
  face.classList.remove(...MOODS); face.classList.add(name); clearTimeout(emoteT);
  emoteT = setTimeout(() => face.classList.remove(name), ms);
}
const blink = () => emote('blink', 130);
(function faceLoop() {
  if (cur === 'idle' && !st.tucked && st.face === 'eyes' && !MOODS.some((m) => face.classList.contains(m))) {
    const r = Math.random(), night = new Date().getHours() < 6;
    if (night && r < 0.45) emote('sleepy', 2800);
    else if (r < 0.6) blink();
    else if (r < 0.72) { blink(); setTimeout(blink, 250); }
    else if (r < 0.84) { emote('look-l', 650); setTimeout(() => emote('look-r', 650), 700); }
    else if (r < 0.91) emote('happy', 1300);
    else if (r < 0.96) emote('wink', 380);
    else emote('squint', 900);
  }
  setTimeout(faceLoop, 1700 + Math.random() * 3600);
})();
// the eyes follow the cursor a little when it comes near
window.qazi.onCursor(({ x, y }) => {
  const dx = x - window.innerWidth / 2, dy = y - 26, d = Math.hypot(dx, dy);
  const k = d < 420 && d > 1 ? Math.min(1, d / 120) : 0;
  face.style.setProperty('--lx', (k ? dx / d * 2.4 * k : 0).toFixed(2) + 'px');
  face.style.setProperty('--ly', (k ? dy / d * 1.6 * k : 0).toFixed(2) + 'px');
});

// ------------------------------------------------------------ boot
let hinted = false, toured = false, newsLooked = false;
const applySettings = (s) => {
  if (!s) return;
  st.autoHide = s.autoHide !== false;
  st.hideVideo = s.hideVideo !== false;
  st.notifMs = clamp(Number(s.notifSeconds) || 4, 2, 15) * 1000;
  st.deviceAlerts = s.deviceAlerts !== false;
  st.shelfOn = s.shelf !== false;
  st.visuals = s.visuals !== false;
  st.otpDetect = s.otpDetect !== false;
  st.smallPlayer = s.smallPlayer === true;
  st.iconSize = s.iconSize === 'normal' ? 'normal' : 'large';
  document.body.classList.toggle('icons-lg', st.iconSize === 'large');
  st.toolbar = C.normalizeToolbar(s.toolbar);
  st.canRecord = s.canRecord === true;
  if (!st.canRecord) { const no = (x) => x !== 'rec'; st.toolbar.bar = st.toolbar.bar.filter(no); st.toolbar.hidden = st.toolbar.hidden.filter(no); for (const g of st.toolbar.bar) if (g.items) g.items = g.items.filter(no); }
  st.rec.sound = s.recSound !== false; st.rec.mic = s.recMic === true; st.rec.soundDev = s.recSoundDev || null; st.rec.micDev = s.recMicDev || null; st.recHide = s.recHide === true; paintRec();
  st.skin = ALL_SKINS.includes(s.skin) ? s.skin : 'black';
  document.body.dataset.skin = st.skin;
  document.body.classList.toggle('skin-neon', st.skin === 'neon');
  document.body.classList.toggle('light', st.skin in LIGHT);
  if (st.skin in LIGHT) skyA = 0;       // no dark skin fading out under dark text
  st.eyes = EYES.some(([id]) => id === s.eyes) ? s.eyes : 'classic';
  face.dataset.style = st.eyes;
  applyPal();
  st.musicTheme = THEMES[s.musicTheme] ? s.musicTheme : 'sky';
  st.smartCopy = s.smartCopy !== false;
  st.react = s.musicReact !== false;
  if (s.netAlerts === false) { st.net = { online: true, vpn: '', proxy: false }; paintStatus(); }
  st.calendar = CALENDARS.includes(s.calendar) ? s.calendar : 'gregorian';
  st.face = s.face === 'clock' ? 'clock' : 'eyes';
  st.look = ['line', 'drip', 'peek'].includes(s.notifStyle) ? s.notifStyle : 'line';
  st.sound = SOUNDS[s.notifSound] ? s.notifSound : 'off';
  st.soundLevel = LOUD[s.soundLevel] ? s.soundLevel : 'mid';
  st.appRules = s.appRules && typeof s.appRules === 'object' ? { ...s.appRules } : {};
  $('#n-eyes').dataset.style = st.eyes;
  const mutedTill = Number(s.quietUntil) || 0;      // kept over a restart or an update
  if (mutedTill !== st.quietUntil) { st.quietUntil = mutedTill - Date.now() > 2 * 86400000 ? 0 : mutedTill; paintQuiet(); }
  st.settings = s; st.lastUser = s.lastUser || '';
  st.gen.len = Number(s.vaultLength) || 18; st.gen.symbols = s.vaultSymbols !== false;
  renderToolbar();
  if (st.stackOpen && st.stackKind === 'settings' && (setTab === 'toolbar' || !patchSettings(s))) { const pane = $('.set-pane'), y = pane ? pane.scrollTop : 0; renderStack(); const p2 = $('.set-pane'); if (p2) p2.scrollTop = y; }
  tick(); render();
  if (!newsLooked) {
    newsLooked = true;
    if (s.newsSeen !== NEWS) { if (s.toured) { newsDue = true; setTimeout(offerNews, 2500); } else window.qazi.setSetting('newsSeen', NEWS); }      // someone new gets the tour instead
  }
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
const jalaliToGregorian = C.jalaliToGregorian;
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
    if (y >= 1436 && y <= 1599) {
      const [gy, gm, gd] = C.hijriToGregorian(y, mo, d);
      const [sy, sm, sd] = C.gregorianToJalali(gy, gm, gd);
      const sh = `${sy}/${pad(sm)}/${pad(sd)}`, g = `${gy}-${pad(gm)}-${pad(gd)}`;
      return { icon: 'cal', title: sh, text: g + ' · click to copy', act: copyIt(sh) };
    }
    if (y >= 1300 && y <= 1435) {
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
window.qazi.onQr((r) => {
  st.muteClipUntil = Date.now() + 1500;
  if (!r.ok) { showHud('qr', 'QR scan', r.why || 'No QR code found', 2400, 'faded'); return; }
  if (r.kind === 'url') {
    let host = r.text; try { host = new URL(r.text).host.replace(/^www\./, ''); } catch { /* keep raw */ }
    showHud('qr', 'QR · ' + host, 'click to open · copied', 4800, 'blue pop');
    st.hudAct = () => window.qazi.openUrl(r.text);
    views.hud.classList.add('act');
  } else if (r.kind === 'wifi') {
    showHud('wifi', 'Wi-Fi · ' + (r.ssid || 'QR'), r.pass ? 'Password copied' : 'Copied', 3200, 'green pop');
  } else {
    showHud('qr', 'QR copied', String(r.text).replace(/\s+/g, ' '), 3200, 'green pop');
  }
  emote('happy', 1100);
});
window.qazi.onPinMsg((m) => {
  if (m && m.title === 'Copied') st.muteClipUntil = Date.now() + 1500;
  showHud('pinshot', m.title || 'Pinned', m.text || '', 2600, 'pop');
});
window.qazi.onPins((m) => {
  st.pinsCount = Number(m && m.count) || 0;
});
window.qazi.onClip((c) => {
  if (Date.now() < st.muteClipUntil) return;
  const s = c.kind === 'text' && st.smartCopy && c.text ? smart(c.text) : null;
  if (s) { showHud(s.icon, s.title, s.text, 4200, s.tone, { ambient: true, act: s.act, color: s.color }); return; }
  const beside = { ambient: true };
  if (c.kind === 'text') showHud('copy', 'Copied', c.preview, 1500, '', beside);
  else if (c.kind === 'image') showHud('image', 'Copied', 'image', 1400, '', beside);
  else if (c.kind === 'files') showHud('file', 'Copied', 'files', 1400, '', beside);
  else showHud('copy', 'Copied', '', 1200, '', beside);
});
// a browser download finished: one line, click to open it
window.qazi.onDownload((d) => {
  showNotif({ app: 'Download finished', title: d.name, body: d.size + (d.risky ? ' · click to show in folder' : ' · click to open'), icon: d.icon, action: 'download', path: d.path });
});
window.qazi.onSettings(applySettings);
window.qazi.getSettings().then(applySettings);
window.qazi.powerStatus().then(applyPower);
window.qazi.pinsCount().then((n) => { st.pinsCount = Number(n) || 0; });
document.body.classList.add('icons-lg');
renderToolbar();
paintVol(); tick(); updateBadge(); paintStatus(); render();
window.__qazi = { trySample, playSound, st, timer, showNotif, onNotif, onMedia, render, setStack, showHud, setShelf, quickNote, parseReminder, guessSite, emote, ask, tick, smart, calc, jalaliToGregorian, openCmd, renderToolbar, applyPower, levels, fake: (v) => { st.fakeLevels = v; } };   // debug hooks
})();
