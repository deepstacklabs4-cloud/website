// Reads ranges written as text by other poker tools (port of data/RangeText.kt):
// AA, 22+, TT-77, AKs, ATs+, A5s-A2s, AhKh, weights (:0.5, @50, [50]..[/50]), "Raise: ..." lines,
// spreadsheet rows (AKs,Raise,0.5), and a name-only line starts a new range.
import { RangeGrid } from './poker';

const RANKS = 'AKQJT98765432';
const ACTION_WORDS = ['raise', 'reraise', 're-raise', '3bet', '3-bet', '4bet', '4-bet', '5bet', 'open', 'call', 'flat', 'limp',
  'fold', 'allin', 'all-in', 'all in', 'jam', 'shove', 'push', 'bet', 'check', 'iso', 'isolate', 'squeeze', 'defend'];
export const NOT_TEXT = 'This looks like a picture, a PDF, or a Word or Excel file. Table Reads can read ranges saved as text (.txt or .csv), like AA,KK,AQs+,A5s-A2s.';

const keyOf = s => s.toLowerCase().replace(/[^a-z0-9\u00C0-\u024F]/g, '');
const rank = c => RANKS.indexOf(c.toUpperCase());
function cell(hi, lo, suited) {
  if (hi === lo) return hi * 13 + hi;
  return suited ? Math.min(hi, lo) * 13 + Math.max(hi, lo) : Math.max(hi, lo) * 13 + Math.min(hi, lo);
}
const suitsFor = k => (k === 's' ? [true] : k === 'o' ? [false] : [true, false]);
const range = (a, b) => { const out = []; for (let i = a; i <= b; i++) out.push(i); return out; };

/** Grid cells one token stands for, each [cell, share]. Null when not a hand. */
export function tokenHands(token) {
  const tk = token.trim().replace(/10/g, 'T');
  if (tk.length < 2) return null;
  let m = /^([AKQJT2-9])([shdc])([AKQJT2-9])([shdc])$/i.exec(tk);
  if (m) {
    const a = rank(m[1]), b = rank(m[3]), sa = m[2].toLowerCase(), sb = m[4].toLowerCase();
    if (a < 0 || b < 0 || (a === b && sa === sb)) return null;
    if (a === b) return [[cell(a, a, false), 1 / 6]];
    return sa === sb ? [[cell(a, b, true), 1 / 4]] : [[cell(a, b, false), 1 / 12]];
  }
  const one = '([AKQJT2-9])([AKQJT2-9])([so]?)';
  m = new RegExp('^' + one + '(\\+?)$').exec(tk);
  if (m) {
    const a = rank(m[1]), b = rank(m[2]), kind = m[3].toLowerCase(), plus = m[4] === '+';
    if (a === b) { if (kind) return null; return (plus ? range(0, a) : [a]).map(i => [cell(i, i, false), 1]); }
    const hi = Math.min(a, b), lo = Math.max(a, b);
    const kickers = plus ? range(hi + 1, lo) : [lo];
    const out = []; kickers.forEach(k => suitsFor(kind).forEach(s => out.push([cell(hi, k, s), 1]))); return out;
  }
  m = new RegExp('^' + one + '-' + one + '$').exec(tk);
  if (m) {
    const a1 = rank(m[1]), b1 = rank(m[2]), k1 = m[3].toLowerCase(), a2 = rank(m[4]), b2 = rank(m[5]), k2 = m[6].toLowerCase();
    if (a1 === b1 && a2 === b2) { if (k1 || k2) return null; return range(Math.min(a1, a2), Math.max(a1, a2)).map(i => [cell(i, i, false), 1]); }
    const hi1 = Math.min(a1, b1), lo1 = Math.max(a1, b1), hi2 = Math.min(a2, b2), lo2 = Math.max(a2, b2);
    if (a1 === b1 || a2 === b2 || k1 !== k2) return null;
    const out = [];
    if (hi1 === hi2) range(Math.min(lo1, lo2), Math.max(lo1, lo2)).forEach(k => suitsFor(k1).forEach(s => out.push([cell(hi1, k, s), 1])));
    else if (lo1 - hi1 === lo2 - hi2) range(Math.min(hi1, hi2), Math.max(hi1, hi2)).forEach(hh => suitsFor(k1).forEach(s => out.push([cell(hh, hh + (lo1 - hi1), s), 1])));
    else return null;
    return out;
  }
  return null;
}

export function looksBinary(text) {
  const head = text.slice(0, 2000);
  return /^(%PDF|PK\u0003\u0004|GIF8|\u0089PNG|\uFFFDPNG|RIFF)/.test(text) || head.indexOf('\u0000') >= 0 || (head.match(/\uFFFD/g) || []).length > 3;
}
export function looksLikeRange(text) {
  return text.split(/[\s,;]+/).some(w => tokenHands(w.split(':')[0].split('@')[0]) != null);
}
function weightOf(s) { const v = parseFloat(s); if (isNaN(v)) return null; return Math.max(0, Math.min(1, v > 1 ? v / 100 : v)); }
function isActionLabel(s, legend) {
  const k = s.toLowerCase().trim();
  const bare = keyOf(k);
  if (!bare) return false;
  return ACTION_WORDS.indexOf(k) >= 0 || ACTION_WORDS.some(w => k.indexOf(w + ' ') === 0 || bare.indexOf(keyOf(w)) === 0) ||
    legend.some(c => keyOf(c.label) === bare);
}

export function guessPosition(name) {
  const words = [['UTG+1', 'EP'], ['UTG+2', 'MP'], ['UTG', 'UTG'], ['under the gun', 'UTG'], ['EP', 'EP'], ['MP', 'MP'], ['LJ', 'LJ'], ['lojack', 'LJ'],
    ['HJ', 'HJ'], ['hijack', 'HJ'], ['CO', 'CO'], ['cutoff', 'CO'], ['cut off', 'CO'], ['BTN', 'BTN'], ['BU', 'BTN'], ['button', 'BTN'],
    ['SB', 'SB'], ['small blind', 'SB'], ['BB', 'BB'], ['big blind', 'BB']];
  let best = null;
  words.forEach(([w, p]) => {
    // No lookbehind (Safari 9): match a non-word character or the start before the word.
    const re = new RegExp('(^|[^A-Za-z0-9])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![A-Za-z0-9])', 'i');
    const m = re.exec(name);
    if (m) { const at = m.index + m[1].length; if (!best || at < best[0]) best = [at, p]; }
  });
  return best ? best[1] : 'Any';
}

/** Reads text into {ranges, legend}. Throws an Error with a friendly message. */
export function parseRangeText(text, legend, defaultColor, fallbackName) {
  if (looksBinary(text)) throw new Error(NOT_TEXT);
  const blocks = [];
  const newBlock = name => ({ name, weights: {}, order: [] });
  const add = (b, label, c, w) => { if (!b.weights[label]) { b.weights[label] = []; for (let i = 0; i < 169; i++) b.weights[label].push(0); b.order.push(label); } b.weights[label][c] += w; };
  const hasHands = b => b.order.some(l => b.weights[l].some(x => x > 0));
  let current = newBlock('');
  let lineLabel = null;
  text.split(/\r?\n|\r/).forEach(raw => {
    const line = raw.replace(/\u00A0/g, ' ').replace(/^\uFEFF/, '').trim();
    if (!line) return;
    let label = null, body = line;
    const lm = /^([^:=,\[\]]{1,40}?)\s*[:=]\s*(.*)$/.exec(line);
    if (lm) {
      const left = lm[1].trim();
      if (!left.split(/[\s,;|]+/).some(x => tokenHands(x) != null) && /[A-Za-z]/.test(left) && left.charAt(0) !== '#') { label = left; body = lm[2]; }
    }
    body = body.replace(/\s*([:@])\s*(?=[0-9.])/g, '$1').replace(/\[/g, ' [').replace(/\]/g, '] ');
    const tokens = body.split(/[\s,;|\t]+/).map(x => x.trim().replace(/^["']+|["']+$/g, '')).filter(Boolean);
    const hits = [], words = [];
    let bracket = 1;
    tokens.forEach(t0 => {
      let tk = t0;
      const bo = /^\[([0-9.]+)%?\]/.exec(tk);
      if (bo) { bracket = weightOf(bo[1]) == null ? 1 : weightOf(bo[1]); tk = tk.slice(bo[0].length); }
      let closes = false;
      const bc = /\[\/[0-9.]*%?\]$/.exec(tk);
      if (bc) { closes = true; tk = tk.slice(0, bc.index); }
      if (tk) {
        const w = /^(.*?)[:@]([0-9.]+)%?$/.exec(tk);
        const cells = tokenHands(w ? w[1] : tk);
        if (cells) hits.push({ cells, weight: (w && weightOf(w[2]) != null ? weightOf(w[2]) : 1) * bracket });
        else if (!isNaN(parseFloat(tk.replace(/%$/, ''))) && /^[0-9.]+%?$/.test(tk)) { if (hits.length) hits[hits.length - 1].weight = (weightOf(tk.replace(/%$/, '')) || 1) * bracket; }
        else if (tk.charAt(0) !== '[') words.push(tk);
      }
      if (closes) bracket = 1;
    });
    if (!hits.length) {
      const head = (label || line).trim().replace(/^#+/, '').trim().replace(/:+$/, '').trim();
      if (!head) return;
      if (label != null && !body.trim() && isActionLabel(head, legend)) lineLabel = head;
      else if (label == null && head.split(' ').length <= 2 && isActionLabel(head, legend)) lineLabel = head;
      else if (line.indexOf(',') >= 0 || line.indexOf('\t') >= 0) { /* spreadsheet header */ }
      else { if (hasHands(current)) { blocks.push(current); current = newBlock(head); } else current.name = head; lineLabel = null; }
      return;
    }
    const rowLabel = label || words.filter(w => isActionLabel(w, legend))[0] || lineLabel || '';
    hits.forEach(hh => hh.cells.forEach(([c, part]) => add(current, rowLabel, c, part * hh.weight)));
  });
  if (hasHands(current)) blocks.push(current);
  if (!blocks.length) throw new Error("Couldn't find any hands. Table Reads reads range text like AA,KK,AQs+,A5s-A2s,KQo.");

  const colors = legend.slice();
  const byLabel = {}; const taken = {};
  const labels = [];
  blocks.forEach(b => b.order.forEach(l => { if (!labels.some(x => keyOf(x) === keyOf(l))) labels.push(l); }));
  labels.forEach(l => { if (l && keyOf(l) === 'fold') byLabel[keyOf(l)] = 0; });
  labels.filter(l => l && !(keyOf(l) in byLabel)).forEach(l => {
    const i = colors.findIndex(c => keyOf(c.label) === keyOf(l));
    if (i >= 0 && !taken[i + 1]) { byLabel[keyOf(l)] = i + 1; taken[i + 1] = true; }
  });
  labels.filter(l => l && !(keyOf(l) in byLabel)).forEach(l => {
    const i = colors.findIndex(c => keyOf(c.label).indexOf(keyOf(l)) >= 0 || keyOf(l).indexOf(keyOf(c.label)) >= 0);
    if (i >= 0 && !taken[i + 1]) { byLabel[keyOf(l)] = i + 1; taken[i + 1] = true; }
  });
  if (labels.some(l => !l)) { const d = Math.max(1, Math.min(defaultColor || 1, Math.max(1, colors.length))); byLabel[''] = d; taken[d] = true; }
  labels.filter(l => !(keyOf(l) in byLabel)).forEach(l => {
    let free = null; for (let i = 1; i <= colors.length; i++) if (!taken[i]) { free = i; break; }
    let n;
    if (free != null) n = free;
    else if (colors.length < 6) {
      const pal = RangeGrid.palette.filter(p => !colors.some(c => c.argb.toUpperCase() === p))[0] || RangeGrid.palette[RangeGrid.palette.length - 1];
      colors.push({ label: l.charAt(0).toUpperCase() + l.slice(1), argb: pal }); n = colors.length;
    } else n = colors.length;
    byLabel[keyOf(l)] = n; taken[n] = true;
  });
  const ranges = blocks.map((b, i) => {
    let cells = '';
    for (let c = 0; c < 169; c++) {
      let best = 0, bestW = 0, total = 0, foldExtra = 0;
      b.order.forEach(l => {
        const n = byLabel[keyOf(l)]; const v = Math.min(1, b.weights[l][c]);
        if (n === 0) { foldExtra += b.weights[l][c]; return; }
        total += v; if (v > bestW) { best = n; bestW = v; }
      });
      const fold = Math.max(0, 1 - total) + foldExtra;
      cells += bestW > 0 && bestW + 1e-9 >= fold ? String(best) : '0';
    }
    const name = (b.name || (blocks.length === 1 ? fallbackName : fallbackName + ' ' + (i + 1))).slice(0, 60);
    return { name, position: guessPosition(name), spot: 'Any spot', vsType: 'Anyone', cells, note: '' };
  });
  return { ranges, legend: colors };
}
