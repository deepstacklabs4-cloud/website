// Flashcards from the user's own range charts (port of data/RangeDrill.kt + PracticeScreen.kt).
import { h } from 'preact';
import { useState } from 'preact/hooks';
import { t } from './i18n';
import { db } from './store';
import { RangeGrid, argbToCss } from './poker';
import { Btn, Chip, Hint, TopBar, CardRow } from './ui';
import { legend, chartName, Grid } from './ranges';

const answerAt = (cells, i) => Math.max(0, Math.min(9, +cells.charAt(i) || 0));
const usable = r => /[1-9]/.test(r.cells);
function isEdge(cells, i) {
  const r = Math.floor(i / 13), c = i % 13, a = answerAt(cells, i);
  return [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].some(([rr, cc]) => rr >= 0 && rr <= 12 && cc >= 0 && cc <= 12 && answerAt(cells, rr * 13 + cc) !== a);
}
const rnd = n => Math.floor(Math.random() * n);
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); const x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
function dealCards(cell) {
  const r = Math.floor(cell / 13), c = cell % 13, R = RangeGrid.ranks, s = shuffle(['s', 'h', 'd', 'c']);
  if (r === c) return R[r] + s[0] + ' ' + R[c] + s[1];
  if (c > r) return R[r] + s[0] + ' ' + R[c] + s[0];
  return R[c] + s[0] + ' ' + R[r] + s[1];
}
function deal(ranges, count) {
  const charts = ranges.filter(usable);
  if (!charts.length) return [];
  const used = {}; const out = [];
  for (let k = 0; k < count; k++) {
    const chart = charts[rnd(charts.length)];
    let all = []; for (let i = 0; i < 169; i++) if (!used[chart.id + ':' + i]) all.push(i);
    if (!all.length) for (let i = 0; i < 169; i++) all.push(i);
    const painted = all.filter(i => answerAt(chart.cells, i) !== 0);
    const folds = all.filter(i => answerAt(chart.cells, i) === 0);
    const edge = folds.filter(i => isEdge(chart.cells, i)), far = folds.filter(i => !isEdge(chart.cells, i));
    const roll = Math.random();
    const pool = [roll < 0.55 ? painted : null, roll < 0.9 ? edge : null, far, edge, painted].filter(p => p && p.length)[0];
    const cell = pool[rnd(pool.length)];
    used[chart.id + ':' + cell] = true;
    out.push({ rangeId: chart.id, cell, answer: answerAt(chart.cells, cell), cards: dealCards(cell), retry: false });
  }
  return out;
}

export function PracticeScreen({ go }) {
  const [pick, setPick] = useState('all');
  const [cards, setCards] = useState(null);
  const [pos, setPos] = useState(0);
  const [results, setResults] = useState([]);
  const [last, setLast] = useState(null);
  const colors = legend();
  const ranges = db.ranges.filter(usable);
  const chosen = pick === 'all' ? ranges : ranges.filter(r => String(r.id) === pick);
  const start = list => { setCards(list); setPos(0); setResults([]); setLast(null); };
  const labelOf = n => (n === 0 ? t('Fold') : colors[n - 1] ? t(colors[n - 1].label) : '?');
  if (!ranges.length) return <div class="screen"><TopBar title="Practice ranges" /><div class="content">
    <Hint>Flashcards from your own range charts. See a hand, pick what you'd do, and find out right away.</Hint>
    <Hint cls="mt">Paint a range in My ranges first, then come back to practice it.</Hint>
    <Btn cls="mt" onClick={() => go('#/ranges')}>Open my ranges</Btn>
  </div></div>;
  if (!cards) return <div class="screen"><TopBar title="Practice ranges" /><div class="content">
    <Hint>Flashcards from your own range charts. See a hand, pick what you'd do, and find out right away.</Hint>
    <div class="row wrap gap mt">
      <Chip selected={pick === 'all'} onClick={() => setPick('all')}>All ranges</Chip>
      {ranges.map(r => <Chip selected={pick === String(r.id)} onClick={() => setPick(String(r.id))}>{chartName(r)}</Chip>)}
    </div>
    <Btn cls="wide mt" onClick={() => start(deal(chosen, 20))}>Start</Btn>
  </div></div>;
  const scored = results.filter(r => !r.card.retry);
  const total = cards.filter(c => !c.retry).length;
  if (pos >= cards.length) {
    const right = scored.filter(r => r.picked === r.card.answer).length;
    const misses = scored.filter(r => r.picked !== r.card.answer);
    return <div class="screen"><TopBar title="Practice ranges" /><div class="content">
      <div class="big-result">{t(right + ' of ' + total + ' right')}<Hint>{Math.round(right * 100 / Math.max(1, total)) + '%'}</Hint></div>
      {!misses.length ? <Hint>Perfect round. Nice work.</Hint> : misses.map(m => {
        const r = db.ranges.filter(x => x.id === m.card.rangeId)[0];
        return <div class="list-row"><div class="grow"><b>{RangeGrid.hand(Math.floor(m.card.cell / 13), m.card.cell % 13)}</b> · {r ? chartName(r) : ''}
          <Hint>{t('You said ' + labelOf(m.picked)) + ' · ' + labelOf(m.card.answer)}</Hint></div></div>;
      })}
      <div class="row gap wrap mt">
        {misses.length ? <Btn onClick={() => start(shuffle(misses.map(m => Object.assign({}, m.card, { cards: dealCards(m.card.cell), retry: false }))))}>Practice my misses</Btn> : null}
        <Btn kind="tonal" onClick={() => start(deal(chosen, 20))}>New round</Btn>
        <Btn kind="text" onClick={() => setCards(null)}>Done</Btn>
      </div>
    </div></div>;
  }
  const card = cards[pos];
  const chart = db.ranges.filter(r => r.id === card.rangeId)[0];
  const answer = n => {
    const res = { card, picked: n };
    setResults(results.concat([res]));
    setLast(res);
    if (n !== card.answer && !card.retry) {
      const next = cards.slice();
      next.splice(Math.min(pos + 5, next.length), 0, Object.assign({}, card, { retry: true, cards: dealCards(card.cell) }));
      setCards(next);
    }
    setPos(pos + 1);
  };
  return <div class="screen"><TopBar title="Practice ranges" sub={t('Card ' + Math.min(total, scored.length + (card.retry ? 0 : 1)) + ' of ' + total)}>
    <Btn kind="text" onClick={() => setPos(cards.length)}>End round</Btn>
  </TopBar><div class="content center">
    {last ? <div class={last.picked === last.card.answer ? 'pos' : 'neg'}>{last.picked === last.card.answer ? '✓ ' + t('Right') : '✕ ' + t(RangeGrid.hand(Math.floor(last.card.cell / 13), last.card.cell % 13)) + ': ' + labelOf(last.card.answer)}</div> : null}
    <div class="mt"><b>{chart ? chartName(chart) : ''}</b>{card.retry ? <Hint>Second try</Hint> : null}</div>
    <div class="practice-cards"><CardRow cards={card.cards} /></div>
    <div class="label">{t('What do you do?')}</div>
    <div class="answers">
      {colors.map((c, i) => <button type="button" class="answer" style={{ borderColor: argbToCss(c.argb) }} onClick={() => answer(i + 1)}>{t(c.label)}</button>)}
      <button type="button" class="answer" onClick={() => answer(0)}>{t('Fold')}</button>
    </div>
  </div></div>;
}
