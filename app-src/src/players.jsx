import { h, Fragment } from 'preact';
import { useState } from 'preact/hooks';
import { t } from './i18n';
import { db, update, notesFor, tagList, newPlayer, playerById, deletePlayer, now } from './store';
import { PlayerTypes, RangeStyles, NoteCategories, ImageReads, TendencyTags, isUnnamed, pct, typeColor, isVpip } from './poker';
import { Btn, Chip, Hint, Section, TypeBadge, LevelBadge, TopBar, Field, Dialog, Sheet, toast, fmtDate, cx } from './ui';
import { statLine, savePlayer, addNote, ThinkingPicker, UnsavedBanner } from './table';
import { ExportSheet, playerOptions } from './share';

export function PlayersScreen({ go }) {
  const [q, setQ] = useState('');
  const [archived, setArchived] = useState(false);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [cleanup, setCleanup] = useState(false);
  const ql = q.trim().toLowerCase();
  const has = s => (s || '').toLowerCase().indexOf(ql) >= 0;
  const noteHits = {};
  if (ql) db.notes.forEach(n => { if (has(n.text)) noteHits[n.playerId] = true; });
  const list = db.players.filter(p => p.saved && p.id !== db.settings.heroPlayerId && !!p.archived === archived)
    .filter(p => !ql || has(p.name) || has(p.description) || has(p.usualLocation) || tagList(p).some(has) || noteHits[p.id])
    .sort((a, b) => (b.lastSeenAt || b.updatedAt) - (a.lastSeenAt || a.updatedAt));
  const archivedCount = db.players.filter(p => p.archived && p.saved).length;
  const noted = {}; db.notes.forEach(n => { noted[n.playerId] = true; });
  const seatedIds = {}; db.seats.forEach(s => { if (s.playerId != null) seatedIds[s.playerId] = true; });
  const placeholders = db.players.filter(p => p.saved && isUnnamed(p) && !p.description && !p.tags && !noted[p.id] && p.hands === 0 &&
    p.playerType === 'Unknown' && !p.thinkingLevel && !p.seesMeAs && !seatedIds[p.id]);
  return <div class="screen">
    <TopBar title="Players" />
    <div class="content">
      <Field value={q} onInput={setQ} placeholder="Search names, looks, notes, hands…" />
      <div class="row wrap gap mt-s">
        <Chip selected={!archived} onClick={() => setArchived(false)}>All</Chip>
        <Chip selected={archived} onClick={() => setArchived(true)}>{t('Archived (' + archivedCount + ')')}</Chip>
        {placeholders.length ? <Chip onClick={() => setCleanup(true)}>{t('Clean up (' + placeholders.length + ')')}</Chip> : null}
      </div>
      {!list.length ? <Hint cls="mt">{archived ? 'No archived players.' : ql ? 'Nobody matches that search.' : 'No players yet. Tap "New player" below, or tap a seat on the Table.'}</Hint> : null}
      <div class="list mt-s">
        {list.slice(0, 300).map(p => <div class="list-row" onClick={() => go('#/player/' + p.id)}>
          <TypeBadge type={p.playerType} />
          <div class="grow ml">
            <div class="label">{isUnnamed(p) ? t('Seat ' + p.name.split(' · ')[0].replace('Seat ', '')) + ' · ' + p.name.split(' · ')[1] : p.name} {p.thinkingLevel ? <LevelBadge level={p.thinkingLevel} /> : null}</div>
            <Hint>{[p.description, p.usualLocation, statLine(p)].filter(Boolean).join(' · ')}</Hint>
          </div>
        </div>)}
      </div>
      {adding ? <div class="mt">
        <Field label="Name or nickname" value={name} onInput={setName} autoFocus />
        <div class="row gap"><Btn kind="text" onClick={() => setAdding(false)}>Cancel</Btn>
          <Btn disabled={!name.trim()} onClick={() => { let id = 0; update(d => { const p = newPlayer({ name: name.trim() }); d.players.push(p); id = p.id; }); setAdding(false); setName(''); go('#/player/' + id); }}>Create</Btn></div>
      </div> : <Btn cls="wide mt" onClick={() => setAdding(true)}>+ New player</Btn>}
    </div>
    {cleanup ? <Dialog title="Clean up unnamed players?" body={t('Deletes ' + placeholders.length + ' "Seat N" players with no name, notes, tags or hands.')}
      onClose={() => setCleanup(false)}
      buttons={[['Cancel', () => setCleanup(false)], ['Delete them', () => { update(() => placeholders.forEach(p => deletePlayer(p.id))); setCleanup(false); }, 'danger']]} /> : null}
  </div>;
}

export function PlayerDetail({ id, go, back }) {
  const p = playerById(id);
  const [note, setNote] = useState('');
  const [cat, setCat] = useState('General');
  const [filter, setFilter] = useState(null);
  const [tags, setTags] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [share, setShare] = useState(false);
  const [showSees, setShowSees] = useState(false);
  if (!p) return <div class="screen"><TopBar title="Player" back={back} /><div class="content"><Hint>This player was deleted.</Hint></div></div>;
  const notes = notesFor(p.id);
  const shown = filter ? notes.filter(n => n.category === filter) : notes;
  const set = f => savePlayer(p, f);
  const myActs = db.actions.filter(a => a.playerId === p.id);
  const handIds = {}; myActs.forEach(a => { handIds[a.handId] = true; });
  const hands = db.hands.filter(h => handIds[h.id]).sort((a, b) => b.createdAt - a.createdAt);
  const pre = myActs.filter(a => a.street === 0);
  const opens = pre.filter(a => a.action === 'RAISE' && a.sizeBb != null).map(a => a.sizeBb);
  const threes = pre.filter(a => a.action === 'THREE_BET' && a.sizeBb != null).map(a => a.sizeBb);
  const avg = xs => xs.reduce((a, b) => a + b, 0) / xs.length;
  const limps = pre.filter(a => a.action === 'LIMP').length;
  const shownCards = myActs.filter(a => a.action === 'SHOW' && a.cards).map(a => a.cards);
  return <div class="screen">
    <TopBar title={isUnnamed(p) ? 'No name yet' : p.name} back={back}>
      <button type="button" class="icon-btn" aria-label={t('Share player')} onClick={() => setShare(true)}>⇪</button>
    </TopBar>
    <div class="content">
      {!p.saved ? <UnsavedBanner onSave={() => set({ saved: true })} /> : null}
      <Field label="Name / nickname" value={isUnnamed(p) ? '' : p.name} placeholder={isUnnamed(p) ? p.name : ''} onInput={v => { if (v.trim()) set({ name: v }); }} />
      <Field label="Looks / how to recognize them" value={p.description} placeholder="Red hat, gray beard, team jersey…" onInput={v => set({ description: v })} />
      <Field label="Usual casino" value={p.usualLocation} placeholder="Where you usually see them" onInput={v => set({ usualLocation: v })} />
      {p.lastSeenAt ? <Hint>{t('Last seen ' + fmtDate(p.lastSeenAt))}</Hint> : null}

      <Section>Note log</Section>
      <Field value={note} onInput={setNote} placeholder="e.g. 3-bet A5s from the BB" multiline />
      <div class="row wrap gap">{NoteCategories.all.map(c => <Chip selected={cat === c} onClick={() => setCat(c)}>{c}</Chip>)}</div>
      <Btn cls="mt-s" disabled={!note.trim()} onClick={() => { addNote(p.id, note, cat); setNote(''); }}>Add note</Btn>
      {notes.length > 3 ? <div class="row wrap gap mt-s">
        <Chip selected={!filter} onClick={() => setFilter(null)}>{t('All (' + notes.length + ')')}</Chip>
        {NoteCategories.all.filter(c => notes.some(n => n.category === c)).map(c => <Chip selected={filter === c} onClick={() => setFilter(c)}>{c}</Chip>)}
      </div> : null}
      {shown.map(n => <div class="note-row">
        <div class="grow"><span class="note-cat">{t(n.category)}</span> {n.text}<Hint>{fmtDate(n.createdAt, true)}</Hint></div>
        <button type="button" class="icon-btn small" aria-label={t('Delete note')} onClick={() => {
          const copy = Object.assign({}, n);
          update(d => { d.notes = d.notes.filter(x => x.id !== n.id); });
          toast('Note deleted', ['Undo', () => update(d => { d.notes.push(copy); })]);
        }}>✕</button>
      </div>)}

      <Section>Player type</Section>
      <div class="row wrap gap">{PlayerTypes.all.map(ty => <Chip selected={p.playerType === ty} color={typeColor(ty)} onClick={() => set({ playerType: ty })}>{ty}</Chip>)}</div>
      <Hint>{PlayerTypes.explain(p.playerType)}</Hint>
      <ThinkingPicker p={p} showTip />
      {p.seesMeAs || showSees ? <div>
        <Section>How they see me</Section>
        <div class="row wrap gap">{ImageReads.all.map(r => <Chip selected={p.seesMeAs === r} onClick={() => set({ seesMeAs: r })}>{ImageReads.label(r)}</Chip>)}</div>
        <Hint>{ImageReads.explain(p.seesMeAs)}</Hint>
      </div> : <Btn kind="text" onClick={() => setShowSees(true)}>Add how they see me</Btn>}
      <Section>Raising range</Section>
      <div class="row wrap gap">{RangeStyles.all.map(r => <Chip selected={p.rangeStyle === r} onClick={() => set({ rangeStyle: r })}>{r}</Chip>)}</div>
      <Hint>{RangeStyles.explain(p.rangeStyle)}</Hint>
      <Section>Tendencies</Section>
      <div class="row wrap gap">
        {(tags ? TendencyTags : tagList(p)).map(tg => <Chip selected={tagList(p).indexOf(tg) >= 0} onClick={() => {
          const cur = tagList(p);
          set({ tags: (cur.indexOf(tg) >= 0 ? cur.filter(x => x !== tg) : cur.concat([tg])).join('|') });
        }}>{tg}</Chip>)}
        <Chip onClick={() => setTags(!tags)}>{tags ? 'Done' : tagList(p).length ? 'More tags' : 'Add tags'}</Chip>
      </div>

      {db.settings.featSeatStats ? <div>
        <Section>Stats</Section>
        {p.hands ? <div class="stats">
          <div><b>{pct(p.vpip, p.hands)}%</b><Hint>VPIP</Hint></div>
          <div><b>{pct(p.pfr, p.hands)}%</b><Hint>PFR</Hint></div>
          <div><b>{pct(p.threeBet, p.hands)}%</b><Hint>3-bet</Hint></div>
          <div><b>{p.hands}</b><Hint>Hands seen</Hint></div>
        </div> : <Hint>No hands yet</Hint>}
        <Hint>Rough guide: VPIP under 15% is tight, over 35% is loose. A big gap between VPIP and PFR means they call a lot.</Hint>
        {opens.length ? <div class="small mt-s">{t('Average open raise: ') + (Math.round(avg(opens) * 10) / 10) + 'bb'}</div> : null}
        {threes.length ? <div class="small">{t('Average 3-bet: ') + (Math.round(avg(threes) * 10) / 10) + 'bb'}</div> : null}
        {limps ? <div class="small">{t('Limped ' + limps + 'x (' + pct(limps, hands.length) + '%)')}</div> : null}
        {shownCards.length ? <div class="small">{t('Hands shown:') + ' ' + shownCards.join(', ')}</div> : null}
        {p.hands ? <Btn kind="text" small onClick={() => set({ hands: 0, vpip: 0, pfr: 0, threeBet: 0 })}>Reset stats</Btn> : null}
      </div> : null}

      {hands.length ? <div>
        <Section>{t('From recorded hands (' + hands.length + ')')}</Section>
        {hands.slice(0, 30).map(hd => {
          const mine = myActs.filter(a => a.handId === hd.id).sort((a, b) => a.seq - b.seq);
          return <div class="list-row" onClick={() => go('#/hand/' + hd.id)}>
            <div class="grow"><div class="label">{t('Hand ' + hd.handNumber)} · {fmtDate(hd.createdAt)}</div>
              <Hint>{mine.map(a => t(a.action === 'THREE_BET' ? '3-bet' : a.action === 'FOUR_BET' ? '4-bet+' : a.action.charAt(0) + a.action.slice(1).toLowerCase().replace('_', '-'))).join(', ')}</Hint></div>
          </div>;
        })}
      </div> : null}

      <div class="row wrap gap mt">
        <Btn kind="outline" small onClick={() => set({ archived: !p.archived })}>{p.archived ? 'Unarchive' : 'Archive'}</Btn>
        <Btn kind="outline" small onClick={() => setConfirm(true)}>Delete player</Btn>
      </div>
    </div>
    {confirm ? <Dialog title={t('Delete ' + p.name + '?')} body="This removes the player, their stats and all their notes for good." onClose={() => setConfirm(false)}
      buttons={[['Cancel', () => setConfirm(false)], ['Delete', () => { update(() => deletePlayer(p.id)); back(); }, 'danger']]} /> : null}
    {share ? <ExportSheet title="Share player" options={playerOptions(p)} onClose={() => setShare(false)} /> : null}
  </div>;
}
