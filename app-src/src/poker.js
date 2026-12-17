// Poker rules and labels, ported from the Android app (data/Entities.kt and ui/HandEngine.kt).

export const PlayerTypes = {
  UNKNOWN: 'Unknown',
  all: ['Unknown', 'TAG', 'LAG', 'Maniac', 'Nit', 'Rock', 'Calling station', 'Fish', 'Whale', 'Reg'],
  explain(t) {
    switch (t) {
      case 'TAG': return 'Tight aggressive: plays few hands, but bets and raises with them.';
      case 'LAG': return 'Loose aggressive: plays lots of hands and puts pressure on with raises.';
      case 'Maniac': return 'Raises and re-raises almost anything. Huge swings.';
      case 'Nit': return 'Ultra tight. Only plays premium hands. Respect their raises.';
      case 'Rock': return 'Tight and passive. Rarely bluffs, calls with good hands.';
      case 'Calling station': return "Calls too much and rarely folds. Value bet them, don't bluff.";
      case 'Fish': return 'Weak recreational player who makes frequent mistakes.';
      case 'Whale': return 'Very loose, big-money recreational player.';
      case 'Reg': return 'Regular, competent player who is at the room often.';
      default: return 'Not sure yet.';
    }
  },
};

export const RangeStyles = {
  UNKNOWN: 'Unknown',
  all: ['Unknown', 'Split (polar)', 'Merged (linear)'],
  explain(s) {
    if (s === 'Split (polar)') return 'Raises with very strong hands and bluffs, but just calls with medium hands.';
    if (s === 'Merged (linear)') return 'Raises with a solid block of good hands, top down, without many bluffs.';
    return "Haven't figured out how they build their raising range yet.";
  },
};

export const NoteCategories = {
  GENERAL: 'General',
  all: ['General', '3-bet', 'Overvalues', 'Bluff', 'Tell', 'Showdown', 'Thinking'],
};

export const ThinkingLevels = {
  all: ['', '0', '1', '2', '3', '4'],
  TIP: "Play one level above them. Any lower and you fall behind. Any higher and you're overthinking it.",
  label(l) { return l === '' || l == null ? 'Unknown' : (l === '4' ? 'Level 4+' : 'Level ' + l); },
  short(l) { return l === '4' ? 'L4+' : (/^[0-3]$/.test(l || '') ? 'L' + l : null); },
  explain(l) {
    switch (l) {
      case '0': return "Doesn't even look at their cards and just gambles. Value bet your good hands.";
      case '1': return "Only thinks about their own hand and won't fold one they like. Bet thinner for value and don't bluff.";
      case '2': return 'Thinks about what you have and folds when your story looks strong. Bluffs work here.';
      case '3': return 'Thinks about how their hand looks to you and uses scary cards to tell stories. Their big bets can be bluffs, so call them down lighter.';
      case '4': return 'Thinks about what you think they have and reads between the lines to catch bluffs. Rare at live tables. Bluff them less and keep it simple.';
      default: return 'Not sure yet.';
    }
  },
};

export const ImageReads = {
  all: ['', 'Tight', 'Loose'],
  label(r) { return r ? r : 'Unknown'; },
  explain(r) {
    if (r === 'Tight') return 'They think you only bet good hands. Your bluffs work better, but expect fewer calls on your value bets.';
    if (r === 'Loose') return 'They think you bluff a lot. Bet your good hands for value and bluff them less.';
    return 'Not sure yet.';
  },
};

export const TendencyTags = [
  'Limps a lot', 'Opens wide', 'Folds to 3-bets', 'Never folds to 3-bets',
  'C-bets everything', 'Gives up on turn', 'Bluffs rivers', 'Never bluffs',
  'Slowplays monsters', 'Overbets', 'Min-raises', 'Straddles',
  'Tilts easily', 'On tilt now', 'Short stacked', 'Deep stacked',
  'Plays scared money', 'Talks a lot', 'Distracted / phone', 'Pays attention', 'Fancy plays',
];

export function typeColor(t) {
  switch (t) {
    case 'TAG': return '#4F8EF7'; case 'LAG': return '#F2994A'; case 'Maniac': return '#E5484D';
    case 'Nit': return '#9AA5A0'; case 'Rock': return '#A47551'; case 'Calling station': return '#2EC4B6';
    case 'Fish': return '#56CCF2'; case 'Whale': return '#B57EDC'; case 'Reg': return '#8C9EFF';
    default: return '#5E6E66';
  }
}
export function typeShort(t) { return t === 'Calling station' ? 'STATION' : t === 'Unknown' ? '?' : (t || '?').toUpperCase(); }

// ---- Actions ----
export const Acts = {
  FOLD: { label: 'Fold', short: 'FOLD' }, CHECK: { label: 'Check', short: 'CHECK' }, LIMP: { label: 'Limp', short: 'LIMP' },
  CALL: { label: 'Call', short: 'CALL' }, BET: { label: 'Bet', short: 'BET' }, RAISE: { label: 'Raise', short: 'R' },
  THREE_BET: { label: '3-bet', short: '3B' }, FOUR_BET: { label: '4-bet+', short: '4B' }, ALL_IN: { label: 'All-in', short: 'ALL-IN' },
  SHOW: { label: 'Showed', short: 'SHOW' }, MUCK: { label: 'Mucked', short: 'MUCK' }, WIN: { label: 'Won pot', short: 'WIN' },
};
export const isAggressive = a => a === 'BET' || a === 'RAISE' || a === 'THREE_BET' || a === 'FOUR_BET' || a === 'ALL_IN';
export const isVpip = a => a === 'LIMP' || a === 'CALL' || isAggressive(a);
export const isPfr = isAggressive;
export const isThreeBet = a => a === 'THREE_BET' || a === 'FOUR_BET';

export function actionColor(a) {
  switch (a) {
    case 'LIMP': return '#2EC4B6'; case 'CALL': return '#4F8EF7'; case 'CHECK': return '#B0BEC5';
    case 'BET': case 'RAISE': return '#F2994A'; case 'THREE_BET': return '#E5484D';
    case 'FOUR_BET': case 'ALL_IN': return '#B57EDC'; case 'SHOW': return '#F4E8C1'; case 'WIN': return '#E9C46A';
    default: return '#8A8A8A';
  }
}

export const Streets = ['Preflop', 'Flop', 'Turn', 'River', 'Showdown'];

export function bb(size) {
  const r = Math.round(size * 10) / 10;
  return (r % 1 === 0 ? String(r) : r.toFixed(1)) + 'bb';
}

export function pct(part, total) { return total === 0 ? '–' : String(Math.floor(part * 100 / total)); }

/** Positions for the occupied seats, keyed by seat number. Seats are numbered clockwise. */
export function positionsFor(occupied, dealerSeat) {
  const out = {};
  if (occupied.length < 2) return out;
  const sorted = occupied.slice().sort((a, b) => a - b);
  let start = sorted.findIndex(s => s > dealerSeat); if (start === -1) start = 0;
  const order = sorted.slice(start).concat(sorted.slice(0, start));
  if (order.length === 2) { out[order[1]] = 'BTN/SB'; out[order[0]] = 'BB'; return out; }
  const m = order.length - 3;
  let middle;
  if (m === 0) middle = [];
  else if (m === 1) middle = ['UTG'];
  else if (m === 2) middle = ['UTG', 'CO'];
  else if (m === 3) middle = ['UTG', 'HJ', 'CO'];
  else { middle = ['UTG']; for (let i = 1; i < m - 3; i++) middle.push('UTG+' + i); middle.push('LJ', 'HJ', 'CO'); }
  const names = ['SB', 'BB'].concat(middle, ['BTN']);
  order.forEach((s, i) => { out[s] = names[i]; });
  return out;
}

export const isUnnamed = p => /^Seat \d+ · /.test(p.name || '');

/** Works out pot size, who's still in, and what each seat did, from a list of events {street, seat, act, size, cards}. */
export class HandMath {
  constructor(events, positions, bombBb) {
    this.events = events; this.positions = positions; this.bombBb = bombBb || 0;
    this.approximate = false;
    const find = f => { for (const k in positions) if (f(positions[k])) return +k; return null; };
    this.sbSeat = find(v => v === 'SB' || v === 'BTN/SB');
    this.bbSeat = find(v => v === 'BB');
    this.buttonSeat = find(v => v === 'BTN' || v === 'BTN/SB');
  }
  get isBomb() { return this.bombBb > 0; }
  committed(street, upTo) {
    if (upTo == null) upTo = this.events.length;
    const c = {};
    if (street === 0 && this.isBomb) Object.keys(this.positions).forEach(k => { c[k] = this.bombBb; });
    else if (street === 0) { if (this.sbSeat != null) c[this.sbSeat] = 0.5; if (this.bbSeat != null) c[this.bbSeat] = 1; }
    this.events.slice(0, upTo).forEach(e => {
      if (e.street !== street) return;
      const max = maxOf(c);
      switch (e.act) {
        case 'LIMP': c[e.seat] = Math.max(1, c[e.seat] || 0); break;
        case 'CALL': c[e.seat] = e.size != null ? e.size : max; break;
        case 'BET': case 'RAISE': case 'THREE_BET': case 'FOUR_BET': case 'ALL_IN':
          if (e.size != null) c[e.seat] = e.size; else { this.approximate = true; c[e.seat] = max; }
          break;
      }
    });
    return c;
  }
  currentMax(street, upTo) { return maxOf(this.committed(street, upTo)); }
  potBefore(street) { let t = 0; for (let s = 0; s < street; s++) t += sumOf(this.committed(s)); return t; }
  potNow(street) { return this.potBefore(street) + sumOf(this.committed(street)); }
  totalPot() { return this.potBefore(4); }
  raiseCount(street) { return this.events.filter(e => e.street === street && isAggressive(e.act)).length; }
  lastAggressiveSize(street) {
    for (let i = this.events.length - 1; i >= 0; i--) { const e = this.events[i]; if (e.street === street && isAggressive(e.act)) return e.size; }
    return null;
  }
  inHand(street, seated) {
    const ev = this.events;
    if (this.isBomb) {
      const folded = ev.filter(e => e.street <= street && e.act === 'FOLD').map(e => e.seat);
      return seated.filter(s => folded.indexOf(s) < 0);
    }
    if (street === 0) {
      const folded = ev.filter(e => e.street === 0 && e.act === 'FOLD').map(e => e.seat);
      return seated.filter(s => folded.indexOf(s) < 0);
    }
    const pre = ev.filter(e => e.street === 0);
    const stillIn = seated.filter(seat => {
      const mine = pre.filter(e => e.seat === seat);
      if (mine.some(e => e.act === 'FOLD')) return false;
      if (mine.some(e => isVpip(e.act) || e.act === 'CHECK')) return true;
      if (seat === this.bbSeat && !pre.some(e => isAggressive(e.act)) && pre.some(e => isVpip(e.act))) return true;
      return false;
    });
    const foldedLater = ev.filter(e => e.street >= 1 && e.street < street + 1 && e.act === 'FOLD').map(e => e.seat);
    return stillIn.filter(s => foldedLater.indexOf(s) < 0);
  }
  ring(seated) {
    const sorted = seated.slice().sort((a, b) => a - b);
    if (this.buttonSeat == null) return sorted;
    let i = sorted.findIndex(s => s > this.buttonSeat); if (i === -1) i = 0;
    return sorted.slice(i).concat(sorted.slice(0, i));
  }
  allIn(seat, street) { return this.events.some(e => e.seat === seat && e.street <= street && e.act === 'ALL_IN'); }
  nextToAct(street, seated) {
    if (street > 3 || (street === 0 && this.isBomb)) return null;
    const live = this.inHand(street, seated);
    if (live.length < 2) return null;
    let order = this.ring(seated);
    if (street === 0 && !this.isBomb && this.bbSeat != null && order.indexOf(this.bbSeat) >= 0) {
      const b = order.indexOf(this.bbSeat);
      order = order.slice(b + 1).concat(order.slice(0, b + 1));
    }
    const committed = this.committed(street);
    const max = maxOf(committed);
    const acted = this.events.filter(e => e.street === street).map(e => e.seat);
    const needs = seat => live.indexOf(seat) >= 0 && !this.allIn(seat, street) &&
      (acted.indexOf(seat) < 0 || (committed[seat] || 0) < max - 1e-9);
    if (live.filter(s => !this.allIn(s, street)).length < 2 && !live.some(s => needs(s) && (committed[s] || 0) < max - 1e-9)) return null;
    let last = null;
    for (let i = this.events.length - 1; i >= 0; i--) if (this.events[i].street === street) { last = this.events[i].seat; break; }
    const start = last != null && order.indexOf(last) >= 0 ? order.indexOf(last) + 1 : 0;
    for (let k = 0; k < order.length; k++) { const s = order[(start + k) % order.length]; if (needs(s)) return s; }
    return null;
  }
  lastOn(street, seat) {
    for (let i = this.events.length - 1; i >= 0; i--) { const e = this.events[i]; if (e.street === street && e.seat === seat) return e; }
    return null;
  }
  sizeOptions(street, act) {
    const round = x => Math.round(x * 2) / 2;
    const max = this.currentMax(street);
    const lastS = this.lastAggressiveSize(street);
    const last = lastS != null ? lastS : max;
    const uniq = a => a.filter((v, i) => a.indexOf(v) === i);
    if (street === 0 && act === 'RAISE') return [2, 2.5, 3, 3.5, 4, 5, 6, 8, 10].map(v => [bb(v), v]);
    if (street === 0 && act === 'THREE_BET') return uniq([2.5, 3, 3.5, 4, 5].map(m => round(last * m))).map(v => [bb(v), v]);
    if (street === 0 && act === 'FOUR_BET') return uniq([2.2, 2.5, 3].map(m => round(last * m))).map(v => [bb(v), v]);
    if (act === 'BET') {
      const pot = this.potNow(street);
      return [25, 33, 50, 66, 75, 100, 150].map(p => { const v = Math.max(1, round(pot * p / 100)); return [p + '% · ' + bb(v), v]; });
    }
    if (isAggressive(act) && act !== 'ALL_IN') return [2, 2.5, 3, 4].map(m => [m + 'x · ' + bb(round(max * m)), round(max * m)]);
    return [];
  }
}
function maxOf(o) { let m = 0; for (const k in o) if (o[k] > m) m = o[k]; return m; }
function sumOf(o) { let t = 0; for (const k in o) t += o[k]; return t; }

/** The five action-pad buttons for [seat] right now. */
export function padButtons(street, seat, math) {
  const max = math.currentMax(street);
  const mine = math.committed(street)[seat] || 0;
  const facing = max > mine + 1e-9;
  const raises = math.raiseCount(street);
  let raiseAct;
  if (street === 0 && raises === 0) raiseAct = 'RAISE';
  else if (street === 0 && raises === 1) raiseAct = 'THREE_BET';
  else if (street === 0) raiseAct = 'FOUR_BET';
  else if (max <= 1e-9) raiseAct = 'BET';
  else raiseAct = 'RAISE';
  const callAct = street === 0 && raises === 0 && !math.isBomb ? 'LIMP' : 'CALL';
  return [
    { move: 'FOLD', act: 'FOLD', label: 'Fold', enabled: true },
    { move: 'CHECK', act: 'CHECK', label: 'Check', enabled: !facing },
    { move: 'CALL', act: callAct, label: facing ? 'Call ' + bb(max) : (callAct === 'LIMP' ? 'Limp' : 'Call'), enabled: facing || callAct === 'LIMP' },
    { move: 'RAISE', act: raiseAct, label: Acts[raiseAct].label, enabled: true },
    { move: 'ALL_IN', act: 'ALL_IN', label: 'All-in', enabled: true },
  ];
}

export function describe(e) {
  const s = e.size != null ? bb(e.size) : null;
  switch (e.act) {
    case 'FOLD': return 'folds'; case 'CHECK': return 'checks'; case 'LIMP': return 'limps';
    case 'CALL': return 'calls' + (s ? ' ' + s : '');
    case 'BET': return 'bets' + (s ? ' ' + s : '');
    case 'RAISE': return 'raises' + (s ? ' to ' + s : '');
    case 'THREE_BET': return '3-bets' + (s ? ' to ' + s : '');
    case 'FOUR_BET': return '4-bets' + (s ? ' to ' + s : '');
    case 'ALL_IN': return 'goes all-in' + (s ? ' (' + s + ')' : '');
    case 'SHOW': return 'shows'; case 'MUCK': return 'mucks'; case 'WIN': return 'wins the pot';
  }
  return e.act;
}

export function bigBlindOf(stakes) {
  const m = /\$?(\d+(?:\.\d+)?)\s*\/\s*\$?(\d+(?:\.\d+)?)/.exec(stakes || '');
  if (!m) return null;
  const v = parseFloat(m[2]); return v > 0 ? v : null;
}

// ---- Cards ----
export const RANKS = 'AKQJT98765432';
export const SUITS = ['s', 'h', 'd', 'c'];
export function suitColor(s) { return s === 's' ? '#222222' : s === 'h' ? '#D32F2F' : s === 'd' ? '#1E63D6' : '#2E7D32'; }
export function suitSymbol(s) { return s === 's' ? '♠' : s === 'h' ? '♥' : s === 'd' ? '♦' : '♣'; }
export function cardList(cards) { return (cards || '').split(' ').filter(c => c.length === 2); }
export function prettyCards(cards) { return cardList(cards).map(c => c[0].replace('T', '10') + suitSymbol(c[1])).join(' '); }

// ---- Ranges ----
export const RangeLabels = {
  ANY: 'Any', ANYONE: 'Anyone', TIGHT: 'Tight', LOOSE: 'Loose', ANY_SPOT: 'Any spot',
  positions: ['Any', 'UTG', 'EP', 'MP', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB'],
  spots: ['Opening (no raise yet)', 'Facing a raise', 'Facing a 3-bet', 'Limped pot', 'Facing a steal'],
  get spotChoices() { return ['Any spot'].concat(this.spots); },
  get vsTypes() { return ['Anyone', 'Tight', 'Loose'].concat(PlayerTypes.all.filter(t => t !== 'Unknown')); },
  group(t) {
    if (['TAG', 'Nit', 'Rock', 'Reg'].indexOf(t) >= 0) return 'Tight';
    if (['LAG', 'Maniac', 'Calling station', 'Fish', 'Whale'].indexOf(t) >= 0) return 'Loose';
    return null;
  },
  aliases(p) {
    switch (p) {
      case null: case undefined: return [];
      case 'UTG': return ['UTG', 'EP']; case 'UTG+1': return ['EP', 'UTG']; case 'UTG+2': return ['MP', 'EP'];
      case 'UTG+3': case 'UTG+4': return ['MP']; case 'LJ': return ['LJ', 'MP']; case 'HJ': return ['HJ', 'MP'];
      case 'BTN/SB': return ['BTN', 'SB'];
      default: return this.positions.indexOf(p) >= 0 ? [p] : [];
    }
  },
  bucket(p) {
    if (p == null) return null;
    if (p.indexOf('UTG') === 0) return 'EP';
    if (p === 'LJ') return 'MP';
    if (p === 'BTN/SB') return 'BTN';
    return this.positions.indexOf(p) >= 0 ? p : null;
  },
};

export const RangeGrid = {
  ranks: RANKS,
  hand(r, c) { return r === c ? RANKS[r] + RANKS[c] : c > r ? RANKS[r] + RANKS[c] + 's' : RANKS[c] + RANKS[r] + 'o'; },
  label(r, c) { const h = this.hand(r, c); return r === c ? h : h.slice(0, 2); },
  combos(r, c) { return r === c ? 6 : c > r ? 4 : 12; },
  defaultLegend: [
    { label: 'Reraise', argb: 'FFE0572E' }, { label: 'Call', argb: 'FFF2C94C' }, { label: 'Open, fold to a raise', argb: 'FF2F7A57' },
  ],
  palette: ['FFE0572E', 'FFF2C94C', 'FF2F7A57', 'FF3D7BD9', 'FF9B59D0', 'FFE07AB5', 'FF8FD14F', 'FF4FC3C9'],
  parseLegend(s) {
    if (!s || !s.trim()) return this.defaultLegend.slice();
    const out = [];
    s.split(';').forEach(e => {
      const i = e.lastIndexOf('|'); if (i < 0) return;
      const hex = e.slice(i + 1);
      if (/^[0-9a-fA-F]{1,8}$/.test(hex)) out.push({ label: e.slice(0, i), argb: hex.toUpperCase() });
    });
    return out.length ? out.slice(0, 6) : this.defaultLegend.slice();
  },
  legendString(l) { return l.map(c => c.label.replace(/;/g, ',').replace(/\|/g, '/') + '|' + c.argb.toUpperCase()).join(';'); },
  percent(cells) {
    let n = 0;
    for (let r = 0; r < 13; r++) for (let c = 0; c < 13; c++) { const ch = cells.charAt(r * 13 + c); if (ch && ch !== '0') n += this.combos(r, c); }
    return n * 100 / 1326;
  },
  summary(cells, color) {
    const on = (r, c) => cells.charAt(r * 13 + c) === String(color);
    const parts = [];
    const runs = xs => { const r = []; xs.forEach(x => { if (r.length && r[r.length - 1][1] === x - 1) r[r.length - 1][1] = x; else r.push([x, x]); }); return r; };
    const pairs = []; for (let i = 0; i < 13; i++) if (on(i, i)) pairs.push(i);
    if (pairs.length) parts.push('Pairs: ' + runs(pairs).map(([a, b]) => {
      const hi = RANKS[a] + RANKS[a], lo = RANKS[b] + RANKS[b];
      return a === b ? hi : a === 0 ? lo + '+' : hi + '–' + lo;
    }).join(', '));
    [true, false].forEach(suited => {
      const sfx = suited ? 's' : 'o';
      const name = (hi, k) => RANKS[hi] + RANKS[k] + sfx;
      const runList = [];
      for (let hi = 0; hi < 12; hi++) {
        const kick = []; for (let k = hi + 1; k < 13; k++) if (suited ? on(hi, k) : on(k, hi)) kick.push(k);
        runs(kick).forEach(([a, b]) => runList.push([hi, a, b]));
      }
      const out = [];
      let i = 0;
      while (i < runList.length) {
        const [hi, a, b] = runList[i];
        if (a === b && a === hi + 1) {
          let j = i;
          while (j + 1 < runList.length && runList[j + 1][0] === runList[j][0] + 1 && runList[j + 1][1] === runList[j + 1][2] && runList[j + 1][1] === runList[j + 1][0] + 1) j++;
          if (j - i >= 2) { out.push(name(hi, a) + '–' + name(runList[j][0], runList[j][1])); i = j + 1; continue; }
        }
        out.push(a === b ? name(hi, a) : a === hi + 1 ? name(hi, b) + '+' : name(hi, a) + '–' + name(hi, b));
        i++;
      }
      if (out.length) parts.push((suited ? 'Suited: ' : 'Offsuit: ') + out.join(', '));
    });
    return parts.join('\n');
  },
};

export function argbToCss(argb) {
  const h = (argb || '').padStart(8, 'F');
  return '#' + h.slice(2);
}

/** Ranges that fit a spot, best match first (port of AppViewModel.matchRanges). */
export function matchRanges(all, position, vsPlayerType) {
  const L = RangeLabels;
  const group = vsPlayerType ? L.group(vsPlayerType) : null;
  const fits = L.aliases(position);
  const scored = [];
  all.forEach(r => {
    let p, v;
    if (r.position === L.ANY || position == null) p = 1;
    else if (fits[0] === r.position) p = 3;
    else if (fits.indexOf(r.position) >= 0) p = 2;
    else return;
    if (r.vsType === L.ANYONE || vsPlayerType == null) v = 1;
    else if (r.vsType === vsPlayerType) v = 3;
    else if (r.vsType === group) v = 2;
    else return;
    scored.push([r, p * 10 + v]);
  });
  return scored.sort((a, b) => b[1] - a[1]).map(x => x[0]);
}

/** Seat positions around a racetrack (port of seatSpots in TableScreen.kt). */
export function seatSpots(n, w, h, gapHalf) {
  const r = Math.min(w, h) / 2;
  const straight = Math.max(0, h - 2 * r);
  const arc = Math.PI * r;
  const perimeter = 2 * straight + 2 * arc;
  const at = tIn => {
    let t = ((tIn % perimeter) + perimeter) % perimeter;
    const half = straight / 2, midY = h / 2;
    if (t <= half) return [w, midY + t];
    t -= half;
    if (t <= arc) { const a = t / r; return [r + r * Math.cos(a), midY + half + r * Math.sin(a)]; }
    t -= arc;
    if (t <= straight) return [0, midY + half - t];
    t -= straight;
    if (t <= arc) { const a = Math.PI + t / r; return [r + r * Math.cos(a), midY - half + r * Math.sin(a)]; }
    t -= arc;
    return [w, midY - half + t];
  };
  if (n <= 1) return [at(perimeter / 2)];
  const g = Math.min(gapHalf, perimeter / (n + 1));
  const out = [];
  for (let i = 0; i < n; i++) out.push(at(g + i * (perimeter - 2 * g) / (n - 1)));
  return out;
}

export function fmtPlaceholderDate(ms) {
  const d = new Date(ms);
  return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()] + ' ' + d.getDate();
}

/** A hand summary from events (port of buildSummary). */
export function buildSummary(title, subtitle, events, board, positions, heroSeat, heroCards, board2, bombBb, heroLabel, nameOf) {
  const math = new HandMath(events, positions, bombBb);
  const lines = events.map(e => {
    const n = nameOf(e.seat);
    const p = positions[e.seat];
    return { street: e.street, who: p && p !== n ? n + ' (' + p + ')' : n, text: describe(e), act: e.act, cards: e.cards || '' };
  });
  const pots = [0, 1, 2, 3, 4].map(s => math.potBefore(s));
  const total = math.totalPot();
  const heroWho = heroSeat > 0 && heroCards ? heroLabel + (positions[heroSeat] ? ' (' + positions[heroSeat] + ')' : '') : '';
  return { title, subtitle, board, lines, potByStreet: pots, totalPot: total, approximate: math.approximate, heroWho, heroCards: heroWho ? heroCards : '', board2: board2 || [], bombBb: bombBb || 0 };
}

/** Summary of a saved hand. [anonymous] swaps names for Hero/Villain/positions. */
export function savedSummary(hand, actions, anonymous, villainId) {
  const acts = actions.slice().sort((a, b) => a.seq - b.seq);
  const dealt = (hand.seats || '').split(';').map(e => e.split('|')).filter(p => p.length === 3 && !isNaN(+p[0]));
  const positions = {}, names = {};
  acts.forEach(a => { if (a.position) positions[a.seatNumber] = a.position; });
  dealt.forEach(p => { if (p[1]) positions[+p[0]] = p[1]; names[+p[0]] = p[2]; });
  acts.forEach(a => { names[a.seatNumber] = a.playerName; });
  const events = acts.filter(a => Acts[a.action]).map(a => ({ street: a.street, seat: a.seatNumber, act: a.action, size: a.sizeBb, cards: a.cards }));
  const split = s => { const p = (s || '').split('|'); return [p[0] || '', p[1] || '', p[2] || '']; };
  const d = new Date(hand.createdAt);
  const when = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear();
  return buildSummary('Hand ' + hand.handNumber, [when, hand.stakes].filter(Boolean).join(' · '), events, split(hand.board), positions,
    hand.heroSeat, hand.heroCards, hand.doubleBoard ? split(hand.board2) : [], hand.bombPotBb, anonymous ? 'Hero' : 'You', seat => {
      if (!anonymous) return names[seat] || 'Seat ' + seat;
      if (seat === hand.heroSeat && hand.heroSeat > 0) return 'Hero';
      if (villainId && acts.some(a => a.seatNumber === seat && a.playerId === villainId)) return 'Villain';
      return positions[seat] || 'Seat ' + seat;
    });
}

/** Plain text version for sharing or copying. tr translates each piece. */
export function summaryText(s, tr) {
  const out = [tr(s.title)];
  if (s.subtitle) out.push(s.subtitle);
  if (s.bombBb > 0) out.push(tr('Bomb pot, ' + bb(s.bombBb) + ' each' + (s.board2.length ? ', double board' : '')));
  else if (s.board2.length) out.push(tr('Double board'));
  if (s.heroCards) out.push(tr(s.heroWho + ' dealt') + ' ' + prettyCards(s.heroCards));
  for (let st = 0; st <= 4; st++) {
    const ls = s.lines.filter(l => l.street === st);
    const cards = st >= 1 && st <= 3 ? s.board[st - 1] : '';
    const cards2 = st >= 1 && st <= 3 ? (s.board2[st - 1] || '') : '';
    if (!ls.length && !cards && !cards2) continue;
    out.push('');
    let head = tr(Streets[st].toUpperCase());
    if (cards) head += '  [' + prettyCards(cards) + ']';
    if (cards2) head += ' [' + prettyCards(cards2) + ']';
    if (st > 0 && s.potByStreet[st] > 0) head += '  ' + tr('pot ' + bb(s.potByStreet[st]));
    out.push(head);
    ls.forEach(l => out.push(tr(l.who) + ' ' + tr(l.text) + (l.cards ? ' ' + prettyCards(l.cards) : '')));
  }
  out.push('');
  out.push(tr('Final pot: ' + (s.approximate ? 'about ' : '') + bb(s.totalPot)));
  return out.join('\n');
}
