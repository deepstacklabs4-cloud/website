// All app data lives in one object shaped like the Android app's backup file, saved in the
// browser's localStorage (works on iOS 9, where IndexedDB is unreliable). Swap load()/persist()
// for a server later if logins are added.

const KEY = 'tablereads.data.v1';
const PREFS_KEY = 'tablereads.prefs.v1';

export const defaultSettings = () => ({
  seatCount: 8, dealerSeat: 1, stakes: '', handNumber: 1, keepScreenOn: true, appMode: 'full', stealth: false,
  featSessions: true, featQuickStats: true, featSeatStats: true, heroPlayerId: 0, featRanges: true, rangeLegend: '',
  appLock: false, currency: 'USD', customCurrencies: '',
});

function empty() {
  return { players: [], notes: [], seats: [], hands: [], actions: [], sessions: [], options: [], ranges: [], sightings: [], settings: defaultSettings() };
}

export let db = empty();
export let prefs = { navbar: ['ranges', 'hands'], lang: 'auto', tableTip: true, live: null, record: false };
export let saveError = null;

const listeners = [];
export function subscribe(fn) { listeners.push(fn); return () => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); }; }
function notify() { listeners.slice().forEach(f => f()); }

function storageOk() {
  try { localStorage.setItem('tr.test', '1'); localStorage.removeItem('tr.test'); return true; } catch (e) { return false; }
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw);
      db = Object.assign(empty(), d);
      db.settings = Object.assign(defaultSettings(), d.settings || {});
    }
  } catch (e) { /* keep empty */ }
  try {
    const p = localStorage.getItem(PREFS_KEY);
    if (p) prefs = Object.assign(prefs, JSON.parse(p));
  } catch (e) { /* ignore */ }
  if (!storageOk()) saveError = 'private';
  // Ask newer browsers not to clear our data when space runs low.
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* ignore */ }
}

let timer = null;
function persistNow() {
  timer = null;
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    saveError = null;
  } catch (e) {
    saveError = storageOk() ? 'full' : 'private';
    notify();
  }
}
export function flush() { if (timer) { clearTimeout(timer); persistNow(); } }

/** Change data, then save and redraw. */
export function update(fn) {
  if (fn) fn(db);
  if (timer) clearTimeout(timer);
  timer = setTimeout(persistNow, 250);
  notify();
}
export function updatePrefs(fn) { fn(prefs); update(); }

export function nextId(list) { let m = 0; list.forEach(x => { if (x.id > m) m = x.id; }); return m + 1; }
export const now = () => Date.now();

// ---- Lookups ----
export const playerById = id => { for (let i = 0; i < db.players.length; i++) if (db.players[i].id === id) return db.players[i]; return null; };
export const notesFor = id => db.notes.filter(n => n.playerId === id).sort((a, b) => b.createdAt - a.createdAt);
export const seatOf = n => { for (let i = 0; i < db.seats.length; i++) if (db.seats[i].seatNumber === n) return db.seats[i]; return null; };
export const tagList = p => (p.tags || '').split('|').map(s => s.trim()).filter(Boolean);
export const liveSession = () => db.sessions.filter(s => s.endAt == null)[0] || null;
export const liveLocation = () => { const s = liveSession(); return s && s.location ? s.location : null; };

export function newPlayer(fields) {
  const t = now();
  return Object.assign({
    id: nextId(db.players), name: '', description: '', playerType: 'Unknown', rangeStyle: 'Unknown', tags: '',
    threeBetHands: '', overvaluedHands: '', bluffsAndTells: '', notes: '', hands: 0, vpip: 0, pfr: 0, threeBet: 0,
    createdAt: t, updatedAt: t, lastSeenAt: 0, usualLocation: '', archived: false, saved: true, thinkingLevel: '', seesMeAs: '',
  }, fields);
}

export function seatPlayer(seat, playerId) {
  // A player can only sit in one seat.
  db.seats.forEach(s => { if (s.playerId === playerId) s.playerId = null; });
  const s = seatOf(seat);
  if (s) s.playerId = playerId; else db.seats.push({ seatNumber: seat, playerId });
  const p = playerById(playerId);
  const t = now();
  if (p) { p.lastSeenAt = t; p.archived = false; }
  if (playerId !== db.settings.heroPlayerId) db.sightings.push({ id: nextId(db.sightings), playerId, at: t });
}

export function deletePlayer(id) {
  db.players = db.players.filter(p => p.id !== id);
  db.notes = db.notes.filter(n => n.playerId !== id);
  db.sightings = db.sightings.filter(n => n.playerId !== id);
  db.seats.forEach(s => { if (s.playerId === id) s.playerId = null; });
  db.actions.forEach(a => { if (a.playerId === id) a.playerId = null; });
  if (db.settings.heroPlayerId === id) db.settings.heroPlayerId = 0;
}

// ---- Backup (same file format as the Android app, version 3) ----
export function exportBackup() {
  const s = db.settings;
  const root = {
    format: 'table-reads-backup', version: 3, exportedAt: now(),
    players: db.players, notes: db.notes,
    seats: db.seats.map(x => ({ seatNumber: x.seatNumber, playerId: x.playerId == null ? null : x.playerId })),
    hands: db.hands, actions: db.actions, sessions: db.sessions,
    options: db.options.map(o => ({ kind: o.kind, value: o.value })),
    ranges: db.ranges,
    settings: {
      seatCount: s.seatCount, dealerSeat: s.dealerSeat, stakes: s.stakes, handNumber: s.handNumber, keepScreenOn: s.keepScreenOn,
      appMode: s.appMode, stealth: s.stealth, featSessions: s.featSessions, featQuickStats: s.featQuickStats, featSeatStats: s.featSeatStats,
      heroPlayerId: s.heroPlayerId, featRanges: s.featRanges, rangeLegend: s.rangeLegend, appLock: s.appLock, currency: s.currency,
      customCurrencies: s.customCurrencies,
    },
  };
  return JSON.stringify(root, null, 2);
}

const str = (v, d) => (typeof v === 'string' ? v : (v == null ? (d || '') : String(v)));
const num = (v, d) => (typeof v === 'number' && !isNaN(v) ? v : (v != null && v !== '' && !isNaN(+v) ? +v : d));
const bool = (v, d) => (typeof v === 'boolean' ? v : (v == null ? d : v === 'true' || v === 1));
const arr = v => (Object.prototype.toString.call(v) === '[object Array]' ? v : []);

/** Replaces all data with a backup's contents. Returns the number of players restored. Throws a friendly message on bad files. */
export function importBackup(text) {
  let root;
  try { root = JSON.parse(String(text).replace(/^\uFEFF/, '').trim()); } catch (e) { throw new Error("This isn't a Table Reads backup. Copy the whole file, from the first { to the last }."); }
  if (!root || root.format !== 'table-reads-backup') throw new Error("This file isn't a Table Reads backup.");
  const legacyNotes = [];
  const players = arr(root.players).map(o => {
    const p = {
      id: num(o.id, 0), name: str(o.name), description: str(o.description), playerType: str(o.playerType, 'Unknown') || 'Unknown',
      rangeStyle: str(o.rangeStyle, 'Unknown') || 'Unknown', tags: str(o.tags), threeBetHands: '', overvaluedHands: '', bluffsAndTells: '', notes: '',
      hands: num(o.hands, 0), vpip: num(o.vpip, 0), pfr: num(o.pfr, 0), threeBet: num(o.threeBet, 0),
      createdAt: num(o.createdAt, 0), updatedAt: num(o.updatedAt, 0), lastSeenAt: num(o.lastSeenAt, 0), usualLocation: str(o.usualLocation),
      archived: bool(o.archived, false), saved: bool(o.saved, true), thinkingLevel: str(o.thinkingLevel), seesMeAs: str(o.seesMeAs),
    };
    // Backups from before 0.9.14 can still have reads in the old boxes: turn them into notes.
    [['threeBetHands', '3-bet'], ['overvaluedHands', 'Overvalues'], ['bluffsAndTells', 'Bluff'], ['notes', 'General']].forEach(([k, cat]) => {
      const v = str(o[k]).trim();
      if (v) legacyNotes.push({ playerId: p.id, text: v, category: cat, createdAt: p.updatedAt });
    });
    return p;
  });
  const ids = {}; players.forEach(p => { ids[p.id] = true; });
  const notes = arr(root.notes).map(o => ({
    id: num(o.id, 0), playerId: num(o.playerId, 0), text: str(o.text), category: str(o.category, 'General') || 'General', createdAt: num(o.createdAt, 0),
  })).filter(n => ids[n.playerId]);
  let nid = 0; notes.forEach(n => { if (n.id > nid) nid = n.id; });
  legacyNotes.forEach(n => { n.id = ++nid; notes.push(n); });
  const seats = arr(root.seats).map(o => ({ seatNumber: num(o.seatNumber, 0), playerId: o.playerId == null || !ids[o.playerId] ? null : num(o.playerId, null) }));
  const hands = arr(root.hands).map(o => ({
    id: num(o.id, 0), handNumber: num(o.handNumber, 0), dealerSeat: num(o.dealerSeat, 0), seatCount: num(o.seatCount, 0), stakes: str(o.stakes),
    createdAt: num(o.createdAt, 0), board: str(o.board), potBb: o.potBb == null ? null : num(o.potBb, null), note: str(o.note), seats: str(o.seats),
    location: str(o.location), heroSeat: num(o.heroSeat, 0), heroCards: str(o.heroCards), bombPotBb: num(o.bombPotBb, 0),
    doubleBoard: bool(o.doubleBoard, false), board2: str(o.board2),
  }));
  const handIds = {}; hands.forEach(h => { handIds[h.id] = true; });
  const actions = arr(root.actions).map(o => ({
    id: num(o.id, 0), handId: num(o.handId, 0), playerId: o.playerId == null || !ids[o.playerId] ? null : num(o.playerId, null),
    playerName: str(o.playerName), seatNumber: num(o.seatNumber, 0), position: str(o.position), street: num(o.street, 0), seq: num(o.seq, 0),
    action: str(o.action), sizeBb: o.sizeBb == null ? null : num(o.sizeBb, null), cards: str(o.cards),
  })).filter(a => handIds[a.handId]);
  const sessions = arr(root.sessions).map(o => ({
    id: num(o.id, 0), gameType: str(o.gameType, 'Cash') || 'Cash', stakes: str(o.stakes), tableSize: num(o.tableSize, 9), location: str(o.location),
    startAt: num(o.startAt, 0), endAt: o.endAt == null ? null : num(o.endAt, null), buyIn: num(o.buyIn, 0), rebuyCount: num(o.rebuyCount, 0),
    rebuyAmount: num(o.rebuyAmount, 0), cashOut: o.cashOut == null ? null : num(o.cashOut, null), notes: str(o.notes),
    stackNow: o.stackNow == null ? null : num(o.stackNow, null), stackLog: str(o.stackLog),
  }));
  const options = arr(root.options).map((o, i) => ({ id: i + 1, kind: str(o.kind), value: str(o.value) }));
  // Older backups have no ranges: keep the ones already here rather than wiping them.
  const ranges = root.ranges ? arr(root.ranges).map(o => ({
    id: num(o.id, 0), name: str(o.name), position: str(o.position, 'Any') || 'Any', spot: str(o.spot, 'Any spot') || 'Any spot',
    vsType: str(o.vsType, 'Anyone') || 'Anyone', cells: (str(o.cells) + '0'.repeat(169)).slice(0, 169), note: str(o.note), updatedAt: num(o.updatedAt, 0),
  })) : db.ranges;
  let settings = defaultSettings();
  if (root.settings) {
    const o = root.settings;
    settings = Object.assign(settings, {
      seatCount: Math.max(2, Math.min(10, num(o.seatCount, 8))), dealerSeat: num(o.dealerSeat, 1), stakes: str(o.stakes), handNumber: num(o.handNumber, 1),
      keepScreenOn: bool(o.keepScreenOn, true), stealth: bool(o.stealth, false), featSessions: bool(o.featSessions, true),
      featQuickStats: bool(o.featQuickStats, true), featSeatStats: bool(o.featSeatStats, true), heroPlayerId: num(o.heroPlayerId, 0),
      featRanges: bool(o.featRanges, true), rangeLegend: str(o.rangeLegend), appLock: bool(o.appLock, false), currency: str(o.currency, 'USD') || 'USD',
      customCurrencies: str(o.customCurrencies),
    });
    // There's one mode now (like the Android app since 1.2): everything on.
    settings.appMode = 'full';
  }
  update(d => {
    d.players = players; d.notes = notes; d.seats = seats; d.hands = hands; d.actions = actions; d.sessions = sessions;
    d.options = options; d.ranges = ranges; d.settings = settings; d.sightings = [];
  });
  prefs.live = null;
  flush();
  return players.length;
}

export function eraseAll() {
  update(d => { const e = empty(); Object.keys(e).forEach(k => { d[k] = e[k]; }); });
  prefs.live = null;
  flush();
}
