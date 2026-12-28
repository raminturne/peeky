/* The page's only door to the Rust side: window.qazi */
(() => {
'use strict';
const { invoke } = window.__TAURI__.core, { listen } = window.__TAURI__.event;
const on = (ev) => (cb) => { listen(ev, (e) => cb(e.payload)); };
const quiet = (p) => p.catch(() => {});

// dropped files come without paths; the host turns the file objects back into paths
let dropSeq = 0;
const dropWait = new Map();
listen('drop-paths', (e) => { const done = dropWait.get(e.payload.token); if (done) { dropWait.delete(e.payload.token); done(e.payload.paths || []); } });

window.qazi = {
  onCursor: on('cursor'), onHelper: on('helper'), onSettings: on('settings'), onClip: on('clip'), onDownload: on('download'),
  onShelf: on('shelf'), onShelfDragging: on('shelf-dragging'), onClips: on('clips'), onLevels: on('levels'),
  onPress: on('press'), onRelease: on('release'), onOpen: on('open'), onHotkey: on('hotkey'), onLayout: on('layout'), onRec: on('rec'), onRecLevel: on('rec-level'), onNotes: on('notes'), onVault: on('vault'), onOcr: on('ocr'), onOcrRead: on('ocr-read'), onQr: on('qr'), onPinMsg: on('pin-msg'), onPins: on('pins'), onPower: on('power'), onPowerWarn: on('power-warn'), onSpeedo: on('speedo'), onBeam: on('beam'), onMon: on('mon'), onDownloading: on('downloading'),

  setInteractive: (v) => quiet(invoke('set_interactive', { on: !!v })),
  setTyping: (v, restore) => invoke('set_typing', { on: !!v, restore: !!restore }).catch(() => ({})),
  lostClick: (info) => quiet(invoke('lost_click', { info: String(info) })),

  media: (cmd) => quiet(invoke('media', { cmd })),
  seek: (ms) => quiet(invoke('seek', { ms })),
  setVolume: (v) => quiet(invoke('set_volume', { v })),
  toggleMute: () => quiet(invoke('toggle_mute')),
  setViz: (v) => quiet(invoke('set_viz', { on: !!v })),

  activate: (id, aumid) => quiet(invoke('notif_act', { id: String(id), aumid: aumid || '' })),
  dismiss: (id) => quiet(invoke('notif_dismiss', { id: String(id) })),
  reply: (id, aumid, text) => invoke('notif_reply', { id: String(id), aumid: aumid || '', text }).catch(() => false),
  setMic: (mute) => invoke('mic_set', { mute: !!mute }).catch(() => null),
  rec: (cmd, sound, mic) => invoke('rec', { cmd, sound: !!sound, mic: !!mic }).catch(() => false),
  recDevices: () => invoke('rec_devices').catch(() => null),
  recPlace: (what) => quiet(invoke('rec_place', { what })),
  layoutConvert: (text) => invoke('layout_convert', { text }).catch(() => ''),
  filesDo: (action, paths, kb) => invoke('files_do', { action, paths, kb: kb || 0 }).catch(() => ({ ok: false, why: 'something went wrong' })),
  clearNotifs: () => quiet(invoke('notif_clear')),
  hintShown: () => quiet(invoke('settings_set', { key: 'dndHint', value: true })),

  pathsFor(files) {
    return new Promise((resolve) => {
      const list = [...files];
      if (!list.length || !(window.chrome && chrome.webview && chrome.webview.postMessageWithAdditionalObjects)) { resolve(list.map(() => '')); return; }
      const token = 'd' + (++dropSeq);
      dropWait.set(token, resolve);
      setTimeout(() => { if (dropWait.delete(token)) resolve(list.map(() => '')); }, 1500);
      try { chrome.webview.postMessageWithAdditionalObjects('island-drop:' + token, list); } catch { dropWait.delete(token); resolve(list.map(() => '')); }
    });
  },
  shelfAdd: (paths) => invoke('shelf_add', { paths }),
  shelfAddData: (name, type, buf) => invoke('shelf_add_data', new Uint8Array(buf), { headers: { 'x-name': encodeURIComponent(name || ''), 'x-type': encodeURIComponent(type || '') } }),
  shelfAddUrl: (url) => invoke('shelf_add_url', { url }),
  shelfGet: () => invoke('shelf_get'),
  shelfRemove: (path) => quiet(invoke('shelf_remove', { path })),
  shelfClear: () => quiet(invoke('shelf_clear')),
  shelfReveal: (path) => quiet(invoke('shelf_reveal', { path })),
  shelfDrag: (paths) => quiet(invoke('shelf_drag', { paths })),
  openDownload: (path) => quiet(invoke('open_download', { path })),

  clipsGet: () => invoke('clips_get'),
  clipCopy: (id) => quiet(invoke('clip_copy', { id })),
  clipPin: (id) => quiet(invoke('clip_pin', { id })),
  clipRemove: (id) => quiet(invoke('clip_remove', { id })),
  clipsClear: () => quiet(invoke('clips_clear')),
  copy: (text) => quiet(invoke('copy_text', { text })),

  getSettings: () => invoke('settings_get'),
  setSetting: (key, value) => quiet(invoke('settings_set', { key, value })),
  setCalendar: (value) => quiet(invoke('settings_set', { key: 'calendar', value })),
  action: (name) => quiet(invoke('action', { name })),
  ocrDone: (text, conf) => quiet(invoke('ocr_done', { text: String(text || ''), conf: Number(conf) || 0 })),
  pinClip: () => invoke('pin_clip').catch(() => false),
  pinClipId: (id) => invoke('pin_clip_id', { id }).catch(() => false),
  ocrClipId: (id) => invoke('ocr_clip_id', { id }).catch(() => false),
  qrClipId: (id) => invoke('qr_clip_id', { id }).catch(() => false),
  pinsCloseAll: () => invoke('pins_close_all').catch(() => 0),
  pinsCount: () => invoke('pins_count').catch(() => 0),
  powerSchedule: (action, seconds) => invoke('power_schedule', { action, seconds }).catch(() => ({ active: false })),
  powerCancel: () => invoke('power_cancel').catch(() => ({ active: false })),
  powerStatus: () => invoke('power_status').catch(() => ({ active: false })),
  powerNow: (action) => invoke('power_now', { action }).catch(() => false),
  speedo: (cmd, more) => invoke('speedo_cmd', { cmd, ...(more || {}) }).catch(() => ({ ok: false })),
  updateCheck: () => invoke('update_check').catch(() => 'failed'),
  updateInstall: () => invoke('update_install').catch(() => false),
  openUrl: (url) => quiet(invoke('open_url', { url })),

  notesGet: () => invoke('notes_get'),
  noteSave: (id, text, remind) => invoke('note_save', { id: id || null, text, remind: remind || 0 }),
  notePin: (id) => invoke('note_pin', { id }),
  noteFired: (id) => invoke('note_fired', { id }),
  noteRemove: (id) => invoke('note_remove', { id }),

  vaultList: () => invoke('vault_list'),
  vaultGenerate: (len, symbols) => invoke('vault_generate', { len, symbols: !!symbols }),
  vaultSave: (site, user, pass) => invoke('vault_save', { site, user, pass }).catch(() => 0),     // the new entry's id, 0 = not saved
  vaultEdit: (id, site, user, pass) => invoke('vault_edit', { id, site, user, pass: pass !== undefined && pass !== null ? pass : null }).catch(() => false),
  beamStart: () => invoke('beam_start').catch(() => ({ ok: false, why: 'Could not start' })),
  setMon: (v) => quiet(invoke('set_mon', { on: !!v })),
  beamPickDir: () => invoke('beam_pick_dir').catch(() => ''),
  beamStop: (force) => invoke('beam_stop', { force: !!force }).catch(() => false),
  fgContext: () => invoke('fg_context').catch(() => ({})),
  vaultCopy: (id, what) => invoke('vault_copy', { id, what }),
  copySecret: (text) => invoke('copy_secret', { text }),
  vaultReveal: (id) => invoke('vault_reveal', { id }),
  vaultRemove: (id) => invoke('vault_remove', { id }),
};
window.addEventListener('error', (e) => quiet(invoke('debug_out', { text: '[page error] ' + e.message + ' @' + e.lineno })));
})();
