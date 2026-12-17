import { h } from 'preact';
import { useState } from 'preact/hooks';
import { t } from './i18n';
import { db, update } from './store';
import { savedSummary, cardList, Acts } from './poker';
import { Btn, Chip, Hint, TopBar, Dialog, CardRow, Select, toast, fmtDate } from './ui';
import { SummaryBody } from './table';
import { ExportSheet, handOptions } from './share';

export function HandsScreen({ go }) {
  const [player, setPlayer] = useState('');
  const [act, setAct] = useState('');
  const [filters, setFilters] = useState(false);
  let list = db.hands.slice().sort((a, b) => b.createdAt - a.createdAt);
  if (player || act) {
    const ok = {};
    db.actions.forEach(a => { if ((!player || String(a.playerId) === player) && (!act || a.action === act)) ok[a.handId] = true; });
    list = list.filter(hd => ok[hd.id]);
  }
  const people = {}; db.actions.forEach(a => { if (a.playerId != null) people[a.playerId] = a.playerName; });
  return <div class="screen">
    <TopBar title="Hands"><Btn kind="text" onClick={() => setFilters(!filters)}>{player || act ? 'Filters (on)' : 'Filter'}</Btn></TopBar>
    <div class="content">
      {filters ? <div>
        <Select label="Player" value={player} onChange={setPlayer} options={[['', 'Anyone']].concat(Object.keys(people).map(id => [id, people[id]]))} />
        <Select label="Action" value={act} onChange={setAct} options={[['', 'Any action']].concat(['LIMP', 'CALL', 'RAISE', 'THREE_BET', 'FOUR_BET', 'ALL_IN', 'SHOW', 'WIN'].map(a => [a, Acts[a].label]))} />
        <Hint>Tip: pick a player and an action, like Seat 3 + 3-bet, to see every hand they 3-bet.</Hint>
        {player || act ? <Btn kind="text" onClick={() => { setPlayer(''); setAct(''); }}>Clear all</Btn> : null}
      </div> : null}
      {!db.hands.length ? <Hint cls="mt">No saved hands yet. On the Table, turn on "Record hand", log the action, then tap "Finish hand".</Hint> : null}
      <div class="list">
        {list.slice(0, 200).map(hd => {
          const acts = db.actions.filter(a => a.handId === hd.id);
          const won = acts.filter(a => a.action === 'WIN').map(a => a.playerName);
          const board = (hd.board || '').split('|').join(' ');
          return <div class="list-row" onClick={() => go('#/hand/' + hd.id)}>
            <div class="grow">
              <div class="row center-v gap"><b>{t('Hand ' + hd.handNumber)}</b>{hd.heroCards ? <CardRow cards={hd.heroCards} small /> : null}{board.trim() ? <CardRow cards={board} small /> : null}</div>
              <Hint>{[fmtDate(hd.createdAt, true), hd.stakes, hd.potBb ? t('Pot') + ' ' + Math.round(hd.potBb * 10) / 10 + 'bb' : '', won.length ? t(won.join(', ') + ' won') : ''].filter(Boolean).join(' · ')}</Hint>
            </div>
          </div>;
        })}
      </div>
    </div>
  </div>;
}

export function HandDetail({ id, back }) {
  const hd = db.hands.filter(x => x.id === id)[0];
  const [confirm, setConfirm] = useState(false);
  const [share, setShare] = useState(false);
  if (!hd) return <div class="screen"><TopBar title="Hand" back={back} /><div class="content"><Hint>This hand was deleted.</Hint></div></div>;
  const s = savedSummary(hd, db.actions.filter(a => a.handId === hd.id), false);
  return <div class="screen">
    <TopBar title={'Hand ' + hd.handNumber} back={back}><button type="button" class="icon-btn" aria-label={t('Share hand')} onClick={() => setShare(true)}>⇪</button></TopBar>
    <div class="content">
      <SummaryBody s={s} />
      {hd.location ? <Hint cls="mt">{t('Location') + ': ' + hd.location}</Hint> : null}
      <div class="row gap mt">
        <Btn kind="tonal" onClick={() => setShare(true)}>Share</Btn>
        <Btn kind="outline" onClick={() => setConfirm(true)}>Delete hand</Btn>
      </div>
    </div>
    {share ? <ExportSheet title="Share hand" options={handOptions(hd)} onClose={() => setShare(false)} /> : null}
    {confirm ? <Dialog title="Delete this hand?" body="Removes the hand history. Player stats already counted stay as they are." onClose={() => setConfirm(false)}
      buttons={[['Cancel', () => setConfirm(false)], ['Delete', () => { update(d => { d.hands = d.hands.filter(x => x.id !== id); d.actions = d.actions.filter(a => a.handId !== id); }); back(); toast('Hand deleted'); }, 'danger']]} /> : null}
  </div>;
}
