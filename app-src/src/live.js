// The hand being recorded at the table. Kept in prefs so a page reload (common on old iPods when
// memory runs low) doesn't lose it. Port of LiveHand + the recording parts of AppViewModel.
import { db, prefs, update, updatePrefs, seatOf, playerById, nextId, now, liveLocation, newPlayer, seatPlayer } from './store';
import { positionsFor, HandMath, isUnnamed, isVpip, isPfr, isThreeBet, fmtPlaceholderDate } from './poker';

export function freshLive() {
  return { street: 0, events: [], board: ['', '', ''], heroCards: '', bombPot: 0, doubleBoard: false, board2: ['', '', ''], setup: false };
}
export function live() { if (!prefs.live) prefs.live = freshLive(); return prefs.live; }
export function setLive(fn) { updatePrefs(p => { if (!p.live) p.live = freshLive(); fn(p.live); }); }
export function resetLive() { updatePrefs(p => { p.live = freshLive(); }); }

/** Seat views 1..seatCount with player and position. */
export function tableSeats() {
  const s = db.settings;
  const views = [];
  for (let n = 1; n <= s.seatCount; n++) {
    const seat = seatOf(n);
    const p = seat && seat.playerId != null ? playerById(seat.playerId) : null;
    views.push({ number: n, player: p, position: null });
  }
  const pos = positionsFor(views.filter(v => v.player).map(v => v.number), s.dealerSeat);
  views.forEach(v => { v.position = pos[v.number] || null; });
  return views;
}
export function positionsNow() {
  const out = {};
  tableSeats().forEach(v => { if (v.position) out[v.number] = v.position; });
  return out;
}
export function heroSeat() {
  const id = db.settings.heroPlayerId;
  if (!id) return 0;
  const v = tableSeats().filter(x => x.player && x.player.id === id)[0];
  return v ? v.number : 0;
}

export function record(seat, act, size, cards) {
  setLive(L => {
    let sz = size == null ? null : size;
    if (act === 'CALL' && sz == null) {
      const m = new HandMath(L.events, positionsNow(), L.bombPot).currentMax(L.street);
      sz = m > 0 ? m : null;
    }
    L.events.push({ street: L.street, seat, act, size: sz, cards: cards || '' });
  });
}
export function undo() { setLive(L => { L.events.pop(); }); }
export function goToStreet(street) {
  setLive(L => {
    if (street == null) { L.setup = true; return; }
    L.setup = false;
    L.street = L.bombPot > 0 ? Math.max(1, street) : street;
  });
}
export function setBombPot(v) {
  setLive(L => {
    L.bombPot = Math.max(0, v || 0);
    if (L.bombPot > 0) { L.events = L.events.filter(e => e.street !== 0); if (L.street === 0) L.street = 1; }
  });
}
export function setDoubleBoard(on) { setLive(L => { L.doubleBoard = on; if (!on) L.board2 = ['', '', '']; }); }

export function recordShowdown(results, winners) {
  setLive(L => {
    L.events = L.events.filter(e => !(e.street === 4 && (e.act === 'SHOW' || e.act === 'MUCK' || e.act === 'WIN')));
    Object.keys(results).forEach(k => { const r = results[k]; if (r && r.act) L.events.push({ street: 4, seat: +k, act: r.act, size: null, cards: r.cards || '' }); });
    winners.forEach(s => L.events.push({ street: 4, seat: s, act: 'WIN', size: null, cards: '' }));
  });
}
export function awardUncontested(seat) {
  setLive(L => { if (!L.events.some(e => e.act === 'WIN')) L.events.push({ street: L.street, seat, act: 'WIN', size: null, cards: '' }); });
}

export function seatName(v, hero) {
  if (v.number === hero) return 'You';
  if (!v.player || isUnnamed(v.player)) return 'Seat ' + v.number;
  return v.player.name;
}

/** Saves the hand, updates everyone's stats and moves the dealer button. */
export function saveHand() {
  const L = live();
  const seats = tableSeats();
  const positions = positionsNow();
  const hero = heroSeat();
  const seated = seats.filter(v => v.player);
  const math = new HandMath(L.events, positions, L.bombPot);
  update(d => {
    const s = d.settings;
    const t = now();
    if (seated.length) {
      const handId = nextId(d.hands);
      d.hands.push({
        id: handId, handNumber: s.handNumber, dealerSeat: s.dealerSeat, seatCount: s.seatCount, stakes: s.stakes,
        board: L.board.join('|').replace(/\|+$/, ''), potBb: math.totalPot(), note: '', createdAt: t, location: liveLocation() || '',
        heroSeat: hero, heroCards: hero > 0 ? L.heroCards : '', bombPotBb: L.bombPot, doubleBoard: L.doubleBoard,
        board2: L.doubleBoard ? L.board2.join('|').replace(/\|+$/, '') : '',
        seats: seated.map(v => v.number + '|' + (positions[v.number] || '') + '|' + (isUnnamed(v.player) ? 'Seat ' + v.number : v.player.name).replace(/;/g, ',').replace(/\|/g, '/')).join(';'),
      });
      let aid = nextId(d.actions);
      L.events.forEach((e, i) => {
        const v = seated.filter(x => x.number === e.seat)[0];
        if (!v) return;
        d.actions.push({
          id: aid++, handId, playerId: v.player.id, playerName: isUnnamed(v.player) ? 'Seat ' + e.seat : v.player.name,
          seatNumber: e.seat, position: positions[e.seat] || '', street: e.street, seq: i, action: e.act,
          sizeBb: e.size == null ? null : e.size, cards: e.cards || '',
        });
      });
    }
    // Bomb pots have no preflop decisions, so they don't count toward VPIP / PFR.
    if (!(L.bombPot > 0)) seated.forEach(v => {
      const pre = L.events.filter(e => e.street === 0 && e.seat === v.number).map(e => e.act);
      const p = v.player;
      p.hands += 1;
      if (pre.some(isVpip)) p.vpip += 1;
      if (pre.some(isPfr)) p.pfr += 1;
      if (pre.some(isThreeBet)) p.threeBet += 1;
      p.lastSeenAt = t;
    });
    const occupied = seated.map(v => v.number);
    s.dealerSeat = occupied.filter(n => n > s.dealerSeat)[0] || occupied[0] || (s.dealerSeat % s.seatCount + 1);
    s.handNumber += 1;
  });
  resetLive();
}

export function placeholderName(seat) { return 'Seat ' + seat + ' · ' + fmtPlaceholderDate(now()); }

export function seatUnnamed(seat) {
  let id = 0;
  update(d => {
    const p = newPlayer({ name: placeholderName(seat), usualLocation: liveLocation() || '', saved: false });
    d.players.push(p); id = p.id;
    seatPlayer(seat, p.id);
  });
  return id;
}
export function seatHero(seat) {
  update(d => {
    let id = d.settings.heroPlayerId;
    if (!id || !playerById(id)) {
      const p = newPlayer({ name: 'You', description: 'This is you' });
      d.players.push(p); id = p.id; d.settings.heroPlayerId = id;
    }
    seatPlayer(seat, id);
  });
}
export function fillEmptySeats() {
  tableSeats().filter(v => !v.player).forEach(v => seatUnnamed(v.number));
}
export function newTable(numbered) {
  update(d => {
    d.seats = [];
    d.settings.handNumber = 1; d.settings.dealerSeat = 1;
  });
  resetLive();
  if (numbered) for (let n = 1; n <= db.settings.seatCount; n++) seatUnnamed(n);
}
export function setSeatCount(c) {
  c = Math.max(2, Math.min(10, c));
  update(d => {
    d.seats = d.seats.filter(s => s.seatNumber <= c);
    d.settings.seatCount = c;
    if (d.settings.dealerSeat > c) d.settings.dealerSeat = 1;
  });
}
export function swapSeats(a, b) {
  update(() => {
    const sa = seatOf(a), sb = seatOf(b);
    const pa = sa ? sa.playerId : null, pb = sb ? sb.playerId : null;
    if (sa) sa.playerId = pb; else db.seats.push({ seatNumber: a, playerId: pb });
    if (sb) sb.playerId = pa; else db.seats.push({ seatNumber: b, playerId: pa });
  });
}
export function emptySeat(n) { update(() => { const s = seatOf(n); if (s) s.playerId = null; }); }

/** Unsaved "Seat N" players who are no longer at the table. */
export function leftUnsaved() {
  const seated = {};
  db.seats.forEach(s => { if (s.playerId != null) seated[s.playerId] = true; });
  return db.players.filter(p => !p.saved && !seated[p.id]);
}
