import { h } from 'preact';
import { useState } from 'preact/hooks';
import { t } from './i18n';
import { db, update, nextId, now } from './store';
import { isUnnamed } from './poker';
import { Btn, Chip, Hint, Section, TopBar, Field, Dialog, Select, toast, fmtDate, money, cx } from './ui';
import { ExportSheet, sessionOptions, hoursText } from './share';

const totalIn = s => s.buyIn + s.rebuyCount * s.rebuyAmount;
const profit = s => (s.cashOut != null ? s.cashOut - totalIn(s) : null);
const hours = s => Math.max(0, (s.endAt || now()) - s.startAt) / 3600000;
const GameTypes = ['Cash', 'Tournament', 'Multi-day tournament'];

function options(kind) { return db.options.filter(o => o.kind === kind).map(o => o.value); }
function remember(kind, value) {
  if (value && !db.options.some(o => o.kind === kind && o.value === value)) db.options.push({ id: nextId(db.options), kind, value });
}

export function SessionsScreen({ go }) {
  const st = db.settings;
  const list = db.sessions.slice().sort((a, b) => b.startAt - a.startAt);
  const done = list.filter(s => profit(s) != null);
  const total = done.reduce((a, s) => a + profit(s), 0);
  const hrs = done.reduce((a, s) => a + hours(s), 0);
  const best = done.length ? Math.max.apply(null, done.map(profit)) : null;
  const worst = done.length ? Math.min.apply(null, done.map(profit)) : null;
  return <div class="screen">
    <TopBar title="Sessions" />
    <div class="content">
      {done.length ? <div class="stats">
        <div><b class={total < 0 ? 'neg' : 'pos'}>{money(total, st, true)}</b><Hint>Total result</Hint></div>
        <div><b>{hrs > 0 ? money(total / hrs, st, true) : '–'}</b><Hint>Per hour</Hint></div>
        <div><b>{money(best, st, true)}</b><Hint>Best session</Hint></div>
        <div><b>{money(worst, st, true)}</b><Hint>Worst session</Hint></div>
      </div> : null}
      {done.length ? <Hint>{t('Average session ' + money(total / done.length, st, true))}</Hint> : null}
      <Btn cls="wide mt" onClick={() => go('#/session/new')}>+ New session</Btn>
      {!list.length ? <Hint cls="mt">No sessions yet. Tap "New session" when you sit down to play.</Hint> : null}
      <div class="list mt">
        {list.map(s => {
          const p = profit(s);
          return <div class="list-row" onClick={() => go('#/session/' + s.id)}>
            <div class="grow">
              <div class="label">{[s.stakes, s.location].filter(Boolean).join(' · ') || t(s.gameType)} {s.endAt == null ? <span class="live">{t('PLAYING')}</span> : null}</div>
              <Hint>{fmtDate(s.startAt) + ' · ' + hoursText(hours(s))}</Hint>
            </div>
            {p != null ? <b class={p < 0 ? 'neg' : 'pos'}>{money(p, st, true)}</b> : null}
          </div>;
        })}
      </div>
    </div>
  </div>;
}

function toLocalInput(ms) {
  const d = new Date(ms);
  const z = n => (n < 10 ? '0' : '') + n;
  return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + 'T' + z(d.getHours()) + ':' + z(d.getMinutes());
}
function fromLocalInput(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(v || '');
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime() : null;
}

export function SessionDetail({ id, go, back }) {
  const isNew = id === 'new';
  const orig = isNew ? null : db.sessions.filter(s => s.id === +id)[0];
  const [s, setS] = useState(() => orig ? Object.assign({}, orig) : {
    id: 0, gameType: 'Cash', stakes: db.settings.stakes || '', tableSize: db.settings.seatCount || 9, location: '', startAt: now(), endAt: null,
    buyIn: 0, rebuyCount: 0, rebuyAmount: 0, cashOut: null, notes: '', stackNow: null, stackLog: '',
  });
  const [confirm, setConfirm] = useState(false);
  const [share, setShare] = useState(false);
  if (!isNew && !orig) return <div class="screen"><TopBar title="Session" back={back} /><div class="content"><Hint>This session was deleted.</Hint></div></div>;
  const st = db.settings;
  const set = f => setS(Object.assign({}, s, f));
  const numField = (label, key, allowNull) => <Field label={label} type="number" inputmode="decimal" value={s[key] == null ? '' : String(s[key])}
    onInput={v => set({ [key]: v === '' ? (allowNull ? null : 0) : (isNaN(parseFloat(v)) ? s[key] : parseFloat(v)) })} />;
  const save = () => {
    const clean = Object.assign({}, s, { stakes: s.stakes.trim(), location: s.location.trim() });
    update(d => {
      if (isNew) { clean.id = nextId(d.sessions); d.sessions.push(clean); } else Object.assign(orig, clean);
      remember('stakes', clean.stakes); remember('location', clean.location);
      if (clean.endAt == null) {
        // A live session also sets up the Table.
        d.settings.stakes = [clean.stakes, clean.location].filter(Boolean).join(' · ') || d.settings.stakes;
        d.settings.seatCount = Math.max(2, Math.min(10, clean.tableSize));
        d.seats = d.seats.filter(x => x.seatNumber <= d.settings.seatCount);
      }
    });
    toast('Session saved'); back();
  };
  const p = profit(s);
  // What happened during the session: players seated, notes taken, hands saved.
  const to = s.endAt || Infinity;
  const notes = isNew ? [] : db.notes.filter(n => n.createdAt >= s.startAt && n.createdAt <= to);
  const hands = isNew ? [] : db.hands.filter(hd => hd.createdAt >= s.startAt && hd.createdAt <= to);
  const seenIds = {};
  if (!isNew) {
    db.sightings.forEach(x => { if (x.at >= s.startAt && x.at <= to) seenIds[x.playerId] = true; });
    notes.forEach(n => { seenIds[n.playerId] = true; });
    db.actions.forEach(a => { if (a.playerId != null && hands.some(hd => hd.id === a.handId)) seenIds[a.playerId] = true; });
  }
  delete seenIds[st.heroPlayerId];
  const seen = db.players.filter(x => seenIds[x.id]);
  return <div class="screen">
    <TopBar title={isNew ? 'New session' : 'Session'} back={back}>
      {!isNew ? <button type="button" class="icon-btn" aria-label={t('Share session')} onClick={() => setShare(true)}>⇪</button> : null}
      <Btn kind="text" onClick={save}>Save</Btn>
    </TopBar>
    <div class="content">
      <Section>Game</Section>
      <div class="row wrap gap">{GameTypes.map(g => <Chip selected={s.gameType === g} onClick={() => set({ gameType: g })}>{g}</Chip>)}</div>
      <Field label="Stakes" value={s.stakes} onInput={v => set({ stakes: v })} placeholder="e.g. 1/3 NL" />
      {options('stakes').length ? <div class="row wrap gap">{options('stakes').map(o => <Chip selected={s.stakes === o} onClick={() => set({ stakes: o })}>{o}</Chip>)}</div> : null}
      <Field label="Location" value={s.location} onInput={v => set({ location: v })} placeholder="Casino or home game" />
      {options('location').length ? <div class="row wrap gap">{options('location').map(o => <Chip selected={s.location === o} onClick={() => set({ location: o })}>{o}</Chip>)}</div> : null}
      <Select label="Table size" value={String(s.tableSize)} options={['2', '3', '4', '5', '6', '7', '8', '9', '10']} onChange={v => set({ tableSize: +v })} />
      <Section>Time</Section>
      <Field label="Started" type="datetime-local" value={toLocalInput(s.startAt)} onInput={v => { const ms = fromLocalInput(v); if (ms) set({ startAt: ms }); }} />
      {s.endAt == null ? <div class="row center-v gap">
        <Hint cls="grow">{t('Still playing · ' + hoursText(hours(s)))}</Hint>
        <Btn kind="tonal" small onClick={() => set({ endAt: now() })}>End now</Btn>
      </div> : <div>
        <Field label="Ended" type="datetime-local" value={toLocalInput(s.endAt)} onInput={v => { const ms = fromLocalInput(v); if (ms) set({ endAt: ms }); }} />
        <Btn kind="text" small onClick={() => set({ endAt: null })}>Still playing? Clear end time</Btn>
      </div>}
      <Section>Money</Section>
      {numField('Buy-in', 'buyIn')}
      <div class="row center-v gap mt-s">
        <span class="grow">{t('Rebuys / add-ons')}: {s.rebuyCount}</span>
        <Btn kind="outline" small disabled={s.rebuyCount <= 0} onClick={() => set({ rebuyCount: s.rebuyCount - 1 })}>−</Btn>
        <Btn kind="outline" small onClick={() => set({ rebuyCount: s.rebuyCount + 1, rebuyAmount: s.rebuyAmount || s.buyIn })}>+</Btn>
      </div>
      {s.rebuyCount > 0 ? numField('Each rebuy amount', 'rebuyAmount') : null}
      <Hint>{t('Total in: ' + money(totalIn(s), st))}</Hint>
      {numField('Cash-out', 'cashOut', true)}
      <Hint>Leave blank until you cash out. Busted? Enter 0.</Hint>
      {p != null ? <div class={cx('big-result', p < 0 ? 'neg' : 'pos')}>{t('Result: ' + money(p, st, true))}{hours(s) >= 0.25 ? <Hint>{money(p / hours(s), st, true) + ' / ' + t('hour')}</Hint> : null}</div>
        : <Hint>Result shows once you enter a cash-out.</Hint>}
      <Field label="Notes" value={s.notes} onInput={v => set({ notes: v })} placeholder="How the game played, table dynamics…" multiline />
      {isNew ? <Hint cls="mt-s">Starting a session also sets the Table's stakes and seat count.</Hint> : null}
      <Btn cls="wide mt" onClick={save}>{isNew ? 'Start session' : 'Save'}</Btn>
      {!isNew ? <div>
        <Section>This session</Section>
        <Hint>Players you seat, notes you take and hands you record while this session is running show up here.</Hint>
        <div class="mt-s label">{t('Players seen (' + seen.length + ')')}</div>
        {seen.map(x => <div class="list-row" onClick={() => go('#/player/' + x.id)}>{isUnnamed(x) ? x.name : x.name}</div>)}
        <div class="mt-s label">{t('Notes taken (' + notes.length + ')')}</div>
        {notes.map(n => { const pl = db.players.filter(x => x.id === n.playerId)[0]; return <div class="note-line">{(pl ? pl.name + ': ' : '') + n.text}</div>; })}
        <div class="mt-s label">{t('Hands saved (' + hands.length + ')')}</div>
        {hands.map(hd => <div class="list-row" onClick={() => go('#/hand/' + hd.id)}>{t('Hand ' + hd.handNumber)} · {fmtDate(hd.createdAt, true)}</div>)}
        <Btn kind="outline" cls="mt" onClick={() => setConfirm(true)}>Delete session</Btn>
      </div> : null}
    </div>
    {share && orig ? <ExportSheet title="Share session" options={sessionOptions(orig)} onClose={() => setShare(false)} /> : null}
    {confirm ? <Dialog title="Delete this session?" onClose={() => setConfirm(false)}
      buttons={[['Cancel', () => setConfirm(false)], ['Delete', () => { update(d => { d.sessions = d.sessions.filter(x => x.id !== orig.id); }); back(); }, 'danger']]} /> : null}
  </div>;
}
