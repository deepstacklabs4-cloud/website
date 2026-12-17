// Text exports for forums or any AI chat app (port of ui/Export.kt). Nothing is sent anywhere:
// the text is copied or handed to the phone's share menu.
import { h } from 'preact';
import { useState } from 'preact/hooks';
import { t } from './i18n';
import { db, notesFor, tagList } from './store';
import { savedSummary, summaryText, bigBlindOf, ThinkingLevels } from './poker';
import { Sheet, Chip, Hint, fmtDate, money } from './ui';
import { CopyBox } from './files';

function body(s) { return summaryText(s, t).split('\n').slice(s.subtitle ? 2 : 1).join('\n'); }
const handActions = hd => db.actions.filter(a => a.handId === hd.id);

function dealtCount(hd) {
  const n = (hd.seats || '').split(';').filter(e => e.split('|').length === 3).length;
  if (n) return n;
  const seen = {}; handActions(hd).forEach(a => { seen[a.seatNumber] = true; });
  return Object.keys(seen).length;
}

export function forumHand(hd, villainId) {
  const s = savedSummary(hd, handActions(hd), true, villainId);
  const n = dealtCount(hd);
  const head = [t('Live poker'), hd.stakes, n > 1 ? t(n + '-handed') : '', fmtDate(hd.createdAt)].filter(Boolean).join(' · ');
  const bbv = bigBlindOf(hd.stakes);
  return head + '\n' + (bbv ? t('Amounts are in big blinds (1 bb = ' + money(bbv, db.settings) + ')') : t('Amounts are in big blinds (bb)')) + '\n' + body(s);
}

function readsText(label, p, notes) {
  const head = [p.playerType !== 'Unknown' ? t(p.playerType) : '', p.rangeStyle !== 'Unknown' ? t(p.rangeStyle) : ''].filter(Boolean);
  const out = ['• ' + label + (head.length ? ' (' + head.join(', ') + ')' : '')];
  const extra = [p.thinkingLevel ? t('Thinking level') + ': ' + t(ThinkingLevels.label(p.thinkingLevel)) : '', p.seesMeAs ? t('How they see me') + ': ' + t(p.seesMeAs) : ''].filter(Boolean);
  if (extra.length) out.push('  ' + extra.join(' · '));
  if (p.hands > 0) out.push('  ' + t('Stats over ' + p.hands + ' hands: VPIP ' + Math.floor(p.vpip * 100 / p.hands) + '%, PFR ' + Math.floor(p.pfr * 100 / p.hands) + '%'));
  const tags = tagList(p);
  if (tags.length) out.push('  ' + t('Tendencies') + ': ' + tags.map(t).join(', '));
  notes.slice(0, 15).forEach(n => out.push('  - ' + (n.category ? '[' + t(n.category) + '] ' : '') + n.text.trim().replace(/\n/g, ' ')));
  return out.join('\n');
}

function handReads(hd) {
  const seen = {}; const out = [];
  handActions(hd).sort((a, b) => a.seq - b.seq).forEach(a => {
    if (a.playerId == null || a.seatNumber === hd.heroSeat || seen[a.playerId]) return;
    seen[a.playerId] = true;
    const p = db.players.filter(x => x.id === a.playerId)[0];
    if (!p) return;
    const r = readsText(a.position || t('Seat ' + a.seatNumber), p, notesFor(p.id));
    if (r.split('\n').length > 1 || p.playerType !== 'Unknown') out.push(r);
  });
  return out.join('\n');
}

const prompt = (ask, parts) => [t(ask)].concat(parts.filter(x => x && x.trim())).join('\n\n');

export function handOptions(hd) {
  const reads = () => { const r = handReads(hd); return r ? t('My reads on the other players:') + '\n' + r : ''; };
  return [
    ['Forum post', 'Hand history for 2+2, Reddit and other poker forums. Names are replaced by positions.', () => forumHand(hd)],
    ['AI: review my play', 'A ready-made question to paste into any AI chat app.', () => prompt('I play live poker. Please review this hand street by street. Tell me where I made mistakes, what a better line would be, and explain why in simple terms.', [forumHand(hd), reads()])],
    ['AI: their likely hands', 'Asks an AI what the other players were probably holding.', () => prompt('I play live poker. Based on the action in this hand and my reads, what range of hands was each opponent likely holding on each street? Point out any hands that are now more or less likely.', [forumHand(hd), reads()])],
    ['Plain text', 'The hand as you see it here, with player names.', () => summaryText(savedSummary(hd, handActions(hd), false), t)],
  ];
}

export function hoursText(hrs) { const m = Math.round(hrs * 60); return Math.floor(m / 60) + 'h ' + (m % 60) + 'm'; }

export function sessionFacts(s) {
  const st = db.settings;
  const totalIn = s.buyIn + s.rebuyCount * s.rebuyAmount;
  const hrs = Math.max(0, ((s.endAt || Date.now()) - s.startAt)) / 3600000;
  const lines = [[t(s.gameType), s.stakes, t(s.tableSize + '-handed'), fmtDate(s.startAt)].filter(Boolean).join(' · '), t('Played: ' + hoursText(hrs))];
  lines.push(t('Buy-in: ' + money(totalIn, st)) + (s.rebuyCount > 0 ? ' · ' + t('Rebuys: ' + s.rebuyCount) : ''));
  const result = s.cashOut != null ? s.cashOut - totalIn : (s.stackNow != null ? s.stackNow - totalIn : null);
  if (s.cashOut != null) lines.push(t('Cash out: ' + money(s.cashOut, st)));
  if (result != null) lines.push(t('Result: ' + money(result, st, true)) + (hrs >= 0.25 ? ' ' + t('(' + money(result / hrs, st, true) + ' per hour)') : '') + (s.endAt == null ? ' ' + t('so far') : ''));
  return lines.join('\n');
}

export function sessionOptions(s) {
  const end = s.endAt || Date.now();
  const hs = db.hands.filter(hd => hd.createdAt >= s.startAt && hd.createdAt <= end).sort((a, b) => a.createdAt - b.createdAt);
  const notes = (s.notes || '').trim();
  return [
    ['Forum recap', 'A short session report to post on a poker forum.', () => sessionFacts(s) + (notes ? '\n\n' + t('Notes') + ': ' + notes : '') + (hs.length ? '\n\n' + t('Hands recorded: ' + hs.length) : '')],
    ['AI: find my leaks', 'A ready-made question to paste into any AI chat app, with the hands from this session.', () => prompt(
      'I play live poker. Here is one of my sessions and the hands I recorded. Please look for leaks and patterns in my play, and give me the three most important things to work on.',
      [sessionFacts(s), notes ? t('My notes') + ': ' + notes : '', hs.length ? hs.slice(-30).map(hd => '--- ' + t('Hand ' + hd.handNumber) + ' ---\n' + forumHand(hd)).join('\n\n') : t("I didn't record any hands this session.")])],
  ];
}

export function playerOptions(p) {
  const ids = {}; db.actions.forEach(a => { if (a.playerId === p.id) ids[a.handId] = true; });
  const hs = db.hands.filter(hd => ids[hd.id]).sort((a, b) => b.createdAt - a.createdAt).slice(0, 10);
  return [
    ['AI: profile this player', 'A ready-made question to paste into any AI chat app. Their name is left out.', () => prompt(
      'I play live poker. Below is what I know about one opponent, called Villain. Please sum up how they play and give me practical ways to beat them.',
      [readsText('Villain', p, notesFor(p.id)), hs.length ? t('Hands I recorded with them:') + '\n\n' + hs.map(hd => forumHand(hd, p.id)).join('\n\n') : ''])],
    ['Plain text', 'Your notes on this player, with their name.', () => readsText(p.name, p, notesFor(p.id))],
  ];
}

export function ExportSheet({ title, options, onClose }) {
  const [pick, setPick] = useState(0);
  const o = options[pick];
  return <Sheet onClose={onClose} title={title}>
    {options.length > 1 ? <div class="row wrap gap">{options.map((x, i) => <Chip selected={i === pick} onClick={() => setPick(i)}>{x[0]}</Chip>)}</div> : null}
    <Hint>{o[1]}</Hint>
    <div class="mt-s"><CopyBox text={o[2]()} fileName="table-reads.txt" /></div>
  </Sheet>;
}
